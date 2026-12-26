// Nagi's final body: a long-necked, four-legged black dragon. This owns only its
// own articulated rig and materials; no heroine, Mikage or shared shader state
// is changed. Root transforms belong to the combat controller (+Z forward).
import {crownRidges,orbitalCrest,scapularMantle,wingCrests,throatKeel} from './dragon_crests.js';
import {DragonStorm} from './dragon_storm.js';
import {makeToonSet,applyToonSet} from './toon.js';
import {DragonBatch,dragonGeometry,dv,dc,ds} from './dragon_geometry.js';

import {DRAGON_SHELL,DRAGON_GAPE,wingGlass} from './dragon_surface.js';
const TAIL_TIP=[[0,0],[-.072,-.351],[-.11,-.674],[-.057,-.934],[.148,-1.176]];
const INFO=Object.freeze({forwardAxis:'+Z',bodyRadius:1.7,hitHeight:1.8,cameraTargetHeight:2.76,nominalHeight:8.4,nominalWingspan:16.1,nominalLength:11.1});

export class BlackDragon{
 constructor(scene,options={}){
  this.detailed=options.detailed!==false;
  this.scene=scene;this.root=new THREE.Group();this.root.name='nagi-black-dragon';this.root.rotation.order='YXZ';scene.add(this.root);
  this.info=INFO;this.time=0;this.disposed=false;this.geometries=new Set();this.materials=new Set();this.sections=[];this.neck=[];this.tail=[];this.legs=[];this.wings=[];this.pieceCount=0;
  this.uniforms={uMuzzle:{value:new THREE.Vector4(0,0,0,0)},uHeart:{value:0},uStorm:{value:0},uDragonTime:{value:0},uDragonHeat:{value:1},uDragonHinge:{value:new THREE.Vector2(1,0)}};
  this.set=makeToonSet(DRAGON_SHELL,{hero:true,post:true,vertexDeform:DRAGON_GAPE,aData:true,bump:true,outline:false,shadow:options.shadow!==false,doubleSide:true,uniforms:this.uniforms});
  this.wingMat=wingGlass(this.set.uniforms);
  for(const m of [this.wingMat,this.set.main,this.set.shadow].filter(Boolean))this.materials.add(m);
  this.body=new THREE.Group();this.body.name='dragon-articulation';this.pivot=this.group(this.root,'dragon-turn');this.pivot.add(this.body);
  this._box=new THREE.Box3();this._rootInverse=new THREE.Matrix4();this._partMatrix=new THREE.Matrix4();this._bodyInverse=new THREE.Matrix4();
  this._axis=dv();this._bend=dv();this._inverseTurn=new THREE.Quaternion();this._legInverse=new THREE.Quaternion();
  this.buildTorso();this.buildNeck();this.buildTail();this.buildLegs();this.buildWings();
  this.chestAnchor=new THREE.Object3D();this.chestAnchor.position.set(0,2.76,.8);this.body.add(this.chestAnchor);
  this.storm=new DragonStorm(this);
  // Mark only the beating sternum and the very first throat plate.
  for(const [mesh,id] of [[this.torso,2],[this.neck[0].children[0],3]]){
   const a=mesh.geometry.attributes.aData;
   for(let k=0;k<a.count;k++)a.setW(k,id);
  }
  this.root.userData.dragonInfo=INFO;this.root.userData.authoredPieces=this.pieceCount;
  this.update(0,{action:'idle',progress:0});
 }
 mesh(batch,parent,name,set=this.set){
  const g=batch.finish();this.geometries.add(g);this.pieceCount+=batch.pieces;
  const m=new THREE.Mesh(g,applyToonSet(g,set));m.name=name;m.frustumCulled=false;m.userData.authoredPieces=batch.pieces;parent.add(m);this.sections.push(m);return m;
 }
 group(parent,name,position){const g=new THREE.Group();g.name=name;if(position)g.position.set(...position);parent.add(g);return g;}
 buildTorso(){
  const b=new DragonBatch();
  // The lumbar arc remains low over the base of the tail, rising to a tall
  // rib cage. Its last two sections sit directly under the first neck ring.
  b.coat([[0,1.72,-1.92],[0,1.887,-1.31],[0,2.101,-.61],[0,2.537,.11],[0,2.77,.81],[0,2.89,1.23],[0,2.97,1.52]],
   [[.31,.31],[.736,.742],[.64,.674],[.948,.934],[.963,1.008],[.752,.747],[.301,.39]],17,22,.052,-1);
  // A low continuous ridge above the vertebrae, sinking into the hips.
  b.sweep([[0,3.51,1.09],[0,3.819,.63],[0,3.531,.018],[0,2.947,-.56],[0,2.699,-1.16],[0,2.38,-1.61]],
   [[.186,.119],[.187,.212],[.167,.236],[.176,.202],[.143,.196],[.119,.123]],1,38,16);
  // The exposed crest descends in three broad plates between the wing roots.
  for(const [y,z,rise] of [[3.718,.68,.351],[3.518,.208,.237],[3.116,-.286,.132]]){
   b.sweep([[0,y-.209,z+.307],[0,y+.054,z+.063],[0,y+rise*.615,z-.249],[0,y+rise,z-.73]],
    [[.136,.149],[.202,.147],[.123,.105],[.006,.004]],1,17,9);
  }
  for(const s of [-1,1]){
   // The upper scutes enclose the heart in a folded breastplate.
   for(let k=0;k<4;k++){
     const y=2.97-.174*k, x=.547+.082*k, z=1.42-.086*k;
     b.sweep([[0,y-.408,z+.03],[s*.23,y-.323,z+.117],[s*x,y-.082,z],[s*(x+.23),y+.236,z-.39],[s*(x+.32),y+.398,z-.63]],
       [[.069,.069],[.155,.164],[.172,.151],[.111,.108],[.023,.008]],1,19,10);
     b.sweep([[0,y-.469,z+.116],[s*.241,y-.379,z+.221],[s*x,y-.154,z+.106],[s*(x+.24),y+.158,z-.303]],
       [[.019,.016],[.023,.016],[.011,.015],[.002,.003]],4,17,6);
   }
   // The clavicle rolls behind the leading spar instead of ending in a spur.
   b.sweep([[s*.27,2.641,1.324],[s*.726,3.062,1.163],[s*.997,3.359,.912],
     [s*1.042,3.494,.451],[s*.939,3.403,.019],[s*.632,3.254,-.248]],
    [[.163,.175],[.311,.255],[.282,.236],[.197,.161],[.139,.102],[.031,.029]],13,32,18);
   // Pectoral skin folds dive underneath the shoulder at the wing.
   b.coat([[s*.12,2.051,.45],[s*.31,2.39,1.04],[s*.48,2.76,1.24],[s*.52,3.14,.81],[s*.59,3.22,.41]],
    [[.118,.121],[.264,.328],[.244,.297],[.28,.313],[.11,.11]],8,9,.029,-1);
  }
  if(this.detailed)scapularMantle(b);
  this.torso=this.mesh(b,this.body,'dragon-torso-scales');
 }
 buildNeck(){
  let last=this.body;
  const bends=[[.807,.234],[.898,-.265],[.93,-.366],[.912,.147],[.524,.771],[-.318,.879]];
  const sizes=[.693,.601,.477,.394,.352,.313,.275];
  for(let i=0;i<bends.length;i++){
   const g=this.group(last,'dragon-neck-'+i,i?[0,...bends[i-1]]:[0,2.744,.944]);
   const [y,z]=bends[i],b=new DragonBatch(),r=sizes[i],e=sizes[i+1],len=Math.hypot(y,z);
   // Matching Hermite tangents carry the curved silhouette of the spine
   // through every joint. End plates slide over the next knuckle in a turn.
   const before=bends[i-1]||[.743,.369],after=bends[i+1]||[-.447,.715];
   const ay=(y+before[0])*.5,az=(z+before[1])*.5,by=(y+after[0])*.5,bz=(z+after[1])*.5;
   const at=(t,d=0,x=0)=>{
    const u=dc(t),s=u*u*(3-2*u),l=u*(1-u)*(1-u),h=u*u*(u-1);
    const m=6*u*(1-u),a=1-4*u+3*u*u,b=3*u*u-2*u;
    const dy=y*m+a*ay+b*by,dz=z*m+a*az+b*bz,offset=d/(Math.hypot(dy,dz)||len);
    return [x,y*s+ay*l+by*h+(t-u)*dy-dz*offset,z*s+az*l+bz*h+(t-u)*dz+dy*offset];
   };
   // Seat the lowest ring under the clavicle. Its lower edge must clear
   // the heart between the chest plates when the neck pitches forward.
   b.flesh([0,0,0],[r*.98,r,i?r:r*.81]);
   b.coat([at(i?-.19:-.068),at(i?.09:.189),at(.48),at(.83),at(1.19)],
    [[r*.87,r*(i?.91:.738)],[r,r*1.04],[(r+e)*.502,(r+e)*.518],[e*1.033,e*1.07],[e*.9,e*.924]],5,14,.024,-1);
   // Two rows of wide imbricated throat scales. Each arched lip wraps
   // over the next, with a narrow recessed fold behind it.
   for(let j=i?0:1;j<2;j++){
    const p=[],uv=[],ix=[],lip=[];
    for(let k=0;k<=12;k++){
      const x=(k-6)/6,a=1.025*x,f=1-x*x;
      // Break up the regular rings. The shield narrows to a low point
      // under the jaw, while its outer corners sweep past the side scales.
      const bow=1-Math.abs(x),age=.031*Math.sin(3.41*i+j*2.51);
      const c=.319+.49*j-(i?.413+age:.241)*(.31*f+.69*bow)+.037*x*Math.sin(i+j*1.8);
      for(let l=0;l<6;l++){
       const t=c+[-.379,-.237,-.036,.166,.216,.282][l]*(1-.34*x*x),h=r+(e-r)*t;
       // A high central keel and two swept, uneven flutes catch light inside
       // the throat arc even as the neck pitches away from its key light.
       const keel=.084*f**18+.031*Math.cos(x*12.4+i*.83+j)*f+.015*Math.sin(4.21*k+i+j);
       const radius=h*(1.001+.067*f)+([-.019,.032,.058,.081,.052,-.023][l]+keel)*(.38+.62*f);
       const v=at(t,radius*Math.cos(a),radius*Math.sin(a));
       p.push(...v);uv.push(x,l*.2);
       if(l===1)lip.push(v);
       const vIndex=k*6+l;
       if(k<12&&l<5)ix.push(vIndex,vIndex+6,vIndex+1,vIndex+6,vIndex+7,vIndex+1);
      }
    }
    b.add(dragonGeometry(p,uv,ix),3);
    if(this.detailed)throatKeel(b,p,r);
    b.line(lip.slice(2,11).filter((_,idx)=>idx%2===0),.0085,4);
    // The inner tips of the cheek scales lap over the edge of each
    // throat plate. Each pair grows outwards along the neck's surface.
    for(const side of [-1,1]){
      const start=.064+.489*j+.026*Math.cos(i*3.4+side+j);
      const flank=(a,v,h)=>{
       const t=start+v,d=(r+(e-r)*dc(t))*(1.064+h);
       return at(t,d*Math.cos(a),side*d*Math.sin(a));
      };
      const w=(.229+.022*Math.cos(i+j*3.))*r;
      b.sweep([flank(.218,-.223,-.073),flank(.557,-.108,.179),flank(.889,.092,.211),
       flank(1.115,.293,.174),flank(1.46,.489,.054)],
       [[w*.55,.018],[w,.046],[w*1.18,.059],[w*.78,.047],[.003,.003]],13,11,7);
    }
   }
   // Broad nuchal plates have buried edges so adjacent sections articulate
   // underneath the next one. A dark keel travels from skull to scapula.
   b.sweep([at(-.221,-r*.784),at(.024,-r*.958),at(.365,-r*.923),at(.731,-e*.959),at(1.194,-e*.755)],
    [[r*.24,r*.16],[r*.415,r*.226],[r*.416,r*.263],[e*.46,e*.26],[e*.38,e*.208]],1,22,15);
   // Three rows of swept, roof-tile shaped plates. The crest follows the
   // length of the nape. Its blunt roots tuck beneath the neighbouring keel
   // and the height tapers into the shoulder instead of ending at a collar.
   for(const side of [0,-1,1]){
    const a=side*.555,weight=[.11,.51,.78,.98,1,.70][i];
    for(let j=0;j<2;j++){
     const base=.595+j*.50-(side?.094:0);
     const raise=(side?.212:.351)*weight*(j?.902:1);
     const w=r*(side?.47:.506);
     const point=(du,h,fan)=>{
      const t=base-du,angle=a*fan,d=(r+(e-r)*dc(t))*(side?1.056:1.132)+raise*h;
      return at(t,-Math.cos(angle)*d,Math.sin(angle)*d);
     };
     b.sweep([point(-.13,-.54,1.42),point(.052,.013,1.33),point(.226,.32,1.11),
       point(.392,.67,.914),point(.593,1.,.784)],
      [[w*.606,.054],[w,.084],[w*.946,.093],[w*.543,.057],[.003,.003]],1,14,9);
    }
   }
   // The broad lateral plates slide underneath one another. Sample their
   // surface again for the fine interleaved scales so each root sinks into
   // the curved plate even where the head curls back over the shoulders.
   for(const s of [-1,1]){
     const verts=[],uv=[],idx=[],cols=25,rows=14;
     const mantle=(u,v,lift=0)=>{
       const w=Math.sin(Math.PI*u),angle=.656+u*2.214;
       const toSpine=.56*Math.sin((u-.36)*2.55);
       const t=-.236+1.41*v-.19*toSpine-.26*w*w*(1-v);
       const radius=r+(e-r)*dc(t);
       const edge=Math.min(w,Math.sin(v*Math.PI));
       const offset=ds(.0,.24,edge)*.153-.072;
       const size=radius*(1.+offset+.086*w*w*Math.sin(Math.PI*v))+lift;
       return at(t,size*Math.cos(angle),s*size*Math.sin(angle));
     };
     for(let a=0;a<=cols;a++){
       for(let h=0;h<=rows;h++){
         const u=a/cols,v=h/rows;
         verts.push(...mantle(u,v));uv.push(u,v);
         if(a<cols&&h<rows){
           const k=a*(rows+1)+h,l=k+rows+1;
           if(s>0)idx.push(k,l,k+1,l,l+1,k+1);
           else idx.push(k,k+1,l,l,k+1,l+1);
         }
       }
     }
     b.add(dragonGeometry(verts,uv,idx),13);
     const p=[],tex=[],order=[],across=i<2?6:5;
     const rim=[[-.48,-.03],[-.34,-.49],[.173,-.578],[.45,-.257],[.47,.14],[.19,.439],[-.052,.552],[-.394,.338]];
     for(let level=0;level<5;level++)for(let k=0;k<across;k++){
       const odd=level%2,base=p.length/3;
       const u=.113+.764*(k+.116+.51*odd)/across,v=.319+.137*level;
       const skew=.5+.5*Math.sin(i*4.18+level*35.67+k*1.54);
       const h=(.011+.021*r)*(.77+.38*skew);
       const add=(a,b,d,w)=>{
         p.push(...mantle(u+(a-.284*b)*.85/across,v+.148*b+.015*a,d));
         tex.push(w,skew);
       };
       for(const w of [1,.753])for(const [a,b] of rim)add(a*w,b*w,w===1?-h*.46:h*(.395-.47*b),w);
       add(-.076,-.152,h,0);
       const tri=(a,b,c)=>order.push(base+a,base+(s>0?b:c),base+(s>0?c:b));
       for(let m=0;m<8;m++){
         const n=(m+1)%8;
         tri(m,n,m+8);tri(n,n+8,m+8);tri(m+8,n+8,16);
       }
     }
     b.add(dragonGeometry(p,tex,order),12);
   }
   this.mesh(b,g,'dragon-cervical-scutes-'+i);
   this.neck.push(g);last=g;
  }
  const atlas=this.group(last,'dragon-atlas',[0,...bends[bends.length-1]]);
  atlas.rotation.x=.131;
  this.head=this.group(atlas,'dragon-head');
  this.head.scale.set(.923,.926,1.009);
  this.buildHead();
 }
 buildHead(){
  const b=new DragonBatch();
  b.coat([[0,.032,-.49],[0,.061,-.19],[0,.047,.11],[0,.038,.41],[0,.003,.703],[0,.033,.943],[0,.027,1.088],[0,.035,1.188]],
   [[.167,.182],[.455,.396],[.421,.364],[.337,.213],[.269,.142],[.262,.151],[.236,.151],[.115,.082]],11,18,.014,-1);
  // A deep nasal shield flows into the tip of the upper jaw. Its lower
  // edge rests over the front teeth without a separate hooked beak.
  b.sweep([[0,.101,.664],[0,.147,.934],[0,.157,1.085],[0,.079,1.177],[0,-.039,1.217],[0,-.13,1.185]],
   [[.071,.065],[.101,.06],[.119,.062],[.112,.071],[.073,.054],[.023,.012]],1,23,11);

  b.sweep([[0,-.082,-.054],[0,-.095,.24],[0,-.094,.58],[0,-.09,.987],[0,-.091,1.119]],
    [[.312,.125],[.335,.127],[.28,.075],[.222,.061],[.091,.045]],7,21,16);
  // Central keel of the nasal bone.
  b.sweep([[0,.298,-.38],[0,.388,-.099],[0,.311,.26],[0,.173,.59],[0,.146,.79],[0,.195,1.014],[0,.118,1.15]],
    [[.056,.038],[.112,.095],[.107,.079],[.085,.066],[.069,.039],[.053,.037],[.031,.017]],1,27,11);
  // A short, shingled central crest between the horn roots.
  for(const [z,y,h] of [[.667,.145,.113],[.49,.23,.14],[.313,.298,.172],[.131,.367,.174],[-.066,.391,.167]]){
    b.sweep([[0,y-.061,z+.13],[0,y+.027,z],[0,y+h*.665,z-.106],[0,y+h,z-.244]],
     [[.043,.048],[.098,.053],[.081,.042],[.006,.006]],1,13,8);
  }
  // Nagi retains the paired, inward-curving crown and the amethyst
  // markings of her human form. Its roots grow directly out of the brow.
  for(const s of [-1,1]){
    const horn=[[s*.117,.165,.33],[s*.298,.357,.003],[s*.579,.555,-.382],
     [s*.863,.701,-.827],[s*.898,.941,-1.218],[s*.762,1.153,-1.543],[s*(.568+.027*s),1.363+.045*s,-1.878]];
    const root=b.p.length;
    b.sweep(horn,[[.092,.091],[.216,.246],[.186,.202],[.128,.164],[.087,.116],[.044,.057],[.002,.002]],14,69,26);
    if(this.detailed){
      crownRidges(b,root,horn,69,26);
      orbitalCrest(b,s);
    }
    // The folded temple flanges describe the old long, narrow wedge of the jaw.
    b.sweep([[s*.259,.036,.27],[s*.413,.064,-.042],[s*.59,.168,-.315],[s*.781,.274,-.648],[s*.809,.53,-1.21]],
      [[.096,.054],[.115,.176],[.139,.173],[.094,.099],[.004,.004]],13,32,16);
    b.sweep([[s*.162,.134,.518],[s*.224,.268,.318],[s*.305,.378,.191],[s*.373,.484,-.037],[s*.398,.538,-.217]],
      [[.053,.051],[.106,.082],[.107,.071],[.069,.057],[.011,.022]],1,22,14);
    // Herringbone shields on the forehead catch the light at an angle
    // to the nose. Keep the amethyst set into the outer brow exposed.
    for(const [x,y,z] of [[.07,.126,.685],[.09,.176,.516],[.108,.241,.344],[.119,.317,.148],[.14,.381,-.024]]){
      b.sweep([[s*x,y-.039,z+.107],[s*(x+.043),y+.038,z],[s*(x+.11),y+.119,z-.118],
        [s*(x+.191),y+.161,z-.256]],[[.025,.039],[.086,.056],[.065,.043],[.004,.006]],1,14,9);
    }
    // Broad crystal in a keratin bezel. Its lower half embeds in the horn.
    for(const rim of [true,false]){
      const c=dv(s*.297,.394,.223),n=dv(-s*.079,.764,.64).normalize();
      const along=dv(s*.399,.543,-.863).normalize(),cross=dv().crossVectors(along,n).normalize();
      along.crossVectors(n,cross).normalize();
      const p=[],uv=[],index=[],size=rim?1.216:1;
      for(const [r,h] of [[1,-.078],[1,.026],[.74,.052],[.18,.071],[.001,.075]]){
        for(const [x,y] of [[0,1],[-1,-.07],[0,-1],[1,-.07]]){
          const a=p.length/3,v=c.clone().addScaledVector(cross,x*r*size*.056)
            .addScaledVector(along,y*r*size*.138).addScaledVector(n,h+(rim?-.021:.001));
          p.push(...v.toArray());uv.push(x,.5+.5*y*r);
          if(a>=4){const b=a%4===3?a-3:a+1;index.push(a-4,b-4,a,b-4,b,a);}
        }
      }
      b.add(dragonGeometry(p,uv,index),rim?1:15);
    }
    // Layered cheekbone, brow ridge and lower eye socket.
    b.sweep([[s*.174,-.029,.721],[s*.282,-.023,.506],[s*.394,-.008,.32],[s*.423,.031,.077],[s*.482,.103,-.12],[s*.639,.286,-.402]],
      [[.043,.053],[.054,.078],[.072,.068],[.089,.069],[.067,.049],[.005,.004]],1,22,10);
    b.sweep([[s*.092,.134,.713],[s*.235,.164,.456],[s*.373,.219,.291],[s*.473,.261,.122],[s*.526,.304,-.087],[s*.659,.46,-.433]],
      [[.033,.021],[.084,.061],[.103,.08],[.099,.069],[.069,.043],[.005,.004]],1,23,12);
    // Brow and orbital crest form one hard shadow across the eye.
    b.sweep([[s*.168,.101,.614],[s*.298,.089,.518],[s*.446,.164,.331],[s*.548,.241,.099],[s*.591,.276,-.155],[s*.654,.346,-.357]],
      [[.013,.028],[.069,.047],[.079,.054],[.091,.062],[.055,.031],[.002,.002]],1,24,10);
    b.sweep([[s*.264,.106,.538],[s*.401,.184,.397],[s*.497,.239,.224],[s*.581,.334,-.069],[s*.719,.487,-.458]],
      [[.016,.02],[.053,.058],[.081,.067],[.084,.072],[.002,.001]],13,22,9);
    b.sweep([[s*.169,-.059,.848],[s*.285,-.029,.615],[s*.376,-.028,.381],[s*.48,.004,.09],[s*.511,.079,-.165],[s*.579,.162,-.524]],
      [[.021,.044],[.048,.089],[.069,.082],[.086,.071],[.051,.056],[.004,.003]],1,21,11);
    // Overlapping zygomatic plates sweep back below the orbit.
    for(let k=0;k<3;k++){
      const z=.224-.167*k,y=-.041+.037*k,x=.398+.072*k;
      b.sweep([[s*(x-.063),y-.06,z+.135],[s*(x+.032),y-.014,z],[s*(x+.107),y+.004,z-.174],
        [s*(x+.22),y+.071,z-.434],[s*(x+.273-.019*k),y+.232,z-.767]],
        [[.019,.027],[.072,.085],[.062,.095],[.037,.072],[.002,.003]],13,18,10);
    }
    // Widen the inner corner toward the bridge of the snout so the eye
    // remains visible from head-on underneath the overhanging orbital ridge.
    const start=b.p.length;
    b.eye(s);
    for(let v=start,k=start/3*4;v<b.p.length;v+=3,k+=4){
     const u=b.d[k+1],lid=b.d[k+2],iris=b.d[k]===8;
     const bulge=.019*(1-u*u)+.022;
     b.p[v]+=s*(.786*bulge+.016*u);
     b.p[v+1]+=(iris?.006:.008)*lid+.004*u;
     b.p[v+2]+=.614*bulge+.041*(1-u);
    }
    // A thin bank of heat under the temple, below the orbital arch.
    b.sweep([[s*.325,.08,.352],[s*.458,.117,.202],[s*.51,.163,.047],[s*.579,.227,-.145],[s*.577,.232,-.307]],
     [[.014,.017],[.023,.018],[.018,.013],[.011,.01],[.005,.003]],10,16,7);
    // The bridge of the nose tapers into a pair of recurved nostril fins.
    b.horn([[s*.123,.025,1.061],[s*.166,.141,1.021],[s*.198,.19,.865],[s*.261,.243,.738]],.072,1);
    b.flesh([s*.167,.078,1.128],[.057,.032,.036],11);
    // Broken, slanting labial scales bind the nasal shield to the tooth roots.
    for(let k=0;k<7;k++){
      const z=1.055-.089*k,x=.207+.019*k,y=.033-.009*k;
      b.scale([s*x,y,z],[s,.12,.28],.111,.149+.028*Math.sin(k*4.1),.025,12,-s*.58,k+13);
    }
    b.sweep([[s*.139,.048,1.138],[s*.172,.054,1.166],[s*.202,.083,1.146],[s*.239,.103,1.081],[s*.213,.109,.94]],
     [[.004,.007],[.014,.012],[.018,.021],[.019,.022],[.003,.003]],1,12,8);
    b.horn([[s*.124,.057,1.135],[s*.172,.068,1.164],[s*.204,.085,1.139],[s*.222,.101,1.105]],.011,10);
    b.horn([[s*.092,.107,1.129],[s*.127,.153,1.106],[s*.179,.141,1.059],[s*.219,.117,.98]],.019,1);
    b.sweep([[s*.147,-.056,1.085],[s*.212,-.061,.934],[s*.258,-.067,.616],[s*.339,-.076,.31],[s*.365,-.043,.08]],
      [[.026,.013],[.034,.057],[.043,.063],[.061,.083],[.047,.087]],1,19,10);
    // Gums follow the ridgeline of the maxilla. Long fangs pass
    // outside the dentary so they still read in a closed mouth.
    b.sweep([[s*.143,-.081,1.146],[s*.225,-.11,.909],[s*.264,-.124,.69],[s*.334,-.136,.388],[s*.382,-.086,.139]],
      [[.012,.025],[.043,.027],[.044,.025],[.049,.041],[.065,.059]],7,19,8);
    for(let k=0;k<12;k++){
      const z=.212+k*.081+.009*Math.cos(k*2.9+s),x=s*(.364-.015*k+.01*Math.sin(k));
      const l=[.118,.164,.243,.121,.154,.136,.139,.219,.346,.164,.127,.14][k]*(1+.115*Math.cos(k*4+s));
      const r=.024+.112*l;
      b.horn([[x*.93,-.082,z],[x,-.137,z+.021],[x*.98,-.096-.624*l,z+.007],[x*.87,-.118-l,z-.308*l]],r,6);
    }
    for(let k=0;k<2;k++){
      const x=s*(.145-.067*k),z=1.14+.017*k;
      b.horn([[x,-.046,z],[x,-.096,z+.019],[x,-.17,z+.008],[x*.84,-.241+.043*k,z-.026]],.033,6);
    }
  }
  // A flexible horseshoe of tissue, attached to each corner of the
  // upper mouth, keeps the throat solid even on a full-throated roar.
  const curtain=[],bind=[],index=[];
  for(let i=0;i<=36;i++){
   const u=i/18-1,e=Math.abs(u);
   for(let k=0;k<=7;k++){
    const w=k/7,curve=Math.sin(w*Math.PI);
    const x=Math.sin(1.52*u)*(.351-.053*w-.036*curve);
    const z=.237+.297*e**3-.096*curve*e;
    curtain.push(x,-.058-.137*w,z);
    bind.push(u,w);
    const a=i*8+k;if(i<36&&k<7)index.push(a,a+8,a+1,a+8,a+9,a+1);
   }
  }
  b.add(dragonGeometry(curtain,bind,index),9);
  this.mesh(b,this.head,'dragon-horned-skull');
  this.jaw=this.group(this.head,'dragon-lower-jaw',[0,-.135,-.051]);
  const j=new DragonBatch();
  j.sweep([[0,.012,-.147],[0,-.017,.253],[0,-.076,.53],[0,-.065,.966],[0,-.038,1.108],[0,-.037,1.172]],
    [[.228,.162],[.362,.216],[.304,.17],[.228,.126],[.171,.115],[.067,.046]],1,26,18);
  j.sweep([[0,-.149,.504],[0,-.142,.812],[0,-.131,1.011],[0,-.174,1.106],[0,-.309,1.02],[0,-.503,.925]],
    [[.079,.067],[.145,.109],[.162,.107],[.122,.094],[.075,.069],[.004,.004]],1,24,12);
  j.sweep([[0,.036,.026],[0,.089,.237],[0,.056,.473],[0,.009,.862],[0,.041,1.11],[0,-.026,1.16]],
    [[.118,.022],[.312,.128],[.274,.072],[.217,.051],[.131,.049],[.023,.014]],7,26,19);
  // The flesh gathers into ridges around the posterior of the tongue,
  // which curves down to sit between the two rows of teeth.
  j.sweep([[0,.132,.176],[0,.142,.323],[0,.081,.553],[0,.069,.731],[0,.041,.917]],
    [[.137,.061],[.171,.078],[.129,.062],[.102,.055],[.025,.021]],7,24,15);
  for(let k=0;k<5;k++){
    const z=.387+k*.078,h=.198-.019*k,r=.146-.011*k;
    j.sweep([[-r,h-.071,z],[-r*.62,h-.009,z-.021],[0,h,z-.036],[r*.62,h-.009,z-.021],[r,h-.071,z]],
     [[.009,.01],[.016,.017],[.009,.009],[.016,.017],[.009,.01]],7,13,7);
  }
  for(const s of [-1,1]){
    j.sweep([[s*.273,.036,.184],[s*.313,.054,.339],[s*.264,.041,.633],[s*.203,.025,.908],[s*.162,.011,1.106]],
      [[.028,.028],[.057,.056],[.058,.053],[.052,.048],[.039,.046]],7,19,10);
    // Raised lip outside the dentary, leaving a trough between tooth
    // roots and tongue even with the jaw at full extension.
    j.sweep([[s*.312,-.037,.129],[s*.359,.019,.337],[s*.304,.007,.611],[s*.232,-.013,.917],[s*.147,-.021,1.115]],
      [[.024,.041],[.036,.071],[.037,.079],[.033,.056],[.023,.046]],1,21,9);
    j.sweep([[s*.021,.076,.621],[s*.038,.091,.81],[s*.052,.071,.963],[s*.094,.053,1.043]],
      [[.063,.047],[.056,.041],[.031,.026],[.002,.002]],7,17,8);
    j.sweep([[s*.092,-.108,1.102],[s*.197,-.134,.876],[s*.276,-.147,.549],[s*.314,-.185,.252],[s*.323,-.341,-.098],[s*.253,-.405,-.479]],
      [[.021,.027],[.054,.056],[.072,.073],[.088,.109],[.049,.069],[.003,.003]],1,22,9);
    j.sweep([[s*.217,-.116,.813],[s*.296,-.098,.573],[s*.334,-.136,.331],[s*.375,-.158,.092],[s*.367,-.225,-.21]],
      [[.017,.031],[.047,.051],[.062,.088],[.051,.089],[.002,.003]],13,17,10);
    for(let k=0;k<7;k++){
      const x=.177+.024*k,z=.966-.102*k;
      j.scale([s*x,-.095-.009*k,z],[s,-.29,.31],.155,.176+.026*Math.cos(k*3.7),.034,12,s*.82,k+3);
    }
    // The larger paired fangs bracket the front of the mouth. Shorter
    // triangular cusps rake back in uneven clusters along the gum.
    j.sweep([[s*.153,-.019,1.045],[s*.178,.064,1.058],[s*.197,.138,1.06],[s*.184,.207,1.011]],
      [[.052,.062],[.046,.051],[.023,.027],[.002,.003]],6,13,9);
    for(const [z0,x0,height,r] of [[.367,.308,.089,.047],[.47,.29,.153,.06],[.558,.276,.083,.039],
        [.64,.26,.107,.048],[.742,.244,.162,.065],[.853,.213,.071,.041],[.94,.201,.119,.047]]){
      const x=s*x0,z=z0+.006*Math.sin(z0*31+s);
      const y=.088-.055*(z-.36),h=height*(1+.096*Math.cos(s+33*z));
      j.sweep([[x,y-.062,z],[x,y,z+.011],[x+s*.004,y+h*.529,z-.003],[x*.935,y+h,z-h*.48]],
       [[r*.76,r],[r*.63,r*.866],[r*.34,r*.484],[.002,.002]],6,9,8);
    }
  }
  this.mesh(j,this.jaw,'dragon-articulated-jaw');
  this.mouthAnchor=new THREE.Object3D();this.mouthAnchor.position.set(0,-.093,1.328);this.head.add(this.mouthAnchor);
 }
 buildTail(){
  let link=this.body;
  for(let i=0;i<7;i++){
   const g=this.group(link,'dragon-tail-'+i,i?[0,-.141,-.686]:[0,1.756,-1.671]),b=new DragonBatch();
   const r=.494*(1-i/8),e=.494*(1-(i+1)/8);
   b.flesh([0,0,0],[r*.98,r*.99,r]);
   b.coat([[0,.024,.117],[0,-.047,-.226],[0,-.106,-.534],[0,-.159,-.775]],[[r*.95,r*.937],[r*.95,r*.974],[e*1.081,e*1.069],[e*.962,e]],4,12,.015+.061*r);
   if(i<6){
     b.sweep([[0,r*.55,.036],[0,r*.957,-.106],[0,r*1.013-.06,-.337],
      [0,e-.043,-.573],[0,e*.711-.15,-.764]],[[r*.235,r*.159],[r*.312,r*.223],[r*.37,r*.251],[e*.331,e*.217],[e*.14,e*.126]],1,20,13);
   }
   if(i===6){
    b.sweep([[0,-.072,-.351],[0,-.11,-.674],[0,-.057,-.934],[0,.148,-1.176]],[[.074,.075],[.092,.129],[.058,.093],[.004,.004]],2,22,11);
   }
   this.mesh(b,g,'dragon-tail-scales-'+i);this.tail.push(g);link=g;
  }
 }
 buildLegs(){
  // Three articulated masses per limb let the knees fold while the toes stay
  // planted. The old one-piece legs could only swing like rigid metal struts.
  for(const fore of[false,true])for(const side of[-1,1]){
   // Longer upper arms carry the weight of the raised withers. Paw plants
   // stay at the same combat reach and the forearm can fold under the chest.
   const hip=fore?[side*.706,2.74,.74]:[side*.62,1.935,-1.10];
   const pts=fore?[[0,0,0],[side*.347,-.969,-.099],[side*.435,-1.68,.285],[side*.478,-2.527,.771]]:[[0,0,0],[side*.38,-.657,-.37],[side*.49,-1.151,-.03],[side*.46,-1.722,.50]];
   const rr=fore?[[.417,.439],[.312,.327],[.193,.205],[.176,.168]]:[[.479,.458],[.374,.381],[.212,.205],[.161,.169]],knee=dv(...pts[1]),ankle=dv(...pts[3]),lower=ankle.clone().sub(knee);
   const g=this.group(this.body,(fore?'dragon-foreleg-':'dragon-hindleg-')+side,hip),b=new DragonBatch();
   b.coat([[0,.166,0],[side*.107,-.062,0],[side*.217,pts[1][1]*.54,pts[1][2]*.43],pts[1], [pts[1][0],pts[1][1]-.132,pts[1][2]]],
     [[.211,.233],rr[0],[rr[0][0]*1.12,rr[0][1]*1.21],rr[1],[.191,.173]],8,13,.034);
   this.mesh(b,g,fore?'dragon-foreleg-muscle':'dragon-haunch-muscle');
   const joint=this.group(g,'dragon-knee-'+fore+'-'+side,pts[1]),b2=new DragonBatch(),middle=dv(...pts[2]).sub(knee);
   b2.coat([[0,0,0],middle.clone().multiplyScalar(.46).toArray(),middle.toArray(),lower.toArray()],
    [rr[1],[rr[1][0]*.948,rr[1][1]*.84],rr[2],rr[3]],8,11,.023);
   b2.flesh([0,-.041,0],[.28,.265,.286],1);
   const knuckle=side*.198;
   b2.sweep([[knuckle*.42,.193,-.043],[knuckle,.013,-.102],[knuckle*1.26,-.179,-.031],
    [middle.x+knuckle*.72,middle.y,middle.z],[lower.x+.081*side,lower.y+.144,lower.z-.118]],
    [[.091,.104],[.147,.182],[.135,.203],[.094,.138],[.049,.033]],1,22,14);
   this.mesh(b2,joint,'dragon-scaled-shin');
   const foot=this.group(joint,'dragon-paw-'+fore+'-'+side,lower.toArray()),f=new DragonBatch();
   f.coat([[0,.147,-.075],[0,.01,.084],[0,-.031,.236],[0,-.062,.367]],
    [[.137,.125],[.212,.161],[.31,.142],[.251,.081]],4,10,.025);
   // Splayed digits and hooked dewclaw. Broad knuckles carry a flexor pad
   // through the sole so the foot lands on the pad, not the talon tips.
   for(let k=-1;k<=1;k++){
    const x=k*.211,z=.49-Math.abs(k)*.084+(fore?.066:0),dx=.091*k;
    f.coat([[x*.37,-.026,.122],[x*.79,-.06,.257],[x,-.057,z-.075],[x+dx*.38,-.043,z+.033]],
      [[.11,.096],[.127,.125],[.109,.142],[.09,.083]],4,8,.016);
    f.horn([[x,-.053,z-.062],[x+dx*.41,-.012,z+.036],[x+dx*.83,-.061,z+.192],[x+dx*1.31,-.182,z+.31]],.103,2);
   }
   f.horn([[side*.09,.167,.043],[side*.231,.091,-.062],[side*.3,.003,-.156],[side*.267,-.112,-.24]],.086,2);
   const mesh=this.mesh(f,foot,'dragon-clawed-paw');mesh.geometry.computeBoundingBox();
   const anchor=new THREE.Object3D();anchor.position.set(0,.02,.63);foot.add(anchor);
   const restFoot=dv(...hip).add(ankle),restUpper=knee.clone(),restLower=lower.clone();
   this.legs.push({group:g,knee:joint,foot,mesh,fore,side,anchor,rest:dv(...hip),restFoot,restUpper,restLower,upperLength:restUpper.length(),lowerLength:restLower.length(),target:dv(),pole:dv(),elbow:dv(),dir:dv(),upperQ:new THREE.Quaternion(),lowerQ:new THREE.Quaternion()});
  }
 }
 buildWings(){
  for(const s of[-1,1]){
   const wing=this.group(this.body,'dragon-wing-'+s,[s*.69,3.02,.15]),frame=new DragonBatch();
   const elbow=[s*1.514,1.176,-.624],wrist=[s*2.835,3.219,.148];
   const arm=[[0,0,0],[s*.652,.327,-.352],elbow,[s*2.055,2.213,-.204],wrist];
   const armPath=new THREE.CatmullRomCurve3(arm.map(a=>dv(...a)));
   frame.coat(arm,[[.376,.344],[.234,.258],[.195,.217],[.144,.137],[.151,.149]],19,9,.035);
   // The leading digit has a broad arch. Each successive trailing digit
   // sweeps farther behind the shoulder and carries its own silk panel.
   const fingers=[
    [wrist,[s*3.868,3.754,.049],[s*5.641,3.659,-.461],[s*7.49,2.157,-1.58]],
    [wrist,[s*3.831,3.074,-.527],[s*4.896,2.621,-1.483],[s*6.03,1.332,-2.818]],
    [wrist,[s*3.602,2.519,-.953],[s*4.281,1.471,-2.326],[s*4.865,.342,-3.944]],
    [wrist,[s*3.07,2.228,-1.286],[s*3.459,.974,-2.966],[s*3.541,-.313,-4.766]],
    [wrist,[s*2.615,1.873,-1.559],[s*2.263,.477,-3.343],[s*1.592,-.805,-5.193]]
   ];
   for(let i=0;i<fingers.length;i++){
    const q=fingers[i];
    frame.sweep(q,i===0?[[.136,.113],[.124,.084],[.072,.063],[.024,.021]]:[[.091,.086],[.051,.045],[.033,.034],[.014,.014]],1,26,10);
    const [x,y,z]=q[3];
    frame.horn([[x-s*.039,y+.031,z+.055],[x+s*.057,y-.067,z-.111],[x+s*.133,y-.157,z-.249],[x+s*.181,y-.276,z-.48]],i?.032:.048,2);
   }
   // A single hooked wrist echoes the crown. Wing membranes leave the
   // carpal pad along smooth digits, forming an unbroken leading arch.
   frame.sweep([wrist,[s*2.735,3.518,.24],[s*2.779,3.819,.109],[s*3.135,4.06,-.244]],
     [[.184,.156],[.167,.15],[.092,.079],[.003,.003]],14,27,14);
   if(this.detailed)wingCrests(frame,s,armPath,fingers);
   frame.flesh(wrist,[.219,.193,.188],1);
   const membrane=new DragonBatch(),anchor=dv(s*-.411,-1.143,-1.689),anchorWeight=[];
   const distal=anchor.clone().sub(dv(...wrist));
   const ribs=fingers.map(q=>new THREE.CatmullRomCurve3(q.map(a=>dv(...a))));
   for(let gap=0;gap<ribs.length;gap++){
    const outer=ribs[gap],inner=ribs[gap+1],p=[],uv=[],ix=[];
    const rows=27,cols=37;
    for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
     const u=c/cols,v=r/rows,span=Math.sin(u*Math.PI),billow=span*Math.sin(v*Math.PI);
     // Healed bites vary in depth along the unsupported trailing edge.
     // Taper them to zero at the fingers so they cannot unseat in flight.
     const notch=.34+.216*Math.sin(gap*2.72+s);
     const tear=dc(1.-Math.abs(u-notch)*18)**1.7*(gap===2?.066:.032)
      +dc(1.-Math.abs(u-.72-.078*s)*24)*.025;
     const t=v-span*((.113+.012*gap)*v*v*v+
      (.011*Math.sin(16.2*u+gap)+.007*Math.sin(47.3*u+s+gap)+tear)*v**8);
     const q=outer.getPoint(t);
     if(inner)q.lerp(inner.getPoint(t),u);
     else{
       // Blend along the exact elbow curve at the leading edge, joining
       // the final panel continuously to the shoulder and to digit five.
       const lateral=armPath.getPoint(1-u).sub(dv(...wrist));
       q.lerp(dv(...wrist),u);
       q.addScaledVector(lateral,1-t);
       q.addScaledVector(distal,t*u);
     }
     anchorWeight.push(inner?0:t*u*u);
     q.y-=.158*billow;
     q.z-=.241*billow+.052*span*v*Math.sin(9.425*u+.47*v);
     p.push(q.x,q.y,q.z);uv.push(u,v);
     if(r<rows&&c<cols){const j=r*(cols+1)+c;ix.push(j,j+1,j+cols+1,j+1,j+cols+2,j+cols+1);}
    }
    membrane.add(dragonGeometry(p,uv,ix),5);
   }
   const web=this.mesh(membrane,wing,'dragon-wing-membrane-'+s,{main:this.wingMat});
   this.mesh(frame,wing,'dragon-wing-bones-'+s);
   web.renderOrder=1;
   const pos=web.geometry.attributes.position;
   pos.setUsage(THREE.DynamicDrawUsage);
   // Precompute the attachment mask and wave coefficients on the bind
   // mesh. During a bank the web stays pinned at both spine and finger.
   const data=web.geometry.attributes.aData,waves=new Float32Array(pos.count*3);
   for(let i=0;i<pos.count;i++){
     const u=data.getY(i),v=data.getZ(i);
     waves[3*i]=Math.sin(u*Math.PI)*Math.sin(v*Math.PI);
     waves[3*i+1]=-v*4.1+s*.7;
     waves[3*i+2]=u*6.+v*7.;
   }
   this.wings.push({group:wing,side:s,rest:wing.position.clone(),web,webBind:pos.array.slice(),waves,anchor,
     anchorWeight:new Float32Array(anchorWeight),rot:new THREE.Quaternion(),pull:dv()});
  }
 }
 // Arc parameter is per joint. The last segment ends at the actual horn.
 getTailPoint(out=dv(),t=1){
  const k=dc(t)*7,i=Math.min(6,Math.floor(k)),u=k-i;
  if(i===6){
   const nodes=TAIL_TIP,a=Math.min(3,Math.floor(u*4)),v=u*4-a;
   out.set(0,nodes[a][0]*(1-v)+nodes[a+1][0]*v,nodes[a][1]*(1-v)+nodes[a+1][1]*v);
  }else out.set(0,-.141*u,-.686*u);
  this.tail[i].updateWorldMatrix(true,false);
  return out.applyMatrix4(this.tail[i].matrixWorld);
 }
 getTailWorld(out=dv()){return this.getTailPoint(out,1);}
 setVisible(visible){this.root.visible=!!visible;}
 getMouthWorld(out=dv()){this.root.updateMatrixWorld(true);return this.mouthAnchor.getWorldPosition(out);}
 getChestWorld(out=dv()){this.root.updateMatrixWorld(true);return this.chestAnchor.getWorldPosition(out);}
 getClawWorld(out=dv(),side=1,wrist=null){
  const sign=side==='R'||side===-1?-1:1,leg=this.legs.find(x=>x.fore&&x.side===sign);
  this.root.updateMatrixWorld(true);
  if(wrist)wrist.setFromMatrixPosition(leg.foot.matrixWorld);
  return out.setFromMatrixPosition(leg.anchor.matrixWorld);
 }
 update(dt,motion={}){
  if(this.disposed)return;dt=dc(Number.isFinite(dt)?dt:0,0,.10);this.time+=dt;
  const action=motion.action||'idle',p=dc(Number.isFinite(motion.progress)?motion.progress:0),intensity=dc(Number.isFinite(motion.intensity)?motion.intensity:1,0,2),t=this.time;
  this.lastMotion={action,progress:p,intensity};
  const clawSide=motion.side===1||motion.side==='L'?1:-1,sweep=Number.isFinite(motion.sweep)?dc(motion.sweep,-.8,.8):0;
  const hit=(at,width=.20)=>Math.exp(-Math.pow((p-at)/width,2)),walk=action==='walk'?1:0,breath=action==='breath'?ds(.10,.40,p)*(1-ds(.86,1,p)):0,roar=action==='roar'?Math.sin(p*Math.PI):0;
  const claw=action==='claw'?1:0,tail=action==='tail'?1:0,slam=action==='slam'?1:0;
  const load=claw*ds(0,.26,p)*(1-ds(.28,.50,p)),rake=claw*ds(.29,.50,p)*(1-ds(.50,.80,p));
  const down=action==='stagger'?ds(0,.13,p)*(1-ds(.72,1,p)):0,recoil=action==='recoil'?ds(0,.14,p)*(1-ds(.46,1,p)):0,fatigue=action==='recover'?1-ds(0,1,p):0,death=action==='death'?ds(0,.72,p):0;
  const gather=slam*ds(0,.18,p)*(1-ds(.18,.32,p)),air=slam*ds(.17,.36,p)*(1-ds(.51,.68,p)),land=slam*hit(.70,.085),pulse=Math.sin(t*1.55);
  this.uniforms.uDragonTime.value=t;this.uniforms.uDragonHeat.value=(.80+breath*.85+roar*.68+slam*hit(.55)*.40)*(1-.70*down)*(1-.90*death);
  // The body remains visible while it slumps and exhales. Dissolve begins only
  // after the carcass has settled, so death is not mistaken for a vanished mesh.
  this.set.uniforms.uDissolve.value=action==='death'?ds(.88,1,p):0;
  // Turn into the safe wedge and uncoil. The tail reaches the two edges
  // of the hazard on the first and last active simulation frames.
  const wind=tail*ds(.04,.433,p)*(1-ds(.433,.58,p)),turn=tail*ds(.38,.58,p)*(1-ds(.705,.956,p));
  const live=dc((p-.58)/.125),edge=Math.PI-.56;
  // Match angular speed at the two contacts while keeping the hit window
  // linear. The short pre-rotation is stored in the hip and unfurls first.
  const windArc=dc((p-.04)/.54),release=dc((p-.705)/.275);
  const tension=edge*2/.125;
  const pre=-edge*ds(0,1,windArc)-tension*.54*Math.pow(windArc,16)*(1-windArc);
  const post=(Math.PI*2-edge)*ds(0,1,release)+tension*.275*release*(1-release)*(1-release);
  this.pivot.rotation.y=tail*(pre+2*edge*live+post);
  this.body.position.set(.025*Math.sin(t*.83)*(1-turn),pulse*.045-.18*wind+.137*turn+air*1.14-gather*.34-land*.43-load*.09-rake*.12-down*.959-recoil*.32-fatigue*.14-death*.805,rake*.43-load*.15+breath*.10);
  this.body.rotation.set(.024*Math.sin(t*.8)-.15*roar+.11*breath-.10*load+.12*rake-.24*air+.24*land+.11*down+.11*recoil+.13*death,
   0,-clawSide*.22*load+clawSide*.14*rake+death*.36+down*.17+recoil*.12);
  this.body.scale.set(1,1+pulse*.007,1);
  this.torso.scale.set(1+pulse*.034+breath*.024,1+pulse*.018,1);
  // Flight uses the combat clock for every beat. The root travels in the
  // arena; lift and pitch belong to the skeleton, around the centre of mass.
  const flight=action==='flight'&&p>0&&p<1;
  const hold=(a,b,c,d,q=p)=>ds(a,b,q)*(1-ds(c,d,q));
  const bank=flight&&Number.isFinite(motion.bank)?dc(motion.bank,-1,1)*hold(.15,.31,.622,.763):0;
  const cruise=flight?hold(.126,.302,.697,.8):0;
  const dive=flight?hold(.536,.681,.71,.798):0;
  const brace=flight?hold(.752,.821,.832,.955):0;
  let wingStroke=0,flex=0,fold=0,flightPitch=0;
  if(flight){
   // Launch and impact preserve velocity through the two ground contacts.
   // The two parabolic arcs carry through into compression of the hind legs.
   const rise=dc((p-.115)/.225),drop=dc((p-.639)/.161);
   const crouch=.449*ds(0,.091,p)*(1-dc((p-.091)/.024)**2);
   const sink=.497*(1-(1-dc((p-.8)/.019))**2)*(1-ds(.819,.91,p));
   const lift=4.21*(rise*(2-rise)-drop*drop)-crouch-sink;
   const beat=q=>.54*ds(.008,.117,q)-1.38*ds(.117,.221,q)+1.229*ds(.221,.335,q)
    -1.102*ds(.335,.408,q)+.848*ds(.408,.501,q)-.302*ds(.501,.604,q)
    +.442*ds(.604,.742,q)-.451*ds(.742,.823,q)+.314*ds(.823,.912,q)-.138*ds(.912,1,q);
   wingStroke=beat(p);
   // The hand trails the shoulder during the power stroke, then folds
   // back into the wake on recovery and again for the steep dive.
   flex=(beat(p-.031)-wingStroke)*.86*(1-ds(.9,1,p));
   fold=.40*hold(.019,.111,.121,.204)+.49*hold(.21,.295,.308,.382)
    +.32*hold(.398,.466,.496,.554)+.53*hold(.57,.673,.706,.774);
   flightPitch=.096*hold(0,.069,.076,.109)-.245*hold(.077,.166,.183,.321)
    +.072*hold(.239,.323,.364,.436)-.08*hold(.37,.446,.46,.564)+.372*dive
    -.125*hold(.726,.794,.797,.838)+.154*brace;
   this.body.rotation.x+=flightPitch;
   this.body.rotation.z-=.318*bank;
   const pivot=this._axis.set(0,2.37,0).applyQuaternion(this.body.quaternion);
   this.body.position.addScaledVector(pivot,-1);
   this.body.position.y+=2.37*Math.cos(this.body.rotation.x-flightPitch)+lift
     -.10*hold(.292,.349,.351,.421)+.129*hold(.364,.461,.472,.565)+.076*hold(.845,.912,.913,1);
   this.body.position.z+=2.37*Math.sin(this.body.rotation.x-flightPitch)+.215*brace-.23*crouch;
  }
  const nova=action==='nova';
  let coil=0,rear=0,stamp=0,liftPaws=0;
  if(nova){
   // Rock back on the planted hind legs. Both forefeet accelerate all
   // the way to the hit frame, then the shoulders absorb the impact.
   coil=hold(0,.123,.137,.30);
   const fall=dc((p-.551)/.099)**2;
   rear=ds(.133,.493,p)*(1-fall);
   liftPaws=ds(.164,.524,p)*(1-fall);
   stamp=hold(.608,.679,.709,.898);
   const pitch=.068*coil-.218*rear+.124*stamp-.036*hold(.745,.851,.859,1);
   const hip=this._axis.set(0,1.935,-1.1);
   this.body.position.add(hip.applyQuaternion(this.body.quaternion));
   this.body.rotation.x+=pitch;
   this.body.position.sub(hip.set(0,1.935,-1.1).applyQuaternion(this.body.quaternion));
   this.body.position.y-=.223*coil+.275*stamp;
   // The shoulder sweeps out first, with the wing fingers trailing it.
   const beat=q=>-.137*hold(0,.112,.12,.278,q)+.523*hold(.11,.509,.54,.661,q)
    -.432*hold(.563,.664,.683,.839,q)+.117*hold(.742,.843,.85,1,q);
   wingStroke=beat(p);
   flex=.72*(beat(p-.024)-wingStroke)*(1-ds(.88,1,p));
   fold=.217*hold(.096,.447,.493,.648)-.135*hold(.574,.66,.691,.841);
   this.uniforms.uDragonHeat.value+=.36*hold(.11,.56,.668,.827)+.52*hit(.65,.034);
  }
  const pillars=action==='pillars';
  const discharge=pillars&&Number.isFinite(motion.pulse)?dc(motion.pulse)*(1-ds(.9,1,p)):0;
  let chant=0,thrum=0;
  if(pillars){
   // Plant the hind feet, draw in the forelegs and lift the chest into a
   // sustained roar. Only the light snaps on impact. The heavy wing bones
   // anticipate each volley, with the fingers trailing the shoulders.
   coil=hold(0,.059,.069,.156);
   rear=hold(.067,.211,.846,.94);
   liftPaws=hold(.084,.221,.847,.933);
   stamp=hold(.891,.944,.951,1);
   chant=hold(.085,.226,.846,.958);
   const rhythm=q=>Math.cos(2*Math.PI*(3.45*q-.80)/.265)*hold(.177,.23,.85,.903,q);
   thrum=rhythm(p);
   const pivot=this._axis.set(0,1.935,-1.1);
   this.body.position.add(pivot.applyQuaternion(this.body.quaternion));
   this.body.rotation.x+=.083*coil-.325*rear-.009*thrum+.059*stamp;
   this.body.position.sub(pivot.set(0,1.935,-1.1).applyQuaternion(this.body.quaternion));
   this.body.position.y-=.215*coil+.173*stamp;
   this.torso.scale.x+=.051*chant+.009*thrum;
   const beat=q=>-.138*hold(0,.058,.07,.143,q)+.425*hold(.069,.211,.85,.941,q)
    +.033*rhythm(q)-.15*hold(.857,.936,.948,1,q);
   wingStroke=beat(p);
   flex=.83*(beat(p-.018)-wingStroke)*(1-ds(.945,1,p));
   fold=.24*coil-.105*rear+.12*stamp;
   this.uniforms.uDragonHeat.value+=.49*chant+.51*discharge;
  }
  const active=action==='idle'||action==='walk'||action==='flight'||nova||pillars?1:0;
  this.hunt??=active;this.hunt+=(active-this.hunt)*(1-Math.exp(-14*dt));
  const prowl=this.hunt;
  // Uncurl the S of the neck to reach past the shoulders, while holding
  // the dragon's gaze steady even during the strongest wingbeats.
  let neckPitch=0;
  const reach=flight?[.55,.467,.355,-.32,-.484,-.477]:null;
  for(let i=0;i<this.neck.length;i++){
   const g=this.neck[i],f=(i+1)/this.neck.length;
   const swell=(.5+.5*Math.cos(1.55*t-.97*i));
   g.scale.set(1+.012*swell,1,1);
   g.rotation.set(.66*(.069*(1.-breath-down*.6)+Math.sin(t*.86-i*.35)*.026+.018*prowl*Math.sin(t*1.55-.41*i)+breath*(.20+.024*i)-roar*.084-load*.055+rake*.095+.28*land-.09*air+down*(.22+.025*i)+recoil*.17+.055*fatigue+.23*death+.11*turn),
    Math.sin(t*.57-i*.37)*.022+.009*prowl*Math.sin(.97*t-.49*i)+-.108*turn+.09*wind+sweep*.175*breath-clawSide*.065*load,
    Math.sin(t*.65+i*.4)*.032+death*.09*f-down*.035*f);
   // Fold the lower neck as the shoulders collapse.
   g.rotation.x+=(.078-.063*f)*(down+death)+(.068-.054*f)*land;
   if(flight){
    const q=p-.039*f;
    const arc=hold(.135,.343,.694,.862,q),lag=hold(.772,.807,.819,.928,q);
    g.rotation.x+=reach[i]*arc+.056*hold(.012,.067,.081,.171,q)
     +(.126-.106*f)*lag-.039*hold(.101,.149,.162,.259,q);
    g.rotation.y+=bank*(.065-.047*f);
    g.rotation.z+=bank*.032;
    neckPitch+=g.rotation.x;
   }else if(nova){
    const q=p-.033*f;
    g.rotation.x+=.042*coil-.037*rear+(.39-.546*f)*hold(.566,.658,.708,.92,q);
    neckPitch+=g.rotation.x;
   }else if(pillars){
    // Uncoil from the base to the atlas. The crest follows the chest.
    const q=p-.026*f;
    g.rotation.x+=.043*coil+(.072-.225*f)*hold(.059,.203,.842,.943,q)+.049*(1-f)*stamp;
    g.rotation.y+=.023*Math.sin(8.2*p-f)*chant;
    neckPitch+=g.rotation.x;
   }
  }
  this.head.rotation.set(.149-breath*.104-roar*.161+.10*land-down*.19-recoil*.12+.032*prowl*Math.cos(1.55*t),
   Math.sin(t*.44)*.040+sweep*.30*breath+clawSide*.08*rake-.064*prowl*Math.sin(t*.68),
   down*.10+recoil*.17+.04*prowl*Math.sin(t*.773));
  const drawBreath=Math.pow(.5+.5*Math.sin(t*1.55-.72),2)*(1-death);
  this.jaw.rotation.x=.146+.017*Math.sin(1.91*t)+drawBreath*.118+breath*.62+roar*.803+.17*load+.38*rake+.30*land+.17*down+.24*recoil+.04*fatigue+.37*death;
  if(flight){
   const sight=hold(.062,.19,.803,.96);
   const aim=.213+.291*cruise+.155*dive+.039*Math.sin(p*17);
   this.head.rotation.x+=(aim-neckPitch-this.body.rotation.x-this.head.rotation.x)*sight;
   this.head.rotation.z+=.117*bank;
   this.jaw.rotation.x+=.47*hold(.075,.142,.154,.298)+.55*hold(.601,.725,.79,.882);
  }else if(nova){
   const aim=.397-.313*rear-.141*stamp;
   this.head.rotation.x+=(aim-neckPitch-this.body.rotation.x-this.head.rotation.x)*hold(0,.148,.784,1);
   this.jaw.rotation.x+=.65*hold(.207,.519,.596,.689)+.271*hold(.642,.736,.752,.926);
  }else if(pillars){
   const aim=-1.06-.025*thrum+.042*Math.sin(11*p);
   this.head.rotation.x+=(aim-neckPitch-this.body.rotation.x-this.head.rotation.x)*chant;
   this.jaw.rotation.x+=.766*chant+.052*thrum;
  }
  this.uniforms.uDragonHinge.value.set(Math.cos(this.jaw.rotation.x),Math.sin(this.jaw.rotation.x));
  this.uniforms.uDragonHeat.value+=drawBreath*.206;
  for(let i=0;i<this.tail.length;i++){
   const g=this.tail[i],trail=tail*hit(.807+i*.009,.069)*ds(.705,.814,p);
   g.rotation.y=Math.sin(t*.95-i*.49)*(.047+i*.014)*(1-turn)+wind*(.09+i*.02)-trail*(.137+i*.015)+down*Math.sin(i*.8)*.065;
   g.rotation.x=.019*Math.sin(t*.8-i*.4)*(1-turn)+air*.12+load*.035+down*.025+death*.025-.018*turn;g.rotation.z=-clawSide*rake*.027*(i+1);
   if(flight){
    const q=p-i*.022;
    // A travelling wave exits the tail after the talons have touched down.
    g.rotation.x+=-.085*hold(.115,.191,.206,.29,q)+.082*hold(.18,.339,.639,.811,q)
      +.049*hold(.585,.689,.698,.775,q)-.116*hold(.702,.787,.797,.868,q);
    g.rotation.y+=.122*bank+Math.sin(q*19.3)*.062*hold(.152,.339,.78,.864,q);
   }
  }
  // IK is solved in body space from fixed world-root toe targets. As the torso
  // falls the knees bend rather than the entire rigid leg sliding into the air.
  this.body.updateMatrix();this._bodyInverse.copy(this.body.matrix).invert();
  const bodyRotationInverse=this._inverseTurn.copy(this.body.quaternion).invert();
  for(const leg of this.legs){
   leg.foot.position.copy(leg.restLower);
   const phase=t*4.0+(leg.side>0?0:Math.PI)+(leg.fore?Math.PI:0),step=Math.sin(phase)*walk,target=leg.target.copy(leg.restFoot);
   target.y+=turn*(leg.fore?.45:.24)+wind*.18*Math.max(0,Math.sin(16.*p+leg.side*2.));
   target.z+=step*.40;target.y+=Math.max(0,step)*.20+air*.94;target.x+=leg.side*(down*.20+death*.13);target.z+=leg.fore?down*.23:-down*.10;target.y-=down*.05;
   if(leg.fore&&claw&&leg.side===clawSide){target.x+=leg.side*(load*.57-rake*.23);target.y+=load*1.53+rake*.56;target.z+=-load*.20+rake*.94;}
   if(leg.fore){target.z+=air*.20;target.y+=roar*.10;}
   if(nova&&leg.fore){
    target.y+=1.414*liftPaws;
    target.x+=leg.side*.29*liftPaws;
    target.z+=.369*liftPaws;
   }
   if(pillars&&leg.fore){
    target.y+=1.6*liftPaws+.022*thrum;
    target.x+=leg.side*.207*liftPaws;
    target.z+=.107*liftPaws;
   }
   target.applyMatrix4(this._bodyInverse);
   // Front feet release first. In flight the rear claws trail aft while
   // the forearms fold against the brisket, then reach for the ground.
   const tuck=flight?(leg.fore?hold(.087,.24,.68,.8):hold(.115,.297,.699,.814)):0;
   if(tuck){
    const extend=leg.fore?hold(.615,.72,.743,.8):0;
    const paw=this._axis.set(leg.side*(1.00+.28*extend),
     leg.fore?1.42-.80*extend:1.229,leg.fore?.86+1.204*extend:-2.58);
    target.lerp(paw,tuck);
   }
   const dir=leg.dir.copy(target).sub(leg.rest),rawDistance=dir.length(),distance=dc(rawDistance,Math.abs(leg.upperLength-leg.lowerLength)+.005,(leg.upperLength+leg.lowerLength)*.998);dir.divideScalar(Math.max(.0001,rawDistance));
   target.copy(leg.rest).addScaledVector(dir,distance);
   const pole=leg.pole.set(leg.side*.72,.08,leg.fore?-.68:-.95);pole.addScaledVector(dir,-pole.dot(dir)).normalize();
   const along=(leg.upperLength*leg.upperLength-leg.lowerLength*leg.lowerLength+distance*distance)/(2*distance),bend=Math.sqrt(Math.max(0,leg.upperLength*leg.upperLength-along*along));
   const elbow=leg.elbow.copy(leg.rest).addScaledVector(dir,along).addScaledVector(pole,bend);
   leg.upperQ.setFromUnitVectors(this._axis.copy(leg.restUpper).normalize(),this._bend.subVectors(elbow,leg.rest).normalize());
   leg.lowerQ.setFromUnitVectors(this._axis.copy(leg.restLower).normalize(),this._bend.subVectors(target,elbow).normalize());
   leg.group.position.copy(leg.rest);leg.group.quaternion.copy(leg.upperQ);leg.knee.quaternion.copy(leg.upperQ).invert().multiply(leg.lowerQ);
   leg.foot.quaternion.copy(leg.lowerQ).invert().multiply(bodyRotationInverse);
   if(leg.fore&&claw&&leg.side===clawSide)leg.foot.rotateX(-load*.22+rake*.10);
   if(nova&&leg.fore)leg.foot.rotateX(.469*liftPaws);
   if(pillars&&leg.fore)leg.foot.rotateX(.869*liftPaws);
   if(tuck){
    leg.foot.rotateX(tuck*(leg.fore?.94:2.116));
    leg.foot.rotateZ(tuck*leg.side*.217);
   }
  }
  for(const w of this.wings){
   // The first vertex is the carpus. Read the ends of digits one and
   // three from the 27 x 37 web panels for the electrical discharge.
   if(!w.ionIndices){
    const panel=w.web.geometry.attributes.position.count/5,row=panel/28;
    w.ionIndices=Uint16Array.of(panel-row,0,3*panel-row);
    w.spars=w.group.getObjectByName('dragon-wing-bones-'+w.side).geometry;
    w.spars.attributes.position.setUsage(THREE.DynamicDrawUsage);
    w.spars.attributes.normal.setUsage(THREE.DynamicDrawUsage);
   }
   w.group.position.copy(w.rest);
   w.group.rotation.set(.045*Math.sin(t*1.1)+air*.14+down*.014+death*.268,w.side*(.132+.073*Math.sin(t*.7)+down*.78+death*.85+load*.12+.53*turn+gather*.21),
    w.side*(-.018+Math.sin(t*.95)*.066+roar*.38+gather*.32+air*.34+.46*turn-land*.16+breath*.14+load*.10-down*.055-death*.14));
   w.group.rotation.z-=this.body.rotation.z*(down+death);
   if(flight||nova||pillars){
    w.group.rotation.x+=.024*cruise+.11*flex-.212*dive+.101*brace;
    w.group.rotation.y+=w.side*(fold-.136*cruise)+bank*.076;
    w.group.rotation.z+=w.side*wingStroke+.062*bank;
   }
   // Flexible skin billows between the fingers; every edge remains attached.
   const pos=w.web.geometry.attributes.position;
   const d=w.pull.copy(w.anchor).applyQuaternion(w.rot.copy(w.group.quaternion).invert()).sub(w.anchor);
   const a=t*2.1,b=t*4.7,strength=.055+breath*.05+air*.16+cruise*.051;
   for(let i=0,j=0;i<pos.count;i++,j+=3){
    const bind=w.anchorWeight[i];
    const flutter=w.waves[j]*(Math.sin(a+w.waves[j+1])*strength+Math.sin(b+w.waves[j+2])*.018+flex*.279);
    pos.setXYZ(i,w.webBind[j]+bind*d.x,w.webBind[j+1]+flutter+bind*d.y,w.webBind[j+2]+flutter*.35+bind*d.z);
   }
   // Articulate the carpus in addition to the shoulder. A shared skin
   // weight field on the membrane and the spars keeps all fingertips
   // attached during the lag and reversal at the bottom of each stroke.
   const bending=(flight||nova||pillars)&&(flex!==0||fold!==0);
   if(bending&&!w.carpus){
    const geo=w.spars;
    const bind=geo.attributes.position.array.slice(),normal=geo.attributes.normal.array.slice();
    const influence=xyz=>{
     const mask=new Float32Array(xyz.length/3);
     for(let i=0;i<mask.length;i++)mask[i]=ds(.55,1.013,
      (xyz[3*i]*w.side+Math.max(0,-xyz[3*i+2])*.16)/Math.abs(w.webBind[0]));
     return mask;
    };
    w.carpus={geo,bind,normal,frameMask:influence(bind),skinMask:influence(w.webBind)};
   }
   if(bending){
    const {geo,bind,normal,frameMask,skinMask}=w.carpus;
    const az=flex*w.side,ay=fold*w.side*.41;
    const sz=Math.sin(az),cz=Math.cos(az),sy=Math.sin(ay),cy=Math.cos(ay);
    const bend=(dst,src,mask,isNormal)=>{
     const ox=isNormal?0:w.webBind[0],oy=isNormal?0:w.webBind[1],oz=isNormal?0:w.webBind[2];
     for(let i=0,j=0;i<mask.length;i++,j+=3){
      const x=src[j]-ox,y=src[j+1]-oy,z=src[j+2]-oz;
      const ax=cz*x-sz*y,m=mask[i];
      dst[j]=src[j]+m*(cy*ax+sy*z-x);
      dst[j+1]=src[j+1]+m*(sz*x+cz*y-y);
      dst[j+2]=src[j+2]+m*(cy*z-sy*ax-z);
     }
    };
    bend(pos.array,pos.array,skinMask,false);
    bend(geo.attributes.position.array,bind,frameMask,false);
    bend(geo.attributes.normal.array,normal,frameMask,true);
    geo.attributes.position.needsUpdate=geo.attributes.normal.needsUpdate=true;
    w.carpus.active=true;
   }else if(w.carpus?.active){
    const {geo,bind,normal}=w.carpus;
    geo.attributes.position.array.set(bind);geo.attributes.normal.array.set(normal);
    geo.attributes.position.needsUpdate=geo.attributes.normal.needsUpdate=true;
    w.carpus.active=false;
   }
   pos.needsUpdate=true;w.web.geometry.computeVertexNormals();
  }
  this.root.updateMatrixWorld(true);
  // The relaxed tail follows the floor rather than cutting through it when
  // the shoulders rear or the body collapses. Correct joint angles, not root.
  this._rootInverse.copy(this.root.matrixWorld).invert();
  for(let i=0;i<this.tail.length;i++){
   const g=this.tail[i],r=.456*Math.pow(1-(i+1)/8,1.25)+(i>=5?.067:0),tip=this._axis.set(0,-.16,i===6?-1.1:-.75).applyMatrix4(g.matrixWorld).applyMatrix4(this._rootInverse);
   if(tip.y<r+.055){g.rotation.x+=dc((r+.055-tip.y)/.67,0,.65);g.updateMatrixWorld(true);}
  }
  // Numerical sole safety after IK, without touching the externally owned root.
  for(const leg of this.legs){
   this._partMatrix.multiplyMatrices(this._rootInverse,leg.mesh.matrixWorld);this._box.copy(leg.mesh.geometry.boundingBox).applyMatrix4(this._partMatrix);
   if(this._box.min.y<.026){const delta=this._bend.set(0,.026-this._box.min.y,0).applyQuaternion(bodyRotationInverse);delta.divide(this.body.scale).applyQuaternion(this._legInverse.copy(leg.lowerQ).invert());leg.foot.position.add(delta);}
  }
  this.root.updateMatrixWorld(true);
  this.storm.update(this,action,p,discharge);
  // Keep reflected heat on a moving, nodding head. Ramp up ahead of the jet.
  const lumen=this.uniforms.uMuzzle.value;
  if(breath>0 || roar>0 || this.uniforms.uStorm.value>.005){
   const pos=this._axis.set(0,-.12,1.41).applyMatrix4(this.head.matrixWorld);
   const shimmer=.94+.073*Math.sin(t*33.5)+.043*Math.sin(t*49.87);
   const heat=breath*(.068+.94*ds(.375,.44,p))+.115*roar+.32*chant+.42*discharge;
   lumen.set(pos.x,pos.y,pos.z,heat*shimmer*.765);
  }else lumen.w=0;
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.root.parent?.remove(this.root);for(const g of this.geometries)g.dispose();for(const m of this.materials)m.dispose();this.root.clear();}
}
