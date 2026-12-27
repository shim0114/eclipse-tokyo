// Looking north from the bridge, the electronics store has a deep clipped
// corner, blue glass in a square grid, a double-sided crown and a blue awning.
// The narrow appliance shop on the next lot has a much lower, stepped cornice.
import {boardShop} from './east_wards.js';
const ink=[.028,.041,.083],metal=[.147,.186,.258],nickel=[.46,.53,.615],
      chalk=[.77,.736,.663],ice=[1.01,1.23,1.41],blue=[.027,.167,.562],
      glass=[.037,.103,.232],red=[1.69,.036,.035],yellow=[1.74,.922,.229];
const jp='"Zen Kaku Gothic New","Noto Sans CJK JP","Hiragino Kaku Gothic ProN",sans-serif';
function type(g,s,x,y,w,size,c='#fff',font=jp){
 g.font='bold '+size+'px '+font;g.textAlign='center';g.textBaseline='middle';
 const m=g.measureText(s);
 g.fillStyle=c;g.fillText(s,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5||y,w);
}
function lettering(lite){
 const set=boardShop(lite);
 const store=set.paint(0,0,612,272,(g,w,h)=>{
   g.fillStyle='#003d9d';g.fillRect(0,0,w,h);
   type(g,'ED',193,89,324,151,'#fff','Arial,"Liberation Sans","DejaVu Sans",sans-serif');
   type(g,'I',388,89,63,151,'#ffb62c','Arial,"Liberation Sans","DejaVu Sans",sans-serif');
   type(g,'ON',498,171,188,117,'#ffb62c','Arial,"Liberation Sans","DejaVu Sans",sans-serif');
   type(g,'エディオン',191,209,319,56);
 });
 const appliance=set.paint(0,282,800,180,(g,w,h)=>{
   g.fillStyle='#f3f5f0';g.fillRect(0,0,w,h);
   type(g,'電器',104,87,172,83,'#e31324');type(g,'オノデン',490,88,568,144,'#0756ba');
 });
 const avenue=set.paint(0,470,852,288,(g,w,h)=>{
  g.fillStyle='#0555ab';g.fillRect(0,0,w,h);g.lineWidth=6;g.strokeStyle='white';g.strokeRect(6,6,w-12,h-12);
  type(g,'↑',84,144,124,158);type(g,'中央通り',417,94,434,95);type(g,'Chuo-dori',417,209,434,60);
  g.beginPath();g.moveTo(638,78);g.lineTo(803,78);g.quadraticCurveTo(778,202,718,224);g.quadraticCurveTo(655,197,638,78);g.stroke();
  type(g,'17',719,133,110,67);
 });
 const station=set.paint(0,767,810,154,(g,w,h)=>{
  g.fillStyle='#d6dedd';g.fillRect(0,0,w,h);
  type(g,'万世橋',187,77,311,86,'#133d6e');type(g,'Manseibashi',568,80,410,54,'#133d6e');
 });
 return {set,store,appliance,avenue,station};
}
export function chuo(root,b,u,lite){
 const {set,store,appliance,avenue,station}=lettering(lite);
 const lot=(a,r,x0=0,z0=0,turn=0)=>{
   const X=r*Math.sin(a)+x0*Math.cos(a)+z0*Math.sin(a),Z=r*Math.cos(a)-x0*Math.sin(a)+z0*Math.cos(a);
   const c=Math.cos(a+turn),s=Math.sin(a+turn);
   const p=(x,y,z=0)=>[X+x*c+z*s,y,Z+z*c-x*s];
   const box=(x,y,z,w,h,d,C,m=0)=>b.block(...p(x,y,z),w,h,d,C,m,a+turn);
   const tube=(v,w,t,C,m=0)=>b.rod(p(...v),p(...w),t,C,m,6);
   return {p,box,tube};
 };
 const a=2.755,r=29.85;
 const {p,box,tube}=lot(a,r);
 // Plate-glass corner and its two returns, with the core set back.
 box(0,9.17,7.57,16.71,18.34,6.59,chalk,-1);
 box(0,9.16,2.236,8.13,18.32,4.27,glass,-4);
 for(const side of [-1,1]){
   const wing=lot(a,r,side*5.96,2.22,-side*Math.PI/4);
   wing.box(0,9.17,.21,6.18,18.34,.56,chalk);
   wing.box(-side*1.09,9.27,-.09,2.62,17.92,.16,glass,-1);
   wing.box(0,19.63,.11,6.2,3.46,.67,metal);
   set.face(wing.p,0,19.64,-.243,6.12,3.33,store,1.31);
   for(let j=0;j<8;j++)wing.box(-side*1.09,3+j*1.98,-.225,2.73,.184,.11,nickel);
   box(side*4.064,8.92,.01,.47,17.86,.49,chalk);
   for(let j=0;j<4;j++)tube([side*(2.72+j*.82),21.29,1.8],[side*(2.72+j*.82),22.7+j*.28,1.8],.027,nickel);
 }
 for(let i=0;i<7;i++){
   const y=3.86+i*2;
   box(0,y+.073,-.023,7.65,1.83,.11,[.031,.119,.349],-4);
   box(0,y-.925,-.169,7.97,.149,.21,metal);
   if(!lite)box(0,y-.824,-.207,7.94,.043,.14,nickel);
 }
 for(let j=-3;j<=3;j++)box(j*1.111,10.46,-.159,.089,14.96,.26,nickel);
 box(0,19.67,.415,8.39,3.45,1.09,blue);
 set.face(p,0,19.67,-.15,8.29,3.34,store,1.35);
 box(0,21.43,.43,8.45,.148,1.31,nickel);
 for(let j=0;j<4;j++){
  const x=(j-1.5)*1.89;
  box(x,1.47,.02,1.795,2.77,.21,glass,-1);
  box(x,1.13,-.125,1.77,.38,.11,ice,.89);
  box(x,1.67,-.16,.065,1.33,.09,nickel);
 }
 box(0,3,-.681,8.46,.34,1.95,blue,.37);
 box(0,2.814,-1.59,8.376,.069,.075,ice,1);
 box(0,3.41,-.379,4.14,1.39,.26,ink);
 set.face(p,0,3.42,-.524,3.97,1.26,store,1.18);
 const shop=lot(2.379,32.68);
 shop.box(0,6.93,4,9.5,13.85,8,chalk,-1);
 for(let i=1;i<=5;i++){
   shop.box(0,2.54*i-.18,-.17,9.57,.46,.43,chalk);
   shop.box(0,2.54*i-.424,-.33,9.57,.052,.11,i<2?ice:metal,i<2?1:0);
 }
 for(let i=-2;i<=2;i++)shop.box(i*2.29,6.56,-.23,.177,13.12,.27,nickel);
 for(const y of [3.11,14.394]){
   shop.box(0,y,-.46,9.66,2.07,.49,metal);
   set.face(shop.p,0,y,-.736,9.48,1.93,appliance,1.17);
   shop.box(0,y-1.012,-.724,9.54,.094,.11,red,1);
 }
 for(const x of [-3.7,3.7])shop.box(x,15.414,.82,.114,2.27,.114,nickel);
 // Twin cantilevers avoid placing supports on the road or inside the arena.
 for(const [angle,dir] of [[2.785,1],[3.571,-1],[.315,1],[-.329,-1]]){
   const {p,box,tube}=lot(angle,25.32);
   tube([0,0,0],[0,6.75,0],.088,metal);
   tube([0,5.31,0],[dir*4.26,5.31,0],.073,nickel);
   tube([0,6.28,0],[dir*3.99,5.31,0],.044,nickel);
   box(dir*3.07,5.26,-.21,1.45,.562,.46,ink);
   for(let i=-1;i<=1;i++){
     const x=dir*3.07+i*.448;
     tube([x,5.26,-.46],[x,5.26,-.55],.182,metal);
     tube([x,5.26,-.56],[x,5.26,-.61],.15,i<0?red:ink,i<0?1:0);
     // Cylinder ends in the district batch are open; cap the signal lenses.
     const lens=[x,5.26,-.616];
     for(let t=0;t<10;t++){
       const pt=j=>p(x+.147*Math.sin(j*Math.PI/5),5.26+.147*Math.cos(j*Math.PI/5),lens[2]);
       b.face([p(...lens),pt(t),pt(t+1)],i<0?red:ink,i<0?1:0);
     }
     box(x,5.454,-.562,.367,.069,.332,metal);
   }
   if(angle===2.785){
     box(1.265,6.12,-.174,2.62,.942,.126,metal);
     for(const x of [.46,2.08])tube([x,5.3,0],[x,6.35,-.142],.038,metal);
     set.face(p,1.265,6.12,-.253,2.564,.876,avenue,.95);
   }else if(angle===3.571){
     box(-1.137,5.742,-.164,1.59,.362,.092,metal);
     for(const x of [-1.62,-.64])tube([x,5.3,0],[x,5.84,-.132],.031,metal);
     set.face(p,-1.137,5.742,-.222,1.54,.32,station,.706);
   }
   box(0,1.198,0,.215,.155,.215,yellow,.88);
 }
 set.finish(root,u);
}
