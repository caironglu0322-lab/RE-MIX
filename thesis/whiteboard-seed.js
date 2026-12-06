const BX={};const B='#1f4e9c',R='#c62828',G='#2e7d32',K='#1b2440',M='#a0337a';
const box=(id,x,y,w,h,text,c,fs=22,bg='transparent')=>(BX[id]={x,y,w,h},{type:'rectangle',id,x,y,width:w,height:h,strokeColor:c,backgroundColor:bg,fillStyle:'solid',roundness:{type:3},label:{text,strokeColor:c,fontSize:fs}});
const txt=(x,y,text,c,fs=18)=>({type:'text',x,y,text,strokeColor:c,fontSize:fs});

const arr=(a,b,c,label)=>{const A=BX[a],Bb=BX[b];const ca=[A.x+A.w/2,A.y+A.h/2],cb=[Bb.x+Bb.w/2,Bb.y+Bb.h/2];
 const clip=(o,t,R)=>{const dx=t[0]-o[0],dy=t[1]-o[1];const s=Math.min(Math.abs((R.w/2+10)/dx)||1e9,Math.abs((R.h/2+10)/dy)||1e9);return[o[0]+dx*s,o[1]+dy*s]};
 const p=clip(ca,cb,A),q=clip(cb,ca,Bb);
 return {type:'arrow',x:p[0],y:p[1],width:q[0]-p[0],height:q[1]-p[1],strokeColor:c,...(label?{label:{text:label,strokeColor:c,fontSize:16}}:{})}};
const S=[
 box('center',-150,-45,300,90,'中國 BL 劇的研究',K,28,'#eef1f8'),
 box('bg',-760,-330,320,70,'BL 文化傳播（Background）',B),
 txt(-760,-240,'90 年代日本文化 → 中港台的傳播\n　→ 盜版市場、字幕組\n中國 BL 結合：耽美／slash\n出口 → To Thai → WeTV → 古裝耽美劇',B),
 box('cen',440,-330,240,70,'審查制度',R),
 txt(440,-240,'中國政府打壓三階段\n收編 BL → 性別認同綁定／國族認同（國風）\n審查政治：\n　性別／性操演＋國家\n　文化＋國族\n　法律規範',R),
 box('com',440,260,240,70,'商業模式',G),
 txt(440,350,'古裝劇的興盛 → 進入億元時代\n基礎設施研究：橫店片廠\n古裝劇類型／網路播放平台',G),
 box('txt',-760,260,320,90,'作品文本\n酷兒敘事／俠客文化',B),
 txt(-760,370,'← BL 抵抗性\n→ 觀眾研究\n→ 打破性別／情慾的定義',B),
 arr('center','bg',B),arr('center','cen',R),arr('center','com',G),arr('center','txt',B,'BL 抵抗性'),
 {type:'arrow',x:470,y:-252,points:[[0,0],[-330,360],[-900,545]],roundness:{type:2},strokeColor:R,label:{text:'connect',strokeColor:R,fontSize:16}},arr('com','txt',R,'connect'),
 box('apex',-140,520,280,70,'性別操演（Method）',M),
 txt(-260,610,'金字塔：頂點＝性別操演\n底面＝國家審查／作品文本／商業類型\n① 審查＋文本 → 國家性別論述 × 俠文化的酷兒性（抵抗＋收編）\n② 審查＋商業 → 文人才子形象；鼓勵古裝、宣揚中華文化\n③ 文本＋商業 → 古裝＋兄弟情（偽）\n詳見「金字塔模型」分頁',M,16),
 arr('center','apex',M),
];
require('fs').writeFileSync('skeleton.json',JSON.stringify(S));
