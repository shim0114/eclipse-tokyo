// A pair of translucent draws shared by every form of a knight. Ribbons are
// swept along the animated bones in world space, including the simulated hair.
// The hand positions also light the cloth and metal from the inside of a turn.
const V=(...p)=>new THREE.Vector3(...p), TAU=2*Math.PI;
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=sat(x);return x*x*(3-2*x)};
const pulse=(x,w)=>Math.exp(-(x*x)/(w*w));
const seeds={
  scarlet:[[1.89,.145,.426],[2.02,.892,.432],.34,0],
  water:[[.116,1.237,1.68],[.698,1.968,1.453],.40,1],
  power:[[.741,.168,2.13],[1.779,.774,2.05],.28,2],
  astral:[[1.91,1.019,.327],[1.025,.77,2.12],.24,3],
  eclipse:[[1.893,.166,.16],[2.31,1.13,.415],.31,4]
};
const shade=`
uniform vec3 uKLeft,uKRight,uKColor;
uniform vec4 uKLight;
float knightGlint(vec3 center,vec3 normal,vec3 eye){
 vec3 v=center-vW;
 float d=dot(v,v);
 vec3 dir=v*inversesqrt(.001+d);
 float h=clamp(dot(normal,normalize(eye+dir)),0.,1.);
 return (.116+.314*max(0.,dot(normal,dir))+.418*pow(h,24.))/(1.+11.*d);
}
`;
const reflect=`
 if(max(uKLight.x,uKLight.z)>.0001){
   float falloff=1.-clamp(abs(dot(V,N)),0.,1.);
   float specular=knightGlint(uKLeft,N,V)+knightGlint(uKRight,N,V);
   float level=vW.y-uKLight.y;
   float band=abs(level-uKLight.w+.034*sin(14.*level+vW.x*6.+vW.z*3.));
   float sweep=(.39*exp(-band*7.)+.557*exp(-band*52.))*uKLight.z;
   float weight=mix(1.,.27,clamp(s.skin,0.,1.));
   col+=uKColor*weight*(uKLight.x*(specular+.192*falloff*falloff)+sweep*(.41+.71*falloff));
 }
`;
// Suppress transparent light passing directly between the animated eyes and
// the camera. Skin, hair and background are still occluded by ordinary depth.
const common=`
 uniform vec3 uKFace,uKColor,uKGold;
 uniform vec4 uKStage;
 varying vec2 vST;
 varying vec3 vK;
 float portrait(vec3 pos) {
   vec3 face=(viewMatrix*vec4(uKFace,1.)).xyz;
   return smoothstep(.113,.205,length(pos.xy-face.xy*pos.z/min(-.04,face.z)));
 }
`;
const silkVert=common+`
 attribute vec3 aTangent;attribute vec4 aRibbon;
 void main(){
   vec3 pos=(viewMatrix*vec4(position,1.)).xyz;
   vec3 T=mat3(viewMatrix)*aTangent;
   vec2 dir=vec2(-T.y,T.x);
   dir*=inversesqrt(dot(dir,dir)+1.e-8);
   pos.xy+=dir*uv.y*aRibbon.x;
   vK=vec3(portrait(pos)*aRibbon.y,aRibbon.zw);
   vST=uv;
   gl_Position=projectionMatrix*vec4(pos,1.);
 }
`;
const silkFrag=common+`
 void main(){
   float k=clamp(1.-abs(vST.y),0.,1.);
   float filament=pow(k,9.);
   float glow=pow(k,2.);
   float s=sin(3.14159*vST.x);
   float wave=.5+.5*sin(vST.x*8.4-uKStage.x*5.9+vK.z);
   float spoke=pow(wave,13.);
   float wet=exp(-abs(vST.y-.41+.152*wave)*28.);
   vec3 c=mix(uKColor,uKGold,vK.y);
   vec3 light=c*(.27*glow+.248*wet)+mix(c,vec3(1.75,1.47,1.51),.46)*filament*(.90+spoke);
   gl_FragColor=vec4(light*sqrt(max(0.,s)),vK.x*(.667+.329*wave));
 }
`;
const fleckVert=common+`
 attribute vec4 aDust;
 void main(){
   vec3 p=(viewMatrix*vec4(position,1.)).xyz;
   vec2 q=uv*vec2(.76,1.);
   float c=cos(aDust.z),s=sin(aDust.z);
   p.xy+=aDust.x*mat2(c,s,-s,c)*q;
   vK=vec3(portrait(p)*aDust.y,aDust.w,0.);
   vST=uv;gl_Position=projectionMatrix*vec4(p,1.);
 }
`;
const fleckFrag=common+`
 void main(){
   vec2 q=vST;
   float r=length(q);
   float core=exp(-7.7*r);
   float shape;
   if(uKStage.w<.5){
     // A petal with a shallow notch between the two halves of its lip.
     vec2 p=vec2(q.x*1.51,q.y+.148*exp(-abs(q.x)*17.));
     shape=1.-smoothstep(.505,.764,length(p)-.3*q.y);
   }else if(uKStage.w<1.5){
     float rho=length(q*vec2(1.43,1.)*(1.+.36*q.y));
     shape=.58*exp(-abs(rho-.55)*15.)+exp(-14.*rho*rho);
   }else if(uKStage.w<2.5)shape=1.-smoothstep(.43,.66,abs(q.x)*1.86+abs(q.y)*.70);
   else if(uKStage.w<3.5)shape=exp(-26.*abs(q.x*q.y))*max(0.,1.-r);
   else shape=1.-smoothstep(.56,.70,length(vec2(q.x*3.+q.y*q.y+.24*q.y,q.y)));
   vec3 hue=mix(uKColor,uKGold,vK.y);
   gl_FragColor=vec4(hue*(shape+.14*exp(-3.*r))+(hue+.841)*core,vK.x);
 }
`;

function reflective(set,uniforms) {
 const m=set?.main;
 if(!m?.fragmentShader?.includes('col = dissolveEdge(col);') || m.uniforms.uKLight || m.uniforms.uFaceManual)return;
 for(const name of ['uKLeft','uKRight','uKColor','uKLight'])m.uniforms[name]=uniforms[name];
 m.fragmentShader=m.fragmentShader.replace('void main(){',shade+'\nvoid main(){')
   .replace('col = dissolveEdge(col);',reflect+'\n  col = dissolveEdge(col);');
 m.needsUpdate=true;
}
function layer(root,uniforms,n,segments,vertexShader,fragmentShader){
 const count=segments?n*(segments+1)*2:n*4, geo=new THREE.BufferGeometry(),ix=[];
 const attr=(name,w)=>{const a=new THREE.BufferAttribute(new Float32Array(count*w),w);geo.setAttribute(name,a.setUsage(THREE.DynamicDrawUsage));return a};
 const pos=attr('position',3),data=attr(segments?'aRibbon':'aDust',4),tan=segments?attr('aTangent',3):null,uv=attr('uv',2);
 for(let i=0;i<n;i++)for(let j=0;j<=(segments||1);j++){
   const k=2*(i*((segments||1)+1)+j),u=segments?j/segments:j*2-1;
   uv.setXY(k,u,-1);uv.setXY(k+1,u,1);
   if(j)ix.push(k-2,k-1,k,k,k-1,k+1);
 }
 geo.setIndex(ix);
 const mat=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
 const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=segments?5:6;
 root.add(mesh);
 return {pos,data,tan,geo,mat,mesh,n,segments};
}
const uniform=value=>({value});
export class KnightAura{
 constructor(b){
   this.b=b;
   const [color,gold,hz,index]=seeds[b.forms?.kind]||seeds.eclipse;
   this.hz=hz;this.index=index;
   this.root=new THREE.Group();this.root.name='knight-aura';this.root.userData.visualOnly=true;b.G.scene.add(this.root);
   this.points={};
   for(const name of ['hips','chest','head','uarmL','uarmR','farmL','farmR','handL','handR'])this.points[name]=V();
   this.u={uKColor:uniform(V(...color)),uKGold:uniform(V(...gold)),uKStage:uniform(new THREE.Vector4()),
      uKLight:uniform(new THREE.Vector4()),uKFace:uniform(V()),uKLeft:uniform(this.points.handL),uKRight:uniform(this.points.handR)};
   const sets=[...b.h.sets,...(b.forms?.sets.values()||[])];
   for(const set of sets)if(set!==b.h.head.set)reflective(set,this.u);
   const low=b.G.qname==='low';
   this.silk=layer(this.root,this.u,18,low?19:34,silkVert,silkFrag);
   this.dust=layer(this.root,this.u,low?48:108,0,fleckVert,fleckFrag);
   this.strands=(b.h.hair?.strands||[]).slice().sort((a,b)=>b.n-a.n).slice(0,6);
   this.center=V();this.X=V();this.Z=V();this.v=V();
   this.clock=0;this.age=100;this.phase=0;this.strength=0;this.speed=0;
   this.lastL=V();this.lastR=V();this.had=false;
 }
 update(dt){
   const b=this.b,h=b.h,u=this.u,P=this.points,phase=b.forms?.phase??b.phase;
   dt=Math.max(0,Math.min(dt||0,.10));
   this.clock+=dt;
   if(phase>this.phase){this.age=0;}
   this.phase=phase;
   const changing=b.state==='phase'||b.state==='clash';
   const seen=h.group.visible&&b.alive&&!b.dragonActive;
   const preparing=changing&&(b.forms?b.phase>phase:this.age>2.4)?smooth((b.anim.t||0)/.74):0;
   this.age+=dt;
   // The armour itself is lit while it opens. Keep the water on the far
   // side of the shoulders until the pieces have cleared the silhouette.
   this.shed=changing&&this.index===1&&b.phase===1;
   const bloom=smooth(this.age/.42)*(1-smooth((this.age-.53)/.94))*(this.shed?.38:1);
   const surge=pulse(this.age-.501,.127)*(this.shed?.18:1);
   const goal=seen?(.36*phase+.22*preparing):0;
   this.strength+=(goal-this.strength)*(1-Math.exp(-dt*6.8));
   this.root.visible=seen&&(this.strength>.001||bloom>.001||preparing>.001);
   if(!this.root.visible){u.uKLight.value.set(0,0,0,0);this.had=false;return;}
   for(const name in P)P[name].setFromMatrixPosition(h.rig.b(name).matrixWorld);
   u.uKFace.value.set(0,.095,.065).applyMatrix4(h.rig.b('head').matrixWorld);
   const t=this.clock,beat=.5+.5*Math.sin(TAU*t*this.hz-.23);
   const speed=this.had&&dt>0?Math.min(1,Math.max(this.lastL.distanceTo(P.handL),this.lastR.distanceTo(P.handR))/(dt*5.2)):0;
   this.speed+=(speed-this.speed)*(1-Math.exp(-dt*(speed>this.speed?21:6)));
   this.lastL.copy(P.handL);this.lastR.copy(P.handR);this.had=true;
   const gain=this.strength*(.79+.235*beat+.28*this.speed)+.68*bloom+.124*preparing;
   this.gain=gain;this.flare=bloom+.56*surge;
   u.uKStage.value.set(t,gain,this.flare,this.index);
   u.uKLight.value.set(.361*gain+.198*surge,b.pos.y,.709*bloom+.17*surge,-.19+2.36*smooth((this.age-.03)/.84));
   const yaw=h.group.rotation.y;
   this.X.set(Math.cos(yaw),0,-Math.sin(yaw));this.Z.set(Math.sin(yaw),0,Math.cos(yaw));
   this.center.copy(P.chest).lerp(P.hips,.43);
   this.weave();this.scatter();
 }
 weave(){
   const {pos,data,tan,segments:n}=this.silk,P=this.points,t=this.clock,K=this.index,g=this.gain,f=this.flare;
   const q=this.v,X=this.X,Z=this.Z;
   const left=K===1||K===4?-1:1;
   let row=0;
   const ribbon=(width,alpha,mix,draw)=>{
     const start=row*2*(n+1);
     if(alpha<=.001)return;
     row++;
     for(let i=0;i<=n;i++){
       const u=i/n,k=start+2*i,r=Math.sin(Math.PI*u);
       draw(u,r);
       const w=width*(.096+.904*Math.sqrt(Math.max(0,r)));
       for(let j=k;j<=k+1;j++){
         pos.setXYZ(j,q.x,q.y,q.z);data.setXYZW(j,w,alpha,mix,start*.312);
       }
     }
     for(let i=0;i<=n;i++){
       const j=start+2*i,a=Math.max(start,j-2),b=Math.min(start+2*n,j+2);
       const x=pos.getX(b)-pos.getX(a),y=pos.getY(b)-pos.getY(a),z=pos.getZ(b)-pos.getZ(a);
       tan.setXYZ(j,x,y,z);tan.setXYZ(j+1,x,y,z);
     }
   };
   for(const sign of [-1,1]){
     const suffix=sign>0?'L':'R',hand=P['hand'+suffix],elbow=P['farm'+suffix],upper=P['uarm'+suffix];
     // Two strands with opposite pitches curl round a bent elbow. Using the
     // actual elbow as the intermediate waypoint keeps the threads attached.
     for(let l=0;l<2;l++)ribbon(l?.026:.044,(.58+.12*l)*g,l?.81:.05,(u,r)=>{
       const z=u*2,a=TAU*u*(l?1.7:1.287)+t*left*(l?-2.3:2.1)+sign,lift=.066+.046*r+.036*f;
       if(z<=1)q.copy(upper).lerp(elbow,z);else q.copy(elbow).lerp(hand,z-1);
       q.addScaledVector(X,sign*lift*Math.cos(a)).addScaledVector(Z,lift*Math.sin(a));
       q.y+=.037*Math.sin(a*1.16);
     });
     const strand=this.strands[sign>0?0:Math.min(3,this.strands.length-1)];
     if(strand?.pos?.length>1)ribbon(.022,.655*g,.77,(u,r)=>{
       const k=(.16+.83*u)*(strand.pos.length-1),i=Math.floor(k);
       q.copy(strand.pos[i]).lerp(strand.pos[i+1],k-i);
       q.addScaledVector(X,sign*(.022+.038*r+.031*Math.sin(t*2.3-u*5.))).addScaledVector(Z,-.027);
     });
     ribbon(.072,.51*g,.12,(u,r)=>{
       const a=left*(t*1.61+u*4.94)+sign*Math.PI/2,rad=.224+.231*r+.226*f;
       q.copy(P.hips).addScaledVector(X,rad*Math.sin(a)).addScaledVector(Z,rad*Math.cos(a));
       q.y+=-.46+u*.831+.117*Math.sin(t+u*TAU+sign);
     });
   }
   // A silhouette particular to each school, blooming behind the shoulders.
   // Rose petals, double ripples, violet forks, clock arcs, imperial fan.
   const open=smooth(this.age/.616),spread=.59+.33*open+.26*f;
   const parts=K===0?7:K===1?4:K===2?7:K===3?6:6;
   const shine=(K===1?.359:.528)*f+.102*g;
   for(let i=0;i<parts;i++){
     const base=TAU*i/parts+.07*Math.sin(t*1.4);
     ribbon((K===1?.09:.047)+.026*f,shine*(i%2?.87:1.05),i%2?.79:.046,(u,r)=>{
       let a=base,x,y,z;
       if(K===1){
         if(this.shed && this.age<1.52) {
           const free=smooth((this.age-.76)/.76), angle=a+u*4.6-t*2.85;
           const side=i%2?1:-1;
           x=side*(.16+.65*u+.12*Math.sin(u*3.14)+.054*i)*(1-free)+(.724+.105*(i%2))*Math.cos(angle)*free;
           z=(-.29-.31*r)*(1-free)+(.62+.096*(i%2))*Math.sin(angle)*free;
           y=(-.77+.8*open+.14*i+.24*r-u*.53)*(1-free)+(-.45+u*.92+.166*Math.sin(angle*2.+t*2.)+.074*i)*free;
         }else{
           a+=u*4.6-t*2.85;
           x=(.724+.105*(i%2))*Math.cos(a);z=(.62+.096*(i%2))*Math.sin(a);
           y=-.45+u*.92+.166*Math.sin(a*2.+t*2.)+.074*i;
         }
       }else{
         z=-.288-.17*r;
         if(K===0){
           a+=(u-.5)*.806+t*.32;
           const d=.212+.669*r-.061*Math.pow(r,28);
           x=d*Math.cos(a);y=d*Math.sin(a);
         }else if(K===2){
           a+=(u-.5)*.597+Math.sin(31.*u+2.*i+t*5.2)*.037+Math.sin(u*71.+i+t*13.)*.018;
           x=(.166+.762*u)*Math.cos(a);y=(.166+.979*u)*Math.sin(a);
         }else if(K===3){
           a=u*4.81+(i%2)*3.14159+(i<2?1:-1)*t*.925;
           const d=.662+.08*Math.floor(i/2);
           x=d*Math.cos(a);y=d*Math.sin(a)*(.836+.183*Math.cos(t+i));z+=.381*Math.sin(a+i);
         }else{
           a=(i-2.5)*.571+u*.382-.29;
           x=(.24+.668*u)*Math.sin(a);y=(.24+.668*u)*Math.cos(a);
         }
       }
       q.copy(P.chest).addScaledVector(X,x*spread).addScaledVector(Z,z);
       q.y+=y*spread+(K===1?0:.128);
     });
   }
   if(f>.003&&!this.shed)for(let j=0;j<3;j++)ribbon(.102,.64*f,j===1?.86:.13,(u,r)=>{
     const h=smooth((this.age-.027*j)/.95),a=u*3.78+left*h*4.8+j*TAU/3;
     const rad=.38+.18*r+.339*h;
     q.copy(P.hips).addScaledVector(X,rad*Math.cos(a)).addScaledVector(Z,rad*Math.sin(a));
     q.y+=-1.056+h*2.08+.57*(u-.5)-j*.075;
   });
   this.silk.geo.setDrawRange(0,row*n*6);
   pos.needsUpdate=data.needsUpdate=tan.needsUpdate=true;
 }
 scatter(){
   const {n,pos,data}=this.dust,t=this.clock,K=this.index,P=this.points;
   const q=this.v,X=this.X,Z=this.Z;
   for(let i=0;i<n;i++){
     const angle=i*2.39996,bank=i%4;
     const jitter=(i*.754877)%1,u=(jitter+t*(.246+.247*((i*.56984)%1)))%1;
     const wake=Math.sin(u*Math.PI),s=(i%2?1:-1),a=angle+s*.71*t+.231*Math.sin(u*TAU+angle);
     const bright=bank===0;
     let amp=this.gain*(bright?.86:.37)*wake;
     if(i<n*.39){
       const bone=i%2?P.handR:P.handL;
       q.copy(bone).addScaledVector(X,Math.sin(a)*(.066+.227*u)).addScaledVector(Z,.123*Math.cos(a));
       q.y+=u*.35-.03;
     }else{
       const near=.287+.32*((i*.2713)%1);
       const r=near+.216*Math.sin(u*3.14159)+this.flare*(.165+.291*jitter);
       q.copy(this.center).addScaledVector(X,Math.cos(a)*r).addScaledVector(Z,Math.sin(a)*r-.12);
       q.y+=-1.057+2.198*u;
       if(K===3){q.y+=.222*Math.sin(a*3.);q.addScaledVector(X,.19*Math.cos(a));}
       if(i>n*.81){
         const arc=smooth((this.age-.184-.14*jitter)/.89);
         q.copy(P.chest).addScaledVector(X,Math.sin(angle)*(.15+arc*1.256)).addScaledVector(Z,Math.cos(angle)*.281-.163);
         q.y+=.15+Math.cos(angle)*arc*1.03;
         amp=this.flare*.849;
       }
     }
     const w=(bright?.036:.021)*(.24+.96*wake)*(1.+.53*this.flare);
     for(let j=i*4;j<i*4+4;j++){
       pos.setXYZ(j,q.x,q.y,q.z);
       data.setXYZW(j,w,amp,K===3?.03:angle+t*s*2.056,bright?.784:.182);
     }
   }
   pos.needsUpdate=data.needsUpdate=true;
 }
 dispose(){
   this.root.parent?.remove(this.root);
   for(const o of [this.silk,this.dust]){o.geo.dispose();o.mat.dispose();}
 }
}
