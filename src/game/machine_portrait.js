// Smoked glass in front of the bay, behind the sitter. The image of Tokyo
// remains live through it. All distances are in title-stage metres.
const glass=`
varying vec3 q;
uniform float clock;
uniform vec3 lampTint;
void main(){
 float a=atan(q.x,q.z),h=q.y;
 float t=a*2.54647909;
 float seam=abs(fract(t)-.5);
 float strip=1.-smoothstep(.003,.005,seam);
 float rail=2.36+.024*cos(a*3.);
 float row=abs(h-rail);
 float cable=1.-smoothstep(.0022,.0042,abs(row-.066));
 float diff=sin(a*2.-1.27+clock*.135);
 float mist=pow(.5+.5*diff,3.)*.6+.17;
 float rim=exp(-abs(h-1.61)*.96);
 vec3 base=vec3(.006,.007,.015)+vec3(.076,.102,.15)*rim*mist;
 base+=lampTint*.041*pow(max(0.,-diff),4.)*rim;
 float steel=pow(abs(cos(a*5.)),44.);
 base+=vec3(.093,.124,.167)*steel*(.07+.24*rim);
 base*=1.-.46*strip-.36*cable;
 float gap=smoothstep(.009,.015,seam);
 float led=(1.-smoothstep(.008,.012,row))*gap;
 float intensity=.23+.76*step(.45,cos(4.*a));
 base+=vec3(.752,.86,1.07)*intensity*(led+.182*exp(-row*35.)+.062*exp(-row*5.));
 float marker=(1.-smoothstep(.002,.004,seam))*(1.-smoothstep(.037,.042,abs(h-1.42)));
 base+=lampTint*(marker+.102*exp(-38.*seam-7.*abs(h-1.42)));
 float alpha=(.846+.071*strip+.08*led)*smoothstep(.04,.88,h);
 gl_FragColor=vec4(base,alpha);
}`;
export function inspectionGlass(scene,type){
 const tint=type==='heavy'||type==='elite'||type==='shield'?[1.9,.53,.126]:[.148,.638,1.75];
 const uniforms={lampTint:{value:new THREE.Vector3(...tint)},clock:{value:0}};
 const m=new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthWrite:false,uniforms,
  vertexShader:'varying vec3 q;void main(){q=position+vec3(0.,2.,0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:glass});
 const geo=new THREE.CylinderGeometry(3.84,3.84,13,64,1,true);
 const pane=new THREE.Mesh(geo,m);pane.position.set(0,2,-2);pane.renderOrder=-1;scene.add(pane);
 return {update(t){uniforms.clock.value=t;},dispose(){scene.remove(pane);geo.dispose();m.dispose();}};
}
// A first glance, a fast acquisition, then a longer hold. Neck yaw catches
// up a fraction of a second after the scanner. Exported for turntable QA.
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
export function inspectMachine(actor,anim,t,reduced=false){
 const heavy=actor.type==='heavy'||actor.type==='shield';
 const d=anim.add, w=reduced?1.7:t%6.79, k=heavy?1.39:1;
 const gate=(x,s)=>smooth((w-x)/s);
 const lock=gate(.49,.225*k)-gate(4.76,.94),follow=gate(.58,.52*k)-gate(4.85,1.12);
 const tilt=gate(1.88,.49)-gate(3.02,.241),seek=gate(3.97,.19)-gate(4.61,.58);
 d.fill(0);
 d[6]=heavy?1.8:-.9;d[9]=heavy?-1.74:-2.52;
 d[10]=5-7*follow;
 d[12]=1.9-2.2*follow;d[13]=5.8-9.1*follow;
 d[15]=5.41-6.8*lock+2.9*tilt;
 d[16]=8.8-18.1*lock+10.4*follow+10.74*seek;
 d[17]=(heavy?-1.4:-2.62)+(heavy?-3.21:-6.32)*tilt;
 actor.setCharge(.027+.109*(gate(.47,.074)-gate(.62,.44)));
}
