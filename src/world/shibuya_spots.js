// Station-square programme. Every spot has a backdrop, a separate product
// pass and type held still against the moving reflections of the street.
const tau=2*Math.PI, white='#fffefa', black='#130e1a';
export function citySpot(g,id,layer,w,h){
 g.save();
 g.scale(w/640,h/360);
 g.beginPath();g.rect(0,0,640,360);g.clip();
 let seed=523443+id*17;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const stops=(grad,cols)=>{cols.forEach((c,i)=>grad.addColorStop(i/(cols.length-1),c));return grad};
 const grad=(x,y,x2,y2,...cols)=>stops(g.createLinearGradient(x,y,x2,y2),cols);
 const rad=(x,y,r,...cols)=>stops(g.createRadialGradient(x,y,0,x,y,r),cols);
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const box=(x,y,w,h,r,c)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();g.fillStyle=c;g.fill()};
 const fill=(c,l=0)=>{if(l){g.strokeStyle=c;g.lineWidth=l;g.stroke()}else{g.fillStyle=c;g.fill()}};
 const oval=(x,y,r,c,l=0,t=r,a=0,lo=0,hi=tau)=>{g.beginPath();g.ellipse(x,y,r,t,a,lo,hi);fill(c,l)};
 const poly=(arr,c,l=0)=>{g.beginPath();g.moveTo(...arr[0]);for(let i=1;i<arr.length;i++){
   const v=arr[i];if(v.length===6)g.bezierCurveTo(...v);else if(v.length===4)g.quadraticCurveTo(...v);else g.lineTo(...v);
 }if(!l)g.closePath();fill(c,l)};
 const txt=(s,x,y,size,max,c=white,align='left',style=0)=>{
  g.font='700 '+size+'px '+(style===1?'"Times New Roman","Zen Antique",serif':style===2?'"Zen Kaku Gothic New",sans-serif':'"Chakra Petch","Zen Kaku Gothic New",sans-serif');
  g.fillStyle=c;g.textAlign=align;g.textBaseline='alphabetic';g.fillText(s,x,y,max);
 };
 const silver=(x,y,x2,y2)=>grad(x,y,x2,y2,'#393545','#fff','#a3a3ac','#f7fbfa','#5f6276','#eceef0','#6b6e82');
 const dot=(x,y,r)=>{
    oval(x,y+r*.25,r,'#2a001948');
    oval(x,y,r,grad(x,y-r,x,y+r,'#ffffffad','#fff0','#0002','#ffe5d17d'));
    oval(x-r*.34,y-r*.46,r*.37,'#fff9f0c9',0,r*.2,-.64);
 };
 const sparkle=(x,y,r,c)=>poly([[x,y-r],[x+.1*r,y-r*.14],[x+.7*r,y],[x+.1*r,y+.1*r],[x,y+r],[x-.12*r,y+r*.11],[x-r*.7,y],[x-r*.11,y-.1*r]],c);
 const move=(x,y,a=0)=>{g.translate(x,y);g.rotate(a)};
 // Soft contact under the products. Keep this in the background plane:
 // the changing separation is part of the outdoor screen's depth cue.
 const contact=(x,y,rh,rv,c='#08072294')=>{
   g.save();move(x,y);g.scale(rh,rv);
   oval(0,0,1,rad(0,0,1,c,'#18072600'));g.restore()
 };
 const ice=(x,y,size,a)=>{
   g.save();move(x,y,a);g.scale(size,size);
   const body=[[-30,-20],[-19,-36],[22,-34],[35,-19],[28,20],[13,34],[-25,26],[-33,11]];
   poly(body,grad(-24,-38,25,25,'#fffdecda','#ffefec21','#b7112657','#fff4cbab'));
   poly([...body,body[0]],'#fff2d7ba',2.1);
   poly([[-30,-20],[-19,-36],[22,-34],[35,-19],[17,-12]],'#fff8cf6b');
   poly([[35,-19],[17,-12],[13,34],[28,20]],'#fffeec69');
   poly([[-25,-11],[-23,12],[-17,23],[-19,-10]],'#fff5d8bb');
   poly([[6,-33],[-20,-27],[-23,-20],[-16,-22]],'#fffffe');
   dot(5,14,5);dot(-6,-5,3);sparkle(26,-28,9,white);g.restore()
 };
 if(layer===0){
  const stops=[
   ['#ff5012','#ff872e','#ffd04d'],['#020918','#0b2143','#0bbdb2'],['#a30022','#f60024','#ff815c'],
   ['#fe6c12','#fc2657','#af0887'],['#201135','#440d5d','#e44270'],['#1b005b','#4511bb','#831bbd'],
   ['#e4ddd2','#f9f4e6','#fffdf3'],['#0d082a','#27155d','#4b57c3'],['#e9d5a9','#faf0d3','#ffa54b']
  ];
  rect(0,0,640,360,grad(3,15,646,302,...stops[id]));
  if(id===0){
   for(let i=0;i<51;i++){const x=Math.floor(random()*406+283),y=random()*460;
     poly([[x,y],[x+370,y-263],[x+375,y-261]],i%4?'#ffeed299':'#ff3516');}
   poly([[307,360],[621,-4],[653,-4],[653,87],[417,360]],'#ff3d0d');
   for(let i=0;i<22;i++)for(let j=0;j<5;j++)oval(304+i*14,6+10*j,2.1-.31*j,'#fff0da91');
   for(let j=0;j<3;j++)poly([[302,336+j*8],[515,193+j*8]],'#fff4a3ac',1.5);
   contact(467,318,168,18,'#7b2108a2');
  }else if(id===1||id===7){
   rect(0,0,640,360,rad(449,198,225,id===1?'#bcfffe':'#ffc9ff','#4415d100'));
   for(let i=0;i<80;i++)oval(random()*638,random()*359,random()*1.65,'#ffffff91');
   for(let i=0;i<7;i++)oval(449,173,180+11*i,'#defaff55',1,132+i*9,-.86);
   for(let i=0;i<8;i++)sparkle(random()*630,random()*350,3+9*random(),'#fffde9ab');
  }else if(id===2){
   oval(470,196,153,rad(505,177,200,'#ff8460','#ffb67b','#fffddc'));
   for(let i=0;i<4;i++)oval(470,196,159+i*9,'#ffd6b377',1.4);
   contact(461,329,134,18,'#4c0918b1');
   ice(566,219,.97,.68);ice(361,124,.83,-.32);ice(593,112,.47,-.44);
   for(let j=0;j<4;j++){
      const h=19*j;
      poly([[342,318-h],[395,350-h,501,347-h,601,246-h]],j===2?'#fff7eeb3':'#fff3c371',j+1.5)
   }
   for(let i=0;i<78;i++)dot(250+random()*390,random()*360,.8+random()**3*9);
  }else if(id===3){
   for(let i=0;i<11;i++)oval(510,384,270+9*i,'#ffdab14d',i*.53+1);
   oval(101,-149,267,'#ffc32544',68);
   contact(464,293,152,21);
   for(let i=0;i<8;i++)poly([[281,336-i*13],[448,292-i*14,628,172-i*14,666,4-i*14]],'#fff6bb53',1.5);
  }else if(id===4){
   for(const [x,y,r,c] of [[498,165,172,'#ffcd8285'],[228,51,81,'#ed92af8c']]){
     for(let i=0;i<31;i++){
       g.save();move(x,y,i*tau/31);
       const m=.59+.35*random();
       poly([[4,0],[-3,-r*.5],[3,-r*m]],c,1.3);oval(3,-r*m,2.3,c);g.restore()
     }
   }
   for(let i=0;i<65;i++){
     let x=random()*640,r=random()*42+28;
     box(x,385-r,15+random()*20,r,2,'#0e0527');
     for(let k=0;k<4;k++)rect(x+4,390-r+5*k,random()*11,1,'#ffa668');
   }
   for(let i=0;i<14;i++)sparkle(random()*635,random()*353,5+random()*15,i%2?'#ffcff0':'#ffca47');
  }else if(id===5){
   for(let i=0;i<28;i++)for(let j=0;j<28;j++){const d=Math.hypot(i-13,j-13);if(d<14)oval(275+i*14,-14+14*j,7.5-d*.38,j<13?'#ffb346':'#fe279d')}
  }else if(id===6){
   for(let j=0;j<5;j++)poly([[159*j,7],[245+116*j,0],[142+134*j,360],[-96+159*j,360]],'#ffffff4c');
   oval(459,170,150,grad(415,21,466,319,'#ff643b','#f73519','#9e1816'));oval(459,170,158,'#f73519',1.5);
   contact(460,318,159,19,'#56261ec9');
   rect(23,26,1.4,307,'#24211b');rect(616,26,1.4,307,'#24211b');
  }else{
   rect(306,27,309,307,'#fb5318');
   for(let j=0;j<14;j++){
     const y=26+j*22;
     poly([[305,y],[613,y+31],[613,y+43],[305,y+16]],j%2?'#ffe56c59':'#db301772')
   }
   oval(465,186,148,rad(472,183,148,'#1d112b9c','#42134361','#19072400'));
   for(let i=0;i<27;i++)rect(35+i*5.1,32,1.3+random()*3,21,black);
  }
 }else if(layer===2){
   if(id===2){
    txt('LUNA',31,124,123,268);
    txt('COLA',31,228,123,268);
    txt('夜ふかしの、あじ。',35,298,35,271);
    for(let j=0;j<9;j++)oval(47+j*29,327,j===4?4:2,'#ffe5c89c');
    rect(39,250,268,2,'#ffb5a4');
   }else if(id===1){
    txt('A U D I O      /      0 2',41,94,19,215,'#74ffe4');
    txt('ORBIT',31,205,110,259);
    txt('耳に、無重力。',39,262,36,242,'#bdfefa');
    for(let i=0;i<34;i++){
      const d=Math.abs(Math.cos(i*.7))*(3+11*Math.sin(i*.097));
      rect(40+i*6,297-d*.5,3,d,'#87fbf2ac')
    }
   }else if(id===6){
    txt('2199   AUTUMN   /   WINTER',49,69,21,241,black);
    txt('YOI',37,222,184,260,black,'left',1);
    txt('宵を、着る。',54,290,38,221,black,'left',1);
   }else if(id===3){
    for(const x of [50,72]){
      oval(x,61,16,white,6);
      poly([[x-4,54],[x+7,61],[x-4,68]],white)
    }
    txt('LOOP',30,192,126,267);
    txt('今夜21時、独占配信。',37,251,31,283);
    box(39,281,116,37,18,white);txt('30日間 無料',97,306,18,99,'#da115c','center');
   }else if(id===0){
    for(let i=0;i<3;i++){
      const x=37+24*i;
      poly([[x,38],[x+11,38],[x+26,52],[x+11,66],[x,66],[x+15,52]],black)
    }
    g.save();g.transform(1,0,-.185,1,25,0);txt('STRIDE',32,180,119,265,black);g.restore();
    txt('夜を、走れ。',30,248,55,243,black);
    txt('STRIDE  01      /      OUT  NOW',36,307,22,240,black);
   }else if(id===4){
    txt('S H I B U Y A',36,70,35,233,'#ffbd66');
    txt('NIGHT',28,160,99,269,white);txt('MARKET',31,250,99,272,'#ffdc57');
    txt('金曜夜市　18時開幕',36,303,32,269);
   }else if(id===5){
    box(37,31,100,29,14,'#fc338b');oval(57,45,5,'#eeff31');txt('LIVE',96,52,20,54,white,'center');
    txt('NIGHT',33,141,104,256,'#eeff31');txt('SIGNAL',33,231,104,256,'#eeff31');
    txt('11.24   LIVE AT SHIBUYA',38,292,29,273);
   }else if(id===7){
    txt('M I K A Z U K I',32,116,53,277);txt('AI',29,243,146,179,'#c3f1ff');
    txt('ひらめきを、3秒で。',36,303,29,275);
   }else{
    txt('NEON',28,154,117,252,black);
    txt('ARCHIVE',32,229,87,260,black);
    rect(33,245,248,4,black);txt('中古盤と新譜',34,295,35,250,black);
    for(let i=0;i<10;i++){rect(33+i*24,310,16,7,i%2?'#ff6d27':black)}
   }
 }else if(id===2){
   move(457,181,.226);
   const coat=grad(-78,0,78,0,'#530320','#a20011','#fa0421','#ff6449','#ff1f16','#ed0018','#d50c29','#88011a','#500222','#fe3035');
   oval(-2,138,66,silver(-64,0,62,1),0,14);
   poly([[-66,-139],[-65,-129],[-78,-122,-78,-109],[-78,116],[-75,133,-65,140],[-9,155,65,140],[78,131,78,115],[78,-109],[78,-122,66,-130],[66,-140]],coat);
   oval(0,-137,68,silver(-64,0,64,0),7,10);
   oval(0,-138,67,'#4f4444',0,10);oval(0,-138,62,silver(0,-149,0,-131),0,8);
   oval(-3,-140,15,'#5b565c',0,3);oval(-2,-141,12,'#f8e6d9',1.5,3);
   oval(0,-116,78,'#ffe9d064',2,9,0,0,Math.PI);
   poly([[-78,70],[-50,116,38,83,78,49],[78,63],[16,118,-50,125,-78,93]],'#ffb148');
   poly([[-78,66],[-50,108,38,74,78,41],[78,47],[26,86,-57,116,-78,72]],white);
   g.save();g.rotate(-.405);
   oval(-5,-42,40,white);oval(8,-52,35,coat);
   sparkle(39,-42,14,white);g.restore();
   txt('LUNA',0,37,48,129,white,'center');txt('C O L A',0,62,27,113,white,'center');
   txt('ルナ・コーラ',0,126,16,111,white,'center');
   for(let i=0;i<101;i++)dot(-73+146*random(),-108+237*random(),1+random()**3*3.8);
   poly([[-66,-121],[-42,-118],[-37,136],[-61,133]],grad(-66,0,-43,0,'#fff9dd00','#ffffee52','#fffddd00'));
   poly([[65,-117],[60,-118],[52,133],[61,127]],'#ffad9748');
   for(let i=0;i<7;i++)dot((i%2?-1:1)*(57+10*random()),random()*200-95,4+random()*2);
   sparkle(-38,-119,24,white);
 }else if(id===1){
   move(467,164,.38);
   g.lineCap='round';
   oval(0,-3,113,'#000c1d',33,129,0,2.79,6.58);
   oval(0,-8,116,silver(-110,-101,110,0),23,127,0,2.79,6.59);
   for(let i=0;i<42;i++){
     const a=3.46+i*.062;
     oval(119*Math.cos(a),-8+131*Math.sin(a),1.4,'#2f394a75',0,3.7,a)
   }
   oval(0,-10,117,grad(-100,-104,100,0,'#f0ffff','#284455','#78fdef'),4,126,0,2.79,6.59);
   for(const side of [-1,1]){
    g.save();move(side*89,49,side*.21);g.scale(side,1);
    box(6,-86,23,108,10,silver(6,0,29,0));
    oval(-17,23,42,rad(-31,-25,114,'#4e636d','#020a12','#121e29'),0,76);
    oval(-27,22,27,'#020a11',0,53);oval(-27,22,31,'#344958',2,59);
    oval(3,22,36,silver(0,-43,0,89),0,71);
    oval(13,23,34,rad(34,-13,108,'#ffffff','#acbdc6','#3e6877','#18202a'),0,68);
    oval(17,23,30,'#02161f',0,62);
    oval(15,23,26,'#58ffdf',3,56);oval(16,23,20,'#355a6b',1,44);
    oval(16,23,10,'#eaffff',3,21,.21,.9,6);
    oval(16,23,19,'#9dfbf6',2.7,43,0,3.5,4.7);
    oval(32,11,10,'#c5ffff4f',0,36,.1);
    g.restore();
   }
 }else if(id===3){
   move(460,175,-.25);
   for(const m of [-1,1]){
    const x=m*54;
    oval(x,6,76,'#9d074594',36);
    oval(x,0,76,grad(-90,-99,64,90,white,'#fff3cf','#f7bf95',white,'#fcffbc'),36);
    oval(x,0,87,'#fff9c3',3,87,0,3.15,5.7);
   }
   oval(-54,0,76,grad(-38,-92,13,-14,white,'#ffc5c6'),36,76,0,4.66,6.12);
   oval(-54,0,87,'#ffffffbc',3,87,0,4.45,5.73);
   oval(54,0,67,'#ffa383',3,67,0,.62,2.31);
   sparkle(102,-71,28,white);
 }else if(id===6){
   // Faceted evening bag in black calfskin and gold.
   move(459,175,.156);
   const gold=grad(-122,0,120,0,'#a66228','#fff5ae','#daa35e','#fff2a2','#ae6a37');
   oval(-4,-36,69,black,17,95,0,Math.PI,tau);
   oval(-4,-36,69,gold,2,95,0,Math.PI,tau);
   poly([[-102,-54],[98,-54],[119,97],[117,124,99,126],[-109,126],[-124,126,-125,102]],grad(-114,0,113,80,'#514444','#140f13','#2e2225','#0c0a0c'));
   for(let i=0;i<13;i++)poly([[-111+18*i,124],[-97+16*i,-34]],'#fff1ce23',1);
   for(let i=0;i<320;i++)oval(random()*215-108,random()*106+12,.7+random()*.5,'#fcdcc540',0,.35);
   for(let k=0;k<26;k++)rect(-101+8*k,119,4,.8,'#ffd7be77');
   poly([[-108,-56],[103,-56],[102,8],[0,62],[-110,8]],grad(-111,-30,100,0,'#120d0e','#34252a','#171217'));
   poly([[-109,4],[0,59],[102,4]],gold,3);oval(0,45,20,black);oval(0,45,19,gold,4);txt('Y',0,53,24,30,gold,'center',1);
   for(const x of [-72,63]){
     box(x-12,-65,24,19,4,gold);box(x-9,-59,18,4,2,'#7a4928')
   }
   for(let i=0;i<23;i++){
     const x=i*9-103;
     poly([[x,50-Math.abs(x)*.5],[x+4,50-Math.abs(x+4)*.5]],'#ffe9c47a',.9)
   }
   sparkle(13,31,14,white);
 }else if(id===0){
   move(465,186,-.54);
   // A translucent sole is moulded under a dark knitted upper.
   const rubber=grad(0,22,0,76,'#a1bcc2','#f8ffff','#ccc9cc','#83848a','#30354b');
   poly([[-146,11],[-149,52,-141,67,-133,69],[91,65],[164,60,169,17,153,4],[72,31]],black);
   poly([[-146,11],[-149,53,-141,65,-133,65],[91,61],[160,56,165,15,153,4],[75,22]],rubber);
   poly([[-145,12],[-127,-53],[-129,-97,-119,-102],[-100,-101],[-89,-43,-40,-68,-25,-76],[-9,-111,0,-116],[12,-115],[56,-41,116,-28,145,-14],[155,-6,156,13,145,17],[36,46,-42,8,-145,25]],grad(-7,-102,16,32,'#101120','#484e55','#110f1f'));
   poly([[-136,-13],[-120,-81],[-100,-66],[-100,-13],[-134,11]],'#101217');
   for(let k=0;k<19;k++)poly([[-124+12*k,55],[-115+12*k,39]],'#767078',2);
   for(let j=0;j<8;j++)for(let k=0;k<11;k++)oval(-99+k*9,-53+9*j,1.3,'#8a95a583',0,.83,.71);
   for(let k=0;k<6;k++){
     const x=-54+k*12,y=-55+k*8,X=9+k*11,Y=-100+k*11;
     oval(x,y,5,'#c5bcc4',1.8);oval(X,Y,4,'#f65016',2);
     poly([[x,y+4],[X,Y+5]],'#171626',7);
     poly([[x,y],[X,Y]],'#f6f6e4',5)
   }
   poly([[-146,42],[-81,39,-53,37,18,43],[73,49,126,38,144,31]],'#fa5225',4);
   for(let k=0;k<3;k++){
     const u=-72+28*k;
     poly([[u,-26],[u+13,-26],[u+31,-8],[u+13,10],[u,10],[u+15,-8]],'#ff6417');
   }
   box(-127,-96,13,29,4,'#ff7000');
   for(let j=0;j<3;j++)for(let k=0;k<9;k++)oval(35+7*k+9*j,-13+8*j,1.85,'#777277');
 }else if(id===4){
   move(453,193,.186);
   g.scale(.93,.93);
   for(let j=-1;j<=1;j++){
    let x=j*77,y=-Math.abs(j)*87;
    rect(x-1,-288,3,270,'#ffce91');
    box(x-25,y-85,50,21,3,black);
    box(x-25,y+59,50,21,3,black);
    rect(x-22,y-82,44,3,'#d29458');rect(x-22,y+75,44,2,'#d29458');
    oval(x,y,68,rad(x,y,71,'#fff7b7ba','#ff8d6747','#ffc87300'),0,82);
    oval(x+1,y+1,52,'#360c1b',4,72);
    oval(x,y,52,rad(x-12,y-6,76,j?'#ffffa8':'#ffedb3',j?'#ef9a45':'#ff431e','#ad0047'),0,72);
    for(let i=-5;i<=5;i++){
     const a=Math.sqrt(1-(i/6)**2)*52;
     oval(x,y+12*i,a,'#9f00124f',1.3,4,0,0,Math.PI);
    }
    oval(x,y,39,'#fff7be83',1.6,61);
    txt(j<0?'渋':j?'谷':'祭',x,y+15,j?41:55,62,'#45102d','center');
    oval(x-33,y-21,5,'#fff6ca69',0,20,.28);
    for(let i=-3;i<4;i++)rect(x+2.6*i,y+77,2,33+i%2*3,'#ff3d65');
   }
   for(let i=0;i<8;i++)sparkle(random()*250-125,random()*100+65,5+random()*8,'#ffdf8e');
 }else if(id===5){
   move(446,180,.315);
   box(-78,-137,156,283,23,silver(-75,-130,78,0));box(-77,-135,154,277,22,'#140a27');
   box(-71,-129,142,264,18,grad(-71,-120,71,122,'#e6ff4c','#9a07f8','#4a0fc2','#032643'));
   box(-23,-122,46,11,5,'#111');
   oval(13,-117,3,'#442e76');
   box(-80,-98,4,27,1.5,'#a2a2b7');box(76,-42,4,54,1.5,'#d2d6ee');
   for(let k=0;k<4;k++)rect(36+k*4,-114-k*2,2,3+k*2,'#fffcff');
   txt('21:00',0,-37,43,115,white,'center');
   txt('NIGHT SIGNAL',0,-12,17,126,white,'center');
   for(let j=-12;j<=12;j++){
    const h=random()*46+5;box(j*5-1.6,34-h*.5,3.2,h,1.5,'#efff77');
   }
   poly([[-7,77],[9,88],[-7,99]],white);rect(-52,118,104,1.4,'#9198b4');rect(-52,118,34,1.4,'#fff');
   oval(-18,119,2.6,white);
   for(let k of [-1,1]){
      poly([[31*k,82],[41*k,88],[31*k,94]],white);rect(41*k,82,2,12,white)
   }
   poly([[-70,-84],[37,-129],[57,-129],[-70,-71]],'#ffffff34');
 }else if(id===7){
   move(464,182,-.43);
   for(let i=0;i<38;i++){
    let a=tau*i/38;
    const x=104*Math.cos(a),y=115*Math.sin(a);
    const r=3+16*(1-Math.cos(a))*.5;
    oval(x,y,r,rad(x-4,y-7,r*2,'#f9ffff','#95fdff','#9875f0','#2d035c'));
   }
   for(let j=0;j<8;j++)oval(5,0,71-j*3,grad(-85,0,73,0,'#cffefd','#ffb1eb','#baa9ff'),2,89-j*3,0,.78,5.51);
   sparkle(36,5,69,white);sparkle(101,-17,23,'#fef3b2');
 }else{
   move(454,181,-.195);
   oval(3,3,143,'#0b0714');
   oval(0,0,140,grad(-75,-100,118,95,'#121122','#242130','#74768b','#1f2132','#050410','#28212a','#0b0a0b'));
   for(let i=0;i<32;i++)oval(0,0,54+i*2.63,i%9?'#151520':'#a6b1b3',.95);
   oval(0,0,54,'#ffe049');oval(0,0,44,'#fc4707',1.8);
   for(let j=0;j<48;j++)oval(49*Math.cos(j*tau/48),49*Math.sin(j*tau/48),1,'#c24708');
   for(let k=0;k<5;k++)oval(0,0,87+k*8,'#efd3b950',2,87+k*8,0,.49,.99);
   txt('NEON',0,-12,22,75,black,'center');
   txt('TOKYO',0,27,15,57,black,'center');
   oval(0,0,6,black);
   sparkle(104,-47,19,white);
 }
 g.restore();
}
