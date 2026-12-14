// The station square. +Z in the monument's frame faces the crossing.
import {URBAN} from './urban_art.js';

export function tsukimaru(root,b,u,lite,azimuth=2.86,radius=25){
  const T=THREE,a=azimuth,r=radius,Y0=1.39,S=1.72;
  const v=[],n=[],uv=[],tint=[],idx=[];
  const point=new T.Vector3(), norm=new T.Vector3(),nm=new T.Matrix3();
  const base=new T.Matrix4().makeRotationY(a+Math.PI).setPosition(Math.sin(a)*r,0,Math.cos(a)*r);
  const body=base.clone().multiply(new T.Matrix4().makeScale(S,S,S).setPosition(0,Y0,0));
  const head=body.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(.02,.12,.13,'YXZ')).setPosition(0,1.1,.05))
    .multiply(new T.Matrix4().makeTranslation(0,-1.1,-.05));
  let frame=base;
  const put=(geo,col,pos=[0,0,0],rot=[0,0,0],scale=[1,1,1])=>{
    const M=frame.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot,'YXZ')).scale(new T.Vector3(...scale)).setPosition(...pos));
    const A=geo.attributes,offset=v.length/3;
    nm.getNormalMatrix(M);
    for(let i=0;i<A.position.count;i++){
      point.fromBufferAttribute(A.position,i).applyMatrix4(M);
      norm.fromBufferAttribute(A.normal,i).applyNormalMatrix(nm);
      v.push(point.x,point.y,point.z);n.push(norm.x,norm.y,norm.z);
      uv.push(A.uv.getX(i),A.uv.getY(i));tint.push(...col);
    }
    for(const i of geo.index.array)idx.push(offset+i);
  };
  const COAT=[.148,.92,.386,.21],PALE=[.831,1,.776,.32],DARK=[.017,.026,.047,.14],
        PINK=[1.1,.481,.478,.21],GOLD=[1.52,.927,.216,.16],COLLAR=[1.04,1.06,1.11,.33],
        EM=[1.6,1.9,2.,1];
  const lathe=(path,color,angle=0,span=2*Math.PI,offset=[0,0,0],N=lite?36:60)=>{
    const geom=new T.LatheGeometry(path.map(pair=>new T.Vector2(...pair)),N,angle,span);
    put(geom,color,offset);geom.dispose();
  };
  // Two arcs of timber seating at the edge of the plaza. Keep the central
  // approach clear. The station's batch bakes the recessed lighting spill.
  const at=(x,y,z)=>point.set(x,y,z).applyMatrix4(base).toArray();
  const iron=[.083,.097,.12],stone=[.273,.292,.327],brass=[.51,.337,.157];
  const lamp=[1.36,.99,.606],timber=[.476,.273,.159];
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const theta=side*(.68+i*.315);
    const piece=(d,y,h,depth,col,l=0)=>b.block(...at(d*Math.sin(theta),y,-d*Math.cos(theta)),
      d*.307,h,depth,col,l,a+Math.PI-theta);
    piece(3.53,.18,.36,.37,stone);
    piece(3.34,.29,.039,.02,lamp,1);
    piece(3.53,.378,.064,.585,iron);
    for(let k=-1;k<2;k++)piece(3.53+k*.196,.45,.079,.176,timber);
    // Leave a view through to the ticket gates above the planted bench backs.
    piece(4.073,.283,.566,.438,stone);
    piece(4.073,.583,.034,.468,iron);
    const count=lite?28:68;
    for(let j=0;j<count;j++){
      const t=theta+.29*((j+.5)/count-.5),phase=j*2.4+theta*6;
      const d=4.07+.14*Math.sin(phase*3.71);
      const x=d*Math.sin(t),z=-d*Math.cos(t),h=.91+.108*Math.cos(phase*2.1);
      const dx=.055*Math.cos(phase),dz=.055*Math.sin(phase);
      const shade=.126*Math.cos(phase*7.73);
      b.face([at(x-dx,.58,z-dz),at(x+dx,.58,z+dz),
        at(x+dz*3,h,z-dx*3),at(x+dz-dx,.77,z-dx-dz)],[.232+shade,.536+shade,.335]);
    }
  }
  // Dressed granite on a wide, bevelled footing. A thin bronze border
  // catches light around the inset nameplate. Two uplights graze the sides.
  const slab=(y,w,h,d,c,taper=1)=>b.block(...at(0,y,0),w,h,d,c,0,a+Math.PI,taper);
  slab(.081,3.61,.162,3.64,iron,.979);
  slab(.217,3.46,.11,3.51,stone,.951);
  slab(.304,3.156,.064,3.19,iron);
  slab(1.239,2.985,.042,3.07,brass);
  slab(1.308,3.137,.096,3.179,stone,.978);
  for(const s of [-1,1]){
    b.block(...at(s*1.206,.288,1.605),.576,.048,.135,iron,0,a+Math.PI);
    b.block(...at(s*1.206,.325,1.605),.501,.027,.101,lamp,1,a+Math.PI);
  }
  const cube=new T.BoxGeometry(),sign=new T.PlaneGeometry(2.14,.535);
  put(cube,[.181,.198,.246,-2],[0,.777,0],[0,0,0],[2.926,.882,3.02]);
  put(cube,[.16,.185,.213,.64],[0,Y0-.017,0],[0,0,0],[2.91,.034,2.99]);
  put(cube,[.644,.452,.226,.28],[0,.779,1.543],[0,0,0],[2.183,.58,.07]);
  put(sign,[1,1,1,-1],[0,.779,1.579]);
  cube.dispose();sign.dispose();
  frame=body;
  const sph=new T.SphereGeometry(1,lite?13:21,lite?9:15),
    small=new T.SphereGeometry(1,lite?9:14,lite?7:10),
    cone=new T.LatheGeometry([[.87,-.5],[.98,-.36],[.96,-.26],[.47,.29],[.23,.464],[.11,.49],[0,.5]].map(k=>new T.Vector2(...k)),lite?11:17);
  // sitting: the trunk leaning back a little, the paler chest, the folded hind legs and their paws, both forelegs planted
  put(sph, COAT, [0, 0.66, -0.08], [-0.12, 0, 0], [0.5, 0.64, 0.48]); put(sph, PALE, [0, 0.62, 0.17], [-0.1, 0, 0], [0.33, 0.5, 0.3]);
  for (const sd of [-1, 1]) {
    put(sph, COAT, [sd * 0.4, 0.3, 0.0], [0, 0, 0], [0.25, 0.31, 0.36]); put(small, PALE, [sd * 0.44, 0.075, 0.4], [0, 0, 0], [0.14, 0.08, 0.2]);
    put(sph, COAT, [sd * .205,.489,.392],[-.32,0,0],[.143,.476,.133]); put(small, PALE, [sd * 0.21, 0.075, 0.58], [0, 0, 0], [0.148, 0.08, 0.19]);
  }
  // the tail of a shiba: curled up over its back and a little to one side, pale at the tip
  { const R = 0.25, tor = new THREE.TorusGeometry(R, 0.1, 12, 28, 5.3), u0 = 4.5, ry = Math.PI / 2 - 0.5, c = [0.06, 1.0, -0.6], at = (u) => { const lx = R * Math.cos(u), ly = R * Math.sin(u); return [c[0] + lx * Math.cos(ry), c[1] + ly, c[2] - lx * Math.sin(ry)]; };
    put(tor, COAT, c, [0, ry, u0]); put(sph, PALE, at(u0 + 5.3), [0, 0, 0], [0.112, 0.112, 0.112]); put(sph, COAT, at(u0), [0, 0, 0], [0.1, 0.1, 0.1]); tor.dispose(); }
  // the collar and its tag
  lathe([[.41,.988],[.464,1.008],[.464,1.11],[.43,1.139]],COLLAR,0,Math.PI*2,[0,0,.02]);
  lathe([[.465,1.017],[.465,1.042]],GOLD,0,Math.PI*2,[0,0,.02]); put(small, GOLD, [0, .945, .475], [0, 0, 0], [.1,.1,.04]);
  // the head, tipped to one side as a dog's is when it listens: large and round, the pale muzzle well forward, the nose, the
  // small mouth with the tip of its tongue, eyes far apart with a pale spot over each, short thick ears
  frame=head;
  put(sph, COAT, [0, 1.5, 0.12], [0, 0, 0], [0.6, 0.54, 0.56]); put(sph, PALE, [0, 1.36, 0.6], [0, 0, 0], [0.26, 0.19, 0.27]); put(small, DARK, [0, 1.44, 0.86], [0, 0, 0], [0.078, 0.054, 0.05]);
  put(small, PINK, [0, 1.262, 0.8], [0.35, 0, 0], [0.05, 0.062, 0.024]);
  { const tor = new THREE.TorusGeometry(0.04, 0.011, 6, 12, Math.PI); for (const sd of [-1, 1]) put(tor, DARK, [sd * 0.04, 1.342, 0.858], [0, 0, Math.PI]); tor.dispose(); }
  for (const sd of [-1, 1]) {
    put(small, DARK, [sd * 0.27, 1.6, 0.595], [0, sd * 0.42, 0], [.081,.097,.041]); put(small, EM, [sd * 0.285, 1.632, .631], [0, 0, 0], [.024,.024,.019]);
    put(small, PALE, [sd * 0.25, 1.755, 0.545], [-0.5, sd * 0.42, sd * 0.3], [0.062, 0.04, 0.02]);      // (the pale spot over the eye)
    put(small, PINK, [sd * .424,1.42,.494], [0, sd * 0.82, 0], [.085,.048,.035]);
    put(cone, COAT, [sd * 0.4, 1.99, 0.06], [0.16, 0, -sd * 0.36], [.249,.461,.164]); put(cone, PALE, [sd * 0.405, 1.965, .159], [0.16, 0, -sd * 0.36], [0.14, 0.26, 0.08]);
  }
  // the crescent on its brow
  { const tor = new THREE.TorusGeometry(0.094, 0.027, 8, 18, 4.0); put(tor, GOLD, [0, 1.865,.533], [-0.86, 0, 1.0]); tor.dispose(); }
  sph.dispose();small.dispose();cone.dispose();
  const plate=document.createElement('canvas');plate.width=512;plate.height=128;
  URBAN.plate(plate.getContext('2d'),512,128);
  const tex=new T.CanvasTexture(plate);tex.anisotropy=4;
  const g=new T.BufferGeometry();
  for(const [key,data,size] of [['position',v,3],['normal',n,3],['uv',uv,2],['aTint',tint,4]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,size));
  g.setIndex(idx);
  const material=new T.ShaderMaterial({
    uniforms:{paintMap:{value:tex},haze:u.haze,toDog:{value:body.clone().invert()}},side:T.DoubleSide,
    vertexShader:`
     attribute vec4 aTint;
     uniform mat4 toDog;
     varying vec4 ink;varying vec3 place,N,p;varying vec2 coord;
     void main(){place=position;N=normal;ink=aTint;coord=uv;p=(toDog*vec4(position,1.)).xyz;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader:`
     varying vec4 ink;varying vec3 place,N,p;varying vec2 coord;
     uniform vec3 haze;uniform sampler2D paintMap;
     void main(){
       vec3 n=normalize(N),d=normalize(cameraPosition-place);
       vec3 sun=normalize(vec3(.68,.82,-.54)),h=normalize(sun+d);
       float diffuse=.66+.17*n.y+.238*smoothstep(-.175,.18,dot(n,sun));
       float fres=pow(1.-clamp(dot(n,d),0.,1.),3.);
       vec3 c=ink.rgb*diffuse;
       c+=vec3(.375,.79,1.)*fres*.34;
       c+=vec3(1.1,.977,.834)*pow(clamp(dot(h,n),0.,1.),68.)*(.71-ink.a);
       c+=vec3(.91,1.,.93)*.132*pow(max(0.,dot(n,normalize(vec3(-.8,.438,-.75)))),12.);
       // Shade below the collar, body and paws in model space, even when
       // viewed through the planar reflection from the opposite pavement.
       float under=1.-smoothstep(0.,.32,abs(p.y-.99));
       c*=1.-.33*under*(1.-smoothstep(.44,.65,length(p.xz)));
       c+=vec3(.116,.087,.043)*max(0.,-n.y)*smoothstep(0.,.34,p.y);
       if(ink.a>.6&&ink.a<.8){
         vec2 paw=vec2(abs(p.x)-.21,p.z-.58);
         float foot=1.-smoothstep(.055,.21,length(paw*vec2(1.,.75)));
         float lap=1.-smoothstep(.39,.74,length(p.xz*vec2(.91,1.08)));
         float rear=1.-smoothstep(.07,.2,length(paw+vec2(-.23,.18)));
         c*=1.-.73*max(foot,max(lap,rear));
       }
       if(ink.a< -1.5){
         // The two recessed lamps throw overlapping, widening fans.
         float t=coord.y;
         float dx=(abs(p.x)-.701)/(.16+.3*t);
         float spill=exp(-dx*dx*1.47)*(1.-.82*t)*smoothstep(.85,.87,p.z);
         vec3 q=fract(place*vec3(47.4,62.7,43.2));
         float grain=mix(fract(dot(q,q.zxy+17.1)),.5,smoothstep(6.,16.,length(cameraPosition-place)));
         c=ink.rgb*(.67+.26*t+.18*grain)+vec3(.86,.625,.362)*spill;
       }else if(ink.a<0.){
         float field=smoothstep(.26,.85,texture2D(paintMap,coord).r);
         c=mix(vec3(1.15,.862,.486),vec3(.067,.09,.096),field);
         vec2 pin=(abs(coord-.5)-vec2(.477,.419))*vec2(4.,1.);
         c+=vec3(.79,.566,.263)*(1.-smoothstep(.02,.04,length(pin)));
       }
       if(ink.a>.85)c=ink.rgb;
       float fog=1.-exp(-.004*max(0.,length(cameraPosition-place)-15.));
       gl_FragColor=vec4(mix(c,haze*.64,fog),1.);
     }`
  });
  const mesh=new T.Mesh(g,material);mesh.name='ツキマル';root.add(mesh);
}
