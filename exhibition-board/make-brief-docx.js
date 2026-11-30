// 產生可編輯的「製作需求與提案邀請」Word 檔。用法：node make-brief-docx.js <3D 圖 jpg 資料夾> <輸出 docx>
const fs = require('fs'), path = require('path');
const d = require('docx');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType, AlignmentType,
  ImageRun, PageBreak, Header, Footer, PageNumber, LevelFormat, HeadingLevel, TableLayoutType, VerticalAlign } = d;

global.window = {}; require('./spec.js');
const S = window.SPEC, H = window.HOLES, B = S.board;
const nA = H.filter(h => h.d === S.answerD).length, nE = H.length - nA;
const [imgDir, out] = process.argv.slice(2);

const FONT = { ascii: 'Arial', hAnsi: 'Arial', eastAsia: 'Microsoft JhengHei', cs: 'Arial' };
const CW = 9638; // A4 寬 11906 − 左右邊界各 1134
const C = { ink: '1E1E1E', muted: '75695C', blue: '3F6F9E', orange: 'B4591F', head: 'EEEAE4', soft: 'F7F4EF', line: '8A8A8A' };

const run = (text, o = {}) => new TextRun({ text, font: FONT, size: o.size || 21, bold: o.bold, color: o.color, italics: o.italics });
// 簡易行內標記：**粗體**
const runs = (s, o = {}) => s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(t => t.startsWith('**') ? run(t.slice(2, -2), { ...o, bold: true }) : run(t, o));
const P = (s, o = {}) => new Paragraph({ children: typeof s === 'string' ? runs(s, o) : s, spacing: { after: o.after ?? 100, line: o.line || 300 }, alignment: o.align, keepNext: o.keepNext });
const bullet = (s, o = {}) => new Paragraph({ children: runs(s, o), numbering: { reference: 'bullets', level: 0 }, spacing: { after: 50, line: 290 } });
const numbered = (s, ref) => new Paragraph({ children: runs(s), numbering: { reference: ref, level: 0 }, spacing: { after: 50, line: 290 } });
const check = s => new Paragraph({ children: [run('☐  '), ...runs(s)], spacing: { after: 70, line: 290 }, indent: { left: 360, hanging: 360 } });
const tag = (t, color) => run(`【${t}】`, { bold: true, color, size: 19 });
const H1 = (no, t, tg) => new Paragraph({ heading: HeadingLevel.HEADING_1, keepNext: true,
  children: [run(`${no}　`, { color: C.blue, size: 28, bold: true }), run(t, { size: 28, bold: true }), ...(tg ? [run('　'), tg] : [])],
  border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: C.ink, space: 2 } } });
const H2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, keepNext: true, children: [run(t, { size: 23, bold: true })] });
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });

const border = { style: BorderStyle.SINGLE, size: 4, color: C.line };
const borders = { top: border, bottom: border, left: border, right: border };
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const noBorders = { top: none, bottom: none, left: none, right: none };
function cell(content, w, o = {}) {
  const kids = (Array.isArray(content) ? content : [content]).map(c => typeof c === 'string'
    ? new Paragraph({ children: runs(c, { size: o.size || 19, bold: o.bold, color: o.color }), alignment: o.align, spacing: { after: 0, line: 270 } }) : c);
  return new TableCell({ children: kids, width: { size: w, type: WidthType.DXA }, borders: o.noBorder ? noBorders : borders,
    shading: o.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined,
    margins: { top: 70, bottom: 70, left: 110, right: 110 }, verticalAlign: o.v || VerticalAlign.TOP, columnSpan: o.span });
}
function table(widths, rows, o = {}) {
  return new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths, layout: TableLayoutType.FIXED,
    rows: rows.map((r, i) => new TableRow({ cantSplit: true, tableHeader: o.header && i === 0, height: o.minH ? { value: o.minH, rule: 'atLeast' } : undefined,
      children: r.map((c, j) => c instanceof TableCell ? c : cell(c, widths[j], { fill: (o.header && i === 0) || (o.firstCol && j === 0) ? C.head : undefined, bold: (o.header && i === 0) || (o.firstCol && j === 0), align: o.center && o.center.includes(j) ? AlignmentType.CENTER : undefined })) })) });
}
const gap = (n = 120) => new Paragraph({ children: [], spacing: { after: n } });
const img = (file, wCm, ratio, type = 'jpg') => new ImageRun({ type, data: fs.readFileSync(file), transformation: { width: Math.round(wCm * 37.8), height: Math.round(wCm * 37.8 * ratio) } });
const note = (s) => table([CW], [[cell(s.map(x => new Paragraph({ children: runs(x, { size: 19 }), spacing: { after: 60, line: 280 } })), CW, { fill: C.soft })]]);
const caption = s => new Paragraph({ children: [run(s, { size: 17, color: C.muted })], spacing: { after: 120 } });

const TAG_FIX = () => tag('已確定', C.ink), TAG_PREF = () => tag('偏好', C.orange), TAG_OPEN = () => tag('請廠商提案', C.blue);

/* ---------------- 內容 ---------------- */
const body = [];
body.push(new Paragraph({ children: [run(`${S.exhibition}　展場互動裝置`, { size: 18, color: C.muted })], spacing: { after: 60 } }));
body.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [run('《編織我們的數位未來》', { size: 40, bold: true })], spacing: { after: 0 } }));
body.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [run('互動展牆　製作需求與提案邀請', { size: 40, bold: true })], spacing: { after: 200 } }));
body.push(P(`我們需要一面寬 ${B.w} cm、高 ${B.h} cm 的互動牆：表面是大圖印刷，上面打 ${H.length} 個孔讓我們插木棍，觀眾會用毛線在木棍之間繞線、拉扯。這份文件說明**我們要達成什麼**，材料、厚度與結構做法**想請廠商依現有材料與經驗提出建議**。文中的做法都是參考想法，不是指定規格。`, { size: 22, after: 200 }));

body.push(H1('一', '觀眾怎麼使用'));
body.push(numbered('挑一種顏色的毛線，把線頭繞在「起點」的木棍上。', 'use'));
body.push(numbered('由上往下回答三個問題，每題把線繞過自己選的答案木棍（A／B／C）。', 'use'));
body.push(numbered('最後在「終點」的木棍繞兩圈打結。', 'use'));
body.push(P('展期中線會越繞越多，木棍會一直被**往下、往旁邊、往前拉**；觀眾也可能倚靠、推、碰撞展牆，現場會有小孩。', { after: 120 }));
body.push(new Paragraph({ children: [img(path.join(imgDir, '3d-front.jpg'), 11, 1660 / 2968)], alignment: AlignmentType.CENTER, spacing: { after: 40 } }));
body.push(new Paragraph({ children: [run('外觀參考示意（側邊、支撐做法依廠商提案）', { size: 17, color: C.muted })], alignment: AlignmentType.CENTER, spacing: { after: 160 } }));

body.push(H1('二', '這份文件的三種標示'));
body.push(table([2000, CW - 2000], [
  [cell([new Paragraph({ children: [TAG_FIX()] })], 2000), '由印刷設計與互動方式決定，請照做。如有困難請提出討論。'],
  [cell([new Paragraph({ children: [TAG_PREF()] })], 2000), '我們目前的想法，可以依場地與成本討論調整。'],
  [cell([new Paragraph({ children: [TAG_OPEN()] })], 2000), '材料、厚度、結構與做法，請依您能提供的材料提出建議與理由。'],
]));

body.push(H1('三', '發包範圍'));
const half = CW / 2;
const listCell = (title, items, fill, extra) => cell([
  new Paragraph({ children: [run(title, { bold: true, size: 20 })], spacing: { after: 60 } }),
  ...items.map(t => new Paragraph({ children: runs(t, { size: 19 }), numbering: { reference: 'bullets', level: 0 }, spacing: { after: 30, line: 270 } })),
  ...(extra ? [new Paragraph({ children: runs(extra, { size: 17, color: C.muted }), spacing: { before: 60, after: 0, line: 260 } })] : []),
], half, { fill });
body.push(table([half, half], [[
  listCell('請廠商負責', ['展牆面板與背後結構', '大圖輸出與裱貼（含打樣）', '依孔位圖鑽孔', '支撐、防傾與固定方式', '側邊與外觀收邊', '運送、現場安裝；撤展可另列']),
  listCell('業主自理（不需報價）', [`木棍 ${H.length} 根：購買、裁切、安裝到孔裡`, '毛線等互動線材', '印刷完稿檔'], C.soft,
    '木棍由我們安裝，但它要靠展牆固定得住，所以**需要廠商建議孔的做法**（見第八節）。'),
]]));

body.push(H1('四', '場地與時程'));
body.push(table([2600, CW - 2600], [
  ['展場地址', ''], ['進場日期', ''], ['開展日期', ''], ['撤展日期', ''], ['展期天數', ''],
  ['已知條件', '天花板高約 300 cm；展牆可橫放搬運'],
  ['擺放位置有牆可靠嗎？', ''], ['可否固定在牆面或地面？', ''], ['希望收到提案日期', ''],
], { firstCol: true, minH: 420 }));

/* 五 已確定 */
body.push(H1('五', '已確定的條件', TAG_FIX()));
body.push(new Paragraph({ children: [img(path.join(imgDir, 'hole-map-white.png'), 10.8, 2067 / 1476, 'png')], alignment: AlignmentType.CENTER, spacing: { after: 40 }, keepNext: true }));
body.push(new Paragraph({ children: [run('正面孔位圖（由觀眾側看，單位 cm；藍字為孔中心離地高度）', { size: 17, color: C.muted })], alignment: AlignmentType.CENTER, spacing: { after: 160 } }));
body.push(table([2400, CW - 2400], [
  ['印刷面', `寬 ${B.w} × 高 ${B.h} cm，直式，**印刷做到地面**。業主提供 1:1 完稿 PDF（${B.w + B.bleed * 2} × ${B.h + B.bleed * 2} cm，含四邊各 ${B.bleed} cm 出血）。`],
  ['孔位', `${H.length} 孔，全部貫穿，位置見孔位圖與下表。以印刷上的圓心為準，誤差希望在 ±3 mm 內。`],
  ['孔徑', `目前預計答案木棍約 Ø${S.answerD * 10} mm（${nA} 根）、起終點約 Ø${S.endD * 10} mm（${nE} 根）。**最終以業主交付的樣品木棍實測為準**，目標是木棍可用手壓入、不晃動。`],
  ['木棍突出', '木棍露出板面約 4–10 cm（尚未定案），木棍總長會依廠商建議的固定深度調整。'],
  ['孔的背面', '業主需要從背面固定木棍（例如鎖螺絲加墊片），**孔的背面需保留操作空間**，請在提案中說明。'],
], { firstCol: true }));
body.push(gap(160));
body.push(H2('孔位座標表（x：離正面左緣；h：離地；單位 cm）'));
const hw = [1100, 3438, 1700, 1700, 1700];
body.push(table(hw, [['孔', '用途', 'x', 'h', '孔徑（mm）'], ...H.map(p => [p.id, p.use, String(p.x), String(p.h), `約 ${p.d * 10}`])], { header: true, center: [0, 2, 3, 4] }));

/* 六 七 */
body.push(pageBreak());
body.push(H1('六', '會發生的狀況與我們的要求', TAG_FIX()));
body.push(P('展牆會被觀眾持續拉扯。下表的數字是**我們的估計**，用來說明使用強度；如果廠商有更適合的標準或經驗值，歡迎提出。'));
body.push(table([2100, 3400, CW - 5500], [
  ['狀況', '我們的估計', '希望達到'],
  ['單一木棍被拉扯', '小孩用力扯、或很多條線同時拉，約 300 N（約 30 kgf），方向往下、往旁邊、往前', '木棍不鬆動、不拔出，孔不被壓大；展期內反覆受力後仍然牢固'],
  ['整面牆被往前拉', '離地約 150 cm 處，約 150 N（約 15 kgf）向前拉', '**不傾倒、不前後晃動**，底部不翹起；希望在交貨前實際測試'],
  ['倚靠、推、碰撞', '成人倚靠或手推板面、側面；推車或包包擦撞邊角', '板面不明顯凹陷或晃動；邊角不易破損'],
  ['小孩', '木棍高度約 78–172 cm，正好在小孩臉部高度', '沒有尖角、外露螺絲或毛邊；板邊倒圓或收邊'],
  ['表面摩擦', '毛線、手經常摩擦印刷面', '印刷面耐刮、不反光、不起泡；孔緣印刷不撕裂'],
  ['地面', '展場地面可能會拖地清潔', '不傷地面、不易滑動；底部不怕潮濕'],
  ['展期與運輸', '展期天數見第四節；需運送與現場組裝', '可分件運輸；現場組裝時間短'],
], { header: true }));
body.push(H1('七', '我們目前的偏好', TAG_PREF()));
['**靠牆擺放**（展場若有牆可靠）。背面不會被看到，可以不封板。', '**側面擋起來**，從側邊看不到背後的骨架；顏色可用深色，與印刷頁尾一致。',
 '希望不在展場牆面或地面打孔；如果展場允許固定，可以列為另一個方案比較。', '希望整體不要太厚、太重，方便搬運；但安全優先。'].forEach(t => body.push(bullet(t)));
body.push(gap(100));
body.push(note(['**為什麼特別在意「木棍的固定深度」**',
  '木棍被往下拉時，是靠孔的前後兩緣夾住它。夾住的深度越淺，孔邊受的壓力越大，而且會急遽增加。我們粗估：在 300 N 拉力、木棍露出 5 cm 時，若只靠約 10 mm 的板子夾住，孔邊壓力已接近一般密集板能承受的上限；若夾住深度約 20 mm 以上，壓力可降到四分之一以下。因此面板若想用較薄的板材，可能需要在孔的背面另外補強，**請廠商評估並建議**。']));

/* 八 */
body.push(pageBreak());
body.push(H1('八', '可以考慮的方向', TAG_OPEN()));
body.push(P('以下是我們整理的想法，提供討論起點。**不需要照做**，請依您能取得的材料，選擇或提出更好的做法，並說明理由。'));
const ow = [2000, 3800, CW - 5800];
body.push(H2('1. 面板與木棍的固定'));
body.push(table(ow, [['想法', '做法', '我們想到的優缺點'],
  ['甲　厚面板', '面板本身夠厚，直接夾住木棍', '做法單純；但較重、材料較貴'],
  ['乙　薄面板＋孔位補強', '面板較薄，在孔的背面加墊塊或橫料一起鑽穿，增加夾住深度', '較輕；多一道工，背面要留鎖木棍的空間'],
  ['丙　其他', '例如在孔內加套管、使用金屬件等', '請廠商建議']], { header: true, firstCol: true }));
body.push(P('材料可考慮合板、密集板等，請說明您建議的材料與厚度。密集板表面平滑、適合裱印刷，但較怕潮、孔邊較容易被壓壞，這部分想聽您的經驗。', { size: 19, color: C.muted }));
body.push(H2('2. 背後結構'));
body.push(P(`面板背後需要骨架讓板面平整、不晃。骨架位置請避開 ${H.length} 個孔（孔背面需要操作空間）。若面板需要拼接，接縫建議在正面 x ≈ ${S.seamX} cm 附近（此處沒有孔、問題卡與起終點橫條），並請說明如何避免接縫在印刷上露出痕跡。`));
body.push(H2('3. 支撐與防傾'));
body.push(table(ow, [['想法', '做法', '我們想到的優缺點'],
  ['甲　箱型靠牆', '兩側加側板，與底座、背後骨架組成箱體，底部放配重，靠牆擺放', '側面不露骨架、外觀乾淨；較佔深度（我們粗估約 40–60 cm），需配重'],
  ['乙　後方腳座', '背後加腳座與斜撐，腳座上放配重，可以不靠牆', '擺放位置彈性大；腳座在後方會露出'],
  ['丙　固定牆面', '上方以五金固定在展場牆面', '最省空間、配重最少；需要展場同意']], { header: true, firstCol: true }));
body.push(P('觀眾往前拉時，防傾主要靠配重或固定。中間位置（接縫附近）可能需要額外的支撐，避免面板中間被拉得往前凸。', { size: 19, color: C.muted }));
const iw = CW / 2;
const imgCell = (f, cap) => cell([new Paragraph({ children: [img(f, 8.2, 1660 / 2968)], spacing: { after: 40 } }), new Paragraph({ children: [run(cap, { size: 17, color: C.muted })], spacing: { after: 0 } })], iw, { noBorder: true });
body.push(table([iw, iw], [[imgCell(path.join(imgDir, '3d-back.jpg'), '參考示意：箱型靠牆的背面（甲案），實際結構依廠商提案。'), imgCell(path.join(imgDir, '3d-side.jpg'), '參考示意：側面擋起來的樣子。')]]));
body.push(H2('4. 印刷與鑽孔的順序'));
body.push(P('我們的想法是**先裱貼印刷、再從正面鑽孔**，以印刷圓心定位，比較不會偏；鑽孔時保護印刷面不撕裂。若您有更好的順序或做法，請說明。'));

/* 九 十 */
body.push(pageBreak());
body.push(H1('九', '提案時請回覆', TAG_OPEN()));
['**面板**：建議的材料、厚度與理由；是否需要拼接、接縫怎麼處理。',
 '**木棍固定**：如何讓每根木棍承受約 300 N 不鬆動；孔背面要不要補強；建議的木棍總長與露出長度。',
 '**背後結構**：骨架材料與排列；如何避開孔位並保留背面操作空間。',
 '**支撐與防傾**：建議的方式（可參考甲／乙／丙或其他）、需要的配重或固定方式、整體深度與重量。',
 '**穩定性測試**：交貨前能否做「離地約 150 cm、約 15 kgf 向前拉」的測試。',
 '**側邊與外觀**：側面如何擋起來、收邊與顏色、邊角安全處理。',
 '**印刷**：建議的輸出材料與護膜（耐刮、霧面）、能否一整張輸出、打樣方式。',
 '**鑽孔**：鑽孔方式、如何保護印刷、能否先用業主的樣品木棍試鑽。',
 '**運輸與安裝**：怎麼拆件、運送尺寸、現場需要多少人與時間；業主何時可以裝木棍。',
 '**需要業主提供或配合的事項**，以及您覺得我們沒想到的風險。'].forEach(t => body.push(check(t)));
body.push(H1('十', '報價方式'));
body.push(P('請依您的提案分項報價。若有多個方案（例如支撐方式甲／乙），請分別列出，方便比較。'));
const qw = [700, 2600, CW - 700 - 2600 - 1700, 1700];
body.push(table(qw, [['項', '分類', '內容（依提案填寫）', '金額'],
  ...['大圖輸出與裱貼', '面板（含拼接、表面處理）', '背後結構', '鑽孔（含孔位補強，如有）', '支撐、防傾、配重', '側邊與外觀收邊', '運送與現場安裝', '撤展拆除（選配）', '其他']
    .map((t, i) => [String(i + 1), t, '', '']),
  ['', '合計（請註明含稅與否）', '', '']], { header: true, center: [0], minH: 460 }));
body.push(gap(160));
body.push(table([2400, CW - 2400], [['工期', '自收到完稿檔起　　　個工作天'], ['報價有效期', ''], ['付款條件', ''], ['保固範圍', ''], ['廠商名稱', ''], ['聯絡人／電話', '']], { firstCol: true, minH: 420 }));
body.push(gap(120));
body.push(P('附件：互動牆 3D 參考示意網頁（可旋轉查看）。示意中的材料與結構僅供理解，不是指定做法。', { size: 18, color: C.muted }));

/* ---------------- 文件 ---------------- */
const doc = new Document({
  creator: 'RE-MIX', title: '互動展牆 製作需求與提案邀請',
  styles: {
    default: { document: { run: { font: FONT, size: 21 } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: FONT, size: 40, bold: true, color: C.ink }, paragraph: { spacing: { before: 0, after: 0 }, keepNext: true } },
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 28, bold: true, color: C.ink }, paragraph: { spacing: { before: 320, after: 140 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 23, bold: true, color: C.ink }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [
    { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] },
    { reference: 'use', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 300 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134, header: 600, footer: 600 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [run(`${S.project}｜製作需求與提案邀請`, { size: 16, color: C.muted })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
      new TextRun({ children: ['第 ', PageNumber.CURRENT, ' 頁，共 ', PageNumber.TOTAL_PAGES, ' 頁'], font: FONT, size: 16, color: C.muted })] })] }) },
    children: body,
  }],
});
Packer.toBuffer(doc).then(buf => { fs.writeFileSync(out, buf); console.log('saved', out); });
