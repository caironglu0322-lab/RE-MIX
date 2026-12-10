/* RE-MIX 線上展場
 * 牆面依「RE-MIX_展場模擬交接說明」的尺寸以公分繪製：玻璃帷幕窗面 940 cm，白牆 200 cm 在最左邊。
 * 座標：x 從窗面左緣起算（白牆在負值），y 從地面起算。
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
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
};

/* ---------- units ---------- */
const UNITS = {
  1: {name: '創造與再造', en: 'RE-MAKING', c1: 'var(--u1)', c2: 'var(--u1b)', hex: '#E0663A', grad: 'linear-gradient(160deg,#D9542F,#F2A541)'},
  2: {name: '數據與再發現', en: 'RE-CODING', c1: 'var(--u2)', c2: 'var(--u2b)', hex: '#16917F', grad: 'linear-gradient(160deg,#0F7F73,#7FCBB7)'},
  3: {name: '應用與再想像', en: 'RE-THINKING', c1: 'var(--u3)', c2: 'var(--u3b)', hex: '#4B57A6', grad: 'linear-gradient(160deg,#3E4A9A,#E9A994)'}
};
D.units.forEach((u, i) => Object.assign(UNITS[i + 1], {heading: u.heading, paras: u.paras}));
const unitColors = n => `--c1:${UNITS[n].hex};--c2:${UNITS[n].c2};`;

/* ---------- layout (cm) ---------- */
const X0 = -250, X1 = 962, FLOOR = 22, H = 300;
const BOARDS = [
  {id: 'L1', x: 7.5,   w: 85, img: 'assets/img/unit3-board-b.jpg', works: ['3-3'], unit: 3},
  {id: 'L2', x: 112.5, w: 85, img: 'assets/img/unit3-board-a.jpg', works: ['3-1', '3-2'], unit: 3},
  {id: 'S1', x: 207.5, w: 35, img: 'assets/img/unit3-small.jpg', unitText: 3, unit: 3},
  {id: 'L3', x: 252.5, w: 85, works: ['2-3'], unit: 2},
  {id: 'L4', x: 357.5, w: 85, works: ['2-1', '2-2'], unit: 2},
  {id: 'S2', x: 452.5, w: 35, unitText: 2, unit: 2},
  {id: 'L5', x: 497.5, w: 85, works: ['1-2'], unit: 1},
  {id: 'L6', x: 602.5, w: 85, works: ['1-1', '1-3'], unit: 1},
  {id: 'S3', x: 697.5, w: 35, unitText: 1, unit: 1},
  {id: 'L7', x: 742.5, w: 85, img: 'assets/img/statement-board.jpg', statement: true},
  {id: 'L8', x: 847.5, w: 85, img: 'assets/img/key-visual.jpg', kv: true}
];
const TABLETS = [
  {x: 102.5, unit: 3, open: '3-3', label: 'TITAN・EmoGuard・通報平台'},
  {x: 347.5, unit: 2, open: '2-3', label: 'Budi・人臉辨識・任性'},
  {x: 592.5, unit: 1, open: '1-2', label: 'QuakeScope・繪本・海洋'}
];
const BOOKS = [
  {x: 557, code: '1-1', title: '奇幻劇場之旅', cover: 'linear-gradient(160deg,#C24E3A,#F2A541)'},
  {x: 628, code: '1-3', title: '你聽，那是海的哭聲', cover: 'linear-gradient(170deg,#E9F1F2 0 30%,#3F8FB0 30%,#1E4E7A)'},
  {x: 373, code: '2-2', title: '一顆種子的十年', cover: 'linear-gradient(160deg,#5B8C3A,#E8C35A)'}
];
const ZONES = [
  {label: '白牆互動區', x0: X0, x1: 0, color: '#3A307C', go: -125},
  {label: '單元三 應用與再想像', x0: 0, x1: 247.5, color: UNITS[3].hex, go: 125},
  {label: '單元二 數據與再發現', x0: 247.5, x1: 492.5, color: UNITS[2].hex, go: 370},
  {label: '單元一 創造與再造', x0: 492.5, x1: 737.5, color: UNITS[1].hex, go: 615},
  {label: '策展論述', x0: 737.5, x1: 842.5, color: '#4F6388', go: 785},
  {label: '主視覺', x0: 842.5, x1: X1, color: '#5480E1', go: 900}
];

const stage = $('#stage'), scene = $('#scene');
let U = 2;
const px = cm => cm * U;
const place = (el, x, y, w, hgt) => {
  el.style.left = px(x - X0) + 'px';
  el.style.bottom = px(y + FLOOR) + 'px';
  el.style.width = px(w) + 'px';
  el.style.height = px(hgt) + 'px';
  return el;
};

function workTitleShort(code) { return D.works[code].short; }
function firstPara(code, head) {
  const s = D.works[code].sections.find(s => s.h === head) || D.works[code].sections[0];
  return s ? s.p : [];
}

function makeBoardFace(b) {
  if (b.img) return h('img', {class: 'face', src: b.img, alt: '', loading: 'lazy', draggable: 'false'});
  const u = UNITS[b.unit];
  if (b.unitText) {
    return h('div', {class: 'face mk small', style: `--grad:${u.grad};--accent:${u.hex}`},
      h('span', {class: 'mk-en'}, u.en),
      h('p', {class: 'mk-title'}, u.name),
      ...u.paras.slice(0, 2).map(p => h('p', {class: 'mk-p'}, p)));
  }
  const parts = [];
  b.works.forEach((code, i) => {
    const w = D.works[code];
    if (i) parts.push(h('div', {class: 'mk-split'}));
    parts.push(h('span', {class: 'mk-code'}, code), h('p', {class: 'mk-title'}, w.short));
    if (b.works.length === 1) {
      parts.push(h('span', {class: 'mk-h'}, '專案目標'));
      firstPara(code, '專案目標').slice(0, 3).forEach(p => parts.push(h('p', {class: 'mk-p'}, p)));
      parts.push(h('span', {class: 'mk-h'}, '專案簡述'));
      firstPara(code, '專案簡述').slice(0, 1).forEach(p => parts.push(h('p', {class: 'mk-p'}, p)));
    } else {
      firstPara(code, '專案目標').slice(0, 2).forEach(p => parts.push(h('p', {class: 'mk-p'}, p)));
    }
    parts.push(h('div', {class: 'mk-ph'}, '作品圖（待補）'));
  });
  return h('div', {class: 'face mk', style: `--grad:${u.grad};--accent:${u.hex}`}, ...parts);
}

function boardLabel(b) {
  if (b.kv) return '主視覺';
  if (b.statement) return '策展論述';
  if (b.unitText) return `單元${'一二三'[b.unitText - 1]}論述：${UNITS[b.unitText].name}`;
  return b.works.map(c => `${c}《${workTitleShort(c)}》`).join('＋');
}
function openBoard(b) {
  if (b.kv) return openKV();
  if (b.statement) return openStatement();
  if (b.unitText) return openUnit(b.unitText);
  openWork(b.works[0], {group: b.works});
}

function buildScene() {
  scene.textContent = '';
  scene.style.width = px(X1 - X0) + 'px';
  scene.style.height = px(H + FLOOR) + 'px';
  const layer = (cls, x, y, w, hh, z = 0) => { const el = place(h('div', {class: 'layer ' + cls}), x, y, w, hh); el.style.zIndex = z; scene.append(el); return el; };

  layer('floor', X0, -FLOOR, X1 - X0, FLOOR);
  const win = layer('window', 0, 0, 940, H);
  for (let i = 0; i <= 8; i++) { const m = h('div', {class: 'mullion'}); m.style.left = px(i * 117.5) - px(1.5) + 'px'; win.append(m); }
  layer('ceiling', X0, H - 8, X1 - X0, 8, 1);
  layer('whitewall', -225, 0, 200, H);
  layer('', -25, 0, 25, H).style.background = 'linear-gradient(90deg,#D9DBE2,#C3C7D2)';
  layer('', 940, 0, X1 - 940, H).style.background = 'linear-gradient(90deg,#C3C7D2,#D9DBE2)';

  // boards
  for (const b of BOARDS) {
    const big = b.w === 85, y = big ? 83 : 123, hh = big ? 150 : 70;
    const btn = place(h('button', {class: 'obj board', type: 'button', 'aria-label': `${b.id} 展板：${boardLabel(b)}`, onclick: () => openBoard(b)},
      makeBoardFace(b), h('span', {class: 'tag'}, boardLabel(b))), b.x, y, b.w, hh);
    btn.style.zIndex = 2;
    scene.append(btn);
  }
  // glass curtain (covers the lowest 40 cm of the big boards)
  layer('glass', 0, 0, 940, 110, 3);
  // rail
  layer('rail', 0, 118, 940, 4, 4);
  for (let x = 0; x <= 940; x += 117.5) layer('rail-post', x - 1.5, 0, 3, 118, 4);

  // tablets on the rail
  for (const t of TABLETS) {
    const u = UNITS[t.unit];
    const btn = place(h('button', {class: 'obj tablet', type: 'button', 'aria-label': `單元${'一二三'[t.unit - 1]}平板：${t.label}`, onclick: () => openWork(t.open, {unitAll: true})},
      h('div', {class: 'screen', style: `--c1:${u.hex};--c2:${t.unit === 3 ? '#E9A994' : t.unit === 2 ? '#7FCBB7' : '#F2A541'}`}, h('span', {}, h('b', {}, '▶ 互動'), u.en)),
      h('span', {class: 'clamp'}), h('span', {class: 'pulse'}),
      h('span', {class: 'tag'}, `平板：${t.label}`)), t.x - 12.5, 123, 25, 17.5);
    btn.style.zIndex = 6;
    scene.append(btn);
  }
  // hanging picture books
  for (const bk of BOOKS) {
    const btn = place(h('button', {class: 'obj book', type: 'button', 'aria-label': `懸掛繪本：${bk.title}`, onclick: () => openWork(bk.code, {tab: 'book'})},
      h('span', {class: 'string'}), h('span', {class: 'cover', style: `--cover:${bk.cover}`}, h('b', {}, bk.title)),
      h('span', {class: 'tag'}, `繪本《${bk.title}》`)), bk.x - 10.5, 84.3, 21, 29.7);
    btn.style.zIndex = 5;
    btn.style.animationDelay = (bk.x % 7) * -.8 + 's';
    scene.append(btn);
  }
  // interactive weaving box on the white wall
  const wb = place(h('button', {class: 'obj weavebox', type: 'button', 'aria-label': '白牆互動區：編織我們的數位未來', onclick: openWeave},
    h('div', {class: 'face'}, h('b', {}, '編織我們的', h('br'), '數位未來'), h('span', {}, '白牆互動區')),
    window.RemixWeave ? window.RemixWeave.thumb() : '',
    h('span', {class: 'cta'}, '一起來織 →'),
    h('span', {class: 'tag'}, '互動區《編織我們的數位未來》')), -200, 0, 150, 220);
  wb.style.zIndex = 2;
  scene.append(wb);

  // zone labels on the floor + flow arrow
  for (const z of ZONES) {
    const lab = h('span', {class: 'zone-label'}, z.label);
    lab.style.left = px((z.x0 + z.x1) / 2 - X0) + 'px';
    lab.style.bottom = px(FLOOR * .32) + 'px';
    lab.style.color = z.color;
    scene.append(lab);
  }
  const arrow = h('span', {class: 'flow-arrow'}, '← 參觀動線（入口在右）');
  arrow.style.right = px(4) + 'px'; arrow.style.bottom = px(H - 40) + 'px';
  scene.append(arrow);
}

/* ---------- stage size, drag & wheel ---------- */
function resize() {
  const avail = Math.min(window.innerHeight - 250, 760);
  U = Math.max(1.25, Math.min(2.6, avail / (H + FLOOR)));
  if (window.innerWidth < 600) U = Math.max(1.1, Math.min(U, 1.5));
  document.documentElement.style.setProperty('--u', U + 'px');
  const ratio = stage.scrollWidth > stage.clientWidth ? stage.scrollLeft / (stage.scrollWidth - stage.clientWidth) : 1;
  buildScene();
  stage.scrollLeft = ratio * (stage.scrollWidth - stage.clientWidth);
  updateLens();
}
let drag = null, moved = false;
stage.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') return; // touch uses native scrolling
  drag = {x: e.clientX, s: stage.scrollLeft}; moved = false;
});
window.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 5) { moved = true; stage.classList.add('dragging'); }
  if (moved) stage.scrollLeft = drag.s - dx;
});
window.addEventListener('pointerup', () => { drag = null; setTimeout(() => stage.classList.remove('dragging'), 0); });
stage.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
stage.addEventListener('wheel', e => {
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  const max = stage.scrollWidth - stage.clientWidth;
  if ((e.deltaY < 0 && stage.scrollLeft <= 0) || (e.deltaY > 0 && stage.scrollLeft >= max)) return; // let the page scroll at the ends
  e.preventDefault();
  stage.scrollLeft -= e.deltaY; // 往下捲 = 往左走（照參觀動線）
}, {passive: false});
stage.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') { stage.scrollBy({left: -px(110), behavior: 'smooth'}); e.preventDefault(); }
  if (e.key === 'ArrowRight') { stage.scrollBy({left: px(110), behavior: 'smooth'}); e.preventDefault(); }
});
$('.pan-left').onclick = () => stage.scrollBy({left: -stage.clientWidth * .7, behavior: 'smooth'});
$('.pan-right').onclick = () => stage.scrollBy({left: stage.clientWidth * .7, behavior: 'smooth'});

/* ---------- minimap ---------- */
const minimap = $('#minimap');
const lens = h('span', {class: 'lens'});
function buildMinimap() {
  minimap.textContent = '';
  for (const z of ZONES) {
    minimap.append(h('button', {type: 'button', style: `--w:${z.x1 - z.x0};--c:${z.color}`, title: z.label,
      onclick: () => stage.scrollTo({left: px(z.go - X0) - stage.clientWidth / 2, behavior: 'smooth'})}, z.label));
  }
  minimap.append(lens);
}
function updateLens() {
  const total = stage.scrollWidth || 1;
  const w = minimap.clientWidth;
  lens.style.left = (stage.scrollLeft / total) * w + 'px';
  lens.style.width = Math.min(1, stage.clientWidth / total) * w + 'px';
  const mid = (stage.scrollLeft + stage.clientWidth / 2) / U + X0;
  [...minimap.querySelectorAll('button')].forEach((b, i) => b.classList.toggle('on', mid >= ZONES[i].x0 && mid < ZONES[i].x1));
}
stage.addEventListener('scroll', updateLens, {passive: true});

/* ---------- index list ---------- */
function buildIndex() {
  const list = $('#index-list');
  for (const n of [1, 2, 3]) {
    const u = UNITS[n];
    const codes = Object.keys(D.works).filter(c => +c[0] === n);
    list.append(h('div', {class: 'unit-block', style: unitColors(n)},
      h('div', {class: 'unit-card', style: `--c1:${u.hex};--c2:${n === 1 ? '#F2A541' : n === 2 ? '#7FCBB7' : '#E9A994'}`},
        h('p', {class: 'eyebrow'}, `單元${'一二三'[n - 1]}・${u.en}`),
        h('h3', {}, u.name),
        h('p', {}, u.paras[0]),
        h('button', {type: 'button', onclick: () => openUnit(n)}, '閱讀單元論述')),
      h('div', {class: 'work-cards'}, codes.map(c => {
        const w = D.works[c];
        return h('button', {class: 'work-card', type: 'button', style: `--c1:${u.hex}`, onclick: () => openWork(c, {unitAll: true})},
          h('span', {class: 'code'}, c),
          h('h4', {}, w.title),
          h('p', {}, (w.sections.find(s => s.h === '專案簡述' || s.h === '專案背景') || {p: ['']}).p[0]),
          h('div', {class: 'chips'}, w.media.map(m => h('span', {class: 'chip'}, m.label))));
      }))));
  }
}

/* ---------- about ---------- */
function buildAbout() {
  const st = $('#statement-text');
  st.append(h('p', {class: 'eyebrow'}, '策展論述'), h('h2', {}, D.statement.title), ...D.statement.paras.map(p => h('p', {}, p)));
  for (const n of [1, 2, 3]) {
    st.append(h('div', {class: 'unit-st'}, h('h3', {}, UNITS[n].heading), ...UNITS[n].paras.map(p => h('p', {}, p))));
  }
}

/* ---------- viewer ---------- */
const viewer = $('#viewer'), vBody = $('#viewer-body'), vTabs = $('#viewer-tabs'), vSwitch = $('#viewer-switch');
let lastFocus = null;
function showViewer() {
  if (viewer.hidden) lastFocus = document.activeElement;
  viewer.hidden = false;
  document.body.style.overflow = 'hidden';
  setTimeout(() => $('.viewer-close').focus(), 50);
}
function closeViewer() {
  viewer.hidden = true;
  vBody.textContent = ''; // stops videos and unloads iframes
  document.body.style.overflow = '';
  if (location.hash.length > 1 && !/^#(wall|index|about)$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  if (lastFocus) lastFocus.focus({preventScroll: true});
}
viewer.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeViewer(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !viewer.hidden) closeViewer(); });

function setHead({unitLine, title, color}) {
  viewer.style.cssText = `--c1:${color}`;
  $('#viewer-unit').textContent = unitLine;
  $('#viewer-title').textContent = title;
}
function setTabs(tabs, active) {
  vTabs.textContent = '';
  tabs.forEach((t, i) => {
    vTabs.append(h('button', {type: 'button', role: 'tab', class: i === active ? 'on' : null, 'aria-selected': i === active ? 'true' : 'false',
      onclick: () => setTabs(tabs, i)}, t.label));
  });
  vBody.textContent = '';
  vBody.scrollTop = 0;
  vBody.append(tabs[active].render());
}

function frame(src, open, label) {
  const wrap = h('div', {class: 'frame-wrap'});
  const absolute = new URL(src, location.href).href;
  const loading = h('div', {class: 'frame-loading'}, '載入中…');
  const ifr = h('iframe', {src, title: label, allow: 'fullscreen; autoplay; geolocation; clipboard-write; xr-spatial-tracking', allowfullscreen: true, loading: 'eager'});
  ifr.addEventListener('load', () => loading.remove());
  wrap.append(h('div', {class: 'frame-bar'}, h('span', {}, '在頁面內預覽中，可直接操作。'), h('a', {href: open || absolute, target: '_blank', rel: 'noopener'}, '另開新分頁 ↗')), ifr, loading);
  return wrap;
}
function video(m) {
  return h('div', {class: 'video-wrap'}, h('video', {src: m.src, poster: m.poster, controls: true, playsinline: true, preload: 'metadata'}));
}
function external(m) {
  return h('div', {class: 'external'}, h('h3', {}, m.label), h('p', {}, m.note || ''), h('a', {class: 'btn', href: m.open, target: '_blank', rel: 'noopener'}, '另開新分頁瀏覽 ↗'));
}
function mediaTab(m) {
  return {label: m.label, kind: m.type, render: () => m.type === 'video' ? video(m) : m.type === 'external' ? external(m) : frame(m.src, m.open, m.label)};
}
function infoTab(code) {
  const w = D.works[code];
  return {label: '作品介紹', kind: 'info', render: () => {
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
function imageTab(label, src, alt) {
  return {label, kind: 'image', render: () => h('div', {class: 'board-image'}, h('img', {src, alt}))};
}

function openWork(code, opts = {}) {
  const w = D.works[code];
  const n = w.unit, u = UNITS[n];
  const group = opts.group || Object.keys(D.works).filter(c => +c[0] === n);
  vSwitch.textContent = '';
  for (const c of group) {
    vSwitch.append(h('button', {type: 'button', class: c === code ? 'on' : null, onclick: () => openWork(c, {group})}, `${c} ${workTitleShort(c)}`));
  }
  setHead({unitLine: `單元${'一二三'[n - 1]}　${u.name} ${u.en}　・　${code}`, title: w.title, color: u.hex});
  const tabs = [...w.media.map(mediaTab), infoTab(code)];
  const board = BOARDS.find(b => b.img && b.works && b.works.includes(code));
  if (board) tabs.push(imageTab('展板', board.img, `${w.short} 展板`));
  let active = 0;
  if (opts.tab) { const i = tabs.findIndex(t => t.kind === opts.tab || (opts.tab === 'book' && /繪本/.test(t.label))); if (i >= 0) active = i; }
  setTabs(tabs, active);
  history.replaceState(null, '', '#w=' + code);
  showViewer();
}
function textTab(label, title, paras) {
  return {label, kind: 'info', render: () => h('div', {class: 'info'}, title ? h('h3', {}, title) : null, ...paras.map(p => h('p', {}, p)))};
}
function openUnit(n) {
  const u = UNITS[n];
  vSwitch.textContent = '';
  const codes = Object.keys(D.works).filter(c => +c[0] === n);
  for (const c of codes) vSwitch.append(h('button', {type: 'button', onclick: () => openWork(c)}, `${c} ${workTitleShort(c)}`));
  setHead({unitLine: `單元${'一二三'[n - 1]}・${u.en}`, title: u.heading, color: u.hex});
  const tabs = [textTab('子題論述', null, u.paras)];
  const b = BOARDS.find(b => b.unitText === n && b.img);
  if (b) tabs.push(imageTab('展板', b.img, `${u.name} 子題論述展板`));
  setTabs(tabs, 0);
  history.replaceState(null, '', '#u=' + n);
  showViewer();
}
function openStatement() {
  vSwitch.textContent = '';
  setHead({unitLine: '策展論述', title: D.statement.title, color: '#4F6388'});
  setTabs([textTab('論述全文', null, D.statement.paras), imageTab('展板', 'assets/img/statement-board.jpg', '策展論述展板')], 0);
  history.replaceState(null, '', '#statement');
  showViewer();
}
function openKV() {
  vSwitch.textContent = '';
  setHead({unitLine: '主視覺', title: 'RE-MIX：編織數位時代的創造與想像', color: '#5480E1'});
  setTabs([imageTab('主視覺', 'assets/img/key-visual.jpg', 'RE-MIX 展覽主視覺')], 0);
  history.replaceState(null, '', '#kv');
  showViewer();
}
function openWeave() {
  vSwitch.textContent = '';
  setHead({unitLine: '白牆互動區・RE-MIX 展場互動', title: '《編織我們的數位未來》', color: '#3A307C'});
  setTabs([{label: '一起來織', kind: 'weave', render: () => window.RemixWeave.game(() => buildScene())}], 0);
  history.replaceState(null, '', '#weave');
  showViewer();
}

function route() {
  const m = location.hash.match(/^#(w=(\d-\d)|u=(\d)|statement|kv|weave)$/);
  if (!m) return;
  if (m[2] && D.works[m[2]]) openWork(m[2]);
  else if (m[3]) openUnit(+m[3]);
  else if (m[1] === 'statement') openStatement();
  else if (m[1] === 'kv') openKV();
  else if (m[1] === 'weave') openWeave();
}

/* ---------- init ---------- */
buildMinimap();
buildIndex();
buildAbout();
resize();
stage.scrollLeft = stage.scrollWidth; // 從入口（最右邊）開始
updateLens();
let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
route();
})();
