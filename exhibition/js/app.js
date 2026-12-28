/* RE-MIX 線上展場（精簡＋動畫版）
 * 手機：主視覺 → 展場平面圖 → 直式導覽（翻轉卡片）
 * 平板／桌機：同一套版面；依公分尺寸繪製的展牆，左右翻頁，下方接同一套導覽
 * 網址參數：?kiosk=1 展場平板模式（隱藏外連、閒置 2 分鐘回首頁）；&unit=1|2|3 該單元的平板
 */
(() => {
'use strict';
const D = window.REMIX_DATA;
const $ = (s, el = document) => el.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
};
// no motion when the visitor asks for less of it, or when the browser is too old to run it (iPadOS 13.3 and older, Chrome 83 and older)
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches || !window.Animation || !('finished' in Animation.prototype);
// flex `gap` came with Safari 14.1 / Chrome 84; older tablets get margins instead (see .no-gap in style.css)
(() => {
  const t = h('div', {style: 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden'}, h('i'), h('i'));
  document.body.append(t);
  if (t.scrollHeight !== 1) document.documentElement.classList.add('no-gap');
  t.remove();
})();
const params = new URLSearchParams(location.search);
const KIOSK = params.get('kiosk') === '1';
const HOME_UNIT = +params.get('unit') || 0;
if (KIOSK) document.body.classList.add('kiosk');

/* ---------- units ---------- */
const UNITS = {
  1: {num: '一', name: '創造與再造', en: 'RE-MAKING', hex: '#7A4FA0', light: '#C9A6DE', grad: 'linear-gradient(160deg,#6A4398,#B58ACF)'},
  2: {num: '二', name: '數據與再發現', en: 'RE-CODING', hex: '#4A7C68', light: '#A9C79A', grad: 'linear-gradient(160deg,#6A8AA0,#93B98A)'},
  3: {num: '三', name: '應用與再想像', en: 'RE-THINKING', hex: '#4F5597', light: '#F0C84A', grad: 'linear-gradient(160deg,#4A5093,#8E90C4)'}
};
D.units.forEach((u, i) => Object.assign(UNITS[i + 1], {heading: u.heading, paras: u.paras}));
const codesOf = n => Object.keys(D.works).filter(c => +c[0] === n);
const goalsOf = code => (D.works[code].sections.find(s => s.h === '專案目標') || {p: []}).p;
const summaryOf = code => (D.works[code].sections.find(s => s.h === '專案簡述' || s.h === '專案背景') || {p: ['']}).p[0];

/* ---------- layout (cm) ---------- */
const X0 = -250, X1 = 962, FLOOR = 26, H = 300, CEIL = 272; // CEIL: underside of the ceiling (cm)
const BOARDS = [
  {id: 'L1', x: 7.5,   w: 85, img: 'L1', works: ['3-3'], unit: 3},
  {id: 'L2', x: 112.5, w: 85, img: 'L2', works: ['3-1', '3-2'], unit: 3},
  {id: 'S1', x: 207.5, w: 35, img: 'S1', unitText: 3, unit: 3},
  {id: 'L3', x: 252.5, w: 85, img: 'L3', works: ['2-3'], unit: 2},
  {id: 'L4', x: 357.5, w: 85, img: 'L4', works: ['2-1', '2-2'], unit: 2},
  {id: 'S2', x: 452.5, w: 35, img: 'S2', unitText: 2, unit: 2},
  {id: 'L5', x: 497.5, w: 85, img: 'L5', works: ['1-3'], unit: 1},
  {id: 'L6', x: 602.5, w: 85, img: 'L6', works: ['1-1', '1-2'], unit: 1},
  {id: 'S3', x: 697.5, w: 35, img: 'S3', unitText: 1, unit: 1},
  {id: 'L7', x: 742.5, w: 85, img: 'L7', statement: true},
  {id: 'L8', x: 847.5, w: 85, img: 'L8', kv: true}
];
// board artwork from the print files: boards/<id>-s.jpg on the wall, boards/<id>.jpg when opened
const boardImg = (id, large) => `assets/img/boards/${id}${large ? '' : '-s'}.jpg`;
const TABLETS = [
  {x: 102.5, unit: 3, open: '3-2', tab: 'video', poster: 'assets/video/emoguard-interview.jpg', label: '3-2 訪談精華'},
  {x: 347.5, unit: 2, open: '2-3', poster: 'assets/img/covers/2-3.jpg', label: '2-3 Budi 的第一天上工'},
  {x: 592.5, unit: 1, open: '1-1', tab: 'video', poster: 'https://videos.files.wordpress.com/zFDVyG8w/e59c8be7ab8be4b8ade5a4aee5a4a7e5adb8_e9bb83e5be97e58e9f_e9ab94e9a997e8a8ade8a888e5adb8e7949fe68890e69e9ce58886e4baabefbd9ce5a587e5b9bbe58a87e5a0b4e4b98be697_mp4.scrubthumb.jpg', fallback: 'assets/img/covers/1-1.jpg', label: '1-1 訪談影片'}];
const BOOKS = [
  {x: 557, code: '1-1', title: '奇幻劇場之旅', img: 'assets/img/books/1-1.jpg', band: '#C9583C'},
  {x: 628, code: '1-2', title: '你聽，那是海的哭聲', img: 'assets/img/books/1-2.jpg', band: '#2F7C93'},
  {x: 373, code: '2-2', title: '一顆種子的十年', img: 'assets/img/books/2-2.jpg', full: true}
];
// 由左到右；參觀順序是由右往左
const ZONES = [
  {key: 'weave', label: '白牆互動區', short: '互動', x0: X0, x1: 0, color: '#24201C', sec: 's-weave'},
  {key: 'u3', label: '單元三　應用與再想像', short: '單元三', x0: 0, x1: 247.5, color: UNITS[3].hex, sec: 's-unit3', unit: 3},
  {key: 'u2', label: '單元二　數據與再發現', short: '單元二', x0: 247.5, x1: 492.5, color: UNITS[2].hex, sec: 's-unit2', unit: 2},
  {key: 'u1', label: '單元一　創造與再造', short: '單元一', x0: 492.5, x1: 737.5, color: UNITS[1].hex, sec: 's-unit1', unit: 1},
  {key: 'st', label: '展覽論述', short: '論述', x0: 737.5, x1: 842.5, color: '#4F6388', sec: 's-statement'},
  {key: 'kv', label: '主視覺', short: '主視覺', x0: 842.5, x1: X1, color: '#5480E1', sec: 'hero'}
];

/* ================= WALL (tablet / desktop) ================= */
const stage = $('#stage'), scene = $('#scene');
let U = 2;
const px = cm => cm * U;
const place = (el, x, y, w, hh) => {
  el.style.left = px(x - X0) + 'px'; el.style.bottom = px(y + FLOOR) + 'px';
  el.style.width = px(w) + 'px'; el.style.height = px(hh) + 'px';
  return el;
};
function makeBoardFace(b) {
  if (b.img) return h('img', {class: 'face', src: boardImg(b.img), alt: '', loading: 'lazy', draggable: 'false'});
  const u = UNITS[b.unit];
  if (b.unitText) return h('div', {class: 'face mk small', style: `--grad:${u.grad};--accent:${u.hex}`},
    h('p', {class: 'mk-title'}, u.name), ...u.paras.slice(0, 2).map(p => h('p', {class: 'mk-p'}, p)));
  const parts = [];
  b.works.forEach((code, i) => {
    if (i) parts.push(h('div', {class: 'mk-split'}));
    parts.push(h('span', {class: 'mk-code'}, code), h('p', {class: 'mk-title'}, D.works[code].short));
    goalsOf(code).slice(0, b.works.length === 1 ? 3 : 2).forEach(p => parts.push(h('p', {class: 'mk-p'}, p)));
  });
  return h('div', {class: 'face mk', style: `--grad:${u.grad};--accent:${u.hex}`}, ...parts);
}
function boardName(b) {
  if (b.kv) return ['', '主視覺'];
  if (b.statement) return ['', '展覽論述'];
  if (b.unitText) return [`單元${UNITS[b.unitText].num}`, '單元論述'];
  return [b.works.join('・'), b.works.map(c => D.works[c].short)];
}
function openBoard(b, el) {
  if (b.kv) return openKV(el);
  if (b.statement) return openStatement(el);
  if (b.unitText) return openUnit(b.unitText, el);
  openWork(b.works[0], {from: el});
}
function press(el, fn) { return () => fn(el); }
function buildScene() {
  scene.textContent = '';
  scene.style.width = px(X1 - X0) + 'px';
  scene.style.height = px(H + FLOOR) + 'px';
  const layer = (cls, x, y, w, hh) => { const el = place(h('div', {class: 'layer ' + cls}), x, y, w, hh); scene.append(el); return el; };
  // static architecture, drawn once (no animation, no blur): window wall, ceiling + downlights, glass balustrade, rail, floor
  layer('floor', X0, -FLOOR, X1 - X0, FLOOR);
  const win = layer('window', 0, 0, 940, CEIL);
  for (let i = 0; i <= 8; i++) win.append(h('i', {class: 'mullion', style: `left:${px(i * 117.5 - 1.5)}px;width:${px(3)}px`}));
  win.append(h('i', {class: 'transom', style: `bottom:${px(240)}px;height:${px(3)}px`}));
  layer('whitewall', X0, 0, -25 - X0, CEIL);
  layer('pillar', -25, 0, 25, CEIL);
  layer('pillar r', 940, 0, X1 - 940, CEIL);
  layer('glow', 0, 150, 940, CEIL - 150);
  const ceil = layer('ceiling', X0, CEIL, X1 - X0, H - CEIL);
  for (let x = 58.75; x < 940; x += 117.5) ceil.append(h('i', {class: 'downlight', style: `left:${px(x - X0 - 6)}px;width:${px(12)}px;height:${px(2.2)}px`}));
  ceil.append(h('i', {class: 'downlight', style: `left:${px(-125 - X0 - 6)}px;width:${px(12)}px;height:${px(2.2)}px`}));
  layer('glass', 0, 0, 940, 110);
  layer('rail', 0, 117, 940, 3.2);
  for (let x = 0; x <= 940; x += 117.5) layer('post', x - 1.2, 0, 2.4, 117);
  for (const z of ZONES) { const s = place(h('div', {class: 'snap'}), z.x0, -FLOOR, z.x1 - z.x0, H + FLOOR); s.dataset.zone = z.key; scene.append(s); }

  for (const b of BOARDS) {
    const big = b.w === 85, y = big ? 83 : 123, hh = big ? 150 : 70;
    const [k, name] = boardName(b);
    const btn = place(h('button', {class: 'obj board', type: 'button', 'aria-label': `${k} ${name}（放大展板）`}, makeBoardFace(b)), b.x, y, b.w, hh);
    btn.onclick = press(btn, el => zoomBoard(b, el));
    btn.dataset.cx = b.x + b.w / 2;
    scene.append(btn);
    const lab = h('div', {class: 'blabel', style: (b.unit ? `--c:${UNITS[b.unit].hex};` : '') + `max-width:${px(b.w + 20)}px;width:max-content`}, k ? h('b', {}, k) : null, ...[].concat(name).map(t => h('span', {}, t)));
    lab.style.left = px(b.x + b.w / 2 - X0) + 'px';
    if (big) lab.style.top = px(H - y) + 8 + 'px';
    else { lab.classList.add('above'); lab.style.top = px(H - y - hh) - 8 + 'px'; }
    scene.append(lab);
  }
  for (const t of TABLETS) {
    const u = UNITS[t.unit];
    const img = h('img', {src: t.poster, alt: '', loading: 'lazy', draggable: 'false'});
    if (t.fallback) img.onerror = () => { img.onerror = null; img.src = t.fallback; };
    const btn = place(h('button', {class: 'obj tablet', type: 'button', 'aria-label': `單元${u.num}平板：${t.label}`},
      h('div', {class: 'screen', style: `--c:${u.hex}`}, img, h('i', {class: 'play'}, '▶'))), t.x - 12.5, 121, 25, 17.5);
    btn.onclick = press(btn, el => openWork(t.open, {from: el, tab: t.tab || 'web', only: true}));
    scene.append(btn);
  }
  for (const bk of BOOKS) {
    const btn = place(h('button', {class: 'obj book', type: 'button', 'aria-label': `懸掛繪本：${bk.title}`},
      h('span', {class: 'string'}), h('span', {class: 'cover' + (bk.full ? ' full' : ''), style: bk.band ? `--band:${bk.band}` : ''},
        h('img', {src: bk.img, alt: '', loading: 'lazy', draggable: 'false'}), bk.full ? null : h('b', {}, bk.title))), bk.x - 10.5, 84.3, 21, 29.7);
    btn.onclick = press(btn, el => openWork(bk.code, {tab: 'book', from: el, only: true}));
    scene.append(btn);
  }
  const wb = place(h('button', {class: 'obj weavebox', type: 'button', 'aria-label': '白牆互動區：編織我們的數位未來'},
    window.RemixWeave.thumb()), -201.8, 0, 153.6, 220);
  wb.onclick = press(wb, el => openWeave(el));
  scene.append(wb);
  const wl = h('div', {class: 'blabel'}, h('b', {}, '白牆互動區'), '編織我們的數位未來');
  wl.style.left = px(-125 - X0) + 'px'; wl.style.top = px(H) + 6 + 'px';
  scene.append(wl);
}
function zoneAtCenter() {
  const max = stage.scrollWidth - stage.clientWidth;
  if (stage.scrollLeft >= max - 2) return ZONES.length - 1;
  if (stage.scrollLeft <= 2) return 0;
  const mid = (stage.scrollLeft + stage.clientWidth / 2) / U + X0;
  return Math.max(0, ZONES.findIndex(z => mid >= z.x0 && mid < z.x1));
}
function goZone(i, smooth = true) {
  i = Math.max(0, Math.min(ZONES.length - 1, i));
  const z = ZONES[i];
  const left = px((z.x0 + z.x1) / 2 - X0) - stage.clientWidth / 2;
  if (smooth && !REDUCED && 'scrollBehavior' in document.documentElement.style) stage.scrollTo({left, behavior: 'smooth'});
  else stage.scrollLeft = left; // older Safari ignores scrollTo options
}
let lastZone = -1;
function onStageScroll() {
  lastZone = zoneAtCenter();
  updatePager();
}
// which zones are on screen right now (left to right), and where each arrow goes
function zonesInView() {
  const l = stage.scrollLeft / U + X0, r = (stage.scrollLeft + stage.clientWidth) / U + X0;
  return ZONES.map((z, i) => i).filter(i => { const z = ZONES[i], w = Math.min(z.x1, r) - Math.max(z.x0, l); return w > (z.x1 - z.x0) * .6; });
}
function pageTarget(d) {
  const max = stage.scrollWidth - stage.clientWidth, target = i => Math.max(0, Math.min(max, px((ZONES[i].x0 + ZONES[i].x1) / 2 - X0) - stage.clientWidth / 2));
  const vis = zonesInView();
  let i = vis.length ? (d < 0 ? Math.min(...vis) - 1 : Math.max(...vis) + 1) : zoneAtCenter() + d; // first zone not fully on screen
  while (i > 0 && i < ZONES.length - 1 && Math.abs(target(i) - stage.scrollLeft) < 8) i += d;
  if (i < 0 || i >= ZONES.length || Math.abs(target(i) - stage.scrollLeft) < 8) return -1;
  return i;
}
const zoneName = z => z.short === '論述' ? '展覽論述' : z.short === '互動' ? '白牆互動區' : z.short;
const zonebar = $('#zonebar'), edgeL = $('.edge-l'), edgeR = $('.edge-r');
// one tab per zone, laid out like the wall (left to right); the zones on screen light up
ZONES.forEach((z, i) => zonebar.append(h('button', {type: 'button', class: 'zb', style: `--c:${z.color}`, onclick: () => goZone(i)}, h('i', {}), h('span', {}, zoneName(z)))));
let pagerKey = '';
function updatePager() {
  const vis = zonesInView(), c = zoneAtCenter(), L = pageTarget(-1), Rr = pageTarget(1), key = vis.join() + '|' + c + '|' + L + '|' + Rr;
  if (key === pagerKey) return; pagerKey = key;
  [...zonebar.children].forEach((b, i) => { b.classList.toggle('in', vis.includes(i)); b.classList.toggle('on', i === c); b.setAttribute('aria-current', i === c ? 'true' : 'false'); });
  const set = (btn, i, dir) => {
    btn.classList.toggle('off', i < 0); btn.tabIndex = i < 0 ? -1 : 0;
    btn.querySelector('b').textContent = i < 0 ? '' : zoneName(ZONES[i]);
    btn.style.setProperty('--c', i < 0 ? 'var(--ink)' : ZONES[i].color);
    btn.setAttribute('aria-label', i < 0 ? '' : `${dir < 0 ? '往左' : '往右'}到${zoneName(ZONES[i])}`);
  };
  set(edgeL, L, -1); set(edgeR, Rr, 1);
}
function resizeWall() {
  if (getComputedStyle($('#wall')).display === 'none') return;
  const zoneIdx = lastZone >= 0 ? lastZone : ZONES.length - 1;
  const around = $('.topbar').offsetHeight + $('.zonebar').offsetHeight + 34;
  const byH = Math.min(window.innerHeight - around, 1000) / (H + FLOOR);
  const byW = window.innerWidth / 600; // about 6 m of wall across the screen, on tablets (either way up) just as on a computer
  U = Math.max(1.2, Math.min(byH, byW, 3.2));
  document.documentElement.style.setProperty('--u', U + 'px');
  document.documentElement.style.setProperty('--lab', Math.max(10.5, Math.min(U * 6.4, 12.5)) + 'px'); // board labels shrink with the wall
  buildScene();
  goZone(zoneIdx, false);
  onStageScroll();
}
// drag with a mouse; touch uses native scrolling + snap
let drag = null, moved = false;
stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; drag = {x: e.clientX, s: stage.scrollLeft}; moved = false; });
window.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (!moved && Math.abs(dx) > 12) { moved = true; drag.x = e.clientX; drag.s = stage.scrollLeft; stage.classList.add('dragging'); }
  if (moved) stage.scrollLeft = drag.s - dx;
});
window.addEventListener('pointerup', () => { if (drag && moved) goZone(zoneAtCenter()); drag = null; setTimeout(() => { stage.classList.remove('dragging'); moved = false; }, 0); });
stage.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
stage.addEventListener('scroll', () => requestAnimationFrame(onStageScroll), {passive: true});
// keyboard: ← → move the wall one zone (anywhere on the page while no work is open)
document.addEventListener('keydown', e => {
  if (!viewer.hidden || e.altKey || e.metaKey || e.ctrlKey || (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]'))) return;
  if (bzNow || getComputedStyle($('#wall')).display === 'none' || $('#works-menu:not([hidden])')) return;
  if (e.key === 'ArrowLeft') { pageZone(-1); e.preventDefault(); }
  if (e.key === 'ArrowRight') { pageZone(1); e.preventDefault(); }
});
// step to the next zone that actually moves the wall (on wide screens neighbouring zones can share one scroll position)
function pageZone(d) { const i = pageTarget(d); if (i >= 0) goZone(i); }
edgeL.onclick = () => pageZone(-1);
edgeR.onclick = () => pageZone(1);

/* ================= BOARD ZOOM (step 1 of 2) ================= */
// tap a board: it grows from its place on the wall to fill the screen (whole board, no scrolling);
// tap it again: it flips over to the text and the work. The key visual only zooms.
const bz = h('div', {class: 'bz', hidden: ''},
  h('div', {class: 'bz-back', 'data-bz-close': ''}),
  // the zoomed board is a real slab: soft floor shadow, a cut edge on the right and bottom, paper grain and a sheen
  h('div', {class: 'bz-card'},
    h('i', {class: 'bz-shadow'}),
    h('div', {class: 'bz-tilt'},
      h('i', {class: 'bz-side r'}), h('i', {class: 'bz-side b'}),
      h('img', {class: 'bz-img', alt: '', draggable: 'false'}),
      h('i', {class: 'bz-paper'}), h('i', {class: 'bz-gloss'}, h('b')))),
  h('button', {class: 'bz-close', type: 'button', 'aria-label': '關閉', 'data-bz-close': ''}, '✕'));
document.body.append(bz);
const bzImg = $('.bz-img', bz), bzCard = $('.bz-card', bz), bzTilt = $('.bz-tilt', bz), bzShadow = $('.bz-shadow', bz), bzGloss = $('.bz-gloss b', bz);
let bzNow = null, bzAnim = null, fromZoom = false;
function bzRect(ratio) {
  const top = 16, bottom = 64, side = 16;
  const maxH = innerHeight - top - bottom, maxW = innerWidth - side * 2;
  let hh = maxH, w = hh * ratio; if (w > maxW) { w = maxW; hh = w / ratio; }
  return {left: (innerWidth - w) / 2, top: top + (maxH - hh) / 2, width: w, height: hh};
}
function bzFrom(el, t) {
  const r = el.getBoundingClientRect(), sc = r.width / t.width;
  return `translate(${r.left - t.left}px, ${r.top - t.top}px) scale(${sc})`;
}
function zoomBoard(b, el) {
  if (bzAnim || !viewer.hidden) return;
  const r = el.getBoundingClientRect(), t = bzRect(r.width / r.height);
  bzNow = {b, el, t};
  bzImg.src = boardImg(b.img); // the wall copy is already loaded: no wait before the zoom starts
  bzImg.alt = boardName(b).flat().join(' ');
  Object.assign(bzCard.style, {left: t.left + 'px', top: t.top + 'px', width: t.width + 'px', height: t.height + 'px', visibility: ''});
  bzCard.style.setProperty('--d', Math.max(6, Math.round(t.height * .01)) + 'px'); // board thickness, about 2 cm at hall scale
  bzTilt.style.transform = ''; bzGloss.style.transform = '';
  bz.classList.toggle('kv', !!b.kv);
  bz.hidden = false; document.body.style.overflow = 'hidden';
  el.classList.add('lifted');
  const big = new Image(); big.src = boardImg(b.img, true);
  big.decode().then(() => { if (bzNow && bzNow.b === b) bzImg.src = big.src; }, () => {});
  if (REDUCED) return $('.bz-close', bz).focus({preventScroll: true});
  // lifted off the wall: it tips back a little on the way, then settles flat with a touch of give
  bzAnim = [bzCard.animate([{transform: bzFrom(el, t)}, {transform: 'none'}], {duration: 520, easing: EASE}),
    bzTilt.animate([{transform: 'perspective(1600px) rotateX(0deg)'}, {transform: 'perspective(1600px) rotateX(7deg)', offset: .45},
      {transform: 'perspective(1600px) rotateX(-1.2deg)', offset: .8}, {transform: 'perspective(1600px) rotateX(0deg)'}], {duration: 520, easing: 'ease-out'}),
    bzShadow.animate([{opacity: 0, transform: 'translateY(0) scale(.96)'}, {opacity: 1, transform: 'none'}], {duration: 520, easing: EASE}),
    $('.bz-back', bz).animate([{opacity: 0}, {opacity: 1}], {duration: 300, easing: 'linear'})];
  bzAnim[0].finished.then(() => { bzAnim = null; $('.bz-close', bz).focus({preventScroll: true}); }, () => { bzAnim = null; });
}
function hideBz() {
  bz.hidden = true; bzImg.removeAttribute('src');
  if (viewer.hidden) document.body.style.overflow = '';
  bzNow = null;
}
function closeBz() {
  if (!bzNow || bzAnim) return;
  const {el, t} = bzNow;
  const done = () => { bzAnim = null; el.classList.remove('lifted'); hideBz(); el.focus({preventScroll: true}); };
  if (REDUCED || !el.isConnected) return done();
  bzTilt.style.transform = ''; bzGloss.style.transform = '';
  bzShadow.animate([{opacity: 1}, {opacity: 0}], {duration: 300, easing: 'linear', fill: 'forwards'}).finished.then(a => a.cancel(), () => {});
  bzAnim = [bzCard.animate([{transform: 'none'}, {transform: bzFrom(el, t)}], {duration: 380, easing: EASE, fill: 'forwards'}),
    $('.bz-back', bz).animate([{opacity: 1}, {opacity: 0}], {duration: 300, easing: 'linear', fill: 'forwards'})];
  bzAnim[0].finished.then(() => { const a = bzAnim; done(); a.forEach(x => x.cancel()); }, () => {});
}
// step 2: flip the zoomed board over into the viewer; closing the viewer folds back onto the wall
function flipBz() {
  if (!bzNow || bzAnim) return;
  const {b, el} = bzNow;
  if (b.kv) return closeBz();
  fromZoom = true;
  openBoard(b, bzImg); // the ghost card copies the zoomed picture, so the zoom layer can go at once
  fromZoom = false;
  lastFrom = el; // the viewer folds back onto the board on the wall
  hideBz();
}
// the slab follows the pointer (or the phone's tilt) a few degrees, and its sheen slides across
function bzLean(nx, ny) { // -1..1
  if (!bzNow || bzAnim || REDUCED) return;
  bzTilt.style.transform = `perspective(1600px) rotateX(${(-ny * 3).toFixed(2)}deg) rotateY(${(nx * 3).toFixed(2)}deg)`;
  bzGloss.style.transform = `translateX(${(nx * 35).toFixed(1)}%)`;
}
bz.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') bzLean(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
addEventListener('deviceorientation', e => { if (e.gamma != null) bzLean(Math.max(-1, Math.min(1, e.gamma / 25)), Math.max(-1, Math.min(1, (e.beta - 45) / 25))); });
bz.addEventListener('click', e => {
  if (e.target.closest('[data-bz-close]')) return closeBz();
  if (e.target === bzImg) flipBz();
});
document.addEventListener('keydown', e => {
  if (!bzNow || !viewer.hidden) return;
  if (e.key === 'Escape') { e.stopPropagation(); closeBz(); }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipBz(); }
}, true);

/* ================= MAP (phone) ================= */
function buildMap() {
  const map = $('#map');
  const row = h('div', {class: 'map-row'});
  for (const z0 of ZONES) { // same order as the hall: 主視覺 on the far right
    if (z0.key === 'st') continue; // on phones the statement is the back of the key visual
    const z = z0.key === 'kv' ? {...z0, short: '主視覺・論述', x0: ZONES.find(q => q.key === 'st').x0} : z0;
    const blocks = h('span', {class: 'blocks'});
    if (z.key === 'weave') blocks.append(h('i', {class: 'wb'}));
    else BOARDS.filter(b => b.x >= z.x0 && b.x < z.x1).forEach(b => blocks.append(h('i', {class: b.w === 35 ? 's' : ''})));
    row.append(h('a', {href: '#' + z.sec, style: `--w:${z.x1 - z.x0};--c:${z.color}`, 'data-sec': z.sec}, blocks, h('span', {}, z.short)));
  }
  map.append(row);
}

// phone: the key visual flips over to the curatorial statement
$('#hero-flip').addEventListener('click', e => openStatement(e.currentTarget.querySelector('img')));

/* ================= TOUR (all sizes) ================= */
function tileCard({front, label, extra = '', open}) {
  const card = h('div', {class: 'flip reveal ' + extra});
  const btn = h('button', {class: 'face2 front', type: 'button', 'aria-label': label + '（打開）', onclick: () => open(card)}, ...front);
  card.append(h('div', {class: 'flip-inner'}, btn));
  return card;
}
function workCard(code) {
  const w = D.works[code], n = w.unit, u = UNITS[n];
  const art = h('div', {class: 'cover-art', style: `--grad:${u.grad}`}, h('img', {class: 'shot', src: `assets/img/covers/${code}.jpg`, alt: '', loading: 'lazy'}), h('i', {class: 'binary'}), h('i', {class: 'stitch'}), h('span', {class: 'code'}, code));
  art.insertAdjacentHTML('beforeend', window.RemixIcons.img(code, u.hex));
  const card = tileCard({label: `${code} ${w.title}`, open: el => openWork(code, {from: el}), front: [art, h('div', {class: 'front-text'},
    h('h3', {}, w.title), h('div', {class: 'chips'}, w.media.map(m => h('span', {class: 'chip'}, m.label.replace(/《.*》/, ''))))
    )]});
  card.style.setProperty('--c', u.hex);
  card.dataset.code = code;
  return card;
}
function unitCard(n) {
  const u = UNITS[n];
  const card = tileCard({label: `單元${u.num} ${u.name}`, extra: 'unit-flip', open: el => openUnit(n, el), front: [
    h('span', {class: 'u-n'}, `單元${u.num}`),
    h('span', {}, h('span', {class: 'u-name'}, u.name), h('br'), h('span', {class: 'u-en'}, u.en))]});
  card.style.setProperty('--c', u.hex);
  card.querySelector('.front').style.background = u.grad;
  return card;
}
// the key visual beside the statement is exactly as tall as the text; where the text column gets too narrow
// for that (tablets held upright) it stops at 38% of the card. Measured only when the layout changes:
// a wider picture makes the text taller, so watching the text itself would chase its own tail.
function fitStatementKV() {
  const txt = $('.st-text'), kv = $('.st-kv');
  if (!txt || !kv || !kv.naturalWidth || getComputedStyle(kv).display === 'none') return;
  const ratio = kv.naturalHeight / kv.naturalWidth;
  const max = (txt.offsetWidth + kv.offsetWidth) * .38;
  const taller = w => { kv.style.width = w + 'px'; kv.style.height = w * ratio + 'px'; return txt.offsetHeight > w * ratio; };
  if (taller(max)) return;
  let lo = 80, hi = max;
  while (hi - lo > 1) { const mid = (lo + hi) / 2; if (taller(mid)) lo = mid; else hi = mid; }
  taller(hi);
}
function buildTour() {
  const root = $('#tour-sections');
  // statement
  root.append(h('section', {class: 'sec', id: 's-statement', 'data-zone': 'st'},
    h('div', {class: 'sec-head reveal'}, h('span', {class: 'tag'}, '展覽論述'), h('h2', {}, D.statement.title)),
    h('div', {class: 'statement-card reveal'},
      h('div', {class: 'st-text'}, ...D.statement.paras.map(p => h('p', {}, p))),
      h('img', {class: 'st-kv', src: 'assets/img/key-visual.jpg', alt: '', onload: fitStatementKV}))));
  fitStatementKV();
  for (const n of [1, 2, 3]) {
    const u = UNITS[n];
    const cards = h('div', {class: 'cards'}, unitCard(n), ...codesOf(n).map(workCard));
    [...cards.children].forEach((c, i) => c.style.setProperty('--d', (i * .08) + 's'));
    root.append(h('section', {class: 'sec', id: 's-unit' + n, 'data-zone': 'u' + n, style: `--c:${u.hex}`},
      h('div', {class: 'sec-head reveal'}, h('span', {class: 'tag'}, `單元${u.num}・${u.en}`), h('h2', {}, u.name)), cards));
  }
  const thumb = h('div', {class: 'wthumb'}, window.RemixWeave.thumb());
  root.append(h('section', {class: 'sec', id: 's-weave', 'data-zone': 'weave'},
    h('div', {class: 'sec-head reveal'}, h('span', {class: 'tag'}, '白牆互動區'), h('h2', {}, '《編織我們的數位未來》')),
    h('div', {class: 'weave-card reveal'}, thumb, h('div', {},
      h('p', {}, '每一條線，都是一位觀眾的選擇。挑一種顏色的線，從起點出發，三題各選一個答案，最後在終點打結。獨立的選擇，慢慢交織成一張網。'),
      h('button', {class: 'btn', type: 'button', onclick: e => openWeave(e.currentTarget)}, '一起來織')))));
}

/* reveal on scroll */
function setupReveal() {
  const els = document.querySelectorAll('.reveal');
  if (REDUCED || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -8% 0px'});
  els.forEach(e => io.observe(e));
}
/* map highlight on phone */
function setupMapSpy() {
  const links = [...document.querySelectorAll('#map a')];
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.dataset.sec === e.target.id));
  }), {rootMargin: '-45% 0px -50% 0px'});
  ZONES.forEach(z => { const el = document.getElementById(z.sec); if (el) io.observe(el); });
}

/* yarn line woven down the page as you scroll */
const yarnSvg = $('#yarn-line');
let yarnLen = 0, yarnPaths = [];
function buildYarn() {
  const tour = $('#tour'), H2 = tour.scrollHeight, x = parseFloat(getComputedStyle(yarnSvg).width) * .55;
  yarnSvg.setAttribute('viewBox', `0 0 ${x * 2} ${H2}`);
  yarnSvg.style.height = H2 + 'px';
  const loops = [...tour.querySelectorAll('.sec-head')].map(el => el.offsetTop + el.offsetHeight / 2);
  let d = `M${x} 0`, yPrev = 0, i = 0;
  for (const ly of loops) {
    const mid = (yPrev + ly) / 2, sw = (i++ % 2 ? 1 : -1) * x * .55;
    d += ` C ${x + sw} ${yPrev + (mid - yPrev) * .6}, ${x - sw} ${mid + (ly - mid) * .4}, ${x} ${ly - 14}`;
    const r = Math.min(13, x * .75);
    d += ` c ${r * 1.4} 0, ${r * 1.4} ${r * 2}, 0 ${r * 2} c ${-r * 1.4} 0, ${-r * 1.4} ${-r * 2.2}, ${r * .3} ${-r * 1.6}`;
    d += ` c ${r * .6} ${r * .5}, ${r * .2} ${r * 1.3}, ${-r * .3} ${r * 1.6}`;
    yPrev = ly + 14;
  }
  d += ` C ${x + x * .5} ${yPrev + 120}, ${x - x * .5} ${H2 - 120}, ${x} ${H2}`;
  yarnSvg.innerHTML = `<path d="${d}" stroke="rgba(0,0,0,.10)" stroke-width="5" transform="translate(1 2)"/><path d="${d}" stroke="#E8A738" stroke-width="3.4"/>`;
  yarnPaths = [...yarnSvg.querySelectorAll('path')];
  yarnLen = yarnPaths[1].getTotalLength();
  yarnH = H2;
  yarnPaths.forEach(p => { p.style.transition = 'none'; p.style.strokeDasharray = `${yarnLen} ${yarnLen}`; });
  updateYarn(true);
}
// the line is drawn one section at a time (CSS transition), not recalculated on every scroll frame
let yarnH = 0, yarnTo = 0;
function updateYarn(instant) {
  if (!yarnLen) return;
  const prog = REDUCED ? 1 : Math.min(1, yarnTo / yarnH);
  yarnPaths.forEach(p => {
    p.style.strokeDashoffset = yarnLen * (1 - prog);
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => { p.style.transition = ''; }));
  });
}
if ('IntersectionObserver' in window) {
  const yio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const end = e.target.offsetTop + e.target.offsetHeight;
    if (end > yarnTo) { yarnTo = end; updateYarn(); }
  }), {rootMargin: '0px 0px -35% 0px'});
  setTimeout(() => document.querySelectorAll('#tour-sections .sec').forEach(sec => yio.observe(sec)), 0);
} else yarnTo = Infinity;


/* ================= VIEWER ================= */
const viewer = $('#viewer'), panel = $('#viewer-panel'), vBody = $('#viewer-body'), vTabs = $('#viewer-tabs');
const vPrev = $('#viewer-prev'), vNext = $('#viewer-next'), vExt = $('#viewer-ext'), vCount = $('#viewer-count');
let lastFrom = null, cur = null;

const vFlip = $('#viewer-flip'), backdrop = $('.viewer-backdrop');
const EASE = 'cubic-bezier(.45,.05,.2,1)', PERS = 'perspective(2000px) ';
let hold = false, anim = null; // hold: keep heavy embeds out until the card has finished flipping

// The flip is drawn by a light "ghost" card (front: the board picture, back: a blank page) that only moves with
// transform + opacity, so the browser can run it on the compositor. The real panel appears when the ghost lands.
function srcRect(el) {
  const S = el && el.isConnected ? el.getBoundingClientRect() : null;
  if (!S || !S.width || S.bottom < 0 || S.top > innerHeight || S.right < 0 || S.left > innerWidth) return null;
  return S;
}
function ghostFace(el) {
  const art = el && el.querySelector && el.querySelector('.cover-art');
  if (art) return h('div', {class: 'gplain', style: `background:${art.style.getPropertyValue('--grad')}`});
  if (el && el.classList && el.classList.contains('unit-flip')) return h('div', {class: 'gplain', style: `background:${getComputedStyle(el.querySelector('.face2')).backgroundImage}`});
  const im = el && (el.tagName === 'IMG' ? el : el.querySelector('img'));
  // use the small board picture (already decoded for the wall) so the first frame doesn't wait on a big decode
  return im && im.currentSrc ? h('img', {src: im.currentSrc.replace(/\/boards\/(\w+)\.jpg$/, '/boards/$1-s.jpg'), alt: ''}) : h('div', {class: 'gplain'});
}
function ghostFlip(el, opening) {
  const P = panel.getBoundingClientRect(), S = srcRect(el);
  const from = S ? `translate(${S.left - P.left}px, ${S.top - P.top}px) scale(${S.width / P.width}, ${S.height / P.height})`
                 : 'translate(' + P.width * .25 + 'px,' + P.height * .25 + 'px) scale(.5)';
  const turn = S ? 'rotateY(180deg)' : 'rotateY(0deg)';
  const g = h('div', {class: 'ghost', style: `left:${P.left}px;top:${P.top}px;width:${P.width}px;height:${P.height}px;--c:${panel.style.getPropertyValue('--c')}`},
    h('div', {class: 'ginner'}, h('div', {class: 'gface gfront'}, ghostFace(el)), h('div', {class: 'gface gback'}, h('i'))));
  viewer.append(g);
  const inner = g.firstChild, o = {duration: opening ? 560 : 440, easing: EASE, fill: 'forwards'};
  const k = opening ? [from, 'none'] : ['none', from];
  const r = opening ? [PERS + 'rotateY(0deg)', PERS + turn] : [PERS + turn, PERS + 'rotateY(0deg)'];
  return [g, g.animate([{transform: k[0]}, {transform: k[1]}], o), inner.animate([{transform: r[0]}, {transform: r[1]}], o)];
}
function show(from, fill) {
  const opening = viewer.hidden;
  if (opening) lastFrom = from || null;
  if (anim) { anim.forEach(a => a.finish()); anim = null; }
  hold = opening && !REDUCED;
  fill();
  if (!opening) return;
  viewer.hidden = false;
  document.body.style.overflow = 'hidden';
  const focus = () => $('.v-close').focus({preventScroll: true});
  if (REDUCED) { hold = false; renderBody(); return focus(); }
  panel.style.opacity = '0';
  if (lastFrom && lastFrom.isConnected) lastFrom.classList.add('lifted');
  const [g, a1, a2] = ghostFlip(lastFrom, true);
  const a3 = backdrop.animate([{opacity: fromZoom ? 1 : 0}, {opacity: 1}], {duration: 360, easing: 'linear'});
  anim = [a1, a2, a3];
  a1.finished.then(() => {
    anim = null;
    panel.style.opacity = '';
    g.remove();
    focus();
    // heavy embeds go in a moment after the card has landed, never during the motion
    const heavy = tabsNow[activeNow] && tabsNow[activeNow].kind !== 'info';
    hold = false;
    if (heavy) requestAnimationFrame(() => setTimeout(renderBody, 30));
  }, () => { g.remove(); panel.style.opacity = ''; });
}
function closeViewer() {
  if (viewer.hidden) return;
  const target = lastFrom && lastFrom.isConnected ? lastFrom : null;
  const done = () => {
    anim = null;
    viewer.hidden = true; vBody.textContent = ''; document.body.style.overflow = ''; cur = null; panel.style.opacity = '';
    viewer.querySelectorAll('.ghost').forEach(g => g.remove());
    if (target) { target.classList.remove('lifted'); target.focus({preventScroll: true}); }
    if (location.hash.length > 1 && !/^#(top|s-)/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  };
  if (REDUCED || anim) { if (anim) anim.forEach(a => a.cancel()); return done(); }
  vBody.textContent = ''; // drop the embed first so the fold back stays smooth
  const [g, a1, a2] = ghostFlip(target, false);
  panel.style.opacity = '0';
  const a3 = backdrop.animate([{opacity: 1}, {opacity: 0}], {duration: 340, easing: 'linear', fill: 'forwards'});
  anim = [a1, a2, a3];
  a1.finished.then(() => { const a = anim; done(); a.forEach(x => x.cancel()); }, () => {});
}
viewer.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeViewer(); });
document.addEventListener('keydown', e => {
  if (viewer.hidden) return;
  if (e.key === 'Escape') closeViewer();
  if (e.target.closest('input,textarea')) return;
  if (e.key === 'ArrowRight' && !vNext.hidden) step(1);
  if (e.key === 'ArrowLeft' && !vPrev.hidden) step(-1);
});

function setHead({unit, title, color, ext}) {
  panel.style.setProperty('--c', color);
  $('#viewer-unit').textContent = unit;
  $('#viewer-title').textContent = title;
  vExt.hidden = !ext || KIOSK;
  if (ext) vExt.href = ext;
}
let tabsNow = [], activeNow = 0;
function setTabs(tabs, active) {
  tabsNow = tabs; activeNow = active;
  vTabs.textContent = '';
  vTabs.classList.toggle('single', tabs.length < 2);
  tabs.forEach((t, i) => vTabs.append(h('button', {type: 'button', role: 'tab', class: i === active ? 'on' : null, 'aria-selected': String(i === active),
    onclick: () => { setTabs(tabs, i); renderBody(); }}, t.label)));
  const t = tabs[active];
  vExt.hidden = KIOSK || !t.ext;
  if (t.ext) vExt.href = t.ext;
  vBody.textContent = ''; vBody.scrollTop = 0;
  vBody.append(h('div', {class: 'vplace'}, '翻開中…'));
  if (!hold || t.kind === 'info') renderBody();
}
function renderBody() {
  if (!tabsNow.length) return;
  vBody.textContent = ''; vBody.scrollTop = 0;
  vBody.append(tabsNow[activeNow].render());
}
function frame(src, label) {
  const wrap = h('div', {class: 'frame-wrap'});
  const loading = h('div', {class: 'frame-loading'}, '載入中…');
  const ifr = h('iframe', {src, title: label, allow: 'fullscreen; autoplay; geolocation; clipboard-write; xr-spatial-tracking', allowfullscreen: true});
  ifr.addEventListener('load', () => loading.remove());
  wrap.append(ifr, loading);
  return wrap;
}
const abs = src => new URL(src, location.href).href;
function mediaTab(m) {
  if (m.type === 'video') return {label: m.label, kind: 'video', render: () => h('div', {class: 'video-wrap'}, h('video', {src: m.src, poster: m.poster, controls: true, playsinline: true, preload: 'metadata'}))};
  return {label: m.label, kind: m.type, ext: m.open || abs(m.src), render: () => frame(m.src, m.label)};
}
function infoTab(code) {
  const w = D.works[code];
  return {label: '介紹', kind: 'info', render: () => {
    const box = h('div', {class: 'info'});
    for (const s of w.sections) {
      box.append(h('h3', {}, s.h));
      if (s.h === '專案警語') box.append(h('p', {class: 'warn'}, s.p.join(' ')));
      else if (s.p.length > 1) box.append(h('ul', {class: s.h.includes('參考') ? 'refs' : null}, s.p.map(p => h('li', {}, p))));
      else box.append(h('p', {}, s.p[0] || ''));
    }
    box.append(h('h3', {}, '團隊成員'), h('p', {class: 'team'}, w.team || '（名單待補）'));
    return box;
  }};
}
const imageTab = (label, src, alt) => ({label, kind: 'image', render: () => zoomImage(src, alt)});
const textTab = (label, paras) => ({label, kind: 'info', render: () => h('div', {class: 'info'}, ...paras.map(p => h('p', {}, p)))});

// board image that fits the panel; double-tap / double-click, pinch, ctrl+wheel or the buttons zoom, drag pans
function zoomImage(src, alt) {
  const img = h('img', {src, alt, draggable: 'false'});
  const box = h('div', {class: 'board-image'}, img);
  let sc = 1, tx = 0, ty = 0;
  const MAX = 5;
  const clamp = () => {
    const bw = box.clientWidth, bh = box.clientHeight, iw = img.offsetWidth * sc, ih = img.offsetHeight * sc;
    const mx = Math.max(0, (iw - bw) / 2), my = Math.max(0, (ih - bh) / 2);
    tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty));
  };
  const apply = (anim) => {
    if (sc <= 1.001) { sc = 1; tx = 0; ty = 0; } else clamp();
    img.style.transition = anim && !REDUCED ? 'transform .25s ease' : 'none';
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${sc})`;
    box.classList.toggle('zoomed', sc > 1);
  };
  // zoom to s keeping the point (cx, cy) (relative to the box centre) still
  const zoomAt = (s, cx, cy, anim) => { s = Math.max(1, Math.min(MAX, s)); const k = s / sc; tx = cx - (cx - tx) * k; ty = cy - (cy - ty) * k; sc = s; apply(anim); };
  const rel = (x, y) => { const r = box.getBoundingClientRect(); return [x - r.left - r.width / 2, y - r.top - r.height / 2]; };
  const pts = new Map(); let pinch = null, pan = null, lastTap = 0;
  box.addEventListener('pointerdown', e => {
    box.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = {d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: sc}; pan = null; }
    else if (pts.size === 1) {
      const now = Date.now();
      if (now - lastTap < 300) { const [cx, cy] = rel(e.clientX, e.clientY); zoomAt(sc > 1 ? 1 : 2.5, cx, cy, true); lastTap = 0; return; }
      lastTap = now; pan = {x: e.clientX, y: e.clientY, tx, ty};
    }
  });
  box.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const [cx, cy] = rel((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      zoomAt(pinch.s * d / pinch.d, cx, cy, false);
    } else if (pan && sc > 1) { tx = pan.tx + e.clientX - pan.x; ty = pan.ty + e.clientY - pan.y; apply(false); }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) pan = null; };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', e => {
    if (!(e.ctrlKey || e.metaKey || sc > 1)) return; // plain wheel keeps scrolling the page until zoomed
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) { const [cx, cy] = rel(e.clientX, e.clientY); zoomAt(sc * Math.exp(-e.deltaY / 300), cx, cy, false); }
    else { tx -= e.deltaX; ty -= e.deltaY; apply(false); }
  }, {passive: false});
  const tools = h('div', {class: 'zoom-tools'},
    h('button', {type: 'button', 'aria-label': '縮小', onclick: () => zoomAt(sc / 1.6, 0, 0, true)}, '－'),
    h('button', {type: 'button', 'aria-label': '放大', onclick: () => zoomAt(sc * 1.6, 0, 0, true)}, '＋'),
    h('button', {type: 'button', class: 'fit', onclick: () => zoomAt(1, 0, 0, true)}, '整張'));
  return h('div', {class: 'zoom-wrap'}, box, tools);
}
function renderWork(code, opts = {}) {
  const w = D.works[code], n = w.unit, u = UNITS[n];
  cur = {type: 'work', code, group: opts.group || codesOf(n)};
  setHead({unit: `單元${u.num} ${u.name}・${code}`, title: w.title, color: u.hex});
  let tabs = [infoTab(code), ...w.media.map(mediaTab)];
  const pick = t => t.kind === opts.tab || (opts.tab === 'book' && /繪本/.test(t.label)) || (opts.tab === 'video' && /訪談/.test(t.label));
  if (opts.only) { const t = tabs.find(pick) || tabs[1] || tabs[0]; tabs = [t]; } // tablet / hanging book: just that one piece
  let active = 0;
  if (opts.tab) { const i = tabs.findIndex(pick); if (i >= 0) active = i; }
  setTabs(tabs, active);
  const i = cur.group.indexOf(code);
  vPrev.hidden = vNext.hidden = vCount.hidden = cur.group.length < 2 || !!opts.only;
  vPrev.disabled = i <= 0; vNext.disabled = i >= cur.group.length - 1;
  vCount.textContent = `${i + 1}／${cur.group.length}`;
  history.replaceState(null, '', '#w=' + code);
}
function step(d) {
  if (!cur || cur.type !== 'work') return;
  const i = cur.group.indexOf(cur.code) + d;
  if (i < 0 || i >= cur.group.length) return;
  const group = cur.group;
  if (REDUCED || anim) return renderWork(group[i], {group});
  // slide: the current work slides out to the side, the next one slides in from the other side; embeds load after
  const els = [vBody, $('.vtitle'), vTabs], dx = Math.min(vBody.clientWidth * .35, 320) * d;
  const out = els.map(e => e.animate([{transform: 'none', opacity: 1}, {transform: `translateX(${-dx}px)`, opacity: 0}], {duration: 180, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards'}));
  anim = out;
  out[0].finished.then(() => {
    hold = true; renderWork(group[i], {group});
    const inn = els.map(e => e.animate([{transform: `translateX(${dx}px)`, opacity: 0}, {transform: 'none', opacity: 1}], {duration: 260, easing: 'cubic-bezier(0,0,.2,1)'}));
    out.forEach(a => a.cancel()); anim = inn;
    inn[0].finished.then(() => { anim = null; hold = false; renderBody(); }, () => {});
  }, () => {});
}
vPrev.onclick = () => step(-1);
vNext.onclick = () => step(1);
// swipe between works on the title bar / tab bar / text pages
let sw = null;
panel.addEventListener('touchstart', e => {
  if (!e.target.closest('.vbar,.vtabs,.info')) return;
  sw = {x: e.touches[0].clientX, y: e.touches[0].clientY};
}, {passive: true});
panel.addEventListener('touchend', e => {
  if (!sw) return;
  const dx = e.changedTouches[0].clientX - sw.x, dy = e.changedTouches[0].clientY - sw.y; sw = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
}, {passive: true});

function openWork(code, opts = {}) { show(opts.from, () => renderWork(code, opts)); }
function simple(from, head, tabs, hash) {
  show(from, () => {
    cur = {type: 'other'};
    setHead(head); setTabs(tabs, 0);
    vPrev.hidden = vNext.hidden = vCount.hidden = true;
    history.replaceState(null, '', hash);
  });
}
function openUnit(n, from) {
  const u = UNITS[n];
  const tabs = [textTab('單元論述', u.paras)];
  simple(from, {unit: `單元${u.num}・${u.en}`, title: u.heading, color: u.hex}, tabs, '#u=' + n);
}
function openStatement(from) {
  simple(from, {unit: '展覽論述', title: D.statement.title, color: '#4F6388'},
    [textTab('論述全文', D.statement.paras)], '#statement');
}
function openKV(from) {
  simple(from, {unit: '主視覺', title: 'RE-MIX：編織數位時代的創造與想像', color: '#5480E1'}, [imageTab('主視覺', boardImg('L8', true), 'RE-MIX 展覽主視覺')], '#kv');
}
function openWeave(from) {
  simple(from, {unit: '白牆互動區・RE-MIX 展場互動', title: '《編織我們的數位未來》', color: '#24201C'},
    [{label: '一起來織', kind: 'weave', render: () => window.RemixWeave.game(refreshThumbs)}], '#weave');
}
function refreshThumbs() {
  document.querySelectorAll('.weavebox svg, .wthumb svg').forEach(svg => svg.replaceWith(window.RemixWeave.thumb()));
}

/* ================= WORKS MENU ================= */
const worksBtn = $('#works-btn'), worksMenu = $('#works-menu');
function buildWorksMenu() {
  for (const n of [1, 2, 3]) {
    const u = UNITS[n];
    worksMenu.append(h('div', {class: 'wm-unit', style: `--c:${u.hex}`},
      h('a', {class: 'wm-head', href: `#s-unit${n}`, onclick: () => toggleWorks(false)}, h('b', {}, `單元${u.num}`), ` ${u.name}`),
      ...codesOf(n).map(code => h('button', {type: 'button', class: 'wm-item', onclick: e => { toggleWorks(false); openWork(code, {from: e.currentTarget}); }},
        h('span', {class: 'wm-art', style: `--grad:${UNITS[n].grad}`, html: window.RemixIcons.img(code, UNITS[n].hex)}), h('span', {class: 'wm-code'}, code), h('span', {}, D.works[code].short)))));
  }
}
function toggleWorks(open = worksMenu.hidden) {
  worksMenu.hidden = !open; worksBtn.setAttribute('aria-expanded', open);
  if (open) worksMenu.querySelector('button').focus({preventScroll: true});
}
worksBtn.onclick = () => toggleWorks();
document.addEventListener('click', e => { if (!worksMenu.hidden && !e.target.closest('#works-menu,#works-btn')) toggleWorks(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !worksMenu.hidden) { toggleWorks(false); worksBtn.focus(); } });

function route() {
  const m = location.hash.match(/^#(w=(\d-\d)|u=(\d)|statement|kv|weave)$/);
  if (!m) return;
  if (m[2] && D.works[m[2]]) openWork(m[2]);
  else if (m[3]) openUnit(+m[3]);
  else if (m[1] === 'statement') openStatement();
  else if (m[1] === 'kv') openKV();
  else if (m[1] === 'weave') openWeave();
}
window.addEventListener('hashchange', () => { if (viewer.hidden) route(); });

/* ================= KIOSK ================= */
function goHome() {
  if (!viewer.hidden) closeViewer();
  if (getComputedStyle($('#wall')).display !== 'none') {
    window.scrollTo(0, 0);
    goZone(HOME_UNIT ? ZONES.findIndex(z => z.unit === HOME_UNIT) : ZONES.length - 1, false);
  } else {
    const t = HOME_UNIT ? document.getElementById('s-unit' + HOME_UNIT) : null;
    if (t) t.scrollIntoView(); else window.scrollTo(0, 0);
  }
}
if (KIOSK) {
  let idle;
  const reset = () => { clearTimeout(idle); idle = setTimeout(goHome, 120000); };
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => window.addEventListener(ev, reset, {passive: true, capture: true}));
  window.addEventListener('blur', reset); // touches inside an embedded work
  reset();
  document.addEventListener('contextmenu', e => e.preventDefault());
}

/* ================= INIT ================= */
buildMap();
buildTour();
setupReveal();
setupMapSpy();
resizeWall();
buildWorksMenu();
// ?unit=1|2|3 (also the /unit1/ … short links used for QR codes) opens the page at that unit
if (HOME_UNIT && (KIOSK || !/^#(w=|u=|statement|kv|weave)/.test(location.hash))) requestAnimationFrame(goHome);
requestAnimationFrame(() => buildYarn());
document.fonts && document.fonts.ready.then(() => { fitStatementKV(); buildYarn(); });
// rebuild only when the width really changes (phones/tablets fire resize when the address bar hides)
let rt, lastW = innerWidth; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (innerWidth === lastW) return; lastW = innerWidth; resizeWall(); fitStatementKV(); buildYarn(); }, 150); });
route();
// warm up the web-font pieces for every text the viewer can show, while the visitor is still looking around,
// so opening a card never waits on (or re-lays out for) a font file in the middle of its flip
(window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => {
  const txt = JSON.stringify(D).replace(/[\x00-\x7f]/g, '');
  const warm = h('div', {'aria-hidden': 'true', style: 'position:absolute;left:-9999px;top:0;width:1px;overflow:hidden;visibility:hidden;white-space:nowrap'});
  for (const cls of ['info', 'info-h']) warm.append(h('span', {style: cls === 'info' ? 'font-family:var(--sans);font-weight:400' : 'font-family:var(--serif);font-weight:700'}, txt));
  warm.append(h('span', {style: 'font-family:var(--sans);font-weight:700'}, txt));
  document.body.append(warm);
}, {timeout: 4000});
})();
