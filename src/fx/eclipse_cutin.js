// A moving portrait of the actual player model. The camera, lighting,
// fabric, flower and eclipse all advance on the same pause-safe clock.
import { GU, NOISE_GLSL } from '../char/toon.js';
import { ULT_PORTRAIT, portraitLight } from '../game/portrait_pose.js';
import { filaments } from './lunar_filaments.js';
import { moonFlower } from './moon_flower.js';
import { totality, moonReeds } from './moon_reeds.js';
const T=THREE, cam=new T.PerspectiveCamera(28,1,.045,50);
const a=new T.Vector3(),b=new T.Vector3(),hips=new T.Vector3();
const clock={value:0},aspect={value:1},center={value:new T.Vector2()},radius={value:0};
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
const framePlane=new T.PlaneGeometry(2,2);
const vertexShader=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.999,1.);}`;
const motion={value:1},subject={value:new T.Vector2()};
const origin={value:new T.Vector2()};
const vars={uMotion:motion,uOrigin:origin,uSubject:subject,uTime:clock,uAspect:aspect,uCenter:center,uRadius:radius};
const {sky,grass}=moonReeds(vars,framePlane,vertexShader);
const uniforms=`varying vec2 vUv; uniform float uTime,uAspect,uRadius;uniform vec2 uCenter,uSubject; uniform float uMotion;`;
const corona=new T.Mesh(framePlane,new T.ShaderMaterial({
  uniforms:vars,depthTest:false,depthWrite:false,vertexShader,
  fragmentShader:`${uniforms}
  ${NOISE_GLSL}
  float stars(vec2 q,float n,float scale){
    vec2 p=q*scale, tile=floor(p);
    vec2 d=fract(p)-.21-.58*vec2(hash21(tile+9.),hash21(tile+17.));
    float l=dot(d,d);
    float size=.08+.92*hash21(tile+5.);
    return step(n,hash21(tile))*(1.-smoothstep(.0,.006*size,l))*(.2+size);
  }
  void main(){
    float t=uTime;
    vec2 p=(vUv-uCenter)*vec2(uAspect,1.);
    float r=length(p),d=r-uRadius;
    vec2 dir=p/max(.001,r);
    float launch=smoothstep(.73,.95,t);
    float iris=smoothstep(.03,.3,t)*(1.-launch);
    // Layered moving gas. Keep the right side dark enough for the title.
    vec2 m=vec2(p.x-.36*p.y,p.y+.36*p.x);
    vec2 drift=vec2(.031*t,-.04*t);
    vec2 q=m*vec2(2.4,5.)+drift;
    float f=vnoise(q)+.51*vnoise(2.17*q+drift*2.)+.24*vnoise(q*4.33);
    float high=vnoise(q*11.+drift*4.);
    vec3 violet=vec3(.33,.087,.85),blue=vec3(.086,.46,1.12);
    vec3 nebula=mix(violet,blue,clamp(.5+m.y*.83+f*.19,0.,1.));
    float cloud=smoothstep(.5,1.57,f+.11*high);
    vec3 col=vec3(.013,.012,.053)+nebula*(.055+.43*cloud);
    col+=vec3(.84,.77,1.24)*(stars(p+drift,.92,37.)+.53*stars(p+drift*1.9,.81,94.));
    col+=.06*high*nebula;
    float spark=pow(max(0.,dot(dir,normalize(vec2(.57+.26*t,.84-.12*t)))),122.);
    float curl=vnoise(dir*8.+t*.84)+.48*vnoise(dir*22.-t*1.6);
    float flares=.21+.73*curl+.16*vnoise(dir*96.+t);
    float e=abs(d);
    // The occulting disk shields her face from the corona and gives the
    // fine silhouette of her hair a dark blue backdrop.
    float shadow=smoothstep(-.009,.002,d);
    col*=.17+.83*shadow;
    vec3 glow=mix(vec3(.88,.21,1.),vec3(.2,.73,1.55),smoothstep(-.94,.6,dir.y));
    float gold=smoothstep(.3,.94,dot(dir,vec2(-.92,.39)))*(1.-smoothstep(.23,.66,t));
    glow=mix(glow,vec3(1.84,.721,.31),gold);
    float hot=.37+.27*iris+.66*launch;
    float w=exp(-e*(25.-9.*flares))*(.39+.61*shadow);
    col+=glow*hot*(w*(.4+.73*flares)+.72*exp(-e*71.)+1.35*spark*exp(-e*10.));
    col+=vec3(1.43,1.86,2.75)*exp(-e*320.)*hot;
    col+=vec3(1.71,1.26,.91)*spark*exp(-e*68.);
    // A single slow prominence, then the edge shears away at release.
    // The centre is deliberately quieter while the eyes are in focus.
    float phase=smoothstep(.016,.3,t)+launch;
    vec2 arcDir=vec2(.78,-.65);
    float slope=dot(dir,arcDir);
    float shear=d+.015*sin(dir.x*6.+phase*1.9)-.044*phase-.11*launch;
    vec3 ray=mix(vec3(.283,.675,1.1),vec3(1.26,.718,.416),smoothstep(.24,.61,slope));
    col+=ray*(.28*exp(-abs(shear)*223.)+.19*exp(-abs(shear-.006)*77.))*smoothstep(-.5,.73,slope)*iris;
    float star=dot(dir,vec2(cos(.9+phase*.97),sin(.9+phase*.97)));
    col+=vec3(1.45,1.34,1.1)*exp(-abs(d)*10.)*pow(max(star,0.),82.);
    float title=step(1.07,uAspect)*smoothstep(.52,.72,vUv.x);
    col*=1.-.52*title;
    // Streaks rush past during launch, then disappear into the next shot.
    vec2 sl=vec2(p.x-.25*p.y,p.y+.25*p.x);
    float row=floor(sl.y*342.),k=hash11(row);
    float dash=fract(sl.x*(.54+k*1.44)+t*(.42+2.6*k)+k*20.);
    col+=vec3(.49,.88,1.1)*step(.78,k)*pow(dash,6.)*(.019+.87*launch)*uMotion;
    gl_FragColor=vec4(col,1.);
  }`
}));
corona.renderOrder=-500;
// A travelling blade of light joins the studio close-up to the first leap.
// The two passes are brief and leave the face unobstructed on the held beat.
const glimmer=new T.Mesh(framePlane,new T.ShaderMaterial({
  uniforms:vars,vertexShader,transparent:true,depthTest:false,depthWrite:false,
  blending:T.AdditiveBlending,
  fragmentShader:`${uniforms}
  void main(){
    vec2 q=(vUv-uSubject)*vec2(uAspect,1.);
    float t=uTime;
    float open=1.-smoothstep(.0,.16,t);
    float close=smoothstep(.795,.95,t);
    float band=q.y+q.x*.32+.11+open*.82-close*1.04;
    float light=exp(-abs(band)*8.)+.72*exp(-abs(band)*126.);
    vec3 c=vec3(.54,.56,1.1)*light*max(open,close);
    float star=length(q-vec2(.73,.68)*uRadius);
    c+=vec3(.72,.88,1.3)*exp(-star*16.)*smoothstep(.09,.31,t)*(1.-smoothstep(.34,.74,t));
    float read=.29*exp(-abs(t-.19)*30.);
    float seam=q.y-.096*q.x-.012-1.36*(t-.187);
    vec3 flare=vec3(.63,.744,1.27)*exp(-abs(seam)*152.)+vec3(.19,.33,.85)*exp(-abs(seam)*22.);
    c+=flare*read*exp(-abs(q.x-.115)*3.7);
    // One travelling exposure bridges the full-body orbit and the portrait
    // lens. Its direction continues the blade, so the camera cut reads as
    // one gesture rather than a dropped frame.
    float bridge=exp(-abs(t-${totality.toFixed(5)})*86.);
    float bridgeLine=q.y+.39*q.x+.073-2.42*(t-${totality.toFixed(5)});
    c+=bridge*(vec3(.46,.59,.98)*exp(-abs(bridgeLine)*29.)+vec3(.79,.61,.94)*exp(-abs(bridgeLine)*142.));
    gl_FragColor=vec4(c*(.17+.83*uMotion),1.);
  }`
}));
glimmer.renderOrder=102;
const flower=moonFlower(true);
// Cup each blossom around its vein. A shallow notch splits the outer lip.
function driftingPetals(){
  const pos=[],uv=[],phase=[],idx=[];
  let seed=915;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<108;i++){
    const r=[random(),random(),random(),random()];
    for(let j=0;j<=8;j++)for(let k=0;k<=6;k++){
      const t=j/8,h=k/3-1,w=Math.pow(Math.sin(t*Math.PI),.57)*(.25+t*.18);
      const a=pos.length/3;
      pos.push(t-.5-.10*Math.pow(t,6)*(1-Math.abs(h)),h*w,.19*t*t+.11*h*h*t-.06*t);
      uv.push(t,h);phase.push(...r);
      if(j<8&&k<6)idx.push(a,a+1,a+7,a+1,a+8,a+7);
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,array,width] of [['position',pos,3],['uv',uv,2],['phase',phase,4]])
    geo.setAttribute(key,new T.Float32BufferAttribute(array,width));
  geo.setIndex(idx);
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{time:{value:0},uCenter:subject},
    vertexShader:`
      attribute vec4 phase;uniform float time;uniform vec2 uCenter;varying vec2 vUv;varying vec4 hue;
      mat2 tilt(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        float r=phase.w;float phi=phase.x*59.+time*(1.7+r*2.6);
        vec3 v=position;
        v.xy=tilt(phi)*v.xy;v.zy=tilt(phi*.7)*v.zy;
        vec3 p=vec3((fract(phase.x-time*(.25+r*.32))-.5)*2.9,(phase.y-.5)*1.76,-phase.z*2.1-.55);
        p.y+=.19*sin(phi)+.32*time;
        vec4 projected=projectionMatrix*vec4(p,1.);
        float guard=smoothstep(.19,.32,length(projected.xy/projected.w*.5+.5-uCenter));
        float fade=smoothstep(.59,1.54,-p.z);
        hue=vec4(mix(vec3(.55,.42,1.),vec3(1.32,.39,.79),phase.y)*(.87+.28*sin(phi)),fade*(.48+.49*r)*guard);
        vUv=uv;
        gl_Position=projectionMatrix*vec4(p+v*(.007+r*r*.063),1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;varying vec4 hue;
      void main(){
        float y=abs(vUv.y);
        vec3 tint=mix(hue.rgb*.63,vec3(1.38,1.02,1.36),vUv.x*vUv.x*.65+.28*y*y);
        gl_FragColor=vec4(tint,hue.a);
      }`
  }));
  mesh.renderOrder=88;return mesh;
}
const blossoms=driftingPetals();
const silk=filaments(clock,motion);
const optics=[sky,grass,corona,flower.mesh,silk,blossoms,glimmer];
for(const item of optics){item.frustumCulled=false;item.userData.astraCutin=true;}
const hidden=[],keep=new Set(),target=new T.Vector3(),head=new T.Vector3();

// Compile at most one material per idle title frame. Use the real material
// and a temporary mesh so nothing moves out of the live scene. Browsers
// without idle callbacks compile normally on the first use.
export function prepareCutin(G){
  if(!window.requestIdleCallback || !G.renderer?.compile)return;
  const queue=[...optics,G.vfx.crown.mesh,G.vfx.ultimate.mesh];
  const room=new T.Scene();
  function next(idle){
    if(G.state!=='title'||G.cinematic||G.cutinOn)return;
    if(idle.timeRemaining()>6){
      const source=queue.shift();
      const copy=new T.Mesh(source.geometry,source.material);
      room.add(copy);
      try{G.renderer.compile(room,cam);}
      finally{room.remove(copy);}
    }
    if(queue.length)window.requestIdleCallback(next);
  }
  window.requestIdleCallback(next);
}

export function focusCutin(G,view=cam){
  const t=Math.min(.95,Math.max(0,G.cutinAge||0));
  clock.value=t;
  const h=G.player.h, q=h.group.quaternion, ar=aspect.value=G.camera.aspect, tall=ar<1.07;
  // Pull through the profile, ease the long lens onto her eyes, then
  // swing beneath the guard. The head pivot follows the live animation.
  const gentle=!!G.cam?.motionPref?.matches;
  motion.value=gentle?0:1;
  if(t<totality) {
    const u=t/totality, push=gentle?.45:1-(1-u)**2;
    // Keep the eclipse, water and reed line legible while making the
    // floating heroine the subject rather than a silhouette in scenery.
    // Three overlapping dollies replace the old pull-back during ascent.
    const takeoff=gentle?.38:smooth((u-.05)/.31);
    const orbit=gentle?.28:smooth((u-.26)/.50);
    const lock=gentle?0:smooth((u-.78)/.22);
    const arch=gentle?0:smooth((u-.29)/.27)*(1-smooth((u-.69)/.28));
    const angle=2.01-.21*takeoff-.43*orbit+.06*lock+.38*arch;
    const reach=4.03-.18*takeoff-.18*orbit-.43*lock-.23*arch;
    target.set(0,.95+.37*takeoff+.10*orbit+.14*lock+.083*arch,-.13*arch).applyQuaternion(q).add(h.group.position);
    view.position.set(Math.sin(angle)*reach,.57+.18*takeoff+.22*orbit+.20*lock+.33*arch,Math.cos(angle)*reach).applyQuaternion(q).add(h.group.position);
    view.up.set(0,1,0);
    view.lookAt(target);
    const narrow=Math.max(0,Math.min(1,(.83-ar)/.27));
    view.fov=(37.1-.65*takeoff-.45*orbit-.55*lock)*Math.max(1,(gentle?.684:.742+.057*arch)/ar);
    view.setViewOffset(G.w,G.h,G.w*(tall?.044*arch*narrow:.046),0,G.w,G.h);
    view.updateMatrixWorld(true);
    a.copy(h.group.position).project(view);
    origin.value.set(.5+.5*a.x,.5+.5*a.y);
    subject.value.set(tall?.5:.454,.679);
    center.value.set(.5+(tall?.034:.156)*(1.-.61*push)-.065*orbit,.636+.013*push-.064*orbit);
    radius.value=(.281+.037*push)*Math.min(1,ar*1.46);
    return view;
  }
  const settle=smooth((t-.08)/.67), dive=smooth((t-.639)/.311);
  const rise=1-Math.pow(1-Math.min(1,t/.378),2.6);
  h.rig.b('head').getWorldPosition(head);
  const gaze=smooth((t-.142)/.082)*(1-smooth((t-.231)/.141));
  const yaw=gentle?.61-.96*smooth(t/.95):1.425-.72*rise-1.34*settle-.355*dive-.19*gaze;
  const dist=gentle?1.26+.44*dive:1.698-.759*rise+.04*settle+1.07*dive-.233*gaze;
  const drop=.104-.104*rise+.012*settle+.235*dive;
  target.set(0,-drop,0).applyQuaternion(q).add(head);
  view.position.set(Math.sin(yaw)*dist,.152-.111*rise-.082*settle-.188*dive,Math.cos(yaw)*dist).applyQuaternion(q).add(target);
  view.up.set(0,1,0).applyQuaternion(q);
  view.lookAt(target);
  view.rotateZ(gentle?-.03:-.235+.114*rise+.21*settle+.139*dive);
  view.fov=(28-5.9*rise+.67*settle+10.24*dive)*(tall?Math.max(1,.793/ar):1);
  const shift=tall?0:.113+.032*rise-.017*settle-.108*dive;
  view.setViewOffset(G.w,G.h,G.w*shift,G.h*(tall?-.136+.061*dive:-.063-.029*rise+.094*dive),G.w,G.h);
  view.updateMatrixWorld(true);
  subject.value.set(.5-shift,(tall?.686:.598)+.07*dive);
  radius.value=.41+.093*rise+.104*settle+.164*dive;
  center.value.set(.5-shift+(.213-.366*rise-.093*settle+.317*dive)/ar,(tall?.718:.664)-.09*rise-.124*dive);
  return view;
}

export function drawCutin(G){
  const h=G.player.h,world=G.scene,post=G.post,focus=post.portrait;
  const bloom=post.bloomBase,blur=focus?.blur,fog=GU.uFogDensity.value,ink=GU.uOutlineK.value,spd=post.u.uSpeed.value;
  const view=focusCutin(G), t=clock.value;
  const mask=view.layers.mask;
  document.getElementById('cutin').style.setProperty('--take',String(t/.95));
  const wide=t<totality;
  const reflection=h.head.set.uniforms.uEclipse;
  sky.visible=grass.visible=wide;
  corona.visible=flower.mesh.visible=silk.visible=!wide;
  grass.position.copy(h.group.position);
  grass.quaternion.copy(h.group.quaternion);
  silk.position.copy(head);
  silk.quaternion.copy(h.group.quaternion);
  blossoms.material.uniforms.time.value=t*.61+motion.value*smooth((t-.73)/.22)*.349;
  // Place the flower in a real plane behind the heroine, aligned with the
  // eclipse through the offset lens. Its petals lift out of that plane.
  const distance=3.58, projection=view.projectionMatrix.elements;
  flower.time.value=t;
  flower.mesh.position.set((center.value.x*2-1+projection[8])/projection[0],(center.value.y*2-1+projection[9])/projection[5],-1)
    .multiplyScalar(distance).applyQuaternion(view.quaternion).add(view.position);
  flower.mesh.quaternion.copy(view.quaternion);
  flower.mesh.rotateX(Math.PI*.5+.18-.34*t);
  flower.mesh.rotateY(.26+t*.28);
  flower.mesh.scale.setScalar(2*radius.value*distance/projection[5]*1.19);
  keep.clear();keep.add(h.group);for(const s of h.softs)keep.add(s.mesh);
  if(wide && G.player.anim.name==='cutinOrbit'){
    view.layers.enable(1);
    keep.add(G.player.trail.mesh);
    if(h.sword2)keep.add(G.player.trail2.mesh);
  }
  for(const o of world.children)if(o.visible&&!keep.has(o)){o.visible=false;hidden.push(o);}
  let undo;
  try{
    world.add(...optics);
    if(reflection)reflection.value=smooth((t-.185)/.083)*(1-smooth((t-.32)/.24));
    GU.uFogDensity.value=0;GU.uOutlineK.value=wide?.48:.435;
    h.bladeWorld(a,b);
    undo=portraitLight(ULT_PORTRAIT,GU,a.lerp(b,.36),h.group.quaternion);
    const lift=smooth((t-.095)/.19), surge=smooth((t-.724)/.226);
    const sweep=smooth((t-.16)/.49);
    // Grazing key travels from the far cheek to the front of the bang.
    GU.uLightDir.value.set(.75-.984*sweep,.73-.316*surge,.22+.42*lift).normalize().applyQuaternion(h.group.quaternion);
    GU.uLightCol.value.setRGB(.58+.324*lift,.51+.317*lift,.664+.238*lift);
    GU.uShadeCol.value.setRGB(.389,.318,.624);
    GU.uRimCol.value.setRGB(.42+.33*surge,.83+.24*surge,1.52+.28*surge);
    GU.uRimCol2.value.setRGB(1.49,.688,.552+.337*lift);
    GU.uRimDir2.value.set(.67,.02,-.58).normalize().applyQuaternion(view.quaternion);
    GU.uRimDir.value.set(-.67,.42,-.46).normalize().applyQuaternion(view.quaternion);
    GU.uBladeInt.value=.554+.267*lift+1.13*surge;
    if(wide){
      const crest=motion.value*smooth((t-.043)/.031)*(1-smooth((t-.099)/.038));
      GU.uLightCol.value.setRGB(.32+.29*crest,.248+.23*crest,.535+.18*crest);
      GU.uShadeCol.value.setRGB(.155+.15*crest,.091+.119*crest,.34+.14*crest);
      GU.uRimCol2.value.setRGB(2.12,1.11,.57);
      GU.uBladeInt.value=.44;
    }
    h.syncFaceLight();
    if(G.self&&G.quality.self){G.player.rig.b('hips').getWorldPosition(hips);hips.y+=.05;G.self.render(world,h,hips);}
    if(focus)focus.blur=0;
    post.u.uSpeed.value=motion.value*(wide?0:.047*(1-smooth(t/.21))+.293*surge);
    if(bloom)post.bloomBase=bloom*(.754+.246*surge);
    post.render(world,view,G.rawTime);
  }finally{
    view.layers.mask=mask;
    if(reflection)reflection.value=0;
    if(bloom)post.bloomBase=bloom;
    world.remove(...optics);
    undo?.(); GU.uFogDensity.value=fog;GU.uOutlineK.value=ink;post.u.uSpeed.value=spd;
    h.syncFaceLight();
    if(focus)focus.blur=blur;
    for(const o of hidden)o.visible=true;
    hidden.length=0;keep.clear();
  }
}
