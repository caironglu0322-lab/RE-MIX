/* QuakeScope 地震助理
 * 架構：工具呼叫（function calling）為主，知識庫檢索（search_knowledge）是其中一個工具。
 *  - 即時資料（最新地震、指定時間地區、事件細節）→ 直接呼叫 USGS API，永遠是最新的，不放進向量庫
 *  - 靜態知識（震度分級、防災、名詞）→ data/kb.js 的小型知識庫，用 BM25 檢索
 *  - 網站操作（在地球上顯示、規劃避難路線）→ 前端工具直接操作頁面
 * 模型 API 由 server/server.mjs 代理（保護 API key），格式為 OpenAI 相容的 /chat/completions。 */
(() => {
const QS = window.QS;
const {esc} = QS;
const $ = s => document.querySelector(s);
const CFG = Object.assign({
  endpoint:(location.protocol === 'file:' ? 'http://localhost:8787' : '') + '/api/chat',
  maxSteps:6, maxHistory:24
}, window.QUAKE_CHAT_CONFIG || {});

/* ---------- knowledge search (BM25 over CJK bigrams + latin words) ---------- */
const STOP = new Set(['什麼', '是什', '為什', '怎麼', '麼做', '如何', '哪些', '有什', '可以', '一下', '請問', '告訴', '我們', '你們', '的是', '是不', '不是', '這個', '那個', '要怎', '會不', '多少']);
function tokens(s){
  const t = String(s).toLowerCase(), out = [];
  for (const w of t.match(/[a-z0-9.]+/g) || []) if (w.length > 1) out.push(w);
  for (const w of t.match(/[a-z0-9]+[\u3400-\u9fff]/g) || []) out.push(w);   /* b值、921地 這類混合詞 */
  for (const run of t.match(/[㐀-鿿]+/g) || []) {
    if (run.length === 1) out.push(run);
    for (let i = 0; i < run.length - 1; i++) out.push(run.slice(i, i + 2));
  }
  return out.filter(x => !STOP.has(x));
}
const KB = (window.QUAKE_KB || []).map(d => {
  const tf = new Map();
  const add = (s, w) => tokens(s).forEach(k => tf.set(k, (tf.get(k) || 0) + w));
  add(d.title, 3); add(d.tags, 2); add(d.text, 1);
  let len = 0; tf.forEach(v => len += v);
  return {d, tf, len};
});
const avgLen = KB.reduce((a, x) => a + x.len, 0) / Math.max(1, KB.length);
const df = new Map(); KB.forEach(x => x.tf.forEach((_, k) => df.set(k, (df.get(k) || 0) + 1)));
function searchKB(q, k = 3){
  const qt = [...new Set(tokens(q))], N = KB.length;
  return KB.map(x => {
    let s = 0;
    for (const t of qt) { const f = x.tf.get(t); if (!f) continue;
      const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5));
      s += idf * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * x.len / avgLen)); }
    return {s, d:x.d};
  }).filter(x => x.s > 0.5).sort((a, b) => b.s - a.s).slice(0, k).map(x => ({id:x.d.id, title:x.d.title, text:x.d.text, source:x.d.source, score:+x.s.toFixed(2)}));
}

/* ---------- tools ---------- */
const REGION_ENUM = ['global', 'taiwan', 'japan', 'sea', 'andes', 'usw'];
const TOOLS = [
  {name:'search_earthquakes', description:'查詢 USGS 全球地震目錄（1900 年至今，資料每分鐘更新）。凡是問到最近、今天、某段期間、某地區的地震，都要用這個工具，不要憑記憶回答。日期是台北時間。回傳的規模多為 Mw，可能與台灣氣象署的芮氏規模不同。',
   parameters:{type:'object', properties:{
     start_date:{type:'string', description:'開始日期 YYYY-MM-DD（台北時間），預設 7 天前'},
     end_date:{type:'string', description:'結束日期 YYYY-MM-DD（台北時間，含當天），預設今天'},
     min_magnitude:{type:'number'}, max_magnitude:{type:'number'},
     region:{type:'string', enum:REGION_ENUM, description:'預設範圍：global 全球、taiwan 台灣周邊、japan 日本、sea 東南亞、andes 南美西岸、usw 美國西岸。若給了 latitude/longitude/radius_km 則以圓形範圍為準'},
     latitude:{type:'number'}, longitude:{type:'number'}, radius_km:{type:'number', description:'以 latitude/longitude 為中心的半徑（公里）'},
     order_by:{type:'string', enum:['time', 'magnitude'], description:'time = 最新在前，magnitude = 最大在前'},
     limit:{type:'integer', description:'回傳筆數 1–30，預設 10'},
     show_on_site:{type:'boolean', description:'true 時同時把結果（最多 2000 筆）載入網站的地球、統計與分類頁'}}}},
  {name:'get_earthquake_detail', description:'用 USGS 事件 id 取得單一地震的詳細資料：有感回報、最大震度（MMI）、PAGER 警報、海嘯旗標、可用的分析產品等。',
   parameters:{type:'object', properties:{id:{type:'string'}}, required:['id']}},
  {name:'search_knowledge', description:'檢索站內地震知識庫：規模與震度、台灣震度分級、國家級警報、地震時與地震後怎麼做、避難收容處所、海嘯、餘震、預測與預警、台灣板塊、深度分類、規模類型差異、能量、b 值、土壤液化、PAGER、921 與 0403 等。回答概念、制度與防災問題前先查。',
   parameters:{type:'object', properties:{query:{type:'string'}, top_k:{type:'integer', description:'1–5，預設 3'}}, required:['query']}},
  {name:'get_site_context', description:'取得網站目前狀態：使用者在哪一頁、目前資料集與其中最大與最新的地震、地球的篩選、避難頁設定的起點。使用者說「這個」「畫面上」「目前的資料」時使用。', parameters:{type:'object', properties:{}}},
  {name:'focus_earthquake', description:'在 3D 地球上飛到某一起地震並打開詳細資料卡。', parameters:{type:'object', properties:{id:{type:'string'}}, required:['id']}},
  {name:'filter_globe', description:'讓首頁地球只顯示目前資料集中符合條件的地震；全部參數留空代表清除篩選。',
   parameters:{type:'object', properties:{min_magnitude:{type:'number'}, max_magnitude:{type:'number'}, max_depth_km:{type:'number'}, min_depth_km:{type:'number'}, region_contains:{type:'string', description:'地區名稱包含的文字，例如 台灣、日本、Alaska'}}}},
  {name:'get_user_location', description:'向瀏覽器要求使用者的 GPS 位置（會跳出權限詢問）。只有在使用者要找附近避難處所或附近地震、且沒有提供地址時才使用。回傳的座標已四捨五入到約 100 公尺。', parameters:{type:'object', properties:{}}},
  {name:'find_nearest_shelters', description:'找最近的避難處所（台灣：內政部消防署避難收容處所；其他地區：OpenStreetMap 避難集合點）。位置可給座標、地址，或用 use_my_location 使用已取得的 GPS 位置。回傳直線距離，實際步行路線請用 open_shelter_route。',
   parameters:{type:'object', properties:{latitude:{type:'number'}, longitude:{type:'number'}, address:{type:'string'}, use_my_location:{type:'boolean'},
     disaster:{type:'string', enum:['earthquake', 'tsunami', 'flood', 'all'], description:'預設 earthquake'}, limit:{type:'integer', description:'1–8，預設 5'}}}},
  {name:'open_shelter_route', description:'切換到避難頁，以指定位置為起點，自動規劃到最近避難處所、避開危險路段的步行路線。',
   parameters:{type:'object', properties:{latitude:{type:'number'}, longitude:{type:'number'}, address:{type:'string'}, use_my_location:{type:'boolean'}}}},
  {name:'navigate', description:'切換網站頁面。', parameters:{type:'object', properties:{page:{type:'string', enum:['home', 'search', 'stats', 'classify', 'shelter']}}, required:['page']}}
];
const TOOL_LABEL = {search_earthquakes:'查詢 USGS 地震目錄', get_earthquake_detail:'讀取事件細節', search_knowledge:'檢索知識庫', get_site_context:'讀取網站狀態',
  focus_earthquake:'在地球上定位', filter_globe:'篩選地球', get_user_location:'取得你的位置', find_nearest_shelters:'尋找避難處所', open_shelter_route:'規劃避難路線', navigate:'切換頁面'};

let userLoc = null;   /* 精確座標只留在瀏覽器；給模型的是四捨五入值 */
const round3 = v => Math.round(v * 1000) / 1000;
const ymd = t => QS.fDate(t);
const compact = d => ({id:d.id, time_taipei:QS.fTime(d.time), magnitude:d.mag, mag_type:d.magType, depth_km:d.depth != null ? Math.round(d.depth * 10) / 10 : null,
  region:d.region, place:d.place, lat:round3(d.lat), lon:round3(d.lon), tsunami_flag:!!d.tsunami, pager:d.alert !== 'none' ? d.alert : null});
function locate(){
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('瀏覽器不支援定位'));
    navigator.geolocation.getCurrentPosition(p => { userLoc = {lat:p.coords.latitude, lon:p.coords.longitude, acc:p.coords.accuracy}; res(userLoc); },
      e => rej(new Error(e.code === 1 ? '使用者拒絕提供位置' : '無法取得位置：' + e.message)), {enableHighAccuracy:true, timeout:15000, maximumAge:60000});
  });
}
async function resolvePlace(a){
  if (isFinite(a.latitude) && isFinite(a.longitude)) return {lat:+a.latitude, lon:+a.longitude, label:'指定座標'};
  if (a.address) { const g = await QS.shelter.geocode(a.address); if (!g) throw new Error('找不到地址：' + a.address); return g; }
  if (a.use_my_location) { if (!userLoc) await locate(); return {...userLoc, label:'我目前的位置'}; }
  if (QS.shelter.start) return QS.shelter.start;
  throw new Error('need_location：請向使用者索取地址，或在使用者同意後呼叫 get_user_location');
}
async function fetchEvent(id){
  const j = await QS.getJSON(QS.API + 'query?' + new URLSearchParams({eventid:id, format:'geojson'}));
  return j.type === 'Feature' ? j : (j.features || [])[0];
}
async function openEvent(id){
  const local = QS.state.data.find(d => d.id === id);
  if (local) return QS.focus(id);
  const f = await fetchEvent(id); if (!f) return false;
  const d = QS.norm(f); QS.showDetail(d); if (QS.cur === 'home') QS.flyTo(d); return true;
}

const RUN = {
  async search_earthquakes(a){
    const now = Date.now();
    const s = a.start_date || ymd(now - 7 * 86400e3), e = a.end_date || ymd(now);
    const p = new URLSearchParams({format:'geojson', starttime:new Date(s + 'T00:00:00+08:00').toISOString(), endtime:new Date(e + 'T23:59:59+08:00').toISOString(),
      orderby:a.order_by === 'magnitude' ? 'magnitude' : 'time', eventtype:'earthquake'});
    if (a.min_magnitude != null) p.set('minmagnitude', a.min_magnitude);
    if (a.max_magnitude != null) p.set('maxmagnitude', a.max_magnitude);
    let where = QS.REGION_NAME[a.region] || '全球';
    if (isFinite(a.latitude) && isFinite(a.longitude) && a.radius_km) {
      p.set('latitude', a.latitude); p.set('longitude', a.longitude); p.set('maxradiuskm', Math.min(20000, a.radius_km)); where = `(${round3(a.latitude)}, ${round3(a.longitude)}) 半徑 ${a.radius_km} km`;
    } else if (QS.REGIONS[a.region]) { const b = QS.REGIONS[a.region]; p.set('minlatitude', b[0]); p.set('maxlatitude', b[1]); p.set('minlongitude', b[2]); p.set('maxlongitude', b[3]); }
    const c = await QS.getJSON(QS.API + 'count?' + p);
    const lim = Math.max(1, Math.min(30, a.limit || 10));
    if (!c.count) return {total:0, query:{start_date:s, end_date:e, region:where}, events:[]};
    p.set('limit', a.show_on_site ? Math.min(2000, c.count) : lim);
    const j = await QS.getJSON(QS.API + 'query?' + p);
    const list = j.features.map(QS.norm);
    if (a.show_on_site) QS.setData(list, `${where}・${s} 至 ${e}` + (a.min_magnitude != null ? `・規模 ${a.min_magnitude} 以上` : ''), {kind:'query', total:c.count});
    return {total:c.count, returned:Math.min(lim, list.length), query:{start_date:s, end_date:e, region:where, min_magnitude:(a.min_magnitude != null ? a.min_magnitude : null)},
      loaded_on_site:!!a.show_on_site, events:list.slice(0, lim).map(compact), _chips:list.slice(0, 5)};
  },
  async get_earthquake_detail(a){
    const f = await fetchEvent(a.id); if (!f) return {error:'找不到這個事件 id'};
    const p = f.properties, d = QS.norm(f), pr = p.products || {};
    const pager = ((pr.losspager || [])[0] || {}).properties || {};
    const mt = ((pr['moment-tensor'] || [])[0] || {}).properties || {};
    return {...compact(d), title:p.title, status:p.status, felt_reports:p.felt, cdi:p.cdi, max_mmi:p.mmi, significance:p.sig, url:p.url,
      pager_alert:p.alert, pager_max_mmi:(pager.maxmmi != null ? pager.maxmmi : null), available_products:Object.keys(pr).filter(k => !/^(origin|phase-data|geoserve|nearby-cities|scitech-link)$/.test(k)),
      moment_tensor:mt['derived-magnitude'] ? {mw:+mt['derived-magnitude'], depth_km:+mt['derived-depth'] || null, nodal_plane_1:{strike:+mt['nodal-plane-1-strike'], dip:+mt['nodal-plane-1-dip'], rake:+mt['nodal-plane-1-rake']}} : null,
      _chips:[d]};
  },
  async search_knowledge(a){ const r = searchKB(a.query, Math.max(1, Math.min(5, a.top_k || 3))); return r.length ? {results:r} : {results:[], note:'知識庫沒有相關內容，若以一般知識回答請說明'}; },
  async get_site_context(){
    const st = QS.state, L = st.data;
    const mx = L.reduce((x, d) => (d.mag != null ? d.mag : -9) > ((x || {}).mag != null ? (x || {}).mag : -9) ? d : x, null);
    return {page:QS.cur, dataset:{label:st.label, count:L.length, total_matching:st.meta.total || L.length, largest:mx ? compact(mx) : null, latest:L.slice(0, 5).map(compact)},
      globe_filter:st.gfilter ? st.gfilter.name : null,
      shelter_start:QS.shelter.start ? {lat:round3(QS.shelter.start.lat), lon:round3(QS.shelter.start.lon), label:QS.shelter.start.label} : null};
  },
  async focus_earthquake(a){ const ok = await openEvent(a.id); if (ok && QS.cur !== 'home') QS.go('home'); return ok ? {ok:true} : {error:'找不到這個事件'}; },
  async filter_globe(a){
    const has = ['min_magnitude', 'max_magnitude', 'max_depth_km', 'min_depth_km', 'region_contains'].some(k => a[k] != null && a[k] !== '');
    if (!has) { QS.setGlobeFilter(null); return {ok:true, cleared:true}; }
    const fn = d => (a.min_magnitude == null || (d.mag != null ? d.mag : -9) >= a.min_magnitude) && (a.max_magnitude == null || (d.mag != null ? d.mag : 99) <= a.max_magnitude)
      && (a.min_depth_km == null || d.depth >= a.min_depth_km) && (a.max_depth_km == null || d.depth <= a.max_depth_km)
      && (!a.region_contains || (d.region + d.place).toLowerCase().includes(String(a.region_contains).toLowerCase()));
    const parts = [a.min_magnitude != null && `M≥${a.min_magnitude}`, a.max_magnitude != null && `M≤${a.max_magnitude}`, a.min_depth_km != null && `深≥${a.min_depth_km}km`, a.max_depth_km != null && `深≤${a.max_depth_km}km`, a.region_contains].filter(Boolean);
    QS.setGlobeFilter('助理篩選・' + parts.join('・'), fn); QS.go('home');
    return {ok:true, shown:QS.state.data.filter(fn).length, of:QS.state.data.length};
  },
  async get_user_location(){ const p = await locate(); return {lat:round3(p.lat), lon:round3(p.lon), accuracy_m:Math.round(p.acc)}; },
  async find_nearest_shelters(a){
    const p = await resolvePlace(a);
    const dis = {earthquake:2, tsunami:8, flood:1, all:0}[a.disaster || 'earthquake'];
    const r = await QS.shelter.nearest(p, Math.max(1, Math.min(8, a.limit || 5)), dis);
    return {from:{lat:round3(p.lat), lon:round3(p.lon), label:p.label}, source:r.source, shelters:r.list.map(s => ({...s, lat:round3(s.lat), lon:round3(s.lon)})),
      note:'距離為直線距離；避難收容處所須由地方政府開設後才會開放'};
  },
  async open_shelter_route(a){ const p = await resolvePlace(a); QS.shelter.setStart({lat:p.lat, lon:p.lon, label:p.label || '助理設定的位置', acc:p.acc}); return {ok:true, note:'已切換到避難頁並開始規劃，結果顯示在頁面上'}; },
  async navigate(a){ QS.go(a.page); return {ok:true}; }
};

function systemPrompt(){
  const st = QS.state;
  return `你是 QuakeScope 地震觀測台網站裡的「地震助理」。使用繁體中文與台灣用語回答，時間一律用台北時間（UTC+8）。
現在時間：${QS.fTime(Date.now())}（台北）。使用者目前在「${QS.cur}」頁，網站資料集是「${st.label}」，共 ${st.data.length} 筆。

規則：
1. 任何關於實際發生的地震（最近、今天、某段期間、某地區、某一起）都要先呼叫 search_earthquakes 或 get_earthquake_detail，不可憑記憶給出時間、規模或傷亡。
2. 概念、制度、防災問題先呼叫 search_knowledge，依檢索結果回答，並在句末標註來源（例如「（來源：中央氣象署）」）。知識庫沒有的內容可以用一般知識補充，但要說明。
3. USGS 的規模多為 Mw，和台灣中央氣象署發布的芮氏規模可能不同；談台灣地震時要提醒這點。USGS 不提供台灣各縣市震度。
4. 如果使用者表示正在地震、受困或有危險：先用 2–4 句給出立即行動（搖晃中「趴下、掩護、穩住」；建物受損就離開；海邊強烈搖晃立刻往高處），提醒撥打 119，之後才提供避難處所或其他資訊。
5. 不預測地震，也不轉述未經證實的說法（地震雲、動物預兆等），可以說明為什麼目前無法預測。
6. 需要位置時，請使用者提供地址，或徵得同意後呼叫 get_user_location；不要猜測位置。
7. 能直接在網站上展示的（地球定位、篩選、載入查詢結果、規劃避難路線）就用工具去做，並簡短告訴使用者畫面上發生了什麼。
8. 回答精簡，先給結論再補充；列點用「- 」開頭，可以用 **粗體**；連結用 [文字](網址)。`;
}

/* ---------- conversation loop ---------- */
let history = [];
let busy = false;
function trimmed(){
  if (history.length <= CFG.maxHistory) return history;
  let i = history.length - CFG.maxHistory;
  while (i < history.length && history[i].role !== 'user') i++;
  return history.slice(i);
}
async function callModel(){
  const body = {messages:[{role:'system', content:systemPrompt()}, ...trimmed()], tools:TOOLS.map(t => ({type:'function', function:t}))};
  if (window.QUAKE_MOCK && !CFG.useServer) { const m = window.QUAKE_MOCK(body.messages).choices[0].message; await new Promise(r => setTimeout(r, 350)); return m; }
  let r;
  try { r = await fetch(CFG.endpoint, {method:'POST', headers:{'Content-Type':'application/json', ...(CFG.headers || {})}, body:JSON.stringify(body)}); }
  catch (e) { throw new Error(`連不到對話伺服器（${CFG.endpoint}）。請在專案資料夾執行 node server/server.mjs，再用 http://localhost:8787 開啟本站。`); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error || {}).message || j.error || ('對話伺服器錯誤 ' + r.status));
  const m = ((j.choices || [])[0] || {}).message;
  if (!m) throw new Error('模型沒有回傳內容');
  return m;
}
async function send(text){
  if (busy || !text.trim()) return;
  busy = true; $('#chat-send').disabled = true; $('#chat-sugs').hidden = true;
  history.push({role:'user', content:text.trim()});
  addMsg('u', text.trim());
  const typing = addTyping();
  try {
    for (let step = 0; step < CFG.maxSteps; step++) {
      const m = await callModel();
      const msg = {role:'assistant', content:(m.content != null ? m.content : null)};
      if ((m.tool_calls || []).length) msg.tool_calls = m.tool_calls;
      history.push(msg);
      if (!(m.tool_calls || []).length) { typing.remove(); addMsg('a', m.content || '（沒有回覆內容）'); break; }
      if (m.content) addMsg('a', m.content);
      for (const tc of m.tool_calls) {
        const name = (tc.function || {}).name; let args = {};
        try { args = JSON.parse((tc.function || {}).arguments || '{}'); } catch (e) {}
        const line = addTool(name, args);
        let result;
        try {
          if (!RUN[name]) throw new Error('未知的工具：' + name);
          result = await RUN[name](args);
          if (result && result._chips) { chips(line, result._chips); delete result._chips; }
        } catch (e) { result = {error:e.message}; line.querySelector('i').classList.add('fail'); }
        history.push({role:'tool', tool_call_id:tc.id, content:JSON.stringify(result).slice(0, 12000)});
      }
      if (step === CFG.maxSteps - 1) { typing.remove(); addMsg('err', '步驟太多，先停在這裡。可以換個方式再問一次。'); }
    }
  } catch (e) {
    typing.remove(); addMsg('err', e.message);
    /* 失敗的這輪不留在歷史，避免下次送出不完整的 tool_calls */
    while (history.length && history[history.length - 1].role !== 'user') history.pop();
    history.pop();
  } finally { busy = false; $('#chat-send').disabled = false; typing.remove(); }
}

/* ---------- rendering ---------- */
function md(s){
  const lines = esc(s).split('\n'); let html = '', list = false, para = [];
  const inline = t => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const flush = () => { if (para.length) { html += '<p>' + para.map(inline).join('<br>') + '</p>'; para = []; } };
  for (const l of lines) {
    const m = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (m) { flush(); if (!list) { html += '<ul>'; list = true; } html += '<li>' + inline(m[1]) + '</li>'; continue; }
    if (list) { html += '</ul>'; list = false; }
    if (!l.trim()) flush(); else para.push(l);
  }
  flush(); if (list) html += '</ul>';
  return html;
}
const box = () => $('#chat-msgs');
const scroll = () => { const b = box(); b.scrollTop = b.scrollHeight; };
function addMsg(kind, text){
  const el = document.createElement('div');
  el.className = 'msg ' + kind;
  if (kind === 'a') el.innerHTML = md(text); else el.textContent = text;
  box().appendChild(el); scroll(); return el;
}
function addTyping(){ const el = document.createElement('div'); el.className = 'typing'; el.textContent = '查詢中…'; box().appendChild(el); scroll(); return el; }
function addTool(name, args){
  const el = document.createElement('div'); el.className = 'tool';
  const extra = name === 'search_knowledge' ? '：' + (args.query || '') : name === 'search_earthquakes' ? '：' + [args.region && QS.REGION_NAME[args.region], args.start_date, args.min_magnitude != null && 'M' + args.min_magnitude + '+'].filter(Boolean).join('・') : '';
  el.innerHTML = `<i>${esc((TOOL_LABEL[name] || name) + extra)}</i>`;
  const t = box().querySelector('.typing'); box().insertBefore(el, t); scroll(); return el;
}
function chips(line, list){
  for (const d of list) {
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `${QS.tile(d, true)}<span>${esc(d.region)}・${esc(QS.fTime(d.time).slice(5, 16))}</span>`;
    b.addEventListener('click', () => openEvent(d.id).catch(e => QS.toast(e.message)));
    line.appendChild(b);
  }
}

/* ---------- panel ---------- */
const SUGS = ['台灣最近一週有哪些地震？', '過去 30 天全球最大的地震', '震度和規模差在哪？', '收到國家級警報要怎麼做？', '幫我找最近的避難所'];
function greet(){
  box().innerHTML = '';
  addMsg('a', '你好，我是地震助理。我可以查詢即時地震資料、解釋地震名詞與防災知識，也能在地球上標出地震或幫你規劃避難路線。');
  $('#chat-sugs').hidden = false;
}
$('#chat-sugs').innerHTML = SUGS.map(s => `<button class="chip" type="button">${esc(s)}</button>`).join('');
$('#chat-sugs').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) send(b.textContent); });
const panel = $('#chat'), fab = $('#chat-fab');
function open(v){ panel.classList.toggle('open', v); fab.setAttribute('aria-expanded', v); if (v) setTimeout(() => $('#chat-in').focus(), 50); }
fab.addEventListener('click', () => open(!panel.classList.contains('open')));
$('#chat-close').addEventListener('click', () => open(false));
$('#chat-clear').addEventListener('click', () => { if (busy) return; history = []; greet(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && panel.classList.contains('open')) open(false);
  const tag = (document.activeElement || {}).tagName;
  if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) { e.preventDefault(); open(true); }
});
const input = $('#chat-in');
input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(120, input.scrollHeight) + 'px'; });
input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#chat-form').requestSubmit(); } });
$('#chat-form').addEventListener('submit', e => { e.preventDefault(); const v = input.value; input.value = ''; input.style.height = 'auto'; send(v); });
greet();
(window.QUAKE_MOCK && !CFG.useServer ? Promise.resolve({json:()=>({mode:'mock'})}) : fetch(CFG.endpoint.replace(/\/chat$/, '/health'))).then(r => r.json()).then(h => {
  $('#chat-mode').textContent = h.mode === 'mock' ? '展覽示範模式：回覆是固定腳本，查詢地震與避難所的流程是真的' : '模型：' + (h.model || '已連線');
}).catch(() => { $('#chat-mode').textContent = '尚未連上對話伺服器（node server/server.mjs）'; });

QS.chat = {send, searchKB, tools:TOOLS, open};
})();
