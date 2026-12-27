// Electric Town. Compose the three LED films only when the district loads.
// Character stills are renders of the game's own rigs. If the image hasn't
// decoded in time, use the shop illustrators' drawings on the same layouts.
import {portraits} from './akiba_cast.js';
import {paintMoeGirl,moeAdIndex} from './moe_art.js';

let cast,loading;
export function warmMerch(){
 if(!loading&&typeof Image==='function'){
   loading=new Promise(resolve=>{
     const sheet=new Image();
     sheet.onload=()=>{cast=sheet;resolve()};
     sheet.onerror=()=>resolve();
     sheet.src=portraits;
     if(sheet.decode)sheet.decode().then(sheet.onload,()=>resolve());
   });
 }
 return loading;
}

const jp='"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic","Noto Sans CJK JP",sans-serif';
const classic='"Zen Antique","Hiragino Mincho ProN",serif';
const latin='"Chakra Petch",sans-serif', midnight='#0b0e28', paper='#fffcef';
const tau=Math.PI*2;
export function electricSpot(g,id,layer,W,H){
 const tall=id===4||id===7||id===11, w=tall?288:640,h=360;
 g.save();g.scale(W/w,H/h);g.beginPath();g.rect(0,0,w,h);g.clip();
 let seed=3125+17*id;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 function rect(x,y,width,height,c){g.fillStyle=c;g.fillRect(x,y,width,height)}
 function paint(c,line=0){
   if(line){g.lineWidth=line;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}
 }
 function oval(x,y,rx,ry,c,line=0,rot=0){
   g.beginPath();g.ellipse(x,y,rx,ry,rot,0,tau);paint(c,line)
 }
 function dot(x,y,r,c,line=0){oval(x,y,r,r,c,line)}
 function path(points,c,line=0){
   g.beginPath();g.moveTo(...points[0]);
   for(let i=1;i<points.length;i++){
     const pt=points[i];
     if(pt.length===6)g.bezierCurveTo(...pt);
     else if(pt.length===4)g.quadraticCurveTo(...pt);
     else g.lineTo(...pt)
   }
   if(!line)g.closePath();
   paint(c,line)
 }
 function star(x,y,r,c,tips=4,k=.21,tilt=0){
   const pts=[];
   for(let i=0;i<tips*2;i++){
     const l=i%2?r*k:r,a=i*Math.PI/tips+tilt;
     pts.push([x+l*Math.cos(a),y+l*Math.sin(a)])
   }
   path(pts,c)
 }
 function word(text,x,y,size,max,c,font=jp,align='left',stroke=0,edge=c){
   g.font=(font===classic?'400 ':'700 ')+size+'px '+font;
   g.textAlign=align;g.textBaseline='middle';g.lineJoin='round';
   if(stroke){g.strokeStyle=edge;g.lineWidth=stroke;g.strokeText(text,x,y,max)}
   g.fillStyle=c;g.fillText(text,x,y,max)
 }
 function stops(grad,cols){cols.forEach((c,i)=>grad.addColorStop(i/(cols.length-1),c));return grad}
 function grad(x1,y1,x2,y2,...cols){return stops(g.createLinearGradient(x1,y1,x2,y2),cols)}
 function glow(x,y,r,...cols){return stops(g.createRadialGradient(x,y,0,x,y,r),cols)}
 function place(x,y,r,draw){g.save();g.translate(x,y);g.rotate(r);draw();g.restore()}
 function sky(...cols){rect(0,0,w,h,grad(0,0,0,h,...cols))}
 function sparks(n,color,s=9){
   for(let i=0;i<n;i++){
     const x=rand()*w,y=rand()*h,size=rand()*s;
     if(i%3)dot(x,y,size*.19,color);else star(x,y,size,color)
   }
 }
 function portrait(i,x,y,size,mirror=false,art='idol'){
   g.save();g.translate(x,y);if(mirror)g.scale(-1,1);
   if(cast&&i>=0){
     g.drawImage(cast,i%4*384,Math.floor(i/4)*384,384,384,-size/2,0,size,size);
   }else if(typeof Path2D==='function'){
     const shift=art==='novel'?-.061:art==='game'?-.055:art==='tsubaki'?-.06:0;
     paintMoeGirl(g,0,(.335+shift)*size,size*.178,moeAdIndex(art),{t:.4});
   }else{
     // No Path2D in some embedded viewers. Keep a lit stage behind the type.
     for(let j=0;j<18;j++)star(size*(rand()-.5),rand()*size,2+rand()*13,paper);
   }
   g.restore()
 }
 if(id===0){
   // Lunar Tales. The horizon winds behind the heroine; gold leaf type
   // remains locked to the foreground while the camera pushes in.
   const gold=grad(0,80,0,225,'#fff7b2','#fffefa','#fbd083','#fff3d9');
   if(layer===0){
     sky('#121446','#3542b5','#7775ee','#ffbcbd','#9b91d6');
     rect(0,0,w,h,glow(489,230,335,'#ffffdc','#67f9ffbb','#156bfb00'));
     for(let j=0;j<14;j++){
       const x=rand()*w,y=130+rand()*183;
       oval(x,y,45+rand()*132,1+rand()*12,'#fff5d941',0,-.21)
     }
     for(let l=0;l<3;l++){
       for(let x=0;x<=w;x+=10+rand()*16){
         const y=290+25*l-rand()*51,hh=7+rand()*23;
         rect(x,y,hh,h-y,['#a499ce','#7270b5','#262363'][l]);
         rect(x+hh*.6,y-rand()*10,1,34,'#ffffff61');
         for(let j=0;j<3;j++)rect(x+rand()*(hh-3),y+rand()*31,2.5,1.8,'#ffe4ab')
       }
     }
     rect(0,0,w,h,grad(270,300,300,70,'#170d47ce','#170d4734','#170d4700'));
     for(const r of [163,171,207])oval(474,170,r*.65,r*1.42,'#fff2c7aa',r===171?4:1,-.49);
     for(let j=0;j<3;j++)path([[352+29*j,0],[2,224+j*20],[0,204+j*20]],'#a6eeff66');
     sparks(82,'#fffceb',12)
   }else if(layer===1){
     portrait(0,475,-6,558,false,'wanted');
     for(let j=0;j<13;j++)place(483+179*Math.cos(j*.54),164+128*Math.sin(j*1.62),.7*j,()=>{
       oval(0,0,9+j%5,3+j%4,'#fff3bcab')
     })
   }else{
     rect(31,69,265,1.6,'#f5ce89');
     word('L U N A R   T A L E S',164,47,22,235,paper,latin,'center');
     place(19,152,-.094,()=>{
       for(let j=0;j<3;j++){
         const x=109*j,y=j===1?14:0,size=j===1?111:125;
         word('月光譚'[j],x,y+6,size,119,'#572b88',classic,'left',8,'#211247');
         word('月光譚'[j],x,y,size,119,gold,classic,'left',1.5)
       }
       star(113,-46,19,paper);star(328,35,20,paper);
     });
     rect(52,236,249,1,'#ffe4a5');
     word('カ グ ヤ 編',172,261,30,225,'#fff6be',jp,'center',.7);
     word('本日配信',172,308,44,220,paper,jp,'center',2);
     for(const x of [56,287])star(x,309,11,'#fbc372')
   }
 }else if(id===1){
   // Crane prize: shiny claw, two-tone stitching and soft, shaded ears.
   const berry='#fa1467',ink='#421452';
   if(layer===0){
     sky('#ff7750','#ffb71c','#ffdd55');
     for(let j=0;j<11;j++)for(let i=0;i<19;i++)if((i+j)%2)rect(i*36,j*36,36,36,'#fffa9446');
     for(let j=0;j<12;j++)place(209,188,j*tau/12,()=>path([[24,0],[524,-38],[524,38]],'#fffeb454'));
     for(let j=0;j<34;j++)star(rand()*w,rand()*h,6+rand()*20,j%3?'#fff7db':'#f16286',5,.5,j*.35)
   }else if(layer===1){
     const silver=grad(83,3,315,10,'#4e8ba7','#e0ffff','#5385a8','#e7ffff','#7ea9c4','#374a8c');
     rect(178,-62,31,130,silver);
     for(const dir of [-1,1])place(194,55,0,()=>{
       g.scale(dir,1);
       path([[36,-11],[116,7],[145,75],[122,109],[125,79],[101,28],[36,16]],silver);
       dot(110,17,8,'#1c4278');dot(108,14,4,'#cff8ff')
     });
     oval(194,56,64,28,silver);oval(194,51,45,22,berry);oval(194,51,34,15,'#fffce6');
     place(181,208,-.19,()=>{
       const fabric=(x,y,r)=>glow(x-r*.13,y-r*.28,r*1.46,'#fffdf7','#fff6ee','#f2b5dc','#9149a0');
       oval(0,83,73,68,fabric(0,83,69));
       for(const d of [-1,1]){
         oval(56*d,99,45,32,fabric(56*d,99,42),0,-.22*d);
         oval(72*d,58,33,36,fabric(72*d,58,37));
         oval(56*d,-79,38,81,fabric(56*d,-79,54),0,.28*d);
         oval(56*d,-83,19,54,'#ff8da4',0,.28*d)
       }
       oval(0,0,112,83,fabric(0,0,94));
       oval(0,4,94,83,'#00c9e5',12);
       oval(0,4,93,76,fabric(0,0,99));
       for(const d of [-1,1]){
         oval(35*d,-3,9,14,ink);dot(35*d-3,-10,3,paper);
         oval(55*d,19,14,7,'#ff9ca9');
         oval(91*d,11,22,41,'#2e1d61');oval(98*d,8,18,33,'#29eaf4');
         oval(102*d,3,7,15,'#dbffff');path([[0,16],[5*d,25,13*d,17]],ink,4)
       }
       oval(0,10,8,5,ink);star(-60,-29,12,paper);
       path([[-33,69],[0,78],[33,69],[33,101],[0,90],[-33,101]],berry);dot(0,84,11,'#ffdc5e')
     })
   }else{
     place(340,78,-.09,()=>{
       word('クレーンゲーム',118,-16,28,240,ink,jp,'center',1.5);
       for(const [txt,x,y,sz,max] of [['もふ',84,50,92,202],['うさ',140,141,113,239]]){
         word(txt,x,y+8,sz,max,'#bd316c',jp,'center',20);
         word(txt,x,y,sz,max,berry,jp,'center',21,paper);
         word(txt,x,y,sz,max,berry,jp,'center',7)
       }
       star(214,44,29,'#fff',5,.58,-.28);star(214,44,21,'#00c8de',5,.58,-.28)
     });
     rect(333,279,284,52,berry);word('秋葉原限定カラー',474,303,30,255,paper,jp,'center',1)
   }
 }else if(id===2){
   const red='#fa4218',grey='#171830';
   if(layer===0){
     sky('#e2e2dd','#faefe4','#c9bcb7');
     for(let i=0;i<16;i++){rect(46*i,0,1,h,'#292a451c');rect(0,34*i,w,1,'#292a451c')}
     path([[381,0],[640,0],[640,360],[267,360]],grey);
     path([[566,0],[633,0],[519,360],[452,360]],red);
     for(let i=0;i<23;i++)rect(354+i*12,24,4,i%5===0?22:8,paper);
     word('01',321,129,213,287,'#ffffff33',latin)
   }else if(layer===1){
     if(cast)portrait(7,461,29,403);
     else{
       const sheen=grad(347,30,557,155,'#fcffff','#bbc1da','#acbddd','#fff');
       oval(462,309,139,108,sheen);rect(419,170,93,71,grey);oval(460,125,89,102,sheen);
       oval(440,141,74,82,midnight);oval(416,119,39,54,'#272842');path([[383,124],[451,135],[501,107]],red,5);
       for(const x of [341,566])oval(x,321,43,95,sheen)
     }
   }else{
     rect(31,29,59,25,red);word('1/6',60,40,18,41,paper,latin,'center');
     word('SCALE  MODEL',104,42,22,201,grey,latin);
     word('白面',20,136,136,285,grey,jp,'left',3.2);
     word('HAKUMEN',31,228,51,256,grey,latin,'left',2);
     word('完成品模型',30,289,36,229,grey);
     word('予約受付中',31,327,24,229,red);
     for(let j=0;j<28;j++)rect(563+j*1.9,303,1.3,28-(j%5)*3,paper)
   }
 }else if(id===3){
   const lime='#efff35',pink='#ff169c';
   if(layer===0){
     sky('#330062','#941afa','#232183');
     place(504,173,-.15,()=>{
       for(let j=0;j<14;j++)place(0,0,j*tau/14,()=>path([[15,0],[545,0],[545,70]],'#ed05ba'));
       for(let i=1;i<=9;i++)dot(0,0,i*22,'#5b023f9e',3);
       for(let i=0;i<31;i++)place(0,0,i*tau/31,()=>rect(156,0,4+19*rand(),10,i%3?'#37faff':lime))
     });
     for(let j=0;j<15;j++){
       const y=rand()*370;
       path([[0,y],[350,y-58],[259,y-37],[0,y+6]],j%2?'#ff3288':'#3e53ff')
     }
   }else if(layer===1)portrait(-1,475,-7,536,false,'arcade');
   else{
     place(28,76,-.149,()=>{
       g.transform(1,0,-.16,1,0,0);
       rect(38,-27,202,33,lime);word('MUSIC GAME',139,-9,25,177,midnight,latin,'center');
       for(const [txt,x,y,size,c] of [['BEAT',7,53,121,paper],['DRIVE',18,143,103,lime]]){
         word(txt,x-4,y+9,size,345,midnight,latin,'left',15,pink);
         word(txt,x,y,size,345,c,latin,'left',14,midnight);
         word(txt,x,y,size,345,c,latin,'left',4)
       }
       rect(80,196,201,43,pink);
       word('新曲追加',180,217,35,166,paper,jp,'center',1.5);
       for(let j=0;j<4;j++)rect(286+j*12,196,7,43,lime)
     })
   }
 }else if(id===4){
   if(layer===0){
     sky('#0d1d5b','#068de8','#3be9ed','#1154ab');
     for(let i=-3;i<6;i++)path([[83*i,0],[315-34*i,339],[125-19*i,360]],'#cffaff5e');
     oval(128,141,112,97,'#fffdf795');sparks(55,'#fff',13)
   }else if(layer===1){
     portrait(5,136,4,413,false,'game')
   }else{
     rect(0,165,w,195,grad(0,163,0,306,'#17246800','#12145be6'));
     rect(17,15,80,28,'#ef1948');dot(31,29,5,paper);word('LIVE',45,29,18,43,paper,latin);
     word('星詠み',140,237,78,255,paper,classic,'center',3,'#587cc5');
     word('A S T R A Y A',144,288,23,204,'#fce38a',latin,'center');
     word('今夜 21:00 生配信',144,327,25,242,'#fff',jp,'center');
     star(242,190,24,paper);star(44,198,13,'#ffd476')
   }
 }else if(id===5){
   const lime='#dbff4f';
   if(layer===0){
     sky('#0d354c','#01887b','#004353');
     for(let side=0;side<4;side++)place(460,180,side*tau/4,()=>{
       for(let j=0;j<20;j++){
         const x=j*11-108,s=j<10?-1:1,y=123+rand()*112;
         const ink=j%3?'#7ef9b88a':'#9ffffe99';
         path([[x,43],[x,y-92],[x+58*s,y-34],[x+58*s,y]],ink,2);
         dot(x+58*s,y,4,ink,2);
         rect(x,102,6,11,'#0a2636');rect(x,103,6,2,paper)
       }
     });
     rect(0,0,w,h,grad(0,0,401,0,'#051627','#08273ddd','#08273d00'))
   }else if(layer===1){
     place(455,177,-.31,()=>{
       for(let i=0;i<4;i++){
         g.rotate(tau/4);
         for(let j=0;j<15;j++){
           const x=-99+j*14;
           rect(x,97,7,39,'#341e10');rect(x,97,6,36,grad(0,100,0,136,'#fff2bc','#b68037','#fff3c1'))
         }
       }
       const metal=grad(-75,-65,96,84,'#e6fcff','#64727d','#102436','#526773','#9dbec7');
       for(const [r,c] of [[112,'#061729'],[103,metal],[96,'#102d3f'],[84,'#e9c581'],[81,'#162939']])rect(-r,-r,2*r,2*r,c);
       for(let j=0;j<4;j++)for(let k=0;k<4;k++)rect(-74+j*38,-74+k*38,34,34,grad(-6,-50,38,82,'#ac66ff','#08c6dc','#9490ff','#005193'));
       rect(-61,-40,122,80,'#001232e0');
       word('QX',0,-8,54,111,paper,latin,'center',1.5);word('1 2 8',0,23,23,90,lime,latin,'center');
       dot(-96,-96,5,paper)
     });
   }else{
     rect(27,31,17,26,lime);word('ELECTRO LAB',60,44,29,241,lime,latin);
     word('パーツ',21,113,91,285,paper,jp,'left',5);
     word('市',16,226,140,150,lime,jp,'left',5);
     word('電脳館',165,203,37,119,paper);word('3F',164,251,58,112,lime,latin);
     rect(30,306,255,2,lime);word('自作キット入荷',29,330,26,265,paper)
   }
 }else if(id===6){
   if(layer===0){
     sky('#ee123c','#930635');
     path([[419,0],[640,0],[640,360],[215,360]],grad(429,0,524,360,'#293eff','#06ebff'));
     for(let j=0;j<80;j++){
       const a=rand()*tau,r=124+rand()*154;
       place(320,177,a,()=>path([[r,-3],[550,-13],[390,0]],j%3?'#fff6':'#fff9'))
     }
   }else if(layer===1){
     portrait(1,131,-19,588,false,'tsubaki');
     portrait(2,513,-19,588,false,'game')
   }else{
     rect(0,137,w,223,grad(0,169,0,354,'#13123400','#150420f3'));
     path([[394,-5],[286,153],[343,142],[223,337],[372,109],[318,123]],'#ffffd3');
     place(316,148,-.26,()=>{
       g.transform(1,0,-.16,1,0,0);
       word('VS',0,7,112,151,'#ef2148',latin,'center',12,midnight);
       word('VS',0,0,112,151,'#ffeb4b',latin,'center',3)
     });
     word('双月 対戦会',320,268,64,401,paper,jp,'center',9,midnight);
     word('双月 対戦会',320,268,64,401,paper,jp,'center',3);
     word('毎週土曜   /   2F  ARCADE',320,327,24,397,'#ffdc57',jp,'center')
   }
 }else if(id===7){
   // Nagi's silhouette passes across the blood-red sky of a film poster.
   if(layer===0){
     sky('#431131','#ef263a','#ff5320','#ffdb7a','#100725');
     dot(101,111,84,'#ffd464');dot(101,111,91,'#ffb444',1);
     for(let i=0;i<16;i++){
       const y=rand()*270;
       path([[0,y],[rand()*214,y+7],[0,y+4]],'#ffd49c99')
     }
     sparks(48,'#fff7c0',8)
   }else if(layer===1){
     const ink='#130c25';
     // Arc the throat clear of Nagi's crown, then run a narrow warm rim
     // along the jaw. Read as two silhouettes, even on a distant screen.
     path([[251,324],[333,217,267,49,121,68],[111,91],[227,109,219,188,102,280]],ink);
     for(let j=0;j<7;j++){
       const a=-1.155+j*.213;
       place(110+154*Math.cos(a),197+133*Math.sin(a),a,()=>{
         path([[-13,-28],[9,-7,30,17,33,38],[3,9,-25,9,-43,3]],ink);
         path([[-4,-25],[12,-2,28,18,33,38],[9,15,-12,1,-25,-2]],'#322039')
       })
     }
     path([[47,97],[66,93,72,72,83,66],[105,49],[136,67],[178,91],[128,87],[87,122],[34,125],[21,110],[27,99]],ink);
     path([[72,85],[65,58,112,30,118,5],[125,29,102,52,111,65]],ink);
     path([[100,58],[142,47,180,51,219,14],[191,58,144,62,133,73]],ink);
     path([[96,55],[108,46,119,34,118,7],[125,29,103,53,111,65]],'#482344');
     path([[102,63],[144,51,181,54,219,14],[201,42,156,56,141,58]],'#502043');
     path([[125,73],[164,83],[145,72],[190,92],[149,89],[180,104],[127,86]],'#452039');
     path([[36,118],[80,113],[115,97],[72,126],[39,121]],'#ea3229');
     for(let i=0;i<8;i++){
       const x=34+i*8,y=118-Math.max(0,i-5)*4;
       path([[x,y-5],[x+6,y-5],[x+1,y+2+rand()*6]],i%4?ink:'#ffc664')
     }
     path([[34,124],[37,139],[44,132],[71,134],[97,116],[113,95],[72,124]],ink);
     path([[62,90],[76,79],[109,72],[83,88]],'#910f22');
     path([[68,88],[80,82],[98,80],[81,87]],'#ff501c');
     oval(78,85,4,2,'#fffa92');
     path([[73,83],[86,75],[113,70],[91,71]],'#5f324b');
     for(let j=0;j<7;j++)place(149+39*Math.sin(.45*j+.35),106+j*15,j*.27-.83,()=>{
       path([[0,0],[19,0,38,14,48,25],[20,14,-1,15,-3,24]],'#49243e');
       path([[0,0],[14,6,30,13,44,21],[15,9,-1,8,-3,17]],'#91303f')
     });
     portrait(3,78,141,245,true,'novel')
   }else{
     rect(0,153,w,207,grad(0,170,0,309,'#16051c00','#0b0511'));
     word('映 画',49,25,20,65,paper,jp,'center');
     word('黒龍',145,260,95,240,grad(0,201,0,301,'#fffbea','#fbce7b','#ff8147'),classic,'center',2);
     word('全 国 同 時 公 開',144,329,23,244,paper,jp,'center')
   }
 }else if(id===8){
   if(layer===0){
     sky('#06031b','#33047e','#db23dd');
     rect(0,0,w,h,glow(451,153,232,'#040421','#19103a','#ff97eb','#670de000'));
     dot(451,144,146,'#fff5c7',4);sparks(66,'#fffff9',9);
     for(let x=0;x<=w;x+=23){
       const y=224+rand()*77;
       rect(x,y,25,h-y,'#1d083a');
       for(let j=0;j<9;j++)rect(x+rand()*17,y+rand()*104,4,2,'#ff48ff')
     }
   }else if(layer===1)portrait(4,467,2,538,true,'edict');
   else{
     const accent='#e9fe55';
     word('ECLIPSE  TOKYO',31,37,26,269,accent,latin);
     if(typeof Path2D==='function'&&typeof document!=='undefined'&&document.querySelector?.('#g-spell')&&document.querySelector?.('#g-tokyo')){
       g.save();g.translate(26,50);g.transform(.591,-.032,-.04,.624,0,0);
       for(const label of ['g-spell','g-tokyo']){
         for(const node of document.querySelectorAll('#'+label+' path')){
           const outline=new Path2D(node.getAttribute('d'));g.save();g.translate(-2,8);
           g.strokeStyle='#140828';g.lineWidth=18;g.lineJoin='bevel';g.stroke(outline);
           g.fillStyle='#fa3a67';g.fill(outline,'evenodd');g.restore();
           g.fillStyle=label==='g-spell'?paper:accent;g.fill(outline,'evenodd')
         }
       }
       g.restore()
     }else place(32,145,-.085,()=>{
       word('月蝕',-5,0,134,287,paper,jp,'left',6);
       word('トーキョー',0,102,59,283,accent,jp,'left',3)
     });
     rect(28,285,259,50,accent);word('好評稼働中',156,309,35,211,'#1c0d2b',jp,'center',1)
   }
 }else if(id===9){
   // An eight-bit cat dives through the star field.
   const peach='#ff7869',cyan='#55ffdb';
   if(layer===0){
     sky('#101042','#2c0b59','#5034a5');
     for(let j=0;j<115;j++)rect(rand()*w,rand()*h,3+rand()*14,3,j%2?cyan:'#ffffdf');
     for(let j=0;j<20;j++)rect(j*32,313+rand()*38,28,h,'#1d1149')
   }else if(layer===1){
     const pixels=['  11       11 ',' 1211     1121','12221111111221','12233333333221','13333333333331','13311333311331','13311344311331','13335555553331',' 115555555511 ','  1111111111  '];
     const colors=[null,midnight,peach,'#fff9cb','#ff545d','#ffd663'];
     place(465,159,-.091,()=>{
       for(let i=0;i<3;i++)rect(-153,33+i*19,119,10,[peach,'#ffcb49',cyan][i]);
       pixels.forEach((line,j)=>[...line].forEach((p,i)=>{
         if(+p)rect((i-7)*18,(j-5)*18,18.4,18.4,colors[+p])
       }));
       rect(-143,68,280,34,'#160736');rect(-146,58,288,29,cyan);rect(-110,76,216,22,'#5d65ec');
       for(let j=-4;j<=4;j++)rect(j*24,81,11,11,'#fff8bc')
     })
   }else{
     word('1UP     029500',33,39,23,221,paper,latin);word('HI   999999',606,38,23,203,peach,latin,'right');
     word('ねこ',24,121,91,230,paper,jp,'left',5);
     word('パニック',22,213,68,249,'#ffde36',jp,'left',4);
     rect(30,284,248,45,peach);word('レトロゲーム',153,305,29,225,midnight,jp,'center',1);
     word('PUSH  START',469,305,30,208,cyan,latin,'center')
   }
 }else if(id===10){
   if(layer===0){
     sky('#221159','#4913a6','#ae42df');
     for(let i=0;i<11;i++)place(180,190,i*tau/11,()=>path([[0,0],[555,0],[555,61]],'#f4c4ff47'));
     sparks(57,'#fff9ad',14)
   }else if(layer===1){
     for(let i=0;i<2;i++)place(i?193:137,i?187:164,i?.129:-.275,()=>{
       const foil=grad(-63,-103,64,115,'#ffa550','#fff7bf','#e29732','#fff1a2','#cc5b49');
       rect(-103,-136,206,272,midnight);rect(-100,-133,200,266,foil);
       rect(-92,-125,184,250,i?'#5a8ae2':'#cb2d67');
       g.save();g.beginPath();g.rect(-88,-118,176,224);g.clip();
       portrait(-1,0,-116,357,false,i?'card':'anime');g.restore();
       rect(-91,73,182,48,foil);word('S S R',0,97,34,130,midnight,latin,'center');
       for(let k=0;k<5;k++)star(-71+k*20,-108,10,'#fffb61',5,.52)
     });
     star(264,114,25,paper);star(109,277,18,paper)
   }else{
     word('カードの',342,69,39,217,paper,jp,'left',1.5);
     word('星屑堂',332,152,95,280,'#ffe384',jp,'left',4);
     word('S T A R D U S T',345,228,23,249,paper,latin);
     rect(341,262,265,59,'#fde574');word('新弾入荷',474,290,42,233,midnight,jp,'center',2)
   }
 }else if(id===11){
   if(layer===0){
     sky('#f67fbb','#ffc2dc','#f06ca7');
     for(let i=0;i<8;i++)for(let j=0;j<9;j++)dot(i*42,j*42,7,'#fff0d999');
     dot(151,183,126,'#fff9e8')
   }else if(layer===1)portrait(-1,143,25,408,false,'maid');
   else{
     for(let i=0;i<11;i++)dot(i*28,0,20,paper);
     rect(0,259,w,101,paper);for(let i=0;i<11;i++)dot(i*28,259,19,paper);
     word('めいど喫茶',144,271,24,178,'#682044',jp,'center');
     word('つきうさぎ',144,314,47,254,'#e90b74',jp,'center',2)
   }
 }
 g.restore()
}
