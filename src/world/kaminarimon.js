import { gatePrint } from './senso_type.js';
import { festivalPrint } from './festival_lights.js';
// Turned rims, pleated paper, gilt thunderbolts and carved lotus underplate.
export function chochin(root,b,u,lite){
 const T=THREE, Z=28.85, TAU=2*Math.PI;
 const ink=gatePrint(lite);
 const pos=[],normal=[],uv=[],index=[],tint=[],steps=lite?40:72, ribs=42, rows=lite?ribs:ribs*4;
 const point=(r,y,a)=>[-r*Math.sin(a),y,Z-r*Math.cos(a)];
 const radius=t=>1.794-.242*(2*t-1)**2-.415*(2*t-1)**8;
 const bottom=2.49,H=4.23;
 const row=(r,y,s,c,nx,ny)=>{
   const m=pos.length/3;
   for(let i=0;i<=steps;i++){
     const a=(i/steps-.5)*TAU;
     pos.push(...point(r,y,a));normal.push(-nx*Math.sin(a),ny,-nx*Math.cos(a));
     uv.push(a,s);tint.push(...c);
   }
   return m;
 };
 const join=(a,d)=>{
   for(let i=0;i<steps;i++)index.push(a+i,a+i+1,d+i,a+i+1,d+i+1,d+i);
 };
 let prev;
 for(let i=0;i<=rows;i++){
   const t=i/rows,r=radius(t),slope=(radius(t+.001)-radius(t-.001))/(H*.002);
   const nx=1/Math.hypot(1,slope);
   const off=lite?0:-.0103*Math.cos(TAU*i/4);
   const q=row(r+off,bottom+H*t,t,[1,1,1,0],nx,-slope*nx);
   if(i)join(prev,q);prev=q;
 }
 // Mirrored brass collars with turned lips, a lacquered drum, and cap studs.
 const brass=[1.21,.663,.172,1],old=[.55,.236,.061,1],black=[.046,.022,.036,2];
 const profile=[[1.155,-.023],[1.212,.004,brass],[1.213,.051,brass],
  [1.163,.072,old],[1.163,.144,black],[1.186,.159,brass],[1.187,.207,brass],
  [1.124,.217,old],[1.125,.365,black],[1.151,.387,brass],[1.151,.422,brass],
  [1.076,.445,old],[.8,.445,black],[.79,.468,brass],[.724,.468,brass],
  [.693,.439,old],[.27,.439,[.49,.223,.056,3]],[.24,.475,brass],[.218,.492,black],[.09,.493,brass],[.001,.55,old]];
 for(const sign of [-1,1]){
   const at=d=>sign===1?bottom+H+d:bottom-d;
   for(let i=1;i<profile.length;i++){
     const [r,h]=profile[i-1],[R,K,c]=profile[i];
     const d=Math.hypot(R-r,K-h),x=(K-h)/d,y=sign*(r-R)/d;
     join(row(r,at(h),h,c,x,y),row(R,at(K),K,c,x,y));
   }
   for(let j=0;j<24;j++){
     const a=j*TAU/24;
     b.rod(point(1.117,at(.294),a),point(1.172,at(.294),a),.042,[1.42,.765,.218],1,6,.002);
   }
 }
 b.rod([0,7.16,Z],[0,7.45,Z],.271,[.26,.101,.062],0,16);
 // Relief petals sit on separate radial planes and catch the city light.
 for(let j=0;j<24;j++){
   const a=TAU*j/24;
   for(const side of [-1,1]){
     const outer=point(.676,bottom-.445,a), foot=point(.246,bottom-.453,a);
     const mid=point(.514,bottom-.536,a), rim=point(.483,bottom-.45,a+side*.125);
     for(const Q of [[outer,rim,mid],[rim,foot,mid]]){
       const k=pos.length/3;
       const n=new T.Triangle(...Q.map(p=>new T.Vector3(...p))).getNormal(new T.Vector3());
       if(n.y>0)n.negate();
       for(const v of Q){pos.push(...v);normal.push(...n.toArray());uv.push(a,0);tint.push(...brass);}
       index.push(k,k+1,k+2);
     }
   }
 }
 const geom=new T.BufferGeometry();
 for(const [k,val,n] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['aTint',tint,4]])
    geom.setAttribute(k,new T.Float32BufferAttribute(val,n));
 geom.setIndex(index);
 const mat=new T.ShaderMaterial({side:T.DoubleSide,extensions:{derivatives:true},
   uniforms:{paintMap:{value:ink},clock:u.clock,haze:u.haze},
   vertexShader:`
    attribute vec4 aTint;
    varying vec4 coat; varying vec3 P,N; varying vec2 st;
    void main(){coat=aTint;st=uv;P=position;N=normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec4 coat;varying vec3 P,N;varying vec2 st;
    uniform vec3 haze;uniform sampler2D paintMap;uniform float clock;
    ${festivalPrint}
    void main(){
      vec3 v=cameraPosition-P,d=normalize(v),n=normalize(N);
      float edge=1.-clamp(dot(n,d),0.,1.);
      vec3 c;
      if(coat.a<.5){
        float h=abs(2.*st.y-1.);
        float light=(1.005-.63*pow(h,3.))*(1.-.56*edge*edge);
        light*=.99+.024*sin(2.3*clock)+.013*cos(4.2*clock);
        vec2 p=vec2(.5+st.x*.604,(st.y-.49)*1.126+.5);
        vec2 mask=texture2D(paintMap,clamp(p,.006,.994)).rg;
        float ridge=pleat(st.y,42.);
        float fleck=grain(st*vec2(216.,462.));
        vec3 body=mix(vec3(.42,.013,.039),vec3(1.227,.13,.05),light);
        body+=vec3(.23,.118,.018)*exp(-13.*h*h);
        c=body*light;
        // A foil band repeats a staggered seigaiha pattern at the shoulders.
        float foil=waves(vec2(st.x*6.366,h*4.78));
        float shoulder=smoothstep(.68,.88,h);
        c+=vec3(.37,.188,.066)*(foil*shoulder+.63*bar(h-.866,.005));
        c+=vec3(.251,.036,.041)*pow(edge,4.);
        vec2 mon=vec2(abs(st.x)-1.42,2.3*(st.y-.5))/.359;
        vec3 gilt=vec3(1.4,.92,.43)*(.78+.22*cos(st.y*36.));
        c=mix(c,vec3(.102,.018,.043),disc(mon,1.));
        c=mix(c,gilt,crest(mon));
        vec3 soot=vec3(.023,.011,.031)+vec3(.066,.042,.049)*edge;
        c=mix(c,vec3(1.39,1.11,.812)*(.41+.59*light),mask.r);
        c=mix(c,soot,mask.g);
        c*=ridge*(.934+.115*fleck);
      }else{
        vec3 r=reflect(-d,n);
        float strip=pow(.5+.5*cos(8.*r.x+3.*r.z),12.);
        float cold=pow(.5+.5*cos(11.*r.x-6.*r.z),24.);
        float ao=.5+.5*cos(st.y*39.);
        c=coat.rgb*(.43+.46*max(0.,-n.y)+.69*strip+.37*ao);
        c+=vec3(.44,.249,.101)*strip+vec3(.24,.18,.31)*cold+.117*edge*edge;
        if(coat.a>1.5&&coat.a<2.5){
          float a=st.x*3.819718,t=st.y;
          float k=abs(fract(a+.5)-.5);
          float trace=bar(t-.29-.048*(.5-2.*k),.008);
          float z=bar(t-.29+.048*(.5-2.*k),.008);
          float circuit=bar(t-.116,.009)+bar(t-.273,.005)+bar(t-.331,.004);
          float led=pow(.5+.5*sin(st.x*5.-clock*1.6),5.);
          c+=vec3(1.13,.617,.191)*(trace+z)*.75;
          c+=mix(vec3(.49,.173,.052),vec3(.6,1.19,1.81),led)*circuit;
        }
      }
      float fog=1.-exp(-.004*max(0.,length(v)-14.));
      gl_FragColor=vec4(mix(c,haze*.59,fog),1.);
    }`});
 const lamp=new T.Mesh(geom,mat);lamp.name='Kaminarimon • 雷門';root.add(lamp);
}
