// 《編織我們的數位未來》互動展板｜施工圖共用尺寸（單位：cm，x 由正面左緣起算，h 由地面起算）
// 尺寸只改這裡，施工圖的圖面與表格會一起更新。
window.SPEC = {
  version: 'v6',
  date: '2026-11-30',
  project: '《編織我們的數位未來》互動展板',
  exhibition: 'RE-MIX 展覽',

  board: { w: 150, h: 220, ply: 1.8, bleed: 2 },
  sheetWidth: 122,          // 常見夾板寬
  seamX: 92.5,              // 拼縫位置（正面量）
  printRoll: 160,           // 建議卷材寬

  // 鑽孔
  answerX: [23, 50, 77],
  answerH: [148, 122, 96],
  answerD: 4.0,
  endX: [18, 34, 50, 66, 82],
  startH: 172,
  endH: 78,
  endD: 3.0,
  holeTol: 0.3,             // 位置誤差 ±3 mm
  clear: 5,                 // 孔中心周圍淨空半徑

  // 背框（角料 寬 6 貼板 × 深 4.5）
  lumber: { face: 6, depth: 4.5 },
  studX: [3, 92.5, 147],
  railH: [3, 40, 87, 109, 135, 160, 200, 217],

  // 外殼（v6）：靠牆擺放，兩側以側板擋起來，背面開放（靠牆）
  side: { t: 1.8, depth: 50 },        // 側板厚、整體深度（印刷面到牆面）
  base: { w: 4.5, h: 9 },             // 底框、後立柱、頂橫撐料斷面（4.5 × 9）
  braceTop: 150,                      // 中間斜撐上端離地
  counterweightTotal: 60,             // 配重合計 kg 以上（分 3 份）
  pullTest: { force: 150, h: 150 },   // N，離地 cm

  // 版面分區（示意用）
  zones: {
    footer: 70, kick: 15, titleFrom: 180,
    barX: [11.7, 89.5], barHt: 5,
    cardX: [94.5, 140], cardHt: 20,
    circleD: 11, markerD: 4,
  },
};

// 由 spec 推算的孔位清單
window.HOLES = (() => {
  const S = window.SPEC, out = [];
  S.endX.forEach((x, i) => out.push({ id: 'S' + (i + 1), use: '起點', x, h: S.startH, d: S.endD }));
  S.answerH.forEach((h, r) => S.answerX.forEach((x, c) =>
    out.push({ id: 'ABC'[c] + (r + 1), use: `問題 0${r + 1} 答案 ${'ABC'[c]}`, x, h, d: S.answerD })));
  S.endX.forEach((x, i) => out.push({ id: 'E' + (i + 1), use: '終點', x, h: S.endH, d: S.endD }));
  return out;
})();

// 結構零件（3D 圖與施工圖共用）。座標：x 由正面左緣，y 離地，d 由印刷面往牆的深度（cm）
window.PARTS = (() => {
  const S = window.SPEC, B = S.board, F = S.lumber.face, Dp = S.lumber.depth;
  const D = S.side.depth, t = S.side.t, bw = S.base.w, bh = S.base.h;
  const fr = B.ply + Dp, P = [];
  const box = (name, group, x0, x1, y0, y1, d0, d1) => P.push({ name, group, x0, x1, y0, y1, d0, d1 });
  box('面板', 'panel', 0, B.w, 0, B.h, 0, B.ply);
  S.studX.forEach((x, i) => box('直料' + (i + 1), 'frame', x - F / 2, x + F / 2, 0, B.h, B.ply, fr));
  S.railH.forEach(h => {
    for (let i = 0; i < 2; i++) box('橫料', 'frame', S.studX[i] + F / 2, S.studX[i + 1] - F / 2, h - F / 2, h + F / 2, B.ply, fr);
  });
  box('左側板', 'side', -t, 0, 0, B.h, 0, D);
  box('右側板', 'side', B.w, B.w + t, 0, B.h, 0, D);
  box('底框側料', 'base', 0, bw, 0, bh, fr, D);
  box('底框側料', 'base', B.w - bw, B.w, 0, bh, fr, D);
  const mx = S.studX[1];
  box('底框中料', 'base', mx - bw / 2, mx + bw / 2, 0, bh, fr, D - bw);
  box('底框後料', 'base', bw, B.w - bw, 0, bh, D - bw, D);
  box('後立柱', 'base', 0, bw, bh, B.h - bh, D - bh, D);
  box('後立柱', 'base', B.w - bw, B.w, bh, B.h - bh, D - bh, D);
  box('頂部後橫撐', 'base', 0, B.w, B.h - bh, B.h, D - bw, D);
  P.push({ name: '中間斜撐', group: 'brace', x0: mx - bw / 2, x1: mx + bw / 2, p1: [D - bw - 4, bh], p2: [fr, S.braceTop], th: bh });
  [[18, 44], [53, 82], [103, 132]].forEach(([a, b]) => box(`配重 ${S.counterweightTotal / 3} kg`, 'weight', a, b, 0, 10, D - bw - 18, D - bw - 2));
  return P;
})();
