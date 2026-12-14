// An orbital keep. The stepped silhouette is made from hipped roofs and
// projecting gables, not repeated temple stories. Local -Z faces the court.
// This is a single opaque batch, with metre-scale detail mapped in the
// keep's coordinates so the stone and tile grain move with it on approach.
import {districtGLSL} from './district_probe.js';
const T=THREE, {cos,sin,PI}=Math;
const steel=[.081,.112,.172], iron=[.034,.041,.083], tile=[.083,.144,.201],
 plaster=[.86,.84,.79], gilt=[.89,.549,.235],
 ice=[.133,.63,1.1], ember=[1.38,.67,.293], chalk=[.82,1.22,1.5], slate=[.216,.269,.34];
const vertexShader=/*glsl*/`
attribute vec4 aTint;
varying vec3 p,world,n;
varying vec4 kind;
varying vec2 st;
void main(){
  p=position;st=uv;n=mat3(modelMatrix)*normal;kind=aTint;
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const fragmentShader=/*glsl*/`
varying vec3 p,world,n;
varying vec4 kind;
varying vec2 st;
uniform vec3 halo,haze,lunar;
uniform float clock,totality;
uniform sampler2D masonry,panels,grainMap,tileMap;
${districtGLSL}
float hash(vec2 q){
  vec3 c=fract(q.xyx*vec3(.1031,.119,.0973));c+=dot(c,c.yzx+33.33);
  return fract((c.x+c.y)*c.z);
}
float mottled(vec2 uv){
  vec2 i=floor(uv),a=fract(uv);a=a*a*(3.-2.*a);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),a.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),a.x),a.y);
}
float line(float x,float halfWidth,float aa){
  return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(x));
}
void main(){
  vec3 V=normalize(cameraPosition-world);
  vec3 N=normalize(n);if(dot(N,V)<0.)N=-N;
  vec3 L=normalize(lunar-world);
  float m=kind.a;
  vec2 uv=vec2(dot(p.xz,vec2(N.z,-N.x)),p.y);
  vec2 ink=p.xy+p.z*vec2(.58,-.38);
  float relief=0.,rough=.31;
  float detail=1.-smoothstep(.08,.28,length(fwidth(ink)));
  float pores=(mottled(ink*11.)-.5)*detail;
  vec3 albedo=kind.rgb,lit=vec3(0.);
  float aperture=skyAccess(world);
  vec2 projected=abs(N.y)>.84?p.xz:uv;
  vec3 longAxis=abs(N.y)>.84?vec3(1.,0.,0.):normalize(vec3(N.z,0.,-N.x));
  vec3 across=cross(N,longAxis);
  float direct=.31+.47*max(0.,N.y)+.19*abs(N.x);
  float ambient=.135;
  if(m>4.5&&m<5.5){
    // A battered ishigaki. Courses vary in width, colour and setback.
    vec2 o=uv*vec2(.61,1.56);
    o.y+=.042*(mottled(uv*3.87)-.5);
    o.x+=.95*hash(vec2(floor(o.y),.34))+.072*(mottled(uv*1.85)-.5);
    vec2 id=floor(o);float seed=hash(id);
    vec2 q=fract(o)-.5;
    float split=.24*(hash(id+31.)-.5);
    q.x+=split*(.25-q.x*q.x)*2.;
    vec2 w=.5-abs(q);
    float sep=min(w.x*2.3,w.y)-.022;
    float joint=smoothstep(-.028,.026,sep);
    vec2 bevel=sign(q)*(1.-smoothstep(vec2(.0),vec2(.041,.083),w));
    N=normalize(N+.45*vec3(N.z*bevel.x,bevel.y,-N.x*bevel.x)+vec3(.105*pores));
    albedo*=(.72+.45*seed+.28*pores+.21*mottled(ink*2.1))*(.11+.89*joint);
    // Recessed warm-white uplights skim the blocks.
    float beam=abs(fract(uv.x/5.5+.5)-.5);
    float hot=exp(-beam*beam*71./(.3+.62*max(p.y,0.)));
    lit+=vec3(.68,.477,.292)*hot*exp(-.38*abs(p.y))*(.13+.87*joint)*(.81+.34*bevel.y);
    lit+=halo*.13*exp(-.95*abs(p.y-.11))*joint;
    rough=.84;
  }else if(m>2.5&&m<3.5){
    // Plaster, darkening naturally under the eaves and adjacent timber.
    rough=.92;
    float wash=.47+.53*pow(.5+.5*cos(uv.x*1.75),2.);
    float shade=(1.-.63*smoothstep(.47,1.,st.y))*(.61+.39*smoothstep(.0,.23,st.y));
    albedo*=shade*(1.+.065*pores);
    lit+=albedo*vec3(.48,.46,.53)*(.42+.57*wash);
  }else if(m>1.5&&m<2.5){
    // Curved ceramic pans alternate with a rolled, glossier cover tile.
    vec2 tc=st*vec2(3.62,2.68);
    vec2 aa=fwidth(tc);
    float pan=1.-smoothstep(.18,.83,aa.x);
    float roll=cos(6.283185*tc.x);
    vec3 t=vec3(n.z,0.,-n.x);
    float edge=sin(6.283185*tc.x);
    N=normalize(N+t*(.61*edge*pan));
    albedo*=1.+pan*(.32*roll+.18*fract(tc.y))+.09*pores;
    relief=pan*max(0.,roll);
    rough=.4-.21*relief;
  }else if(m>.5&&m<1.5){
    // Translucent screens sit behind deep reveals, crossed by dark muntins.
    vec2 q=st*vec2(7.,4.),aa=min(fwidth(q)*.57,vec2(.36));
    vec2 bar=1.-smoothstep(vec2(.051)-aa,vec2(.057)+aa,abs(fract(q+.5)-.5));
    float grille=max(bar.x,bar.y);
    grille=max(grille,line(st.x-.5,.018,.009));
    float side=1.-smoothstep(.347,.5,abs(st.x-.5));
    float interior=.44+.401*st.y+.22*mottled(st*vec2(9.,3.));
    float shade=mottled(vec2(uv.x*2.,uv.y*.61));
    interior*=.55+.52*smoothstep(.29,.68,shade);
    lit+=albedo*interior*(.28+.72*side)*(1.-.91*grille);
    albedo=vec3(.034,.041,.083);rough=.32;
  }else if(m>3.5&&m<4.5){
    lit=kind.rgb*(.89+.11*sin(clock*1.22+p.x*.17+p.z*.09));
    albedo*=.28;
  }else if(m>5.5&&m<6.5){
    // Lacquered doors with one brass eclipse inlay crossing the centre seam.
    vec2 q=st-.5;float radius=length(q);
    float aa=max(.002,fwidth(radius));
    float rim=line(radius-.396,.012,aa)+line(radius-.466,.0035,aa);
    float pupil=length(q-vec2(-.052,.043));
    float crescent=(1.-smoothstep(.307-aa,.307+aa,radius))*smoothstep(.281-aa,.281+aa,pupil);
    float crest=(rim+crescent)*(1.-line(q.x,.006,aa));
    lit+=vec3(1.31,.78,.28)*crest;
    albedo*=.35;
    rough=.21;
  }else if(m>6.5){
    float blade=abs(fract(uv.x*1.6)-.5);
    albedo*=.55+.4*smoothstep(.031,.062,blade);
    float sil=sin(4.*uv.x)+.5*cos(3.1*uv.x);
    float floorNo=floor(uv.y*1.61);
    float occupancy=hash(vec2(floor(uv.x*2.86),floorNo));
    float win=smoothstep(.67,.77,occupancy)*smoothstep(.08,.16,fract(uv.y*1.61))*(1.-smoothstep(.44,.55,fract(uv.y*1.61)));
    lit+=vec3(.34,.54,.79)*win*smoothstep(.06,.11,abs(fract(uv.x*2.86)-.5));
    lit+=vec3(.067,.156,.342)*(.67+.38*sil)*smoothstep(.12,.43,blade);
    rough=.094;
  }else{
    vec2 edge=min(st,1.-st)/max(fwidth(st),vec2(.001));
    float lip=1.-smoothstep(.02,1.21,min(edge.x,edge.y));
    relief=.43*lip;rough=.32-.21*lip;
    albedo*=1.+.084*pores;
  }
  // The fortress travels during the ascent. Keep the detail locked to
  // its local courses while the reflected skyline stays in world space.
  float isStone=step(2.5,m)*step(m,3.5)+step(4.5,m)*step(m,5.5);
  float isDoor=step(5.5,m)*step(m,6.5);
  float isTile=step(1.5,m)*step(m,2.5);
  vec4 scuff=texture2D(panels,projected*vec2(.42,.24));
  vec4 mark=texture2D(masonry,projected*vec2(.17,.094));
  vec4 finish=mix(scuff,texture2D(masonry,projected*.25),isStone);
  if(isDoor>.5)finish=texture2D(grainMap,projected*.367);
  if(isTile>.5)finish=texture2D(tileMap,st*vec2(.4525,.4467));
  float wet=smoothstep(.37,.645,.46*mark.b+.54*scuff.b);
  float edgeWet=(1.-smoothstep(.13,2.9,p.y))*.61;
  wet=max(edgeWet,wet*(.43+.4*max(N.y,.0))*aperture);
  float grain=(finish.b-.5)*(.74+isStone*.78+isDoor*.34+.71*isTile);
  vec2 tilt=(finish.rg*2.-1.)*(.086+.29*isStone+.29*isTile+.17*isDoor)*detail;
  N=normalize(N+longAxis*tilt.x+across*tilt.y);
  albedo*=(1.+grain+.36*(mark.b-.46))*(1.-wet*isStone*.37);
  rough=surfaceRoughness(N,max(.091,rough*(1.-.43*wet)+.25*(finish.a-.55)));
  vec3 R=reflect(-V,N);
  float fres=pow(1.-clamp(dot(N,V),0.,1.),4.);
  float glint=pow(max(dot(R,L),0.),mix(118.,9.,rough));
  float strip=exp(-17.*abs(R.y-.18-.033*sin(7.*R.x)-.012*cos(29.*R.z)));
  vec3 sky=mix(vec3(.2,.26,.57),halo,.42);
  vec3 ref=sky*(.1+.58*strip+.18*R.y)+vec3(.35,.22,.08)*strip;
  float metal=step(.1,albedo.r-albedo.b);
  vec3 spec=mix(vec3(1.),vec3(1.,.77,.42),metal);
  float open=.486+.536*aperture;
  vec3 c=albedo*(vec3(.67,.77,1.)*direct+ambient)*open+lit*(.79+.27*open);
  vec3 reflected=districtReflection(world,R,min(.94,rough+.28*isDoor+.17*isStone));
  float gloss=1.-rough;
  float sheen=gloss*(.14+.67*fres+relief);
  // Lamp streaks are stretched across the curved covers of pan tiles.
  float arc=exp2(-abs(R.y-.31+.117*R.x)*mix(32.,8.,rough));
  float toe=exp2(-abs(R.y+.051-.069*R.x)*mix(35.,12.,rough));
  vec3 coat=ref*sheen+gloss*glint*(.52+.68*relief);
  coat+=sky*gloss*(.173*arc+.11*toe)*(.44+isTile+relief);
  coat+=reflected*gloss*(.391+.32*metal+.53*fres+.20*wet)*(1.-.37*isDoor-.74*isStone);
  coat+=.047*vec3(.83,.91,1.)*wet*isStone*(.15+.85*mark.b);
  c+=spec*coat*(.23+.77*aperture);
  // When the moon goes into shadow, cool blue edges pick up its hot
  // corona first. Preserve the separate lamps in the inhabited rooms.
  float night=totality*totality;
  float grazing=exp2(-abs(R.y-.17+.26*R.x)*6.);
  float moonward=pow(max(0.,dot(L,R)),16.);
  float side=max(0.,dot(N,L));
  c*=mix(vec3(1.),vec3(.93,.717,.673),night*(.55+.45*float(m!=1.)));
  c+=vec3(1.46,.196,.036)*night*open*gloss*(.23*side+.33*grazing+.63*moonward+.38*relief);
  if(m>3.5&&m<4.5)c=mix(c,vec3(1.41,.337,.108)*max(.17,kind.b),night*.88);
  c+=halo*(.025+.016*sin(clock*.57+p.x*.25))*exp(-1.4*abs(p.y-.48));
  c*=.19+.81*smoothstep(-5.,.0,p.y);
  float fog=smoothstep(22.,115.,length(cameraPosition-world));
  gl_FragColor=vec4(mix(max(c,vec3(0.)),haze*.84,.75*fog),1.);
}`;

// Facades, roof slopes, raking bargeboards and dormers use one local frame.
function site(b,x,z,angle=0){
  const co=cos(angle),si=sin(angle);
  const P=(a,y,d=0)=>[x+co*a+si*d,y,z-si*a+co*d];
  const block=(a,y,d,w,h,l,c,m=0)=>b.block(...P(a,y,d),w,h,l,c,m,angle);
  const rod=(a,d,r,c,m=0,t=r)=>b.rod(P(...a),P(...d),r,c,m,5,t);
  const quad=(a,d,e,f,c,m=0,uv)=>b.face([a,d,e,f].map(p=>P(...p)),c,m,uv);
  const plane=(a,y,d,w,h,c,m)=>quad([a-w/2,y,d],[a+w/2,y,d],[a+w/2,y+h,d],[a-w/2,y+h,d],c,m);
  return {P,block,rod,quad,plane};
}

function roof(b,x,z,angle,y,w,d,rise,ridge,lite,main=false){
  const {P,rod,quad}=site(b,x,z,angle);
  const span=main?16:lite?6:10, rows=lite?3:5;
  const lift=Math.min(.86,d*.163), radius=.183;
  for(let side=0;side<4;side++){
    const along=!(side&1), sign=side<2?1:-1;
    const eave=along?w:d, top=along?ridge:0;
    const point=(t,f)=>{
      const a=t*(eave+(top-eave)*f);
      const h=y+rise*f**1.37+lift*(1-f)*t**4;
      const inset=along?-d*(1-f):w+(ridge-w)*f;
      return along?[a*sign,h,inset*sign]:[inset*sign,h,a*sign];
    };
    for(let i=0;i<span;i++){
      const u=2*i/span-1,v=u+2/span;
      for(let j=0;j<rows;j++){
        const a=j/rows,h=(j+1)/rows;
        const A=point(u,a),B=point(v,a),C=point(v,h),D=point(u,h);
        const U=(q,t)=>q*(eave+(top-eave)*t);
        // On a triangular hip, put the apex last to keep the face normal valid.
        quad(A,B,C,D,tile,2,[U(u,a),a*d,U(v,a),a*d,U(v,h),h*d,U(u,h),h*d]);
      }
      const A=point(u,0),B=point(v,0),down=(a,t)=>[a[0],a[1]-t,a[2]];
      quad(A,B,down(B,.27),down(A,.27),steel);
      quad(down(A,.23),down(B,.23),down(B,.295),down(A,.295),gilt);
      const soffit=p=>[p[0]*.76,p[1]-.4,p[2]*.76];
      quad(down(A,.295),down(B,.295),soffit(B),soffit(A),iron);
      if(!lite||main)rod(down(A,.305),down(B,.305),.027,main?ember:ice,4);
    }
    for(let j=0;j<rows;j++){
      const A=point(1,j/rows),B=point(1,(j+1)/rows);
      rod(A,B,radius*.67,steel);
      if(main||!lite)rod([A[0],A[1]+.102,A[2]],[B[0],B[1]+.102,B[2]],.041,gilt);
    }
    const tip=point(1,0);
    rod(tip,[tip[0]*1.021,tip[1]+.37,tip[2]*1.021],.172,gilt,0,.021);
  }
  rod([-ridge,y+rise],[ridge,y+rise],radius,steel);
  if(main){
    // Paired gilded, swept finials on the ridge.
    for(const s of [-1,1]){
      const at=(dx,dy,dz=0)=>[s*(ridge+dx),y+rise+dy,dz];
      rod(at(-.25,0),at(.085,.45),.31,gilt,0,.17);
      rod(at(.085,.45),at(-.10,.81),.18,gilt,0,.116);
      rod(at(-.10,.81),at(.09,1.24),.116,gilt,0,.015);
      b.face([P(...at(-.31,.38)),P(...at(.02,.51)),P(...at(-.05,1.03)),P(...at(-.59,1.22))],gilt);
    }
  }
}

function gable(b,x,y,z,w,h,angle=0){
  const {quad,rod,plane,P}=site(b,x,z,angle);
  const point=(side,u,d=0)=>[side*w*(1-u),y+h*(u**1.35+.127*(1-u)**6),d];
  for(let s of [-1,1]){
    for(let k=0;k<6;k++){
      const a=point(s,k/6),d=point(s,(k+1)/6);
      quad(a,d,[d[0],y,0],[a[0],y,0],plaster,3);
      quad(a,d,[d[0],d[1],2.2],[a[0],a[1],2.2],tile,2);
      rod(a,d,.13,iron);
      rod([a[0],a[1]+.055,-.089],[d[0],d[1]+.055,-.089],.058,gilt);
    }
  }
  plane(0,y,-.022,.32,.88*h,steel,0);
  plane(0,y-.115,-.026,2*w,.179,iron,0);
  plane(0,y-.151,-.029,2*w,.041,gilt,0);
  if(w<3.3){
    for(const s of [-1,1])for(let j=1;j<6;j++)plane(s*w*.102*j,y,-.033,.068,h*(.8-j*.13),iron,0);
  }else plane(0,y+.22*h,-.04,.51*h,.51*h,iron,6);
  b.rod(P(0,y+h,-.1),P(0,y+h,2.63),.165,steel,0,6);
}

function tower(b,x,z,angle,base,tiers,lite,main=false){
  const {P,block}=site(b,x,z,angle);
  const [W,D]=tiers[0];
  b.block(...P(0,(base-8)/2),2*W+5,base+8,2*D+4,slate,5,angle,.81);
  block(0,base-.18,0,2*W+1.16,.35,2*D+1.15,iron);
  block(0,base-.13,0,2*W+1.22,.052,2*D+1.21,ice,4);
  // Horizontal service seams sit proud of the stone, edged in dark brass.
  block(0,base-.29,0,2*W+1.44,.19,2*D+1.24,gilt);
  block(0,base-.365,0,2*W+1.51,.086,2*D+1.29,iron);
  let y=base;
  for(let i=0;i<tiers.length;i++){
    const [w,d,h]=tiers[i], last=i===tiers.length-1;
    const skirt=last?.84:.68;
    if(i>0){
      // A flared apron conceals the joints where each successive wall
      // cuts into its curved roof. The lower edge lives inside the tiles.
      b.block(...P(0,y-.62),2*w+1.66,1.27,2*d+1.49,steel,0,angle,.919);
      block(0,y-.07,0,2*w+.84,.143,2*d+.89,iron);
      block(0,y-.024,0,2*w+.86,.024,2*d+.91,gilt);
    }
    block(0,y+h*.5,0,w*2,h,2*d,main&&last?steel:plaster,main&&last?0:3);
    block(0,y+skirt*.5,0,2*w+.11,skirt,2*d+.11,steel);
    block(0,y+skirt,0,2*w+.125,.086,2*d+.125,main?gilt:iron);
    block(0,y+h-.24,0,2*w+.15,.48,2*d+.15,iron);
    for(let j=0;j<4;j++){
      const side=j%2, a=angle+j*PI/2;
      const span=side?d:w,dist=side?w:d;
      const windows=Math.max(3,2*Math.floor(span/2.37)+1),pitch=2*span/windows;
      const wall=site(b,x,z,a);
      const hh=(h-skirt-.71)*(last?.78:.67);
      for(let k=0;k<windows;k++){
        const pos=pitch*(k+.5)-span;
        const height=y+skirt+(h-skirt-.42-hh)*.45;
        const c=(k+j+2*i)%5===3?[.145,.251,.4]:(k+i)%4===2?[.72,.304,.142]:ember;
        if(j===0||!lite){
          wall.plane(pos+pitch*.493,y,-dist-.069,.071,h,iron,0);
          wall.plane(pos,y+h-.68,-dist-.058,pitch*.64,.18,steel,0);
          wall.plane(pos,y+h-.63,-dist-.065,pitch*.57,.086,gilt,0);
          for(const s of [-1,1])wall.plane(pos+pitch*.37*s,height-.163,-dist-.064,.078,hh+.31,steel,0);
        }
        wall.plane(pos,height-.106,-dist-.029,pitch*.74,hh+.23,iron,0);
        wall.plane(pos,height,-dist-.039,pitch*.64,hh,c,1);
        if(j===0||(!lite&&j!==2)){
          wall.block(pos,height-.078,-dist-.101,pitch*.77,.12,.22,steel);
          if(main)wall.block(pos,height+hh+.135,-dist-.131,pitch*.86,.085,.32,iron);
          if(main||!lite)wall.block(pos,y+h-.34,-dist-.205,.29,.26,.51,gilt);
        }
      }
      if(last&&main){
        wall.block(0,y+.24,-dist-.49,2*span+2.24,.29,1.14,steel);
        wall.block(0,y+.08,-dist-1.05,2*span+2.24,.071,.11,ice,4);
        for(let k=0;k<=12;k++)wall.block((span+1)*(k/6-1),y+.74,-dist-1,.088,.79,.088,gilt);
        for(let h of [.57,1.08])wall.block(0,y+h,-dist-1,2*span+2.14,.089,.089,gilt);
      }
    }
    const ey=y+h-.07, extra=main?1.72:1.04;
    const rise=last?(main?3.18:2.03):main?2.11:1.27;
    roof(b,x,z,angle,ey,w+extra,d+extra,rise,w*(last?.64:.59),lite,last&&main);
    if(main&&!last){
      const n=i%2===0?[-.48,.48]:[0];
      for(const frac of n)gable(b,x+frac*w,ey-.081,z-d-extra-.08,Math.min(3.58,w*.37),i===1?2.84:2.18);
    }
    y=ey+rise*.56;
  }
}

function rampart(b,x,z,a,w,lite){
  const {P,block,plane}=site(b,x,z,a);
  b.block(...P(0,-3.4),w*2,10.9,6.8,slate,5,a,.824);
  block(0,2.08,0,w*2,.26,5.22,iron);
  block(0,1.93,0,w*2,.051,5.24,gilt);
  block(0,2.21,0,w*2,.05,5.24,ice,4);
  block(0,3.1,0,w*2,1.74,4.77,plaster,3);
  const n=2*Math.floor(w*.54);
  for(let j=0;j<n;j++){
    const sx=2*w*((j+.5)/n-.5);
    plane(sx,2.53,-2.405,1.17,1.1,iron,0);
    plane(sx,2.6,-2.422,1.03,.96,j%4?ember:[.5,.28,.143],1);
    block(sx,3.87,-2.56,.25,.28,.43,steel);
    if(!lite)block(sx,2.044,-2.76,.38,.17,.28,steel);
  }
  roof(b,x,z,a,4,w+1,3.19,1.33,w-1.6,true);
}

function portico(b){
  const {block,plane}=site(b,0,27.76);
  block(0,-3.98,2.9,14,8.22,9.8,slate,5);
  block(0,2.22,1.12,10.8,4.66,4.42,steel);
  block(0,2.58,-1.18,9.68,4.47,.25,iron);
  for(let s of [-1,1]){
    block(3.41*s,2.05,-1.55,1.32,4.16,.69,slate,5);
    block(2.71*s,2.05,-1.91,.143,4.19,.15,gilt);
    block(4.53*s,2.08,-1.47,.75,4.2,.66,steel);
    block(4.51*s,2.22,-1.81,.103,3.78,.07,ice,4);
    plane(1.291*s,0,-1.327,2.53,4.12,steel,0);
    for(let i=0;i<6;i++){
      block((.13+i*.435)*s,2.05,-1.34,.043,4.1,.051,iron);
      block((2.72+i*.214)*s,3.93,-1.94,.138,.317,.1,gilt);
    }
    for(let k=0;k<8;k++)block(1.29*s,.24+k*.505,-1.366,2.49,.049,.038,iron);
    for(let k=0;k<4;k++){
      const dx=(6.03+k*2.3)*s;
      block(dx,1.27,1.45,.7,2.54,2.01,steel);
      block(dx,1.54,.42,.09,1.9,.103,ice,4);
    }
  }
  plane(0,.791,-1.398,2.64,2.64,steel,6);
  for(let side of [-1,1])for(let j=0;j<3;j++){
    block(3.47*side,.64+j*1.07,-1.907,.71,.961,.102,iron);
    plane(3.47*side,.248+j*1.07,-1.97,.59,.804,[.91,.443,.199],1);
  }
  for(let s of [-1,1]){
    for(let i=0;i<6;i++){
      block(s*2.23,.49+i*.58,-1.406,.56,.082,.091,gilt);
      block(s*2.91,.27+i*.601,-1.92,.193,.083,.07,ice,4);
    }
  }
  block(0,4.04,-1.55,8.52,.29,.55,iron);
  block(0,3.91,-1.89,8.83,.06,.07,ember,4);
  roof(b,0,28.62,0,4.33,6.21,3.48,1.25,4.21,false);
  gable(b,0,4.31,25.12,3.12,1.71);
  // Recessed landing, light strips beneath individual treads.
  for(let j=0;j<6;j++){
    block(0,.099-j*.147,-2.14-j*.48,10.3+j*.75,.22,.51,slate);
    block(0,.071-j*.147,-2.398-j*.48,9.58+j*.62,.032,.025,[.14,.36,.64],4);
  }
}

// Docking towers taper into the cloud well. Interrupted vertical lighting
// marks individual floors. A horizontal glass band ties each pair together.
function spire(b,x,z,a,h,s){
  const {P,block}=site(b,x,z,a);
  const r=2.2*s;
  b.block(...P(0,h*.39),r*1.78,h*1.22,2*r,steel,7,a,.74);
  for(let j=0;j<4;j++){
    const side=j%2?-1:1;
    const A=P(side*r*.75,-2,r*(j>1?-.91:.91)),B=P(side*r*.55,h+(j>1?-2:3),r*(j>1?-.6:.6));
    b.rod(A,B,.31*s,steel,0,7,.027*s);
    b.rod([A[0],A[1],A[2]-.19*s],[B[0],B[1]-1.3,B[2]-.05*s],.044*s,ice,4,5,.014*s);
  }
  for(let j=0;j<5;j++){
    const p=h*(.26+j*.163);
    block(0,p,0,r*1.94,.43,2.06*r,steel);
    block(0,p+.186,0,r*1.97,.075,2.09*r,j===4?chalk:ice,4);
  }
}

export function orbitalKeep(Batch,u,lite,openFlanks=false){
  const b=new Batch();
  tower(b,0,42.9,0,4.8,[[13,9,3.89],[10.23,7.47,3.16],[7.81,5.31,3.1],[5.23,3.53,3.34]],lite,true);
  for(const s of [-1,1]){
    rampart(b,9.4*s,31,.0,7.5,lite);
    tower(b,s*19.6,31,s*.31,3.0,[[5.48,4.18,3.36],[3.77,3.0,2.74]],lite);
    if(!openFlanks)tower(b,s*31.6,-14,s*1.96,2.61,[[5,3.3,2.91],[3.29,2.38,2.53]],lite);
    rampart(b,s*32,9,s*1.44,15,lite);
    rampart(b,s*23.32,-26,s*2.4,9.78,lite);
    spire(b,s*29.4,40,s*.68,21.5,1);
    if(!openFlanks)spire(b,s*26.5,42,s*.58,16.4,.63);
    spire(b,s*36.4,-4.7,s*1.8,20,1.23);
    spire(b,s*14.32,-37.2,s*2.51,17.8,.87);
  }
  portico(b);
  rampart(b,0,-31,PI,14,lite);
  tower(b,-4.54,-38,PI,4.18,[[8.65,5.1,3.7],[6.01,4.14,3.21],[3.74,2.79,2.79]],lite);
  // Use only the attributes this material consumes.
  const g=new T.BufferGeometry();
  for(const [key,a,count] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['aTint',b.c,4]])
    g.setAttribute(key,new T.Float32BufferAttribute(a,count));
  g.setIndex(b.idx);
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,
    extensions:{derivatives:true},vertexShader,fragmentShader}));
  m.name='Mikage · orbital keep';return m;
}
