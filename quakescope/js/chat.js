/* QuakeScope 地震助理
 * 架構：工具呼叫（function calling）為主，知識庫檢索（search_knowledge）是其中一個工具。
 *  - 即時資料（最新地震、指定時間地區、事件細節）→ 直接呼叫 USGS API，永遠是最新的，不放進向量庫
 *  - 靜態知識（震度分級、防災、名詞）→ data/kb.js 的小型知識庫，用 BM25 檢索
 *  - 網站操作（在地球上顯示、規劃避難路線）→ 前端工具直接操作頁面
 * 預設是「規則式」：在瀏覽器裡解析問題、呼叫工具、用模板回覆，不需要伺服器或 API key（見下方 rule-based assistant）。
 * 想改接真正的模型：在載入本檔前設定 window.QUAKE_CHAT_CONFIG = {mode:'llm'}，並執行 server/server.mjs，
 * 模型 API 由它代理（保護 API key），格式為 OpenAI 相容的 /chat/completions。 */
(() => {
const QS = window.QS;
const {esc} = QS;
const $ = s => document.querySelector(s);
const CFG = Object.assign({
  endpoint:(location.protocol === 'file:' ? 'http://localhost:8787' : '') + '/api/chat',
  mode:'rules', maxSteps:6, maxHistory:24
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
    let where = a._where || QS.REGION_NAME[a.region] || '全球';
    if (isFinite(a.latitude) && isFinite(a.longitude) && a.radius_km) {
      p.set('latitude', a.latitude); p.set('longitude', a.longitude); p.set('maxradiuskm', Math.min(20000, a.radius_km)); where = a._where || `(${round3(a.latitude)}, ${round3(a.longitude)}) 半徑 ${a.radius_km} km`;
    } else if (QS.REGIONS[a.region]) { const b = QS.REGIONS[a.region]; p.set('minlatitude', b[0]); p.set('maxlatitude', b[1]); p.set('minlongitude', b[2]); p.set('maxlongitude', b[3]); }
    const c = await QS.getJSON(QS.API + 'count?' + p);
    const lim = Math.max(1, Math.min(30, a.limit || 10));
    if (!c.count) return {total:0, query:{start_date:s, end_date:e, region:where}, events:[]};
    p.set('limit', a.show_on_site ? Math.min(2000, c.count) : lim);
    const j = await QS.getJSON(QS.API + 'query?' + p);
    const list = j.features.map(QS.norm);
    if (a.show_on_site) QS.setData(list, `${where}・${s} 至 ${e}` + (a.min_magnitude != null ? `・規模 ${a.min_magnitude} 以上` : ''), {kind:'query', total:c.count});
    return {total:c.count, returned:Math.min(lim, list.length), query:{start_date:s, end_date:e, region:where, min_magnitude:a.min_magnitude ?? null},
      loaded_on_site:!!a.show_on_site, events:list.slice(0, lim).map(compact), _chips:list.slice(0, 5)};
  },
  async get_earthquake_detail(a){
    const f = await fetchEvent(a.id); if (!f) return {error:'找不到這個事件 id'};
    const p = f.properties, d = QS.norm(f), pr = p.products || {};
    const pager = (pr.losspager || [])[0]?.properties || {};
    const mt = (pr['moment-tensor'] || [])[0]?.properties || {};
    return {...compact(d), title:p.title, status:p.status, felt_reports:p.felt, cdi:p.cdi, max_mmi:p.mmi, significance:p.sig, url:p.url,
      pager_alert:p.alert, pager_max_mmi:pager.maxmmi ?? null, available_products:Object.keys(pr).filter(k => !/^(origin|phase-data|geoserve|nearby-cities|scitech-link)$/.test(k)),
      moment_tensor:mt['derived-magnitude'] ? {mw:+mt['derived-magnitude'], depth_km:+mt['derived-depth'] || null, nodal_plane_1:{strike:+mt['nodal-plane-1-strike'], dip:+mt['nodal-plane-1-dip'], rake:+mt['nodal-plane-1-rake']}} : null,
      _chips:[d]};
  },
  async search_knowledge(a){ const r = searchKB(a.query, Math.max(1, Math.min(5, a.top_k || 3))); return r.length ? {results:r} : {results:[], note:'知識庫沒有相關內容，若以一般知識回答請說明'}; },
  async get_site_context(){
    const st = QS.state, L = st.data;
    const mx = L.reduce((x, d) => (d.mag ?? -9) > (x?.mag ?? -9) ? d : x, null);
    return {page:QS.cur, dataset:{label:st.label, count:L.length, total_matching:st.meta.total || L.length, largest:mx ? compact(mx) : null, latest:L.slice(0, 5).map(compact)},
      globe_filter:st.gfilter ? st.gfilter.name : null,
      shelter_start:QS.shelter.start ? {lat:round3(QS.shelter.start.lat), lon:round3(QS.shelter.start.lon), label:QS.shelter.start.label} : null};
  },
  async focus_earthquake(a){ const ok = await openEvent(a.id); if (ok && QS.cur !== 'home') QS.go('home'); return ok ? {ok:true} : {error:'找不到這個事件'}; },
  async filter_globe(a){
    const has = ['min_magnitude', 'max_magnitude', 'max_depth_km', 'min_depth_km', 'region_contains'].some(k => a[k] != null && a[k] !== '');
    if (!has) { QS.setGlobeFilter(null); return {ok:true, cleared:true}; }
    const fn = d => (a.min_magnitude == null || (d.mag ?? -9) >= a.min_magnitude) && (a.max_magnitude == null || (d.mag ?? 99) <= a.max_magnitude)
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
  let r;
  try { r = await fetch(CFG.endpoint, {method:'POST', headers:{'Content-Type':'application/json', ...(CFG.headers || {})}, body:JSON.stringify(body)}); }
  catch (e) { throw new Error(`連不到對話伺服器（${CFG.endpoint}）。請在專案資料夾執行 node server/server.mjs，再用 http://localhost:8787 開啟本站。`); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || j.error || ('對話伺服器錯誤 ' + r.status));
  const m = j.choices?.[0]?.message;
  if (!m) throw new Error('模型沒有回傳內容');
  return m;
}
async function sendLLM(text){
  if (busy || !text.trim()) return;
  busy = true; $('#chat-send').disabled = true; $('#chat-sugs').hidden = true;
  history.push({role:'user', content:text.trim()});
  addMsg('u', text.trim());
  const typing = addTyping();
  try {
    for (let step = 0; step < CFG.maxSteps; step++) {
      const m = await callModel();
      const msg = {role:'assistant', content:m.content ?? null};
      if (m.tool_calls?.length) msg.tool_calls = m.tool_calls;
      history.push(msg);
      if (!m.tool_calls?.length) { typing.remove(); addMsg('a', m.content || '（沒有回覆內容）'); break; }
      if (m.content) addMsg('a', m.content);
      for (const tc of m.tool_calls) {
        const name = tc.function?.name; let args = {};
        try { args = JSON.parse(tc.function?.arguments || '{}'); } catch (e) {}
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


/* ---------- rule-based assistant (no model, no server) ----------
 * 規則式助理：從問題裡抓出「要做什麼」和條件（地區、時間、規模、地址），
 * 呼叫上面同一組工具（查 USGS、檢索知識庫、找避難所、操作網站），再用模板整理回覆。
 * 全部在瀏覽器執行，不需要伺服器或 API key。要改回真正的模型：window.QUAKE_CHAT_CONFIG = {mode:'llm'}。 */
const ctx = {lastQuery:null, lastEvents:[], lastPlace:null};

/* 中文數字（到 99）與阿拉伯數字 */
const CN = {零:0, 〇:0, 一:1, 二:2, 兩:2, 三:3, 四:4, 五:5, 六:6, 七:7, 八:8, 九:9};
function cnNum(s){
  if (/^\d+(\.\d+)?$/.test(s)) return +s;
  if (s === '半') return 0.5;
  const m = s.match(/^([一二兩三四五六七八九])?十([一二三四五六七八九])?$/);
  if (m) return (m[1] ? CN[m[1]] : 1) * 10 + (m[2] ? CN[m[2]] : 0);
  return s.length === 1 && s in CN ? CN[s] : NaN;
}
const NUM = '(\\d+(?:\\.\\d+)?|[一二兩三四五六七八九十]{1,3}|半)';

/* 地點：台灣縣市與常見地區用圓形範圍，其餘用網站內建的區域方框 */
const PLACES = [
  ['台北', 25.04, 121.56, 50], ['新北', 25.01, 121.46, 50], ['基隆', 25.13, 121.74, 50], ['桃園', 24.99, 121.30, 50], ['新竹', 24.80, 120.97, 50],
  ['苗栗', 24.56, 120.82, 50], ['台中', 24.15, 120.67, 50], ['彰化', 24.08, 120.54, 50], ['南投', 23.90, 120.95, 50], ['雲林', 23.71, 120.43, 50],
  ['嘉義', 23.48, 120.45, 50], ['台南', 23.00, 120.21, 50], ['高雄', 22.63, 120.30, 50], ['屏東', 22.67, 120.49, 50], ['宜蘭', 24.70, 121.74, 50],
  ['花蓮', 23.98, 121.60, 50], ['台東', 22.76, 121.14, 50], ['澎湖', 23.57, 119.58, 50], ['金門', 24.43, 118.32, 50], ['馬祖', 26.16, 119.95, 50],
  ['連江', 26.16, 119.95, 50], ['綠島', 22.66, 121.49, 40], ['蘭嶼', 22.05, 121.55, 40],
  ['東京', 35.70, 139.70, 300], ['北海道', 43.20, 142.80, 400], ['沖繩', 26.30, 127.80, 300], ['土耳其', 39.0, 35.0, 800], ['菲律賓', 12.0, 122.0, 900],
  ['印尼', -2.0, 118.0, 2000], ['紐西蘭', -41.0, 174.0, 900], ['阿拉斯加', 61.0, -150.0, 1200], ['墨西哥', 21.0, -101.0, 1200], ['中國', 35.0, 103.0, 2000],
  ['四川', 30.5, 103.0, 400], ['尼泊爾', 28.2, 84.0, 500], ['伊朗', 32.0, 53.0, 1000], ['希臘', 38.5, 23.0, 500], ['義大利', 42.5, 12.5, 600],
  ['冰島', 64.9, -18.6, 400], ['夏威夷', 20.0, -156.0, 400], ['秘魯', -9.0, -75.0, 900], ['智利', -33.0, -71.0, 1500], ['阿富汗', 34.5, 67.0, 700],
  ['緬甸', 21.0, 96.0, 800], ['韓國', 36.5, 127.8, 400], ['南韓', 36.5, 127.8, 400]
];
const BOXES = [[/台灣|台湾|taiwan/i, 'taiwan'], [/日本|japan/i, 'japan'], [/東南亞/, 'sea'], [/南美|安地斯/, 'andes'], [/美國西岸|加州|california/i, 'usw'], [/全球|全世界|世界|國際|global/i, 'global']];
const TW_PLACES = new Set(PLACES.slice(0, 23).map(p => p[0]));
function findRegion(t){
  for (const p of PLACES) if (t.includes(p[0])) return {kind:'circle', name:p[0] + '周邊', lat:p[1], lon:p[2], r:p[3], tw:TW_PLACES.has(p[0])};
  for (const [re, k] of BOXES) if (re.test(t)) return {kind:'box', key:k, name:QS.REGION_NAME[k], tw:k === 'taiwan'};
  return null;
}

/* 日期（台北時間） */
const today = () => QS.fDate(Date.now());
const daysAgo = n => QS.fDate(Date.now() - n * 864e5);
const pad = n => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const minDate = (a, b) => a < b ? a : b;
function findTime(t){
  const T = today(), Y = +T.slice(0, 4), M = +T.slice(5, 7);
  let m;
  if (/史上|有史以來|有紀錄以來|歷史上|歷來/.test(t)) return {s:'1900-01-01', e:T, label:'1900 年至今', fixed:true};
  if ((m = t.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*[日號]/))) { const d = `${m[1]}-${pad(m[2])}-${pad(m[3])}`; return {s:d, e:d, label:d, fixed:true}; }
  if ((m = t.match(/(\d{4})\s*年\s*(\d{1,2})\s*月/))) { const y = +m[1], mo = +m[2]; return {s:`${y}-${pad(mo)}-01`, e:minDate(`${y}-${pad(mo)}-${lastDay(y, mo)}`, T), label:`${y} 年 ${mo} 月`, fixed:true}; }
  if ((m = t.match(/((?:19|20)\d{2})\s*年?/)) && !/\d{4}\s*(公里|km|筆)/i.test(t)) { const y = +m[1]; if (y <= Y) return {s:`${y}-01-01`, e:minDate(`${y}-12-31`, T), label:`${y} 年`, fixed:true}; }
  if ((m = t.match(/(\d{1,2})\s*[月\/]\s*(\d{1,2})\s*[日號]?/)) && !/\d\s*\/\s*\d+\s*(天|日)/.test(t)) {
    let y = Y; const mo = +m[1], d = +m[2];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) { if (`${y}-${pad(mo)}-${pad(d)}` > T) y--; const s = `${y}-${pad(mo)}-${pad(d)}`; return {s, e:s, label:s, fixed:true}; }
  }
  if (/今天|今日|24\s*小時|一天內/.test(t)) return {s:daysAgo(1), e:T, label:'過去 24 小時'};
  if (/昨天|昨日/.test(t)) { const d = daysAgo(1); return {s:d, e:d, label:'昨天'}; }
  if (/前天/.test(t)) { const d = daysAgo(2); return {s:d, e:d, label:'前天'}; }
  if (/剛剛|剛才|方才/.test(t)) return {s:daysAgo(1), e:T, label:'過去 24 小時', recent:true};
  if (/今年|本年/.test(t)) return {s:`${Y}-01-01`, e:T, label:`${Y} 年至今`};
  if (/去年/.test(t)) return {s:`${Y - 1}-01-01`, e:`${Y - 1}-12-31`, label:`${Y - 1} 年`};
  if (/這個月|這個月份|本月/.test(t)) return {s:`${Y}-${pad(M)}-01`, e:T, label:'本月'};
  if (/上個月|上月/.test(t)) { const y = M === 1 ? Y - 1 : Y, mo = M === 1 ? 12 : M - 1; return {s:`${y}-${pad(mo)}-01`, e:`${y}-${pad(mo)}-${lastDay(y, mo)}`, label:`${y} 年 ${mo} 月`}; }
  if ((m = t.match(new RegExp(NUM + '\\s*(?:個)?\\s*(天|日|週|周|星期|禮拜|個月|月|年)')))) {
    const n = cnNum(m[1]), u = m[2];
    if (isFinite(n) && n > 0) {
      const days = Math.round(n * ({天:1, 日:1, 週:7, 周:7, 星期:7, 禮拜:7, 個月:30, 月:30, 年:365}[u]));
      const unit = u === '月' ? '個月' : /星期|禮拜|周/.test(u) ? '週' : u;
      if (days <= 365 * 130) return {s:daysAgo(days), e:T, label:n === 0.5 ? `過去半${unit}` : `過去 ${n} ${unit}`};
    }
  }
  if (/這週|本週|這星期|這禮拜|一週|一周|上週|上周/.test(t)) return {s:daysAgo(7), e:T, label:'過去 7 天'};
  return null;
}

/* 規模 */
function findMag(t){
  let m;
  const out = {};
  if ((m = t.match(/(?:規模|芮氏|[mM][wWlL]?)\s*(\d(?:\.\d)?)\s*(?:到|至|-|–|~)\s*(\d(?:\.\d)?)/))) return {min:+m[1], max:+m[2]};
  if ((m = t.match(/(?:規模|芮氏|[mM][wWlL]?)?\s*(\d(?:\.\d)?)\s*(?:級|級以上|\+)?\s*(以上|以下|\+|或以上|或更大|以內)?/g))) {
    for (const x of m) {
      const mm = x.match(/(規模|芮氏|[mM][wWlL]?)?\s*(\d(?:\.\d)?)\s*(級)?\s*(以上|以下|\+|或以上|或更大)?/);
      if (!mm || (!mm[1] && !mm[3] && !mm[4])) continue;   /* 只有數字（例如「30 天」）不算規模 */
      if (+mm[2] > 10) continue;
      if (mm[4] === '以下') out.max = +mm[2]; else out.min = +mm[2];
      return out;
    }
  }
  if (/大地震|強震|大的地震|嚴重的地震/.test(t)) out.big = true;
  if (/所有|全部|小地震|微震/.test(t)) out.all = true;
  return out;
}

/* 深度（地球篩選用） */
function findDepth(t){
  let m;
  if (/極淺|淺層|淺源/.test(t)) return {max:70, label:'淺層'};
  if (/中層|中源/.test(t)) return {min:70, max:300, label:'中層'};
  if (/深層|深源/.test(t)) return {min:300, label:'深層'};
  if ((m = t.match(/深度?\s*(\d+)\s*(?:公里|km)?\s*(以內|以下|以上)/i))) return m[2] === '以上' ? {min:+m[1]} : {max:+m[1]};
  return null;
}

/* 第幾起 */
function findOrdinal(t){
  const m = t.match(/第\s*([一二三四五六七八九十\d]+)\s*(?:起|筆|個|則|次)/);
  if (m) { const n = cnNum(m[1]); if (n >= 1) return n - 1; }
  if (/最後一|最末/.test(t)) return ctx.lastEvents.length - 1;
  return /最大|最強/.test(t) && ctx.lastEvents.length ? ctx.lastEvents.reduce((b, d, i, a) => (d.magnitude ?? -9) > (a[b].magnitude ?? -9) ? i : b, 0) : 0;
}

/* 地址：把意圖詞拿掉後剩下的文字 */
function findAddress(t){
  const s = t.replace(/[？?！!。，,、：:「」"'（）()]/g, ' ')
    .replace(/請問|請|幫我|幫忙|可以|我想|我要|想知道|告訴我|查一下|查詢|查|找一下|找出|找|搜尋|看看|規劃|帶我去|帶我|怎麼走|怎麼去|如何去|走路|步行|路線|安全|最近的|最近|附近的|附近|周邊|一帶|旁邊|哪裡有|哪裡|在哪|有沒有|有哪些|是哪|嗎|呢|吧|地震時|地震後|地震|海嘯|淹水|水災|的時候|要去|應該去|可以去|去哪|避難收容處所|避難處所|收容處所|避難所|收容所|避難場所|避難點|集合點|避難|收容|疏散|離|從|到|在|的|我家|我/g, ' ')
    .replace(/\s+/g, ' ').trim();
  return s.replace(/\s/g, '').length >= 2 && /[㐀-鿿A-Za-z0-9]/.test(s) ? s : '';
}

/* ---------- helpers for replies ---------- */
const fm = v => v == null ? '—' : (+v).toFixed(1);
const when = q => q.s === q.e ? q.s : `${q.s} 至 ${q.e}`;
const magText = q => q.min != null && q.max != null ? `規模 ${q.min}–${q.max}` : q.min != null ? `規模 ${q.min} 以上` : q.max != null ? `規模 ${q.max} 以下` : '所有規模';
const evLine = e => `- ${e.time_taipei.slice(5, 16)}　**M${fm(e.magnitude)}**　${e.region}（深 ${e.depth_km ?? '—'} km）${e.tsunami_flag ? '　有海嘯旗標' : ''}${e.pager ? '　PAGER ' + e.pager : ''}`;
const say = t => addMsg('a', t);
async function use(name, args){
  const line = addTool(name, args);
  try {
    const r = await RUN[name](args);
    if (r && r._chips) { chips(line, r._chips); delete r._chips; }
    if (r && r.error) line.querySelector('i').classList.add('fail');
    return r || {};
  } catch (e) { line.querySelector('i').classList.add('fail'); return {error:e.message}; }
}
function followups(list){
  list = list.filter(Boolean); if (!list.length) return;
  const row = document.createElement('div'); row.className = 'fups';
  for (const f of list) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = f.label;
    b.addEventListener('click', () => { if (busy) return; row.remove(); send(f.label, f.run); });
    row.appendChild(b);
  }
  box().appendChild(row); scroll();
}
const ask = (label, text = label) => ({label, run:() => answer(text)});

/* ---------- intents ---------- */
async function doQuake(q){
  const args = {_where:q.region.name, start_date:q.s, end_date:q.e, order_by:q.order, limit:10, show_on_site:!!q.show};
  if (q.min != null) args.min_magnitude = q.min;
  if (q.max != null) args.max_magnitude = q.max;
  if (q.region.kind === 'circle') Object.assign(args, {latitude:q.region.lat, longitude:q.region.lon, radius_km:q.region.r});
  else args.region = q.region.key;
  const r = await use('search_earthquakes', args);
  ctx.lastQuery = q;
  if (r.error) { say('查詢 USGS 時發生問題：' + r.error + '。可以稍後再試一次。'); return; }
  const where = q.region.name, head = `**${where}**・${q.label || when(q)}・${magText(q)}`;
  if (!r.total) {
    ctx.lastEvents = [];
    say(`${head}：沒有找到符合條件的地震。`);
    followups([q.min != null && {label:'放寬到所有規模', run:() => doQuake({...q, min:null, max:null})},
      {label:'改查過去 30 天', run:() => doQuake({...q, s:daysAgo(30), e:today(), label:'過去 30 天'})}]);
    return;
  }
  const ev = r.events; ctx.lastEvents = ev;
  let t = `${head}：共 **${QS.fN(r.total)}** 起地震。\n\n`;
  const top = q.order === 'magnitude' ? ev[0] : ev.reduce((b, d) => (d.magnitude ?? -9) > (b.magnitude ?? -9) ? d : b, ev[0]);
  if (q.order === 'magnitude') t += `最大的是 **M${fm(top.magnitude)}**，${top.region}，${top.time_taipei.slice(0, 16)}，深 ${top.depth_km ?? '—'} km。\n\n`;
  else t += `最新一起是 **M${fm(ev[0].magnitude)}** ${ev[0].region}（${QS.rel(new Date(ev[0].time_taipei.replace(' ', 'T') + '+08:00').getTime())}）` +
    (r.total > ev.length ? '。想知道其中規模最大的，可以點下方「改看規模最大的」。\n\n' : `；其中最大的是 **M${fm(top.magnitude)}** ${top.region}。\n\n`);
  t += (q.order === 'magnitude' ? '依規模排序：\n' : '依時間排序（最新在前）：\n') + ev.slice(0, 5).map(evLine).join('\n');
  if (r.total > 5) t += `\n\n以上是前 5 筆。`;
  if (r.loaded_on_site) t += `\n\n已經把這 ${QS.fN(Math.min(2000, r.total))} 筆載入到地球、統計與分類頁。`;
  if (q.region.tw) t += '\n\nUSGS 的規模多為 Mw，和中央氣象署發布的芮氏規模（ML）可能不同；各地震度請以[中央氣象署](https://scweb.cwa.gov.tw/)為準。';
  say(t);
  followups([!r.loaded_on_site && {label:'在地球上顯示這些', run:() => doQuake({...q, show:true})},
    q.order === 'magnitude' ? {label:'改看最新的', run:() => doQuake({...q, order:'time', show:false})} : {label:'改看規模最大的', run:() => doQuake({...q, order:'magnitude', show:false})},
    (q.order === 'magnitude' || r.total <= ev.length) && {label:'看最大那起的細節', run:() => doDetail(top.id)},
    (q.order === 'magnitude' || r.total <= ev.length) && {label:'在地球上看最大那起', run:() => doFocus(top.id)}]);
}
async function doDetail(id){
  const r = await use('get_earthquake_detail', {id});
  if (r.error) { say('找不到這起地震的資料（' + r.error + '）。'); return; }
  const mm = r.max_mmi >= 1 ? `最大震度（MMI）約 **${(+r.max_mmi).toFixed(1)}**` : '尚無 MMI 震度估計';
  let t = `**M${fm(r.magnitude)}　${r.region}**\n- 時間：${r.time_taipei}（台北）\n- 位置：${r.place || '—'}（${r.lat}, ${r.lon}），深 ${r.depth_km ?? '—'} km\n` +
    `- 規模類型：${r.mag_type || '—'}　狀態：${r.status === 'reviewed' ? '已審核' : '自動測定'}\n- ${mm}；網路有感回報 ${r.felt_reports ? QS.fN(r.felt_reports) + ' 則' : '無'}\n` +
    `- PAGER 警報：${r.pager_alert || '無'}　海嘯旗標：${r.tsunami_flag ? '有（代表需查看海嘯警報中心公告，不代表一定有海嘯）' : '無'}`;
  if (r.moment_tensor) t += `\n- 震源機制：Mw ${r.moment_tensor.mw}，節面走向 ${r.moment_tensor.nodal_plane_1.strike}°／傾角 ${r.moment_tensor.nodal_plane_1.dip}°／滑移角 ${r.moment_tensor.nodal_plane_1.rake}°`;
  t += `\n\n[在 USGS 查看完整資料](${r.url})`;
  say(t);
  followups([{label:'在地球上看這起', run:() => doFocus(id)}, ask('什麼是 PAGER 警報？')]);
}
async function doFocus(id){
  const r = await use('focus_earthquake', {id});
  say(r.error ? '找不到這起地震，可能已被 USGS 刪除或合併。' : '已經在首頁的地球上飛到這起地震，並打開詳細資料卡。');
}
async function doContext(t){
  const r = await use('get_site_context', {});
  const d = r.dataset || {};
  if (!d.count) { say('網站目前還沒有載入地震資料，請稍等一下，或到「查詢」頁載入一組資料。'); return; }
  ctx.lastEvents = [d.largest, ...d.latest].filter(Boolean);
  let s = `目前的資料集是「**${d.label}**」，網站上有 **${QS.fN(d.count)}** 起${d.total_matching > d.count ? `（符合條件共 ${QS.fN(d.total_matching)} 起）` : ''}。`;
  if (d.largest) s += `\n\n最大的是 **M${fm(d.largest.magnitude)}** ${d.largest.region}，${d.largest.time_taipei.slice(0, 16)}，深 ${d.largest.depth_km ?? '—'} km。`;
  if (d.latest.length) s += `\n\n最新幾起：\n` + d.latest.slice(0, 3).map(evLine).join('\n');
  if (r.globe_filter) s += `\n\n地球目前有篩選：${r.globe_filter}。`;
  say(s);
  followups([d.largest && {label:'在地球上看最大那起', run:() => doFocus(d.largest.id)}, d.largest && {label:'看最大那起的細節', run:() => doDetail(d.largest.id)},
    {label:'打開統計頁', run:() => doNav('stats')}]);
}
async function doFilter(t){
  if (/清除|取消|移除|全部顯示|顯示全部|不要篩選|重設/.test(t)) { await use('filter_globe', {}); say('已清除地球的篩選，現在顯示目前資料集的全部地震。'); return; }
  const mg = findMag(t), dp = findDepth(t), rg = findRegion(t);
  const a = {};
  if (mg.min != null) a.min_magnitude = mg.min; else if (mg.big) a.min_magnitude = 6;
  if (mg.max != null) a.max_magnitude = mg.max;
  if (dp) { if (dp.min != null) a.min_depth_km = dp.min; if (dp.max != null) a.max_depth_km = dp.max; }
  if (rg) a.region_contains = rg.kind === 'circle' ? rg.name.replace('周邊', '') : ({taiwan:'台灣', japan:'日本'}[rg.key] || '');
  if (!a.region_contains) delete a.region_contains;
  if (!Object.keys(a).length) { say('要怎麼篩選呢？例如「地球上只顯示規模 5 以上」「只看深層地震」「只看日本」。'); return; }
  const r = await use('filter_globe', a);
  say(r.error ? '篩選失敗：' + r.error : `已在首頁地球上套用篩選：目前資料集 ${QS.fN(r.of)} 起裡有 **${QS.fN(r.shown)}** 起符合。` + (r.shown ? '' : '\n\n沒有符合的地震，可以放寬條件，或先載入更大範圍的資料。'));
  followups([{label:'清除篩選', run:() => doFilter('清除')}]);
}
async function doShelter(t){
  const route = /路線|怎麼走|怎麼去|帶我|導航|規劃|走去|走到/.test(t);
  const disaster = /海嘯/.test(t) ? 'tsunami' : /淹水|水災|洪水/.test(t) ? 'flood' : 'earthquake';
  const addr = findAddress(t);
  const mine = /我的位置|目前位置|目前的位置|現在位置|定位|gps|這裡|這附近|我附近|我所在/i.test(t);
  let where;
  if (addr) where = {address:addr};
  else if (mine) where = {use_my_location:true};
  else if (ctx.lastPlace) where = {...ctx.lastPlace};
  else {
    say('請告訴我地址或地標，例如「台北車站附近的避難所」「花蓮市中山路的避難所」。\n\n也可以使用你目前的位置（瀏覽器會先詢問你是否同意）。');
    followups([{label:'用我的位置找避難所', run:() => doShelter(route ? '用我的位置規劃路線' : '用我的位置')}, ask('台北車站附近的避難所')]);
    return;
  }
  if (route) {
    const r = await use('open_shelter_route', where);
    if (r.error) { say(shelterErr(r.error)); return; }
    ctx.lastPlace = where;
    say('已切換到「避難」頁，正在以' + (where.address ? `「${where.address}」` : '你的位置') + '為起點，規劃避開危險路段的步行路線，結果會顯示在地圖上。\n\n如果起點不準確，可以直接在地圖上拖曳標記校正。');
    return;
  }
  const r = await use('find_nearest_shelters', {...where, disaster, limit:5});
  if (r.error) { say(shelterErr(r.error)); return; }
  ctx.lastPlace = where;
  if (!r.shelters?.length) { say(`在 ${r.from.label} 附近沒有找到避難處所。可以換一個地址，或到「避難」頁擴大範圍。`); return; }
  const kind = {tsunami:'海嘯', flood:'水災', earthquake:'地震'}[disaster];
  let s = `離 **${r.from.label}** 最近、適用${kind}的避難處所：\n` + r.shelters.slice(0, 5).map(x => `- **${x.name}**　直線 ${x.straight_km} km${x.address ? '　' + x.address : ''}${x.capacity ? `（可容納 ${QS.fN(x.capacity)} 人）` : ''}`).join('\n');
  s += `\n\n資料來源：${r.source || '—'}。距離為直線距離；避難收容處所須由地方政府開設後才會開放。`;
  say(s);
  followups([{label:'規劃步行路線', run:() => doShelter('規劃路線')}, ask('地震後要注意什麼？')]);
}
const shelterErr = e => /need_location/.test(e) ? '需要一個位置才能找避難處所，請告訴我地址或地標。' : /拒絕/.test(e) ? '沒有取得你的位置（瀏覽器的定位權限被拒絕）。可以改成告訴我地址或地標。' : '找避難處所時發生問題：' + e;
async function doNav(page){
  await use('navigate', {page});
  say(`已切換到「${{home:'首頁', search:'查詢', stats:'統計', classify:'分類', shelter:'避難'}[page]}」頁。`);
}
async function doKnowledge(t, quiet, offTopic){
  const res = offTopic ? [] : ((await use('search_knowledge', {query:t, top_k:3})).results || []);
  if (!res.length) {
    if (quiet) return false;
    say((offTopic ? '這個問題超出我的範圍了。' : '這個問題我的知識庫裡沒有找到答案。') + '我是規則式助理，比較擅長這幾類問題：\n- 查地震：「花蓮今年規模 5 以上的地震」「過去 30 天全球最大的地震」\n- 地震知識：「震度和規模差在哪」「海嘯什麼時候要往高處跑」\n- 避難：「台北車站附近的避難所」「幫我規劃避難路線」\n- 操作網站：「地球上只顯示規模 5 以上」「現在畫面上最大的地震」');
    followups(SUGS.slice(0, 3).map(x => ask(x)));
    return false;
  }
  const a = res[0];
  say(`**${a.title}**\n\n${a.text}\n\n（來源：${a.source}）`);
  followups(res.slice(1).filter(x => x.score > a.score * 0.45).map(x => ({label:x.title, run:() => { say(`**${x.title}**\n\n${x.text}\n\n（來源：${x.source}）`); }})));
  return true;
}

/* ---------- router ---------- */
const DOMAIN = /震|海嘯|避難|收容|疏散|警報|速報|預警|規模|斷層|板塊|液化|防災|災|避難包|緊急|pager|usgs|氣象署|b\s*值|能量|深度|預測|集集|921|0403|mmi|mw|芮氏/i;
const QUAKE_WORD = /地震|震|規模|強震|餘震|quake|[mM]\s*\d/;
const QUERY_MARK = /今天|今日|昨天|前天|剛剛|剛才|最近|最新|近期|這週|本週|這星期|一週|一周|上週|這個月|本月|上個月|今年|去年|過去|史上|有史以來|有紀錄以來|歷史上|\d{4}\s*年|\d{1,2}\s*[月\/]\s*\d{1,2}|[\d一二兩三四五六七八九十半]+\s*(?:個)?\s*(?:天|日|週|周|星期|個月|年)|有沒有|有哪些|哪些|幾次|幾起|多少次|多少起|列出|清單|最大|最強|最嚴重|規模\s*\d|[mM]\s*\d|\d(?:\.\d)?\s*級/;
const KNOW_MARK = /為什麼|為何|什麼是|是什麼|甚麼|什麼意思|意思|怎麼辦|怎麼做|要做什麼|該做什麼|如何|差在|差別|差異|不同|原理|多久|可以預測|能預測|預測|預兆|地震雲|準備|注意什麼|要注意|分級|定義|介紹|解釋|說明|開設|開放|規定|差多少|能量|會不會|明天|未來|即將/;
async function answer(raw){
  const t = raw.trim().replace(/臺/g, '台').replace(/　/g, ' ');
  /* 1. 緊急狀況：先給立即行動 */
  if (/正在地震|現在地震|在搖|好晃|很晃|一直晃|受困|困住|被壓|救命|倒塌|起火|失火/.test(t)) {
    say('**先保護自己：**\n- 搖晃中：**趴下、掩護、穩住**，躲在堅固桌下或靠內牆，遠離窗戶與高櫃\n- 搖晃停止後，建物有明顯損壞或聞到瓦斯味就離開，走樓梯、不要搭電梯\n- 在海邊感到強烈或長時間搖晃：**立刻往高處或內陸移動**，不用等警報\n- 受困、受傷或火災：撥打 **119**；受困時敲擊管線或牆面發出聲響，保留體力\n\n安全之後，我可以幫你找最近的避難處所。');
    followups([{label:'用我的位置找避難所', run:() => doShelter('用我的位置')}, ask('地震後要注意什麼？')]);
    return;
  }
  /* 2. 招呼與說明 */
  if (/^(你好|妳好|哈囉|嗨|hi|hello|hey|安安)[!！。.~～]*$/i.test(t) || /你會什麼|你能做什麼|可以做什麼|怎麼用|使用說明|^help$|^幫助$/i.test(t)) {
    say('你好！我是地震助理（規則式，不是 AI 模型），可以幫你：\n- **查即時地震**：說出地區、時間、規模，例如「日本這個月規模 5 以上的地震」\n- **解釋地震知識**：規模與震度、國家級警報、海嘯、餘震、土壤液化…\n- **找避難處所**：「台北車站附近的避難所」，也能規劃避開危險的步行路線\n- **操作網站**：「在地球上顯示這些」「地球上只看深層地震」「打開統計頁」');
    followups(SUGS.slice(0, 4).map(x => ask(x)));
    return;
  }
  if (/^(謝謝|感謝|謝啦|thx|thanks|thank you|好的|好喔|了解|ok)[!！。.~～]*$/i.test(t)) { say('不客氣！有其他想查的地震或防災問題隨時問我。'); return; }
  /* 3. 切換頁面 */
  const nav = t.match(/(?:打開|開啟|切換到|切到|前往|去|到|回到|顯示)\s*(首頁|主頁|查詢|統計|分類|避難)\s*(?:頁|頁面)?$/) || t.match(/^(首頁|查詢|統計|分類|避難)頁$/);
  if (nav) return doNav({首頁:'home', 主頁:'home', 查詢:'search', 統計:'stats', 分類:'classify', 避難:'shelter'}[nav[1]]);
  /* 4. 事件 id */
  const id = t.match(/\b([a-z]{2}[0-9a-z]{6,12})\b/i);
  if (id && /\d/.test(id[1])) return /地球|定位|飛到|標出/.test(t) ? doFocus(id[1].toLowerCase()) : doDetail(id[1].toLowerCase());
  /* 5. 地球篩選 */
  if (/篩選|過濾|只顯示|只看|只要|清除篩選|取消篩選/.test(t) && !/避難/.test(t)) return doFilter(t);
  /* 6. 避難 */
  if (/避難|收容|疏散|集合點|躲到哪|往哪跑|逃到/.test(t) && !(KNOW_MARK.test(t) && !/最近|附近|幫我|路線|哪裡/.test(t))) return doShelter(t);
  /* 7. 接續上一個結果：細節、地球定位、載入 */
  if (ctx.lastEvents.length && /細節|詳細|詳情|更多資料|有感|震源機制|那起|這起|那一起|這一起|第\s*[一二三四五六七八九十\d]+\s*(?:起|筆|個)/.test(t) && !QUERY_MARK.test(t.replace(/最大|最強/g, ''))) {
    const ev = ctx.lastEvents[Math.min(findOrdinal(t), ctx.lastEvents.length - 1)];
    return /地球|定位|飛到|標出|看看|顯示/.test(t) && !/細節|詳細|詳情/.test(t) ? doFocus(ev.id) : doDetail(ev.id);
  }
  if (ctx.lastQuery && /(顯示|載入|放到|畫在|標在).*(地球|地圖|網站)|在地球上|全部顯示|顯示這些/.test(t) && !QUAKE_WORD.test(t.replace(/這些地震/, ''))) return doQuake({...ctx.lastQuery, show:true});
  /* 8. 目前畫面 */
  if (/畫面|目前的資料|現在的資料|資料集|網站上|地球上(?:的|有)|這些地震|現在顯示/.test(t) && !findTime(t)) return doContext(t);
  /* 9. 查地震 */
  if (/921|九二一|集集|0403|四〇三|403\s*地震/.test(t)) return doKnowledge(t);
  if (/明天|後天|下週|下個月|未來|即將|會不會|快要/.test(t) && QUAKE_WORD.test(t)) return doKnowledge('地震可以預測嗎 預測 ' + t);
  const region = findRegion(t), time = findTime(t), mag = findMag(t);
  const strong = !!time || /有沒有|有哪些|哪些地震|幾次|幾起|多少次|多少起|列出|清單|最大|最強|最嚴重|最新|最近/.test(t);
  const isFollow = ctx.lastQuery && !/地震|震|quake/i.test(t) && (region || time || mag.min != null || mag.max != null) && t.length <= 20 &&
    (/^(那|那麼|改|換|如果|再|看看?)|呢[？?]?$/.test(t) || (region && t.replace(/[？?。！!]/g, '').length <= 5));
  if ((QUAKE_WORD.test(t) && (strong || region || mag.min != null || mag.max != null) && !(KNOW_MARK.test(t) && !strong)) || isFollow) {
    const base = isFollow ? ctx.lastQuery : null;
    const rg = region || base?.region || (time?.recent ? findRegion('台灣') : findRegion('全球'));
    const tm = time || (base ? {s:base.s, e:base.e, label:base.label} : (/最大|最強|最嚴重/.test(t) ? {s:daysAgo(30), e:today(), label:'過去 30 天'} : {s:daysAgo(7), e:today(), label:'過去 7 天'}));
    let min = mag.min ?? null, max = mag.max ?? null;
    if (min == null && max == null && !mag.all) {
      if (base && !mag.big) { min = base.min; max = base.max; }
      else min = mag.big ? (rg.tw ? 5 : 6) : (rg.tw || rg.kind === 'circle' && rg.r <= 100 ? 3 : rg.key === 'global' ? 4.5 : 4);
    }
    const order = /最大|最強|最嚴重|規模最|排名|前\s*\d+\s*大/.test(t) ? 'magnitude' : /最新|最近一次|剛剛|剛才/.test(t) ? 'time' : time?.fixed ? 'magnitude' : (base?.order || 'time');
    const show = /(顯示|載入|放|畫|標).*(地球|地圖)|在地球上/.test(t);
    return doQuake({region:rg, s:tm.s, e:tm.e, label:tm.label, min, max, order, show});
  }
  /* 10. 知識庫（與地震、防災無關的問題直接說明能力範圍） */
  return doKnowledge(t, false, !DOMAIN.test(t));
}

async function sendRules(text, preset){
  if (busy || !text.trim()) return;
  busy = true; $('#chat-send').disabled = true; $('#chat-sugs').hidden = true;
  addMsg('u', text.trim());
  const typing = addTyping();
  try { await (preset ? preset() : answer(text)); }
  catch (e) { addMsg('err', '處理時發生問題：' + e.message); console.error(e); }
  finally { busy = false; $('#chat-send').disabled = false; typing.remove(); scroll(); }
}

function send(text, preset){ return CFG.mode === 'llm' ? sendLLM(text) : sendRules(text, preset); }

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
  const extra = name === 'search_knowledge' ? '：' + (args.query || '') : name === 'search_earthquakes' ? '：' + [args._where || (args.region && QS.REGION_NAME[args.region]), args.start_date, args.min_magnitude != null && 'M' + args.min_magnitude + '+'].filter(Boolean).join('・') : '';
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
const SUGS = ['台灣最近一週有哪些地震？', '過去 30 天全球最大的地震', '花蓮今年規模 5 以上的地震', '震度和規模差在哪？', '收到國家級警報要怎麼做？', '台北車站附近的避難所'];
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
$('#chat-clear').addEventListener('click', () => { if (busy) return; history = []; ctx.lastQuery = null; ctx.lastEvents = []; ctx.lastPlace = null; greet(); });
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
if (CFG.mode !== 'llm') $('#chat-mode').textContent = '規則式助理：查即時地震、解釋名詞、找避難處所';
else fetch(CFG.endpoint.replace(/\/chat$/, '/health')).then(r => r.json()).then(h => {
  $('#chat-mode').textContent = h.mode === 'mock' ? '示範模式：尚未設定模型 API，回覆是固定腳本' : '模型：' + (h.model || '已連線');
}).catch(() => { $('#chat-mode').textContent = '尚未連上對話伺服器（node server/server.mjs）'; });

QS.chat = {send, searchKB, tools:TOOLS, open};
})();
