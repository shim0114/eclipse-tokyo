import {concourse} from './concourse.js';
// Surviving details of the old station square, re-fitted to the new streets.
import {boardShop} from './east_wards.js';
import {scrambleVision} from './scramble_vision.js';
import {tsukimaru} from './tsukimaru.js';
import {URBAN} from './urban_art.js';
const {sin,cos,PI}=Math,TAU=2*PI;
const rail=[.126,.156,.223],glass=[.044,.132,.217],rubber=[.025,.041,.093],
      silver=[.483,.528,.626],ivory=[.779,.772,.854],chalk=[1.03,1.33,1.58],
      turquoise=[.065,1.187,1.37],lake=[.06,.44,.88], gold=[1.38,.75,.29],
      crimson=[1.33,.125,.175],copper=[.437,.223,.137], pink=[1.24,.235,.71],
      mint=[.15,.963,.68], tint=(c,t)=>c.map(v=>v*t);
const F_GOTHIC='"Zen Kaku Gothic New","Noto Sans CJK JP",sans-serif', F_LATIN='"Chakra Petch",sans-serif';
function paintStationSign(x,w,h){
 x.fillStyle='#f8faf8';x.fillRect(0,0,w,h);
 x.fillStyle='#118744';x.fillRect(0,h*.82,w,h*.18);
 x.textBaseline='middle';x.textAlign='left';
 x.font='900 63px '+F_LATIN;x.fillText('JT',20,49,85);
 x.fillStyle='#11191e';x.font='900 74px '+F_GOTHIC;x.fillText('渋谷駅',132,46);
 x.fillStyle='#485156';x.fillRect(386,14,2,62);
 x.font='900 47px '+F_GOTHIC;x.fillText('ハチ公口',420,29);
 x.font='700 26px '+F_LATIN;x.fillText('Shibuya Station   /   Hachiko Gate',420,72,366);
}
function paintTowerSign(x, w, h) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e6ecf2'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#d8121b'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const ch = ['L', 'U', 'N', 'A'], top = h * 0.05, ph = h * 0.5 / 4;
  x.font = `900 ${Math.min(w * 0.82, ph * 0.98)}px ${F_LATIN}`; ch.forEach((c, i) => x.fillText(c, w / 2, top + ph * (i + 0.5)));
  x.fillStyle = '#16181c'; x.font = `900 ${w * 0.78}px ${F_LATIN}`; x.fillText('1', w / 2, h * 0.66); x.fillText('0', w / 2, h * 0.86);
  x.fillStyle = '#d8121b'; x.fillRect(w * 0.12, h * 0.555, w * 0.76, h * 0.012);
}
function cell(b,a,r){
 const p=(x,y,z=0)=>[x*cos(a)+(r+z)*sin(a),y,(r+z)*cos(a)-x*sin(a)];
 const box=(x,y,z,w,h,d,c,l=0,f=1)=>b.block(...p(x,y,z),w,h,d,c,l,a,f);
 const tube=(i,j,w,c,l=0,N=5,w2=w)=>b.rod(p(...i),p(...j),w,c,l,N,w2);
 return {p,box,tube};
}
function atlas(lite){
 const s=boardShop(lite), {paint}=s;
 const text=(name,bg,col,f)=> (g,w,h)=>{
   g.fillStyle=bg;g.fillRect(0,0,w,h);
   g.fillStyle=col;g.textAlign='center';g.textBaseline='middle';
   g.font='700 '+Math.min(h*.756,w/(name.length*.66))+'px '+(f||F_GOTHIC);
   g.fillText(name,w*.5,h*.481,w*.937);
 };
 s.station=paint(0,0,820,116,paintStationSign);
 s.tsutaya=paint(0,116,818,108,text('SHIBUYA ARCHIVE','#0c1120','#ffffff',F_LATIN));
 s.center=paint(0,224,816,199,(g,w,h)=>{
   const c=g.createLinearGradient(0,0,0,h);
   c.addColorStop(0,'#152b47');c.addColorStop(.7,'#0c162a');c.addColorStop(1,'#253148');
   g.fillStyle=c;g.fillRect(0,0,w,h);
   g.fillStyle='#fffcf3';g.textAlign='center';g.textBaseline='middle';
   g.font='900 103px '+F_GOTHIC;g.fillText('渋谷センター街',408,70,778);
   g.fillStyle='#9addff';g.font='700 41px '+F_LATIN;g.fillText('S H I B U Y A   C E N T E R - G A I',408,154);
 });
 s.book=paint(0,426,366,89,(g,w,h)=>{
   g.fillStyle='#103785';g.fillRect(0,0,w,h);
   g.textAlign='center';g.textBaseline='middle';
   g.fillStyle='#ffffff';g.font='900 56px '+F_GOTHIC;g.fillText('星文堂書店',w/2,32);
   g.fillStyle='#d2eeff';g.font='700 23px '+F_LATIN;g.fillText('B O O K S   S E I B U N D O',w/2,72);
 });
 s.a8=paint(0,516,366,109,(g,w,h)=>{
   g.fillStyle='#052944';g.fillRect(0,0,w,h);
   g.fillStyle='#ecd040';g.fillRect(0,0,66,h);
   g.textAlign='center';g.textBaseline='middle';
   g.font='700 54px '+F_LATIN;g.fillStyle='#071529';g.fillText('A8',34,55,54);
   g.fillStyle='#f7f7ee';g.font='700 52px '+F_GOTHIC;g.fillText('地下鉄',133,53,106);
   g.font='600 43px '+F_LATIN;g.fillText('Subway',248,56,102);
   g.font='700 60px '+F_GOTHIC;g.fillText('↓',335,50,49);
 });
 s.luna=paint(820,0,122,688,paintTowerSign);
 s.ann=paint(368,426,451,120,URBAN.archive);
 s.west=paint(368,546,451,80,text('西口    バスのりば   →','#06172c','#a9f9fd'));
 s.ring=paint(0,627,815,74,text('L U N A    1 0     /     S H I B U Y A','#160d2a','#fff9ee',F_LATIN));
 s.route=paint(0,705,650,140,(g,w,h)=>{
   g.fillStyle='#163792';g.fillRect(0,0,w,h);
   g.strokeStyle='#d8f4ff';g.lineWidth=5;g.strokeRect(6,6,w-12,h-12);
   g.fillStyle='white';g.textBaseline='middle';
   g.font='700 52px '+F_GOTHIC;g.fillText('←   原宿',44,50);g.fillText('新宿   ↑',393,50);
   g.font='600 31px '+F_LATIN;g.fillText('Harajuku',116,99);g.fillText('Shinjuku',394,99);
   g.fillStyle='#f9edb1';g.fillRect(312,24,2,95);
 });
 s.map=paint(653,703,367,143,(g,w,h)=>{
   g.fillStyle='#d4dcd9';g.fillRect(0,0,w,h);
   g.fillStyle='#153563';g.textAlign='center';g.textBaseline='middle';
   g.font='700 76px '+F_GOTHIC;g.fillText('渋谷駅前',w/2,45,301);
   g.font='600 42px '+F_LATIN;g.fillText('Shibuya Sta.',w/2,109,297);
 });
 s.cafe=paint(0,850,410,95,text('AFTERGLOW CAFE','#102621','#faffef',F_LATIN));
 s.sub=paint(412,850,612,94,(g,w,h)=>{
    text('Q F R O N T','#061427','#e9fffe',F_LATIN)(g,w,h);
    g.fillStyle='#ffbe66';g.fillRect(77,55,59,6);
 });
 s.a7=paint(0,947,496,73,text('A7   地下鉄   ↓    Subway','#004667','#ffffff'));
 s.gate=paint(497,947,519,73,text('都市線  のりば   ↑   CITY LINES','#111519','#c5ff91'));
 return s;
}
// One of the two original city landmarks. The profile comes from the silver
// drum at the fork in stage1. The atrium returns under its cantilever.
function drum(b,s,lite,led){
 const {p,box,tube}=cell(b,.416,38.7), N=lite?26:44;
 const P=(v,y,r)=>p(sin(v)*r,y,-cos(v)*r);
 const level=(y,t,r,R,c,l=0)=>{
   for(let i=0;i<N;i++){
     const a=i*TAU/N,d=(i+1)*TAU/N;
     b.face([P(a,y,r),P(a,t,R),P(d,t,R),P(d,y,r)],c,l);
   }
 };
 const board=(x1,x2,y1,y2,r,rect,n=15)=>{
   const a=i=>x1+(x2-x1)*i/n;
   for(let i=0;i<n;i++)s.decal([P(a(i+1),y1,r),P(a(i),y1,r),P(a(i),y2,r),P(a(i+1),y2,r)],rect,1.03,1-(i+1)/n,0,1-i/n,1);
 };
 level(0,.58,8.38,8.38,rail);level(.58,4.8,8.12,8,glass,-4);
 level(4.66,4.95,8,9.39,silver);level(4.95,5.62,9.39,9.39,rail);
 level(5.62,6.05,9.39,8.14,ivory);level(6.05,42,8.14,7.27,glass,-1);
 for(let v=6;v<42;v+=3){
   const r=8.23-(v-6)*.024;
   level(v,v+.16,r,r,silver);level(v+.16,v+.223,r,r,turquoise,1);
 }
 for(let j=0;j<N;j+=2){
   const a=j/N*TAU;
   b.rod(P(a,6,8.18),P(a,42,7.33),.066,silver,0,4);
   b.rod(P(a,0,8.17),P(a,4.82,8.17),.125,rail,0,5);
   b.rod(P(a,.1,8.29),P(a,4.72,8.29),.023,gold,1,4);
 }
 level(41.98,42.77,7.33,7.33,rail);level(42.77,43,7.33,6.93,pink,1);
 level(43,43.08,6.93,0,silver);level(43.1,46,5.04,5.03,glass,-1);
 level(4.89,5.02,9.41,9.41,turquoise,1);
 level(5.17,6.9,9.46,9.46,rubber);level(6.89,6.98,9.48,9.47,pink,1);
 board(-1.118,1.118,5.327,6.812,9.55,s.ring,23);
 for(const [from,to,id] of [[-1.596,-.202,6],[.218,1.87,4]]){
   const N=24;for(let j=0;j<N;j++){
     const v=(i,t)=>P(from+(to-from)*i/N,t,8.36);
     led.panel([v(j+1,7.34),v(j,7.34),v(j,16.04),v(j+1,16.04)],id,1-(j+1)/N,1-j/N);
   }
 }
 box(0,15.71,-8.393,3.186,16.304,.561,rubber);
 s.face(p,0,15.71,-8.71,2.89,15.94,s.luna,.99);
 for(let t of [-1,1]){
   box(t*1.526,15.71,-8.688,.089,16.27,.089,crimson,1);
   tube([t*2.06,42,0],[t*2.06,48,0],.125,silver);
   box(t*2.06,48,0,.28,.32,.28,crimson,2);
 }
 board(-1.27,1.27,25.34,29.27,7.93,s.ann);
}
// The stacked concourse hinges around a lift shaft with staggered fins.
function qfront(b,s,lite,led){
 const {p,box,tube}=cell(b,-.34,35.6);
 const span=24.63;
 box(0,2.11,3,span,4.22,6.84,rail);
 box(0,13.61,4.61,span,19.51,8.97,glass,-1);
 for(const x of [-8,-4,0,4,8]){
   box(x,1.94,-.508,3.77,3.57,.239,tint(x===0?mint:gold,.63),-4);
   box(x,3.46,-1.23,3.95,.11,1.64,chalk,1);
   for(let i=-2;i<3;i++)box(x+i*.74,1.8,-.7,.053,3.31,.135,rail);
   for(let k of [-1,1]){
     box(x+1.95*k,2,-.76,.234,4.07,.56,silver);
     if(!lite&&x>=0)for(let j=0;j<3;j++){
       const X=x+k*(.43+j*.56);
       box(X,1.34,-.826,.47,2.272,.068,rail);
       for(let f=0;f<3;f++){
         const hue=[lake,crimson,ivory,turquoise,gold,rail][(j+f+x/4)%6];
         box(X,.897+f*.63,-.863,.419,.538,.024,tint(hue,.53),1);
         box(X,.597+f*.63,-.884,.53,.049,.086,rubber);
       }
     }
     if(x<0){
       const X=x+k*.94;
       box(X,.55,-.98,1.77,1.112,.349,copper);
       box(X,1.122,-.99,1.81,.086,.414,ivory);
       box(X,1.038,-1.18,1.73,.032,.036,gold,1);
       tube([X,3.64,-.959],[X,2.6,-.959],.022,rail);
       tube([X,2.38,-.959],[X,2.61,-.959],.182,gold,1,8,.096);
     }
   }
 }
 // Cantilever with downlit soffit.
 for(let i=0;i<26;i++){
   const x=i-12.5;
   const front=-3.9+.008*x*x;
   box(x,4.255,(front+.47)/2,1.01,.475,.47-front,silver);
   box(x,4.014,front+.29,1.007,.067,.166,chalk,1);
   box(x,4.204,front-.041,1.02,.073,.065,mint,1);
   if(!lite)for(let m=0;m<4;m++)box(x-.375+m*.25,3.985,front*.45,.056,.133,-front-.57,rail);
 }
 box(.05,5.34,-2,23.98,1.751,.5,rubber);
 s.face(p,4.12,5.39,-2.278,13.91,1.57,s.tsutaya,1.12);
 s.face(p,-8.31,5.39,-2.266,6.52,1.19,s.cafe,1.04);
 for(let k=-1;k<=1;k++)box(11.82*k,5.28,-.74,.092,1.95,2.55,silver);
 for(const k of [-1,1]){
   box(k*6.33,9.77,-.43,11.49,6.72,.86,rubber);
   led.face(p,k*6.33,9.77,-.882,11.224,6.41,k===1?1:3);
   box(k*6.33,13.34,-.45,11.51,.264,1.29,silver);
 }
 box(.15,18.76,-.71,19.625,10.396,1.41,rubber);
 led.face(p,.15,18.79,-1.431,19.19,9.967,2);
 for(let t of [-1,1])box(.15+9.77*t,18.77,-1.44,.06,10.41,.068,crimson,1);
 for(let v=14;v<23;v+=2.23){
   box(0,v,.01,span,.216,.44,rail);
   box(0,v-.153,-.227,span,.044,.084,lake,1);
 }
 for(let j=0;j<4;j++){
   const x=-8.7+5.8*j;
   tube([x,20,.33],[x,28,-2.26],.13,rail);
   tube([x,26,-1.53],[x,23,3.3],.117,rail);
 }
 // Across the top are dark spandrel panels and a small suspended
 // lightbox. The continuous fins turn behind the two projecting jambs.
 const mullion=tint(silver,.67),jamb=tint(rail,.58);
 box(0,24.918,2.21,24.34,3.71,6.107,jamb);
 box(0,26.84,1.439,24.618,.154,7.977,silver);
 box(0,26.712,-2.409,24.684,.103,.226,rail);
 for(let i=-10;i<=10;i++){
   const x=i*1.156;
   box(x,24.945,-1.102,1.131,3.58,.122,glass,-4);
   box(x,24.931,-1.467,.082,3.688,.682,mullion);
   if(!lite)box(x+.053,24.922,-1.813,.022,3.71,.099,ivory);
 }
 for(let j=0;j<3;j++)box(0,23.692+j*1.021,-1.333,24.241,.049,.079,rail);
 box(-6.862,25.376,-1.964,8.905,1.553,.547,rubber);
 s.face(p,-6.862,25.376,-2.252,8.82,1.424,s.sub,1.56);
 for(let side of [-1,1]){
   box(.15+side*9.749,18.74,-.951,.329,10.56,1.276,jamb);
   for(let col=0;col<4;col++){
     const x=(10.348+col*.554)*side;
     box(x,18.811,-.65,.533,10.78,.131,glass,-4);
     box(x,18.811,-.932,.066,10.78,.653,mullion);
     if(!lite)box(x,18.811,-1.259,.019,10.78,.021,silver);
   }
   for(let y=14.1;y<23.22;y+=1.431)
     box(11.12*side,y,-.817,2.119,.049,.175,mullion);
   for(let y of [6.516,12.988])box(side*6.34,y,-.915,11.353,.066,.191,silver);
   for(let i=0;i<=8;i++){
     const x=side*(.715+1.407*i);
     box(x,9.741,-.824,.026,6.784,.063,rail);
   }
 }
 for(let i=-8;i<=8;i++){
   const x=.15+i*1.194;
   box(x,18.78,-1.39,.036,10.582,.061,rail);
 }
 for(let y of [13.543,23.895]){
    box(.15,y,-1.235,19.803,.17,.915,mullion);
    box(.15,y-.093,-1.681,19.803,.047,.056,rail);
 }
 box(.15,13.515,-.996,24.71,.227,1.933,rail);
 for(let i=0;i<3;i++){
   const a=-.96+i*.11;
   box(-10.55+i*.236,14,5.42+i,3.01,28+i*6,11,glass,-1);
   b.block(...p(-11.74,13,1.05*i),.142,25.907,1.04,silver,0,a);
 }
 for(let i=0;i<23;i++){
   box(-11+i,23.55,4.16,.062,1.32,7.96,silver);
   box(-11+i,24.22,4.16,.065,.085,8.05,ivory);
 }
}

// Station apron on the Hachiko side. The overhead concourse leaves the plaza
// clear, and the white fascia sits to the left of the meeting point.
function hachiko(b,s,lite){
 const {p,box,tube}=cell(b,PI-.07,34.6);
 // The railway runs behind these piers at z = -38. The gap below the
 // observation deck is left open so even the opposite kerb sees the train.
 box(0,4.923,3.91,26.5,2.47,7.82,glass,-4);
 concourse(box,6,lite);
 box(0,5.43,.16,26.8,1.67,1.28,glass,-4);
 box(0,11.52,3.91,26.5,.28,8.89,rail);
 for(let x=-12;x<=12;x+=6)box(x,8.87,-.28,.345,5.28,.423,silver);
 for(const y of [6.15,11.417,11.714]){
   box(0,y,-.692,26.8,.117,.37,silver);
   box(0,y+.093,-.83,26.8,.046,.048,y===6.15?mint:chalk,1);
 }
 // Turnstiles, fare displays and station columns visible below the canopy.

 for(let x=-12;x<=12;x+=4){
   box(x,1.96,-1.33,.57,3.92,1.78,silver);
   box(x,2.35,-2.25,.59,.32,.059,mint,1);
   if(x===12)continue;
   if(x===-8||x===4){
      box(x+2,3.136,-.314,2.91,.492,.191,rail);
      s.face(p,x+2,3.136,-.417,2.78,.396,s.gate,1.07);
      for(const side of [-1,1])tube([x+2+side,3.308,-.32],[x+2+side,4.03,-.32],.028,silver);
   }
   for(let j=0;j<3;j++){
     const X=x+.82+j*1.18;
     box(X,.55,-1.06,.405,1.1,1.82,rail);
     box(X,1.088,-1.06,.421,.11,1.87,ivory);
     box(X,.85,-2,.342,.19,.08,j===0&&x===-12?crimson:mint,1);
     box(X,.97,-.323,.092,1.17,.104,silver);
     box(X,1.53,-.338,.249,.173,.128,chalk,1);
   }
 }
 box(0,4.13,-1.94,27,.421,4.21,rail);
 box(0,4.48,-3.99,27,1.16,.268,ivory);
 box(0,4.08,-4.134,27,.21,.081,[.042,.558,.227],1);
 box(0,3.95,-3.91,26.9,.08,.084,chalk,1);
 for(let x=-12;x<=12;x+=3){
   tube([x,6.11,-.58],[x,4.32,-3.91],.056,ivory);
   box(x,3.904,-1.84,.23,.05,1.95,chalk,1);
 }
 for(let j=-9;j<=9;j++){
   box(1.42*j,4.68,-4.141,.027,.807,.036,silver);
   box(1.42*j,5.073,-4.132,1.417,.064,.132,rail);
 }
 box(1.92,4.71,-4.14,8.358,1.247,.295,rail);
 s.face(p,1.92,4.71,-4.306,8.264,1.153,s.station,.894);
 box(11.15,4.43,-4.165,4.24,.858,.14,rail);
 s.face(p,11.15,4.43,-4.254,4.13,.82,s.west);
 // A8 opens on the edge of Hachiko Square.
 subway(b,PI+.459,27.74,s,8,lite);
}
// Parallel setbacks keep a narrow line of sky above the shopping lane.
// The bookshop and QFRONT flank the steel arch at the mouth of Center-gai.
function centerGai(b,s,lite){
 const {p,box,tube}=cell(b,.097,29.74);
 const warm=[1.183,.928,.572];
 for(const k of [-1,1]){
   const x=k*3.81;
   tube([x,.08,0],[x,6.91,0],.119,silver,0,9);
   tube([x,0,0],[x,.93,0],.241,rail,0,9,.189);
   tube([x,4.09,0],[k*2.63,5.08,0],.078,silver);
   box(x,5.71,0,.111,2.47,.52,ivory);
   box(x,5.71,-.283,.113,2.46,.043,warm,1);
   for(let j=0;j<5;j++){
     const X=k*(3.33-j*.23),z=4.86+j*5.14;
     tube([X,0,z],[X,4.68,z],.064,rail);
     tube([X,4.38,z],[X-k*.65,4.38,z],.066,rail);
     tube([X-k*.61,4.2,z],[X-k*.61,4.6,z],.186,j%2?warm:chalk,1,8,.24);
     const colour=[lake,pink,gold,turquoise,crimson][k===1?j:4-j];
     if(!lite){
       box(X-k*.38,3.24,z,.59,1.21,.12,tint(colour,.66),1);
       box(X-k*.38,3.46,z-.072,.42,.064,.046,chalk,1);
     }
     // Smaller two-storey shopfronts continue past the corner buildings.
     if(j===0||k<0&&j===1)continue;
     const Xs=k*5.36,h=6.32+.64*((j+k+1)%3);
     box(Xs,h*.5,z+1,3.44,h,5.18,glass,-4);
     for(const y of [3.18,h]){
       box(Xs,y,z+1,3.72,.18,5.23,rail);
       box(Xs,y-.128,z+1,3.74,.054,5.26,j%2?colour:chalk,1);
     }
     box(k*3.46,4.72,z+.12,.43,2.2,.48,rail);
     box(k*3.46,4.72,z-.14,.36,2.05,.05,colour,1);
     if(!lite)for(let w=0;w<5;w++)box(k*3.46,4.08+w*.31,z-.176,.21,.148,.04,chalk,1);
   }
 }
 box(0,5.75,0,7.49,1.89,.471,rail);
 s.face(p,0,5.75,-.256,7.34,1.79,s.center,1.14);
 for(const y of [4.82,6.69]){
   box(0,y,-.235,7.73,.11,.23,silver);
   box(0,y,-.376,7.49,.054,.04,warm,1);
 }
 const shop=cell(b,.253,27.71);
 shop.box(0,2.23,1.62,5.21,4.46,3.32,rail);
 shop.box(0,1.42,-.124,4.97,2.73,.188,glass,-4);
 for(const x of [-2.38,-.67,.67,2.38])shop.box(x,1.42,-.37,.083,2.83,.309,ivory);
 for(const x of [-1.53,1.53])for(let y=0;y<4;y++){
   shop.box(x,.324+y*.57,-.382,1.63,.055,.231,ivory);
   if(!lite)for(let j=0;j<9;j++){
     const c=[lake,crimson,ivory,copper,warm,rail][(j*5+y)%6];
     shop.box(x+.169*(j-4),.578+y*.57,-.337,.144,.422-.071*((j+y)%3),.18,tint(c,.57),1);
   }
 }
 shop.box(0,3.59,-.34,5.37,1.38,.58,rubber);
 shop.box(0,2.91,-.76,5.42,.151,1.65,ivory);
 shop.box(0,2.81,-1.53,5.32,.081,.068,warm,1);
 s.face(shop.p,0,3.59,-.651,5.254,1.246,s.book,1.12);
}
// The glass pedestrian link sits behind the running railway. Its deck is
// level at the landings and bows gently upward as it crosses the boulevard.
function link(b,s,lite){
 const {box,tube,p}=cell(b,PI+.78,46.3);
 const L=12,N=lite?18:30;
 const beam=(i,y,z)=>[L*(2*i/N-1),6.13+sin(i*PI/N)*.67+y,z+.79*sin(i*PI/N)];
 const strip=(lo,hi,c,m=0)=>{for(let j=0;j<N;j++){
   const pt=(i,k)=>p(...beam(i,k[0],k[1]));
   b.face([pt(j,lo),pt(j+1,lo),pt(j+1,hi),pt(j,hi)],c,m);
 }};
 strip([-.463,-1.24],[.0,-1.516],ivory);strip([-.46,-1.24],[-.46,1.18],rail);
 strip([0,-1.516],[.085,-1.524],turquoise,1);
 strip([.056,-1.511],[2.185,-1.14],rubber);
 strip([2.182,-1.14],[2.357,-1.47],silver);strip([2.357,-1.47],[2.5,-1.14],ivory);
 for(let i=0;i<N;i++){
  tube(beam(i,.107,-1.51),beam(i+1,2.194,-1.19),.057,silver);
  tube(beam(i,1.53,-1.299),beam(i+1,1.53,-1.299),.034,i%7===0?turquoise:gold,1);
  if(i%3===0)tube(beam(i,2.09,-1.164),beam(i+1,2.09,-1.164),.06,chalk,1);
 }
 for(let x of [-6.9,6.9]){
    tube([x,0,.4],[x,5.24,.4],.593,rail,0,8,.379);
    for(let t of [-1,1])tube([x,3.944,.4],[x+1.93*t,6.21,.22],.29,ivory,0,7,.195);
 }
 box(-2.833,7.82,-1.72,4.36,1.021,.19,rail);
 s.face(p,-2.833,7.82,-1.85,4.29,.956,s.route,.89);
 for(let x of [5.469,-5.469]){
   box(x,.117,2,1.05,.238,30,rail);
   for(let j=0;j<5;j++)box(x,1.62,4+j*4,.065,3,.051,ivory);
 }
}
// Covered subway stairs, with a diminishing run of handrails and lit treads.
function subway(b,a,r,s,n,lite){
 const {p,tube,box}=cell(b,a,r);
 box(0,.106,0,5.47,.212,4.88,rail);
 box(0,.224,-2.27,5.25,.044,.327,[.842,.612,.179]);
 box(0,1.456,2.2,5.47,2.91,.281,glass,-4);
 for(const y of [.58,1.625,2.157]){
   box(0,y,1.918,4.66,.095,.163,rail);
   box(0,y+.089,1.84,4.59,.052,.053,y<1?mint:chalk,1);
 }
 // The handrails fall away into the shadow of the covered stairwell.
 for(const x of [-1.17,0,1.17]){
   tube([x,1.148,-2.013],[x,.232,1.02],.053,ivory);
   tube([x,.215,-2.013],[x,1.146,-2.013],.047,silver);
   box(x,.66,-2.085,.136,.381,.129,mint,1);
 }
 box(0,2.88,.17,5.63,.192,5.43,silver);
 box(0,2.766,0,5.42,.056,4.88,chalk,1);
 for(const k of [-1,1]){
   box(k*2.48,.718,0,.4,1.024,4.88,glass,-4);
   box(k*2.48,1.273,0,.4,.056,4.88,ivory);
   for(const z of [-2.23,.03,2.17])box(k*2.53,1.49,z,.186,2.982,.196,silver);
   tube([2.31*k,1.102,-2.32],[k*2.31,.27,.72],.072,silver);
   if(!lite)for(let j=0;j<5;j++)box(k*2.31,.83-j*.124,-2.19+j*.45,.031,.062,.334,mint,1);
 }
 box(0,2.8,-2.386,5.38,.868,.346,rail);
 s.face(p,0,2.8,-2.583,5.24,.771,n===8?s.a8:s.a7,.96);
}
// A tapered people mover. Longitudinal sections hold a continuous light line
// underneath the wraparound glazing and a ceramic lip above it.
function shuttle(b,light,lite){
 const points=[[.213,.871,2.44],[.295,1.061,2.728],[.407,1.093,2.781],[.439,1.091,2.787],[.9,1.115,2.771],[1,1.125,2.73],[1.053,1.144,2.721],[1.124,1.119,2.72],[1.168,1.119,2.662],[1.966,1.063,2.251],[2.157,.98,2.1],[2.29,.796,1.805],[2.342,.533,1.525],[2.355,.002,.01]];
 const cols=[rubber,rail,light,ivory,ivory,rubber,light,rubber,glass,rubber,ivory,silver,glass];
 const P=([y,x,z],a)=>{
  const signed=t=>Math.sign(t)*Math.pow(Math.abs(t),.49);
  return [x*signed(cos(a)),y,z*signed(sin(a))];
 };
 let count=lite?20:32;
 for(let j=0;j<points.length-1;j++)for(let k=0;k<count;k++){
    const at=(i,t)=>P(points[i],t*TAU/count);
    b.face([at(j,k),at(j+1,k),at(j+1,k+1),at(j,k+1)],cols[j],cols[j]===light?1:0);
 }
 for(let t of [-1,1]){
  for(let z of [-1.582,1.582]){
   b.rod([t*.744,.396,z],[t*1.118,.396,z],.379,rubber,0,14);
   b.rod([t*1.105,.396,z],[t*1.14,.396,z],.273,silver,0,14);
   b.rod([t*1.139,.396,z],[t*1.155,.396,z],.177,rubber,0,14);
  }
  for(let z of [-1.13,0,1.13])b.rod([t*1.119,.483,z],[t*1.064,1.96,z],.024,rail);
  for(let i=-2;i<3;i++)b.block(i*.276,1.168,2.686,.163,.043,.042,chalk,1);
  b.block(t*.4,.732,2.776,.626,.092,.042,light,1);
 }
}
export function shibuyaTerminal(root,b,u,lite){
 const led=scrambleVision(lite),s=atlas(lite);
 drum(b,s,lite,led);qfront(b,s,lite,led);centerGai(b,s,lite);
 hachiko(b,s,lite);link(b,s,lite);
 subway(b,-1.337,26.74,s,7,lite);
 tsukimaru(root,b,u,lite,2.86,25);
 for(const [a,id,y,r] of [[-1.186,7,16.9,33],[1.257,5,15.38,32.6],[PI-.07,0,14.9,34.25],[-1.958,8,14.92,34]]){
    const {p,box,tube}=cell(b,a,r);
    const top=y+3.24,base=id===0?11.65:0;
    box(0,(top+base)*.5,3.92,11.18,top-base,7.18,glass,-4);
    for(const k of [-1,1])box(k*5.54,(top+base)*.5,.38,.14,top-base,.274,silver);
    for(let h=y-3.5;h>base;h-=3.5){
      box(0,h,.355,11.3,.223,.467,rail);
      box(0,h-.14,.194,11.2,.04,.066,h<5?gold:lake,1);
      if(h<5)for(let x=-5;x<6;x++)box(x,h*.5,.185,.065,h,.264,silver);
    }
    box(0,y,0,11.316,6.376,.624,rubber);
    for(let k of [-1,1]){
      box(0,y+k*3.184,-.02,11.337,.098,.79,silver);
      for(let j of [-1,1])tube([k*4.88,y+j*2.92,.27],[k*4.88,y+j*2.58,7.65],.139,rail);
    }
    led.face(p,0,y,-.329,11.106,6.17,id);
 }
 led.finish(root,u);
 // Signal heads are suspended over the incoming lanes, outside the arena.
 for(let i=0;i<4;i++){
   const a=PI/4+i*PI/2;
   const {p,box,tube}=cell(b,a,19.81);
   for(const j of [-1,1]){
    const x=8.56*j;
    // Continuous kerb lighting recedes along the four roads. Stops begin
    // behind the signal, clear of the diagonal pedestrian approaches.
    for(let n=0;n<8;n++){
      const z=9.8+n*10.67;
      if((n===1&&i===2)||(n===0&&i===3&&j===1))continue;
      const pole=9.012*j;
      if(n>=4){
        // Keep a silhouette and a small illuminated underside at distance.
        box(pole,2.71,z,.159,5.42,.159,rail);
        box(pole-.72*j,5.44,z,1.59,.15,.232,rail);
        box(pole-1.32*j,5.37,z,1.14,.134,.441,n%2?chalk:gold,1);
        continue;
      }
      tube([pole,0,z],[pole,5.29,z],.099,rail,0,6,.068);
      tube([pole,4.96,z],[pole-.928*j,5.61,z],.069,silver);
      box(pole-1.289*j,5.61,z,1.065,.132,.394,silver);
      box(pole-1.289*j,5.53,z,.993,.057,.351,n%2?chalk:gold,1);
      if(!lite){
         box(pole,1.052,z,.317,2.09,.298,rail);
         box(pole,2.11,z,.32,.062,.3,chalk,1);
      }
    }
    tube([x,0,0],[x,6.23,0],.111,silver,0,8,.071);
    tube([x,5.955,0],[x-3.61*j,5.946,.023],.069,rail);
    tube([x,5.102,0],[x-1.079*j,5.968,.023],.046,rail);
    box(x-2.82*j,5.596,-.005,1.488,.605,.269,rubber);
    box(x-2.82*j,5.903,-.076,1.574,.097,.432,rail);
    for(let k=-1;k<=1;k++){
     const px=x-2.82*j+.446*k;
     tube([px,5.596,-.126],[px,5.596,-.209],.181,rail,0,14);
     const at=i=>p(px+.161*cos(TAU*i/16),5.596+.161*sin(TAU*i/16),-.211);
     for(let j=0;j<16;j++)b.face([p(px,5.596,-.227),at(j),at(j+1)],k===-1?[2.182,.052,.043]:[.004,.008,.013],1);
     box(px,5.796,-.233,.367,.043,.343,rail);
    }
    box(x,1.078,0,.319,2.166,.352,rail);
    box(x,1.907,0,.336,.133,.371,ivory);
    // Recessed pedestrian lamps with a separate walking figure.
    const X=x+(i===1&&j===1?-.471:.471)*j;
    tube([x,3.24,.011],[X,3.24,.011],.061,rail);
    box(X,3.16,0,.552,1.096,.297,rail);
    for(const y of [2.89,3.412]){
      box(X,y,-.169,.47,.47,.055,rubber);
      box(X,y+.226,-.208,.48,.046,.241,rail);
    }
    box(X,3.028,-.219,.066,.068,.04,mint,1);
    tube([X,2.975,-.22],[X+.018,2.838,-.22],.041,mint,1);
    for(let k of [-1,1]){
      tube([X,2.85,-.22],[X+.103*k,2.724,-.22],.028,mint,1);
      tube([X,2.946,-.22],[X+.117*k,2.906+.04*k,-.22],.022,mint,1);
    }
    // The Hachiko plaza is open around the mascot and its benches.
    if(i===1&&j===1)continue;
    for(let n=0;n<3;n++){
       box(x+1.47*j*(n+.42),.45,.074,.167,.88,.167,rail);
       box(x+1.47*j*(n+.42),.835,.074,.173,.086,.17,crimson,1);
    }
   }
   // Only the station approaches carry name plates. Keep the thin
   // enamel plate and both clamps subordinate to the signal head.
   if(i%2===0){
     box(7.26,6.264,0,1.29,.45,.084,rail);
     for(const x of [6.86,7.66])tube([x,5.91,0],[x,6.12,0],.034,silver);
     s.face(p,7.26,6.264,-.051,1.244,.403,s.map,.72);
   }
 }
 s.finish(root,u);
 const movers=[];
 for(let i=0;i<(lite?2:4);i++){
   const frame=new b.constructor();shuttle(frame,i%2===0?turquoise:gold,lite);
   const car=frame.mesh(u);car.rotation.y=PI/4+PI*i/2+PI;root.add(car);movers.push(car);
 }
 return t=>movers.forEach((m,i)=>{
   const a=PI/4+i*PI/2,d=31.5+(1-cos(t*.36+i*1.54))*21.83;
   m.position.set(sin(a)*d+cos(a)*1.738,.011,cos(a)*d-sin(a)*1.738);
 });
}
