// 從政府資料開放平臺重新下載「避難收容處所點位檔」（內政部消防署，dataset 73242），產生 data/shelters-tw.js
// 用法：node server/update-shelters.mjs
import {writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const META = 'https://data.gov.tw/api/v2/rest/dataset/73242';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/shelters-tw.js');
const DIS = ['水災', '震災', '土石流', '海嘯', '核子事故', '坡地災害'];

function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; } else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

const meta = await (await fetch(META)).json();
const dist = (meta.result?.distribution || [])[0];
if (!dist) throw new Error('找不到資料下載網址');
console.log('下載', dist.resourceDownloadUrl);
const text = (await (await fetch(dist.resourceDownloadUrl)).text()).replace(/^﻿/, '');
const [head, ...rows] = parseCSV(text);
const col = n => head.indexOf(n);
const I = {seq: col('序號'), area: col('縣市及鄉鎮市區'), vil: col('村里'), addr: col('避難收容處所地址'), lon: col('經度'), lat: col('緯度'), name: col('避難收容處所名稱'),
  cap: col('預計收容人數'), dis: col('適用災害類別'), indoor: col('室內'), outdoor: col('室外'), weak: col('適合避難弱者安置')};
if (Object.values(I).some(v => v < 0)) throw new Error('欄位名稱改變了：' + head.join(','));
/* ---- 座標清理：原始資料有些處所用了預設座標（例如多個嘉義、台東處所都在台北市中心），會把人導去錯的地方 ---- */
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 111 * Math.cos(a[0] * Math.PI / 180));
const median = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const pts = rows.map(r => ({r, lat:+r[I.lat], lon:+r[I.lon], area:r[I.area], county:r[I.area].slice(0, 3)}))
  .filter(p => p.lon > 118 && p.lon < 123 && p.lat > 21 && p.lat < 27);
const groupMed = key => { const g = new Map(); pts.forEach(p => { const k = key(p); if (!g.has(k)) g.set(k, []); g.get(k).push(p); });
  const m = new Map(); g.forEach((v, k) => m.set(k, {n:v.length, c:[median(v.map(p => p.lat)), median(v.map(p => p.lon))]})); return m; };
const byArea = groupMed(p => p.area), byCounty = groupMed(p => p.county);
const counties = new Map(); pts.forEach(p => { const k = p.lat + ',' + p.lon; if (!counties.has(k)) counties.set(k, new Set()); counties.get(k).add(p.county); });
const frac = v => String(v).split('.')[1] || '';
const dropped = [];
const good = new Set(pts.filter(p => {
  const why = counties.get(p.lat + ',' + p.lon).size > 1 ? '多個縣市共用同一座標'
    : (frac(p.lat).length <= 1 && frac(p.lon).length <= 1) ? '座標是整數或只有一位小數'
    : (frac(p.lat).length >= 4 && frac(p.lat) === frac(p.lon)) ? '經緯度小數部分相同'
    : (byArea.get(p.area).n >= 3 && km([p.lat, p.lon], byArea.get(p.area).c) > 30) ? '離同鄉鎮其他處所超過 30 公里'
    : (km([p.lat, p.lon], byCounty.get(p.county).c) > 120) ? '離同縣市其他處所超過 120 公里' : '';
  if (why) dropped.push(`${p.area} ${p.r[I.name]}（${why}）`);
  return !why;
}).map(p => p.r));

const out = [];
for (const r of rows) {
  if (!good.has(r)) continue;
  const lon = +(+r[I.lon]).toFixed(5), lat = +(+r[I.lat]).toFixed(5);
  const ds = r[I.dis].replace(/、/g, ',').split(',').map(s => s.trim());
  const mask = DIS.reduce((m, d, i) => ds.includes(d) ? m | (1 << i) : m, 0);
  const flags = (r[I.indoor] === '是' ? 1 : 0) | (r[I.outdoor] === '是' ? 2 : 0) | (r[I.weak] === '是' ? 4 : 0);
  out.push([+r[I.seq], lon, lat, r[I.name].trim(), (r[I.area] + r[I.vil] + r[I.addr]).trim(), Math.round(+r[I.cap] || 0), mask, flags]);
}
const today = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
await writeFile(OUT, `/* 全國避難收容處所點位（內政部消防署，政府資料開放平臺 dataset 73242，政府資料開放授權條款第1版）
   欄位：[序號, 經度, 緯度, 名稱, 地址, 預計收容人數, 災害類別位元(水災1 震災2 土石流4 海嘯8 核子事故16 坡地32), 旗標(室內1 室外2 適合避難弱者4)]
   產生日期：${today}；已排除座標可疑的 ${dropped.length} 筆（規則見 server/update-shelters.mjs）；更新資料請重跑該程式 */
window.SHELTERS_TW=${JSON.stringify(out)};
`);
console.log(`完成：${out.length} 筆 → ${OUT}`);
console.log(`排除座標可疑的 ${dropped.length} 筆：`);
dropped.forEach(d => console.log('  ' + d));
