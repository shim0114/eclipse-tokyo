// The second pluck answers the eclipse. A broken ribbon and folded petals
// share one draw, in the plane behind the shoulders, never over the eyes.
export function lunarCrown(){
  const T=THREE,pos=[],key=[],idx=[];
  function strip(n,f){
    for(let i=0;i<=n;i++){
      const at=pos.length/3;
      for(const s of [-1,1]) f(i/n,s);
      if(i)idx.push(at-2,at-1,at,at,at-1,at+1);
    }
  }
  for(let k=0;k<3;k++){
    strip(92,(u,s)=>{
      const a=-2.34+u*4.1+k*.34;
      const r=.68+k*.054+Math.sin(Math.PI*u)*s*[.049,.007,.019][k];
      pos.push(r*Math.cos(a),r*Math.sin(a),-.04*k);
      key.push(u,s,k,0);
    });
  }
  for(let i=0;i<38;i++){
    const a=i*2.39996,r=.52+(i*13%23)*.022;
    strip(6,(u,s)=>{
      const l=(u-.5)*(.045+(i*7%11)*.009);
      const w=.019*Math.sin(u*Math.PI)*(s-.26)*(1+.41*Math.sin(17*i));
      pos.push((r+w)*Math.cos(a)-l*Math.sin(a),(r+w)*Math.sin(a)+l*Math.cos(a),
        .16*Math.cos(i*14)+w*s+.023*Math.sin(u*Math.PI));
      key.push(u,s,3,i);
    });
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('key',new T.Float32BufferAttribute(key,4));
  geo.setIndex(idx);
  const age={value:0},strength={value:1};
  const material=new T.ShaderMaterial({
    uniforms:{age,strength},side:T.DoubleSide,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 key;
      uniform float age,strength;
      varying vec4 vKey;
      void main(){
        vKey=key;
        float late=smoothstep(.172,.77,age);
        float petal=step(2.5,key.z);
        float lift=age*(.45+.39*sin(key.w*95.));
        float a=-.26+age*(.33+key.z*.2)+petal*lift*strength;
        vec3 p=position;
        p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
        p.xy*=.87+.13*smoothstep(0.,.13,age)+strength*late*(.3+petal*(.6+lift));
        p.y-=.35*petal*late*late;
        p.z+=petal*strength*sin(key.w*36.7)*age*.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float age,strength;
      varying vec4 vKey;
      void main(){
        float t=vKey.x,s=abs(vKey.y);
        float onset=smoothstep(0.,.077,age);
        vec3 col;
        if(vKey.z<2.5){
          float stroke=1.-smoothstep(.03,.14+fwidth(s),s);
          float edge=pow(1.-min(s,1.),2.);
          float tip=.07+smoothstep(.016,.069,t)*(1.-smoothstep(.79,1.,t));
          float draw=smoothstep(t-.18,t+.08,age*10.);
          float fade=1.-smoothstep(.18,.46,age+.086*t);
          vec3 metal=mix(vec3(.86,.24,.097),vec3(1.36,.94,.56),t);
          col=metal*(stroke*1.6+edge*.62)*tip*fade*draw;
          if(vKey.z>1.5)col*=vec3(.34,.48,1.21)*(.38+.62*stroke);
        }else{
          float fold=.56+.44*sin(vKey.w+age*16.);
          float fade=1.-smoothstep(.26,.735,age+.093*sin(vKey.w));
          col=mix(vec3(1.,.27,.54),vec3(1.47,1.11,.65),t)*fade*fold*(1.32-s*.77);
        }
        gl_FragColor=vec4(col,onset*strength);
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.frustumCulled=false;mesh.visible=false;mesh.layers.set(1);mesh.renderOrder=14;
  return {mesh,begin(p,yaw,quiet){
    mesh.position.copy(p.pos);mesh.rotation.y=yaw;
    mesh.translateZ(-.63);mesh.translateY(1.31);mesh.translateX(.035);
    strength.value=quiet?.47:1;age.value=0;mesh.visible=true;
  },step(dt){
    if(mesh.visible&&(age.value+=dt)>.835)mesh.visible=false;
  }};
}
