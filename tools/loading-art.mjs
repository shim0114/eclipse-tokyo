// Inaba's boot animation is independent of the 3D renderer. Keep the shapes
// and colours in step with src/char/companion.js. One strip, no extra fetch.
import { deflateSync } from 'node:zlib';

const palette = {
  w:'ffffff', l:'f3f1ff', v:'d4cafa', s:'9b93de',
  a:'413466', d:'221c41', n:'15142e',
  c:'7af4ff', i:'ddffff', u:'62c7fa',
  p:'ffa2cc', h:'ffd3df', r:'ea679d', g:'ffbb58', y:'fff3ae'
};

const side = [
  '........vvvv',  // top of the white shell
  '.....vllwwww',
  '....lwwwwwww',
  '...lwwwwlvvv',
  '..lwwwvsaadd',
  '.vlwvsadnnnn',
  '.lwvsdnnnnnn',
  'vlvsdnnnnnnn',
  'vlvsdnnnnnnn',
  'vlvsdnnnnnnn',
  'vlvsdnnnnnnn',
  'svvsdnnnnnnn',
  '.svvsdnnnnnn',
  '.svvvasddnnn',
  '..svllvsaaaa',
  '...svllllllv',
  '.....ssvvvvv',
  '........ssss'
];
const ear = [
  '..vv..',
  '.lwwv.',
  'vwwwwv',
  'lwphwl',
  'lwppwl',
  'lwppwl',
  'lwppwl',
  'lwrpwl',
  'lwrpwl',
  'vwrpwv',
  'vwlrlv',
  '.vllv.',
  '.vllv.',
  '.gyyg.',
  '.sggs.'
];

function inaba(frame) {
  const arrived=frame===12;
  const rows=Array.from({length:40},()=>Array(40).fill(null));
  const lift=[0,-1,-2,-2,-2,-1,0,1,2,2,2,1,-1][frame];
  function dot(x,y,c){
    if(palette[c])rows[y+lift][x]=palette[c];
  }
  function stamp(x,y,art,mirror=false){
    art.forEach((row,j)=>[...row].forEach((c,i)=>{
      dot(x+i,y+j,c);
      if(mirror)dot(39-x-i,y+j,c);
    }));
  }

  // The ears and little fins trail the upward and downward motion.
  const bend=[3,4,5,5,4,3,2,1,1,1,2,2,1][frame];
  const drop=Math.floor((bend-1)/2);
  ear.forEach((row,j)=>{
    const lean=Math.round(bend*(1-j/14)**1.4);
    stamp(11-lean,2+j+Math.round(drop*(1-j/14)),[row],true);
  });
  const fin=[1,0,-1,-1,-1,0,1,2,2,2,2,1,-2][frame];
  stamp(3,26+fin,['..vvvll','.lwwwww','lwwwwvl','vlwwlvs','.vvvss.'],true);
  stamp(8,15,side,true);
  stamp(7,20,['.g.','gyg','gyg','.g.'],true);
  stamp(18,14,['.gg.','gyyg','gyyg','.gg.']);

  // The lights in the faceplate stay readable at two screen pixels per dot.
  const eye=['.i.','ici','ccc','ccc','.u.'];
  const shut=['.ccc.','c...c'];
  if(arrived || frame===7) stamp(13,23,shut);
  else stamp(14,21,eye);
  if(frame===7) stamp(22,23,shut);
  else stamp(23,21,eye);
  stamp(12,26,['ppp'],true);
  stamp(18,25,['p..p','.pp.']);

  // Three broken arcs chase each other underneath the drone.
  const arc=[[0,0],[1,0],[2,0],[3,0],[4,0],[5,1],[6,1],[7,1],[8,2],[9,2],[9,3],[8,3],[7,4],[6,4],[5,4],[4,4],[3,4],[2,4],[1,4],[0,4]];
  const ring=arc.concat(arc.map(([x,y])=>[-1-x,4-y]));
  ring.forEach(([x,y],i)=>{
    const k=(i+frame*2)%13;
    if(k<10)dot(20+x,33+y,k===0?'i':y<2?'u':'c');
  });
  if(arrived)stamp(31,9,['.pp.pp.','phppppp','ppppppp','.ppppp.','..ppp..','...r...']);
  return rows;
}

export function sprite(){
  const poses=Array.from({length:13},(_,f)=>inaba(f));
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

export function loadingStyles(css){
  return css.replace('@inaba@',()=>`url("data:image/png;base64,${png(sprite()).toString('base64')}")`);
}
