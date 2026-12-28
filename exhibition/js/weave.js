/* 白牆互動區《編織我們的數位未來》網頁版
 * 孔位依交接說明：x 為離正面左緣（面寬 100 cm），h 為離地高度。
 * 觀眾的線只存在自己的瀏覽器（localStorage）。
 */
(() => {
'use strict';
const NS = 'http://www.w3.org/2000/svg';
const KEY = 'remix-weave-v1';
const W = 150, HT = 220; // 印刷面 150 × 220 cm，版面依「編織展牆 需求導覽」
const COLORS = [
  {name: '天藍', hex: '#6CB4E0'}, {name: '珊瑚', hex: '#E88470'}, {name: '芥黃', hex: '#E3B94A'},
  {name: '薄荷', hex: '#6CC49A'}, {name: '藕紫', hex: '#9B90CF'}, {name: '玫粉', hex: '#DF8BB0'}
];
const SX = [18, 34, 50, 66, 82];
const START = SX.map((x, i) => ({id: 'S' + (i + 1), x, h: 172, r: 1.5}));
const END = SX.map((x, i) => ({id: 'E' + (i + 1), x, h: 78, r: 1.5}));
const QH = [148, 122, 96];
const ANS = QH.map((hh, q) => ['A', 'B', 'C'].map((l, i) => ({id: l + (q + 1), x: [23, 50, 77][i], h: hh, r: 2})));
const QUESTIONS = [
  {n: '問題 01', unit: '創造與再造 Re-making', q: '如果 AI 能在幾秒內完成一幅作品，你認為創作中最重要的是什麼？', a: ['創作者的想法與意圖', '作品最終呈現的成果', '人與 AI 協作的過程']},
  {n: '問題 02', unit: '數據與再發現 Re-coding', q: '當數據分析的結果與你的生活經驗不同，你會怎麼做？', a: ['優先相信數據', '優先相信自身經驗', '重新檢視數據與經驗的差異']},
  {n: '問題 03', unit: '應用與再想像 Re-thinking', q: '當 AI 參與人類的判斷與決策，你認為最重要的是什麼？', a: ['提升決策的效率與準確性', '保留人類的自主判斷與決定權', '透過人機協作拓展思考的可能性']}
];
const y = hh => HT - hh;
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };

const load = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
const save = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-300))); } catch {} };

// yarn path through pegs: wraps once around every peg, gentle sag between pegs
function yarnPath(pegs, seed = 1) {
  let s = seed;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280 - .5;
  const pts = [];
  pegs.forEach((p, i) => {
    const cx = p.x, cy = y(p.h), r = (p.r || 1.5) + 1;
    if (i === 0) { pts.push([cx - r, cy]); pts.push([cx, cy - r]); pts.push([cx + r, cy]); pts.push([cx, cy + r * .9]); return; }
    const last = i === pegs.length - 1;
    pts.push([cx + (rnd() * 1.2) - r * .6, cy - r * .9]);
    pts.push([cx + r, cy]);
    if (last) { pts.push([cx, cy + r]); pts.push([cx - r, cy]); pts.push([cx, cy - r]); pts.push([cx + r * .8, cy + r * .4]); pts.push([cx - r * .3, cy + r]); }
    else pts.push([cx - r * .2, cy + r]);
  });
  // Catmull-Rom → cubic Bézier
  let d = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d;
}
const pegById = id => [...START, ...END, ...ANS.flat()].find(p => p.id === id);

function drawLine(g, line, opacity = 1, width = .9) {
  const pegs = line.pegs.map(pegById).filter(Boolean);
  if (pegs.length < 2) return;
  const d = yarnPath(pegs, line.seed || 7);
  return [
    el('path', {d, fill: 'none', stroke: 'rgba(0,0,0,.18)', 'stroke-width': width + .5, 'stroke-linecap': 'round', transform: 'translate(.35,.5)', opacity}, g),
    el('path', {d, fill: 'none', stroke: line.color, 'stroke-width': width, 'stroke-linecap': 'round', opacity}, g),
    el('path', {d, fill: 'none', stroke: 'rgba(255,255,255,.45)', 'stroke-width': width * .25, 'stroke-dasharray': '.6 .9', 'stroke-linecap': 'round', opacity}, g)
  ];
}

// 印刷面：依互動牆完稿版面重繪（標題、怎麼參與、起點／終點橫條、答案圓、問題卡、線材區頁尾）
const SERIF = 'Noto Serif TC, serif', SANS = 'Noto Sans TC, sans-serif';
const ANS_COL = ['#6F96BD', '#C99A5B', '#80AD85'];
function txt(parent, x, yy, str, size, {fill = '#2A2520', weight = 400, font = SANS, anchor = 'start'} = {}) {
  const t = el('text', {x, y: yy, 'font-size': size, fill, 'font-weight': weight, 'font-family': font, 'text-anchor': anchor}, parent);
  t.textContent = str; return t;
}
function baseSVG() {
  const svg = el('svg', {viewBox: `0 0 ${W} ${HT}`, role: 'img', 'aria-label': '《編織我們的數位未來》互動牆'});
  el('rect', {x: 0, y: 0, width: W, height: HT, fill: '#EFE6DC'}, svg);
  txt(svg, 11.7, y(207), 'RE-MIX ・ 展場互動', 1.4, {weight: 700});
  txt(svg, 10, y(196), '《編織我們的數位未來》', 6.2, {weight: 700, font: SERIF});
  txt(svg, 11.7, y(187), '每一條線，都是一位觀眾的選擇。', 2.1);
  txt(svg, 11.7, y(183), '獨立的選擇，慢慢交織成一張網。', 2.1);
  txt(svg, 94.5, y(192), '怎麼參與', 1.9, {weight: 700});
  ['① 在下方線材區，挑一種顏色的線', '② 把線頭繞在「起點」的木釘上', '③ 由上往下，三題各選一個答案', '④ 最後在「終點」繞兩圈打結']
    .forEach((s, i) => txt(svg, 94.5, y(188.5 - i * 2.6), s, 1.35));
  [[172, '起 點', '線頭繞這裡'], [78, '終 點', '繞兩圈打結']].forEach(([hh, t, sub]) => {
    el('rect', {x: 11.7, y: y(hh) - 2.5, width: 77.8, height: 5, rx: 2.5, fill: '#24201C'}, svg);
    SX.forEach(x => el('circle', {cx: x, cy: y(hh), r: 2, fill: 'none', stroke: '#EFE6DC', 'stroke-width': .25}, svg));
    txt(svg, 94.5, y(hh) + 1, t, 2.6, {weight: 700, font: SERIF});
    txt(svg, 104, y(hh) + .6, sub, 1.2, {fill: '#75695C'});
  });
  const LABELS = QUESTIONS.map(q => q.a);
  QH.forEach((hh, r) => {
    [23, 50, 77].forEach((x, c) => {
      el('circle', {cx: x, cy: y(hh), r: 5.5, fill: ANS_COL[c]}, svg);
      el('circle', {cx: x + 4, cy: y(hh + 5.5), r: 1.8, fill: '#24201C'}, svg);
      txt(svg, x + 4, y(hh + 5.5) + .8, 'ABC'[c], 2.2, {fill: '#fff', weight: 700, font: SERIF, anchor: 'middle'});
      const t = LABELS[r][c], lines = t.length > 9 ? [t.slice(0, Math.ceil(t.length / 2)), t.slice(Math.ceil(t.length / 2))] : [t];
      lines.forEach((l, i) => txt(svg, x, y(hh - 8) + i * 1.9, l, 1.35, {weight: 700, anchor: 'middle'}));
    });
    el('rect', {x: 94.5, y: y(hh + 10), width: 45.5, height: 20, rx: 1, fill: '#E4D9CB'}, svg);
    const q = QUESTIONS[r], parts = q.q.match(/[^，]+，?/g); // no lookbehind: a syntax error before Safari 16.4
    txt(svg, 96.5, y(hh + 5), `${q.n}｜${q.unit}`, 1.6, {font: SERIF});
    txt(svg, 96.5, y(hh + 1), parts[0], 1.6, {weight: 700});
    if (parts[1]) txt(svg, 96.5, y(hh - 2), parts.slice(1).join(''), 1.6, {weight: 700});
  });
  el('rect', {x: 0, y: y(70), width: W, height: 70, fill: '#24201C'}, svg);
  txt(svg, 11.7, y(62), '線材區 — 挑一種顏色', 1.5, {fill: '#EFE6DC', weight: 700});
  COLORS.forEach((c, i) => {
    el('circle', {cx: 14.5 + i * 9.4, cy: y(55), r: 3.2, fill: '#6D655D'}, svg);
    el('circle', {cx: 14.5 + i * 9.4, cy: y(55), r: 2.5, fill: c.hex}, svg);
    txt(svg, 14.5 + i * 9.4, y(49.5), c.name, 1.3, {fill: '#CFC6BA', anchor: 'middle'});
  });
  txt(svg, 94.5, y(62), '小提醒', 1.5, {fill: '#EFE6DC', weight: 700});
  txt(svg, 94.5, y(58.5), '每個木塊上的線請繞一圈再往下一題，', 1.3, {fill: '#EFE6DC'});
  txt(svg, 94.5, y(56.3), '線才不會滑落。', 1.3, {fill: '#EFE6DC'});
  txt(svg, 140, y(32), 'RE-MIX', 5, {fill: '#EFE6DC', weight: 700, font: SERIF, anchor: 'end'});
  txt(svg, 140, y(27.5), '編織數位時代的創造與想像', 1.4, {fill: '#AAA6BC', anchor: 'end'});
  el('rect', {x: 0, y: y(15), width: W, height: 15, fill: '#1B1815'}, svg);
  return svg;
}
function drawPegs(svg, onPeg) {
  const g = el('g', {}, svg);
  const all = [...START.map(p => ({...p, kind: 'S'})), ...END.map(p => ({...p, kind: 'E'})), ...ANS.flat().map(p => ({...p, kind: 'A'}))];
  for (const p of all) {
    const grp = el('g', {class: 'peg', 'data-id': p.id, style: onPeg ? 'cursor:pointer' : ''}, g);
    el('circle', {cx: p.x + .4, cy: y(p.h) + .6, r: p.r + .3, fill: 'rgba(0,0,0,.2)'}, grp);
    el('circle', {cx: p.x, cy: y(p.h), r: p.r, fill: '#C79A62', stroke: '#8A6232', 'stroke-width': .35}, grp);
    el('circle', {cx: p.x - p.r * .3, cy: y(p.h) - p.r * .3, r: p.r * .35, fill: 'rgba(255,255,255,.35)'}, grp);
    if (onPeg) { el('circle', {cx: p.x, cy: y(p.h), r: p.r + 2.5, fill: 'transparent'}, grp); grp.addEventListener('click', () => onPeg(p)); }
  }
  return g;
}

/* small preview on the wall (shows lines woven on this device) */
function thumb() {
  const svg = baseSVG();
  svg.setAttribute('style', 'position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;pointer-events:none');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  const lines = el('g', {}, svg);
  load().slice(-40).forEach(l => drawLine(lines, l, .85, .8));
  drawPegs(svg);
  return svg;
}

/* full game in the viewer */
function game(onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'weave';
  const board = document.createElement('div'); board.className = 'weave-board';
  const side = document.createElement('div'); side.className = 'weave-side';
  wrap.append(board, side);

  let state;
  const reset = () => { state = {color: null, pegs: [], step: 0, drawn: 0, seed: Math.floor(Math.random() * 99999)}; render(); };
  // step 0 = choose color, 1 = start peg, 2..4 = Q1..Q3, 5 = end peg, 6 = done

  function onPeg(p) {
    if (state.step === 1 && p.id[0] === 'S') { state.pegs = [p.id]; state.step = 2; }
    else if (state.step >= 2 && state.step <= 4 && ANS[state.step - 2].some(a => a.id === p.id)) { state.pegs.push(p.id); state.step++; }
    else if (state.step === 5 && p.id[0] === 'E') { state.pegs.push(p.id); finish(); return; }
    render();
  }
  function pickAnswer(q, i) { if (state.step === q + 2) onPeg(ANS[q][i]); }
  function finish() {
    const all = load();
    all.push({color: state.color.hex, name: state.color.name, pegs: state.pegs, seed: state.seed, t: Date.now()});
    save(all);
    state.step = 6;
    render();
    if (onChange) onChange();
  }

  function render() {
    board.textContent = '';
    const svg = baseSVG();
    const others = el('g', {}, svg);
    load().forEach(l => drawLine(others, l, state.step === 6 ? .55 : .7, .75));
    let curPaths = null;
    if (state.color && state.pegs.length) curPaths = drawLine(el('g', {}, svg), {color: state.color.hex, pegs: state.pegs, seed: state.seed}, 1, 1.15);
    drawPegs(svg, onPeg);
    if (state.step === 6) {
      const endPeg = pegById(state.pegs[state.pegs.length - 1]);
      el('circle', {class: 'knot', cx: endPeg.x, cy: y(endPeg.h), r: 2.6, fill: 'none', stroke: state.color.hex, 'stroke-width': 1.1}, svg);
    }
    // highlight current targets
    const targets = state.step === 1 ? START.map(p => p.id) : state.step >= 2 && state.step <= 4 ? ANS[state.step - 2].map(p => p.id) : state.step === 5 ? END.map(p => p.id) : [];
    svg.querySelectorAll('.peg').forEach(g => {
      if (targets.includes(g.dataset.id)) {
        const c = g.querySelectorAll('circle')[1];
        el('circle', {cx: c.getAttribute('cx'), cy: c.getAttribute('cy'), r: +c.getAttribute('r') + 1.4, fill: 'none', stroke: state.color ? state.color.hex : '#E8A738', 'stroke-width': .6, 'stroke-dasharray': '1 .8'}, g);
      }
    });
    board.append(svg);
    if (curPaths && curPaths[1].getTotalLength) {
      const L = curPaths[1].getTotalLength(), from = Math.min(state.drawn || 0, L);
      const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce && L - from > .5) {
        curPaths.slice(0, 2).forEach(p => { p.style.strokeDasharray = `${L} ${L}`; p.style.strokeDashoffset = L - from; });
        curPaths[2].style.opacity = 0;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          curPaths.slice(0, 2).forEach(p => { p.style.transition = 'stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)'; p.style.strokeDashoffset = 0; });
          setTimeout(() => { curPaths[2].style.transition = 'opacity .3s'; curPaths[2].style.opacity = 1; }, 600);
        }));
      }
      state.drawn = L;
    }

    side.textContent = '';
    const H3 = document.createElement('h3'); H3.textContent = '每一條線，都是一位觀眾的選擇';
    const lead = document.createElement('p'); lead.className = 'lead';
    lead.textContent = '挑一種顏色的線，把線頭繞在「起點」，三題各選一個答案，最後在「終點」打結。獨立的選擇，慢慢交織成一張網。';
    side.append(H3, lead);

    const colors = document.createElement('div'); colors.className = 'colors';
    COLORS.forEach(c => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = state.color === c ? 'on' : '';
      b.innerHTML = `<i style="--y:${c.hex}"></i>${c.name}`;
      b.disabled = state.step > 1 && state.step < 6;
      b.onclick = () => { if (state.step === 6) reset(); state.color = c; if (state.step === 0) state.step = 1; render(); };
      colors.append(b);
    });
    const step = (txt, active, done) => { const d = document.createElement('div'); d.className = 'q' + (active ? ' active' : '') + (done ? ' done' : ''); d.innerHTML = txt; return d; };
    side.append(step(`<span class="qn">❶ 線材區</span><p>挑一種顏色的線</p>`, state.step === 0, state.step > 0));
    side.lastChild.append(colors);
    side.append(step(`<span class="qn">❷ 起點</span><p>點左邊木板上方任一個「起點」木塊，把線頭繞上去。</p>`, state.step === 1, state.step > 1));
    QUESTIONS.forEach((q, qi) => {
      const box = step(`<span class="qn">${q.n}・${q.unit}</span><p>${q.q}</p>`, state.step === qi + 2, state.step > qi + 2);
      const opts = document.createElement('div'); opts.className = 'opts';
      q.a.forEach((a, i) => {
        const b = document.createElement('button'); b.type = 'button';
        b.textContent = `${'ABC'[i]}　${a}`;
        b.disabled = state.step !== qi + 2;
        if (state.pegs[qi + 1] === ANS[qi][i].id) b.className = 'pick';
        b.onclick = () => pickAnswer(qi, i);
        opts.append(b);
      });
      box.append(opts);
      side.append(box);
    });
    side.append(step(`<span class="qn">❹ 終點</span><p>點下方任一個「終點」木塊，繞兩圈打結。</p>`, state.step === 5, state.step > 5));

    if (state.step === 6) {
      const all = load();
      const mine = state.pegs;
      const same = all.slice(0, -1).filter(l => l.pegs[1] === mine[1] && l.pegs[2] === mine[2] && l.pegs[3] === mine[3]).length;
      const msg = document.createElement('div'); msg.className = 'weave-msg';
      msg.innerHTML = `你的${state.color.name}線織好了：${mine.slice(1, 4).map(id => id[0]).join(' → ')}。` +
        (all.length > 1 ? `這台裝置上已經有 <b>${all.length}</b> 條線，其中 ${same} 條和你走了完全相同的路。找找你的線和誰交會、又在哪裡分開。` : '這是這台裝置上的第一條線。');
      side.append(msg);
    }
    const act = document.createElement('div'); act.className = 'weave-actions';
    const again = document.createElement('button'); again.type = 'button'; again.textContent = state.step === 6 ? '再織一條' : '重新開始';
    again.onclick = reset;
    act.append(again);
    if (load().length) {
      const clr = document.createElement('button'); clr.type = 'button'; clr.className = 'ghost'; clr.textContent = '清除這台裝置的線';
      clr.onclick = () => { save([]); reset(); if (onChange) onChange(); };
      act.append(clr);
    }
    side.append(act);
    const note = document.createElement('p'); note.className = 'weave-note';
    note.textContent = '網頁上的線只存在你自己的瀏覽器裡，不會上傳。到展場白牆，用真的毛線再織一次吧。';
    side.append(note);
  }
  reset();
  return wrap;
}

window.RemixWeave = {thumb, game};
})();
