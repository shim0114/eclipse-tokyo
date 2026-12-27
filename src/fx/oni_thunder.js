// 鬼灯 — an incandescent rim travels at the actual shockwave radius.
// A single additive draw also carries the rising cinders and braided arcs.
const TAU=Math.PI*2, N=96, ROWS=26;
const vs=`
attribute vec4 aLight;
varying vec2 v;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  vec2 dir=vec2(cos(aLight.y),sin(aLight.y));
  p.xy+=aLight.x*dir*aLight.z;
  v=vec2(aLight.x,aLight.w);
  gl_Position=projectionMatrix*p;
}`;
const fs=`
varying vec2 v;
void main(){
 float x=abs(v.x), halo=1.-x;
 vec3 flame=vec3(1.73,.141,.033)*halo*halo + vec3(1.64,.98,.24)*exp2(-x*11.);
 gl_FragColor=vec4(flame*v.y,1.);
}`;
export class OniThunder {
 constructor(b){
   this.b=b; this.pulses=[]; this.charge=0;
   const geo=new THREE.BufferGeometry(),ix=[];
   for(let i=0;i<ROWS;i++)for(let j=0;j<N;j++){
     const k=2*(i*(N+1)+j);ix.push(k,k+1,k+2,k+1,k+2,k+3);
   }
   const attr=(name,w)=>{
     const a=new THREE.BufferAttribute(new Float32Array(2*ROWS*(N+1)*w),w);
     geo.setAttribute(name,a.setUsage(THREE.DynamicDrawUsage));return a;
   };
   this.pos=attr('position',3);this.light=attr('aLight',4);
   geo.setIndex(ix);
   const mat=new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:fs,transparent:true,
     depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
   this.mesh=new THREE.Mesh(geo,mat);
   this.mesh.frustumCulled=false; this.mesh.renderOrder=5; this.mesh.visible=false;
   b.G.scene.add(this.mesh);
 }
 strike(x,z,k){
   if(this.pulses.length>=6)this.pulses.shift();
   this.pulses.push({x,z,k,t:this.b.clock});
 }
 point(i,x,y,z,ang,w,p){
   const k=2*(this.count*(N+1)+i);
   this.pos.setXYZ(k,x,y,z);this.pos.setXYZ(k+1,x,y,z);
   this.light.setXYZW(k,-1,ang,w,p);this.light.setXYZW(k+1,1,ang,w,p);
 }
 update(dt){
   const b=this.b,t=b.clock,y=b.G.stage.groundY+.075;
   const {sin,cos}=Math;
   this.count=0;
   for(const r of b.rings){
     if(this.count>ROWS-3)break;
     const R=b.ringR(r);
     for(let n=0;n<2;n++){
       for(let i=0;i<=N;i++){
         const a=TAU*i/N, ph=a*(n?11:7)+n*1.5+t*(n?-9:6), h=.5+.5*sin(ph);
         const d=R-n*.11*(1-h);
         this.point(i,r.x+sin(a)*d,y+.016+(n?.146:.052)*h*h,r.z+cos(a)*d,
            1.57,.051+.086*h,(n?.48:.84)*(.51+.49*h));
       }
       this.count++;
     }
   }
   // Corkscrews rake out of each impact site, then fade from the tail.
   for(let j=this.pulses.length-1;j>=0;j--){
      const p=this.pulses[j],age=(t-p.t)/.59;
      if(age>=1){this.pulses.splice(j,1);continue;}
      if(this.count>ROWS-4)continue;
      for(let n=0;n<3;n++){
        for(let i=0;i<=N;i++){
          const u=i/N, h=sin(Math.PI*u), a=TAU*(n/3+u*.48+age*.5);
          const d=(.21+Math.sqrt(age)*1.69)*(.63+.47*u)*p.k;
          const z=p.z+cos(a)*d;
          this.point(i,p.x+sin(a)*d,y+p.k*(age*(2.6-age)+.13*h)*u,z,
             1.45+.51*sin(a),(.047+.118*h)*p.k,1.17*h*(1-age)**2);
        }
        this.count++;
      }
   }
   const target=b.swing||b.state==='rush'?1:b.state.endsWith('Wind')?Math.min(1,b.t/b.windDur)*.79:0;
   this.charge+=(target-this.charge)*(1-Math.exp(-18*dt));
   if(this.charge>.03&&this.count<=ROWS-2){
     const a=b.cb,c=b.ct;
     for(let n=0;n<2;n++){
       for(let i=0;i<=N;i++){
         const u=i/N, ph=u*13.8+t*16+n*Math.PI, h=sin(Math.PI*u);
         const off=.145*h*(1+.24*sin(i*1.38+t*42));
         this.point(i,a.x+(c.x-a.x)*u+cos(ph)*off,a.y+(c.y-a.y)*u+sin(ph)*off,
           a.z+(c.z-a.z)*u+sin(ph*1.3)*off,ph*.34,.035+.042*h,h*this.charge*.98);
       }
       this.count++;
     }
   }
   this.mesh.visible=this.count>0&&b.h.group.visible&&b.alive;
   if(this.mesh.visible){
     this.pos.needsUpdate=this.light.needsUpdate=true;
     this.mesh.geometry.setDrawRange(0,this.count*N*6);
   }
 }
 clear(){this.pulses.length=0;this.charge=0;this.mesh.visible=false;}
 dispose(){this.mesh.parent?.remove(this.mesh);this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
