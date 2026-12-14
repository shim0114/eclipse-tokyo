// Atlas lettering, set as ordinary type, including floor names on the mall directory.
const JP='"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic","Noto Sans JP","Noto Sans CJK JP",sans-serif';
const EN='Arial,"Helvetica Neue","Liberation Sans","DejaVu Sans",sans-serif';
const saffron='#ffdc19',red='#df0d19',navy='#064198',dark='#080f25',ice='#93fdff',paper='#fffdf9';
function label(g,text,x,y,w,h,ink,font=JP,bold=0){
 g.font='700 '+h+'px '+font;
 g.textAlign='center';g.textBaseline='middle';
 const d=g.measureText(text);
 g.save();g.translate(x,y);g.scale(Math.min(w/Math.max(1,d.width),1.35),1);
 const mid=(d.actualBoundingBoxAscent-d.actualBoundingBoxDescent)/2||0;
 if(bold){g.strokeStyle=ink;g.lineWidth=h*bold;g.lineJoin='round';g.strokeText(text,0,mid);}
 g.fillStyle=ink;g.fillText(text,0,mid);g.restore();
}
function strip(g,w,h,a,b){
 const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,a);grad.addColorStop(1,b);
 g.fillStyle=grad;g.fillRect(0,0,w,h);
}
export function paintMainSign(g,w,h){
 // Dark vertical returns and translucent gold fins, followed by the
 // shadow, enamel and warm bulb pattern of the raised lettering.
 strip(g,w,h,'#533a0a','#423111');
 const pitch=w/66;
 for(let i=0;i<66;i++){
   const x=i*pitch;
   g.fillStyle='#c58915';g.fillRect(x,0,pitch*.806,h);
   g.fillStyle='#ffe447';g.fillRect(x,0,pitch*.694,h);
   g.fillStyle='#fffba9';g.fillRect(x,0,pitch*.24,h);
 }
 const shade=g.createLinearGradient(0,0,0,h);
 shade.addColorStop(0,'#1c1105bb');shade.addColorStop(.32,'#372d0b04');
 shade.addColorStop(.83,'#3c150211');shade.addColorStop(1,'#190f0688');
 g.fillStyle=shade;g.fillRect(0,0,w,h);
 for(const [text,x,width,size,col] of [
   ['世界の',.119,.153,.342,'#063792'],['ラジオ会館',.461,.492,.554,'#eb2115'],['秋葉原',.83,.18,.374,'#083792']
 ]){
   label(g,text,x*w+.005*w,.548*h,width*w,size*h,'#1a0c07db',JP,.097);
   label(g,text,x*w,.503*h,width*w,size*h,'#342015',JP,.082);
   label(g,text,x*w,.488*h,width*w,size*h,col,JP,.043);
 }
 g.fillStyle='#3dd366';
 for(let i=0;i<3;i++){
   g.beginPath();g.arc(w*(.362+i*.018),h*(.192-.022*i),w*.01,0,Math.PI*2);g.fill();
 }
}
export function paintBand(g,w,h,items,fl){
 strip(g,w,h,'#0f1a36','#00051a');
 g.fillStyle=saffron;g.fillRect(h*.092,h*.092,h*1.22,h*.816);
 label(g,fl,h*.703,h*.495,h*.94,h*.623,dark,EN);
 const left=h*1.52,delta=(w-left-h*.128)/items.length;
 for(let j=0;j<items.length;j++){
   const x=left+j*delta;
   label(g,items[j],x+.5*delta,h*.47,.856*delta,h*.583,j===1?ice:paper);
   if(j){g.fillStyle='#2584aa';g.fillRect(x,h*.201,2,h*.598);}
 }
}
// Two narrow, internally illuminated banks flanking the recessed advertising screen.
export function paintDirectory(g,w,h){
 strip(g,w,h,'#18223a','#03061b');
 // Keep the dense tenant rhythm of an Akihabara floor guide without using
 // real shop wordmarks.  These names belong to the rebuilt 2076 district.
 const list=['月兎ホール','CARD ARC','FRAME LAB','AZURE-07','電脳工作室','星間書房','NEON TOYS','LUNA-BOOKS','HOBBY DECK','The AKiBA'];
 const colors=['#c1313d','#1d54b5','#244e92','#cc4366','#12455d','#a51619','#ff7208','#194491','#103484','#1558cb'];
 for(let i=0;i<10;i++){
   const y=i*h/10,H=h/10;
   g.fillStyle=i===4?saffron:paper;g.fillRect(.195*w,y+.065*H,.788*w,.87*H);
   label(g,(10-i)+'F',.094*w,y+.5*H,w*.168,H*.57,saffron,EN);
   label(g,list[i],.585*w,y+.5*H,w*.735,H*.62,colors[i]);
 }
}
export function paintFin(g,w,h){
 strip(g,w,h,'#fff15d',saffron);
 const text='ラジオ会館';
 for(let i=0;i<5;i++)label(g,text[i],w*.5,(.11+i*.155)*h,.91*w,.123*h,red,JP,.032);
 g.fillStyle=navy;g.fillRect(0,.81*h,w,.19*h);
 for(let i=0;i<3;i++)label(g,'秋葉原'[i],w*.5,(.845+i*.06)*h,.74*w,.055*h,paper);
}
export function paintArcade(g,w,h){
 strip(g,w,h,'#fffefc','#e8eef5');
 // Pearlescent light-box laminate: a few low-contrast seams keep the large
 // white face from reading as a flat unlit polygon at night.
 const sheen=g.createLinearGradient(0,0,w,0);
 sheen.addColorStop(0,'#8ddaff22');sheen.addColorStop(.38,'#ffffff00');sheen.addColorStop(.72,'#ff9ee022');sheen.addColorStop(1,'#ffffff55');
 g.fillStyle=sheen;g.fillRect(0,0,w,h);
 g.fillStyle='#60738b22';for(let y=h*.17;y<h;y+=h*.165)g.fillRect(0,y,w,1);
 // Line art on white enamel continues up the stair landing.
 for(let i=0;i<4;i++){
   const x=w*(.07+.088*i),y=h*(i%2?.402:.568);
   g.save();g.translate(x,y);g.rotate(-.38+i*.151);
   g.lineWidth=h*.064;g.strokeStyle=['#f52833','#ff9c00','#03a8d6','#ae2fb9'][i];
   g.beginPath();
   if(i===0)g.arc(0,0,.254*h,0,2*Math.PI);
   else if(i===1)g.rect(-.182*h,-.241*h,.364*h,.482*h);
   else if(i===2){g.moveTo(0,-.241*h);g.lineTo(.231*h,.202*h);g.lineTo(-.231*h,.202*h);g.closePath();}
   else{for(let j=0;j<6;j++){g.lineTo(.221*h*Math.sin(j*1.25664),-.244*h*Math.cos(j*1.25664));}}
   g.stroke();g.restore();
 }
 label(g,'MIRAI',w*.766,h*.49,w*.411,h*.651,red,EN,.034);
}
export function paintArcadeFin(g,w,h){
 strip(g,w,h,'#ff3856','#8b0824');
 const glow=g.createLinearGradient(0,0,w,0);glow.addColorStop(0,'#1d001099');glow.addColorStop(.38,'#ffffff22');glow.addColorStop(.72,'#ffffff00');glow.addColorStop(1,'#1d0010aa');
 g.fillStyle=glow;g.fillRect(0,0,w,h);
 for(let j=0;j<5;j++)label(g,'MIRAI'[j],w*.5,h*(.115+j*.16),.854*w,.114*h,paper,EN,.04);
 g.fillStyle=paper;g.fillRect(.074*w,.842*h,.852*w,.004*h);
 for(let j=0;j<3;j++)label(g,'秋葉原'[j],w*.5,h*(.878+j*.046),.65*w,.04*h,paper);
}
export function paintExit(g,w,h){
 strip(g,w,h,'#ffffff','#e9f1f2');
 g.fillStyle='#209938';g.fillRect(0,h*.92,w,h*.08);
 label(g,'JT',w*.095,h*.46,w*.141,h*.584,'#0c983a',EN,.022);
 label(g,'秋葉原駅',w*.356,h*.358,w*.352,h*.557,dark);
 label(g,'Akihabara Station',w*.356,h*.763,w*.323,h*.208,dark,EN);
 g.fillStyle='#343840';g.fillRect(w*.568,h*.119,w*.003,h*.687);
 label(g,'電気街南口',w*.78,h*.35,w*.366,h*.482,dark);
 label(g,'Electric Town South Exit',w*.779,h*.763,w*.36,h*.21,dark,EN);
}
export function paintEntrance(g,w,h,hall){
 strip(g,w,h,hall?'#171f39':'#fb2541',hall?'#040312':'#b0081d');
 if(hall){
   label(g,'GIFT SHOP',w*.161,h*.247,w*.211,h*.258,paper,EN);
   label(g,'The AKiBA',w*.161,h*.68,w*.25,h*.548,'#7ee7ff',EN,.021);
   g.fillStyle='#d6d7cd';g.fillRect(w*.35,0,w*.65,h);
   label(g,'AKIHABARA',w*.574,h*.264,w*.294,h*.371,dark,EN);
   label(g,'RADIOKAIKAN',w*.574,h*.696,w*.312,h*.371,dark,EN);
 }else{
   label(g,'GAME CENTER',w*.252,h*.5,w*.333,h*.496,paper,EN);
   label(g,'秋葉原店',w*.773,h*.51,w*.227,h*.542,paper);
 }
}
