/* QuakeScope：避難處所路線規劃
 * 起點：GPS / 地址（Nominatim）/ 點地圖
 * 避難處所：台灣 = 內政部消防署避難收容處所（data/shelters-tw.js）；其他地區 = OpenStreetMap（Overpass）
 * 路線：Valhalla 步行路網（FOSSGIS 公開伺服器），以「排除區域 + 多條候選路線風險評分 + 逐段繞開」的方式避開危險 */
(() => {
const QS = window.QS;
const {esc, toast} = QS;
const $ = s => document.querySelector(s);
const VALHALLA = 'https://valhalla1.openstreetmap.de';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const DIS = ['水災', '震災', '土石流', '海嘯', '核子事故', '坡地災害'];
const BRIDGE_MIN_KM = 0.02;            /* 20 公尺以下的小橋、涵洞不計 */
const TW_POLY = [[21.7, 119.2], [26.5, 119.2], [26.5, 122.2], [21.7, 122.2]];
const inTaiwan = p => (p.lat > 21.7 && p.lat < 25.5 && p.lon > 119.2 && p.lon < 122.2) || (p.lat > 24 && p.lat < 26.5 && p.lon > 118.1 && p.lon < 120.6);

const TW = (window.SHELTERS_TW || []).map(r => ({id:'tw' + r[0], lon:r[1], lat:r[2], name:r[3], addr:r[4], cap:r[5], dis:r[6], flags:r[7], src:'消防署'}));

/* ---------- geometry helpers ---------- */
const R = 6371.0088;
function hav(a, b){
  const dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function decode6(str){
  const out = []; let i = 0, lat = 0, lon = 0;
  while (i < str.length) {
    for (const k of [0, 1]) {
      let shift = 0, result = 0, b;
      do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      const d = (result & 1) ? ~(result >> 1) : (result >> 1);
      if (k === 0) lat += d; else lon += d;
    }
    out.push([lat / 1e6, lon / 1e6]);
  }
  return out;
}
function circlePoly(c, m, n = 14){
  const ring = [];
  for (let i = 0; i <= n; i++) {
    const a = i / n * 2 * Math.PI;
    const dLat = (m / 1000 / R) * 180 / Math.PI * Math.cos(a);
    const dLon = (m / 1000 / R) * 180 / Math.PI * Math.sin(a) / Math.cos(c.lat * Math.PI / 180);
    ring.push([+(c.lon + dLon).toFixed(6), +(c.lat + dLat).toFixed(6)]);
  }
  return ring;
}
function bboxPoly(pts, padM){
  let a = 90, b = -90, c = 180, d = -180;
  for (const [la, lo] of pts) { a = Math.min(a, la); b = Math.max(b, la); c = Math.min(c, lo); d = Math.max(d, lo); }
  const pl = padM / 111320, po = padM / (111320 * Math.cos((a + b) / 2 * Math.PI / 180));
  a -= pl; b += pl; c -= po; d += po;
  return [[c, a], [d, a], [d, b], [c, b], [c, a]].map(p => p.map(v => +v.toFixed(6)));
}
const inCircle = (p, z) => hav(p, z) * 1000 <= z.r;

/* ---------- simplified → traditional for Valhalla zh-CN instructions ---------- */
const S2T = {'转':'轉','进':'進','继':'繼','续':'續','东':'東','侧':'側','边':'邊','处':'處','达':'達','经':'經','过':'過','后':'後','环':'環','岛':'島','桥':'橋','阶':'階','楼':'樓','调':'調','头':'頭','离':'離','开':'開','将':'將','约':'約','尽':'盡','门':'門','场':'場','广':'廣','车':'車','马':'馬','号':'號','区':'區','线':'線','层':'層','级':'級','条':'條','于':'於','为':'為','时':'時','内':'內','两':'兩','运':'運','动':'動','渡':'渡','轮':'輪','乘':'乘','坐':'坐','穿':'穿','越':'越','横':'橫','标':'標','志':'誌','叉':'叉','岔':'岔','汇':'匯','并':'並','从':'從','沿':'沿','对':'對','面':'面','径':'徑','电':'電','梯':'梯','扶':'扶','个':'個','这':'這','里':'裡','还':'還','术':'術','迹':'跡','临':'臨','车':'車'};
function toTrad(text, keep){
  const hold = [];
  let t = text;
  (keep || []).forEach((n, i) => { if (n && t.includes(n)) { hold.push(n); t = t.split(n).join('\u0001' + (hold.length - 1) + '\u0002'); } });
  t = t.replace(/[一-鿿]/g, c => S2T[c] || c).replace(/(\d+(?:\.\d+)?)\s*米/g, '$1 公尺');
  return t.replace(/\u0001(\d+)\u0002/g, (_, i) => hold[+i]);
}

/* ---------- network ---------- */
async function vpost(path, body){
  const r = await fetch(VALHALLA + path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || ('路線服務錯誤 ' + r.status)); e.code = j.error_code; throw e; }
  return j;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
let lastNomi = 0;
async function nominatim(q){
  const wait = 1100 - (Date.now() - lastNomi); if (wait > 0) await sleep(wait);
  lastNomi = Date.now();
  const u = NOMINATIM + '?' + new URLSearchParams({q, format:'jsonv2', limit:'1', 'accept-language':'zh-TW'});
  const r = await fetch(u); if (!r.ok) throw new Error('地址查詢服務錯誤 ' + r.status);
  return (await r.json())[0] || null;
}
async function geocode(q){
  /* Nominatim 對台灣門牌的覆蓋不完整：依序退到 巷/弄 → 路段 → 行政區 */
  const t = q.trim().replace(/臺/g, '台');
  const tries = [q.trim()];
  const a = t.replace(/\d+(之\d+)?號.*$/, ''), b = a.replace(/\d+弄.*$/, ''), c = b.replace(/\d+巷.*$/, '');
  const d = (t.match(/^.*?[市縣].*?[區鄉鎮市](?!場)/) || [])[0];
  for (const x of [a, b, c, d]) if (x && x.length > 1 && !tries.includes(x)) tries.push(x);
  for (let i = 0; i < tries.length; i++) {
    const r = await nominatim(tries[i]);
    if (r) return {lat:+r.lat, lon:+r.lon, label:r.display_name.split(',').slice(0, 3).join(','), approx:i > 0, used:tries[i]};
  }
  return null;
}
async function overpass(p, radius){
  const q = `[out:json][timeout:25];(nwr["emergency"="assembly_point"](around:${radius},${p.lat},${p.lon});nwr["social_facility"="shelter"](around:${radius},${p.lat},${p.lon});nwr["emergency"="shelter"](around:${radius},${p.lat},${p.lon}););out center tags 80;`;
  const r = await fetch(OVERPASS, {method:'POST', body:new URLSearchParams({data:q})});
  if (!r.ok) throw new Error('OpenStreetMap 查詢忙碌中（' + r.status + '），請稍後再試');
  return (await r.json()).elements || [];
}
async function overpassOpen(p, radius){
  const q = `[out:json][timeout:25];(way["leisure"="park"](around:${radius},${p.lat},${p.lon});way["leisure"="pitch"](around:${radius},${p.lat},${p.lon});way["amenity"="school"](around:${radius},${p.lat},${p.lon}););out center tags 60;`;
  const r = await fetch(OVERPASS, {method:'POST', body:new URLSearchParams({data:q})});
  if (!r.ok) return [];
  return (await r.json()).elements || [];
}

/* ---------- state ---------- */
const S = {start:null, dangers:[], cands:[], chosen:null, result:null, busy:false, marking:false};
try { S.dangers = JSON.parse(localStorage.getItem('qs-dangers') || '[]').filter(z => isFinite(z.lat) && isFinite(z.lon) && z.r > 0); } catch (e) { S.dangers = []; }
const saveDangers = () => { try { localStorage.setItem('qs-dangers', JSON.stringify(S.dangers)); } catch (e) {} };
const opts = () => ({
  dis:+$('#sh-dis').value, danger:$('#sh-a-danger').checked, bridge:$('#sh-a-bridge').checked,
  tunnel:$('#sh-a-tunnel').checked, alley:$('#sh-a-alley').checked, steps:$('#sh-a-steps').checked, detour:+$('#sh-detour').value});

/* ---------- map ---------- */
let map = null, lay = {};
const pinIcon = (txt, c) => L.divIcon({className:'', html:`<div class="pin" style="--c:${c}">${esc(txt)}</div>`, iconSize:[26, 26], iconAnchor:[13, 13]});
function ensureMap(){
  if (map || !window.L) return;
  map = L.map('smap', {zoomControl:true}).setView([23.7, 121], 7);
  QS.baseTiles(map);
  for (const k of ['danger', 'avoid', 'route', 'risk', 'cands', 'start']) lay[k] = L.layerGroup().addTo(map);
  map.on('click', e => {
    const p = {lat:e.latlng.lat, lon:((e.latlng.lng + 540) % 360) - 180};
    if (S.marking) { S.dangers.push({id:Date.now(), lat:p.lat, lon:p.lon, r:+$('#sh-rad').value}); saveDangers(); drawDangers(); if (S.start) plan(); return; }
    setStart({...p, label:'地圖上選的位置', src:'map'});
  });
  drawDangers();
}
function drawStart(){
  lay.start.clearLayers();
  if (!S.start) return;
  const m = L.marker([S.start.lat, S.start.lon], {draggable:true, icon:pinIcon('起', '#ffd166'), zIndexOffset:1000}).addTo(lay.start);
  m.on('dragend', () => { const ll = m.getLatLng(); setStart({lat:ll.lat, lon:ll.lng, label:'手動調整的位置', src:'drag'}); });
  if (S.start.acc && S.start.acc < 2000) L.circle([S.start.lat, S.start.lon], {radius:S.start.acc, color:'#ffd166', weight:1, fillOpacity:.06}).addTo(lay.start);
}
function drawDangers(){
  if (!map) return;
  lay.danger.clearLayers();
  for (const z of S.dangers) L.circle([z.lat, z.lon], {radius:z.r, color:'#ff4d3d', weight:2, fillColor:'#ff4d3d', fillOpacity:.25}).bindTooltip('危險區').addTo(lay.danger);
  $('#sh-dlist').innerHTML = S.dangers.length ? S.dangers.map((z, i) => `<li><span>危險區 ${i + 1}・半徑 <span class="n">${z.r}</span> m</span><button type="button" data-i="${i}" aria-label="移除危險區 ${i + 1}">✕</button></li>`).join('')
    + (S.dangers.length > 1 ? '<li style="background:none;border:0;padding:0"><button class="btn" type="button" id="sh-dclear" style="width:100%">清除全部危險區</button></li>' : '')
    : '<li style="background:none;border:0;padding:0;color:var(--dim)">按「在地圖上標記」後點地圖，就能把封路、倒塌或火災的位置設為不能通過。</li>';
}
$('#sh-dlist').addEventListener('click', e => {
  if (e.target.id === 'sh-dclear') { S.dangers = []; }
  else { const b = e.target.closest('[data-i]'); if (!b) return; S.dangers.splice(+b.dataset.i, 1); }
  saveDangers(); drawDangers(); if (S.start) plan();
});
$('#sh-mark').addEventListener('click', () => {
  S.marking = !S.marking;
  $('#sh-mark').setAttribute('aria-pressed', S.marking);
  $('#sh-mark').textContent = S.marking ? '完成標記' : '在地圖上標記';
  $('#smap').classList.toggle('marking', S.marking);
  if (S.marking) toast('點地圖就會加入危險區，完成後再按一次按鈕');
});

/* ---------- start point ---------- */
function setStart(p){
  S.start = p;
  const where = inTaiwan(p) ? '台灣・使用消防署避難收容處所' : '台灣以外・使用 OpenStreetMap 避難集合點';
  $('#sh-start').innerHTML = `<b>${esc(p.label)}</b><br><span class="n">${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}</span>${p.acc ? `・誤差約 ${Math.round(p.acc)} m` : ''}<br>${where}`
    + (p.approx ? `<br><span style="color:var(--gold)">找不到完整門牌，先定位到「${esc(p.used)}」，請拖曳黃色標記到正確位置。</span>` : '');
  $('#sh-go').disabled = false;
  ensureMap(); drawStart();
  map.setView([p.lat, p.lon], Math.max(map.getZoom(), 15));
  if (window.innerWidth < 900) $('#smap').scrollIntoView({behavior:'smooth', block:'start'});
  plan();
}
$('#sh-gps').addEventListener('click', () => {
  if (!navigator.geolocation) { toast('這個瀏覽器不支援定位，請改輸入地址'); return; }
  const b = $('#sh-gps'); b.disabled = true; b.textContent = '定位中…';
  navigator.geolocation.getCurrentPosition(pos => {
    b.disabled = false; b.textContent = '使用我目前的位置';
    setStart({lat:pos.coords.latitude, lon:pos.coords.longitude, acc:pos.coords.accuracy, label:'我目前的位置', src:'gps'});
  }, err => {
    b.disabled = false; b.textContent = '使用我目前的位置';
    toast(err.code === 1 ? '定位權限被拒絕，請在瀏覽器設定允許，或改輸入地址' : '無法取得位置（' + err.message + '），請改輸入地址');
  }, {enableHighAccuracy:true, timeout:15000, maximumAge:30000});
});
$('#sh-addr').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('#sh-q').value.trim(); if (!q) return;
  $('#sh-start').textContent = '正在查詢地址…';
  try {
    const g = await geocode(q);
    if (!g) { $('#sh-start').textContent = '找不到這個地址，試試輸入地標或路名，或直接點地圖'; return; }
    setStart({...g, src:'addr'});
  } catch (err) { $('#sh-start').textContent = '地址查詢失敗：' + err.message; }
});
$('#sh-go').addEventListener('click', () => S.start && plan());
['#sh-dis', '#sh-a-danger', '#sh-a-bridge', '#sh-a-tunnel', '#sh-a-alley', '#sh-a-steps', '#sh-detour'].forEach(s => $(s).addEventListener('change', () => S.start && plan()));

/* ---------- candidates ---------- */
async function findCandidates(p, o, n = 8){
  if (inTaiwan(p) && TW.length) {
    const list = TW.filter(s => !o.dis || (s.dis & o.dis)).map(s => ({...s, km:hav(p, s)})).sort((a, b) => a.km - b.km).slice(0, n);
    return {list, source:'內政部消防署 避難收容處所'};
  }
  let el = [];
  for (const rad of [2500, 6000]) { el = await overpass(p, rad); if (el.length >= 3) break; }
  let source = 'OpenStreetMap 避難集合點';
  if (!el.length) { el = await overpassOpen(p, 1500); source = 'OpenStreetMap 公園、運動場、學校（非官方避難點）'; }
  const list = el.map(x => {
    const c = x.center || x, t = x.tags || {};
    return {id:'osm' + x.type[0] + x.id, lat:c.lat, lon:c.lon, name:t['name:zh'] || t.name || (t.emergency === 'assembly_point' ? '避難集合點' : t.leisure === 'park' ? '公園' : t.amenity === 'school' ? '學校' : '避難處所'),
      addr:[t['addr:city'], t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), cap:+t.capacity || 0, dis:0, flags:0, src:'OpenStreetMap',
      eq:t['assembly_point:earthquake'] === 'yes'};
  }).filter(s => isFinite(s.lat)).map(s => ({...s, km:hav(p, s)})).sort((a, b) => (b.eq - a.eq) || (a.km - b.km)).slice(0, n);
  return {list, source};
}

/* ---------- safe routing ---------- */
/* 電梯一律避開：震後可能停電受困 */
const costing = o => ({pedestrian:{alley_factor:o.alley ? 8 : 2, step_penalty:o.steps ? 600 : 0, elevator_penalty:3600, walking_speed:4.5}});
async function attrs(trip){
  const j = await vpost('/trace_attributes', {encoded_polyline:trip.legs[0].shape, shape_match:'edge_walk', costing:'pedestrian',
    filters:{attributes:['edge.bridge', 'edge.tunnel', 'edge.length', 'edge.begin_shape_index', 'edge.end_shape_index', 'edge.names'], action:'include'}});
  const pts = decode6(trip.legs[0].shape);
  const risky = (j.edges || []).filter(e => (e.bridge && e.length >= BRIDGE_MIN_KM) || e.tunnel).map(e => ({
    kind:e.bridge ? 'bridge' : 'tunnel', km:e.length, name:(e.names || [])[0] || '', pts:pts.slice(e.begin_shape_index, e.end_shape_index + 1)}));
  return {pts, risky};
}
function score(t, a, o){
  let pen = 0;
  for (const r of a.risky) if ((r.kind === 'bridge' && o.bridge) || (r.kind === 'tunnel' && o.tunnel)) pen += r.km * 4 + 0.15;
  return t.summary.length + pen;
}
const counted = (a, o) => a.risky.filter(r => (r.kind === 'bridge' && o.bridge) || (r.kind === 'tunnel' && o.tunnel));
async function safeRoute(from, to, o){
  const userPolys = o.danger ? S.dangers.map(z => circlePoly(z, z.r)) : [];
  const zoneHit = o.danger && S.dangers.find(z => inCircle(from, z) || inCircle(to, z));
  if (zoneHit) throw new Error(inCircle(from, zoneHit) ? '起點在你標記的危險區內，請先離開危險區或移除該標記' : '這個避難處所在危險區內');
  const base = {locations:[{lat:from.lat, lon:from.lon}, {lat:to.lat, lon:to.lon}], costing:'pedestrian', costing_options:costing(o), language:'zh-CN', units:'kilometers'};
  let r;
  try { r = await vpost('/route', {...base, exclude_polygons:userPolys, alternates:2}); }
  catch (e) { if (userPolys.length) throw new Error('標記的危險區擋住了所有步行路線，請移除部分危險區或換一個避難處所'); throw e; }
  const trips = [r.trip, ...(r.alternates || []).map(a => a.trip)];
  const shortest = Math.min(...trips.map(t => t.summary.length));
  const limit = shortest * (1 + o.detour);
  const evals = [];
  for (const t of trips) evals.push({t, a:await attrs(t)});
  const allowed = evals.filter(x => x.t.summary.length <= limit + 1e-9);
  allowed.sort((x, y) => score(x.t, x.a, o) - score(y.t, y.a, o));
  let best = allowed[0];
  const notes = [], avoidPolys = [];
  const before = counted(evals[0].a, o).length;
  /* 還有橋梁/隧道：把那幾段框起來排除，再試一次 */
  for (let round = 0; round < 2 && counted(best.a, o).length; round++) {
    counted(best.a, o).forEach(seg => avoidPolys.push(bboxPoly(seg.pts, 12)));
    let alt = null;
    try { const r2 = await vpost('/route', {...base, exclude_polygons:[...userPolys, ...avoidPolys]}); alt = {t:r2.trip}; alt.a = await attrs(alt.t); } catch (e) { break; }
    if (alt.t.summary.length <= limit && score(alt.t, alt.a, o) < score(best.t, best.a, o)) best = alt; else break;
  }
  const left = counted(best.a, o);
  const riskM = a => Math.round(counted(a, o).reduce((x, r) => x + r.km, 0) * 1000);
  const more = Math.round((best.t.summary.length / shortest - 1) * 100);
  if (o.bridge || o.tunnel) {
    if (before && left.length < before) notes.push({c:'ok', t:`已繞開 ${before - left.length} 處橋梁或隧道` + (more > 0 ? `，多走 ${more}%` : '')});
    else if (before && riskM(best.a) < riskM(evals[0].a) - 10) notes.push({c:'ok', t:`改走橋梁、隧道較短的路線：經過的長度從 ${riskM(evals[0].a)} m 減為 ${riskM(best.a)} m` + (more > 0 ? `，多走 ${more}%` : '')});
    if (left.length) notes.push({c:'warn', t:`仍會經過 ${left.map(r => (r.kind === 'bridge' ? '橋梁' : '隧道') + (r.name ? '「' + r.name + '」' : '') + ' ' + Math.round(r.km * 1000) + ' m').join('、')}：在多走 ${Math.round(o.detour * 100)}% 以內找不到能避開的路線。通過前請先確認沒有明顯損壞。`});
    if (!before && !left.length) notes.push({c:'ok', t:'這條路線沒有經過 20 公尺以上的橋梁或隧道'});
  }
  if (o.danger && S.dangers.length) notes.push({c:'ok', t:`已排除你標記的 ${S.dangers.length} 個危險區`});
  return {trip:best.t, a:best.a, notes, avoidPolys, shortest};
}

/* ---------- plan ---------- */
let planSeq = 0;
async function plan(targetId){
  if (!S.start) return;
  const seq = ++planSeq, o = opts();
  ensureMap();
  const res = $('#sh-result');
  res.innerHTML = '<p class="empty">正在尋找附近的避難處所…</p>';
  try {
    if (!targetId) {
      const {list, source} = await findCandidates(S.start, o);
      if (seq !== planSeq) return;
      if (!list.length) { res.innerHTML = '<div class="card empty">附近 6 公里內找不到避難處所資料。請改往空曠、遠離建築物與電線桿的地方，並依當地政府指示行動。</div>'; drawCands([]); return; }
      res.innerHTML = '<p class="empty">正在比較步行時間…</p>';
      try {
        const m = await vpost('/sources_to_targets', {sources:[{lat:S.start.lat, lon:S.start.lon}], targets:list.map(s => ({lat:s.lat, lon:s.lon})), costing:'pedestrian', costing_options:costing(o)});
        m.sources_to_targets[0].forEach((c, i) => { list[i].walk = c.time != null ? {s:c.time, km:c.distance} : null; });
      } catch (e) { list.forEach(s => { s.walk = {s:s.km * 1.3 / 4.5 * 3600, km:s.km * 1.3, est:true}; }); }
      S.cands = list.filter(s => s.walk).sort((a, b) => a.walk.s - b.walk.s).slice(0, 5);
      S.source = source;
      if (o.danger) S.cands = S.cands.filter(s => !S.dangers.some(z => inCircle(s, z)));
      if (!S.cands.length) throw new Error('附近的避難處所都無法步行抵達或位在危險區內');
    }
    const dest = S.cands.find(s => s.id === targetId) || S.cands[0];
    S.chosen = dest;
    drawCands(S.cands);
    res.innerHTML = `<p class="empty">正在規劃前往「${esc(dest.name)}」的安全路線…</p>`;
    const r = await safeRoute(S.start, dest, o);
    if (seq !== planSeq) return;
    S.result = r;
    drawRoute(r);
    renderResult(r, dest);
  } catch (e) {
    if (seq !== planSeq) return;
    lay.route.clearLayers(); lay.risk.clearLayers(); lay.avoid.clearLayers();
    res.innerHTML = `<ul class="notes" style="margin-top:18px"><li class="bad">${esc(e.message)}</li></ul>` + (S.cands.length ? candList() : '');
    bindCands();
  }
}
function drawCands(list){
  lay.cands.clearLayers();
  list.forEach((s, i) => L.marker([s.lat, s.lon], {icon:pinIcon(i + 1, s === S.chosen ? '#4cc9f0' : '#8d97a8')})
    .bindTooltip(`${esc(s.name)}${s.walk ? '・步行約 ' + Math.round(s.walk.s / 60) + ' 分' : ''}`).on('click', () => plan(s.id)).addTo(lay.cands));
}
function drawRoute(r){
  lay.route.clearLayers(); lay.risk.clearLayers(); lay.avoid.clearLayers();
  r.avoidPolys.forEach(p => L.polygon(p.map(([lo, la]) => [la, lo]), {color:'#ffd166', weight:1, dashArray:'4 4', fillOpacity:.08}).addTo(lay.avoid));
  L.polyline(r.a.pts, {color:'#06080c', weight:9, opacity:.7}).addTo(lay.route);
  const line = L.polyline(r.a.pts, {color:'#4cc9f0', weight:5}).addTo(lay.route);
  counted(r.a, opts()).forEach(seg => L.polyline(seg.pts, {color:'#ffd166', weight:7}).bindTooltip((seg.kind === 'bridge' ? '橋梁' : '隧道') + (seg.name ? '：' + esc(seg.name) : '')).addTo(lay.risk));
  map.fitBounds(line.getBounds().pad(0.2), {maxZoom:17});
}
function candList(){
  return `<div class="card"><h3>附近的避難處所 <small>${esc(S.source || '')}</small></h3><ul class="cands">${S.cands.map((s, i) => `<li><button type="button" class="cand${s === S.chosen ? ' on' : ''}" data-id="${esc(s.id)}">
      <span class="pin" style="--c:${s === S.chosen ? '#4cc9f0' : '#8e96a3'}">${i + 1}</span>
      <span><b>${esc(s.name)}</b><small>${esc(s.addr || '')}${s.cap ? '・可收容 ' + s.cap + ' 人' : ''}</small></span>
      <span class="t">${Math.round(s.walk.s / 60)} 分<small>${s.walk.km.toFixed(1)} km${s.walk.est ? '（估）' : ''}</small></span></button></li>`).join('')}</ul></div>`;
}
function bindCands(){ document.querySelectorAll('#sh-result .cand').forEach(b => b.addEventListener('click', () => plan(b.dataset.id))); }
function renderResult(r, d){
  const t = r.trip, man = t.legs[0].maneuvers;
  const flags = d.flags ? [d.flags & 1 ? '室內' : '', d.flags & 2 ? '室外' : '', d.flags & 4 ? '適合避難弱者' : ''].filter(Boolean).join('・') : '';
  const disTxt = d.dis ? DIS.filter((_, i) => d.dis & (1 << i)).join('、') : '';
  const gmap = 'https://www.google.com/maps/dir/?api=1&' + new URLSearchParams({origin:S.start.lat + ',' + S.start.lon, destination:d.lat + ',' + d.lon, travelmode:'walking'});
  const near = QS.state.data.filter(q => hav(S.start, q) < 300).sort((a, b) => b.time - a.time);
  const nearTxt = near.length ? `目前資料集中，300 公里內有 ${near.length} 起地震，最近一起是 ${QS.rel(near[0].time)}的 M${QS.fMag(near[0].mag)}（${esc(near[0].region)}）。` : '';
  $('#sh-result').innerHTML = `<div class="card rsum">
      <div><h2>${esc(d.name)}</h2><p class="meta">${esc(d.addr || '')}${d.cap ? '・預計收容 ' + d.cap + ' 人' : ''}${flags ? '・' + flags : ''}${disTxt ? '<br>適用：' + esc(disTxt) : ''}<br>資料來源：${esc(d.src === '消防署' ? '內政部消防署' : S.source)}</p></div>
      <div class="big">${Math.round(t.summary.time / 60)} 分<small>步行 ${t.summary.length.toFixed(2)} km</small></div>
      <ul class="notes">${r.notes.map(n => `<li class="${n.c}">${esc(n.t)}</li>`).join('')}${nearTxt ? `<li>${esc(nearTxt)}</li>` : ''}</ul>
      <div style="grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="${esc(gmap)}" target="_blank" rel="noopener">用 Google 地圖開啟 ↗</a><button class="btn" type="button" id="sh-replan">重新規劃</button></div>
    </div>
    <div class="shcols">
      ${candList()}
      <div class="card"><h3>步行指引</h3><ol class="steps">${man.map(m => `<li><span>${esc(toTrad(m.instruction, m.street_names))}</span><span class="d">${m.length ? Math.round(m.length * 1000) + ' m' : ''}</span></li>`).join('')}</ol></div>
    </div>
    <p class="disclaimer">路線依 OpenStreetMap 路網計算，無法得知震後的即時路況。請以現場狀況與政府、消防人員指示為準；避難收容處所需由地方政府開設後才會開放。緊急狀況請撥 119。</p>`;
  bindCands();
  $('#sh-replan').addEventListener('click', () => plan());
}

/* ---------- public API (used by chat tools) ---------- */
QS.shelter = {
  get start(){ return S.start; },
  setStart(p){ QS.go('shelter'); setTimeout(() => setStart(p), 80); },
  async nearest(p, n = 5, dis = 2){
    const {list, source} = await findCandidates(p, {dis}, n);
    return {source, list:list.map(s => ({id:s.id, name:s.name, address:s.addr, capacity:s.cap || null, straight_km:+s.km.toFixed(2), lat:s.lat, lon:s.lon}))};
  },
  geocode,
  _safeRoute:(from, to, o) => safeRoute(from, to, {...opts(), ...o})   /* 除錯用 */
};
QS.views.shelter = () => { ensureMap(); setTimeout(() => map && map.invalidateSize(), 60); };
if (window.matchMedia('(min-width: 901px)').matches || S.dangers.length) $('#sh-adv').open = true;
drawDangers();
})();
