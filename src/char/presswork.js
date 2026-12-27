// The two pressings are evaluated by Blender. Their local mounts follow
// the same rig and share the same draw, material atlas and damage shader.
import {S,EM} from './mech_mat.js';
import parts from './presswork_data.js';

const slots=[S.ARMOR,S.ARMOR2,S.ARMOR3,S.GUN,S.FRAME,S.RUBBER,S.ARMOR2,S.GLOW,S.GLOW2,S.GLOW];
const finish=[100,100,100,100,100,100,101,103,102,102];
const buffers=[new WeakMap(),new WeakMap()];
function unpack(part,low){
 const cache=buffers[low&&part[3]?1:0];
 let data=cache.get(part);
 if(!data){
  const bytes=atob(part[4]);
  const raw=new Uint8Array(bytes.length);
  for(let i=0;i<bytes.length;i++)raw[i]=bytes.charCodeAt(i);
  const n=part[2],lodBytes=part[3];
  const full=new DataView(raw.buffer,0,bytes.length-lodBytes);
  data={view:full,n};
  if(low&&lodBytes){
   // The reduced mesh reuses the same limit positions. Only copy vertices
   // touched by its index buffer into the skinned draw.
   const map=new Int32Array(n).fill(-1),indices=new DataView(raw.buffer,full.byteLength);
   const packed=new Uint8Array(n*12+lodBytes);
   let used=0;
   for(let i=0;i<lodBytes;i+=2){
    const j=indices.getUint16(i,true);
    if(map[j]===-1){
     packed.set(raw.subarray(j*12,j*12+12),used*12);
     map[j]=used++;
    }
    indices.setUint16(i,map[j],true);
   }
   packed.set(raw.subarray(full.byteLength),used*12);
   data={view:new DataView(packed.buffer,0,used*12+lodBytes),n:used};
  }
  cache.set(part,data);
 }
 return data;
}

export function pressPart(k,type,mount){
 const list=parts[type]?.[mount];
 if(!list)return false;
 const low=globalThis.window?.__G?.qname==='low';
 const normal=new THREE.Matrix3().getNormalMatrix(k.m);
 const pos=new THREE.Vector3(),dir=new THREE.Vector3();
 const indices=k.indices??(k.indices=[]);
 for(let i=k.indexEnd??0;i<k.count;i++)indices.push(i);
 const flip=k.m.determinant()<0;
 for(const chunk of list){
  const [paired,detail]=chunk;
  if(detail&&low)continue;
  const {view:data,n}=unpack(chunk,low),seed=k.r();
  for(let side=1;side>=1-2*paired;side-=2){
   const base=k.count,reverse=flip!==(side<0);
   for(let j=0;j<n*12;j+=12){
    // Signed 1/30 mm, unit normal, optical coordinates and material.
    pos.set(side*data.getInt16(j,true),data.getInt16(j+2,true),data.getInt16(j+4,true))
       .multiplyScalar(1/30000).applyMatrix4(k.m);
    dir.set(side*data.getInt8(j+6),data.getInt8(j+7),data.getInt8(j+8)).applyNormalMatrix(normal);
    const material=data.getUint8(j+11),u=data.getUint8(j+9)/255;
    k.pos.push(pos.x,pos.y,pos.z);k.nrm.push(dir.x,dir.y,dir.z);
    k.am.push(slots[material],seed,mount==='driver'?EM.WEAPON:0,material===5?.54:1);
    k.af.push(side<0?1-u:u,data.getUint8(j+10)/255,110,finish[material]);
    k.bi.push(k._bone);
   }
   for(let j=n*12;j<data.byteLength;j+=6){
    const a=base+data.getUint16(j,true),b=base+data.getUint16(j+2,true),c=base+data.getUint16(j+4,true);
    indices.push(a,reverse?c:b,reverse?b:c);
   }
  }
 }
 k.indexEnd=k.count;
 return true;
}
