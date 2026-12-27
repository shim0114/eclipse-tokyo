// A stationary, cylindrical record of the visible architecture, built once
// alongside a district. RGB records radiance, A records local sky access.
// This is intentionally separate from the long, vertical light streaks baked
// for the road: a window should resolve the bars of the *opposite* building.
// One sampler, no extra render passes or scene reads while playing.
const tau=2*Math.PI, mast=42;
const cap=x=>Math.max(0,Math.min(1,x));
let fallback;
// Some courts take a cube capture while the far architecture is still being
// constructed. Give those draws an unoccluded, neutral fallback.
export function emptyDistrict(){
  if(!fallback){
    fallback=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat);
    fallback.needsUpdate=true;
  }
  return {value:fallback};
}
function skyAccess(depth,out,w,h) {
  // Concave corners and overhangs interrupt indirect light. Compare pairs of
  // horizon slopes: a tilted but planar wall shouldn't be shaded. Stop at a
  // discontinuity (a tower behind the eave across the street is no occluder).
  function slope(k,dx,dy){
    const a=depth[k]-depth[k+dx];
    return a/(dy+Math.abs(a))/(1.+.039*a*a);
  }
  const half=w<=512;
  for(let y=0;y<h;y++)for(let i=y*w,k=i;k<i+w;k++){
    const d=depth[k];
    if(d===Infinity){out[4*k+3]=255;continue;}
    const dx=Math.max(.08,d*tau/w),dy=mast/h;
    let horizon=0;
    for(let r=1;r<=(half?4:8);r*=2){
      const weight=1/(1+.17*r);
      if(k-i>=r&&k-i+r<w)horizon+=weight*cap(slope(k,-r,r*dx)+slope(k,r,r*dx));
      if(y>=r&&y+r<h)horizon+=weight*cap(1.25*slope(k,w*r,r*dy)+.52*slope(k,-w*r,r*dy));
    }
    out[4*k+3]=Math.round(255*(1-.79*cap(horizon*(half?.341:.275))));
  }
  // Penumbra covers a few texels. The depth field can be reused as
  // scratch space now; do not blur the colour of the reflected image.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=y*w+x;
    depth[k]=(2*out[4*k+3]+out[4*(y*w+((x+1)&(w-1)))+3]+out[4*(y*w+((x-1)&(w-1)))+3])*.25;
  }
  for(let k=w;k<w*(h-1);k++)out[4*k+3]=.25*(depth[k-w]+2*depth[k]+depth[k+w]);
}
// A low-pass sample of each screen's ink. Only the tint is needed here;
// playback stays on the GPU and does not invalidate the light bake.
function marqueeTint(uniforms){
  const canvas=document.createElement('canvas');
  canvas.width=96;canvas.height=54;
  const ctx=canvas.getContext('2d');
  for(const key of ['backdrop','product','copyMap']){
    ctx.drawImage(uniforms[key].value.image,0,0,96,54);
  }
  return ctx.getImageData(0,0,96,54).data;
}
export function bakeDistrict(root,lite){
  const w=lite?512:1024,h=w/4,scale=w/tau;
  const out=new Uint8ClampedArray(w*h*4),depth=new Float32Array(w*h).fill(Infinity);
  root.updateMatrixWorld(true);
  root.traverseVisible(obj=>{
    const g=obj.geometry,at=g?.attributes,indices=g?.index?.array;
    if(!indices||!obj.isMesh||obj.material.transparent||obj.userData.noProbe)return;
    const city=at.aTint?.array,kit=at.aMat?.array;
    const led=at.aSize?.itemSize===1&&obj.material.uniforms?.backdrop;
    if(!city&&!kit&&!led)return;
    const poster=led?marqueeTint(obj.material.uniforms):null;
    const uv=at.uv?.array;
    const castle=obj.name==='Mikage · orbital keep';
    const p=at.position.array,n=at.normal?.array;
    const col=city||at.aCol?.array;
    const M=obj.matrixWorld.elements;
    const coords=new Float32Array(p.length);
    for(let i=0;i<p.length;i+=3){
      const x=M[0]*p[i]+M[4]*p[i+1]+M[8]*p[i+2]+M[12];
      const y=M[1]*p[i]+M[5]*p[i+1]+M[9]*p[i+2]+M[13];
      const z=M[2]*p[i]+M[6]*p[i+1]+M[10]*p[i+2]+M[14];
      coords[i]=w*.5+scale*Math.atan2(x,z)-.5;
      coords[i+1]=y*h/mast-.5;
      coords[i+2]=Math.sqrt(x*x+z*z);
    }
    // Triangles are independent and use flat tints. Clip the seam by moving
    // the two other vertices to their nearest turn around vertex 0.
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
      const ay=coords[a+1],by=coords[b+1],cy=coords[c+1];
      let y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)));
      const y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
      if(y0>y1)continue;
      const ar=coords[a+2],br=coords[b+2],cr=coords[c+2];
      if(Math.min(ar,br,cr)<11||Math.min(ar,br,cr)>108)continue;
      const ax=coords[a],bx=coords[b]-w*Math.round((coords[b]-ax)/w),cx=coords[c]-w*Math.round((coords[c]-ax)/w);
      const x0=Math.ceil(Math.min(ax,bx,cx)),x1=Math.floor(Math.max(ax,bx,cx));
      if(x0>x1||x1-x0>w*.34)continue;
      const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
      if(Math.abs(det)<.025)continue;
      const du=(cy-ay)/det,dv=(ay-by)/det;
      const idx=indices[i]*4,ci=city?idx:a;
      const m=city?city[idx+3]:0;
      if(!castle&&(m===-9||m===-8||m===-2||m===-3))continue;
      const windows=!castle&&m===-1;
      const lamp=led||(!castle&&(m>0||m===-5||m===-6||m<=-10||m===-4))
        ||(castle&&(m===1||m===4));
      const up=n?Math.abs(n[a+1]):0;
      const intensity=lamp?.94:kit?.235+Math.min(1,kit[idx+2])*.77:.245+.22*up;
      const gain=202*intensity*Math.min(1.,1.47-ar*.012);
      const channel=led?at.aSize.array[indices[i]]:0;
      const rr=led?0:gain*col[ci],gg=led?0:gain*col[ci+1],bb=led?0:gain*col[ci+2];
      for(let y=y0;y<=y1;y++){
        let u=du*(x0-ax)-(cx-ax)/det*(y-ay),v=dv*(x0-ax)+(bx-ax)/det*(y-ay);
        for(let x=x0;x<=x1;x++,u+=du,v+=dv){
          if(u<-.0001||v<-.0001||u+v>1.0001)continue;
          const j=y*w+(x&(w-1));
          const d=ar+u*(br-ar)+v*(cr-ar);
          if(d>depth[j])continue;
          depth[j]=d;
          if(poster){
            const i0=indices[i]*2,i1=indices[i+1]*2,i2=indices[i+2]*2;
            const s=uv[i0]*(1-u-v)+uv[i1]*u+uv[i2]*v;
            const t=uv[i0+1]*(1-u-v)+uv[i1+1]*u+uv[i2+1]*v;
            const xx=channel%3*32+Math.round(cap(s)*31);
            const yy=Math.floor(channel/3)*18+Math.round(cap(1-t)*17);
            const k=4*(xx+yy*96);
            out[4*j]=poster[k]*1.31;out[4*j+1]=poster[k+1]*1.31;out[4*j+2]=poster[k+2]*1.31;
            continue;
          }
          let light=1;
          if(windows){
            const bay=(x*1024/w)|0,row=(y*256/h)|0;
            const suite=(Math.imul((bay/11|0)+203*(row/18|0),49297)>>>4)&15;
            if(suite>8&&bay%11>1&&row%18>4)light=4+.5*(suite-8);
          }
          out[4*j]=rr*light;out[4*j+1]=gg*light;out[4*j+2]=bb*light;
        }
      }
    }
  });
  skyAccess(depth,out,w,h);
  const map=new THREE.DataTexture(new Uint8Array(out.buffer),w,h,THREE.RGBAFormat);
  map.wrapS=THREE.RepeatWrapping;map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  map.name='Perimeter radiance and sky access';
  const slot={value:map};
  root.traverse(o=>{
    if(o.material?.uniforms?.tDistrict)o.material.uniforms.tDistrict=slot;
  });
  return slot;
}

export const districtGLSL=/*glsl*/`
uniform sampler2D tDistrict;
vec2 districtUV(vec3 p){
 return vec2(.5+atan(p.x,p.z+.000001)*.159154943,p.y/42.);
}
float skyAccess(vec3 p){
 vec2 st=districtUV(p);
 float mask=1.-smoothstep(34.,42.,p.y);
 mask*=1.-smoothstep(44.,70.,length(p.xz));
 return mix(1.,texture2D(tDistrict,st,1.42).a,mask);
}
// Parallax-correct the opposed wall. Below the horizon pick up a much
// softer, broken image through the wet pavement. A material's roughness
// sets the mip footprint independently of the camera's derivatives.
vec3 districtReflection(vec3 p,vec3 r,float rough){
 float q=max(.0001,dot(r.xz,r.xz)),a=dot(p.xz,r.xz);
 float r2=dot(p.xz,p.xz);
 float h=max(30.,sqrt(r2)+.65);
 float t=(sqrt(max(.0001,a*a+q*(h*h-r2)))-a)/q;
 vec3 hit=p+r*t;
 float below=1.-smoothstep(-1.,2.,hit.y);
 hit.y=abs(hit.y);
 float fade=1.-smoothstep(29.,42.,hit.y);
 float mip=.29+rough*(4.21+rough*1.72)+below*1.14;
 vec4 probe=texture2D(tDistrict,districtUV(hit),mip);
 return probe.rgb*(1.22+.84*probe.rgb)*(.36+.64*probe.a)*fade*(1.-.539*below);
}
// Variance along each projected normal axis widens very fine specular
// lobes at a distance. This prevents bright ridges from blinking on turns.
float surfaceRoughness(vec3 n,float r){
 vec3 a=dFdx(n),b=dFdy(n);
 float variance=min(.112,.157*(dot(a,a)+dot(b,b)));
 return sqrt(r*r+variance);
}
`;
