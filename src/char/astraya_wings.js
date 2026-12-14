// Astraya. Overlapping flight feathers share a wrist and fold into layers.
// Both the small mantle and its much larger projection use the same skeleton.
const PI=Math.PI;
const ease=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
const pulse=(t,w)=>Math.exp(-((t/w)**2));
const primary=[
 [1.06,.937],[1.14,.804],[1.21,.662],[1.19,.484],[1.17,.347],
 [1.12,.208],[1.04,.089],[.928,-.028],[.803,-.145],[.664,-.21],[.511,-.248],[.38,-.231]
];
const secondary=[
 [.893,.514],[.938,.361],[.916,.227],[.88,.112],[.778,.007],
 [.659,-.071],[.542,-.114],[.414,-.123],[.334,-.088]
];
const lower=[
 [.888,.113],[.863,-.035],[.801,-.178],[.71,-.305],[.59,-.393],[.48,-.479],[.36,-.529]
];

function quills(low){
 const p=[],uv=[],pinna=[],ix=[];
 const N=20,cols=6;
 function feather(side,row,j,tip){
   const [tx,ty]=tip, graduated=j/(row.length-1), u=1-graduated;
   const inner=row===secondary, under=row===lower;
   const rootX=(under?.076:.073)+(inner?.277:.39)*u*u;
   const rootY=under?-.01:(inner?.214:.264)*Math.pow(u,1.9);
   const angle=Math.atan2(ty-rootY,tx-rootX);
   const depth=(inner?.057:.035)+j*.008;
   const lift=under?.083:inner?.150:.221;
   const radius=(under?.077:inner?.071:.085)*(.69+.3*Math.sin(.55+graduated*PI));
   const sweep=(u*2-1)*.34;
   const id=p.length/3;
   for(let i=0;i<=N;i++){
     const t=i/N,s=t*(1-t)*4;
     const arc=Math.sin(PI*Math.pow(t,.78));
     const x=rootX+t*(tx-rootX)+s*.058*(1.-u);
     const y=rootY+t*(ty-rootY)+lift*arc*(1.-t*.36)-s*sweep*.096;
     const z=-depth-(under?.13:.257)*t*t+arc*.032+(inner?.044:0);
     const half=radius*(.018+.982*Math.pow(Math.max(0,arc),.773));
     const skew=angle+.68*(1-2*t);
     for(let c=0;c<=cols;c++){
       const v=2*c/cols-1,w=half*v*(v<0?1:.69);
       const barb=(c===0||c===cols)&&i>8&&i%6===j%4?.24:0;
       const breadth=w*(1.-barb);
       const dome=(1-v*v)*half*.28-v*half*(.24*Math.cos(PI*t)+.16);
       p.push(side*(x-breadth*Math.sin(skew)),y+breadth*Math.cos(skew),z+dome);
       uv.push(v,t);
       pinna.push(graduated,row===secondary?1:under?2:0,side);
       if(i<N&&c<cols){
         const k=id+i*(cols+1)+c,a=k+1,b=k+cols+1,d=b+1;
         if(side===1)ix.push(k,b,a,a,b,d);else ix.push(k,a,b,a,d,b);
       }
     }
   }
 }
 for(const s of [-1,1])for(const row of (low?[lower]:[primary,secondary]))
   row.forEach((pt,i)=>feather(s,row,i,pt));
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.setAttribute('pinna',new THREE.Float32BufferAttribute(pinna,3));
 g.setIndex(ix);g.computeVertexNormals();return g;
}
const common=`
uniform float wTime,wCharge,wBeat,wFlight,wStart,wFade,wStrike;
varying vec2 cut;
varying vec3 rays,light;
`;
const vertexShader=common+`
 attribute vec3 pinna;
 vec2 turn(vec2 q,float a){float s=sin(a),c=cos(a);return vec2(c*q.x-s*q.y,s*q.x+c*q.y);}
 void main(){
   cut=uv;rays=pinna;
   float y=uv.y,low=step(1.5,pinna.y);
   vec3 p=position;
   p.x=abs(p.x);
   float wrist=smoothstep(.12,.91,p.x);
   float hinge=wTime*2.67-wrist*.81-pinna.x*.77-low*.81;
   float t=wBeat-.088*wrist-.042*pinna.x;
   float fall=smoothstep(-.19,.063,t)*(1.-smoothstep(.13,.69,t));
   float flex=exp(-pow(abs((t-.093)/.19),2.));
   float lift=wCharge*(1.-fall);
   float unfurl=smoothstep(.0,.74,wStart-.125*pinna.x-.107*wrist);
   float curl=.125*sin(hinge)-.058+lift*.51-.51*fall+.11*wStrike;
   float flap=.058*sin(hinge)+lift*.18-.22*fall+.24*(1.-unfurl)-low*.065;
   p.z+=.077*y*y*(sin(hinge+.73)*.42+sin(wTime*4.15-y*3.)*.27);
   // The wrist and the tips lag the elbow on the upstroke and swing back
   // on release. All deformation is continuous through successive waves.
   p.xz=turn(p.xz,curl-.39*(1.-unfurl));
   p.xy=turn(p.xy,flap);
   p.y+=wrist*(.074*sin(hinge+.9)-.095*flex+.075*lift);
   p.z+=wrist*flex*.215-wStrike*.092*y;
   p.x*=pinna.z;
   vec4 eye=modelViewMatrix*vec4(p,1.);
   vec3 n=normalize(normalMatrix*normal);
   light=vec3(abs(dot(n,normalize(eye.xyz))),flex,unfurl);
   gl_Position=projectionMatrix*eye;
 }`;
const fragmentShader=common+`
 float sq(float x){return x*x;}
 float line(float d,float width){
  float a=max(.00001,fwidth(d)*.57);
  return (1.-smoothstep(width-a,width+a,abs(d)))*min(1.,1.85*width/a);
 }
 void main(){
  float x=cut.x,y=cut.y,q=rays.x,inner=step(.5,rays.y),sub=step(1.5,rays.y);
  float r=abs(x);
  float edge=smoothstep(.71,.98,r),shaft=line(x,.051);
  float barbs=.5+.5*cos(193.*y-(17.+4.*sin(q*5.))*r*(1.13-y));
  float ripple=.5+.5*cos(y*9.+q*16.-wTime*1.31);
  float gloss=pow(max(.0,light.x),9.);
  float pulse=exp(-sq((y-.48-.82*sin(wTime*1.15-q*1.8))/.217));
  float flare=light.y;
  float reach=y*.71+q*.26;
  float lightning=exp(-sq((reach-.41-1.9*wBeat)*6.));
  float trim=line(r-.835,.034)+.57*line(r-.748,.022);
  float barbLight=pow(barbs,5.)*(1.-smoothstep(.54,2.7,fwidth(y*193.)));
  vec3 deep=vec3(.075,.085,.29),mid=vec3(.301,.33,.72);
  vec3 argent=vec3(.863,.951,1.35),gold=vec3(1.52,.895,.27);
  vec3 tint=mix(deep,mid,.24+.37*ripple+.24*barbLight+.13*inner);
  tint=mix(tint,argent,.11+.29*y+.105*ripple+.109*gloss+.077*inner);
  float filigree=trim*smoothstep(.1,.42,y)*(1.-smoothstep(.83,.98,y));
  float stipple=pow(max(0.,cos((y-.41)*117.)),12.)*line(r-.52,.073);
  vec3 gleam=mix(gold,argent,smoothstep(.32,.87,y));
  vec3 c=tint+gleam*shaft*(.71+.39*pulse)+gold*(filigree*.462+.56*stipple);
  c+=argent*(.25*edge+.27*barbLight+.34*pulse+.24*gloss*gloss);
  c+=mix(vec3(.92,.62,.38),vec3(.28,.50,1.),ripple)*(.23*wCharge+.32*wStrike+.29*flare);
  c+=(argent+gold)*.54*lightning*(.56+.44*shaft);
  c+=gold*.336*inner*pow(1.-y,2.);
  // A warm caustic races out on the downstroke. Leave the cooler translucent
  // vanes in shadow so the silhouette stays readable under the flash.
  float opal=smoothstep(.18,.86,y)*(.62+.38*ripple);
  c*=1.-wFlight*(.32-.14*opal);
  c+=gold*(.78*shaft+.32*filigree)*(.57*flare+wCharge+wFlight*.68);
  c+=vec3(1.,.64,.23)*lightning*edge*.49;
  c+=argent*.81*pow(max(0.,cos(17.*y+q*54.+wTime*3.)),24.)*line(r-.794,.09)*opal;
  float cutaway=1.-.61*pow(1.-barbs,6.)*smoothstep(.56,.95,r);
  float a=.54+.14*inner+.12*edge+.23*filigree+.19*shaft+.09*ripple;
  a*=mix(1.,.72,wFlight)*mix(1.,.82,sub)*(1.-.26*smoothstep(.77,1.,y));
  a*=cutaway*light.z*wFade*smoothstep(.0,.127,y);
  gl_FragColor=vec4(c,a);
 }`;
function plumage(low,flight){
 const g=quills(low);
 const u={};
 for(const k of ['wTime','wCharge','wBeat','wFlight','wStart','wFade','wStrike'])u[k]={value:0};
 u.wBeat.value=12;u.wStart.value=1;u.wFade.value=1;u.wFlight.value=flight?1:0;
 const m=new THREE.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,
  extensions:{derivatives:true},side:THREE.DoubleSide,depthWrite:false,transparent:true});
 const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;
 mesh.name=flight?'celestial-flow':low?'lower-plumes':'upper-plumes';
 // Opaque costume and sword write depth first, even in the reflection pass.
 mesh.renderOrder=flight?2:3;
 return mesh;
}
export function astrayaMantle(forms){
 const layers=[];
 for(let i=0;i<2;i++){
   const g=forms.group(forms.chest,i+1,2,i?'lower-pair':'upper-pair');
   g.position.set(0,i?1.17:1.36,-.159);
   const wing=plumage(i===1,false);
   if(i)wing.scale.set(.95,1.07,1.);
   g.add(wing);forms.geometries.add(wing.geometry);forms.materials.add(wing.material);
   layers.push(wing.material.uniforms);
 }
 return dt=>{
   const b=forms.boss,active=b.art?.active;
   const projected=active?.kind==='wings'?active.wings:null;
   const serial=forms.unfold;
   layers.forEach((u,i)=>{
     u.wTime.value=forms.time;
     u.wStart.value=serial&&serial.previous<i+1?(forms.phaseFx?.age||0)*1.3:1.;
     u.wBeat.value=projected?.beat??12;
     u.wCharge.value=projected?.charge??0;
     const wind=b.art?.swinging?1:forms.burst*.63;
     u.wStrike.value+=(wind-u.wStrike.value)*(1-Math.exp(-dt*10));
     u.wFade.value=1.-.26*(projected?.strength||0);
   });
 };
}

export function projectedWings(scene){
 const root=new THREE.Group();root.name='astraya-spacetime-wings';scene.add(root);
 const wings=plumage(false,true);root.add(wings);
 const material=wings.material,u=material.uniforms;
 const item={kind:'wings',root,wings,material,age:0,beat:12,charge:0,strength:0};
 item.advance=(b,clock)=>{
   root.position.copy(b.pos);root.rotation.y=b.yaw;
   const a=b.art?.active;
   // The spreading bank always starts behind her, even as she tracks the player.
   wings.position.set(0,1.426,-.24);
   const beats=a?.beats||[];
   let charge=0,beat=12;
   for(const at of beats){
     const t=a.age-at;
     charge+=ease((t+.95)/.71)*(1-ease((t+.163)/.28));
     if(t>-.34)beat=t;
   }
   const open=ease(item.age/.91),fade=ease(((a?.end??10)-item.age)/.69);
   const flash=pulse(beat-.08,.24);
   item.beat=beat;item.charge=charge;item.strength=open*fade;
   const radius=1.05+open*fade*(2.16+.18*charge+.46*flash);
   wings.scale.set(radius,1+(radius-1)*.78,.83+open*1.31);
   u.wTime.value=clock;u.wBeat.value=beat;u.wStart.value=item.age*1.21;
   u.wCharge.value=charge;u.wFade.value=open*fade;
 };
 return item;
}
