import { dragonImpact } from './dragon_impact.js';
// Use the field's polar coordinates for all three layers, including the moving
// afterimage. No full-screen ring through the escape lane or the inner pocket.
const vertex = `
uniform float uTime, uSpan, uStart, uR0, uR1, uOut, uDuration;
varying vec2 vQ;
varying float vSeed;
void main() {
  vQ=uv; vSeed=position.z;
  float u=position.x, t=position.y, s=position.z;
  float a=uStart+uSpan*u, r=mix(uR0,uR1,t), h=.008;
  float age=uTime/uDuration;
  #ifdef RIBBON
    float after=clamp(age-u,0.,1.);
    float beat=sin(a*5.+s*6.28+uTime*3.)*.055+sin(a*13.-s*18.)*.023;
    if (uOut<.5) {
      // Three overlapping curled cuts. The outer one rides the barbed tip.
      r=mix(uR0,uR1,clamp(.946-.71*s+.037*t+.54*beat+.08*after,.03,.995));
      h=.026+t*(.88+.34*s+beat*2.3+.52*sin(3.14*u)+.72*after);
    } else {
      float v=clamp(age*.96+.09-.41*s,0.,1.);
      r=mix(uR0,uR1,.03+.89*v+(.045+.32*beat)*t);
      float spikes=pow(.5+.5*sin(a*37.+sin(a*11.)*4.+s*4.0),3.);
      h=.018+t*(1.+1.86*spikes+1.12*abs(sin(a*7.+s))+.67*s);
    }
  #endif
  #ifdef ASH
    float phase=clamp(age-mix(u*.92,s*.6,uOut),0.,1.4);
    float d=s*.75487766;
    r=mix(uR0,uR1,clamp(.13+fract(d*177.)*.74+.08*phase,.03,.97));
    a+=min(min(u,1.-u)*uSpan,.65)*phase*.35;
    float size=(.032+.078*fract(s*71.))*smoothstep(0.,.16,phase);
    float dx=uv.x*size*(1.4-uOut);
    h=.05+(1.05+2.45*fract(d*429.)+uOut)*phase-1.45*phase*phase+uv.y*size*(1.+1.8*uOut);
    a+=dx/r;
  #endif
  vec3 p=vec3(cos(a)*r,h,-sin(a)*r);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;

const fragment=`
uniform float uTime,uDuration,uCharge,uFade,uOut,uSpan,uR1,uR0;
varying vec2 vQ;
varying float vSeed;
float hash(float x){return fract(sin(x*23.657)*1503.179);}
float noise(float x){float i=floor(x);return mix(hash(i),hash(i+1.),smoothstep(0.,1.,fract(x)));}
float glow(float d,float w){return w/(w+abs(d));}
void main() {
 float u=vQ.x, v=vQ.y, s=vSeed, t=uTime/uDuration;
 float fire=smoothstep(-.045,.025,uTime);
 float k=u*uSpan;
 vec3 coal=vec3(.37,.009,.063), ruby=vec3(1.29,.05,.065), gold=vec3(2.6,1.14,.38);
 vec3 iris=vec3(.73,.125,1.58), pearl=vec3(2.4,1.75,2.5);
 vec3 flare=mix(gold,pearl,uOut);
 vec3 c;float alpha;
 #ifdef FIELD
   float r=mix(uR0,uR1,v);
   float d=min(min(u,1.-u)*uSpan*r,min(v,1.-v)*(uR1-uR0));
   float seam=1.-smoothstep(.018,.045+min(.08,fwidth(d)),d);
   float pulse=smoothstep(.05,1.,uCharge);
   float ash=noise(k*34.+v*11.3+.63*uTime);
   float g=abs(fract(3.*v+.32*ash+.15*noise(k*119.-v*28.)+uTime*.66)-.5);
   float cut=glow(g,.017)*smoothstep(.04,.78,ash);
   float wave=glow(1.-v-uCharge,.024)*.76;
   float tick=abs(fract(k*6.9+.5)-.5);
   float tooth=(1.-smoothstep(.04,.10,tick+(1.-v)*1.13))*smoothstep(.88,.945,v);
   float burn=mix(glow(u-t,.03),glow(v-t,.045),uOut);
   float b=glow(d,.068)*(.4+.6*pulse)+wave*(1.-fire)+.3*tooth;
   float hot=max(.63*seam,b)+fire*burn;
   c=mix(coal,mix(ruby,iris,.32*uOut),.3+.5*ash)+gold*hot*.76+fire*(cut*.93+burn*.46)*flare;
   // A hot brass leading edge, then the cooler violet of the live fissures.
   float passed=smoothstep(.0,.19,t-mix(u,v,uOut))*fire;
   c=mix(c,iris*(.45+.33*ash)+flare*(.32*cut+.48*hot),.74*passed);
   alpha=(.17+.135*pulse+.36*b+seam*.61+cut*.4*pulse+fire*(.16+burn))*(1.-.42*smoothstep(1.,1.38,t));
 #elif defined(RIBBON)
   float dist=t-u;
   float edge=smoothstep(0.,.016,min(u,1.-u));
   float trail=smoothstep(-.018,.018,dist)*(1.-smoothstep(.11,.94,dist));
   float timing=mix(trail,smoothstep(-.02,.13,t-.24*s)*(1.-smoothstep(.8,1.7,t)),uOut);
   float spine=.66+.19*sin(k*5.1-2.*t+s*7.)-.235*clamp(dist,0.,1.);
   float threads=noise(k*88.+v*7.-6.*t);
   float flicker=noise(k*22.+s*13.-v*3.4+t*3.2);
   float ridge=mix(v-spine,v-(.12+.37*flicker+.29*threads-.1*s),uOut);
   float line=glow(ridge,.025+.04*uOut)+.53*glow(ridge+.12+.025*sin(k*29.),.011);
   float band=pow(max(0.,1.-abs(ridge)*1.73),2.);
   float front=glow(dist,.022)*(1.-uOut);
   c=mix(iris,ruby,.62-.6*uOut+.36*flicker)+flare*(1.28*line+.53*front);
   alpha=(1.-smoothstep(.87,1.,v))*edge*timing*(.74*line+band*.56+front*.5+.33*(1.-v)*threads);
   if(uOut>.5)alpha*=.39+.39*threads;
 #else
   float dust=max(0.,1.-abs(u)-abs(v));
   c=mix(iris,flare,fract(s*75.));
   alpha=dust*1.28*(1.-smoothstep(.83,1.91,t));
 #endif
 gl_FragColor=vec4(c,clamp(alpha,0.,1.)*uFade);
}`;

function strip(kind,layers,segments) {
  const pos=[],uv=[],ix=[];
  const quad=n=>ix.push(n,n+1,n+2,n+1,n+3,n+2);
  if(kind==='ASH'){
    for(let j=0;j<segments;j++){
      const a=.014+.972*((j*.618034)%1),s=(j+.5)/segments;
      quad(pos.length/3);
      for(let v of [-1,1])for(let u of [-1,1]){pos.push(a,0,s);uv.push(u,v);}
    }
  }else for(let j=0;j<layers;j++){
    for(let i=0;i<=segments;i++){
      const u=i/segments;
      if(i<segments)quad(pos.length/3);
      for(let v of [0,1]){pos.push(u,v,j/layers);uv.push(u,v);}
    }
  }
  const g=new THREE.BufferGeometry();
  g.setIndex(ix);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return g;
}

export function dragonField(f,eruption=false){
  if(!f)return;
  f.fill.visible=f.ring.visible=false;
  const impact=dragonImpact(f.root,eruption?'eruption':'tail',f);
  const trail=eruption?.32:.42;
  f.linger=impact.duration-f.duration;
  const uniforms={uTime:{value:-f.delay},uCharge:{value:0},uFade:{value:1},uDuration:{value:f.duration},
    uSpan:{value:Math.PI*2-f.gapWidth},uStart:{value:f.gap+f.gapWidth*.5},uOut:{value:+eruption},uR0:{value:f.inner},uR1:{value:f.r}};
  const layers=[];
  function add(kind,n,count,order){
    const material=new THREE.ShaderMaterial({uniforms,defines:{[kind]:1},vertexShader:vertex,fragmentShader:fragment,
      transparent:true,side:THREE.DoubleSide,depthWrite:false,blending:kind==='FIELD'?THREE.NormalBlending:THREE.AdditiveBlending});
    material.forceSinglePass=true;
    const mesh=new THREE.Mesh(strip(kind,n,count),material);
    mesh.name='black-dragon-'+kind.toLowerCase();mesh.frustumCulled=false;mesh.renderOrder=order;
    f.root.add(mesh);
    if(kind!=='FIELD')mesh.visible=false;
    layers.push(mesh);
  }
  add('FIELD',1,184,7);add('RIBBON',3,312,8);add('ASH',1,eruption?211:144,9);
  f.advance=()=>{
    const t=f.age-f.delay;
    impact.update(t);
    uniforms.uTime.value=t;
    uniforms.uCharge.value=Math.min(1,f.age/f.delay);
    uniforms.uFade.value=Math.min(1,Math.max(0,1-(t-f.duration)/trail));
    layers[0].visible=uniforms.uFade.value>0;
    layers[1].visible=layers[2].visible=t>=0&&layers[0].visible;
  };
}
