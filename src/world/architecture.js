// Local shopfronts and civil works. Unit meshes are built in Blender at 1:1,
// with metre-scale street furniture, then stamped directly into the ward.
// The position, normal, window and irradiance passes all see the same geometry.
import {blocks} from './architecture_mesh.js';
import {spill} from './monument_light.js';

const {sin,cos,PI}=Math, signs=[-1,1];
const ink=[.031,.044,.079], iron=[.114,.129,.19], steel=[.348,.407,.522],
      tin=[.724,.763,.832], warm=[1.38,.689,.317], ice=[.256,.825,1.42],
      white=[1.21,1.304,1.337], azure=[.051,.193,.42], brass=[.728,.359,.13],
      windowBlue=[.099,.244,.434], violet=[.797,.23,1.21], mint=[.061,.953,.707];
const metal=[ink,iron,steel,tin,warm,ice,windowBlue,azure,[1.12,.65,.378],white];
const acrylic=[ink,iron,steel,tin,ice,violet,windowBlue,azure,[.383,.685,1.219],white];
const copper=[ink,iron,[.576,.417,.333],[.945,.827,.602],warm,[1.44,.373,.139],
              [.287,.236,.17],brass,[1.52,.613,.225],[1.34,1.12,.743]];
const materials=[0,0,0,0,1,1,-4,0,-5,1];
const decoded={};
function geometry(name){
  if(decoded[name])return decoded[name];
  const src=atob(blocks[name]);
  let i=0;
  const u8=()=>src.charCodeAt(i++);
  const u16=()=>u8()|(u8()<<8);
  const coord=()=>((u16()<<16)>>16)*.001;
  const n=u16(),count=u16(),index=n<=256?u8:u16;
  const points=Array.from({length:n},()=>[coord(),coord(),coord()]);
  const faces=[];
  for(let j=0;j<count;j++){
    const k=u8();
    faces.push([k&127,k&128?[index(),index(),index(),index()]:[index(),index(),index()]]);
  }
  return decoded[name]={points,faces};
}
function lot(b,angle,distance,palette){
  const c=cos(angle),s=sin(angle);
  const p=(x,y,z)=>[c*x+s*(distance+z),y,c*(distance+z)-s*x];
  const box=(x,y,z,w,h,d,col,mode=0)=>b.block(...p(x,y,z),w,h,d,col,mode,angle);
  const pole=(a,z,r,col,mode=0)=>b.rod(p(...a),p(...z),r,col,mode,4);
  const glow=(x,y,z,col,r=2.66,gain=.55)=>spill(b,p(x,y,z),col,r,gain);
  function part(name,x,y,z,w=1,h=1,d=1){
    const data=geometry(name);
    const vertices=data.points.map(v=>p(x+v[0]*w,y+v[1]*h,z+v[2]*d));
    for(const [slot,indices] of data.faces){
      const points=indices.map(i=>vertices[i]);
      if(w*d*h<0)points.reverse();
      b.face(points,palette[slot],materials[slot]);
    }
  }
  return {p,box,pole,part,glow};
}

// Carry each street to the next junction, behind the visible zebra crossing.
// The left-running shuttle and the overhead railway keep their clearances.
function boulevard(b,a,akiba,lite,arm){
  const {p,box,pole,part,glow}=lot(b,a,0,akiba?acrylic:metal);
  const lane=akiba?2.56:3.578,edge=lane*2;
  const accent=akiba?ice:warm;
  function stripe(x,z,w,d,c){
    const y=.036;
    b.face([p(x-w/2,y,z),p(x-w/2,y,z+d),p(x+w/2,y,z+d),p(x+w/2,y,z)],c);
  }
  stripe(0,30,.149,48,[.924,.512,.207]);
  for(const side of signs){
    const sign=side*edge;
    stripe(sign,28,.186,50,tin);
    for(let j=0;j<7;j++)stripe(side*lane,29.755+j*6.414,.144,3.01,tin);
    // The far crossing uses directional arrows and recessed reflectors. Keep
    // them clear of the main zebra crossing and the playable plaza.
    const center=sign*.75,r=32.164;
    stripe(center,r-1.497,.238,2.994,[.856,.882,.924]);
    b.face([p(center-.612,.037,r+side*1.482),
            p(center+.612,.037,r+side*1.482),p(center,.037,r+side*3.417)],tin);
    // Raised kerbs and the polished central pipe on each footway.
    box(sign+side*2.16,.023,52.2,4.25,.214,48.771,iron);
    box(sign+side*.086,.139,52.2,.216,.098,48.791,steel);
    const rail=sign+.442*side;
    for(let k=0;k<(lite?1:3);k++){
      const z=28.26+k*10.116;
      pole([rail,.961,z],[rail,.961,z+7.2],.067,tin);
      pole([rail,.455,z],[rail,.455,z+7.2],.051,steel);
      for(let j=0;j<4;j++){
        const v=z+j*2.4;
        pole([rail,.15,v],[rail,1.01,v],.071,steel);
        if(!lite&&j===0)box(rail,.872,v,.158,.109,.162,accent,1);
      }
    }
    const count=akiba&&!lite?3:1;
    for(let k=0;k<count;k++){
      // At Electric Town the canopy carries arrows on either side. Sink
      // the streetlights below the line of sight to them and beyond the arch.
      const z=akiba?39.19+k*10.61:25.54,h=akiba?.834:1;
      part('lamp',sign+side*.636,.019,z,side,h);
      glow(sign-side*1.12,6.17*h,z,white,3.7);
    }
    if(lite)continue;
    for(let j=0;j<6;j++){
      const z=29.408+j*4.269;
      box(sign+side*.078,.172,z,.199,.089,.268,j%2?accent:white,1);
    }
    const x=sign+side*1.606;
    // Scalloped utility lines between the repeaters break the straight shop
    // roof edges. They only run parallel to the traffic, never across it.
    const anchors=[];
    for(let k=0;k<4;k++){
      const z=32.15+k*12.41,top=akiba?8.944:7.713;
      pole([x,.111,z],[x,top,z],.084,steel);
      pole([x-.652,top-.26,z],[x+.652,top-.26,z],.063,iron);
      pole([x-.652,top-.826,z],[x+.652,top-.826,z],.049,steel);
      for(let t=0;t<2;t++){
        let prev=anchors[t];
        const X=x+(t-.5)*.996,Y=top-.21-.56*t;
        if(prev)for(let j=1;j<=4;j++){
          const d=j/4;
          const next=[X,Y-.436*sin(PI*d),z-12.41*(1-d)];
          pole(prev,next,.032,ink);
          prev=next;
        }
        anchors[t]=[X,Y,z];
      }
    }
  }
  // Receding traffic signals and reverse-facing lamps at the far stop.
  for(const side of signs){
    const x=(edge+.26)*side,r=61.71+arm*.579;
    pole([x,0,r],[x,6.11,r],.172,tin);
    pole([x,6.09,r],[x-.71*edge*side,6.09,r],.124,tin);
    const head=x-edge*.51*side;
    pole([x,4.322,r],[head,6.11,r],.102,tin);
    box(head,5.72,r,2.06,.799,.553,ink);
    box(x,2.252,r,.321,.275,.326,white,1);
    for(const j of [-1,0,1]){
      const on=j===(arm%2?1:-1);
      box(head+j*.609,5.717,r-.299,.374,.331,.065,
          on?(j>0?mint:[1.59,.043,.034]):iron,on?1:0);
    }
  }
}

function shibuya(b,lite){
  for(let arm=0;arm<4;arm++)boulevard(b,(arm+.5)*PI/2,false,lite,arm);
  for(const sign of signs){
    // Low blocks in the middle of the two long façades.
    const {part,glow,box,pole}=lot(b,sign*PI/2,36.8,sign>0?metal:acrylic);
    const x=2.94*sign;
    for(let i=0;i<3;i++){
      part('stairs',-x,3.42+i*2.71,-.636,sign);
      if(!lite)part('glassBay',x,3.419+i*2.71,-.619,sign*1.185);
      glow(-x,4.895+i*2.71,-1.965,sign>0?warm:ice,3.445,.631);
    }
    // Recesses under the escape remain lit even after the shops close.
    if(!lite){
      part('dispenser',-x+sign*1.467,.135,-1.811);
      glow(-x+sign*.929,1.681,-2.101,sign>0?warm:ice,2.055,.619);
    }
    // Connect the last landing to the parapet, with a cap on the exposed rail.
    box(-x,11.633,-1.224,5.844,.158,2.48,iron);
    box(-x,11.704,-2.461,5.854,.088,.126,tin);
    box(-x,3.34,-1.178,6.51,.329,2.352,steel);
    box(-x,3.279,-2.366,6.317,.113,.074,white,1);
    for(const side of signs){
      pole([-x+side*2.65,.084,-2.025],[-x+side*2.65,3.379,-2.025],.134,steel);
      if(!lite)part('hvac',x+side*1.036,11.766,.899,.974,.844,.914);
    }
  }
  // Frame the glass return beneath each large corner screen. Stagger the
  // underside lighting so one wall does not read as a single glowing panel.
  for(const [a,y,r,k] of [[-1.186,16.9,33,0],[1.257,15.38,32.6,1],[-1.958,14.92,34,2]]){
    const {box,part,glow}=lot(b,a,r,k===1?acrylic:metal);
    const base=y-3.5;
    for(let j=0;j<3;j++){
      const s=base-3.5*(j+1);
      if(s<2.237)continue;
      for(const side of signs)part('glassBay',side*2.728,s,.014,.979,1.256,.524);
      glow(0,s+3.26,-.262,k===1?ice:warm,3.64,.332);
    }
    box(0,base-.183,-.221,11.2,.124,.66,steel);
    if(!lite)for(let j=0;j<2;j++)part('hvac',(-2.799+j*2.157)*(k%2?1:-1),y+3.245,1.968,.937,.839,.943);
  }
}

function akihabara(b,lite){
  for(const side of signs){
    // Two large voids between the arcade gateways. Short shop fronts step
    // back on either side of each axis, leaving the view down the carriageway.
    const a=side>0?5*PI/12:20*PI/12;
    boulevard(b,a,true,lite,side>0?1:2);
    for(const s of signs){
      const {box,part,glow}=lot(b,a+s*PI/2,9.04,s===side?acrylic:metal);
      for(let j=0;j<(lite?1:3);j++){
        const x=-s*(43.61+j*7.42),h=4.084+((j*2+side+s+5)%4)*.816;
        box(x,.5*h,3.066,7.18,h,5.884,steel,-1);
        box(x,h+.082,3.022,7.32,.211,6.313,tin);
        box(x,3.212,-.585,7.19,.336,1.76,iron);
        box(x,3.018,-1.441,7.174,.089,.095,j%2?ice:warm,1);
        box(x-s*2.821,3.997,-.782,.275,2.51,1.42,iron);
        box(x-s*2.821,3.997,-1.536,.222,2.35,.073,j%2?violet:mint,1);
        if(!j){
          part('glassBay',x,.318,.066,-s*1.28,.981);
          glow(x,2.819,-1.127,white);
        }
      }
    }
    const {part,box,glow}=lot(b,0,33.003,side>0?metal:acrylic);
    // Side doors attach to the ends of the JR concourse. Leave room for
    // the incoming carriages and a view of the wire above the green trestle.
    box(side*7.094,3.246,.833,2.878,6.492,1.451,steel,-1);
    part('portal',side*7.03,0,-.025,side*.702,1.024);
    glow(side*7,3.46,-1,white,2.591);
  }
  // Plainer service elevations on the Chuo crossing, outside the river view.
  const shop=lot(b,2.379,32.68,metal);
  if(!lite)for(let j=0;j<3;j++)shop.part('hvac',j*2.363-2.638,13.861,1.256);
  for(const sign of signs){
    const site=lot(b,sign*.762,29.72,sign>0?metal:acrylic);
    for(let j=0;j<(lite?1:2);j++)site.part('hvac',sign*(.312-j*2.112),19.577,.433);
  }
  // This stair hugs the nearest return of the existing tower on the
  // west arcade. No freestanding block in the side street.
  const side=lot(b,20*PI/12-Math.atan2(6.1,52),46.962,acrylic);
  for(let i=0;i<(lite?2:3);i++)side.part('stairs',-9.913,1.753+i*2.71,0,-1);
  side.box(-9.913,lite?7.32:10.03,-.999,5.857,.196,2.117,iron);
  side.box(-9.913,1.685,-.988,6.12,.212,2.222,steel);
  side.box(-9.913,1.516,-2.085,5.944,.067,.095,ice,1);
  side.glow(-9.536,4.613,-1.131,ice,4.227,.614);
  if(!lite){
    // Place the machines at the short front wall, outside the arcade.
    const booth=lot(b,20*PI/12,39.914,acrylic);
    for(let k=0;k<2;k++)booth.part('dispenser',-10.086-k*1.487,.134,-.981);
    booth.glow(-10.717,1.988,-1.321,ice,3.124,.829);
    booth.box(-11.865,2.658,-.497,5.676,.242,1.664,iron);
    booth.box(-11.865,2.539,-1.273,5.585,.061,.132,white,1);
  }
}

function tower(b,lite){
  // A low copper-clad gallery wraps around the lift lobby: sightlines through
  // the lattice are left open, with one arcade on either side of the steps.
  for(const s of signs){
    const {part,box,glow}=lot(b,0,37.101,copper);
    part('visor',s*5.835,0,0,s*.889,.876);
    glow(s*5.781,2.633,-1.683,warm,4.1,.654);
    box(s*5.722,.092,-1.154,6.066,.178,2.648,steel);
    for(let k=0;k<(lite?1:2);k++){
      const {part,glow}=lot(b,s*(.314+k*.146),37.077+k*.283,copper);
      part('visor',0,0,0,s*.849,1.033);
      glow(0,3.301,-2.062,warm,3.782,.486);
    }
    const path=lot(b,0,0,copper);
    // Brass handrails up either side of the entry steps.
    for(const z of [34.6,35.275,35.95]){
      const x=s*3.29,h=.899+(z-34.6)*.221;
      path.pole([x,0,z],[x,h,z],.067,brass);
      path.pole([x,h-.198,z],[x,h-.106,z],.072,warm,1);
    }
    path.pole([s*3.29,.858,34.433],[s*3.29,1.245,36.121],.075,tin);
    for(let k=0;k<(lite?1:2);k++){
      const z=29.01+3.924*k,x=4.902-.315*k;
      path.part('lamp',x*s,0,z,s*.497,.646,.74);
      path.glow(s*(x-.728),4.025,z,warm,3.118,.443);
    }
  }
  // Curved colonnades behind the viewing deck echo the four tower legs.
  for(const [a,index] of [[PI,0],[PI/2,1],[-PI/2,2]]){
    const {part,glow,box}=lot(b,a,38.52,index===0?copper:metal);
    for(const s of signs){
      if(lite&&index&&s<0)continue;
      const offset=8.433+(index===0?0:s*.587);
      part('visor',s*offset,0,0,s,.84);
      glow(s*offset,2.69,-1.971,index===0?warm:ice);
      box(s*offset,.133,-1.724,6.638,.237,3.976,iron);
      if(!lite&&index===0){
        part('portal',s*(offset+4.483),0,0,s*.824,.842);
        glow(s*(offset+4.483),2.511,-1.412,warm);
      }
    }
  }
}

export function architecture(root,b,u,id,lite){
  if(id==='stage1')shibuya(b,lite);
  if(id==='akiba')akihabara(b,lite);
  if(id==='tower')tower(b,lite);
}
