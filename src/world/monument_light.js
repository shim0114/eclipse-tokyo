// A sparse irradiance field in batch-local space. Lanterns, signage, strips and
// bridge lights seed only the cells they touch. Evaluate it once at load time
// so moving assemblies carry their lighting with no new passes or light loops.
const bin=(x,y,z)=>x*1048576+y*1024+z;
const cell=x=>Math.floor(x*.25);
export function spill(batch,[x,y,z],c,r,gain=.37){
 const cells=batch.cells;
 const light={x,y,z,r:1/(r*r),r0:c[0]*gain,g0:c[1]*gain,b0:c[2]*gain};
 for(let i=cell(x-r);i<=cell(x+r);i++)
 for(let j=cell(y-r);j<=cell(y+r);j++)
 for(let k=cell(z-r);k<=cell(z+r);k++){
  const key=bin(i,j,k),v=cells.get(key);
  if(v)v.push(light);else cells.set(key,[light]);
 }
}
export function bakeSpill(batch){
 const {cells,p,n}=batch;
 const out=new Uint8Array(p.length);
 if(cells.size)for(let i=0;i<p.length;i+=3){
   const x=p[i],y=p[i+1],z=p[i+2];
   const lights=cells.get(bin(cell(x),cell(y),cell(z)));
   if(!lights)continue;
   let r=0,g=0,b=0;
   for(let j=0;j<lights.length;j++){
     const l=lights[j],u=l.x-x,v=l.y-y,w=l.z-z;
     const d=u*u+v*v+w*w,k=d*l.r;
     if(k>=1)continue;
     const ndl=(u*n[i]+v*n[i+1]+w*n[i+2])/Math.sqrt(d+.015);
     const lambert=(.231+.769*Math.max(0,ndl))*(1-k)*(1-k)/(1+3*k);
     r+=lambert*l.r0;g+=lambert*l.g0;b+=lambert*l.b0;
   }
   out[i]=255*r/(r+.67);out[i+1]=255*g/(g+.67);out[i+2]=255*b/(b+.67);
 }
 return new THREE.BufferAttribute(out,3,true);
}
const ridge=/* glsl */`
float strataNoise(vec2 p){
 vec2 cell=floor(p),r=fract(p);
 r=r*r*(3.-2.*r);
 return mix(mix(random1(cell),random1(cell+vec2(1.,0.)),r.x),
   mix(random1(cell+vec2(0.,1.)),random1(cell+1.),r.x),r.y);
}
`;
const light=/* glsl */`
 // Bevel the light response over a fraction of a pixel. Work in face space so
 // this follows even swept beams, and attenuate it over subpixel latticework.
 if(m< -7.5 && m> -8.5){
   // Slope stretches the erosion across three separate mountain horizons.
   // The same ridges delimit moonlit ledges and the haze gathering below.
   float loc=length(vP.xz);
   vec2 rock=vec2(atan(vP.z,vP.x)*51.5662,vP.y*.137-loc*.103);
   float base=strataNoise(rock*.81);
   rock+=vec2(-.83*base+.28*rock.y,base*1.35);
   float crag=abs(.5-strataNoise(rock*vec2(2.87,.86)));
   float fold=abs(.5-strataNoise(rock*vec2(8.27,3.17)+crag*3.1));
   float grain=strataNoise(rock*vec2(18.7,9.3));
   float h=.56*base+.49*crag+.36*fold+.13*grain;
   float gully=smoothstep(.47,.74,h);
   vec3 upland=vec3(.53,.61,1.0);
   vec3 mtn=vec3(.097,.083,.248)*(.25+.53*base+.53*crag+.18*grain)+tint.rgb*.244;
   float dust=smoothstep(.025,.216,vP.y/max(20.,loc))*smoothstep(.33,.76,h);
   mtn+=upland*(.325*dust+.046*fold+.054*gully);
   mtn*=.82+.18*dot(normalize(lunar),normalize(n));
   float veil=exp(-abs(vP.y-4.-3.*base)*.095);
   c=mtn+.294*haze*veil*(.64+.34*fold);
 }else if(m< -1.5&&m> -2.5){
   // Luminous clusters at the outer rim, with small negative spaces
   // between blossoms, keep the tree canopy from reading as flat facets.
   vec2 k=vec2(vP.x-.519*vP.z,vP.y+.69*vP.z)*10.14;
   float petal=strataNoise(k+2.85);
   float shade=strataNoise(.325*k);
   float leak=.38*shade+.62*petal;
   #ifdef PETAL_RIM
    if(leak<.329-.74*pane.y)discard;
   #endif
   vec3 red=vec3(.78,.172,.33);
   vec3 pale=mix(vec3(1.02,.968,.998),tint.rgb,.33);
   float moonlit=dot(normalize(lunar-vP),normalize(vP+vec3(-1.,.84,0.)));
   float glint=.6+.56*smoothstep(.15,.97,moonlit);
   c=mix(c*vec3(.654,.468,.587),c,smoothstep(.17,.78,leak));
   c+=.104*red*pane.y+pale*glint*smoothstep(.631,.844,petal);
 }else if(abs(m)<.49){
   vec2 dx=dFdx(pane),dy=dFdy(pane);
   vec2 foot=max(abs(dx)+abs(dy),vec2(.0001));
   vec2 edge=min(pane,1.-pane)/foot;
   vec2 lip=(1.-smoothstep(vec2(.07),vec2(1.29),edge))
             *(1.-smoothstep(vec2(.09),vec2(.49),foot));
   if(m>.29)lip=vec2(0.);
   float bevel=max(lip.x,lip.y);
   vec3 N=dot(n,d)<0.?-n:n;
   vec3 q=dFdx(vP),w=dFdy(vP);
   vec3 tangent=q*dy.y-w*dx.y,bitangent=w*dx.x-q*dy.x;
   vec2 dir=sign(pane-.5)*lip*sign(dx.x*dy.y-dx.y*dy.x);
   N=normalize(N+.418*(dir.x*tangent/max(length(tangent),.000001)
                     +dir.y*bitangent/max(length(bitangent),.000001)));
   // Recover true face dimensions from the unwrapped UVs. A long
   // slender rail receives a continuous coat, a large core gets stone
   // relief and form ties. Lacquer follows the long direction of a beam.
   float det=max(abs(dx.x*dy.y-dx.y*dy.x),.0000001);
   vec2 extent=vec2(length(tangent),length(bitangent))/det;
   float width=abs(n.y)>.77?extent.x:max(extent.x,extent.y);
   float narrow=min(extent.x,extent.y);
   float redPaint=smoothstep(.073,.24,tint.r-tint.g)*(1.-smoothstep(.63,.81,tint.r));
   float stone=(1.-redPaint)*smoothstep(.87,2.51,narrow);
   vec2 xy=vBuilding.xy;
   vec2 woodUV=width>narrow*1.3&&extent.x>extent.y?xy.yx:xy;
   vec4 brushed=texture2D(panels,xy*.333);
   vec4 timbre=texture2D(grainMap,woodUV*.625);
   vec4 detail=mix(mix(brushed,timbre,redPaint),texture2D(masonry,xy*.25),stone);
   vec3 T=abs(n.y)>.77?vec3(1.,0.,0.):normalize(vec3(n.z,0.,-n.x));
   vec3 B=cross(N,T);
   float access=skyAccess(vP);
   float wear=1.-smoothstep(42.,92.,s);
   vec2 nxy=(detail.rg*2.-1.)*wear*(.62-.24*redPaint+.51*stone);
   N=normalize(N+T*nxy.x+B*nxy.y);
   vec3 L=normalize(lunar-vP),R=reflect(-d,N);
   float nv=clamp(dot(N,d),0.,1.);
   float fres=pow(1.-nv,4.);
   float sun=max(0.,dot(N,L)),chase=max(0.,dot(R,L));
   vec3 sky=vec3(.397,.615,1.)*.5+haze*.26;
   float steel=(1.-redPaint)*(1.-stone);
   float ao=smoothstep(-.09,1.6,vP.y);
   float occl=(.52+.48*ao)*(.61+.39*smoothstep(-1.,.61,N.y));
   // Temper the lower edge of each facade where water runs off the sills.
   float footDamp=1.-smoothstep(.02,2.,vP.y+1.78*(detail.b-.5));
   vec4 patina=texture2D(masonry,xy*vec2(.179,.112)+vec2(.38,.59));
   // Aggregate takes up water; brushed aluminium only carries a film.
   float pores=stone*smoothstep(.42,.83,detail.a);
   float runoff=smoothstep(.397,.643,patina.b+.46*(brushed.b-.5));
   float damp=max(footDamp,runoff*(.58+.41*max(N.y,0.))*access);
   float dryRough=detail.a-.28*redPaint-.061*steel;
   float rough=surfaceRoughness(N,clamp(dryRough*(1.-.45*damp),.11,.94));
   float gloss=1.-rough;
   float lobe=exp2((chase-1.)*mix(253.,12.,rough*rough));
   vec3 key=mix(vec3(.895,.815,.971),sky*1.7,sun);
   vec3 base=tint.rgb*(.168+key*(.117+.678*sun+.226*max(0.,N.y)));
   base+=tint.rgb*vec3(1.06,.846,.691)*.392*max(0.,dot(N,vec3(.41,.47,-.78)));
   base*=mix(1.,.25+1.5*detail.b,wear)*(1.-.264*damp);
   // Unpainted cores have recessed joints with a lighter lip. The width
   // is in metres; suppress it once the camera can no longer resolve it.
   vec2 field=xy/vec2(1.83,.927);
   vec2 aa=max(fwidth(field),vec2(.0002));
   vec2 gap=abs(fract(field+.5)-.5);
   vec2 seam=1.-smoothstep(vec2(.003),vec2(.008)+.85*aa,gap);
   float seamLOD=1.-smoothstep(.023,.139,max(aa.x,aa.y));
   base*=1.-.63*stone*seamLOD*max(seam.x,seam.y);
   float horizon=exp2(-abs(R.y-.07)*(18.-10.*rough));
   float graze=.087+.86*fres+.29*bevel;
   vec3 capture=streetImage(R,gloss);
   vec3 picture=districtReflection(vP,R,rough);
   float keyhole=clamp(access*(1.+.19*fres),.0,1.);
   float reflOccl=mix(keyhole,access*access,rough);
   float film=clamp(.037+.4*steel+.169*redPaint+.17*damp,.04,.71);
   float spec=film+(1.-film)*fres;
   // The milling direction follows the long axis of a beam. The stretch
   // of the reflected lamp depends on that axis in world space.
   vec3 grain=extent.x>extent.y?T:B;
   vec3 delta=R-L;
   float streak=dot(delta,grain);
   float elongated=exp2(-max(0.,dot(delta,delta)-.91*streak*streak)*mix(97.,7.,rough));
   base*=.89+.29*patina.b;
   base*=1.-pores*damp*.33;
   base*=.51+.49*access;
   base+=picture*spec*reflOccl*(.47+.77*gloss);
   base+=spec*steel*gloss*sky*(1.15*elongated+.21*horizon)*reflOccl;
   vec3 ref=mix(halo*.357,sky,smoothstep(-.19,.63,R.y));
   float broad=pow(chase,12.);
   float mirror=.485*gloss*gloss+graze*(.83+.53*steel);
   base+=mirror*(ref*(.216+.36*horizon)+capture*(.31+.91*gloss))*(.47+.53*reflOccl);
   // Long highlights on polished structural steel. Receive the reflected
   // illuminated skyline at a grazing angle and leave the web in shadow.
   base+=sky*gloss*steel*(.09+.41*bevel)*smoothstep(-.34,.52,N.y);
   base*=.77+.23*smoothstep(.04,.47,1.-abs(N.y));
   base+=vec3(.65,.818,1.)*(.19*broad+1.37*lobe*gloss)*(.55+.51*steel);
   base+=mix(sky,capture,.36)*(.065+.187*gloss)*bevel;
   vec3 local=vSpill*(.212+.76*tint.rgb+graze*.46)*(.72+.28*access);
   c=occl*base+local+.009*halo;
   if(m>.29&&m<.35){
     vec2 fib=vec2(vP.x*.841+vP.z*.494,vP.y*.135)*35.;
     float vein=strataNoise(fib+.61*strataNoise(fib*.311));
     c=mix(c,tint.rgb*.47+local,.47);
     c*=.679+.521*vein+.281*graze;
     c+=vec3(.141,.069,.055)*smoothstep(.8,.96,vein);
   }
 }else if(m>.5&&m<1.5){
   float v=.5+.5*dot(n,normalize(lunar-vP));
   float shape=.59+.19*v+.32*f;
   float shimmer=pow(.5+.5*sin(.73*vP.x+.4*vP.z+.75*vP.y-.86*clock),6.);
   float warmth=smoothstep(.19,.83,tint.r-tint.b);
   float hot=smoothstep(.79,1.39,tint.r);
   float tube=abs(pane.x-.5)*2.;
   float strip=exp(-.23*abs(vP.y-6.9))+.81*exp(-.209*abs(vP.y-22.7));
   float stripe=.47+.51*exp(-3.33*tube*tube);
   c*=shape*(.949+.136*shimmer)*mix(.81+.374*stripe,.737+.551*strip,warmth);
   c+=vec3(1.,.593,.295)*warmth*hot*(.13*shimmer+.118*strip);
   c+=vec3(.215,.43,.74)*stripe*(1.-warmth)*(.17+.53*shimmer);
   c+=vSpill*.17;
   c+=mix(vec3(.758,.85,1.),tint.rgb,.21)*.133*v*v;
 }else if(m<-4.5&&m>-7.5){
   if(m> -5.5){
      vec2 edge=min(pane,1.-pane);
      float opening=smoothstep(.009,.074,min(edge.x,edge.y));
      float screen=strataNoise(vBuilding.xy*vec2(1.7,3.4));
      c*=mix(.42,1.,opening)*(.76+.32*screen);
      vec3 ray=reflect(-d,n);
      c*=.63+.37*skyAccess(vP);
      c+=streetImage(ray,.64)*.096;
      c+=districtReflection(vP,ray,.349)*(.124+.27*(1.-f))*opening;
   }
   c+=vSpill*(.25+.33*tint.rgb);
   if(m< -5.5 && m> -6.5){
      float core=exp(-6.2*(pane.y-.5)*(pane.y-.5));
      c+=vec3(1.,.675,.27)*.24*core;
   }
   if(m<-6.5){
    // Half a repeat per face keeps the interlocking tile courses aligned
    // across a sweep. Mipmapped relief replaces high-frequency line glints.
    vec4 kawara=texture2D(tileMap,pane*.5);
    vec3 flatN=dot(n,d)<0.?-n:n;
    vec3 along=normalize(vec3(flatN.z+.00001,0.,-flatN.x));
    vec2 slope=(kawara.rg*2.-1.)*.82;
    vec3 ceramic=normalize(flatN+along*slope.x+cross(flatN,along)*slope.y);
    vec3 R=reflect(-d,ceramic);
    float rim=pow(clamp(1.-dot(d,ceramic),0.,1.),3.);
    float align=clamp(dot(R,normalize(lunar-vP)),0.,1.);
    float shine=exp2((align-1.)*mix(142.,28.,kawara.a));
    vec3 clay=tint.rgb*(.86+.52*ceramic.y)*(.32+1.31*kawara.b);
    float fluting=pow(.5+.5*cos(25.13274*pane.x),4.);
    float ceramicGlaze=.79+.21*sin(4.57*R.x-2.82*R.y);
    float grooves=fluting*(1.-smoothstep(.036,.19,fwidth(pane.x)));
    c=mix(c,clay,.63)+vec3(.329,.485,.83)*(.267*rim+shine+.36*grooves*ceramicGlaze);
    float view=skyAccess(vP);
    float rough=surfaceRoughness(ceramic,kawara.a*.67);
    vec3 broadSky=mix(halo,vec3(.31,.419,.87),smoothstep(-.28,.73,R.y));
    float broad=exp2(-abs(R.y-.23+.18*R.x)*7.);
    float roll=exp2(-abs(R.y-.41+.11*R.z)*37.);
    vec3 reflected=districtReflection(vP,R,rough)+broadSky*(broad*.36+roll*.59);
    c*=.58+.39*view;
    c+=reflected*(.18+.35*rim+.16*grooves)*view;
    c+=streetImage(R,.73)*(.107+.33*rim)+vSpill*.13;
   }
 }
`;
export const monumentShader=(source,petals)=>(petals?'#define PETAL_RIM 1\n':'')+'#define SPILL_LIGHT 1\nvarying vec3 vSpill;\n'+source.replace('void main(){',ridge+'\nvoid main(){').replace('/*LIT_PROP*/',light);
