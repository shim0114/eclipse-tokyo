// Kanda River, looking along the water towards Manseibashi. The deck and
// red-brick viaduct are fitted into the angle between two shopping streets.
import {spill} from './monument_light.js';
const {sin,cos,PI}=Math, bearing=3.48;
const stone=[.626,.562,.492], cap=[.84,.76,.64], pier=[.409,.377,.385],
      iron=[.061,.091,.14], bronze=[.198,.132,.102], dark=[.038,.047,.087],
      brass=[.825,.466,.173], lamp=[3.21,1.81,.757];
const tint=(v,k)=>v.map(c=>k*c);

function site(b,cx,cz,yaw){
  const T=bearing+yaw;
  const X=cx*cos(bearing)+cz*sin(bearing),Z=cz*cos(bearing)-cx*sin(bearing);
  const pt=(x,y,z=0)=>[X+x*cos(T)+z*sin(T),y,Z-x*sin(T)+z*cos(T)];
  const box=(x,y,z,w,h,d,c,k=0,t=1)=>b.block(...pt(x,y,z),w,h,d,c,k,T,t);
  const rod=(p,q,r,c=iron,k=0,n=5,end=r)=>b.rod(pt(...p),pt(...q),r,c,k,n,end);
  const panel=(p,c,m=0)=>b.face(p.map(v=>pt(...v)),c,m);
  return {pt,box,rod,panel};
}

// A pair of illuminated Art Deco posts on the up-river balustrade.
// Stepped shoulders, square lantern, bronze fillets and pyramidal cap.
function lantern(q,x,z,b,lite){
  const {box,pt}=q;
  box(x,1.83,z,1.073,3.72,1.04,pier);
  box(x,3.51,z,1.245,.32,1.245,cap);
  box(x,3.963,z,.967,.701,.955,stone);
  box(x,4.34,z,1.062,.193,1.035,cap);
  box(x,5.23,z,.786,1.647,.787,stone,0,.811);
  for(const side of [-1,1]){
    box(x+.379*side,4.87,z,.197,1.25,.761,pier,0,.76);
    box(x+.379*side,5.544,z,.192,.116,.786,cap);
    if(!lite)box(x+.227*side,5.21,z-.375,.051,1.493,.077,brass);
  }
  box(x,5.72,z-.36,.235,.45,.061,bronze);
  box(x,6.056,z,.738,.18,.757,cap);
  box(x,6.179,z,.857,.137,.866,bronze);
  box(x,6.724,z,.673,.991,.66,lamp,1,.741);
  for(let side of [-1,1])for(let s of [-1,1]){
    q.rod([x+.338*side,6.182,z+.335*s],[x+.248*side,7.23,z+.248*s],.042,bronze,0,4);
  }
  box(x,7.253,z,.637,.103,.637,bronze);
  box(x,7.439,z,.642,.303,.642,stone,0,.157);
  box(x,7.62,z,.141,.118,.141,brass);
  spill(b,pt(x,6.39,z-.51),lamp,3,.8);
  spill(b,pt(x,3.35,z-.69),lamp,2.66,.24);
}
function bridge(b,lite){
  const q=site(b,-3.15,37.7,-.143),{pt,box,rod,panel}=q;
  const w=8.84,depth=12.3, top=3.36;
  // Shallow segmental arch, with a full stone reveal and two rings
  // of individually bevelled wedge blocks above the pink soffit lights.
  const curve=(t,r,z=0)=>[w*t*(1+.04*r),.14+2.34*(1-t*t)+r,z];
  const n=lite?22:46;
  for(let j=0;j<n;j++){
    const a=2*j/n-1,d=2*(j+1)/n-1;
    const A=curve(a,.475),D=curve(d,.475);
    panel([A,D,[D[0],top],[A[0],top]],stone);
    const cold=Math.pow(1-a*a,3);
    const tintArch=[1.792-1.73*cold,.118+.372*cold,.277+1.97*cold];
    panel([curve(a,0),curve(d,0),curve(d,0,depth),curve(a,0,depth)],tint(tintArch,.464+.025*cos(j*9)));
    panel([curve(a,.02,0),curve(d,.02,0),curve(d,.066,0),curve(a,.066,0)],tint(tintArch,.76),1);
    for(const [y0,y1,z] of [[0,.295,-.135],[.295,.485,-.071]]){
      const p=(t,y)=>curve(t,y,z);
      panel([p(a,y0),p(a,y1),p(d,y1),p(d,y0)],tint(cap,.797+sin(j*6.9)*.118));
      panel([curve(d,y0,.015),p(d,y0),p(a,y0),curve(a,y0,.015)],pier);
    }
    panel([curve(a,-.016,.07),curve(d,-.016,.07),curve(d,-.016,.216),curve(a,-.016,.216)],tint(tintArch,1.53),1);
    if(j%2===0){
      spill(b,pt(...curve(a,.062,-.59)),tintArch,2.729,lite?1.96:1.27);
      spill(b,pt(...curve(a,-.22,1.07)),tintArch,2.1,lite?2.15:1.33);
    }
    if(j%2===0||!lite)rod(curve(a,.291,-.14),curve(d,.291,-.14),.031,bronze,0,4);
  }
  for(const z of [0,depth]){
    box(0,top-.168,z,w*2+.31,.29,.49,stone);
    box(0,top-.025,z,w*2+.51,.255,.91,pier);
    box(0,top+.103,z,w*2+.61,.137,.961,cap);
    box(0,top+.204,z,w*2+.65,.079,.859,stone);
    // These repeated open medallions keep narrow bands of sky between
    // the ironwork. The visible highlight belongs to the real top rail.
    box(0,4.51,z,w*2+.2,.094,.226,bronze);
    box(0,4.567,z,w*2+.2,.026,.184,brass);
    box(0,3.787,z,w*2,.089,.17,iron);
    for(let k=-8;k<=8;k++){
      const x=k*w/8;
      if(k%4===0){
        box(x,3.97,z,.413,.93,.542,stone);
        box(x,4.476,z,.5,.153,.635,cap);
        box(x,4.589,z,.457,.073,.542,pier,0,.77);
      }else box(x,4.04,z,.097,.947,.135,iron);
      if(k===8)continue;
      if(z===0){
        const C=x+w/16;
        for(let m of [-1,1])rod([C+.506*m,3.819,z],[C-.506*m,4.472,z],.034,bronze,0,3);
        if(!lite){
          b.hoop(pt(C,4.141,z-.071),.282,.033,brass,bearing-.143,0,0,2*PI,10);
          rod([C,4.125,z-.105],[C,4.125,z-.174],.086,brass,0,6);
        }else{
          // Keep the rosette silhouette even on the low-detail rail.
          const hoop=(i,r)=>[C+r*cos(i*PI/4),4.141+r*sin(i*PI/4),z-.071];
          for(let j=0;j<8;j++)panel([hoop(j,.247),hoop(j,.318),hoop(j+1,.318),hoop(j+1,.247)],brass,1);
        }
      }
    }
    for(const s of [-1,1])lantern(q,s*(w+.16),z,b,lite);
  }
  box(0,3.239,depth*.5,w*2+.251,.478,depth-.024,iron);
  box(0,3.504,depth*.5,w*2+.251,.12,depth,pier);
  for(const s of [-1,1]){
    box(s*(w+2.9),1.76,depth*.5,5.68,3.51,depth+1,pier);
    box(s*(w+1.47),3.51,0,3.17,.32,1.25,cap);
    box(s*(w+1.41),3.83,0,2.31,.66,.558,stone);
    box(s*(w+1.41),4.24,0,2.34,.17,.674,cap);
    // Stepped pedestrian landing and cutwater.
    for(let i=0;i<4;i++){
      box(s*(w+.238),.241+i*.416,-.436,1.65-.152*i,.392,1.418-.16*i,pier);
    }
  }
  // Keystone, apron and the two swan-neck street lights on the roadway.
  box(0,2.962,-.172,.568,.774,.39,cap,0,1.48);
  box(0,3.129,-.411,.319,.37,.122,bronze);
  for(let s of [-1,1]){
    const x=s*5.61,z=2.75;
    rod([x,3.57,z],[x,7.762,z],.064,iron,0,6,.041);
    rod([x,7.75,z],[x+.35,8.018,z+.458],.043);
    rod([x+.35,8.018,z+.458],[x+.91,8.083,z+1.174],.04);
    box(x+.9,8.056,z+1.159,.53,.106,.451,iron);
    box(x+.9,7.983,z+1.159,.386,.072,.316,[2.06,.961,.532],1);
  }
}
// Repurposed railway vaults of the former Manseibashi station, running
// parallel to the left quay. A warm shop occupies each recessed arch.
function arcade(b,lite){
  const q=site(b,7.27,37.91,1.169),{pt,box,panel,rod}=q;
  const brick=[.596,.146,.098], clay=[.41,.099,.071], lime=[.754,.528,.41];
  const pitch=3.83,N=4,L=N*pitch,H=4.88;
  box(L/2,.746,1.366,L+.93,1.502,5.04,pier);
  box(L/2,1.55,-.287,L+.91,.135,1.85,stone);
  box(L/2,1.508,-1.203,L+.86,.061,.062,[1.935,.944,.324],1);
  box(L/2,.385,-1.168,L+.926,.149,.06,iron);
  for(let i=0;i<N*2;i++){
    const s=(i+.5)*pitch*.5;
    box(s,.869,-1.176,pitch*.5-.033,.744,.08,dark);
    box(s,1.294,-1.18,pitch*.5-.026,.121,.072,iron);
    spill(b,pt(s,1.376,-1.31),[1.36,.747,.456],1.75,1.04);
  }
  box(L/2,3.269,2.019,L+.742,3.262,2.931,clay);
  const glow=[1.75,.779,.344];
  for(let i=0;i<=N;i++){
    const x=i*pitch;
    box(x,3.273,.29,.962,3.264,.786,clay);
    box(x,1.801,.11,1.058,.347,.684,pier);
    box(x,3.182,.24,.971,.134,.883,lime);
    box(x,3.245,-.247,.252,.147,.24,iron);
    box(x,3.155,-.247,.22,.063,.224,lamp,1);
    spill(b,pt(x,2.95,-.477),glow,1.59,1.76);
    if(!lite)for(let k=0;k<9;k++){
      const y=2.028+k*.123,w=.323;
      for(let j=0;j<3;j++){
        const o=(k%2)*w*.5+j*w-w;
        panel([[x+o-.147,y,-.112],[x+o-.147,y+.11,-.112],[x+o+.147,y+.11,-.112],[x+o+.147,y,-.112]],tint(brick,.873+.246*cos(23*j+k+i*9)));
      }
    }
    if(i===N)break;
    const mid=x+pitch*.5, window=i===2?[.22,.567,.833]:glow;
    box(x,2.483,-1.106,.044,1.895,.064,iron);
    // Carved intrados plus two running courses of arch voussoirs.
    const arc=(t,r,z)=>[mid+cos(t)*r,3.19+sin(t)*r*.85,z];
    const n=lite?10:20;
    for(let j=0;j<n;j++){
      const a=j*PI/n, d=(j+1)*PI/n;
      const l=arc(a,1.9,0),r=arc(d,1.9,0);
      panel([l,r,[r[0],H],[l[0],H]],tint(brick,.85+.052*cos(17*j)));
      panel([arc(a,1.42,-.078),arc(d,1.42,-.078),arc(d,1.42,.585),arc(a,1.42,.585)],brick);
      for(const [r1,r2,z] of [[1.42,1.716,-.144],[1.716,1.901,-.09]]){
        panel([arc(a,r1,z),arc(d,r1,z),arc(d,r2,z),arc(a,r2,z)],
          tint(brick,1.03+.232*sin(j*2.35+i)));
      }
      panel([arc(a,1.379,-.163),arc(d,1.379,-.163),arc(d,1.437,-.163),arc(a,1.437,-.163)],glow,1);
      if(j%3===1)spill(b,pt(...arc(a,1.472,-.365)),glow,.963,.793);
      panel([arc(a,1.386,.353),arc(d,1.386,.353),[mid,3.18,.353]],tint(window,.159),1);
      if(j%4===0)rod([mid,3.178,.266],arc(a,1.374,.266),.036,iron,0,4);
    }
    box(mid,4.583,-.125,.218,.509,.17,lime,0,1.4);
    box(mid,3.168,.23,2.86,.101,.18,iron);
    for(let j=-2;j<=2;j++){
      const cx=mid+j*.552;
      const c=tint(window,.218+.143*sin(j*3.32+i*.872));
      panel([[cx-.275,1.62,.376],[cx+.275,1.62,.376],[cx+.275,3.15,.376],[cx-.275,3.15,.376]],c,1);
      box(cx+.27,2.376,.299,.063,1.551,.11,iron);
      if(!lite){
        box(cx,2.745,.31,.55,.041,.057,iron);
        box(cx,2.029,.31,.55,.041,.057,iron);
        if(j%2)box(cx,1.826,.294,.524,.423,.14,bronze);
      }
      if((i+j)%2){
        box(cx,2.925,.176,.022,.471,.024,iron);
        box(cx,2.651,.178,.217,.135,.214,lamp,1,.31);
        box(cx,2.16,.267,.549,.084,.168,bronze);
      }
    }
    spill(b,pt(mid,3.52,-.524),glow,3.36,1.6);
    // Promenade with tiny white canopy lights on alternating uprights.
    for(let j=0;j<5;j++){
      const k=x+j*pitch/5;
      box(k,1.971,-1.123,.042,.748,.061,iron);
      if(j===0||j===2)box(k,2.388,-1.12,.081,.095,.082,[2.815,2.529,1.763],1);
      if(!lite){
        const y=t=>3.393-.407*sin(t*PI/5);
        rod([k,y(j),-1.116],[k+pitch/5,y(j+1),-1.116],.014,iron,0,3);
        box(k,y(j)-.055,-1.116,.069,.096,.067,[4.04,3.74,2.81],1);
      }
    }
  }
  box(L,2.483,-1.106,.044,1.895,.064,iron);
  for(const y of [1.844,2.073,2.329])box(L/2,y,-1.131,L+.62,.043,.056,iron);
  for(const [y,h,d,c] of [[4.872,.097,.34,lime],[5.084,.364,.29,clay],[5.32,.168,.526,stone],[5.531,.275,.443,dark]]){
    box(L*.5,y,.05,L+.982,h,d,c);
  }
  box(L*.5,5.336,1.844,L+.961,.273,3.342,pier);
  box(L*.5,5.766,.097,L+.991,.142,.226,iron);
  box(L*.5,6.245,.097,L+.991,.078,.084,iron);
  for(let i=0;i<17;i++)box(i*L/16,5.886,.098,.064,.806,.082,iron);
  // Glass viewing platform, set back behind the rail line.
  box(4.55,6.258,1.537,9.575,1.411,1.741,[.114,.223,.264],-1);
  box(4.55,7.023,1.476,9.97,.114,1.997,iron);
  box(4.55,6.91,.524,9.874,.063,.045,[1.183,.634,.383],1);
  for(let i=0;i<=8;i++)box(i*1.195-.23,6.236,.578,.058,1.469,.107,iron);
}

// Only the far river is animated. Reuse the existing planar capture so
// the crossing, shop windows and train above all reflect as the view turns.
function kanda(root,b,u){
  const geo=new THREE.BufferGeometry(),{pt}=site(b,0,0,0);
  const xy=[[-11,25],[12.27,25],[7.27,39],[7.01,60],[-13.5,60],[-12.76,36]];
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xy.flatMap(([x,z])=>pt(x,.047,z)),3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(xy.flat(),2));
  geo.setIndex([0,1,2,0,2,5,5,2,3,5,3,4]);
  const mat=new THREE.ShaderMaterial({
    uniforms:u,side:THREE.DoubleSide,
    vertexShader:`uniform mat4 proj;varying vec4 hp;varying vec2 bank;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      hp=proj*p; bank=uv;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
    fragmentShader:`uniform sampler2D tMirror;uniform float mirror,clock;
    varying vec4 hp;varying vec2 bank;
    void main(){
      vec2 p=bank;
      float t=clock*.86;
      float curl=sin(.83*p.x-1.714*p.y+.64*t);
      float swell=sin(1.273*p.x+2.031*p.y+.82*curl-t);
      float wind=sin(-2.632*p.x+5.3*p.y+1.64*t+swell);
      float ripple=sin(3.127*p.x+11.68*p.y-2.98*t+.65*wind);
      float v=.52*swell+.35*wind+.13*ripple;
      vec2 xy=hp.xy/max(.001,hp.w)+vec2(.005*(curl+wind),.034*v);
      float edge=min(min(xy.x,xy.y),min(1.-xy.x,1.-xy.y));
      vec3 sky=vec3(.064,.094,.19);
      vec3 base=mix(sky,vec3(.295,.068,.148),.71*exp(-.095*abs(p.x+3.+1.8*v)));
      float gate=smoothstep(.001,.2,hp.w)*smoothstep(0.,.038,edge);
      if(mirror>.5)base=mix(base,texture2D(tMirror,xy).rgb,gate);
      else {
        // Reflect the eye ray in the water and intersect a cheap light
        // profile at the plane of the bridge. No second view on mobile.
        vec2 axes=vec2(${cos(bearing).toFixed(7)},${sin(bearing).toFixed(7)});
        vec2 eye=vec2(dot(cameraPosition.xz,axes*vec2(1.,-1.)),
                      dot(cameraPosition.xz,axes.yx));
        vec2 ray=p-eye;
        float s=(38.154+.144*p.x-p.y)/max(.3,ray.y-.144*ray.x);
        float dx=(p.x+ray.x*s+3.15)+.526*wind+.31*curl;
        float h=max(cameraPosition.y,1.)*s+1.478*v+.155*ripple;
        float arch=max(0.,2.64-.0301*dx*dx);
        float inside=step(0.,s)*(1.-smoothstep(8.86,10.,abs(dx)));
        float f=abs(h-arch);
        vec3 lamp=mix(vec3(1.29,.138,.235),vec3(.192,.394,1.416),
                      exp(-.072*dx*dx));
        float scatter=.45+.55*smoothstep(-.58,.93,ripple);
        base=mix(sky*.552,base,.6);
        base+=inside*lamp*scatter*(.184+.723*exp(-f*1.523));
        base+=vec3(1.49,.728,.295)*exp(-abs(abs(dx)-8.761)*1.473)*scatter;
        base+=vec3(.389,.162,.066)*smoothstep(1.44,9.43,p.x+.943*wind)*scatter;
      }
      vec3 col=base*vec3(.54,.63,.69)+sky*.121;
      col+=vec3(.12,.154,.196)*smoothstep(.691,.976,v);
      gl_FragColor=vec4(col,1.);
    }`
  });
  const water=new THREE.Mesh(geo,mat);
  water.name='Kanda river';water.layers.set(1);water.userData.noProbe=true;
  root.add(water);
  // Opposite bank and the recessed coping at the public river path.
  const wall=site(b,-10.87,25,-.119);
  wall.box(-2.47,.784,5.966,5.826,1.663,12.16,pier);
  wall.box(-2.47,1.613,5.966,5.956,.132,12.16,stone);
  wall.box(.456,.642,5.966,.065,.877,12.16,iron);
  wall.box(.15,1.683,5.966,.792,.183,12.16,cap);
  wall.box(.15,2.3,5.966,.087,.081,12.16,iron);
  wall.box(.15,2.05,5.966,.056,.057,12.16,iron);
  wall.box(.15,1.876,5.966,.046,.044,12.16,iron);
  for(const z of [1.193,4.772,8.351]){
    wall.box(.17,2.189,z,.196,.967,.202,bronze);
    wall.box(.17,2.527,z,.226,.196,.235,[2.31,1.192,.673],1);
    spill(b,wall.pt(.298,2.369,z),lamp,1.942,.531);
  }
  for(let j=0;j<=10;j++)wall.box(.15,2,1.193*j,.07,.686,.074,iron);
  // Continue the embankment round to the end of the avenue. Stagger
  // the granite courses and bring the handrail down to pavement level.
  for(let j=0;j<4;j++)for(let k=0;k<=6;k++){
    const x=.373-(k+(j%2)*.47)*.848;
    wall.box(x-.418,.245+.343*j,-.174,.832,.329,.15,
      tint(pier,.74+.141*sin(1.841*k+3*j)));
  }
  wall.box(-2.475,1.57,-.169,6.052,.238,.456,stone);
  wall.box(-2.47,1.729,-.169,6.178,.109,.49,cap);
  for(const y of [1.877,2.052,2.301]){
    wall.box(-2.471,y,-.191,5.84,.066,.093,iron);
  }
  for(let j=0;j<=6;j++){
    const x=.231-j*.915;
    if(j%3===0){
      wall.box(x,2.133,-.191,.283,.824,.293,pier);
      wall.box(x,2.488,-.191,.341,.116,.329,cap);
      wall.box(x,2.605,-.191,.201,.145,.19,[2.163,1.186,.668],1);
      wall.box(x,2.71,-.191,.271,.078,.284,bronze,0,.613);
      spill(b,wall.pt(x,2.213,-.564),lamp,1.915,.868);
    }else wall.box(x,2.008,-.19,.072,.691,.078,iron);
  }
  // Horizontal bars deliberately kept thin and low so that both the
  // reflected arch and the approach remain legible in the combat camera.
  const curb=site(b,0,25,0);
  for(const y of [.572,.962])curb.box(.756,y,-.059,22.87,.041,.063,iron);
  for(let j=0;j<=10;j++){
    const x=.756+(j-5)*2.286;
    curb.box(x,.594,-.059,.074,.848,.11,iron);
    curb.box(x,.327,-.059,.192,.101,.225,bronze);
    curb.box(x,1.025,-.059,.114,.061,.148,bronze);
  }
  curb.box(.65,.103,0,24.27,.254,.469,pier);
  curb.box(.65,.242,0,24.31,.068,.533,cap);
}
export function mansei(root,b,u,lite){
  bridge(b,lite);
  arcade(b,lite);
  kanda(root,b,u);
}
