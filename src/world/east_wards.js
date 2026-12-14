import {concourse} from './concourse.js';
// Electric Town. Shop names, station lettering and the mast use one sign sheet.
import { paintMainSign,paintDirectory,paintBand,paintFin,paintArcade,paintArcadeFin,paintExit,paintEntrance } from './electric_type.js';
const {sin,cos,PI}=Math,tau=PI*2;
const graphite=[.031,.035,.071],ink=[.063,.065,.12],blue=[.075,.15,.262],
  alloy=[.316,.356,.454],white=[1.29,1.35,1.52],ivory=[.85,.811,.748],ice=[.27,.832,1.55],
  cyan=[.085,1.15,1.41],teal=[.052,.309,.348],brass=[.89,.549,.236],scarlet=[.827,.092,.047],
  pink=[1.45,.146,.211],gold=[1.6,.896,.318],ember=[1.54,.283,.071];
const S=[-1,1];
function site(b,a,r,k=1){
 const p=(x,y,z=0)=>[sin(a)*(r+k*z)+cos(a)*x*k,y*k,cos(a)*(r+k*z)-sin(a)*x*k];
 const box=(x,y,z,w,h,d,c,e=0,top=1)=>b.block(...p(x,y,z),w*k,h*k,d*k,c,e,a,top);
 const rod=(A,B,t,c,e=0,n=5,t1=t)=>b.rod(p(...A),p(...B),k*t,c,e,n,k*t1);
 const panel=(x,y,z,w,h,c,e=1)=>b.face([p(x+w/2,y-h/2,z),p(x-w/2,y-h/2,z),p(x-w/2,y+h/2,z),p(x+w/2,y+h/2,z)],c,e);
 return {p,box,rod,panel};
}
export function boardShop(lite){
 const canvas=document.createElement('canvas'),R=lite?.5:1;
 canvas.width=canvas.height=1024*R;
 const ctx=canvas.getContext('2d'),pos=[],uv=[],index=[],cols=[];
 ctx.scale(R,R);ctx.fillStyle='#120d20';ctx.fillRect(0,0,1024,1024);
 function paint(x,y,w,h,fn){
  ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();fn(ctx,w,h);ctx.restore();
  return (u,v)=>[(x+2+u*(w-4))/1024,1-(y+2+v*(h-4))/1024];
 }
 function decal(points,rect,light=1,s=0,v=0,t=1,w=1){
  const base=pos.length/3;
  for(let i=0;i<4;i++){
   pos.push(...points[i]);cols.push(light);uv.push(...rect(i===0||i===3?s:t,i<2?w:v));
  }
  index.push(base,base+1,base+2,base,base+2,base+3);
 }
 function face(p,x,y,z,w,h,rect,gain){
  decal([p(x+w/2,y-h/2,z),p(x-w/2,y-h/2,z),p(x-w/2,y+h/2,z),p(x+w/2,y+h/2,z)],rect,gain);
 }
 function finish(root,u){
  const g=new THREE.BufferGeometry(),tex=new THREE.CanvasTexture(canvas);
  tex.anisotropy=4;
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('aSize',new THREE.Float32BufferAttribute(cols,1));g.setIndex(index);
  const m=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{paintMap:{value:tex},haze:u.haze,clock:u.clock},
   vertexShader:`varying vec2 coord;varying vec3 place;attribute float aSize;varying float gain;
    void main(){gain=aSize;coord=uv;place=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 coord;varying vec3 place;varying float gain;uniform vec3 haze;uniform float clock;uniform sampler2D paintMap;
    void main(){
      vec3 c=texture2D(paintMap,coord).rgb;
      c*=.68+.32*c;
      c*=gain*(.98+.018*sin(clock*1.8+.4*place.x));
      float fog=1.-exp(-.0065*max(0.,length(cameraPosition-place)-13.));
      gl_FragColor=vec4(mix(c,haze*.72,fog),1.);
    }`});
  const mesh=new THREE.Mesh(g,m);mesh.name='East ward lettering';root.add(mesh);
 }
 return {paint,decal,face,finish};
}

// stage_akiba's triangular lattice and side reflectors with two continuous
// transmission rings. The light follows the profile instead of filling it.
function radioMast(b,a,r,y,h){
 const {p,rod,box}=site(b,a,r),P=[[1,1],[1,-1],[-1,-1],[-1,1]];
 for(let i=0;i<7;i++){
  const y0=y+h*i/7,y1=y+h*(i+1)/7,r0=1.5*(1-.78*i/7),r1=1.5*(1-.78*(i+1)/7);
  for(let k=0;k<4;k++){
   const [x,z]=P[k],[v,w]=P[(k+1)%4],A=[x*r0,y0,z*r0],B=[x*r1,y1,z*r1],C=[v*r1,y1,w*r1];
   rod(A,B,.092,i%2?ivory:scarlet,0,4,.074);
   rod(A,C,.047,i%2?white:ember,1,4);
   rod(B,C,.058,alloy,0,4);
  }
 }
 rod([0,y+h,0],[0,y+h+4.6,0],.116,alloy,0,6,.058);
 box(0,y+h+4.6,0,.264,.448,.264,pink,2);
 for(const s of S){
   const h0=y+h*(s<0?.36:.69);
   rod([s*.97,h0,0],[s*1.07,h0,-.69],.23,alloy,0,12,.74);
   rod([s*1.07,h0,-.69],[s*1.07,h0,-.98],.71,ivory,0,12,.07);
   b.hoop(p(0,h0+.86),2.45-.32*s,.044,s<0?gold:ice,a,PI/2,0,tau,28,1);
 }
}

// A split-level street. The station spans the gap between both arcades.
function electricTown(b,L,lite,led){
 const main=L.paint(0,0,820,182,paintMainSign),fin=L.paint(830,0,92,890,paintFin);
 const arcade=L.paint(0,188,817,160,paintArcade),redfin=L.paint(929,0,92,892,paintArcadeFin);
 const exit=L.paint(0,354,818,110,paintExit);
 const directory=L.paint(681,473,137,373,paintDirectory);
 const floor=[['フィギュア','ドール'],['LUNA-BOOKS','同人誌'],['NEON TOYS','ホビー']];
 const bands=floor.map((items,i)=>L.paint(0,474+i*88,674,83,(c,w,h)=>paintBand(c,w,h,items,(i+2)+'F')));
 const entries=S.map((m,i)=>L.paint(i*512,946,510,57,(g,w,h)=>paintEntrance(g,w,h,m===1)));
 const keys=['RHYTHM','ARCADE','GASHAPON','PRIZE'];
 const code=L.paint(0,746,672,101,(g,w,h)=>{
   g.fillStyle='#031325';g.fillRect(0,0,w,h);g.font='700 62px Arial,"Liberation Sans",sans-serif';
   g.textAlign='center';g.textBaseline='middle';g.fillStyle='#7bfff9';
   g.fillText('AKIHABARA   ELECTRIC   TOWN',w*.5,h*.493,w*.966);
 });
 const floors=keys.map((s,i)=>L.paint(2+i*202,855,197,83,(g,w,h)=>{
   g.fillStyle='#140a35';g.fillRect(0,0,w,h);g.font='700 46px Arial,"Liberation Sans",sans-serif';
   g.textAlign='center';g.textBaseline='middle';g.fillStyle=i%2?'#ff9ceb':'#9ffaff';g.fillText(s,w*.5,h*.49,w*.882);
 }));
 const lemon=[1.37,1.02,.073],indigo=[.361,.145,.916],magenta=[1.34,.172,.803],sea=[.081,.566,.648];
 const electronic=[cyan,pink,lemon,magenta,ice,white];
 // The yellow passenger sign and model boxes use the unused atlas gutters.
 const gate=L.paint(832,897,186,43,(g,w,h)=>{
   g.fillStyle='#ffd31c';g.fillRect(0,0,w,h);
   g.font='700 30px "Noto Sans CJK JP","Yu Gothic",sans-serif';g.textBaseline='middle';
   g.textAlign='center';g.fillStyle='#140d1e';g.fillText('↑ 電気街口',w*.5,h*.48,w*.914);
 });
 const toys=electronic.map((_,i)=>L.paint(i*88,1005,86,19,(g,w,h)=>{
   g.fillStyle=['#267bcc','#de4730','#fba209','#9b449c','#064cdc','#d4d7e4'][i];g.fillRect(0,0,w,h);
   g.fillStyle='#182240';
   for(let j=0;j<7;j++)g.fillRect(6+j*4,4,2,10);
   g.fillStyle='#f5f1e8';g.fillRect(38,4,41,4);g.fillRect(38,10,22,3);
 }));

 // Recessed bezel and heat-sink supports. Each feed is rendered by the
 // same scheduled LED atlas as the other signs across the intersection.
 function display(place,x,y,z,w,h,index,col){
   const {p,box}=place;
   box(x,y,z+.178,w+.339,h+.343,.321,graphite);
   for(const m of S){
     box(x,y+m*(.5*h+.102),z-.003,w+.218,.074,.074,alloy);
     box(x+m*(.5*w+.107),y,z-.003,.056,h+.23,.076,alloy);
     box(x+m*(.5*w+.078),y+.172*h,z-.039,.05,h*.276,.053,col,1);
     box(x-m*w*.429,y-h*.5-.135,z-.031,w*.117,.054,.083,col,1);
   }
   led.face(p,x,y,z,w,h,index);
 }

 // Rounded section running the full width of the facade with eased
 // quarter-turns into the piers, including a separate recessed soffit.
 function lip(place,y,w,d,r,col,light){
   const {p}=place,q=w*.5-r,N=lite?4:8;
   const points=[];
   for(let j=0;j<=N;j++)points.push([-q-r*cos(j*PI*.5/N),-d+r-r*sin(j*PI*.5/N)]);
   for(let j=N;j>=0;j--)points.push([q+r*cos(j*PI*.5/N),-d+r-r*sin(j*PI*.5/N)]);
   for(let j=1;j<points.length;j++){
     const [x,z]=points[j-1],[X,Z]=points[j];
     for(const [o,t,c,l] of [[-.161,-.101,light,1],[-.101,.117,col,0],[.117,.151,ivory,0]]){
       b.face([p(x,y+o,z),p(X,y+o,Z),p(X,y+t,Z),p(x,y+t,z)],c,l);
     }
     for(const o of [-.161,.151])b.face([p(x,y+o,z),p(X,y+o,Z),p(X,y+o,.31),p(x,y+o,.31)],o<0?alloy:ink);
   }
 }

 // Deep cases for component bins and arcade cabinets. Small lights, back
 // panels and stepped display shelves are different planes behind the mullions.
 function windows(place,hardware){
   const {box,rod,panel,p}=place,accent=hardware?cyan:magenta;
   for(let j=-3;j<=3;j++){
     const x=j*1.616,glass=hardware?j%2?sea:ice:j%2?indigo:magenta;
     box(x,1.707,.165,1.579,3.297,.125,ink);
     panel(x,1.768,.092,1.487,3.003,glass,-4);
     for(const m of S)box(x+m*.776,1.756,-.216,.074,3.485,.626,alloy);
     box(x,.167,-.192,1.556,.274,.684,ink);
     box(x,3.317,-.25,1.538,.086,.746,white,1);
     if(!j||(hardware&&j===-1)){
       for(const m of S){
         box(x+m*.731,1.68,-.518,.047,3.223,.034,accent,1);
         box(x+m*.094,1.504,-.412,.036,.378,.326,ivory);
       }
     }else if(hardware){
       for(let k=0;k<4;k++){
         const h=.48+k*.654;
         box(x,h,-.241,1.508,.075,.6,ink);
         box(x,h-.056,-.537,1.41,.042,.035,k%2?gold:white,1);
         const count=lite?3:5;
         for(let i=0;i<count;i++){
           const x0=x+1.43*((i+.5)/count-.5),w=1.24/count;
           const H=.239+.065*((i*3+k+j+4)%4),ledCol=electronic[(7+i*3+k+j)%6];
           box(x0,h+.046+H*.5,-.191,w,H,.487,(i+k)%2?alloy:graphite);
           panel(x0,h+H*.69,-.443,w*.773,H*.619,ledCol,-4);
           if(!lite){
             const c=ledCol===white?brass:ivory;
             // A tiny cast bust behind each transparent collectible window.
             rod([x0,h+H*.398,-.462],[x0,h+H*.704,-.462],w*.213,c,0,4,w*.098);
             rod([x0,h+H*.68,-.459],[x0,h+H*.903,-.459],w*.121,ledCol,0,5,w*.16);
             L.face(p,x0,h+H*.276,-.45,w*.937,H*.219,toys[(i+k+j+6)%6],1.261);
           }
         }
       }
       box(x,3.004,-.082,1.465,.161,.286,blue);
       panel(x,3.004,-.235,1.192,.043,cyan);
     }else{
       const c=electronic[(j+8)%6];
       for(const m of S){
         const X=x+.384*m;
         box(X,.579,-.314,.647,.896,.793,ink);
         box(X,1.667,-.178,.684,1.294,.526,graphite);
         box(X,1.169,-.537,.644,.135,.565,alloy);
         panel(X,1.804,-.457,.601,.87,c,-4);
         box(X,2.39,-.373,.65,.152,.806,c,1);
         if(!lite){
           for(const f of S)box(X+f*.306,1.75,-.493,.026,1.114,.046,c,1);
           rod([X-.172,1.237,-.703],[X-.172,1.366,-.703],.023,ivory);
           for(let i=0;i<3;i++)box(X+.093*i,1.247,-.702,.06,.051,.076,c,1);
         }
       }
     }
   }
 }

 // The low station canopy keeps the sky visible above the trains.
 const P=site(b,0,32.73);
 concourse(P.box,2,lite);
 // Silver eave, fluted soffit and the narrow glazed transom above the ticket gates.
 P.box(0,3.471,1.497,10.138,.228,4.864,alloy);
 P.box(0,3.464,-.943,10.171,.079,.043,white,1);
 P.box(0,4.339,0,10.91,1.44,.317,alloy);
 for(let j=-9;j<=9;j++)P.box(j*.58,4.339,-.167,.023,1.431,.032,ink);
 P.box(0,4.339,-.185,6.706,1.022,.122,ink);
 L.face(P.p,0,4.34,-.268,6.592,.921,exit,.921);
 const jrGreen=[.14,.902,.298];
 P.box(0,5.124,.061,11.246,.128,.765,jrGreen,1);
 P.panel(0,5.756,.804,10.93,1.057,sea,-4);
 for(let i=-5;i<=5;i++){
   P.box(i*.982,5.733,.676,.08,1.163,.22,alloy);
   P.box(i*.878,3.323,1.502,.067,.073,4.58,ink);
   if(i%2===0)P.box(i*.878,3.284,1.207,.132,.061,3.318,ivory,1);
 }
 for(let i=0;i<4;i++){
   const y=5.288+i*.277;
   P.box(0,y,.431,11.107,.043,.434,alloy);
 }
 // Secondary signs hang under the canopy, behind the ticket readers.
 for(const m of S){
   P.box(2.376*m,2.731,1.089,1.994,.482,.19,graphite);
   L.face(P.p,2.376*m,2.731,.977,1.93,.418,gate,.84);
   for(const f of S)P.box(2.376*m+.755*f,3.208,1.08,.048,.551,.074,alloy);
 }
 P.box(0,7.21,.05,11.642,1.856,.414,graphite);
 for(let k=-14;k<=14;k++){
   P.box(k*.39,7.21,-.196,.021,1.84,.131,alloy);
   P.box(k*.39,6.332,-.239,.34,.039,.053,ivory,1);
 }
 P.box(0,7.21,-.277,7.419,1.207,.093,ink);
 L.face(P.p,0,7.21,-.331,7.343,1.109,code,.91);
 for(const s of S){
   P.box(s*4.58,2.12,0,.25,4.24,.25,teal);
   P.box(s*4.58,2.12,-.126,.044,4.24,.03,cyan,1);
   P.box(s*5.63,4.202,.226,.256,8.42,.69,alloy);
   P.box(s*5.63,3.286,-.164,.104,6.56,.136,cyan,1);
   P.rod([s*5.633,4.145,.35],[s*3.684,6.358,.458],.103,teal);
   P.rod([s*5.633,4.311,-.099],[s*3.784,6.396,-.099],.046,cyan,1);
   for(let j=0;j<4;j++){
     const x=s*(1.003+j*.932);
     P.box(x,.502,-.12,.31,.93,1.74,alloy);
     P.box(x,1.062,-.383,.277,.062,1.157,j===0?pink:jrGreen,1);
     P.box(x,.568,-.997,.25,.669,.061,ink);
     P.box(x,.846,-1.036,.168,.077,.03,j===0?pink:jrGreen,1);
     P.box(x,1.137,-.791,.224,.091,.237,graphite);
     P.panel(x,1.137,-.915,.156,.058,ice);
   }
 }
 // Radio Kaikan and the arcade flank the station.
 for(const m of S){
   const hall=m>0,a=.416*m,H=hall?24.25:22.87;
   const c=hall?lemon:pink,v=hall?brass:scarlet;
   const place=site(b,a,29.984),{p,box,rod,panel}=place;
   box(0,H/2,2.066,11.756,H,3.649,blue,-1);
   for(let k=0;k<7;k++){
     const y=3.59+2.956*k;
     for(const s of S){
       box(s*5.824,y+1.452,1.151,.427,2.886,2.431,v);
       box(s*5.961,y+1.452,-.096,.069,2.886,.103,k%2?c:white,1);
     }
     box(0,y,.22,11.574,.143,1.013,alloy);
     box(0,y-.103,-.302,11.584,.052,.076,k%2?c:cyan,1);
   }
   for(const s of S){
     box(s*5.623,1.71,-.26,.387,3.41,1.214,ink);
     box(s*5.623,1.787,-.901,.107,3.37,.086,c,1);
   }
   windows(place,hall);
   // In the south exit sightline, the yellow ribbed board sits immediately
   // above the bilingual shop fascia. Keep the gantry clear of the name.
   const y=hall?4.778:4.544;
   box(0,3.074,-1.079,11.57,.788,2.019,graphite);
   L.face(p,0,3.079,-2.104,11.411,.715,entries[hall?1:0],1.17);
   box(0,2.654,-1.074,11.718,.094,2.078,alloy);
   box(0,2.601,-2.075,11.72,.044,.065,white,1);
   for(let i=-7;i<=7;i++)box(.745*i,2.567,-1.164,.178,.043,1.455,i%3?alloy:white,i%3?0:1);
   box(0,y,-1.016,11.736,y*2-6.83,2.203,hall?brass:scarlet);
   if(hall){
     L.face(p,0,y,-2.147,11.67,2.596,main,.986);
     for(const sign of [-1,1])box(0,y+sign*1.319,-2.184,11.83,.083,.147,graphite);
     if(!lite)for(let k=0;k<18;k++)box(.657*(k-8.5),3.331,-2.189,.108,.046,.142,white,1);
     for(const side of S){
       // Return the corrugated front around the corner.
       for(let k=0;k<10;k++)box(side*5.875,y,-2.071+k*.203,.067,2.61,.073,lemon,.81);
       box(side*5.86,y,-2.129,.052,2.642,.082,lemon,.9);
     }
     // Rolling bins and gift counters project out under the canopy.
     for(const x of [-4.117,1.879,3.99]){
       box(x,.521,-1.476,1.691,.827,.745,blue);
       box(x,.961,-1.48,1.742,.116,.782,ivory);
       box(x,.873,-1.864,1.673,.072,.047,white,1);
       for(let i=-3;i<=3;i++){
         const H=.102+.057*((i+5)%3);
         box(x+i*.228,1.02+H*.5,-1.389,.187,H,.459,electronic[(i+4)%6]);
         if(!lite)L.face(p,x+i*.228,1.02+H*.6,-1.636,.184,.058,toys[(i+3)%6],1.061);
       }
       for(const m of S){
         box(x+m*.729,.105,-1.62,.106,.166,.124,ink);
         if(!lite)box(x+m*.779,.508,-1.86,.042,.683,.043,alloy);
       }
     }
     // Directory panes are separate extrusions, recessed by one mullion.
     for(let i=0;i<9;i++)box(3.724-i*.937,6.246,-1.913,.108,.195,.371,alloy);
     box(0,6.14,-1.04,11.79,.091,2.306,graphite);
     box(0,6.12,-2.209,11.675,.045,.034,ivory,1);
   }else{
     L.face(p,0,y,-2.15,11.67,2.182,arcade,1.102);
     // Outside escape stairs run behind the lower directory on the inner bay.
     for(let k=0;k<2;k++){
       const y=10.98+k*.726,d=k===0?1:-1;
       box(4.907,y-.114,-.387,1.864,.087,.792,ivory);
       for(let n=-3;n<=3;n++){
         box(4.907+n*.247,y+.356+d*n*.101,-.587,.249,.079,.574,alloy);
       }
       rod([4.907-.806*d,y+.421,-.861],[4.907+.806*d,y+1.092,-.861],.032,white,1);
     }
     lip(place,5.713,11.953,2.211,1.151,scarlet,pink);
   }
   display(place,0,hall?8.543:8.105,-.726,7.554,4.25,hall?0:1,c);
   const X=4.888*m;
   box(X,13.32,-.759,1.655,13.801,.535,graphite);
   L.face(p,X,13.32,-1.046,1.443,13.558,hall?fin:redfin,1.17);
   for(const k of S)box(X+k*.821,13.32,-1.055,.046,13.79,.051,c,1);
   if(hall){
     box(-X,9.042,-.573,1.897,5.579,.643,graphite);
     L.face(p,-X,9.042,-.918,1.787,5.438,directory,1.212);
     for(const k of S)box(-X+k*.944,9.043,-.951,.051,5.551,.047,white,1);
   }else{
     for(let k=0;k<4;k++){
       const y=6.61+1.287*k;
       box(-X,y,-.529,1.765,1.217,.587,scarlet);
       L.face(p,-X,y,-.836,1.672,.897,floors[k],1.12);
     }
   }
   lip(place,12.477,11.975,.963,.756,alloy,c);
   display(place,-.797*m,15.497,-.951,9.602,5.401,hall?2:3,c);
   if(hall){
     box(-.805,19.74,-.466,9.713,2.479,.719,graphite);
     for(let j=0;j<8;j++){
       const x=-.805+(j-3.5)*1.18;
       box(x,19.74,-.83,1.127,2.209,.063,alloy,-4);
       box(x,19.146,-.906,1.16,.086,.158,ivory);
       if(j%3!==1)box(x,20.481,-.869,.873,.059,.079,ivory,1);
     }
     lip(place,21.117,11.993,1.093,.845,v,c);
     for(let j=0;j<3;j++){
       box(0,21.738+.846*j,-.08,8.993,.802,.542,ink);
       L.face(p,0,21.738+.846*j,-.364,8.811,.785,bands[j],1.145);
     }
     radioMast(b,a,31.843,H,14.1);
   }else{
     // The ninth feed sits entirely inside the arcade roofline.
     display(place,.797,20.616,-.947,6.934,3.901,8,cyan);
     for(const s of S){
       const x=.797+4.233*s;
       for(let k=0;k<4;k++){
         const y=19.12+.927*k;
         box(x,y,-.312,1.036,.872,.606,ivory);
         panel(x,y,-.63,.904,.694,k%2?sea:ice,-4);
       }
     }
   }
   lip(place,H,12.11,.857,.534,alloy,c);
 }
 for(const m of S){
   // Portrait-format towers frame the two ends of the main street.
   const T=site(b,.762*m,29.72),t=m>0?ice:magenta;
   T.box(0,9.78,1.635,6.687,19.562,3.096,blue,-1);
   // Arcade cabinets and transparent doors behind the portrait screens.
   for(let j=-2;j<=2;j++){
     T.panel(1.24*j,1.079,.062,1.152,1.988,j%2?ice:indigo,-4);
     T.box(1.24*j-.592,1.089,-.023,.056,2.101,.185,alloy);
     T.box(1.24*j,1.954,-.101,1.108,.041,.081,white,1);
     if(!j)continue;
     T.box(1.24*j,.543,-.234,.881,1.086,.71,ink);
     T.panel(1.24*j,.781,-.601,.715,.373,t);
     T.box(1.24*j,1.19,-.136,.846,.191,.628,alloy);
   }
   display(T,0,6.011,-.515,5.627,7.033,m>0?7:4,t);
   lip(T,2.221,6.73,1.112,.712,ink,t);
   for(const k of S)T.box(3.186*k,9.664,-.096,.074,18.524,.271,t,1);
   for(let j=0;j<4;j++){
     const y=12.68+j*1.913;
     T.box(0,y,-.152,5.694,1.43,.534,ink);
     if(m<0||j===3)L.face(T.p,0,y,-.433,5.451,1.301,floors[j],1.192);
     else L.face(T.p,0,y,-.433,5.451,1.301,bands[j],1.164);
   }
   const B=site(b,m*2.118,29.81);
   display(B,0,6.466,-.241,9.893,5.565,m>0?5:6,t);
   lip(B,3.368,10.771,.716,.512,alloy,t);
   for(const s of S){
     B.box(s*4.71,4.89,.12,.468,9.665,.776,blue);
     B.box(s*4.715,1.574,-.306,.161,3.094,.044,t,1);
     B.rod([s*4.71,6.231,.26],[s*4.71,9.112,5.492],.171,alloy);
   }
 }
 for(const i of [3,7,17,22]){
  // Capsule toy stands stay back of the curb, their displays have actual depth.
  const {box,panel,rod}=site(b,i*PI/12,27.37);
  for(let j=0;j<(lite?3:6);j++){
   const x=(j-2)*.704, col=[pink,cyan,gold][(j+i)%3];
   box(x,1.12,0,.685,2.16,.714,j%3?ivory:alloy);
   for(const y of [.578,1.646]){
    panel(x,y+.155,-.367,.611,.561,col,-4);
    box(x,y+.478,-.369,.615,.037,.057,col,1);
    box(x+.109,y-.305,-.386,.265,.112,.06,graphite);
    rod([x-.143,y-.261,-.353],[x-.143,y-.261,-.475],.091,alloy,0,7);
   }
  }
 }
}

export function eastWards(root,b,u,id,lite,led){
 if(id!=='akiba')return;
 const letters=boardShop(lite);
 electricTown(b,letters,lite,led);
 letters.finish(root,u);
}
