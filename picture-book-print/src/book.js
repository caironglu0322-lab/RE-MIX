
/* ================= 印刷版：插圖輔助 ================= */
const MM=96/25.4;
const BW=154;                                   // 含出血頁寬 mm
const bubble=(text,stage,mood)=>`<div class="bubble"><svg viewBox="-30 -80 60 115" aria-hidden="true">${seed(0,0,1,stage,mood)}</svg><div class="say">${text}</div></div>`;
const wideBg=s=>s.replace(/<rect width="520" height="520"/g,'<rect x="-600" y="-500" width="1720" height="1500"');
// 依實際框的比例決定 viewBox：完整保留 0–520 的畫面，左右或上方往外延伸
const scene=(inner,opt={})=>`<svg class="scene" data-scene="1" data-anchor="${opt.anchor||'mid'}" viewBox="0 0 520 520" preserveAspectRatio="xMidYMid meet" role="img">${wideBg(inner)}</svg>`;
const ground=(y=400,col=C.soil2)=>`<path d="M-520 ${y} Q-390 ${y-14} -260 ${y} T0 ${y} T260 ${y} T520 ${y} T780 ${y} T1040 ${y} V1100 H-520Z" fill="${col}"/>`;
const hills=()=>`<path d="M-600 330 Q-420 290 -240 330 T0 340 Q90 270 190 320 T380 300 T520 310 Q640 280 760 315 T1120 310 V420 H-600Z" fill="${C.sage}" opacity=".75"/><path d="M-600 365 Q-330 330 -120 362 T0 370 Q140 320 280 360 T520 350 Q700 330 860 360 T1120 355 V430 H-600Z" fill="#A9B999" opacity=".7"/>`;
const sun=(x,y,r=46)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#EBD8B0"/><circle cx="${x}" cy="${y}" r="${r*.68}" fill="#E8CC96"/>`;
const cloud=(x,y,s=1,col='#fff')=>`<g transform="translate(${x} ${y}) scale(${s})" fill="${col}"><ellipse cx="0" cy="0" rx="34" ry="16"/><ellipse cx="-20" cy="4" rx="22" ry="12"/><ellipse cx="22" cy="5" rx="24" ry="12"/><ellipse cx="4" cy="-10" rx="20" ry="14"/></g>`;
const lbl=(x,y,t,size=15,col=C.ink,w=700,anchor='middle')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${col}" font-weight="${w}" text-anchor="${anchor}" font-family="Noto Sans TC, sans-serif">${t}</text>`;
const person=(x,y,col,ghost)=>ghost?`<g transform="translate(${x} ${y})" fill="none" stroke="${C.ink2}" stroke-width="1.5" stroke-dasharray="3 2" opacity=".55"><circle cx="0" cy="-9" r="5.5"/><path d="M-8 9 v-6 a8 8 0 0 1 16 0 v6z"/></g>`
  :`<g transform="translate(${x} ${y})" fill="${col}"><circle cx="0" cy="-9" r="5.5"/><path d="M-8 9 v-6 a8 8 0 0 1 16 0 v6z"/></g>`;

/* ================= 靜態折線圖（數值直接標在圖上） ================= */
function lchart(o){
  const W=520,H=o.h||250,m={l:42,r:o.r||70,t:20,b:24};
  const iw=W-m.l-m.r,ih=H-m.t-m.b;
  const xs=i=>m.l+iw*i/9, ys=v=>m.t+ih*(1-(v-o.min)/(o.max-o.min));
  let g='';
  for(let v=o.min;v<=o.max+1e-9;v+=o.step){
    g+=`<line x1="${m.l}" x2="${m.l+iw}" y1="${ys(v)}" y2="${ys(v)}" stroke="${v===o.base?'#CFC5B8':'#E6DED3'}" stroke-width="1"/>`;
    g+=lbl(m.l-7,ys(v)+4,nf(v),11,C.muted,400,'end');
  }
  Y.forEach((y,i)=>g+=lbl(xs(i),H-6,y,11,C.muted,400));
  o.series.forEach(s=>{
    g+=`<path d="${s.data.map((v,i)=>`${i?'L':'M'}${xs(i).toFixed(1)} ${ys(v).toFixed(1)}`).join('')}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" ${s.dash?`stroke-dasharray="${s.dash}"`:''}/>`;
    if(!s.dash) s.data.forEach((v,i)=>g+=`<circle cx="${xs(i)}" cy="${ys(v)}" r="3.6" fill="${s.color}" stroke="#F5F0E8" stroke-width="1.6"/>`);
  });
  if(o.pair){ // 兩條線：較高者標在上方，較低者標在下方
    Y.forEach((y,i)=>{const [a,b]=o.series.slice().sort((p,q)=>q.data[i]-p.data[i]);
      const close=ys(b.data[i])-ys(a.data[i])<34; // 兩點太近時，下方那條線的數字改標在下面
      g+=lbl(xs(i),ys(a.data[i])-9,o.vf(a.data[i]),10,a.color,700)+lbl(xs(i),close?ys(b.data[i])+17:ys(b.data[i])-9,o.vf(b.data[i]),10,b.color,700);});
  }
  const ends=o.series.map(s=>({y:ys(s.data[9]),t:s.end?s.end(s):s.short,c:s.color}));
  ends.sort((a,b)=>a.y-b.y);
  for(let k=1;k<ends.length;k++) if(ends[k].y-ends[k-1].y<15) ends[k].y=ends[k-1].y+15;
  ends.forEach(e=>g+=lbl(xs(9)+9,e.y+4,e.t,11,e.c,700,'start'));
  (o.notes||[]).forEach(n=>g+=n(xs,ys));
  return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.aria||''}">${g}</svg>`;
}

/* ================= 頁面 ================= */
// 每頁：{ch: 頁尾章名, art: 插圖 HTML, chart: 圖表頁, ah: 插圖高度 mm（含上方出血）, html: 文字}
const P=[];
const CHN={0:'序章',1:'第一章　十年奮鬥',2:'第二章　轉型下的田地',3:'第三章　最後的農夫',4:'第四章　看天吃飯',5:'第五章　風暴與韌性',6:'終章',7:'十年大事年表',8:'書末附錄'};

// 1 封面
P.push({type:'cover',html:()=>`
  <div class="art" style="height:100%">${scene(`
    <rect width="520" height="520" fill="${C.sky}" opacity=".55"/>${sun(395,150,58)}${cloud(105,150,1.1)}${cloud(300,95,.7)}
    ${hills()}${ground(410)}
    ${[0,1,2,3,4].map(k=>`<path d="M${40+k*30} 540 Q${150+k*26} 450 ${260} 430" stroke="${C.soil}" stroke-width="2" fill="none" opacity=".35"/><path d="M${480-k*30} 540 Q${370-k*26} 450 260 430" stroke="${C.soil}" stroke-width="2" fill="none" opacity=".35"/>`).join('')}
    <ellipse cx="260" cy="452" rx="58" ry="10" fill="${C.soil}" opacity=".35"/>
    ${seed(260,410,1.6,1,'happy')}`,{anchor:'bottom'})}</div>
  <div class="cover-t">
    <div class="kicker" style="font-size:9pt">台灣農業 2015–2024</div>
    <h1 style="font-size:30pt;font-weight:900;letter-spacing:.04em;margin:0 0 2mm">一顆種子的十年</h1>
    <p>2015 年，一顆小種子被埋進台灣南部的田裡。</p>
  </div>`});

// 2 扉頁＋目錄
const TOC=[['序章','我是小籽',3],['第一章','十年奮鬥',4],['第二章','轉型下的田地',7],['第三章','最後的農夫',9],['第四章','看天吃飯',12],['第五章','風暴與韌性',14],['終章','下一個十年',16],['年表','十年大事年表',17],['附錄','資料說明',19]];
P.push({ch:0,type:'plain',html:()=>`<div class="full" style="display:flex;flex-direction:column">
  <svg viewBox="-30 -80 60 115" style="width:13mm;height:16mm;margin-bottom:2mm" aria-hidden="true">${seed(0,0,1,0,'happy')}</svg>
  <div class="kicker">台灣農業 2015–2024</div>
  <h2 style="font-size:19pt;font-weight:900">一顆種子的十年</h2>
  <p style="margin:0 0 2mm;color:var(--ink2)">接下來的十年，這顆小種子會一點一點長大。它會看見農產值在帳面上變多、田裡的人越來越少、市場價格像雲霄飛車，也會遇上一場又一場颱風和乾旱。</p>
  <p style="margin:0 0 6mm;color:var(--ink2)">這是它的故事，也是台灣農業這十年的故事。</p>
  <div class="kicker" style="color:var(--muted)">目錄</div>
  <ol class="toc">${TOC.map(t=>`<li><span class="c">${t[0]}</span><span class="t">${t[1]}</span><span class="p">${t[2]}</span></li>`).join('')}</ol>
  <p style="margin-top:auto;font-size:7pt;color:var(--muted);line-height:1.6">本書數字來自行政院主計總處與研究提供的資料，完整出處請見第 19 頁附錄。<br>小籽是虛構的角色，用來串起故事。</p></div>`});

// 3 序章
P.push({ch:0,ah:96,art:()=>scene(`
  <rect width="520" height="520" fill="${C.sky}" opacity=".4"/>${sun(90,100,40)}${cloud(380,110,.9)}
  ${hills()}
  <g transform="translate(330 250)"><rect x="0" y="40" width="110" height="80" fill="${C.cream}"/><path d="M-12 46 L55 -6 L122 46Z" fill="${C.terra}" opacity=".8"/><rect x="42" y="74" width="26" height="46" fill="${C.soil}"/><rect x="12" y="60" width="20" height="18" fill="${C.sky}"/><rect x="80" y="60" width="20" height="18" fill="${C.sky}"/></g>
  ${ground(400)}
  ${seed(170,420,1.5,0,'happy')}
  <g transform="translate(240 330)"><rect x="0" y="0" width="170" height="44" rx="14" fill="#fff"/><path d="M14 44 l-12 14 l26 -14z" fill="#fff"/>${lbl(85,28,'你好，我是小籽！',16,C.ink,500)}</g>`),
 html:()=>`<div class="kicker">序章</div><h2>我是小籽</h2>
  <p>我是一顆種子，名字叫<strong>小籽</strong>。我住的這塊田，屬於台灣的「第一級產業」，也就是農、林、漁、牧業。</p>
  <p>這本書記錄了我在田裡的十年。我會帶你看五件事：</p>
  <ol class="toc" style="margin:0 0 1.6mm">${[['一','錢：田裡賺的錢',4],['二','地位：農業在台灣經濟裡的位置',7],['三','人：誰在種田',9],['四','價格：市場的雲霄飛車',12],['五','天氣：颱風與乾旱',14]].map(c=>`<li style="padding:.45mm 0;font-size:8.6pt"><span class="c" style="flex-basis:5mm">${c[0]}</span><span class="t">${c[1]}</span><span class="p">${c[2]}</span></li>`).join('')}</ol>
  ${bubble('每一章我都會長大一點。看到最後，你就知道我長成什麼樣子了。',0,'happy')}`});

// 4 Ch1-1
P.push({ch:1,ah:100,art:()=>{
  const bag=(x,y,s,c,top,val)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-46 -40 Q-70 30 -40 52 H40 Q70 30 46 -40Z" fill="${c}"/><path d="M-30 -42 L-18 -62 H18 L30 -42Z" fill="${c}"/><rect x="-32" y="-48" width="64" height="9" rx="4" fill="${C.soil}"/>${lbl(0,20,'$',40,'#fff',700)}</g>${lbl(x,y+52*s+28,top,15,C.muted,500)}${lbl(x,y+52*s+54,val,22,C.ink,700)}`;
  return scene(`<rect width="520" height="520" fill="${C.cream}"/>${ground(440,C.sand)}
   ${bag(150,290,1.2,C.mustard,'2015 年','2,989 億元')}${bag(360,270,1.2*Math.sqrt(D.agNom[9]/D.agNom[0]),'#CFAF6E','2024 年','3,739 億元')}
   <path d="M228 190 Q255 160 282 190" stroke="${C.terra}" stroke-width="2.5" fill="none" marker-end="url(#ar)"/>
   <defs><marker id="ar" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="${C.terra}"/></marker></defs>
   ${lbl(255,150,'+25%',22,C.terra,700)}
   ${seed(80,120,1,1,'happy')}`);},
 html:()=>`<div class="kicker">第一章　十年奮鬥・1／3</div><h2>帳面上，我們賺得更多了</h2>
  <p>把台灣所有田裡、山上、海裡、牧場一年生產的東西，<strong>照當年的市場價格</strong>加起來，就是農業的<strong>名目 GDP</strong>。</p>
  <div class="stat"><div><div class="l">2015 年</div><div class="v">2,989 億</div></div><div><div class="l">2024 年</div><div class="v">3,739 億</div></div><div><div class="l">十年變化</div><div class="v" style="color:var(--terra)">+25%</div></div></div>
  <p>錢袋變大了四分之一。看起來，台灣農業這十年好像越做越好。</p>
  ${bubble('哇，我們的錢袋變大了！⋯⋯不過，袋子裡裝的真的是更多的菜和水果嗎？',1,'happy')}`});

// 5 Ch1-2
P.push({ch:1,ah:88,art:()=>{
  const basket=(x,y,n,label,val,tag)=>{
    let f='';const cols=[C.terra,C.mustard,C.sage2,C.pink,'#E0A47F'];
    for(let k=0;k<n;k++){const row=Math.floor(k/4),col=k%4;f+=`<circle cx="${x-42+col*28+(row%2)*12}" cy="${y-14-row*22}" r="14" fill="${cols[k%5]}"/>`;}
    return `${f}<path d="M${x-72} ${y-10} H${x+72} L${x+56} ${y+48} H${x-56}Z" fill="${C.soil}"/><path d="M${x-66} ${y+8} H${x+66} M${x-61} ${y+26} H${x+61}" stroke="#8E7359" stroke-width="2"/>
      ${lbl(x,y+84,label,15,C.muted,500)}${lbl(x,y+110,val,22,C.ink,700)}${tag||''}`;};
  return scene(`<rect width="520" height="520" fill="${C.cream}"/>${ground(440,C.sand)}
   ${basket(140,290,11,'2015 年','3,267 億元')}
   ${basket(380,290,10,'2024 年','2,968 億元',`<g transform="translate(440 160) rotate(12)"><rect x="-44" y="-20" width="88" height="40" rx="8" fill="#fff" stroke="${C.terra}" stroke-width="2"/>${lbl(0,7,'物價 +38%',15,C.terra,700)}</g>`)}
   ${lbl(260,140,'−9.2%',22,C.blue,700)}
   ${seed(260,230,1,1,'worried')}`);},
 html:()=>`<div class="kicker">第一章　十年奮鬥・2／3</div><h2>可是，籃子裡的東西其實變少了</h2>
  <p>如果把物價上漲的部分拿掉，一律用<strong>同一年的價格</strong>來算，得到的是<strong>實質 GDP</strong>，它反映的是真正生產了「多少東西」。</p>
  <div class="stat"><div><div class="l">實質 GDP 2015 → 2024</div><div class="v" style="color:var(--blue)">−9.2%</div></div><div><div class="l">農產物價（平減指數）</div><div class="v" style="color:var(--terra)">+38%</div></div></div>
  <div class="term"><b>小辭典</b>　名目 GDP ＝ 實質 GDP × 平減指數 ÷ 100<br>平減指數就是「物價有多貴」的尺。它漲了 38%，所以就算產量變少，帳面上的錢還是變多了。</div>
  <p>也就是說，這十年農業的「成長」幾乎全部來自<strong>價格上漲</strong>，而不是產量增加。</p>
  ${bubble('原來錢袋變大，是因為每一顆果子變貴了，籃子裡的果子其實變少了。',1,'worried')}`});

// 6 Ch1-3 chart
P.push({ch:1,chart:true,art:()=>`<div class="ctitle">農業產值：名目 vs 實質</div><div class="csub">億元・實質值以 2021 年價格計算</div>
  ${lchart({min:2800,max:3800,step:200,h:240,aria:'農業名目與實質產值折線圖',pair:true,vf:v=>nf(v),
   series:[{short:'名目',data:D.agNom.map(v=>v/100),color:C.terra},{short:'實質',data:D.agReal.map(v=>v/100),color:C.blue}]})}`,
 html:()=>`<div class="kicker">第一章　十年奮鬥・3／3</div><h2>兩條線，分道揚鑣</h2>
  <p>橘線是<span class="hl-t">名目產值</span>，藍線是<span class="hl-b">實質產值</span>。</p>
  <p>2018 年以後，藍線<strong>連續六年往下走</strong>，代表農業真正的產量一年比一年少；橘線卻在 2023、2024 年往上衝，因為農產品變貴了。兩條線中間的距離，就是「物價」。</p>
  ${bubble('第一章的結論：帳面上是成長，田裡其實是在變小。',1,'think')}
  <div class="note">兩條線在 2021 年交會，因為實質產值是用 2021 年的價格計算的。</div>`});

// 7 Ch2-1
P.push({ch:2,ah:96,art:()=>{
  const bar=(y,i,label)=>{
    const x0=40,w=440;let x=x0;const segs=[[D.shS[i],C.gray,'服務業'],[D.shI[i],'#DCD3C6','工業'],[D.shA[i],C.terra,'農業']];
    let s='';segs.forEach((g,k)=>{const sw=w*g[0]/100;s+=`<rect x="${x}" y="${y}" width="${Math.max(sw-(k<2?2:0),2)}" height="46" rx="${k===0?6:0}" fill="${g[1]}"/>`;if(sw>60)s+=lbl(x+sw/2,y+29,`${g[2]} ${nf(g[0],1)}%`,14,C.ink,500);x+=sw;});
    return lbl(x0,y-10,label,15,C.muted,500,'start')+s+`<line x1="${x0+w-w*D.shA[i]/100}" y1="${y+46}" x2="${x0+w-w*D.shA[i]/100}" y2="${y+62}" stroke="${C.terra}" stroke-width="1.5"/>`+lbl(x0+w,y+78,`農業 ${nf(D.shA[i],2)}%`,14,C.terra,700,'end');};
  return scene(`<rect width="520" height="520" fill="${C.cream}"/>
   ${lbl(260,60,'台灣一年生產的總價值（GDP）分給誰？',17,C.ink,700)}
   ${bar(120,0,'2015 年・全國 GDP 17.1 兆元')}${bar(250,9,'2024 年・全國 GDP 25.6 兆元')}
   <circle cx="420" cy="430" r="48" fill="#fff" stroke="${C.ink2}" stroke-width="3"/><line x1="454" y1="464" x2="486" y2="496" stroke="${C.ink2}" stroke-width="7" stroke-linecap="round"/>
   ${seed(420,440,.9,2,'worried')}
   ${lbl(40,420,'放大鏡下，',15,C.ink2,500,'start')}${lbl(40,446,'才找得到農業那一小條',15,C.ink2,500,'start')}`);},
 html:()=>`<div class="kicker">第二章　轉型下的田地・1／2</div><h2>大餅變大了，我這一塊卻變薄</h2>
  <p>這十年，台灣整體經濟這塊大餅從 17.1 兆元長到 25.6 兆元，<strong>變大了 50%</strong>。農業只長了 25%，跟不上。</p>
  <div class="stat"><div><div class="l">農業占全國 GDP</div><div class="v">1.75% → 1.46%</div></div><div><div class="l">工業占全國 GDP</div><div class="v">36.3% → 40.4%</div></div></div>
  <p>如果把台灣經濟想成一條 100 公尺的跑道，農業只占<strong>不到 1.5 公尺</strong>。變大的部分，大多被工業（尤其是半導體等製造業）拿走了。</p>
  ${bubble('我長高了一點，可是整個世界長得更快。',2,'worried')}
  <div class="note">占比為名目值。兩份資料來源的占比在部分年份差 0.01 個百分點，詳見附錄。</div>`});

// 8 Ch2-2 index chart
P.push({ch:2,chart:true,art:()=>{
  const S=[['全國 GDP',D.totalGDP,C.blue],['農業 GDP',D.agNom,C.terra],['全國就業',D.empAll,C.blue,'5 4'],['農業就業',D.empAg,C.terra,'5 4']];
  return `<div class="ctitle">經濟放大了，農業卻原地踏步</div><div class="csub">指數，2015 年 = 100・實線為產值，虛線為就業人數</div>
  ${lchart({min:80,max:160,step:20,base:100,h:240,r:104,aria:'全國與農業 GDP、就業人口指數',
   series:S.map(s=>({short:s[0],data:idx(s[1],0),color:s[2],dash:s[3],end:x=>`${s[0]} ${nf(x.data[9])}`})),
   notes:[(xs,ys)=>`<circle cx="${xs(0)}" cy="${ys(100)}" r="4" fill="${C.ink2}"/>`+lbl(xs(0)+4,ys(100)+20,'起跑線 100',10,C.ink2,500,'start')]})}`;},
 html:()=>`<div class="kicker">第二章　轉型下的田地・2／2</div><h2>別人跑得比我快</h2>
  <p>把 2015 年都當成起跑線 100，看看十年後誰跑得最遠：<span class="hl-b">全國 GDP</span> 跑到 150；<span class="hl-t">農業 GDP</span> 只到 125，而且大部分還是靠物價撐起來的。</p>
  <p>看虛線：全國的工作人數小幅增加，<span class="hl-t">農業就業人數</span>卻掉到 89，十年少了 11%。</p>
  ${bubble('田變得安靜了。下一章，我想知道那些照顧田的人去哪裡了。',2,'think')}`});

// 9 Ch3-1
P.push({ch:3,ah:104,art:()=>{
  let s='';
  for(let k=0;k<56;k++){const r=Math.floor(k/8),c=k%8;s+=person(106+c*44,150+r*42,C.blue,k>=49);}
  return scene(`<rect width="520" height="520" fill="${C.cream}"/>
   ${lbl(260,66,'每個小人 ≈ 1 萬位農業工作者',15,C.ink2,500)}
   ${lbl(260,96,'2015 年約 56 人 → 2024 年剩 49 人',18,C.ink,700)}
   ${s}${lbl(106+5*44,150+6*42+36,'虛線：十年間離開的人',14,C.muted,500)}
   ${seed(52,470,.9,3,'worried')}`);},
 html:()=>`<div class="kicker">第三章　最後的農夫・1／3</div><h2>照顧我的人越來越少</h2>
  <p>2015 年，台灣有 <span class="num">55.5 萬</span>人以農業為工作。到了 2024 年，只剩 <span class="num">49.4 萬</span>人，<strong>少了 6 萬多人</strong>，大約是一座小城鎮的人口。</p>
  <p>同一段時間，全國的工作人數其實還多了 4 萬人。人沒有消失，只是越來越少人選擇留在田裡。</p>
  ${bubble('以前每天都有人來看我，現在要等好久才有人經過。',3,'worried')}`});

// 10 Ch3-2 pyramid
function pyramid(){
  const W=520,H=196,mid=W/2,gap=58,max=200,bw=W/2-gap/2-34,ages=['65 歲以上','50–64 歲','40–49 歲','39 歲以下'],ord=[3,2,1,0],rh=(H-26)/4;
  let g=lbl(mid-gap/2-4,12,'男性',11,C.blue,700,'end')+lbl(mid+gap/2+4,12,'女性',11,C.terra,700,'start');
  ord.forEach((k,r)=>{const y=24+r*rh,h=rh*.6;
    const m24=D.m[9][k]/max*bw,m15=D.m[0][k]/max*bw,f24=D.f[9][k]/max*bw,f15=D.f[0][k]/max*bw;
    g+=`<rect x="${mid-gap/2-m24}" y="${y}" width="${m24}" height="${h}" rx="3" fill="${C.blue}"/><rect x="${mid+gap/2}" y="${y}" width="${f24}" height="${h}" rx="3" fill="${C.terra}"/>`;
    g+=`<rect x="${mid-gap/2-m15}" y="${y-3}" width="${m15}" height="${h+6}" rx="3" fill="none" stroke="${C.ink2}" stroke-width="1.1" stroke-dasharray="4 3"/><rect x="${mid+gap/2}" y="${y-3}" width="${f15}" height="${h+6}" rx="3" fill="none" stroke="${C.ink2}" stroke-width="1.1" stroke-dasharray="4 3"/>`;
    g+=lbl(mid,y+h/2+4,ages[r],10,C.ink2,500);
    g+=lbl(mid-gap/2-m24+5,y+h/2+4,D.m[9][k],10,'#fff',700,'start')+lbl(mid+gap/2+f24-5,y+h/2+4,D.f[9][k],10,'#fff',700,'end');
    g+=lbl(mid-gap/2-Math.max(m24,m15)-5,y+h/2+4,D.m[0][k],10,C.muted,400,'end')+lbl(mid+gap/2+Math.max(f24,f15)+5,y+h/2+4,D.f[0][k],10,C.muted,400,'start');
  });
  return `<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="農業就業人口金字塔">${g}</svg>`;
}
P.push({ch:3,chart:true,art:()=>`<div class="ctitle">農業就業人口金字塔</div><div class="csub">千人・實心長條與白字為 2024 年，虛線框與灰字為 2015 年</div>${pyramid()}`,
 html:()=>`<div class="kicker">第三章　最後的農夫・2／3</div><h2>田裡的白頭髮變多了</h2>
  <p>把農業工作者依年齡排成一座金字塔，最上面是長輩，最下面是年輕人。</p>
  <div class="stat"><div><div class="l">39 歲以下</div><div class="v" style="color:var(--blue)">${pct((agYoung[9]/agYoung[0]-1)*100)}</div></div><div><div class="l">65 歲以上占比</div><div class="v" style="color:var(--terra)">${nf(ag65[0]/agTot[0]*100)}% → ${nf(ag65[9]/agTot[9]*100)}%</div></div></div>
  <p>十年間，年輕農夫少了約五分之一；65 歲以上的人反而增加到 <span class="num">11 萬</span>人。現在每 <strong>5 位農業工作者，就有超過 1 位</strong>已經過了退休年齡。</p>
  ${bubble('照顧我的爺爺奶奶還在努力，可是接下來誰會來接手呢？',3,'worried')}`});

// 11 Ch3-3
P.push({ch:3,ah:84,art:()=>{
  const stack=(x,n,col,label,val)=>{let s='';for(let k=0;k<n;k++)s+=`<ellipse cx="${x}" cy="${400-k*11}" rx="44" ry="11" fill="${col}" stroke="${C.page}" stroke-width="2"/>`;
    return s+lbl(x,440,label,15,C.muted,500)+lbl(x,470,val,22,C.ink,700);};
  const nA=Math.round(pwAg[9]/10),nT=Math.round(pwAll[9]/10);
  return scene(`<rect width="520" height="520" fill="${C.cream}"/>${lbl(260,60,'2024 年，每位工作者一年創造的產值',16,C.ink2,500)}
   ${stack(150,nA,C.mustard,'農業工作者',nf(pwAg[9])+' 萬元')}${stack(360,nT,'#CFAF6E','全國平均',nf(pwAll[9])+' 萬元')}
   ${lbl(260,110,'大約只有三分之一',18,C.terra,700)}
   ${seed(150,400-nA*11-48,.9,3,'brave')}`);},
 html:()=>`<div class="kicker">第三章　最後的農夫・3／3</div><h2>我很努力，但⋯⋯</h2>
  <p>把產值平分給每一位工作者：2024 年，一位農業工作者一年創造約 <span class="num">${nf(pwAg[9])} 萬元</span>，全國平均卻是 <span class="num">${nf(pwAll[9])} 萬元</span>。</p>
  <p>這個「三分之一」的差距，十年來<strong>幾乎沒有改變</strong>。對年輕人來說，留在田裡並不是一個輕鬆的選擇。</p>
  <div class="term"><b>背景：整個台灣都在變老</b>　2018 年，65 歲以上人口超過 14%，台灣進入「高齡社會」。到了 2024 年已達 <b>${nf(D.r2[9],1)}%</b>，離「超高齡社會」（20%）只差一步。可以接班的人，只會越來越少。</div>
  ${bubble('就算這樣，我還是要好好長大！',3,'brave')}`});

// 12 Ch4-1 crops
P.push({ch:4,chart:true,art:()=>{let h='<div class="ctitle">14 種作物，2024 年比 2015 年貴了多少？</div><div class="csub">每公斤年平均批發價（元）・小折線是十年走勢・黃色標籤：2024 年創十年新高</div><div class="crops">';
  ['水果','蔬菜','雜糧'].forEach(c=>{h+=`<div class="grp">${c}</div>`;CROPS.filter(x=>x.c===c).forEach(x=>{
    const mn=Math.min(...x.v),mx=Math.max(...x.v),pts=x.v.map((v,i)=>`${(i/9*100).toFixed(1)},${(32-(v-mn)/(mx-mn)*28).toFixed(1)}`).join(' ');
    const col=x.chg>=0?C.terra:C.blue;
    h+=`<div class="crop">${x.high?'<span class="tag">新高</span>':''}<div class="n">${x.n.replace(/（.*）/,'')}</div><div class="c ${x.chg>=0?'up':'dn'}">${pct(x.chg)}</div>
      <svg viewBox="-3 0 106 36" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg><div class="p">${nf(x.v[0],1)} → ${nf(x.v[9],1)}</div></div>`;});});
  return h+'</div>';},
 html:()=>{const up=CROPS.filter(x=>x.chg>0).length,hi=CROPS.filter(x=>x.high).length;
  return `<div class="kicker">第四章　看天吃飯・1／2</div><h2>市場是一座雲霄飛車</h2>
  <p>我和我的鄰居長大以後，會被送到批發市場。在這 14 種作物裡，有 <span class="num">${up} 種</span>在 2024 年比 2015 年<strong>更貴</strong>，其中 <span class="num">${hi} 種</span>在 2024 年創下十年新高。唯一變便宜的是<span class="hl-b">洋蔥</span>，跌了 26%。</p>
  <p>但仔細看那些小折線：價格很少乖乖往上爬，大多是<strong>上上下下</strong>地走。</p>
  ${bubble('下一頁，我介紹兩位個性完全相反的鄰居給你認識。',4,'wow')}`;}});

// 13 Ch4-2
P.push({ch:4,chart:true,art:()=>`<div class="ctitle">荔枝 vs 鳳梨：十年價格走勢</div><div class="csub">元／公斤・年平均批發價</div>
  ${lchart({min:0,max:200,step:50,h:220,aria:'荔枝與鳳梨價格折線圖',pair:true,vf:v=>nf(v),
   series:[{short:'荔枝',data:CROPS[1].v,color:C.terra},{short:'鳳梨',data:CROPS[3].v,color:C.blue}]})}`,
 html:()=>`<div class="kicker">第四章　看天吃飯・2／2</div><h2>暴躁的荔枝，沉穩的鳳梨</h2>
  <p><span class="hl-t">玉荷包荔枝</span>是脾氣最大的一位：每公斤從 66 元跳到 195 元，又跌回 90 元，年年像在坐雲霄飛車。<span class="hl-b">17 號鳳梨</span>則非常沉穩，十年都在 20 到 26 元之間。</p>
  <div class="stat"><div><div class="l">荔枝的波動度</div><div class="v" style="color:var(--terra)">${nf(CROPS[1].cv)}%</div></div><div><div class="l">鳳梨的波動度</div><div class="v" style="color:var(--blue)">${nf(CROPS[3].cv)}%</div></div></div>
  <div class="term"><b>小辭典</b>　波動度（變異係數）＝ 價格的標準差 ÷ 平均價格。數字越大，價格越難預測。</div>
  <p>價格大起大落，農夫很難規劃。而讓價格暴衝的，常常是天氣。</p>`});

// 14 Ch5-1 timeline
const climIcon=t=>{const s=`stroke="${C.ink2}" stroke-width="1.8" fill="none" stroke-linecap="round"`;
  if(/颱風/.test(t))return `<svg viewBox="0 0 26 26"><path d="M13 13 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M13 4 a9 9 0 0 1 9 9 M13 22 a9 9 0 0 1 -9 -9" ${s}/></svg>`;
  if(/寒流/.test(t))return `<svg viewBox="0 0 26 26"><path d="M13 3v20M4 8l18 10M22 8L4 18" ${s}/></svg>`;
  if(/豪雨/.test(t))return `<svg viewBox="0 0 26 26"><path d="M7 4l-2 6M13 4l-2 6M19 4l-2 6M9 14l-2 6M15 14l-2 6M21 14l-2 6" ${s}/></svg>`;
  if(/乾旱/.test(t))return `<svg viewBox="0 0 26 26"><path d="M3 18h20M6 18l3 -3 2 3 3 -4 2 4 4 -3" ${s}/><circle cx="13" cy="8" r="3.5" ${s}/></svg>`;
  return `<svg viewBox="0 0 26 26"><path d="M13 4v12" ${s}/><circle cx="13" cy="19" r="3.5" ${s}/><path d="M17 7h3M17 11h3" ${s}/></svg>`;};
P.push({ch:5,chart:true,art:()=>{const cl=EV.filter(e=>e.c==='氣候');let h='<div class="ctitle">十年的氣候大事</div><div class="csub">資料中列出的氣候事件（年份已更正）</div><ul class="tl">';
  Y.forEach(y=>{const es=cl.filter(e=>e.y===y);if(!es.length)h+=`<li class="empty"><span class="ic"></span><span class="y">${y}</span><span class="t">資料中沒有列出氣候大事</span></li>`;
   es.forEach(e=>h+=`<li><span class="ic">${climIcon(e.t)}</span><span class="y">${y}</span><span class="t">${e.t}</span></li>`);});
  return h+'</ul>';},
 html:()=>`<div class="kicker">第五章　風暴與韌性・1／2</div><h2>每一年，天空都會出題</h2>
  <p>農夫常說，種田是「看天吃飯」。這十年裡，<strong>有九年</strong>都遇上了氣候大事：颱風、寒流、豪雨、乾旱和熱浪輪番而來。</p>
  <p>2020、2021 年連續大旱，嘉南平原停灌休耕；2024 年是全球有紀錄以來最熱的一年。台灣暖化的速度，大約是全球平均的兩倍。</p>
  ${bubble('我在田裡淋過暴雨，也渴過好幾個月。每一次，我都緊緊抓住土。',4,'brave')}`});

// 15 Ch5-2
P.push({ch:5,ah:92,art:()=>{
  const rain=Array.from({length:44},(_,k)=>`<line x1="${-170+k*19}" y1="${150+(k%4)*22}" x2="${-180+k*19}" y2="${178+(k%4)*22}" stroke="${C.blue}" stroke-width="2" opacity=".45" stroke-linecap="round"/>`).join('');
  const banana=`<g transform="translate(400 400) rotate(-16)"><rect x="-6" y="-150" width="12" height="150" rx="5" fill="#9DA77F"/>
    <path d="M0 -150 Q-70 -170 -110 -120 Q-60 -140 0 -140Z" fill="${C.sage2}"/><path d="M0 -150 Q60 -200 120 -150 Q60 -160 0 -140Z" fill="#A3B793"/><path d="M0 -148 Q-20 -210 -60 -230 Q-20 -180 0 -140Z" fill="${C.sage2}"/></g>`;
  return scene(`<rect width="520" height="520" fill="#DCE1E2"/>
   ${cloud(-60,100,1.5,'#B9C2C6')}${cloud(130,90,1.6,'#B9C2C6')}${cloud(330,70,1.9,'#AEB8BD')}${cloud(520,110,1.4,'#B9C2C6')}
   ${rain}<path d="M30 240 q40 -20 80 0 M60 270 q40 -20 80 0" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/>
   ${ground(410,C.soil2)}${banana}${seed(170,420,1.5,4,'wow')}`);},
 html:()=>{const b=deviation(CROPS[4],2016),l=deviation(CROPS[1],2016);
  return `<div class="kicker">第五章　風暴與韌性・2／2</div><h2>颱風來的那一年</h2>
  <p>2016 年 1 月，霸王級寒流凍傷了全台作物；9 月，梅姬颱風又重創南部果園。</p>
  <p>那一年，<span class="hl-t">香蕉</span>每公斤賣到 <span class="num">${nf(b.val,1)} 元</span>，比前後兩年的平均（${nf(b.avg,1)} 元）高了 <strong>${pct(b.dev)}</strong>；<span class="hl-t">荔枝</span>也高了 <strong>${pct(l.dev)}</strong>。</p>
  <p>東西變少，價格就上漲。但對被吹倒整片果園的農夫來說，漲價補不回失去的收成。</p>
  ${bubble('風雨過後，我還站著，而且開花了。',4,'wow')}
  <div class="note">要提醒：價格在同一年變動，不代表事件就是唯一原因。供需、進口和通路也都會影響價格。</div>`;}});

// 16 終章
P.push({ch:6,ah:90,art:()=>scene(`
  <rect width="520" height="520" fill="${C.sky}" opacity=".5"/>${sun(260,330,90)}${cloud(100,110,1)}${cloud(420,150,.8)}
  ${hills()}${ground(410)}
  ${[-40,90,140,380,430,560].map((x,k)=>seed(x,440,.55,k%2?1:2,'happy')).join('')}
  ${seed(260,420,1.7,4,'happy')}`),
 html:()=>`<div class="kicker">終章</div><h2>下一個十年</h2>
  <p>十年過去，小籽從一顆種子長成了一株開花的植物。回頭看，它學到了五件事：</p>
  <ul class="lessons"><li><i>錢</i><span>帳面上多賺了 <strong>25%</strong>，真正的產量卻少了 <strong>9%</strong>。</span></li>
  <li><i>地</i><span>台灣經濟大了一半，農業的份量只剩 <strong>1.46%</strong>。</span></li>
  <li><i>人</i><span>種田的人少了 <strong>11%</strong>，每 5 位就有 1 位超過 65 歲。</span></li>
  <li><i>價</i><span>14 種作物有 13 種變貴，價格卻上上下下難以預測。</span></li>
  <li><i>天</i><span>十年裡有九年遇上氣候大事。</span></li></ul>
  <p>這是一個關於變小、變老、變貴的故事，也是一個在風雨裡<strong>仍然站著</strong>的故事。</p>
  ${bubble('我身邊又冒出了新的小芽。下一個十年，會是誰來照顧我們呢？',4,'happy')}`});

// 17–18 十年大事年表
const yearBlock=y=>{
  const es=EV.filter(e=>e.y===y);
  const top=CROPS.map(c=>Object.assign({c},deviation(c,y))).sort((a,b)=>Math.abs(b.dev)-Math.abs(a.dev)).slice(0,3);
  return `<div class="yr"><div><div class="yy">${y}</div><div class="roc">民國 ${y-1911} 年</div>
    <div class="dv"><b>價格偏離前三名</b>${top.map(d=>`${d.c.n.replace(/（.*）/,'')} <span style="color:${d.dev>=0?C.terra:C.blue}">${pct(d.dev)}</span>`).join('<br>')}</div></div>
    <div>${es.map(e=>`<div class="ev"><span class="cat">${e.c}</span><span>${e.t}${e.orig?`<span class="fx">（原資料列為 ${e.orig} 年）</span>`:''}</span></div>`).join('')}</div></div>`;};
P.push({ch:7,type:'plain',html:()=>`<div class="full"><div class="kicker">十年大事年表・1／2</div><h2 style="margin-bottom:1mm">大事發生的那一年，價格怎麼了？</h2>
  <p style="margin:0 0 2mm;font-size:7.6pt;line-height:1.6;color:var(--ink2)">研究整理了 40 則農業大事。每一年左邊列出 14 種作物中，價格和「前後兩年平均」相比偏離最大的三種。偏離大，不代表事件就是原因。</p>
  ${[2015,2016,2017,2018,2019].map(yearBlock).join('')}</div>`});
P.push({ch:7,type:'plain',html:()=>`<div class="full"><div class="kicker">十年大事年表・2／2</div>
  ${[2020,2021,2022,2023,2024].map(yearBlock).join('')}
  <p style="margin:2mm 0 0;font-size:6.6pt;line-height:1.55;color:var(--muted)">偏離幅度 ＝（當年價格 − 前後兩年平均）÷ 前後兩年平均。2015、2024 年只有單側資料，以現有年份計算。標示「原資料列為」的事件，年份已依史實更正，說明見附錄。</p></div>`});

// 19 附錄
P.push({ch:8,type:'plain',html:()=>`<div class="full appx"><div class="kicker">書末附錄</div><h2 style="font-size:13pt;margin-bottom:1mm">給想知道更多的你：資料說明</h2>
  <h3>資料來源</h3>
  <ul><li>國內各業生產及平減指數（農林漁牧業名目 GDP、連鎖實質值、平減指數）：行政院主計總處。2023–2024 年為修正數；連鎖實質值不具可加性。</li>
  <li>農林漁牧業名目生產毛額及占全國 GDP 比重：行政院主計總處。</li>
  <li>三級產業 GDP 占比、農業就業人口（依性別與年齡）、全國人口年齡結構、水果／蔬菜／雜糧價格、農業重大事件：依研究提供之原始資料檔，原檔未標註來源。</li></ul>
  <h3>兩份占比資料的差異</h3>
  <p>「農業占全國 GDP 比重」1.75% → 1.46% 採用農林漁牧 GDP 檔的精確值；第 7 頁插圖的三級產業長條採用三級產業占比檔（四捨五入至小數兩位），兩者在部分年份相差 0.01 個百分點。</p>
  <h3>計算定義</h3>
  <ul><li><b>指數</b>：各年數值 ÷ 基期數值 × 100。</li>
  <li><b>價格波動度</b>：2015–2024 年價格的母體標準差 ÷ 平均值（變異係數）。</li>
  <li><b>每位就業者 GDP</b>：名目 GDP ÷ 就業人口（農業與全國分別計算）。</li>
  <li><b>事件前後兩年平均</b>：事件年份前兩年與後兩年（不含當年）價格的平均。</li>
  <li><b>偏離幅度</b>：（事件年價格 − 前後兩年平均）÷ 前後兩年平均。</li>
  <li><b>人數圖示</b>：第 9 頁每個小人約代表 1 萬人，數量四捨五入；第 11 頁錢幣堆每枚約 10 萬元。</li></ul>
  <h3>事件表更正</h3>
  <p>以下事件的年份與史實或本研究其他資料不符，全書一律採用更正後的年份：</p>
  <ul>${EV.filter(e=>e.orig).map(e=>`<li>${e.t}：<s>${e.orig}</s> → ${e.y}。${e.fix}</li>`).join('')}</ul>
  <h3>關於這本書</h3>
  <p>本書由原「台灣農業十年」研究網頁改寫成故事形式，所有數字與原頁面一致。小籽是虛構的角色，用來串起故事。</p></div>`});

// 20 封底
P.push({type:'back',html:()=>`
  <div class="art" style="height:118mm">${scene(`
   <rect width="520" height="520" fill="${C.sky}" opacity=".55"/>${cloud(90,120,1)}${cloud(440,90,.8)}
   ${hills()}${ground(400)}
   ${[-120,-20,60,130,390,460,540,640].map((x,k)=>seed(x,435+(k%2)*10,.5,1+(k%3),'happy')).join('')}
   ${seed(260,410,1.5,4,'happy')}`,{anchor:'bottom'})}</div>
  <div class="text" style="top:126mm;bottom:auto">
   <p style="font-family:var(--serif);font-size:12pt;color:var(--ink);line-height:1.6;margin-bottom:3mm">一顆名叫小籽的種子，<br>在台灣南部的田裡住了十年。</p>
   <p>它看見帳面上的錢變多、田裡的人變少、價格像雲霄飛車，也撐過一場又一場颱風和乾旱。這是一本用真實數字和插圖，說台灣農業 2015–2024 年故事的繪本。</p>
   <p style="margin-top:5mm;font-size:7pt;color:var(--muted)">資料來源：行政院主計總處與研究提供之資料</p>
  </div>`});

/* ================= 排版 ================= */
const book=document.getElementById('book');
book.innerHTML=P.map((p,i)=>{
  const n=i+1, side=n%2===0?'l':'r';
  let inner;
  if(p.type) inner=p.html();
  else inner=`<div class="art${p.chart?' chart':''}" ${p.ah?`style="height:${p.ah}mm"`:''}>${p.art()}</div><div class="text">${p.html()}</div>`;
  const fol=(n>1&&n<P.length)?`<div class="folio ${side}"><b>${n}</b><span>${CHN[p.ch]}</span></div>`:'';
  return `<div class="slot"><div class="pn">第 ${n} 頁${n===1?'・封面':n===P.length?'・封底':''}</div><section class="sheet ${p.type||''}" data-n="${n}">${inner}${fol}<div class="trim"></div></section></div>`;
}).join('');

// 封面標題位置
document.querySelectorAll('.cover-t').forEach(el=>Object.assign(el.style,{position:'absolute',left:'15mm',right:'15mm',top:'22mm'}));

function fitScenes(sheet){
  sheet.querySelectorAll('svg[data-scene]').forEach(svg=>{
    const r=svg.parentNode.getBoundingClientRect(), a=r.width/r.height;
    if(a>=1){const w=520*a;svg.setAttribute('viewBox',`${(260-w/2).toFixed(1)} 0 ${w.toFixed(1)} 520`);}
    else{const h=520/a;svg.setAttribute('viewBox',`0 ${(svg.dataset.anchor==='bottom'?520-h:260-h/2).toFixed(1)} 520 ${h.toFixed(1)}`);}
  });
}
// 文字太多時：先縮插圖（最小 72mm），再微縮字級（最小 8.6pt）
const report=[];
function layout(){document.querySelectorAll('.sheet').forEach(sheet=>{
  const art=sheet.querySelector(':scope > .art'), text=sheet.querySelector(':scope > .text');
  if(art&&text&&!sheet.classList.contains('back')){
    const gap=5*MM, fits=()=>text.offsetTop>=art.offsetTop+art.offsetHeight+gap;
    let fs=9.5;
    while(!fits()){
      const ah=art.offsetHeight/MM;
      if(!art.classList.contains('chart')&&ah>74){art.style.height=(ah-2)+'mm';continue;}
      if(fs<=8.6)break;
      fs=+(fs-.1).toFixed(2);sheet.style.fontSize=fs+'pt';
    }
    // 插圖或圖表往下延伸，填滿到文字上方 6mm
    art.style.height=((text.offsetTop-art.offsetTop)/MM-6)+'mm';
    report.push({n:sheet.dataset.n,art:+(art.offsetHeight/MM).toFixed(1),fs,ok:fits(),room:+((text.offsetTop-art.offsetTop-art.offsetHeight)/MM).toFixed(1)});
  }
  if(sheet.querySelector('.full')){const f=sheet.querySelector('.full');report.push({n:sheet.dataset.n,ok:f.scrollHeight<=f.clientHeight+1,over:+((f.scrollHeight-f.clientHeight)/MM).toFixed(1)});}
  fitScenes(sheet);
});
window.__fit=report;window.__done=true;}

// 螢幕預覽：依視窗寬度縮放整頁
function zoom(){const w=book.clientWidth||document.body.clientWidth, s=Math.min(1,w/(BW*MM));
  document.querySelectorAll('.sheet').forEach(el=>el.style.zoom=s);}
(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>{layout();if(!matchMedia('print').matches){zoom();addEventListener('resize',zoom);}});
