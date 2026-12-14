// The ink pass is a variant of our existing HDR composite. Its shader and
// uniforms are cached without changing the standard game's shader or bloom.
import {hits, ease, spline} from '../game/zanshin_motion.js';
import {renderZanshinIntro,prepareZanshinIntro} from './zanshin_intro.js';
const T=THREE;
const variants=new WeakMap();
function variant(post) {
 const base=post.mComp, key=base.defines?.EDGE_CA!==undefined;
 let item=variants.get(base);
 if(item && item.key===key) return item;
 item?.m.dispose();
 const m=new T.ShaderMaterial({uniforms:{...base.uniforms},vertexShader:base.vertexShader,
   defines:{...base.defines},fragmentShader:base.fragmentShader,depthTest:false,depthWrite:false});
 const vars={still:{value:0},frameNow:{value:0},take:{value:0},weak:{value:0},star:{value:new T.Vector3()},rim:{value:new T.Vector4()},split:{value:new T.Vector4()}};
 Object.assign(m.uniforms,vars);
 m.fragmentShader=`
 uniform float take,weak,frameNow,still;
 uniform vec3 star;
 uniform vec4 rim,split;
 float Hh(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1077,.1135,.1415));q+=dot(q,q.yxz+23.61);return fract((q.x+q.y)*q.z);}
 float Ng(vec2 p){vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(Hh(q),Hh(q+vec2(1,0)),f.x),mix(Hh(q+vec2(0,1)),Hh(q+1.),f.x),f.y);}

 vec3 brushRun(vec3 canvas,vec2 local,float ang,float delay,float seed,float side,float breadth){
   if(delay< -3. ||delay>16.)return canvas;
   vec2 d=vec2(cos(ang),sin(ang))*side;
   float x=dot(local,d);
   float speed=.296+.018*seed;
   float travel=(delay+.307)*speed;
   float edge=travel-x;
   float y=dot(local,vec2(-d.y,d.x))-(.041+.062*sin(seed*2.))*x*x;
   if(edge<-.366||abs(y)>.32)return canvas;
   float a=1.-smoothstep(5.9,16.,delay);
   float body=1.-smoothstep(.1,1.17,abs(x-.14));
   float front=smoothstep(-.04,.15,edge)*(1.-smoothstep(.24,1.31,edge));
   vec2 uv=vec2(x+seed*12.51,y)*vec2(4.7,257.);
   float tooth=Ng(uv*.58)*.43+Ng(uv*vec2(.36,3.43))*.38+Ng(uv*vec2(2.26,1.9))*.19;
   float width=breadth*(.0024+.022*front+.009*exp(-max(0.,delay)*.33))*body*(.1+1.35*tooth);
   float splitLine=abs(y-.0027*(tooth-.5));
   float ink=1.-smoothstep(width*.56,width+.001,splitLine);
   float silk=exp(-splitLine*581./breadth)*body;
   float envelope=smoothstep(-.04,.06,edge)*a;
   vec3 base=vec3(.013,.006,.035);
   float inkWeight=1.-smoothstep(width*1.68,width*4.2+.004,abs(y+.016*front*body)+.019*(.44-tooth));
   canvas=mix(canvas,base,envelope*inkWeight*.923*body);
   vec3 pigment=mod(seed,2.)<.5?vec3(.91,.118,.063):vec3(.487,.355,.984);
   if(seed>5.)pigment=vec3(.93,.073,.016);
   canvas=mix(canvas,pigment*(.91+tooth*.45),ink*envelope*body);
   float line=exp(-abs(y-.024*body)*1231.)*smoothstep(.53,.81,tooth)*body;
   float comb=Ng(vec2(4.32*x+seed*11.,(y+.013*sin(x*5.))*468.))*.64+.36*Ng(uv*vec2(.7,1.79));
   float dry=smoothstep(.575,.744,comb)*smoothstep(.002,.028,abs(y))*(1.-smoothstep(.031,.118,abs(y+.007)))*body;
   float speedInk=smoothstep(.4,.86,front)*dry*envelope;
   canvas+=(pigment*.72+vec3(.442,.181,.054))*speedInk*1.57;
   float dust=Ng(vec2(174.*x+seed,206.*y));
   canvas+=smoothstep(.869,.99,dust)*vec3(.95,.359,.139)*envelope*front*(1.-smoothstep(.06,.165,abs(y)))*body;
   vec3 paper=vec3(1.,.905,.738);
   canvas+=envelope*((silk*1.65+line+.36*ink*(.6+front))*paper+pigment*.72*exp(-48.*abs(y))*body);
   canvas+=vec3(1.,.79,.431)*a*1.64*exp(-length(vec2(edge,y*2.))*14.);
   return canvas;
 }
 `+m.fragmentShader.replace("gl_FragColor = vec4(col, 1.0);",`
   vec2 rel=(vUv-.5)*vec2(uAspect,1.);
   float lum=dot(col,vec3(.29,.58,.13));
   float grain=Hh(floor(vUv*vec2(1920.,1080.)))-.5;
   if (take<176.) {
     col*=vec3(1.06,1.036,1.04);
     vec2 w=(vUv-star.xy)*vec2(uAspect,1.);
     col+=star.z*vec3(1.,.761,.39)*(.93*exp(-abs(w.y-.039*w.x)*491.-abs(w.x)*9.)+.92*exp(-length(w)*32.)+.761*exp(-abs(w.x+.039*w.y)*614.-abs(w.y)*22.));
     if (take>=162.) {
       vec2 pixel=vec2(.00089,.001582);
       float pulp=Ng(rel*86.)+.45*Ng(rel*267.)+.25*Ng(rel*559.)-.84;
       vec2 tex=vec2(Ng(vec2(27.,115.)*rel),Ng(rel*vec2(153.,19.)))-.5;
       vec2 a=vUv+pixel*tex*.98;
       vec3 l=vec3(.28,.57,.15);
       float aa=dot(l,texture2D(tScene,a).rgb);
       vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
       float d=abs(dot(l,texture2D(tScene,a+dx).rgb-texture2D(tScene,a-dx).rgb))+abs(dot(l,texture2D(tScene,a+dy).rgb-texture2D(tScene,a-dy).rgb));
       vec3 paper=vec3(.991,.963,.883)+.056*pulp+.053*grain;
       float value=aa+.055*pulp;
       vec3 stain=vec3(.024,.014,.041)+.043*(grain+.51)+pulp*.053;
       vec3 wash=mix(stain,vec3(.401,.388,.447)+pulp*.168,smoothstep(.092,.219,value));
       wash=mix(wash,paper,smoothstep(.196,.43,value));
       wash=mix(wash,stain,.812*smoothstep(.087,.354,d)*smoothstep(.086,.249,aa)*(1.-smoothstep(.9,1.61,aa)));
       float fine=smoothstep(1.02,2.,texture2D(tScene,a).b);
       wash=mix(wash,vec3(.76,.084,.037),fine*.894);
       col=mix(wash,vec3(.245,.217,.239),still*.52);
     }
   }else{
     col=(col-vec3(.037,.033,.029))*vec3(1.08,1.077,1.084)+vec3(.029,.029,.036);
     col+=vec3(.14,.093,.058)*weak*pow(max(0.,lum),1.42);
     col*=1.-weak*.267*(1.-smoothstep(.19,.7,lum));
     vec2 w=(vUv-rim.xy)*vec2(uAspect,1.);
     vec2 z=vec2(dot(w,vec2(cos(rim.w),sin(rim.w))),dot(w,vec2(-sin(rim.w),cos(rim.w))));
     float beam=exp(-abs(z.y)*340.-abs(z.x)*4.15)+.193*exp(-abs(z.y)*67.-abs(z.x)*2.19);
     float crossFire=exp(-abs(z.x)*541.-abs(z.y)*12.);
     float blaze=.73*exp(-length(w)*21.)+.41*exp(-length(w)*8.);
     col+=vec3(1.,.692,.328)*rim.z*(.91*beam+crossFire+blaze);
     col+=vec3(.26,.34,.57)*exp(-abs(z.y)*445.-abs(z.x)*3.92)*rim.z;
     if(take>=322.&&take<325.&&still<.5){
       vec3 warm=vec3(1.,.936,.808)+grain*.061;
       vec3 line=mix(vec3(.022,.015,.064),vec3(.33,.174,.312),smoothstep(.1,.35,lum));
       float dark=smoothstep(.36,.415,lum+.056*grain);
       col=mix(col,mix(line,warm,dark)+vec3(1.,.176,.037)*beam,(1.-smoothstep(323.,325.,take))*.828);
     }

     float n=frameNow;
     if(n>=157. && n<191.){
       float inkwash=smoothstep(156.,160.,n)*(1.-smoothstep(188.,191.,n));
       float shade=clamp(lum*.955+.043*grain,0.,1.);
       vec3 field=mix(vec3(.02,.011,.048),vec3(.26,.196,.412),smoothstep(.048,.427,shade));
       field=mix(field,vec3(.936,.77,.706),smoothstep(.34,.88,shade));
       col=mix(col,field,inkwash*.781);
       vec2 point=(vUv-split.zw)*vec2(uAspect,1.);
       col=brushRun(col,point-vec2(0.,-.029),-.614,n-162.,1.,1.,1.04);
       col=brushRun(col,point+vec2(0.,-.033),.325,n-168.,2.,-1.,1.18);
       col=brushRun(col,point-vec2(0.,-.022),-.184,n-174.,3.,1.,.863);
       col=brushRun(col,point+vec2(0.,.047),.923,n-180.,4.,-1.,1.01);
       col=brushRun(col,point+vec2(0.,-.016),-.057,n-186.,5.,1.,1.37);
       col*=1.-.57*smoothstep(188.,191.,n);
     }
     if(n>=196.&&n<216.){
       col*=1.-.52*smoothstep(196.,200.,n)*(1.-smoothstep(200.,201.,n));
       vec2 offset=(vUv-rim.xy)*vec2(uAspect,1.);
       if(n>=205.)offset=(vUv-split.zw)*vec2(uAspect,1.);
       col=brushRun(col,offset,.056,n-201.,6.,1.,2.124);
     }
     if(n>=215.){
        vec2 hand=(vUv-split.xy)*vec2(uAspect,1.);
        vec2 cut=(vUv-split.zw)*vec2(uAspect,1.);
        float release=smoothstep(266.,267.,n)*(1.-smoothstep(268.,280.,n));
        float settle=smoothstep(215.,230.,n)*(1.-smoothstep(267.,280.,n));
        float x=cut.x;
        float y=cut.y-.053*x+.062*x*x;
        float arc=exp(-abs(y)*729.-abs(x)*(12.-9.*release));
        float bleed=exp(-abs(y)*108.-abs(x)*9.);
        float glint=exp(-abs(hand.y-.093*hand.x)*588.-abs(hand.x)*13.)+exp(-length(hand)*51.);
        float sheath=smoothstep(263.,265.,n)*(1.-smoothstep(265.,274.,n));
        col*=1.-.097*settle;
        col+=vec3(1.,.522,.205)*settle*(arc*(.8+1.3*release)+bleed*(.26+.6*release));
        col+=vec3(1.,.844,.588)*sheath*glint*1.25;
     }
     float hush=1.-smoothstep(0.,4.,take-176.);
     col=mix(col,vec3(lum)*vec3(1.,.961,.881),hush*.51);

   }
   if(take>=168.&&take<183.&&still<.5){
     float s=(take-168.)/14.;
     float n=rel.y-.114*rel.x;
     float fly=rel.x+1.32-2.61*s;
     float r=Ng(vec2(fly*1.95,n*74.));
     float jitter=.51*Ng(vec2(fly*1.91,n*372.))+.35*Ng(vec2(fly*6.,n*115.))+.14*grain;
     float smear=abs(fly+.22*n+(.17+.27*r)*sin(7.*n)+.45*jitter);
     float throat=1.-smoothstep(.04,.51,abs(n));
     float tail=1.-smoothstep(.013,.66,smear+.53*throat+.41*r-.423*jitter);
     tail*=smoothstep(.01,.355,s)*(1.-smoothstep(.63,1.,s));
     col=mix(col,vec3(.016,.009,.048)+vec3(.106,.089,.13)*jitter,tail);
     col+=vec3(.96,.397,.077)*exp(-abs(n+.269-.147*fly)*215.)*tail;
   }
   gl_FragColor=vec4(col,1.);
 `);

 item={m,vars,key};variants.set(base,item);
 return item;
}

export function prepareZanshin(G){
 prepareZanshinIntro(G);
 if(!window.requestIdleCallback||!G.renderer?.compile)return;
 window.requestIdleCallback(()=>{
    if(G.state!=='title'||G.cinematic)return;
    const room=new T.Scene();
    room.add(new T.Mesh(G.post.quad.geometry,variant(G.post).m));
    G.renderer.compile(room,G.post.cam);
 });
}

function ink(G,z,vars){
 const u=G.post.u, i=z.i;
 vars.take.value=i;
 vars.frameNow.value=z.j;
 vars.still.value=z.quiet?1:0;
 const project=p=>p.clone().project(G.camera);
 if(z.j>=142){
    const hand=project(G.player.bladeBase);
    const bone=z.pair?.bone;
    const at=bone && !z.primary?.remove ? bone.getWorldPosition(new T.Vector3()) :
       z.pair?.xyz || z.center;
    const foe=project(at);
    vars.split.value.set(.5+.5*hand.x,.5+.5*hand.y,.5+.5*foe.x,.5+.5*foe.y);
 }
  const j=hits.findIndex(t=>i>=t&&i<t+8);
  const bpm=j<0?0:Math.exp(-.398*(i-hits[j]));
  vars.weak.value=bpm;
  const a=project(z.pair?.point || z.center);
  vars.rim.value.set(.5+a.x*.5,.5+a.y*.5,bpm*(j===6?1.35:.728),[-.365,.124,-.528,.425,-.179,.391,-1.038][Math.max(0,j)]);
  u.uSpeed.value=.631*ease(167,178,i)*(1-ease(179,193,i))+.437*bpm+.187*ease(212,241,i)*(1-ease(257,290,i));
  u.uRadial.value=.13*bpm+.201*ease(171,176,i)*(1-ease(177,191,i))+.212*ease(319,322,i)*(1-ease(323,330,i));
  u.uCA.value=.002+.00387*bpm;
  u.uGrainK.value=.511;
  u.uFlash.value.set(.68,.713,1,.021*ease(396,397,i)*(1-ease(397,407,i)));

 u.uImpact.value=0;u.uMono.value=0;u.uTint.value.set(1,1,1);
 if(z.quiet){u.uSpeed.value=u.uRadial.value=u.uCA.value=u.uFlash.value.w=0;vars.weak.value=0;vars.rim.value.z*=.28}
 vars.star.value.set(0,0,0);
}

// Fold a small fan of maple leaves, all in one draw.
function maples() {
 const leafGeo=new T.BufferGeometry();
 const verts=[],colors=[];
 for(let l=-2;l<=2;l++){
   const len=1-Math.abs(l)*.177;
   function leaf(x,y,z,b){
     const a=l*.756;
     verts.push(len*(x*Math.cos(a)+y*Math.sin(a)),len*(-x*Math.sin(a)+y*Math.cos(a)),z*len);
     colors.push(1.52*b,.499*b,.146*b);
   }
   for(const s of [-1,1]){
     const v=[[0,0,0],[s*.25,.39,0],[s*.145,.44,.01],[s*.209,.635,0],[s*.116,.578,.022],[0,1,.133]];
     for(let a=0;a<5;a++){
       const bright=(.98-.106*Math.abs(l))*(s>0?1:.571);
       leaf(0,.47,.146,bright*1.38);leaf(...v[a],bright*.89);leaf(...v[a+1],bright);
     }
   }
 }
 leafGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));leafGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));

 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 const leaves=new T.InstancedMesh(leafGeo,mat,48);
 for(let n=0;n<48;n++)leaves.setColorAt(n,new T.Color(n%3?0xf34e39:0xffd992));
 leaves.frustumCulled=false;
 return leaves;
}
const layers=new WeakMap();
function setLeaves(G,z) {
 let leaves=layers.get(G);
 if(!leaves){leaves=maples();layers.set(G,leaves)}
 const f=z.j, m=new T.Object3D();
 leaves.position.copy(z.center);leaves.rotation.y=z.yaw;
 leaves.count=G.qname==='low'||z.quiet?16:48;
 for(let n=0;n<leaves.count;n++){
   const w=(n*.712583)%1,d=(n*.39313)%1,A=(f-213)/60;
   const t=A+.231*ease(265,289,f);
   const x=-6.65+((n*.38173)%1)*8.4+(2.23+1.79*d)*t;
   const y=.079+w*2.44-.74*A+.293*Math.sin(4.28*t+n*1.71);
   const depth= -.318-(n%6===0?3.12:2.41*d)+.425*Math.cos(2.76*t+n*.482);
   m.position.set(-x,y,depth);

   let size=(.022+.031*w)*ease(205,223,f)*ease(.004,.26,y)*(1-ease(308,335,f));
   if(n%6===0)size*=1.39;
   m.scale.setScalar(size);
   m.rotation.set(1.22*Math.sin(n+2.35*t),5.46*d+t*(3.16+2.66*w),3.18*w-t*(1.84+3.42*d));
   m.updateMatrix();leaves.setMatrixAt(n,m.matrix);
 }
 leaves.instanceMatrix.needsUpdate=true;
 G.scene.add(leaves);
 return leaves;
}

// Defocus only the set. Both fighters, their shadows and the delayed
// strike stay sharp. The base pass is restored before menus or other modes.
function backdrop(G,z) {
 const show=[],bg=G.stage.root,f=z.j;
 const fade=ease(204,240,f), flurry=ease(156,159,f)*(1-ease(189,192,f));
 const focus=1-ease(295,333,f);
 const restore=()=>{bg.visible=true;for(const o of show)o.visible=true};
 return {blur:focus*(3.22+4.8*fade+3.6*flurry),dim:1-focus*(.175+.196*fade+.223*flurry),gain:1.29, restore,
    split(k){
       if(!k){
          for(const o of G.scene.children)if(o.visible&&o!==bg&&!o.isLight){show.push(o);o.visible=false}
       }else if(k===1){restore();bg.visible=false}
       else restore();
    }};
}
// Follow the spiral with the rival's silhouette. Rotate the cloth's
// world-space nodes with her body for this draw only. Her actual facing,
// AI state, guard and hit point are never overwritten by the performance.
const turn=[[142,-.82],[154,-.21],[159,.61],[167,1.372],[176,1.948],[186,2.58],
            [190,3.26],[201,5.89],[217,6.706],[245,6.76]];
function followStrike(z){
 const {j,primary:e,pair}=z;
 if(!e?.originalMikage||!pair?.bone||e.dragonActive||z.quiet||j<142||j>=267)return;
 const h=e.h,g=h.group;
 const at=pair.bone.getWorldPosition(new T.Vector3());
 const heading=z.yaw+spline(turn,j)[0];
 const diff=heading-g.rotation.y;
 const angle=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-ease(223,267,j));
 const reaction=ease(201,214,j)*(1-ease(239,266,j));
 const shift=new T.Matrix4().makeRotationY(angle);
 const axis=new T.Vector3(Math.cos(z.yaw),0,-Math.sin(z.yaw));
 shift.premultiply(new T.Matrix4().makeRotationAxis(axis,.126*reaction));
 shift.setPosition(at.clone().sub(at.clone().applyMatrix4(shift)));
 const parts=[g,...h.softs.map(s=>s.mesh)].map(mesh=>{
   if(mesh.matrixAutoUpdate)mesh.updateMatrix();
   const saved=[mesh,mesh.matrixAutoUpdate,mesh.matrix.clone()];
   mesh.matrixAutoUpdate=false;mesh.matrix.premultiply(shift);
   mesh.updateMatrixWorld(true);
   return saved;
 });
 return ()=>{
   for(const [mesh,auto,matrix] of parts){
     mesh.matrix.copy(matrix);mesh.matrixAutoUpdate=auto;mesh.updateMatrixWorld(true);
   }
 };
}
export function drawZanshin(G,z){
 const post=G.post,original=post.mComp,focus=post.portrait;
 const {m,vars}=variant(post);
 const u=post.u;
 const saved=[u.uCA.value,u.uRadial.value,u.uSpeed.value,u.uImpact.value,u.uMono.value,u.uGrainK.value];
 const flash=u.uFlash.value.clone(), tint=u.uTint.value.clone();
 let leaves,background,restoreRival;
 try{
    post.mComp=m; post.portrait=null;
    ink(G,z,vars);
    if(z.j<142) return renderZanshinIntro(G,z);
    restoreRival=followStrike(z);
    if(z.j>=205)leaves=setLeaves(G,z);
    if(G.stage?.root?.visible && G.quality.focus!==0 && G.qname!=='low')
      post.portrait=background=backdrop(G,z);
    post.render(G.scene,G.camera,G.rawTime);
 }finally{
    restoreRival?.();
    background?.restore();
    if(leaves)G.scene.remove(leaves);
    post.mComp=original;post.portrait=focus;
    [u.uCA.value,u.uRadial.value,u.uSpeed.value,u.uImpact.value,u.uMono.value,u.uGrainK.value]=saved;
    u.uFlash.value.copy(flash);u.uTint.value.copy(tint);
 }
}
