// Twisted silk filaments. A single depth-tested strip batch winds below
// the hands and peels out of the plane of the final swing. All positions
// are in the avatar's metre space, around the live head joint.
export function filaments(time,motion){
  const T=THREE,verts=[],index=[];
  const div=86;
  for(let k=0;k<9;k++)for(let j=0;j<=div;j++){
    const n=verts.length/3;
    verts.push(j/div,0,k,j/div,1,k);
    if(j<div)index.push(n,n+3,n+1,n,n+2,n+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setIndex(index);
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{time,motion},
    vertexShader:`
    varying vec4 strip;
    varying float strength;
    uniform float time,motion;
    void main(){
      float group=floor(position.z/3.);
      float strand=mod(position.z,3.)-1.;
      float u=position.x,h=position.y-.5;
      float t=time,unwind=smoothstep(.658,.948,t);
      float mainLine=1.-abs(strand);
      float taper=sin(3.14159*u);
      float drift=.4+t*1.01+motion*(1.066*smoothstep(.015,.328,t)+unwind*2.19);
      float a=4.9*u+2.0944*group+drift;
      float r=.404+group*.068+.031*strand+.078*sin(2.*u+group*2.14)+.42*unwind*unwind;
      vec3 p=vec3(cos(a)*r,-.335+.039*group,sin(a)*r);
      p.y+=(.215+.088*group)*sin(a+.748+group*.41)-.039*strand*sin(6.*u+group);
      p.y+=.727*max(0.,-p.z)+unwind*(.344-.27*group);
      float twist=a*1.7-.4*drift;
      float spread=.015+mainLine*(.033+.039*unwind);
      p+=vec3(cos(a)*cos(twist),sin(twist),sin(a)*cos(twist))*taper*h*spread;
      vec4 v=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v;
      float gleam=abs(sin(2.91*a-2.4*drift));
      strip=vec4(u,h,group,gleam);
      float protect=1.-smoothstep(-.17,-.056,p.y)*smoothstep(.02,.27,p.z);
      strength=protect*(.29+mainLine*.71)*smoothstep(.007,.195,u)
        *(1.-smoothstep(.67,1.,u))*(.63+unwind*.92);
    }`,
    fragmentShader:`
    varying vec4 strip;
    varying float strength;
    void main(){
      float u=strip.x,h=strip.y,g=strip.z;
      float shine=pow(strip.w,15.);
      float border=smoothstep(.35,.492,abs(h))*1.27;
      float satin=exp(-abs(h-.18)*10.)*.47+.127;
      vec3 silk=mix(vec3(.127,.204,.928),vec3(.912,.182,.435),.5+.5*sin(g*3.3+u*2.7));
      if(g>1.5)silk=vec3(1.,.522,.173);
      vec3 col=mix(silk,vec3(1.1,1.57,1.72),shine*.75);
      gl_FragColor=vec4(col,(satin+border)*strength*(.46+shine*.76));
    }`
  });
  const mesh=new T.Mesh(g,m);
  mesh.renderOrder=83;
  return mesh;
}
