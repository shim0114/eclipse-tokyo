// Two short-lived sources are shared by wet stone, armour and characters.
// They accumulate while several sparks overlap, without a pass per light.
const slots=Array.from({length:2},()=>({
  anchor:new THREE.Vector4(), tint:new THREE.Vector3(),age:0,life:0,peak:0
}));
export const impacts={
  uStrikeLamp:{value:slots.map(s=>s.anchor)},
  uStrikeRGB:{value:slots.map(s=>s.tint)}
};
export function addStrikeLight(p,r,c,life){
  if(r<.61||!Number.isFinite(p.x+p.y+p.z))return;
  const k=Math.min(.82,.31*r);
  let a=slots[0].anchor.w<=slots[1].anchor.w?slots[0]:slots[1];
  for(const b of slots)if(b.anchor.w>0&&b.age<.052&&
    (b.anchor.x-p.x)**2+(b.anchor.y-p.y)**2+(b.anchor.z-p.z)**2<.74){a=b;break;}
  if(a.anchor.w>k*1.14)return;
  a.age=0;a.life=Math.min(.32,Math.max(.154,life*1.41));a.peak=k;
  a.anchor.set(p.x,p.y,p.z,k);
  const f=1/Math.max(1,c[0],c[1],c[2]);
  a.tint.set(Math.sqrt(Math.max(0,c[0]*f)),Math.sqrt(Math.max(0,c[1]*f)),Math.sqrt(Math.max(0,c[2]*f)));
}
export function stepStrikeLights(dt){
  for(const s of slots){
    if(!s.anchor.w)continue;
    s.age+=dt;
    const t=Math.min(1,s.age/s.life);
    s.anchor.w=s.peak*(1-t*t)*(1-t);
  }
}
export function clearStrikeLights(){for(const s of slots)s.anchor.w=0;}
export const strikeGLSL=`
uniform vec4 uStrikeLamp[2];
uniform vec3 uStrikeRGB[2];
vec3 impactReflection(vec3 point,vec3 normal,vec3 eye,float polish){
  vec3 l=vec3(0.);
  for(int i=0;i<2;i++){
    vec4 spot=uStrikeLamp[i];
    if(spot.w>0.){
      vec3 q=spot.xyz-point;
      float ds=dot(q,q);
      vec3 inc=q*inversesqrt(ds+.002);
      float gloss=max(0.,dot(reflect(-eye,normal),inc));
      float spec=gloss*gloss;spec*=spec;spec*=spec;spec*=spec;
      float nl=max(0.,dot(normal,inc));
      float falloff=spot.w*max(0.,1.-ds*.028)/(1.+ds*.57);
      l+=uStrikeRGB[i]*falloff*(.04+.44*nl+polish*(.52*spec+1.53*spec*spec*spec));
    }
  }
  return l;
}`;
