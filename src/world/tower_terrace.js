// Tokyo Tower. The four-foot lattice from stage_tower.js now stands across
// a small park from the ring. Its tilted legs, suspended lantern and decks
// can all be seen from the pavement, even when the camera is behind Kaguya.
const {sin,cos,PI}=Math, TAU=2*PI;
const lacquer=[.84,.091,.056], oxide=[.46,.056,.072], steel=[.094,.106,.154],
      ink=[.046,.057,.11], silver=[.5,.524,.625], brass=[.698,.385,.175],
      bone=[.98,.91,.81], flare=[2.12,.364,.117], vermilion=[1.3,.207,.065],
      warm=[1.48,.768,.403], pearl=[1.34,1.22,1.075], teal=[.197,.849,1.251];
const spot=(a,r,y)=>[r*sin(a),y,r*cos(a)];
const W=y=>2.6+41.4*Math.exp(-y/75);
const LEG=y=>9.5-y*.06;
const mid=(a,b)=>a.map((v,i)=>(v+b[i])*.5);
const SCALE=.19,Z=39;

function steelwork(b,lite){
  // Measurements below stay in the original tower's 333 m coordinate space.
  const P=(x,y,z)=>[x*SCALE,y*SCALE,Z+z*SCALE];
  const box=(x,y,z,w,h,d,c,m=0,top=1)=>b.block(...P(x,y,z),w*SCALE,h*SCALE,d*SCALE,c,m,0,top);
  const strut=(p,q,w,col,emit=0)=>b.rod(p,q,w*SCALE,col,emit,4);
  const lv=[0,6.5,13,19.5,26,33,40,47];
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const footX=sx*(W(0)-LEG(0)*.5),footZ=sz*(W(0)-LEG(0)*.5);
    box(footX,1.3,footZ,15.5,2.83,15.5,steel,0,.894);
    box(footX,2.74,footZ,14,.235,14,warm,1);
    box(footX,3.298,footZ,13.86,.866,13.86,ink);
    for(let k of [-1,1]){
      box(footX+5.33*k,3.981,footZ,1.04,.55,9.871,vermilion,1);
      box(footX,3.981,footZ+5.33*k,9.5,.55,1.04,pearl,1);
    }
    const corner=(y,i,j)=>P(sx*(W(y)-LEG(y)*(1-i)),y,sz*(W(y)-LEG(y)*(1-j)));
    const ring=y=>[corner(y,0,0),corner(y,1,0),corner(y,1,1),corner(y,0,1)];
    for(let k=0;k<lv.length-1;k++){
      const A=ring(lv[k]),B=ring(lv[k+1]);
      for(let j=0;j<4;j++){
        const r=(j+1)%4;
        strut(A[j],B[j],.785-k*.031,j===0?oxide:j===2?flare:vermilion,j?1:0);
        strut(B[j],B[r],.365,lacquer);
        if(lite&&j<2)continue;
        const joint=mid(B[j],B[r]);
        strut(A[j],joint,.197,vermilion,1);
        strut(A[r],joint,.219,lacquer);
        if(!lite)strut(mid(A[j],A[r]),joint,.132,oxide);
      }
      if(k%2===1)strut(mid(A[0],B[0]),B[0],.64,warm,1);
    }
  }

  // Double arch ribs, with a bevel of light facing down and a second line of
  // darker struts behind them. The first floor joins all four arches.
  for(let side=0;side<4;side++){
    const rot=side*PI/2;
    const Q=(x,y,z)=>P(cos(rot)*x+sin(rot)*z,y,cos(rot)*z-sin(rot)*x);
    const A=(x,y,offset=0)=>Q(x,y,-W(y)+offset);
    const ua=W(24)-LEG(24)+.6, span=W(40)-LEG(40),n=lite?10:18;
    for(let inset of (lite?[0]:[0,2.2])){
      const arc=(i,rise=0)=>{const t=i/n;return A(ua*(t*2-1),24+15.4*Math.pow(sin(PI*t),.75)+rise,inset)};
      for(let k=0;k<n;k++){
        strut(arc(k),arc(k+1),.616,vermilion,1);
        if(!inset)strut(arc(k,-.76),arc(k+1,-.76),.125,warm,1);
        if(k!==0 && k!==n/2)strut(arc(k),A(ua*(2*k/n-1),40,inset),.163,oxide);
      }
      for(let i=0;i<10;i++){
        const x=span*(i*.2-1),y=x+.2*span;
        strut(A(x,40,inset),A(y,40,inset),.496,flare,1);
        strut(A(x,47,inset),A(y,47,inset),.48,vermilion,1);
        strut(A(x,40,inset),A(x,47,inset),.322,oxide);
        strut(A(i%2?x:y,40,inset),A(i%2?y:x,47,inset),.247,lacquer);
      }
    }
  }
  // Elevator rail, maintenance landings and the taper above the girder.
  box(0,79,0,6.5,158,6.5,steel,-1);
  for(let s of [-1,1]){
    box(s*2.77,60,-3.377,.329,120,.4,warm,1);
    box(s*1.31,60,-3.377,.201,120,.4,steel);
  }
  for(let lo=47,step=0;lo<250;step++){
    const hi=Math.min(250,lo+Math.max(8,2*W(lo)*.41));
    const cap=y=>[P(-W(y),y,-W(y)),P(W(y),y,-W(y)),P(W(y),y,W(y)),P(-W(y),y,W(y))];
    const A=cap(lo),B=cap(hi),t=.332+W(lo)*.025;
    const pale=lo>62&&Math.floor((lo-62)/31)%2===1;
    const edge=pale?pearl:flare,midTone=pale?bone:vermilion;
    for(let j=0;j<4;j++){
      const n=(j+1)%4;
      strut(A[j],B[j],t*1.5,edge,1);
      strut(B[j],B[n],t*.733,midTone,1);
      if(lite && j===2)continue;
      if(W(lo)>9){
        const f=mid(B[j],B[n]);
        strut(A[j],f,t*.58,midTone,1);
        strut(A[n],f,t*.56,pale?silver:oxide);
        strut(mid(A[j],A[n]),f,t*.377,midTone,1);
      }else{
        strut(A[j],B[n],t*.651,midTone,1);
        strut(A[n],B[j],t*.561,pale?silver:oxide);
      }
    }
    if(!lite && step%2===1)box(0,hi,0,2*W(hi)+.45,.8,2*W(hi)+.45,oxide);
    lo=hi;
  }
  for(let [y,w,h] of [[120,W(120)+5,11],[223,W(223)+3,7]]){
    const d=w*2;
    box(0,y-1.08,0,d*.93,2.14,d*.93,steel,0,1.089);
    box(0,y+h*.5,0,d,h,d,ink);
    box(0,y+h*.52,0,d+.174,h*.65,d+.174,warm,-5);
    for(let s of [-1,1]){
      box(0,y+h*(.5+.46*s),0,d+.94,.63,d+.94,pearl,1);
      box(0,y+h*(.5+.36*s),0,d+.83,.323,d+.83,vermilion,1);
      if(!lite)for(let i=-5;i<=5;i++){
        box(i*d*.096,y+h*.5,s*w,.271,h,.644,lacquer);
        box(s*w,y+h*.5,i*d*.096,.644,h,.271,lacquer);
      }
    }
    box(0,y+h+1.23,0,d*.9,2.28,d*.9,steel,0,.76);
    box(0,y-.322,0,d*1.042,.407,d*1.042,teal,1);
    for(let j=-2;j<=2;j++)strut(P(j*.333*w,y-6.92,-W(y-6.92)),P(j*.468*w,y-1.11,-w*.494),.31,vermilion,1);
  }
  for(let i=0;i<10;i++){
    b.rod(P(0,250+8.3*i,0),P(0,250+8.3*(i+1),0),.551-i*.048,i%2?pearl:flare,1,8,.51-i*.048);
    if(i<5)box(0,251+8.3*i,0,6.1-i*.476,.779,6.1-i*.476,oxide);
  }
  box(0,333,0,1.48,2.22,1.48,flare,2);

  // Recessed glass lift lobby. A pair of polished fins behind the
  // gimbals leads down to the revolving doors and the four entry steps.
  for(let i=0;i<4;i++)box(0,.32+.58*i,-13.34+1.034*i,39-2*i,.65,19,steel);
  box(0,6.66,-7.57,29.92,9.01,11.33,ink);
  box(0,11.378,-9.61,32.32,.879,14.798,steel);
  box(0,11.031,-9.61,32.726,.236,15.11,warm,1);
  box(0,11.91,-10.413,33.06,.32,14.174,silver);
  box(0,6.198,-13.327,9.57,7.93,.423,steel,-1);
  for(const side of [-1,1]){
    box(9.996*side,6.672,-13.299,8.34,6.17,.517,warm,-5);
    box(5.237*side,6.672,-13.48,.318,8.35,.52,pearl,1);
    box(1.429*side,6.475,-13.659,.106,3.874,.168,brass);
    if(!lite)for(let i=0;i<5;i++)box((6.89+1.686*i)*side,6.553,-13.851,.187,7.56,.687,oxide);
    strut(P(10.532*side,11.837,-7.727),P(2.369*side,18.16,-3.158),.375,brass);
    strut(P(11.767*side,11.837,-7.727),P(3.171*side,18.16,-3.158),.157,vermilion,1);
  }
  box(0,6.125,-13.61,.19,7.973,.15,silver);
}

// Visitors' rotunda, above the lift doors. The gimbals surround the captured
// sun from the old stage. One moving draw carries all three luminous tracks.
function heliostat(root,b,u,lite){
  const y=4.418,z=Z-5.74,n=lite?16:32;
  const rotor=new b.constructor(),c=[0,y,z];
  for(const s of [-1,1]){
    b.rod([s*3.72,7.595,z+.41],[s*1.13,y+.81,z],.089,steel,0,5);
    b.rod([s*3.72,7.595,z+.28],[s*1.13,y+.81,z-.131],.029,warm,1,4);
    b.rod([s*1.128,y-.78,z],[s*1.31,1.977,z+.47],.091,steel,0,5);
  }
  b.hoop(c,1.54,.104,ink,0,0,0,TAU,n,0);
  b.hoop([0,y,z-.077],1.57,.036,flare,0,0,0,TAU,n,1);
  for(let j=0;j<12;j++){
    b.hoop([0,y,z-.098],1.505,.034,pearl,0,0,j*PI/6,.107,1,1);
  }
  for(let i=0;i<3;i++){
    const R=.799+.205*i;
    rotor.hoop([0,0,0],R,.045,i===0?flare:i===1?brass:teal,i*.927,i*.887,0,TAU,n,i===1?0:1);
    for(let j=0;j<6;j++){
      rotor.hoop([0,0,0],R,.065,i===2?pearl:warm,i*.927,i*.887,j*PI/3,.197,1,1);
    }
  }
  for(let i=0;i<10;i++){
    const a=k=>PI*(k*.1-.5);
    b.rod([0,y+.559*sin(a(i)),z],[0,y+.559*sin(a(i+1)),z],Math.max(.002,.559*cos(a(i))),i>5?warm:flare,1,14,Math.max(.002,.559*cos(a(i+1))));
  }
  const m=rotor.mesh(u);
  m.name='tower-gimbals';m.position.set(...c);root.add(m);
  return t=>m.rotation.set(.22+.54*sin(.469*t),.478*t,.33*t);
}

// A folded ribbon runs above the arcades. The opening turns up towards
// each end, like an eave. Separate soffit and fascia keep the underside legible.
function arcade(b,az,radius,span,lite){
  const n=lite?12:24;
  const P=(i,r=0,h=0)=>{
    const f=i/n*2-1;
    return spot(az+span*f,radius+r,4.75+1.195*f*f*f*f+.068*r*r-.103*r+h);
  };
  const course=(i,r0,h0,r1,h1,col,m=0)=>{
    b.face([P(i,r0,h0),P(i+1,r0,h0),P(i+1,r1,h1),P(i,r1,h1)],col,m);
  };
  for(let i=0;i<n;i++){
    course(i,-2.61,.312,2.42,.312,steel);
    course(i,-2.61,0,-1.827,-.126,silver);
    course(i,-1.827,-.126,-1.558,-.126,warm,1);
    course(i,-1.558,-.126,2.42,-.053,steel);
    course(i,-2.61,.319,-2.61,.201,bone);
    course(i,-2.61,.201,-2.61,.036,ink);
    course(i,-2.61,.036,-2.61,-.06,pearl,1);
    course(i,2.42,-.053,2.42,.312,ink);
    if(i%3===0){
      const t=az+span*(i/n*2-1);
      b.rod(spot(t,radius,.17),P(i,0,-.111),.117,steel,0,6,.179);
      b.rod(spot(t,radius,2.92),P(i,-1.51,-.121),.083,silver,0,4,.055);
      b.rod(spot(t,radius-.137,.346),P(i,-.151,-.338),.033,teal,1,4);
      if(!lite){
        b.rod(P(i,-2.328,-.106),P(i,.5,-.118),.052,brass,0,4);
        b.rod(P(i,1,-.097),P(i,1,-.538),.022,ink,0,3);
        b.rod(P(i,1,-.531),P(i,1,-1.119),.204,flare,-6,7);
      }
    }
    const a=az+span*(i/n*2-1),v=a+2*span/n;
    const deck=(offset,y,c,m)=>b.face([spot(a,radius+offset,y),spot(v,radius+offset,y),spot(v,radius+2.41,y),spot(a,radius+2.41,y)],c,m);
    deck(-2.93,.167,steel,0);
    b.face([spot(a,radius-2.93,.03),spot(v,radius-2.93,.03),spot(v,radius-2.93,.167),spot(a,radius-2.93,.167)],brass,0);
    if(i%3!==0)b.rod(spot(a,radius-2.939,.127),spot(v,radius-2.939,.127),.021,warm,1,3);
  }
}

function promenade(b,lite){
  // The original plaza had four open paths, lit rail studs, benches and
  // recessed floodlights. Keep the open axes for the bird's silhouette.
  for(let j=0;j<4;j++){
    const a=j*PI/2,side=j%2?teal:warm,n=lite?14:24;
    const point=(k,r,y)=>spot(a+.161+(PI/2-.322)*k/n,r,y);
    for(let i=0;i<n;i++){
      const band=(r,y,R,h,col,m=0)=>b.face([point(i,r,y),point(i+1,r,y),point(i+1,R,h),point(i,R,h)],col,m);
      band(26.5,.011,26.5,.302,steel);
      band(26.5,.302,26.91,.302,silver);
      band(26.5,.153,26.47,.219,side,1);
      band(26.67,.963,26.679,1.068,ink);
      band(26.652,.977,26.656,1.011,pearl,1);
      if(!lite)band(26.73,.636,26.73,.673,brass);
      if(i%2===0){
        b.rod(point(i,26.73,.301),point(i,26.71,1.114),.047,silver,0,4);
        b.rod(point(i,26.71,1.04),point(i,26.71,1.168),.073,side,1,6);
      }
    }
    const paved=(r,z,y)=>spot(a+z,r,y);
    for(const s of [-1,1]){
      const path=(r,y)=>paved(r,s*.071,y);
      b.rod(path(24.81,.029),path(29.35,.029),.026,brass,0,4);
      for(let k=0;k<4;k++){
        const r=25.648+k*1.11;
        b.rod(path(r,.035),path(r+.315,.035),.05,warm,1,4);
      }
    }
    for(let angle of [a+.298,a+1.253]){
      const Q=(x,r,y)=>[r*sin(angle)+x*cos(angle),y,r*cos(angle)-x*sin(angle)];
      for(let k=0;k<4;k++)b.block(...Q(0, .108*k+26.01,.441),2.319,.097,.089,brass,0,angle);
      for(let k of [-1,1])b.block(...Q(k*.867,26.197,.226),.119,.41,.39,steel,0,angle);
    }
  }
}

export function towerTerrace(root,b,u,id,lite){
  if(id!=='tower')return;
  steelwork(b,lite);
  promenade(b,lite);
  for(let a of [1.021,-1.07,2.316,-2.649]){
    arcade(b,a,33.23,lite?.284:.313,lite);
  }
  return heliostat(root,b,u,lite);
}
