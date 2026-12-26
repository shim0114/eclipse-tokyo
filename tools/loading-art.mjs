// Render the little Tokyo Bay scene at build time. The game only has to move
// the already-painted layers, even while WebGL is compiling on the main thread.
import { deflateSync } from 'node:zlib';

function pixels(width, height) {
  const rows = Array.from({ length: height }, () => Array(width).fill(null));
  function dot(x,y,c) {
    x=Math.round(x); y=Math.round(y);
    if(x>=0 && x<width && y>=0 && y<height && c) rows[y][x]=c;
  }
  function box(x,y,w,h,c) {
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)dot(x+i,y+j,c);
  }
  function line(x,y,X,Y,c,w=1) {
    const d=Math.max(1,Math.abs(X-x),Math.abs(Y-y));
    for(let i=0;i<=d;i++)box(x+(X-x)*i/d,y+(Y-y)*i/d,w,w,c);
  }
  function stamp(x,y,art,pal) {
    art.forEach((r,j)=>[...r].forEach((k,i)=>dot(x+i,y+j,pal[k])));
  }
  return { rows, dot, box, line, stamp };
}

// Nine 48 x 36 cells. Feet under x=28. Two strides plus a landing pose.
const ink={
  k:'100d29', n:'272046', h:'453675', v:'7657bd', l:'b095ff', i:'f3edff',
  b:'66338d', p:'d274e1', r:'ff94cb', P:'ffdee3', d:'af575e', a:'f9a083',
  g:'ffca62', G:'fff3ac', s:'ffdbc4', f:'fff2df', m:'ed8d98', w:'ffffff',
  c:'75f2ff', t:'3e2a72', u:'a96aff', x:'deacff'
};
const hair=[
  '.......kkkkkkkk',
  '.....kklllllllvkk',
  '...kkvvvhhhhhhlvvk',
  '..kvhhhnnnnnhhhhhvk',
  '.kvhhnnnnnhhnnnhhhvk',
  '.khhhnnhhhhnnhnnnhhk',
  'kvhhlvhlilvhhvlhhvlvk',
  'khhnvhhhvhhhhhvhnhhhk',
  'khhnnhnhhnnhhnnhnnhhk',
  'khnnnhnhhnnhsnnhknnhk',
  'khnnhhnhknhaaknhsaknk',
  '.knnhvnhsksssskssssk',
  '.knhkvnhsfkkkffkfkkk',
  '..khnvnhfkwvkkfffkwk',
  '..knhvnhfkwuwkfffkwk',
  '...knvhhsfvlkffffvlk',
  '...khnvhsmmsfffffmmk',
  '....knvhhssfffddffk',
  '.....knvhkasssrmkk',
  '......knvk.kkikk',
  '.......kk',
];
const pin=[
  '.G...Prr',
  'ggP.Prp.',
  'gPrPpg..',
  '.gGwGPr.',
  'rrpGprP.',
  'P.g.Pp..',
  '..G.....',
];
const coat=[
  '.....kkiiikk',
  '....kivxgixik',
  '...kvhnwGvnhk',
  '..kwhknvinhvk',
  '..kihhgGgGgk',
  '.kllvvhuxphk',
  'kivwwivhiwwik',
  '.klilvhvilvk',
  '..kGgGgkkgk',
  '...kkkk',
];
function runner(frame) {
  const a=pixels(48,36), {dot,box,line,stamp}=a, done=frame===8;
  const bounce=done ? 0 : [0,1,0,-1][frame%4];
  const head=done ? -2 : 0;
  // Back hair bends away from the face. The violet tips follow the crown
  // with a delay so the locks rise as the boots hit the ground.
  for (let x=0;x<=22;x++) {
    const u=x/22, sway=Math.sin(u*4.7+frame*Math.PI/2);
    const y=Math.round(11+4*(1-u)+bounce*u+sway*1.5*(1-u)+(done?3:0));
    const top=y+Math.max(0,4-x), bottom=y+Math.min(11,Math.floor(.64*x)+1);
    for(let j=top;j<=bottom;j++) {
      const edge=j===top||j===bottom;
      dot(x+2,j,ink[edge?'k':j===top+1?'l':j===bottom-1?'v':x<5?'p':x<10?'v':j<top+4?'h':'n']);
    }
    if(x>4) dot(x+2,y+4+Math.round((1-u)*1.7),ink[x<8?'r':'v']);
    if(x>5) dot(x+2,bottom-2,ink[x<10?'l':'h']);
    if(x>3 && x<21)dot(x+2,bottom+1+(x<12 ? 1 : 0),ink[x<8?'p':'v']);
    if(x<11)dot(x+1,y-1+Math.round(1.5*Math.sin(x/4)),ink[x<5?'p':'v']);
  }
  // One full stride from heel strike to flight. The arm on that side
  // travels in opposition. Darker rear boot; bright rim on the front one.
  const leg=[[31,30,33,34],[28,31,27,34],[25,30,21,33],[23,29,18,29],
             [24,30,20,28],[27,31,24,33],[31,30,28,32],[32,28,34,31]];
  function boot(phase,front) {
    const [x,y,X,Y]=done?(front?[26,30,25,34]:[30,30,31,34]):leg[phase];
    const shade=front?ink.v:ink.h;
    line(27,25+bounce,x-1,y-1,ink.k,4);
    line(x-1,y-1,X-1,Y-1,ink.k,3);
    line(27,26+bounce,x,y,shade,2);
    line(x,y,X,Y,shade);
    box(X-1,Y,5,2,ink.k);box(X,Y,3,1,front?ink.l:ink.v);
    dot(x+1,y,front?ink.g:ink.v);
    if(front)dot(X+2,Y,ink.i);
  }
  boot((frame+4)%8,false);boot(frame%8,true);
  // Indigo sleeves, white cuffs and a gold sash.
  const swing=[-5,-4,0,4,6,4,0,-4,0][frame];
  const arm=(side)=>{
    const x=(side===1?28:32)+swing*side;
    const y=done?(side===1?24:21):24+bounce-Math.round(Math.abs(swing)*.55);
    const elbow=done?x-2:x-3;
    line(27,20+bounce,elbow,23+bounce,ink.k,4);
    line(28,21+bounce,elbow+1,24+bounce,side===1?ink.v:ink.h,2);
    line(elbow,23+bounce,x,y,ink.k,4);
    line(elbow+1,24+bounce,x+1,y+1,ink.i,2);
    box(x,y,4,4,ink.k);box(x+1,y+1,2,2,ink.s);
    if(side===1) {
      // Her photon katana points back along her path.
      const X=x-18, Y=y+7;
      line(X,Y,x-1,y+2,ink.b,3);line(X,Y,x-1,y+2,ink.u,2);
      line(X-1,Y+1,x,y+2,ink.w);line(x-2,y+2,x+5,y,ink.k,2);
      line(x-1,y,x,y+4,ink.g);dot(x-1,y+1,ink.G);
      dot(x+5,y,ink.g);box(x+1,y+1,2,2,ink.s);
    }
  };
  arm(-1);
  stamp(21,18+bounce,coat,ink);
  arm(1);
  stamp(19+head,1+bounce,hair,ink);
  stamp(18+head,6+bounce,pin,ink);
  dot(20+head,13+bounce,ink.g);
  box(19+head,14+bounce,2,2,ink.x);
  dot(20+head,16+bounce,ink.p);
  if(done) {
    box(26,13,6,4,ink.f);
    box(27,14,3,1,ink.k);dot(26,15,ink.k);dot(30,15,ink.k);
    stamp(38,5,['.rr.rr.','rPrrrrr','rrrrrrr','.rrrrr.','..rrr..','...r...'],ink);
  } else {
    // A tiny cloud of footfall sparks, moving backward between steps.
    const t=frame%4;
    for(const [x,y,c] of [[19,34,'i'],[14,33,'r'],[12,35,'l'],[9,35,'i']]){
      const xx=x-3*t;
      box(xx,y-(x%3)*t,t<2?3:1,1,ink[c]);
      if(x===14 && t<3)dot(xx+1,y-2*t-1,ink.P);
    }
  }
  // Cool rim against the dark rooftops.
  const silhouette=a.rows.map(row=>row.slice());
  for(let y=0;y<36;y++)for(let x=0;x<48;x++)if(silhouette[y][x]===ink.k){
    if(!silhouette[y-1]?.[x] && y<11)dot(x,y,ink.l);
    if(!silhouette[y][x+1] && y<23)dot(x,y,ink.x);
    if(!silhouette[y][x-1] && y>23)dot(x,y,ink.v);
  }
  return a.rows;
}

export function sprite(){
  const poses=Array.from({length:9},(_,f)=>runner(f));
  return poses[0].map((_,y)=>poses.flatMap(p=>p[y]));
}

// Tiny indexed, transparent PNGs. No external image decoder or extra request.
function uint(n){const b=Buffer.alloc(4); b.writeUInt32BE(n>>>0);return b}
function chunk(tag,data){
  const block=Buffer.concat([Buffer.from(tag),data]);
  let crc=-1;
  for(const byte of block){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  return Buffer.concat([uint(data.length),block,uint(~crc)]);
}
export function png(rows){
  const palette=[...new Set([null,...rows.flat()])];
  if(palette.length>256)throw Error('Too many colours');
  const lookup=new Map(palette.map((v,i)=>[v,i]));
  const raster=rows.map(row=>Buffer.from([0,...row.map(c=>lookup.get(c))]));
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([uint(rows[0].length),uint(rows.length),Buffer.from([8,3,0,0,0])])),
    chunk('PLTE',Buffer.from(palette.map(c=>c||'000000').join(''),'hex')),
    chunk('tRNS',Buffer.from([0])),
    chunk('IDAT',deflateSync(Buffer.concat(raster),{level:9})),chunk('IEND',Buffer.alloc(0))]);
}

// Lights on the bay. The horizon is row 100, leaving room for water below
// the progress track. A tighter skyline keeps both landmarks on phones.
export function bay(compact=false){
  const W=compact?360:820, H=168, mid=W/2;
  const a=pixels(W,H),{dot,box,line}=a;
  let s=24;
  const rnd=n=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return Math.floor(s*n/4294967296)};
  const pick=colors=>colors[rnd(colors.length)];
  const tower=mid+(compact?53:109), moon=tower+(compact?10:14);
  const moonY=compact?37:29, R=compact?16:21;
  for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){
    const dd=x*x+y*y;
    if(dd>R*R)continue;
    const shade=Math.floor((y+R)*6/(R*2+1));
    dot(moon+x,moonY+y,dd>(R-1)**2?'ffe7e5':['fff8e3','fff1e3','ffe8e5','ffdfdf','ffd3d9','ffc0d7'][shade]);
  }
  // Low cirrus in the moonlight.
  for(const [x0,y0,len] of [[-155,42,75],[-106,30,40],[-62,55,48],[123,42,78],[85,52,60],[159,29,46],[-235,36,65],[255,37,70]]){
    const x=mid+Math.round(x0*(compact?.55:1)), y=y0+(compact?9:0), w=Math.floor(len*(compact?.68:1));
    for(let i=0;i<14;i++){
      const dx=rnd(w)-Math.floor(w/2),h=rnd(4);
      const Y=y-h+Math.round(4*Math.abs(dx)/w);
      box(x+dx,Y,4+rnd(17),1,h<2?'bd76ae':'935eaa');
    }
    box(x-Math.floor(w/2)+1,y+3,Math.floor(w*.65),1,'fa9bb5');
    box(x+Math.floor(w/3),y+3,5,1,'ffafc6');
  }
  // Silhouettes, illuminated signs and roof antennas on three depth planes.
  function city(depth){
    const colors=[['8c569a','a164aa','8f58a4'],['473675','543d89','5c4487'],['181739','22204a','1e1941']][depth];
    const glass=[['d790b1','d48bb3'],['927ac9','c589cb','ef99c7'],['6557a7','9766bd','ed8ccb','9898ef','ffbbac']][depth];
    for(let x=-2;x<W;){
      const w=4+rnd(7+depth*4),h=8+rnd([27,34,23][depth]);
      const dist=Math.abs(x-mid);
      const y=Math.max(depth===2 && Math.abs(x+w/2-tower)<16?92:0,99-Math.floor(h*(dist<(compact?38:69)?.57:1))-(depth===0?3:0));
      const color=pick(colors);
      if(rnd(3)===1){
        box(x+1,y-2,w-3,3,color);
        line(x+3,y-2,x+3,y-6,color);
        if(depth!==0)dot(x+3,y-6,'ff87a8');
      }
      box(x,y,w,101-y,color);
      line(x,y,x+w-1,y,depth===2?'654c8b':'ae70a7');
      box(x+w-2,y+1,2,99-y,colors[0]);
      const tint=pick(glass), type=rnd(5);
      for(let j=y+2;j<98;j+=2){
        if(type===1&&rnd(3)>0)box(x+1,j,w-3,1,rnd(4)?colors[2]:tint);
        else for(let k=x+1;k<x+w-1;k+=2)if(rnd(10)<(depth===2?3:2))dot(k,j,rnd(4)?tint:pick(glass));
      }
      if(depth>0 && w>=8 && rnd(4)===0){
        box(x+1,y+2,2,6,tint);box(x+1,y+3,1,2,'ffe7df');dot(x+1,y+6,'ffe7df');
      }
      x+=w+rnd(3)-1;
    }
  }
  city(0);city(1);
  // Tokyo Tower. The decks, braces, and red and white antenna are all
  // on the same grid as the neighbouring buildings.
  const coral='fd756b', light='ffdbb1', shadow='932e66', white='fff2de';
  const mast=compact?25:14;
  const deck=mast+Math.round((100-mast)*.58);
  const top=mast+Math.round((100-mast)*.31);
  const radius=y=>1+Math.round(2*(y-top)/(deck-top)+Math.pow(Math.max(0,(y-deck)/(100-deck)),2)*14);
  for(let y=mast;y<top;y++)dot(tower,y,(y-mast)%6<3?coral:white);
  box(tower-1,mast+10,3,top-mast-10,coral);
  for(let y=mast+10;y<top;y+=5)box(tower-1,y,3,2,light);
  dot(tower,mast-1,white);
  for(let y=top;y<100;y++){
    const r=radius(y);
    for(const k of [-1,1]){
      dot(tower+k*(r+1),y,shadow);dot(tower+k*r,y,coral);dot(tower+k*(r-1),y,light);
      if(r>4)dot(tower+k*(r-2),y,coral);
    }
  }
  for(let y=top;y<95;){
    const r=radius(y), bottom=Math.min(99,y+(r>4?7:4)),end=radius(bottom);
    for(const side of [-1,1])line(tower+r*side,y,tower-end*side,bottom,coral);
    box(tower-r,y,r*2,1,light);y=bottom;
  }
  for(const [y,r] of [[top,3],[deck,6]]){
    box(tower-r,y,r*2+1,5,shadow);box(tower-r,y,r*2+1,1,white);
    box(tower-r,y+1,2*r+1,1,coral);
    box(tower-r+1,y+3,r*2-1,1,light);
    for(let i=-r+2;i<r;i+=3)dot(tower+i,y+3,shadow);
  }
  city(2);
  // Rainbow Bridge, with the lights tracing its suspension cables.
  const start=mid-(compact?75:139), span=compact?54:98;
  const road=94, rise=compact?24:30;
  const left=start-Math.floor(span*.5),right=start+span+Math.floor(span*.5);
  for(let i=left-start;i<=right-start;i++){
    const x=start+i, t=(i+span)%span/span;
    const height=road-rise+Math.round(4*t*(1-t)*(rise-5));
    if(i%5===0)line(x,height,x,road,'7865a7');
    dot(x,height,'b2a4e8');if(i%2===0)dot(x,height,'ffe4c8');
    if(i%21===0)box(x,road,3,6,'141130');
  }
  box(left,road-1,right-left,4,'131332');
  box(left,road-1,right-left,1,'ae8acf');
  for(let x=left;x<right;x+=3)dot(x,road-1,'ffe4c8');
  for(const x of [start,start+span]){
    for(const j of [-3,2]){
      box(x+j,road-rise-2,2,rise+9,'615995');
      box(x+j,road-rise-2,1,rise+5,'e9d1ff');
      dot(x+j,road-rise-3,'ff879c');
    }
    for(const y of [road-rise,road-rise+5,road-3])box(x-3,y,6,2,'b2a4e8');
  }
  box(0,99,W,1,'100f2d');
  for(let i=0;i<W;i+=2+rnd(4))dot(i,99,pick(['ffcb98','e58eca','cabafe']));
  // Reflections break into longer horizontal fragments toward the viewer.
  for(let y=100;y<H;y++){
    const d=y-100;
    box(0,y,W,1,['443775','362c66','292554','201c44','18153a','12122f','0e0e29','0c0b24','0b0b20'][Math.min(8,Math.floor(d/6))]);
    if(d>51)continue;
    for(let x=1;x<W-2;){
      const src=a.rows[99-rnd(5+d)][x];
      const lit=src && parseInt(src.slice(0,2),16)>135;
      const glint=lit && rnd(46)>d+7;
      const c=glint ? src : d<12?pick(['64508e','211e50','7661ac']):d<24?pick(['31275b','473876','191337']):'211b46';
      box(x,y,1+rnd(2+Math.floor(d/7)),1,c);
      x+=3+rnd(7+d);
    }
    if(d<30){
      const x=tower+rnd(8+d)-Math.floor(4+d/2);
      box(x,y,1+rnd(5),1,pick(d<14?['fe9c8d','ca5889','944f99']:['7b4379','aa547e']));
    }
  }
  return a.rows;
}

function starlight(){
  const stars=pixels(188,110);
  for(let i=0;i<150;i++){
    const x=(i*73+Math.floor(Math.sin(8*i)*23)+188)%188;
    const y=(i*137+Math.floor(Math.cos(i*i)*31)+110)%110;
    stars.dot(x,y,['e8c7ff','a293de','7366b1','695aae','b3bafc'][i%5]);
    if(i%19===0){
      stars.box(x-1,y,3,1,'988dc9');stars.box(x,y-1,1,3,'988dc9');stars.dot(x,y,'fff6e9');
    }
  }
  return stars.rows;
}

export function loadingStyles(css){
  for(const [id,art] of Object.entries({runner:sprite(),city:bay(),compact:bay(true),stars:starlight()})){
    css=css.replace('@'+id+'@',()=>`url("data:image/png;base64,${png(art).toString('base64')}")`);
  }
  return css;
}
