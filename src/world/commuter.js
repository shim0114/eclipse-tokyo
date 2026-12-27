// Placing the decks behind the station signs leaves the street axes open.
// The fixed bridge shares the city batch. The whole consist is one moving mesh.
const alloy=[.56,.595,.64],steel=[.243,.287,.33],carbon=[.047,.055,.087],
      lamp=[1.13,1.242,1.32],paint=[.108,.613,.34],mint=[.168,.748,.443];
const end=64;

function viaduct(b,z,y,akiba,lite){
  const dir=akiba?-1:1;
  const box=(x,h,d,w,t,depth,c,k=0)=>b.block(x,y+h,z+dir*d,w,t,depth,c,k);
  const rail=(x,h,d,X,H,D,r,c)=>b.rod([x,y+h,z+dir*d],[X,y+H,z+dir*D],r,c,0,4);
  const fascia=akiba?paint:[.41,.477,.5],edge=akiba?mint:alloy;
  box(0,-.48,0,end*2,.59,4.25,steel);
  box(0,-.159,0,end*2,.095,3.58,carbon);
  for(const side of [-1,1]){
    box(0,-.062,side*.61,end*2,.124,.124,alloy);
    box(0,-1.27,side*1.68,end*2,1.04,.232,fascia);
    box(0,-1.814,side*1.68,end*2,.124,.496,edge);
  }
  // Exposed riveted plate girder, with paired stiffeners and inspection path.
  box(0,-.69,2.16,end*2,1.586,.126,fascia);
  for(const h of [.104,-1.49])box(0,h,2.196,end*2,.126,.36,edge);
  box(0,-1.595,2.19,end*2,.058,.078,akiba?[.164,.673,.463]:steel,akiba?1:0);
  for(let i=-end;i<=end;i+=2){
    box(i,-.701,2.269,.109,1.48,.144,edge);
    if(i%4===0)box(i,-1.215,0,.245,.916,3.488,fascia);
    if(!lite&&Math.abs(i)<24){
      for(const h of [-.177,-1.257]){
        box(i,h,2.366,.184,.213,.074,steel);
        box(i,h,2.408,.069,.064,.033,alloy);
      }
      box(i,.323,2.211,.045,.455,.055,alloy);
    }
  }
  if(!lite)box(0,.541,2.2,45,.051,.047,alloy);
  // The two diagonal avenues in Shibuya cross the line at x = ±38.
  // Span both carriageways without putting a pier through a traffic lane.
  const piers=akiba?[-56,-40,-24,-8,8,24,40,56]:[-52,-24,-8,8,24,52];
  for(const x of piers){
    const base=[.374,.406,.432];
    box(x,-y/2-.977,-.115,1.13,y-1.954,3.643,base);
    box(x,-1.958,0,4.517,.47,4.283,base);
    for(const side of [-1,1]){
      rail(x,-3.52,1.321,x+side*1.92,-2.083,1.321,.251,fascia);
      box(x+side*1.308,-2.214,.06,.113,.058,3.874,lamp,1);
    }
    if(lite)continue;
    // The contact wire is continuous. Keep masts off the station foreground.
    box(x,2.659,-1.936,.135,5.839,.153,alloy);
    box(x,5.402,-.681,.12,.11,2.837,steel);
    rail(x,4.28,-1.913,x,5.371,.572,.046,alloy);
    box(x,5.147,.017,.081,.47,.086,carbon);
  }
  if(!lite)box(0,4.929,0,end*2,.027,.026,steel);
}

function consist(batch,akiba,lite,count,pitch){
  const stripe=akiba?[1.29,.965,.055]:[.535,.957,.163];
  const white=[.752,.795,.823],glass=[.042,.09,.136];
  // The viewer stays on the plaza side of the line. Door leaves and seals
  // are inset quads with a separate lit-glass surface for the room shader.
  const face=(x,y,z,w,h,c,k=0)=>{
    const l=x-.5*w,r=x+.5*w,t=y+h*.5,b=y-h*.5;
    batch.face([[l,b,z],[r,b,z],[r,t,z],[l,t,z]],c,k);
  };
  for(let car=0;car<count;car++){
    const X=-car*pitch,L=pitch-.318;
    const box=(x,h,d,w,t,depth,c,k=0)=>batch.block(x+X,h,d,w,t,depth,c,k);
    box(0,1.918,0,L,2.555,2.688,white);
    box(0,.619,0,L,.21,2.516,steel);
    box(0,.374,0,7.4,.402,2.131,carbon);
    box(0,3.257,0,L-.061,.166,2.571,alloy);
    box(0,3.379,0,L-.114,.097,2.266,steel);
    box(0,3.519,0,4.46,.221,1.644,alloy);
    if(car<count-1)box(-pitch*.5,1.78,0,.372,2.456,1.93,carbon);
    if(!lite&&car%3===1){
      batch.rod([X+4.344,3.38,0],[X+5.26,4.169,0],.056,steel);
      batch.rod([X+5.26,4.169,0],[X+4.046,4.879,0],.054,alloy);
      box(4.047,4.875,0,.179,.069,1.55,carbon);
    }
    // The yellow belt on the Sobu cars runs through each door. The Yamanote
    // cars instead have vertical green panels on either side of the glass.
    face(X,2.209,1.352,L-.094,1.017,glass);
    face(X,3.021,1.353,L-.083,.095,stripe,1);
    for(let j=-2;j<=2;j++){
      const x=j*3.934,short=Math.abs(j)===2;
      const w=short?.968:2.247,mid=X+(short?Math.sign(j)*7.268:x);
      const light=(j+car)%3?[1.011,.94,.775]:[.792,.901,.951];
      face(mid,2.199,1.36,w,.838,light,3);
      if(!short)face(mid,2.19,1.366,.056,.956,steel);
    }
    for(let j=0;j<4;j++){
      const x=X+(j-1.5)*3.934;
      face(x,1.89,1.362,1.504,2.325,steel);
      for(const s of [-1,1]){
        const px=x+s*.357;
        face(px,1.876,1.366,.686,2.269,akiba?alloy:stripe,akiba?0:1);
        face(px,2.184,1.374,.523,.953,carbon);
        face(px,2.184,1.381,.446,.867,lamp,3);
      }
    }
    if(akiba)face(X,1.447,1.384,L-.084,.339,stripe,1);
    face(X,.805,1.384,L-.016,.062,akiba?stripe:steel,akiba?1:0);
    for(const s of [-1,1]){
      box(5.821*s,.357,0,2.18,.413,2.362,carbon);
      for(const m of [-1,1])box(5.821*s+.66*m,.129,.897,.503,.255,.265,steel);
      if((car===0&&s===1)||(car===count-1&&s===-1)){
        box(s*(L*.5-.015),1.954,0,.179,2.672,2.728,glass);
        box(s*(L*.5+.081),1.012,0,.047,.651,2.408,stripe,1);
        box(s*(L*.5+.085),2.933,0,.062,.216,1.458,steel);
        for(const m of [-1,1])box(s*(L*.5+.115),1.503,m*1.093,.068,.188,.327,
          s>0?[2.21,2.36,2.55]:[1.94,.127,.069],1);
      }
    }
  }
}

export function commuter(root,b,u,id,lite){
  // The Sobu Line follows the clear strip between the second and third
  // blocks. Keep the train visible above the station without slicing
  // through the backs of the electronics shops on either side.
  const akiba=id==='akiba',z=akiba?63.5:-38,y=akiba?12.45:6.73;
  viaduct(b,z,y,akiba,lite);
  const train=new b.constructor(),count=7,pitch=16.36;
  consist(train,akiba,lite,count,pitch);
  const mesh=train.mesh(u),distance=2*end+count*pitch;
  mesh.name=akiba?'総武線':'山手線';
  mesh.rotation.y=akiba?Math.PI:0;
  root.add(mesh);
  // Wrap only when the last car has cleared the far end of the visible line.
  const step=t=>{
    const x=(t*14.3+end+pitch*.5+3)%distance-end-pitch*.5;
    mesh.position.set(akiba?-x:x,y,z);
  };
  step(0);
  return step;
}
