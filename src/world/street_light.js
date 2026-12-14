// A small cylindrical probe of the actual luminous architecture. Its vertical
// blur is the reflection lobe of wet, uneven pavement. Project from the eye
// through the floor, not from the centre of the arena, for lateral parallax.
import {fbmRect} from './realtex.js';
import {rng} from './common.js';
const tau=Math.PI*2;
function map(data,w,h,wrap){
  const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);
  t.wrapS=THREE.RepeatWrapping;
  if(wrap)t.wrapT=THREE.RepeatWrapping;
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;return t;
}
// Packed fine aggregate, long undulations, roughness and transverse scratches.
// Two differently oriented samples keep the wet patches from visibly tiling.
export function roadMaterial(){
  const n=256,random=rng(1017),data=new Uint8Array(n*n*4);
  const crags=fbmRect(n,n,24,24,4,89,.71),pool=fbmRect(n,n,6,6,5,925,.62);
  const lines=fbmRect(n,n,11,138,1,53);
  for(let i=0;i<n*n;i++){
    data[i*4]=random()*255;
    data[i*4+1]=pool[i]*255;
    data[i*4+2]=crags[i]*255;
    data[i*4+3]=lines[i]*255;
  }
  return map(data,n,n,true);
}
export function lightProbe(root,ward){
  const w=512,h=64,span=ward===5?20:ward===0?32:28;
  const raw=new Float32Array(w*h*4),buffer=new Float32Array(raw.length);
  // Contacts use the spare channel in polar coordinates, from r=13..45 m.
  const ground=new Float32Array(w*h);
  function contact(x,z){
    const d=x*x+z*z;
    if(d<169||d>=2025)return;
    const v=Math.floor((Math.sqrt(d)-13)*2);
    const u=(w*.5+Math.atan2(x,z)*w/tau)&511;
    ground[v*w+u]=1;
  }
  const write=(x,y,z,r,g,b,gain)=>{
    const d2=x*x+z*z;
    if(y<.1||d2<169||d2>13225)return;
    const scale=span/Math.sqrt(d2),v=Math.floor(2*y*scale);
    if(v>=h)return;
    const u=(w*.5+Math.atan2(x,z)*w/tau)&511,base=4*(v*w+u);
    const f=gain*Math.min(1,scale);
    raw[base]=Math.max(raw[base],r*f);raw[base+1]=Math.max(raw[base+1],g*f);
    raw[base+2]=Math.max(raw[base+2],b*f);
  };
  // Only the static, world-space batches use aTint. The city has tens of
  // thousands of panes; sample a bounded number, not every tessellation.
  for(const obj of root.children){
    const attrs=obj.geometry?.attributes,col=attrs?.aTint;
    if(!col)continue;
    const c=col.array,p=attrs.position.array,n=col.count;
    const stride=Math.max(3,Math.ceil(n/24000)|1);
    for(let i=0;i<n;i+=stride){
      const k=i*4,emit=c[k+3];
      if(p[3*i+1]<.24&&p[3*i+1]>-.44)contact(p[3*i],p[3*i+2]);
      if(emit<=0&&emit!==-6&&emit!==-5)continue;
      write(p[3*i],p[3*i+1],p[3*i+2],c[k],c[k+1],c[k+2],1.4);
    }
  }
  // The animated screens and paper lanterns are separate meshes. Bake
  // their average bounce, leaving their animation to the planar pass.
  const accents=[
    [[-.155,8,1,.24,.09],[.175,3,.53,.82,1],[-.39,4,1,.43,.2],[.67,3,1,.85,.48]],
    [[-.44,9,.32,.62,1],[.31,7,1,.11,.31],[-.131,4,.88,.27,.62],[.029,2,.16,.66,.83]],
    [[-.56,8,1,.095,.42],[.45,8,.98,.54,.085],[-.18,6,.09,.72,1],[.135,5,.56,.25,.98]],
    [[0,3.3,1,.116,.04],[.278,2,1,.41,.092],[-.278,2,1,.41,.092]],
    [[.163,7,1,.21,.053],[-.163,7,1,.21,.053],[0,10,.96,.48,.146]],
    [[0,7,.21,.57,1],[.56,4,.53,.22,1],[-.56,4,.41,.23,1]]
  ][ward] || [];
  for(const [a,y,r,g,b] of accents)for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++){
    const t=a+j*.01227;
    write(span*Math.sin(t),y+k*.5,span*Math.cos(t),r,g,b,1.8-.085*(Math.abs(j)+Math.abs(k)));
  }
  // Two box filters form a soft triangular kernel without a per-pixel
  // blur at runtime. The long axis is elevation, preserving narrow strips.
  function blur(a,b,vertical,radius){
    const count=vertical?w:h,len=vertical?h:w,step=vertical?4*w:4;
    for(let j=0;j<count;j++)for(let k=0;k<3;k++){
      const off=(vertical?4*j:4*w*j)+k;
      const index=t=>off+step*(vertical?Math.min(len-1,Math.max(0,t)):(t+len)%len);
      let sum=0;
      for(let i=-radius;i<=radius;i++)sum+=a[index(i)];
      for(let i=0;i<len;i++){
        b[off+i*step]=sum/(radius*2+1);sum+=a[index(i+radius+1)]-a[index(i-radius)];
      }
    }
  }
  blur(raw,buffer,true,6);blur(buffer,raw,true,7);
  blur(raw,buffer,false,1);blur(buffer,raw,false,2);
  const out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=i%4===3?255:Math.max(0,Math.min(255,raw[i]*282));
  for(let i=0;i<ground.length;i++){
    const l=i%w===0?i+w-1:i-1,r=i%w===w-1?i+1-w:i+1;
    const side=.45*(ground[l]+ground[r])+.25*((ground[i-w]||0)+(ground[i+w]||0));
    out[i*4+3]=Math.round(255*Math.min(1,ground[i]*.77+side));
  }
  return map(out,w,h,false);
}
