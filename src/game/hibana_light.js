import {DuelForms} from './duel_forms.js';

// Three tapered laminae per wing. Coordinates in the sheet are independent
// of its deformation, so the tracer stays on the filigree as the wing folds.
function butterfly(){
 const p=[],ix=[];
 for(const side of [-1,1])for(let j=0;j<3;j++){
  for(let i=0;i<=40;i++){
   const a=p.length/3;
   for(let k=0;k<=4;k++)p.push(i/40,k*.5-1,side*(j+1));
   if(i)for(let k=a;k<a+4;k++)ix.push(k-5,k,k+1,k-5,k+1,k-4);
  }
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);
 return g;
}
const wingVertex=`
uniform float clock,form,attack,heat;
varying vec4 sheet;
void main(){
 float j=abs(position.z)-1.,side=sign(position.z),t=position.x,v=position.y;
 float q=clamp(form-step(1.5,j),0.,1.);
 float a=sin(clock*3.5-2.*t+j*.4);
 float d=mix(.92,.61,j*.5)*t*q*(1.+heat*.04+attack*.14);
 float w=pow(max(.0,sin(t*3.14159)),.78)*v*mix(.112,.065,j*.5);
 float angle=.91-j*.73-.09*j*j+.067*a+.19*attack+.42*(1.-q);
 vec2 axis=vec2(cos(angle),sin(angle));
 vec2 xy=axis*d+vec2(-axis.y,axis.x)*(w+.08*sin(4.15*t));
 float z=-.186-d*(.3+.21*a+attack*.32)-w*.4;
 vec3 local=vec3(side*(.125+xy.x),1.325+xy.y-j*.019,z);
 sheet=vec4(t,v,j,q);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
}`;
const wingFragment=`
varying vec4 sheet;
uniform float clock,form,attack,heat;
void main(){
 float t=sheet.x,v=sheet.y,j=sheet.z;
 float border=abs(v);
 float ray=exp(-abs(v-.29+.34*sin(t*4.8))*39.);
 float echo=exp(-abs(v+.4-.25*cos(5.3*t))*31.);
 float sweep=pow(max(0.,cos(6.283185*(t-clock*.82+j*.13))),14.);
 float spark=pow(max(0.,cos(6.283185*(t*11.+v*.5-clock*.66))),8.)*echo;
 float gold=smoothstep(.85,.96,border)+ray*.83;
 float edge=exp(-abs(border-.71)*32.)+echo*.62;
 float mask=smoothstep(.0,.16,t)*sheet.a;
 vec3 base=mix(vec3(.065,.18,.47),vec3(.17,.85,1.21),t*.84+attack*.09);
 vec3 col=base*(.79+heat*.3+sweep*.73)+vec3(.21,.95,1.2)*edge;
 col=mix(col,vec3(1.14,.77,.28)+vec3(.34,.44,.68)*sweep,clamp(gold,0.,1.));
 col+=spark*1.65;
 gl_FragColor=vec4(col,mask*min(.97,.28+.24*border+.57*gold+.45*edge+.21*sweep));
}`;

// Pattern sweeps in the direction of travel. The lane remains fixed after launch.
const laneFragment=`
uniform float clock,energy,span;
varying vec2 at;
void main(){
 float x=abs(at.x-.5)*2.,t=at.y;
 float f=exp(-x*16.),g=exp(-abs(x-.66)*28.);
 float chevron=exp(-26.*abs(fract(span*t*.93+x*.42-clock*2.4)-.5))*(1.-smoothstep(.49,.68,x));
 float falloff=smoothstep(0.,.06,t)*(1.-smoothstep(.91,1.,t));
 vec3 col=mix(vec3(.13,.79,1.82),vec3(1.77,1.39,.61),f);
 gl_FragColor=vec4(col,falloff*energy*(.18*(1.-x)+.58*g+f+.81*chevron));
}`;
export class FireflyForms extends DuelForms{
 buildNeon(){
  const U=this.fly={clock:{value:0},heat:{value:0},form:{value:0},attack:{value:0},energy:{value:0},span:{value:1}};
  const make=(g,parent,vertexShader,fragmentShader,blend)=>{
   const m=new THREE.ShaderMaterial({uniforms:U,depthWrite:false,side:THREE.DoubleSide,transparent:true,blending:blend,vertexShader,fragmentShader});
   m.forceSinglePass=true;
   const mesh=this.mesh(g,m,parent);
   mesh.frustumCulled=false;mesh.visible=false;
   this.materials.add(m);return mesh;
  };
  this.wings=make(butterfly(),this.chest,wingVertex,wingFragment,THREE.NormalBlending);
  this.lane=make(new THREE.PlaneGeometry(1,1),this.anchor(this.boss.G.scene,'hibana-slide-line'),
   'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',laneFragment,THREE.AdditiveBlending);
 }
 update(dt){
  super.update(dt);
  if(this.disposed||!this.fly)return;
  const b=this.boss,U=this.fly,a=b.pos,p=b.G.player.pos;
  U.clock.value=this.time;
  U.form.value+=(this.visualPhase-U.form.value)*(1-Math.exp(-dt*8));
  U.heat.value=Math.max(b.m.heatR,b.m.heatL,this.burst);
  const state=b.state,burst=state==='rain'||state==='fanWind'||state==='fan'||state==='slide'||state==='phase';
  U.attack.value+=((burst?1:0)-U.attack.value)*(1-Math.exp(-dt*10));
  this.wings.visible=U.form.value>.02;
  if(state==='slideWind'){
   const dist=Math.hypot(p.x-a.x,p.z-a.z);
   this.lane.position.set((p.x+a.x)*.5,b.G.stage.groundY+.038,(a.z+p.z)*.5);
   this.lane.rotation.set(Math.PI*.5,Math.atan2(p.x-a.x,p.z-a.z),0,'YXZ');
   this.lane.scale.set(.93,dist,1);
   U.span.value=dist;
   U.energy.value=.32+.66*Math.min(1,b.t/.31);
  }else U.energy.value*=Math.exp(-dt*8);
  this.lane.visible=b.alive&&this.h.group.visible&&U.energy.value>.021;
 }
}
