// The same paper, brass printing die and moon-flower mon are used at both scales.
export const festivalPrint=`
 float bar(float d,float w){
   float a=max(.00001,.6*fwidth(d));
   return (1.-smoothstep(w-a,w+a,abs(d)))*min(1.,1.65*w/a);
 }
 float disc(vec2 p,float r){
   float l=length(p),a=clamp(fwidth(l)*.56,.002,.29);
   return 1.-smoothstep(r-a,r+a,l);
 }
 float crest(vec2 p){
   float r=length(p),a=atan(p.y,p.x+.00001);
   float lobe=.54+.142*cos(a*5.);
   float petal=1.-smoothstep(.004,.036,r-lobe);
   float eclipse=disc(p,.34)-disc(p-vec2(.105,.088),.29);
   float ring=bar(r-.918,.049)+bar(r-.807,.016);
   return clamp(ring+petal*(1.-disc(p,.393)+eclipse),0.,1.);
 }
 float pleat(float s,float n){
   float a=s*n,k=cos(a*6.283185);
   float relief=.035*k+.196*smoothstep(.736,.996,k)+.029*sin(a*6.283185);
   return .957-(1.-smoothstep(.29,.72,fwidth(a)))*relief;
 }
 float grain(vec2 p){
   float f=fract(53.17*fract(dot(floor(p),vec2(.06711,.00584))));
   return mix(f,.5,smoothstep(.64,2.,fwidth(p.x)+fwidth(p.y)));
 }
 float waves(vec2 p){
   float layer=floor(p.y*2.);
   vec2 cell=vec2(fract(p.x+.5*layer)-.5,fract(p.y*2.)*.5);
   float l=length(cell);
   float h=length(vec2(.5-abs(cell.x),cell.y+.5));
   float wave=bar(l-.469,.020)+bar(l-.363,.020)+bar(l-.257,.020)+bar(l-.151,.020);
   wave+=bar(h-.57,.020)+bar(h-.673,.018);
   return min(1.,wave);
 }
`;

// The entire Nakamise light display uses one mesh. A lantern carries its
// position and scale to the shader for a small pendulum swing from the wire.
export function festivalLamps(root,u,lite){
  const T=THREE,TAU=2*Math.PI;
  const pos=[],nrm=[],uv=[],hang=[],kind=[],idx=[];
  let count=0;
  const lamp=([x,y,z],s,adrift=false)=>{
    const phase=count++,a0=Math.atan2(x,z);
    const steps=adrift?(lite?8:12):lite?12:18;
    const hero=s>1.34;
    const paper=adrift?.45:hero?1:(phase%2===0?.04:1.);
    const l=hero?.921:1.;
    function row(h,r,part,slope=0){
      const k=pos.length/3,nn=1/Math.sqrt(1+slope*slope);
      for(let j=0;j<=steps;j++){
        const a=(j/steps-.5)*TAU,X=-Math.sin(a+a0),Z=-Math.cos(a+a0);
        pos.push(x+X*r*s*l,y+h*s,z+Z*r*s*l);
        nrm.push(X*nn,slope*nn,Z*nn);
        uv.push(a,h);
        hang.push(x,y+.557*s,z,adrift?1:0);
        kind.push(part,paper,phase*.7797);
      }
      return k;
    }
    function join(i,j){
      for(let n=0;n<steps;n++)idx.push(i+n,i+n+1,j+n,i+n+1,j+n+1,j+n);
    }
    const levels=adrift?5:lite?6:10;
    const radius=t=>.333-.069*t*t-.077*t**6;
    let prev;
    for(let k=0;k<=levels;k++){
      const t=2*k/levels-1;
      const current=row(.435*t,radius(t),0,(.138*t+.462*t**5)/.435);
      if(k)join(prev,current);prev=current;
    }
    for(const sign of [-1,1]){
      const at=(h,r,ny=0)=>row(sign*h,r,1,sign*ny);
      let lip=at(.423,.201,-.45);
      for(const [h,r,ny] of (adrift||lite?
         [[.465,.21,0],[.545,.183,.23],[.545,.0001,22]]:
         [[.449,.212,-.14],[.469,.206,.24],[.487,.19,0],[.522,.19,0],[.537,.199,.13],[.544,.199,3],[.544,.0001,22]])){
        const ring=at(h,r,ny);join(lip,ring);lip=ring;
      }
    }
    if(!adrift){
      // A cord bridges the clearance to the wire, with a round clasp at
      // the base and short braided red silk tails instead of a tapered rod.
      const cord=(ax,ay,az,bx,by,bz,r,part,end)=>{
        const k=pos.length/3;
        for(const [dx,dy,dz,w] of [[ax,ay,az,r],[bx,by,bz,end]]){
          for(let j=0;j<=6;j++){
            const a=j*TAU/6,X=Math.sin(a),Z=Math.cos(a);
            pos.push(x+s*(dx+X*w),y+dy*s,z+s*(dz+Z*w));
            uv.push(a,dy);nrm.push(X,0,Z);hang.push(x,y+.557*s,z,0);
            kind.push(part,paper,phase*.7797);
          }
        }
        for(let j=0;j<6;j++)idx.push(k+j,k+j+1,k+j+7,k+j+1,k+j+8,k+j+7);
      };
      cord(0,.525,0,0,.575,0,.034,2,.019);
      cord(0,-.534,0,0,-.604,0,.048,2,.023);
      for(const i of [-1,1])cord(i*.012,-.598,0,i*.034,-.804-.018*i,0,.012,3,.021);
    }
  };
  return {
    lamp,
    finish(){
      if(!count)return;
      const geometry=new T.BufferGeometry();
      for(const [name,arr,n] of [['position',pos,3],['normal',nrm,3],['uv',uv,2],['suspension',hang,4],['detail',kind,3]])
        geometry.setAttribute(name,new T.Float32BufferAttribute(arr,n));
      geometry.setIndex(idx);
      const material=new T.ShaderMaterial({uniforms:{clock:u.clock,haze:u.haze},side:T.DoubleSide,extensions:{derivatives:true},
       vertexShader:`
        attribute vec4 suspension;
        attribute vec3 detail;
        uniform float clock;
        varying vec2 st;
        varying vec3 P,N,coat;
        void main(){
          st=uv;P=position;N=normal;coat=detail;
          float t=clock*1.24+suspension.x*.165+suspension.z*.23;
          float a=.039*sin(t)+.014*sin(clock*2.381+detail.z);
          vec2 b=vec2(cos(a),sin(a));mat2 swing=mat2(b.x,b.y,-b.y,b.x);
          P.xy=swing*(position.xy-suspension.xy)+suspension.xy;
          N.xy=swing*normal.xy;
          if(detail.x>2.5)P.z+=sin(t-.67)*(.6+uv.y)*.159;
          if(suspension.w>.5){
            float a=clock*.014;
            mat2 drift=mat2(cos(a),-sin(a),sin(a),cos(a));
            P.xz=drift*P.xz;N.xz=drift*N.xz;
            P.y+=.14*sin(t*.63+detail.z);
          }
          gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
        }`,
       fragmentShader:`
        varying vec2 st;
        varying vec3 P,N,coat;
        uniform vec3 haze;
        uniform float clock;
        ${festivalPrint}
        void main(){
          vec3 v=cameraPosition-P,d=normalize(v),n=normalize(N);
          float rim=1.-clamp(dot(n,d),0.,1.),h=abs(st.y);
          float phase=coat.z;
          vec3 c;
          if(coat.x<.5){
            float ruby=coat.y;
            float light=(.99-.38*pow(h*2.3,3.))*(1.-rim*rim*.49);
            light+=.047*sin(clock*2.23+phase);
            vec3 amber=mix(vec3(1.16,.473,.228),vec3(1.54,1.08,.716),light);
            vec3 red=mix(vec3(.52,.014,.059),vec3(1.4,.286,.093),light);
            c=mix(amber,red,ruby)*light;
            float band=bar(h-.322,.013)+.76*bar(h-.362,.004);
            vec2 stamp=vec2(st.x,st.y*3.)*1.797;
            vec3 cinnabar=mix(vec3(.623,.023,.042),vec3(.126,.017,.048),ruby);
            c=mix(c,cinnabar,band*.84);
            c=mix(c,cinnabar,disc(stamp,.989));
            c=mix(c,vec3(1.48,1.005,.427),crest(stamp));
            c+=vec3(.61,.34,.104)*bar(h-.349,.004);
            c*=pleat(st.y+.435,26.)*(.96+.09*grain(st*vec2(76.,179.)));
          }else if(coat.x<1.5){
            vec3 r=reflect(-d,n);
            float arc=pow(.5+.5*cos(9.*r.x+4.*r.z),14.);
            float cyan=pow(.5+.5*cos(st.x*2.-clock*1.44+phase),9.);
            float trim=bar(h-.457,.010)+bar(h-.532,.006);
            c=vec3(.051,.027,.049)+vec3(.179,.114,.13)*arc;
            c+=vec3(1.64,.917,.225)*trim*(.71+.32*arc);
            c+=mix(vec3(.49,.203,.064),vec3(.66,1.37,1.63),cyan)*bar(h-.495,.004);
          }else if(coat.x<2.5)c=vec3(1.26,.647,.159)*(1.-.49*rim);
          else c=mix(vec3(1.12,.087,.104),vec3(.37,.022,.068),rim);
          float fog=1.-exp(-.012*max(0.,length(v)-13.));
          gl_FragColor=vec4(mix(c,haze*.61,fog),1.);
        }`});
      const mesh=new T.Mesh(geometry,material);
      mesh.name='仲見世 • 連提灯';
      root.add(mesh);
    }
  };
}
