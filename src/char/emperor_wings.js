// The sovereign's two wings share their bind mesh. Shoulder and carpus are
// real pivots. Each remex opens about its own quill with a travelling delay.
const T=THREE, {sin,cos,PI}=Math, tau=PI*2;
const V=(...a)=>new T.Vector3(...a);
const track=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
const ease=(a,b,x)=>smooth((x-a)/(b-a));
const wrist=[4.48,2.58,-.98];
const iron=[.038,.049,.087,1],silver=[.494,.496,.528,1],brass=[.359,.18,.065,2],
 gold=[.79,.497,.194,2],pearl=[.779,.687,.506,1],flame=[2.27,1.26,.49,3];

function plumage(lunar){
 return new T.ShaderMaterial({
  side:T.DoubleSide,extensions:{derivatives:true},
  uniforms:{lunar,wing:{value:new T.Vector4()}},
  vertexShader:`
   uniform vec4 lunar,wing;
   attribute vec3 quill;
   attribute vec4 vane;
   varying vec3 n,eye;
   varying vec4 marks;
   varying vec2 st;
   void main(){
    st=uv;
    float u=uv.x,f=vane.x;
    float delay=.05+.3*f+.026*sin(4.1*vane.z);
    float growth=smoothstep(delay,delay+.595,wing.x);
    float folded=1.-growth;
    float lag=lunar.x*1.7-f*1.66-u*.68+wing.w*.29;
    float gust=sin(lag)+.32*sin(lag*1.82+vane.z*.74);
    float twist=folded*vane.w+u*(.033*gust-.086*wing.z);
    float a=sin(twist),b=cos(twist);
    mat2 bend=mat2(b,a,-a,b);
    vec3 d=position-quill;
    d.xy=bend*d.xy;
    float tip=u*u*(1.-.18*vane.y);
    d.z+=tip*(.31*gust+.53*wing.z+.09*sin(4.*lag+vane.z));
    d.y+=tip*(.13*sin(lag*1.7+vane.z*.25)+.18*wing.z);
    vec3 p=quill+d*(.018+.982*growth);
    vec4 world=modelMatrix*vec4(p,1.);
    n=mat3(modelMatrix)*vec3(bend*normal.xy,normal.z);
    eye=cameraPosition-world.xyz;
    float ignition=(1.-smoothstep(.91,1.,growth))*(1.-smoothstep(.015,.22,abs(growth-.57-.28*u)));
    marks=vec4(f,vane.y,vane.z,ignition);
    gl_Position=projectionMatrix*viewMatrix*world;
   }`,
  fragmentShader:`
   uniform vec4 lunar,wing;
   varying vec3 n,eye;
   varying vec4 marks;
   varying vec2 st;
   float line(float d,float w){
    float aa=max(.0005,fwidth(d)*.63);
    return (1.-smoothstep(max(.0,w-aa),w+aa,abs(d)))*min(1.,w*1.7/aa);
   }
   void main(){
    float u=st.x,v=abs(st.y),f=marks.x,j=marks.y,id=marks.z;
    vec3 N=normalize(n),V=normalize(eye);
    if(dot(N,V)<0.)N=-N;
    vec3 R=reflect(-V,N);
    float silk=.5+.5*cos(12.*R.y+4.*R.x+u*5.+id);
    float light=.57+.47*smoothstep(-.35,.96,dot(N,vec3(-.32,.71,.62)));
    float facing=pow(1.-clamp(dot(N,V),0.,1.),3.);
    float comb=u*(88.-15.*j)-v*(6.8-1.3*j)+1.11*sin(10.*u+id*.7);
    float barbs=cos(6.283*comb)*(1.-smoothstep(.26,.84,fwidth(comb)));
    float overlap=smoothstep(.09,.85,u)*(.99-.46*v*v);
    // Indigo shadows give way to moonlit pearl, then a dark nib edged
    // with gold. The long flight feathers carry paired crescent inlays.
    float white=clamp(.22+.62*f+.20*sin(id*2.36)-.125*j+.065*lunar.y,0.,1.);
    vec3 dusk=mix(vec3(.052,.063,.139),vec3(.133,.189,.305),silk);
    vec3 nacre=mix(vec3(.45,.51,.68),vec3(1.09,.957,.728),silk*.69+.31*u);
    vec3 paint=mix(dusk,nacre,white*smoothstep(.15,.843,u));
    paint*=mix(.33,1.15,overlap)*light*(.95+.099*barbs);
    float cut=u-.097*v*v;
    float seal=1.-smoothstep(.25,1.7,j);
    paint=mix(paint,vec3(.046,.06,.123)+silk*vec3(.067,.061,.108),.84*smoothstep(.68,.742,cut)*seal);
    float shaft=line(st.y,.027)*smoothstep(.12,.5,u)*(1.-smoothstep(.8,.994,u));
    float leaf=line(cut-.701,.008)+.68*line(cut-.669,.0045);
    float barb=line(u+.105*v-.907,.009)*smoothstep(.63,.83,u);
    float gem=1.-smoothstep(.029,.041,abs(u-.809)+.108*v);
    float trim=seal*(leaf+.76*barb+gem)+.76*shaft;
    float gold=clamp(trim+line(v-.973,.019)*.37,0.,1.);
    float pass=.5+.5*cos(f*9.+u*3.3-2.35*lunar.x);
    vec3 enamel=vec3(.76,.379,.115)+vec3(.88,.739,.384)*silk;
    paint=mix(paint,enamel,gold);
    paint+=vec3(.38,.373,.463)*facing*(.44+.32*silk);
    float fire=marks.w+wing.y*(.31+.69*pass)+.39*lunar.z;
    paint+=vec3(1.38,.78,.29)*(trim*(.084+.24*pass+.87*fire)+.32*marks.w);
    paint+=vec3(.39,.257,.139)*u*fire;
    gl_FragColor=vec4(paint,1.);
   }`
 });
}

// The knuckle line and the silhouette are independent curves. The long
// primaries turn up at their tips; the secondaries hang below the elbow.
const tips=[
 [6.41,-2.89],[7.36,-2.69],[8.31,-2.36],[9.16,-1.96],[10.03,-1.28],
 [10.96,-.52],[11.51,.31],[12.15,1.24],[12.61,2.42],[12.74,3.54],
 [12.59,4.63],[12.19,5.56],[11.49,6.35],[10.52,6.83]
];
function edge(hand,f){
 if(hand)return [wrist[0]+3.16*f,wrist[1]+1.03*f+.35*sin(f*PI),wrist[2]+.31*f];
 return [4.48*f,2.58*f-.51*sin(f*PI)+.28*sin(2*PI*f),-.98*f-.29*sin(PI*f)];
}
function feathers(hand){
 const P=[],U=[],Q=[],A=[],I=[];
 function feather(root,end,width,curve,f,tier,id){
  const axis=V(...end).sub(V(...root)),norm=V(-axis.y,axis.x,0).normalize();
  const steps=tier===0?24:tier===1?15:9,columns=tier===0?8:tier===1?6:4;
  const fold=hand?.94-1.9*f:.89-.42*f;
  for(let i=0;i<=steps;i++){
   const u=i/steps,arc=sin(PI*u),swell=Math.pow(arc,.69)*(.96+.18*u);
   const camber=curve*(.75+.47*u)*arc;
   for(let k=0;k<=columns;k++){
    const v=k*2/columns-1;
    const notch=u>.52&&i<steps-1&&((i+id)%8===0||((i+id)%7===0&&v<0))?.76:1;
    const w=v*width*swell*(v>0?.88:1.12)*(Math.abs(v)>.86?notch:1);
    const p=V(...root).addScaledVector(axis,u).addScaledVector(norm,camber+w);
    p.z+=swell*(.153-.139*v*v-.113*v)+.19*arc+.013*cos(id)*u;
    const a=P.length/3;
    P.push(p.x,p.y,p.z);U.push(u,v);Q.push(...root);
    A.push(hand?.412+.588*f:.412*f,tier,id,fold);
    if(i&&k)I.push(a-columns-2,a-columns-1,a,a-columns-2,a,a-1);
   }
  }
 }
 for(let j=0;j<4;j++){
  const count=(hand?tips.length:12)+j*3;
  for(let i=0;i<count;i++){
   const f=i/(count-1),id=i+29*j+(hand?17:0);
   const root=edge(hand,hand?.951*f:.043+.953*f);
   let x,y;
   if(hand){
    const t=f*(tips.length-1),k=Math.min(tips.length-2,Math.floor(t)),a=t-k;
    x=tips[k][0]*(1-a)+tips[k+1][0]*a;
    y=tips[k][1]*(1-a)+tips[k+1][1]*a;
   }else{
    x=1.24+4.64*f+.28*sin(PI*f);
    y=-4.81+1.90*f+.12*sin(id*4.2);
   }
   const scale=[1,.742,.494,.288][j]*(1+.028*sin(id*4.45));
   const end=[root[0]+(x-root[0])*scale,root[1]+(y-root[1])*scale,
    root[2]+(-1.96+.82*f)*scale+.173*j];
   root[2]+=.143*j;
   const width=(hand?.564:.357)*[1,.923,.791,.662][j];
   feather(root,end,width,(hand?-.67+.68*(1-f):-.33)*scale, f,j,id);
  }
 }
 const g=new T.BufferGeometry();
 for(const [name,data,size] of [['position',P,3],['uv',U,2],['quill',Q,3],['vane',A,4]])
  g.setAttribute(name,new T.Float32BufferAttribute(data,size));
 g.setIndex(I);g.computeVertexNormals();return g;
}

// A jointed gold comb follows the leading edge. The wrist is marked by a
// small black sun, with the same metal and enamel as the sovereign's crown.
function fittings(Clay,hand){
 const a=new Clay(),at=(f,h=0,d=0)=>{
  const [x,y,z]=edge(hand,f);return [x,y+h,z+d];
 };
 const size=f=>hand?.27*(1.-f*.97):.32-.12*f;
 a.tube(track(30,u=>at(u)),track(30,size),iron,12);
 for(const [y,d,w,metal] of [[.07,.08,.074,gold],[.239,.015,.024,pearl],[-.12,.13,.056,brass]]){
  a.tube(track(25,f=>at(f,y*(hand?1-f:1),size(f)+d)),track(25,f=>w*(hand?1-.92*f:1)),metal,6);
 }
 const n=hand?10:13;
 for(let i=0;i<n;i++){
  const f=i/n,p=at(f,-.12,.47);
  const span=(hand?.76:.47)+.14*sin(f*PI);
  a.leaf(p,[p[0]+span,p[1]+span*.83,p[2]-.17],span*.209,-.12,i%3?iron:gold,silver,.068);
  const q=at(f,-.04,.62);
  a.leaf(q,[q[0]+.37,q[1]-.52-.13*sin(f*PI),q[2]-.058],.145,.086,i%3?brass:pearl,gold,.082);
 }
 if(hand){
  const [x,y,z]=wrist,h=z+.71;
  const pt=(angle,r,d=0)=>[x+r*cos(angle),y+r*sin(angle),h+d];
  a.oval([x,y,h],.582,.582,.181,iron,18);
  for(const [r,w,c] of [[.68,.019,gold],[.549,.061,brass],[.485,.032,pearl],[.392,.016,flame],[.29,.034,gold]])
   a.circ(x,y,h+.16,r,w,c,0,tau,52);
  for(let i=0;i<16;i++){
   const k=i*tau/16,reach=i%4===0?1.049:i%2===0?.857:.738;
   a.leaf(pt(k,.498,.135),pt(k,reach,.093),i%4?.065:.097,.034,i%2?gold:pearl,brass,.057,6);
   if(i%2===0)a.oval(pt(k,.599,.179),.04,.04,.04,flame,5);
  }
  a.oval([x,y,h+.214],.218,.218,.087,iron,10);
  a.leaf(pt(-PI/2,.292,.33),pt(PI/2,.292,.33),.104,0,flame,null,.044,8);
  a.leaf(pt(PI,.174,.33),pt(0,.174,.33),.053,0,flame,null,.044,8);
 }else{
  for(let i=0;i<2;i++){
   const chain=track(36,(u,k)=>{
    const p=at(.074+.89*u,-(.748+i*.509)*sin(PI*u),.856);
    if(k%4===2){
     const [x,y,z]=p,w=.103-.022*i,l=.28+.23*sin(PI*u);
     a.oval(p,.051,.051,.051,i?gold:pearl,6);
     a.leaf(p,[x+.06,y-l,z+.028],w,.026,i?gold:iron,flame,.058,7);
    }
    return p;
   });
   a.tube(chain,i?.014:.024,i?pearl:gold,5);
  }
 }
 return a;
}

// A preparatory lift, one fast power stroke, then a slower recovery. The
// hover cycle starts at the very top of the launch beat, with zero velocity.
function wingBeat(t,landing){
 const cycle=Math.max(0,t-1.12)/1.62;
 const phase=cycle-Math.floor(cycle);
 const beat=t<1.12?.268*ease(0,.195,t)-.812*ease(.195,.551,t)+.695*ease(.551,1.12,t):
  .151-.527*(ease(0,.411,phase)-ease(.411,1,phase));
 // The brake is keyed to descent progress, so a different number of
 // volleys cannot interrupt the flare or change the touchdown pose.
 const brake=.207-.449*ease(.326,.713,landing)+.242*ease(.713,1,landing);
 return beat+(brake-beat)*ease(0,.326,landing);
}

export function emperorWings(body,material,Clay){
 const parts=[false,true].map(hand=>{
  const feathersGeo=feathers(hand);
  const mounting=fittings(Clay,hand).geometry();
  return [feathersGeo,mounting];
 });
 const wings=[1,-1].map(s=>{
  const root=new T.Group(),hand=new T.Group(),paint=plumage(material.uniforms.lunar);
  root.name=s>0?'sovereign-first-wing':'sovereign-second-wing';
  root.position.set(.641*s,1.86,-1.68);body.add(root);
  hand.position.set(...wrist);root.add(hand);
  parts.forEach(([fan,armour],i)=>{
   const pivot=i?hand:root;
   const remiges=new T.Mesh(fan,paint),spar=new T.Mesh(armour,material);
   if(i){remiges.position.copy(hand.position).negate();spar.position.copy(remiges.position);}
   pivot.add(remiges,spar);
   remiges.frustumCulled=false;
  });
  return {root,hand,s,paint};
 });
 return {
  pose(t,phase,p,slump){
   const {unseal=1,turn=0,charge=0,invoke=0,smite=0,sweep=0,drive=0,lift=0,
    pulse=0,volley=0,barrage=0,flightTime=0,landing=0}=p;
   const airborne=phase===2&&flightTime>0&&landing<1;
   const beat=airborne?wingBeat(flightTime,landing):0;
   // The wrist trails the shoulder, bends against the air on the way
   // down and closes behind the primary feathers on the return stroke.
   const handBeat=airborne?wingBeat(flightTime-.137,landing-.137/1.08):0;
   const flex=(handBeat-beat)*(1.-ease(.779,1,landing));
   const recovery=Math.max(0,-flex);
   for(const {root,hand,s,paint} of wings){
    const form=s>0?1:2,opening=phase===form?unseal:phase>form?1:0;
    root.visible=opening>.001;if(!root.visible)continue;
    const reach=ease(0,.64,opening);
    const fan=ease(.16,.86,opening);
    const snap=ease(.22,.56,opening)*(1.-ease(.56,1,opening));
    const scale=.018+.982*reach;
    root.scale.set(s*scale,scale,scale);
    const rhythm=t*1.62+s*.189;
    const stroke=sin(rhythm),lag=sin(rhythm-.84);
    // Counter-rotate the wings against a staff twist, keeping the front
    // play space clear. The wrist follows a little behind the shoulder.
    const up=.102*invoke+.056*charge+.043*lift-.136*smite-.068*drive;
    const flick=.93*pulse+.43*volley*sin(t*7.)+.31*barrage*cos(5.*t);
    root.rotation.set(.021*stroke+.079*drive,
     s*(.109+.047*lag+.72*(1.-reach)+.22*slump)-.79*turn,
     s*(.093*(1.-reach)+.139*snap+.046*stroke+up-.153*slump-.047*flick)-.039*sweep);
    hand.rotation.set(.041*lag+.076*invoke,
     .098+.107*stroke+.937*(1.-fan)+.107*drive-.136*snap,
     .46*(1.-fan)-.06*snap+.064*lag-.095*smite+.06*invoke+.048*flick);
    if(airborne){
     root.rotation.z+=s*beat;
     root.rotation.y+=s*(.36*recovery-.097*flex);
     root.rotation.x+=.22*flex;
     hand.rotation.z+=.82*flex+.167*beat;
     hand.rotation.y+=1.17*recovery-.225*flex;
     hand.rotation.x+=.31*flex;
    }
    paint.uniforms.wing.value.set(opening,.41*charge+.58*pulse+.48*snap,
     flick+.42*lag+.48*smite-1.62*flex,s);
   }
   return flex;
  },
  dispose(){for(const w of wings)w.paint.dispose();}
 };
}
