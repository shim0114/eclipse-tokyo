// A single indexed flower. Eleven slender petals close on the captive and open on the last note.
// Each petal is concave, with a raised spine, turned-over lips and a split tip.
// Both shots use the same surface, seen from above and then from the side.
const T = THREE, TAU = Math.PI * 2;
let surface;
function petals() {
  const points=[], id=[], uv=[], tris=[];
  function ribbon(n, m, put) {
    for(let i=0; i<=n; i++) for(let j=0; j<=m; j++) {
      const a=points.length/3,b=a+m+1;
      const s=i/n,t=j/m;
      put(s,t*2-1); uv.push(s,t);
      if(i<n && j<m) tris.push(a,b,b+1,a,b+1,a+1);
    }
  }
  for(let k=0;k<11;k++) {
    const angle=k*TAU/11;
    ribbon(26,8,(s,t)=>{
      const edge=Math.abs(t);
      const axial=s*(1-.14*edge**3*s**4-.043*(1-edge)**3*s**7);
      const spread=Math.pow(Math.max(0,Math.sin(s*3.02)),.61)*(.28+.72*s);
      const side=t*spread;
      points.push(axial,.218*side,.07*Math.sin(s*Math.PI)+.064*side*side+.033*side*s);
      id.push(angle,k,0);
    });
    // Each small floating satellite carries the hue of its parent petal.
    for(let j=0;j<4;j++)ribbon(2,1,(s,t)=>{
      const r=1.04+.22*j+.12*Math.sin(k*33+j*52);
      points.push(r+.054*s,.011*t*Math.sin(s*Math.PI),.078*j);
      id.push(angle+j*.16,k,2);
    });
  }
  // Fine lines orbit in pairs, slightly offset in depth.
  for(let k=0;k<6;k++) ribbon(164,1,(s,t)=>{
    const angle=s*TAU, radius=.92+.14*Math.floor(k/2)+.029*(k%2);
    points.push(radius+t*(k%2?.0018:.004),0,.042*Math.sin(angle*3+k*1.2));
    id.push(angle,k,1);
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('aSig',new T.Float32BufferAttribute(id,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(tris);
  return g;
}
export function moonFlower(portrait=false){
  const time={value:0}, release={value:-1};
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{uTime:time,uBurst:release,uPortrait:{value:portrait?1:0}},
    vertexShader:`
      attribute vec3 aSig;
      varying vec2 vUv;
      varying vec3 vInfo;
      uniform float uTime,uBurst,uPortrait;
      void main(){
        vUv=uv;
        float k=aSig.y, kind=aSig.z;
        float t=uTime;
        float burst=max(0.,uBurst);
        float blow=1.-exp(-6.1*burst);
        float wind=smoothstep(.58,1.70,t);
        float lift=smoothstep(.015,.52,t);
        float flare=smoothstep(.0,.27,t)*(1.-smoothstep(.72,.94,t));
        float portrait=uPortrait;
        vec3 v=position;
        float seed=sin(k*41.72+2.73);
        float a=aSig.x;
        float height=0.;
        float radius=0.;
        float shine=1.;
        if(kind<.5) {
          float strike=smoothstep(.08,.63,t-.037*k);
          float open=mix(strike,flare,portrait);
          float bend=mix(.31+.47*wind+.154*seed-.79*blow,.32*seed+.38*(1.-flare),portrait);
          float fold=mix(.18+.76*wind+.19*seed-.74*blow,.10+.22*seed,portrait);
          float fan=(1.-portrait)*smoothstep(.95,1.44,t);
          // Let the outer tier fall away from the central bud on the
          // first pluck, rather than adding all eleven highlights together.
          float polar=fold + bend*v.x - fan*(.146+.33*mod(k,2.))*v.x;
          polar+=fan*blow*.28;
          float longSide=v.x*(.95+.08*seed);
          float r=cos(polar)*longSide-sin(polar)*v.z;
          height=sin(polar)*longSide+cos(polar)*v.z;
          radius=.25+r;
          a+=.19*v.x+.33*wind+.72*blow;
          v.y*=open+.19*blow;
          // Petals fold gracefully, then break apart on the final note.
          radius+=.12*burst+blow*(.54+.12*seed);
          height+=blow*(.5-.39*seed)-.55*burst*burst;
          shine=open*(1.-.31*fan);
        } else if(kind<1.5){
          float rot=mod(k,2.)<.5?1.:-1.;
          a+=rot*(.33*t+1.2*blow);
          height=v.z*(.26+.74*portrait)+.02+.024*k+blow*.03*k;
          radius=v.x*(.66+.34*lift)+blow*(.51+.13*k);
          shine=mix(lift,flare,portrait);
        } else {
          a+=t*(.37+.21*seed)+blow;
          radius=v.x+blow*(.64+.41*seed);
          height=v.z*sin(t*2.+k)+.27+seed*.13+blow*(.66+.39*seed);
          shine=mix(lift,flare,portrait);
        }
        a+=mix(t*.44,-t*.59,portrait);
        height=mix(max(.0,height),height,portrait);
        vec3 p=vec3(radius*cos(a)-v.y*sin(a),height,radius*sin(a)+v.y*cos(a));
        float visibility=uBurst<0.?1.-smoothstep(1.93,2.38,t):1.-smoothstep(.13,.75,burst);
        vInfo=vec3(kind,seed,shine*visibility);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying vec3 vInfo;
      uniform float uTime,uBurst,uPortrait;
      void main(){
        float t=uTime;
        float kind=vInfo.x, seed=vInfo.y;
        float s=vUv.x, side=2.*vUv.y-1., edge=abs(side);
        float flash=uBurst<0.?0.:exp(-7.6*uBurst);
        vec3 gold=vec3(1.85,1.04,.39), pale=vec3(.54,1.35,2.15);
        vec3 tone=mix(vec3(.48,.19,1.43),vec3(.21,.82,1.68),.5+.5*seed);
        vec3 color=tone;
        float power;
        if(kind<.5){
          float lip=1./(1.+1400.*(1.-edge)*(1.-edge));
          float spine=1./(1.+1300.*side*side);
          float fleck=.5+.5*sin(20.*side+5.*s+seed*4.);
          float face=.38+.3*side+.22*fleck;
          float cut=1./(1.+2900.*(s-.97)*(s-.97));
          float charge=.5+.5*sin(14.*s-8.*t+seed*3.);
          float hot=pow(charge,9.);
          color=tone*(.32*face+.25*hot+edge*.15)+pale*(.66*lip+.38*spine+.36*cut);
          color+=gold*lip*(.37+.61*hot);
          float film=1.-uPortrait;
          float hotRim=pow(max(0.,1.-abs(side*.813-s+.014)*1.13),7.);
          color=mix(color,color*vec3(1.08,.816,.878),film);
          color+=film*(vec3(.517,.128,.253)+.35*gold*lip)*hotRim;
          color+=flash*vec3(.139,.225,.65)*(.36+.64*edge);
          power=smoothstep(.0,.34,s)*(.38+.62*s);
        } else if(kind<1.5) {
          color=mix(gold,pale,step(.0,seed));
          float dash=.5+.5*sin(69.115*s+seed*10.);
          power=(.28+.65*pow(dash,4.))*(1.-.46*edge);
        } else {
          color=mix(gold,pale,.5+.5*seed);
          power=.83*(1.-edge*.51);
        }
        float level=mix(.56,.54,uPortrait)+flash*.274;
        gl_FragColor=vec4(color,power*vInfo.z*level);
      }`,
  });
  const mesh=new T.Mesh(surface || (surface=petals()),mat);
  mesh.renderOrder=portrait?-100:14;
  mesh.frustumCulled=false;
  if(portrait)mesh.userData.astraCutin=true;
  else {mesh.layers.set(1); mesh.userData.astraImpact=true; mesh.visible=false;}
  function begin(center,floor,yaw) {
    time.value=0;release.value=-1;
    mesh.position.set(center.x,floor+.042,center.z);
    mesh.rotation.set(0,yaw,0);mesh.scale.setScalar(2.96);
    mesh.visible=true;
  }
  function burst(center,floor,yaw){
    if(!mesh.visible) {begin(center,floor,yaw);time.value=1.78;}
    release.value=0;
  }
  function step(dt) {
    if(!mesh.visible)return;
    time.value+=dt;
    if(release.value>=0)release.value+=dt;
    if(release.value>.76||(release.value<0&&time.value>2.38))mesh.visible=false;
  }
  return {mesh,time,begin,burst,step};
}
