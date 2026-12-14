// Nagi's fault travels on local +Z. The clock and the contact point come from
// the swept collision itself, so hit stop and slow motion also freeze the wake.
const common = `
 uniform vec4 uState; // time since release, windup, distance, remaining opacity
 uniform vec3 uSize;  // half width, height, range
 uniform vec3 uHit;   // contact x, z, release time (-10 until struck)
 varying vec2 vUv;
 varying float vDepth;
`;
const vertex = (code, extra='') => common + extra + `
 void main() {
   vUv=uv;
   vec3 p=position;
   ${code}
   vec4 eye=modelViewMatrix*vec4(p,1.);
   vDepth=-eye.z;
   gl_Position=projectionMatrix*eye;
 }`;
const fragment = (code, extra='') => common + extra + `
 float thin(float d,float w){return 1.-smoothstep(.0,w,abs(d));}
 void main(){
   float t=uState.x;
   float charge=uState.y;
   ${code}
   gl_FragColor=vec4(rgb,clamp(alpha,0.,1.)*uState.w*smoothstep(.55,2.1,vDepth));
 }`;

// Section from the bright knife edge to the trailing glass spine. The two
// faces have distinct bevels, giving the travelling arc thickness from above.
function crest(width,height){
 const pos=[],uv=[],idx=[];
 for(const side of [-1,1]){
  const section=[0,.06,.19,.242,.34,.54,.82,1];
  for(let i=0;i<=64;i++){
   const v=i/64,bend=Math.sin(v*Math.PI),taper=Math.pow(bend,.63);
   const lip=width*(-.68+1.35*v+.71*bend);
   const front=.085+.23*bend-1.57*Math.pow(v,3.1);
   const j=pos.length/3;
   for(const u of section){
    const facet=side*(u<.2?u*.56:.133*(1-u));
    pos.push(lip+width*taper*(facet-.82*u),v*height,front-taper*u*(1.92+.52*v));
    uv.push(u,v);
   }
   if(i<64)for(let k=j;k<j+section.length-1;k++){
    const b=k+section.length;
    if(side===1)idx.push(k,k+1,b,b,k+1,b+1);
    else idx.push(k,b,k+1,b,b+1,k+1);
   }
  }
 }
 return geometry(pos,uv,idx);
}

const glass = fragment(`
 float x=vUv.x,h=vUv.y;
 float wave=sin(12.*h-t*7.+x*3.2)+.41*sin(23.*h-t*11.);
 float lip=thin(x,.225);
 float line=thin(x-.031,.054);
 float internal=thin(x-.205-.042*wave,.012)+.36*thin(x-.45-.1*wave,.02);
 float wall=smoothstep(.03,.081,x)*(1.-smoothstep(.16,.30,x));
 float facet=step(.535,x)-step(.81,x);
 float gleam=thin(h-.5+.49*sin(8.*t+x*.84),.16);
 vec3 rgb=vec3(.048,.012,.113)+vec3(.14,.03,.30)*facet*(.45+.46*gleam);
 rgb+=vec3(.67,.061,1.15)*(.59*wall+lip+internal+.7*thin(x-1.,.15));
 rgb+=vec3(1.4,.87,1.85)*(line+.48*lip+.23*gleam*wall);
 rgb+=vec3(.83,.13,.28)*thin(h,.25);
 float alpha=(.98-.37*smoothstep(.52,1.,x))*(.34+.66*smoothstep(-.16,.0,t));
`);

// Flowing caustics and sparks share one strip batch. Each strand starts at
// a different elevation along the lip and curls back towards the ground.
function filaments(width,height){
 const pos=[],uv=[],idx=[];
 // A soft corona crosses the ridge in two planes so it reads head-on.
 for(const plane of [0,1]){
  for(let i=0;i<=64;i++){
   const v=i/64,bend=Math.sin(Math.PI*v),k=pos.length/3;
   for(const side of [-1,1]){
    const r=side*(.11+.26*bend);
    pos.push(width*(-.68+1.35*v+.71*bend)+(plane?0:r),height*v,.11+.23*bend-1.57*v**3.1+(plane?r:0));
    uv.push(-v-.1,side);
   }
   if(i<64)idx.push(k,k+1,k+2,k+1,k+2,k+3);
  }
 }
 for(let i=0;i<12;i++){
  const fraction=(i+.18)/12,side=i%2===0?1:-1;
  const bend=Math.sin(Math.PI*fraction),long=i%4===0;
  for(let j=0;j<=26;j++){
   const u=j/26,k=pos.length/3;
   const x=width*(-.68+1.35*fraction+.71*bend);
   const y=height*fraction,z=.09+.23*bend-1.57*Math.pow(fraction,3.1);
   const r=(long?.093:.027)*Math.sin(Math.PI*u)**.67;
   for(const sign of [-1,1]){
    pos.push(x*(1-u*.56)+width*side*(.36+.29*bend)*Math.sin(u*3.81)+r*sign,
        y*(1-u*.37)+.32*u*Math.sin(u*3+i)+sign*r,
        z-(long?4.7:1.84+1.17*bend)*u);
    uv.push(u,sign);
   }
   if(j<26)idx.push(k,k+1,k+2,k+1,k+2,k+3);
  }
 }
 return geometry(pos,uv,idx);
}
const silk = fragment(`
 float u=vUv.x;
 float bright=thin(vUv.y,.42);
 float pulse=.5+.5*cos(13.*u-17.*t);
 vec3 rgb=mix(vec3(.51,.025,1.04),vec3(1.46,.63,1.74),bright*pulse);
 float alpha=(.24+.68*bright)*(1.-smoothstep(.13,1.,u))*smoothstep(0.,.13,t);
 if(u<0.){
  float rim=thin(vUv.y,1.);
  alpha=(.25*rim*rim+.53*thin(vUv.y,.28))*smoothstep(-.16,.03,t);
  rgb=vec3(.95,.105,1.8)+vec3(.71,.47,.38)*thin(vUv.y,.26);
 }
`);

function geometry(pos,uv,idx){
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.setIndex(idx);
 return g;
}

// Tiny double pyramids, two populations in one buffer. Some sparks are
// continuously shed, the last group bursts once from the actual contact.
function embers(){
 const pos=[],uv=[],idx=[],data=[];
 for(let i=0;i<88;i++){
  const k=pos.length/3;
  const phase=(.618034*i)%1,seed=(.754878*i)%1;
  pos.push(0,1,0, 1,0,0, 0,0,1, -1,0,0, 0,0,-1, 0,-1,0);
  for(let j=0;j<6;j++){
   uv.push(seed,[1,.58,.07,.36,.72,0][j]);
   data.push(phase,seed,i<64?0:1);
  }
  for(let j=1;j<=4;j++)idx.push(k,k+j,k+j%4+1,k+5,k+j%4+1,k+j);
 }
 const g=geometry(pos,uv,idx);
 g.setAttribute('aData',new THREE.Float32BufferAttribute(data,3));
 return g;
}
const drift=vertex(`
 float t=uState.x,r=aData.y,a=6.28318*aData.x;
 float f=fract(aData.x+t*(2.8+r));
 float h=fract(19.*r);
 float burst=clamp((t-uHit.z)*2.7,0.,1.);
 float e=1.-(1.-burst)*(1.-burst);
 if(aData.z>.5)f=burst;
 vOpacity=(1.-smoothstep(.41,1.,f))*smoothstep(0.,.08,f);
 p*=vec3(.026,.177,.024)*(.48+1.3*h)*(1.-.55*f);
 float spin=a+f*4.2;
 p.yz=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*p.yz;
 if(aData.z>.5){
   p+=vec3(uHit.x+sin(a)*e*1.36,.86+e*(r*2.3-.19)-burst*burst*1.4,uHit.y+cos(a)*e);
 }else{
   float y=.07+f*(2.+h*2.8)-1.5*f*f;
   p+=vec3((-.46+sin(19.*r)*f*1.46)*uSize.x,y,uState.z-(.14+f*5.3));
   vOpacity*=smoothstep(-.7,.27,p.z);
 }
`, 'attribute vec3 aData;varying float vOpacity;');
const jewel=fragment(`
 float hot=step(.41,vUv.x);
 vec3 rgb=mix(vec3(.063,.015,.143),vec3(.98,.18,1.54),hot)*(.52+vUv.y);
 rgb+=vec3(1.2,.92,1.04)*smoothstep(.51,.89,vUv.y);
 float alpha=vOpacity;
`, 'varying float vOpacity;');

export function makeNagiFault(w){
 const {width,height,length,body}=w;
 const state=new THREE.Vector4(),hit=new THREE.Vector3(0,0,-10);
 const uniforms={uState:{value:state},uHit:{value:hit},uSize:{value:new THREE.Vector3(width,height,length)}};
 const add=(group,g,vert,frag,order,glow=false)=>{
  const m=new THREE.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    blending:glow?THREE.AdditiveBlending:THREE.NormalBlending});
  const mesh=new THREE.Mesh(g,m);
  mesh.renderOrder=order;group.add(mesh);return mesh;
 };
 add(body,crest(width,height),vertex(''),glass,8).material.side=THREE.FrontSide;
 add(body,filaments(width,height),vertex(`
  p.x+=.13*max(0.,uv.x)*sin(1.7*p.z+uState.x*9.+p.y);
  p.y+=.1*max(0.,uv.x)*cos(1.9*p.z+uState.x*7.+p.y);
 `),silk,9,true);
 const dust=add(w.root,embers(),drift,jewel,10);
 dust.frustumCulled=false;
 function update(){
  const t=w.age-w.delay,fade=Math.min(1,Math.max(0,1-(t-w.duration)/.12));
  state.set(t,Math.min(1,w.age/w.delay),w.travel,fade);
  body.visible=t>-.16;dust.visible=t>=0;
  const f=Math.min(1,Math.max(0,1+t/.16)),rise=f*f*(3-2*f);
  body.scale.set(rise,rise*(1+.07*Math.sin(Math.min(1,Math.max(0,t/.2))*Math.PI))*fade,
      Math.min(1,.12+w.travel*.21));
 }
 update();
 return {update,impact:(x,z)=>hit.set(x,z,w.age-w.delay)};
}
