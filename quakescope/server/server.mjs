// QuakeScope 本機伺服器：提供網站檔案 + 代理模型 API（API key 只放在伺服器，不會出現在瀏覽器）
// 需求：Node.js 18 以上，不需要安裝任何套件。
// 用法：
//   node server/server.mjs                       → 示範模式（沒有 API key 時，回覆是固定腳本，可測試整個流程）
//   LLM_API_KEY=... LLM_MODEL=... node server/server.mjs
// 也可以把設定寫在 server/.env（每行 KEY=VALUE）。
//
// 預設使用 OpenAI 相容的 /chat/completions 格式（含 tools / tool_calls）。
// 想改用其他格式（例如各家原生 API），只要改寫下面的 callLLM()，輸入輸出維持 OpenAI 格式即可，前端不用動。

import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

/* ---------- config ---------- */
const envFile = path.join(HERE, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const PORT = +(process.env.PORT || 8787);
const BASE = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
const KEY = process.env.LLM_API_KEY || '';
const MODEL = process.env.LLM_MODEL || '';
const TEMP = process.env.LLM_TEMPERATURE;               // 不設定就不送（有些模型只接受預設值）
const MOCK = process.env.LLM_MOCK === '1' || !KEY;
const RATE = +(process.env.RATE_PER_MIN || 30);          // 每個 IP 每分鐘最多幾次模型呼叫

/* ---------- model call ---------- */
async function callLLM({messages, tools}) {
  if (MOCK) return mock(messages);
  if (!MODEL) throw httpError(500, '請設定 LLM_MODEL');
  const body = {model: MODEL, messages, tools, tool_choice: 'auto'};
  if (TEMP !== undefined && TEMP !== '') body.temperature = +TEMP;
  const r = await fetch(BASE + '/chat/completions', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY},
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90_000)
  });
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch { j = {error: {message: text.slice(0, 300)}}; }
  if (!r.ok) throw httpError(r.status, '模型 API 錯誤：' + (j.error?.message || j.message || r.status));
  return j;
}

/* ---------- mock (no API key) ---------- */
let mockId = 0;
const call = (name, args, content = null) => ({choices: [{message: {role: 'assistant', content,
  tool_calls: [{id: 'mock_' + (++mockId), type: 'function', function: {name, arguments: JSON.stringify(args)}}]}}]});
const say = content => ({choices: [{message: {role: 'assistant', content}}]});
function mock(messages) {
  const last = messages[messages.length - 1];
  if (last.role === 'tool') {
    let r = {}; try { r = JSON.parse(last.content); } catch {}
    if (r.error) return say(`（示範模式）工具回報錯誤：${r.error}`);
    if (r.events) {
      if (!r.events.length) return say(`（示範模式）${r.query.region} 在 ${r.query.start_date} 至 ${r.query.end_date} 沒有符合條件的地震。`);
      return say(`（示範模式）${r.query.region} 在 ${r.query.start_date} 至 ${r.query.end_date} 共有 **${r.total}** 起地震，前幾筆：\n` +
        r.events.slice(0, 5).map(e => `- ${e.time_taipei}　M${e.magnitude}　${e.region}（深 ${e.depth_km} km）`).join('\n') +
        '\n\n點上方的地震標籤可以在地球上查看。接上真正的模型後，這裡會是模型自己整理的回答。');
    }
    if (r.results) return r.results.length ? say(`（示範模式）知識庫最相關的是「${r.results[0].title}」：\n\n${r.results[0].text.slice(0, 220)}…（來源：${r.results[0].source}）`) : say('（示範模式）知識庫裡沒有找到相關內容。');
    if (r.shelters) return say(`（示範模式）離 ${r.from.label} 最近的避難處所：\n` + r.shelters.slice(0, 3).map(s => `- ${s.name}（直線 ${s.straight_km} km）`).join('\n') + '\n\n要規劃步行路線可以到「避難」頁。');
    return say('（示範模式）完成。');
  }
  const q = String(last.content || '');
  if (/避難|收容|躲/.test(q)) return call('find_nearest_shelters', {address: '台北車站', limit: 3}, '（示範模式）先以台北車站為例：');
  if (/最近|今天|這週|一週|本週|最大|天|月/.test(q) && /地震/.test(q)) {
    const days = /30|一個月|月/.test(q) ? 30 : /今天|24/.test(q) ? 1 : 7;
    const d = new Date(Date.now() - days * 864e5 + 8 * 36e5).toISOString().slice(0, 10);
    return call('search_earthquakes', {start_date: d, region: /台灣|臺灣/.test(q) ? 'taiwan' : 'global', order_by: /最大/.test(q) ? 'magnitude' : 'time',
      min_magnitude: /台灣|臺灣/.test(q) ? 3 : 4.5, limit: 8});
  }
  return call('search_knowledge', {query: q, top_k: 2});
}

/* ---------- http ---------- */
const httpError = (status, message) => Object.assign(new Error(message), {status});
const hits = new Map();
function limited(ip) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60_000);
  arr.push(now); hits.set(ip, arr);
  return arr.length > RATE;
}
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8'};
function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');   // 允許直接用 file:// 開啟的頁面呼叫；部署到公開網路時請改成你的網域
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}
function json(res, status, obj) { cors(res); res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'}); res.end(JSON.stringify(obj)); }
async function readBody(req, max = 400_000) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > max) throw httpError(413, '請求太大'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'OPTIONS') { cors(res); res.writeHead(204); return res.end(); }
    if (url.pathname === '/api/health') return json(res, 200, {ok: true, mode: MOCK ? 'mock' : 'live', model: MOCK ? null : MODEL});
    if (url.pathname === '/api/chat') {
      if (req.method !== 'POST') throw httpError(405, 'POST only');
      const ip = req.socket.remoteAddress || '';
      if (limited(ip)) throw httpError(429, '請求太頻繁，請稍後再試');
      const body = await readBody(req);
      if (!Array.isArray(body.messages) || !body.messages.length) throw httpError(400, 'messages 必須是陣列');
      if (body.messages.length > 80) throw httpError(400, '對話太長，請清除對話後再試');
      const out = await callLLM({messages: body.messages, tools: Array.isArray(body.tools) ? body.tools : undefined});
      return json(res, 200, out);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw httpError(405, 'Method not allowed');
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.resolve(ROOT, '.' + rel);
    if (!file.startsWith(ROOT + path.sep) || file.startsWith(HERE)) throw httpError(404, 'Not found');   // 不提供 server/ 內的檔案（含 .env）
    const data = await readFile(file).catch(() => { throw httpError(404, 'Not found'); });
    res.writeHead(200, {'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache'});
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error(e);
    if (url.pathname.startsWith('/api/')) return json(res, status, {error: e.message});
    res.writeHead(status, {'Content-Type': 'text/plain; charset=utf-8'}); res.end(e.message);
  }
}).listen(PORT, () => {
  console.log(`QuakeScope：http://localhost:${PORT}`);
  console.log(MOCK ? '對話：示範模式（未設定 LLM_API_KEY）' : `對話：${BASE}  模型 ${MODEL}`);
});
