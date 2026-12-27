// Nagi's second form, 黒冠の甲冑: a close harness worn over a dark arming coat.
//  - cut on her body (trunkOf / limbsOf): the cuirass follows her bust and comes in to her waist, the tassets lie on her
//    hips, every plate of the arm and leg lies on the limb. (It was drawn from numbers of its own as a heavy harness —
//    a shell 5 cm in front of her chest, pauldrons 3 to 4 cm off the arm, a bell of tassets 50 cm across — and in it she
//    read as a broad woman. Her first form is the figure; the armour now keeps it.)
//  - a small cap and two lames on each shoulder, a close bracer, pointed tassets, knee cops that rise to a point
//  - blackened steel, not lacquer: the plates are a dark gunmetal worn through to bright steel along every edge, and the
//    cloth under them is matt black, so each plate reads apart from its neighbour at fighting distance
//  - her own marks: scale-pointed lames (the dragon she becomes), silver edges, a few thin wine-violet grooves of light
import { Atelier, V, ease, grid, plate, refine, outward, trunkOf, limbsOf, shellOf } from './rival_atelier.js';
import { GEAR_GLOW } from './gear_glow.js';
const BUST_K=y=>2.6+2.2*ease(1.19,1.25,y)*(1-ease(1.345,1.395,y));   // (as Tsubaki's cuirass: rival_costumes.js)

const SURF=/*glsl*/`
uniform vec3 C_SKIN,C_BASE,C_LIGHT,C_ACCENT,C_METAL;uniform float uFormGlow;
${GEAR_GLOW}
Surf surface(vec3 p,vec3 N){
 Surf s;s.skin=0.0;s.rim=.82;s.shadow=0.0;s.emis=vec3(0.0);s.spec=.12;s.gloss=56.0;
 float id=vData.x;
 // a plate carries, in vData.w, 0 at its edge and 1 inside it: the edge is where the blackening has worn through
 float wear=1.0-smoothstep(.05,.52,vData.w);
 float tone=.5+.5*sin(p.x*61.0+p.y*47.0+sin(p.z*53.0+p.y*31.0)*1.7);   // slow variation: no two plates quite alike
 if(id<.5){s.base=C_BASE*.62;s.spec=.075;s.gloss=44.0;}
 else if(id<1.5){vec3 dark=mix(C_BASE,C_METAL,.40)*(.90+.16*tone);s.base=mix(dark,C_METAL*.95,wear*.80);s.spec=mix(.18,.50,wear);s.gloss=mix(34.0,80.0,wear);s.rim=1.0;gMetal=mix(.46,.72,wear);gReal=.30;gRough=mix(.60,.26,wear);gCoat=0.0;}
 else if(id<2.5){vec3 steel=mix(C_BASE,C_METAL,.60)*(.92+.12*tone);s.base=mix(steel,C_METAL*1.04,wear*.80);s.spec=mix(.22,.54,wear);s.gloss=mix(38.0,84.0,wear);s.rim=1.0;gMetal=mix(.52,.76,wear);gReal=.30;gRough=mix(.54,.24,wear);gCoat=0.0;}
 else if(id<3.5){s.base=C_METAL;s.spec=.65;s.gloss=96.0;gMetal=.80;gReal=.52;gRough=.17;gCoat=.18;}
 else if(id<4.5){vec3 wine=mix(C_ACCENT,vec3(.75,.025,.23),.30);s.base=mix(wine,C_LIGHT,.06);s.spec=.32;s.gloss=82.0;s.emis=gearGlow(wine,.5*uFormGlow,p,N);gCoat=.4;}
 else if(id<5.5){float weave=cos((p.y+p.x*.35)*1100.0)*(1.0-smoothstep(.5,1.7,fwidth((p.y+p.x*.35)*1100.0)));s.base=mix(C_BASE,C_ACCENT,.16)*(.77+.025*weave);s.spec=.16;s.gloss=56.0;gH=weave*.000018;}
 else {float weave=cos((p.y*1.3+p.x)*1300.0)*(1.0-smoothstep(.5,1.6,fwidth((p.y*1.3+p.x)*1300.0)));s.base=C_BASE*(.50+.03*weave);s.spec=.045;s.gloss=30.0;gH=weave*.00002;}
 return s;
}`;

export function buildObsidianRegalia(rig,pal,bodyGeo){
 const I=rig.index,S2=Math.SQRT1_2,PI=Math.PI;
 const torso=(x,y)=>{const c=ease(1.16,1.30,y),h=1-ease(1.08,1.16,y);return[[I.spine,I.chest,I.hips,0],[(1-c)*(1-h),c,(1-c)*h,0]];};
 const bone=name=>()=>[[I[name],0,0,0],[1,0,0,0]],hip=bone('hips');
 const two=(a,b,f)=>()=>[[I[a],I[b],0,0],[1-f,f,0,0]];
 const k=new Atelier(rig,pal,SURF,{C_SKIN:{value:V(...pal.skin)},C_BASE:{value:V(...pal.suit)},C_LIGHT:{value:V(...pal.white)},C_ACCENT:{value:V(...pal.accent)},C_METAL:{value:V(.60,.61,.68)},uFormGlow:{value:1}},'obsidian-black-crown-harness');
 // (wires are many: four sides and one segment a point are enough at their width)
 const wire=(p,r,closed,sides=4)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q=>V(...q)),closed,'centripetal'),Math.max(8,p.length),r,sides,closed);
 const line=(p,slot,w,r=.0015,closed=false)=>k.add(wire(p,r,closed),slot,w);
 // A sheet (a lame, a shell): `edge` says which of its edges are free and take the wear — 'end' the last row, 'start' the
 // first, 'both', 'all' (the sides too), 'none'.
 const sheet=(rows,cols,point,slot,w,axis,edge='end',frac=.14)=>{
  const g=grid(rows,cols,point),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++){const u=uv.getX(i),v=uv.getY(i),e=(1-v)/frac,st=v/frac,sd=Math.min(u,1-u)/frac;
   uv.setY(i,Math.max(0,Math.min(1,edge==='end'?e:edge==='start'?st:edge==='both'?Math.min(e,st):edge==='all'?Math.min(e,st,sd):1)));}
  k.add(outward(g,axis),slot,w);
 };
 // A plate laid on a curved surface: its outline is drawn flat in two coordinates of that surface, given a bevelled edge
 // and a crowned middle, cut finely, and only then bent on: at(a,b,h) is the point h above (a,b). A bright wire follows its edge.
 const wrap=(outline,at,slot,w,axis,{depth=.008,bulge=.004,lift=0,rim=3,rimR=.0020,passes=2}={})=>{
  const flat=plate(outline.map(q=>[q[0],q[1],0]),depth,bulge),n=outline.length,uv=flat.attributes.uv;
  for(let i=n*3;i<uv.count;i++)uv.setY(i,1);                                // (its underside is not worn bright)
  // (the crown is drawn to a point and rounded afterwards: a flat middle catches the light as a polygon)
  {const f=flat.attributes.position;let cx=0,cy=0;for(let i=n*2;i<n*3;i++){cx+=f.getX(i)/n;cy+=f.getY(i)/n;}for(let i=n*2;i<n*3;i++)f.setXY(i,cx,cy);}
  const g=refine(flat,passes),a=g.attributes.position,gu=g.attributes.uv;
  for(let i=0;i<a.count;i++){
   const v=gu.getY(i),top=a.getZ(i)>depth*.999&&v>.5,h=top?depth+bulge*Math.sin((v-.5)*PI):a.getZ(i);
   const q=at(a.getX(i),a.getY(i),h+lift);a.setXYZ(i,q[0],q[1],q[2]);
  }
  k.add(outward(g,axis),slot,w);
  if(rim){const loop=[];for(let i=0;i<n;i++){const A=outline[i],B=outline[(i+1)%n];for(let j=0;j<4;j++){const t=j/4;loop.push(at(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,lift+depth*.6));}}
   k.add(wire(loop,rimR,true,3),rim,w);}
 };
 const rivet=(p,w)=>k.ball(p,[.0026,.0026,.0016],3,w);

 // ---------------------------------------------------------------- the body of the harness
 // the shell of the harness: her trunk with 6 mm of room (a little more under the bust, where steel does not turn in as
 // sharply as she does), then the yoke over the collar bones and the ring of the neck
 const T=trunkOf(bodyGeo),limb=limbsOf(bodyGeo),shellOfRows=(rows,n)=>shellOf(rows,n).at;
 const profile=[...T.rows([1.085,1.11,1.14,1.17,1.20,1.23,1.26,1.29,1.32,1.35,1.38],y=>[.0055,.004+.006*ease(1.25,1.2,y)*ease(1.12,1.17,y),.006],0,BUST_K).map(r=>r[0]>1.335?[r[0],Math.max(Math.min(r[1],.150),.147-(r[0]-1.34)*.40),r[2],r[3],r[4],r[5]]:r),
  [1.402,.128,.094,.090,0,2.6],[1.424,.112,.076,.078,0,2.6],[1.446,.060,.057,.054,0,2.6]];
 // round the torso: angle a from the front, height y, h above the shell
 const SH=shellOf(profile),torsoAt=SH.at,front=SH.front,back=SH.back;
 const spineAxis=c=>[0,c.y,-.008];
 // The arming coat shows at the waist; the breastplate ends above it in front (in a low point) and runs down the back.
 k.add(outward(grid(8,64,(u,v)=>torsoAt(u*PI*2,1.055+v*.15,-.0015)),spineAxis),6,torso);
 const hem=a=>{const c=Math.max(0,Math.cos(a));return 1.108+.080*Math.pow(c,1.3)-.034*Math.pow(c,14);};
 sheet(36,72,(u,v)=>{const a=u*PI*2,y0=hem(a);return torsoAt(a,y0+(1.446-y0)*v,.0022*(1-v));},1,torso,spineAxis,'start',.05);
 {const p=[];for(let i=0;i<96;i++){const a=i/96*PI*2;p.push(torsoAt(a,hem(a),.0045));}line(p,3,torso,.0018,true);}
 // the gorget stands round her neck, open in a notch under the chin
 const collar=(a,v)=>{const co=Math.cos(a),open=Math.pow(Math.max(0,co),6),r=.049+.015*v+.003*open*v;return[Math.sin(a)*r,1.431+v*(.066-.032*open),co*r*.96-.010];};
 sheet(8,56,(u,v)=>collar((u*2-1)*PI,v),1,torso,c=>[0,c.y,-.010],'end',.22);
 {const p=[];for(let i=0;i<56;i++)p.push(collar((i/56*2-1)*PI,1));line(p,3,torso,.0019,true);}
 for(const s of[-1,1]){
  // a raised plate over each breast, swept from the sternum to the shoulder
  wrap([[s*.011,1.404],[s*.060,1.417],[s*.120,1.390],[s*.145,1.343],[s*.134,1.290],[s*.094,1.262],[s*.046,1.276],[s*.011,1.303]],front,2,torso,spineAxis,{depth:.004,bulge:.0025,lift:.001});
  const groove=[];for(let i=0;i<=14;i++){const t=i/14,x=s*(.020+.105*t),y=1.392+.012*Math.sin(t*PI)-.030*t*t;groove.push(front(x,y,.0078));}line(groove,4,torso,.00095);
  rivet(front(s*.118,1.372,.0068),torso);rivet(front(s*.030,1.300,.0068),torso);
 }
 wrap([[0,1.372],[.017,1.338],[0,1.292],[-.017,1.338]],front,1,torso,spineAxis,{depth:.004,lift:.004,bulge:.003,passes:1});
 k.gem(front(0,1.336,.0125),.0058,4,torso,1.5);
 // one lame closes the waist below the breastplate, coming to a low point
 for(let row=0;row<1;row++){
  const top=1.150,lame=(a,v)=>{const c=Math.max(0,Math.cos(a*.5));return torsoAt(a,top-v*(.046+.020*Math.pow(c,10)),.0028+.0016*v);};
  sheet(6,44,(u,v)=>lame((u*2-1)*1.72,v),row?1:2,torso,spineAxis,'end',.30);
  const p=[];for(let i=0;i<=44;i++)p.push(lame((i/44*2-1)*1.72,1.04));line(p,3,torso,.0015);
 }
 // three small chevrons down the spine
 for(let j=0;j<3;j++){const y=1.372-j*.062;wrap([[-.046,y+.016],[0,y+.034],[.046,y+.016],[.040,y-.012],[0,y-.030],[-.040,y-.012]],back,2,torso,spineAxis,{depth:.004,lift:.0012,rimR:.0012,passes:1});}

 // ---------------------------------------------------------------- the waist and the tassets
 // one belt, on her waist
 {const BELT=T.rows([1.076,1.104],[.0085,.0095,.0085]),bl=shellOfRows(BELT);
  sheet(4,64,(u,v)=>bl(u*PI*2,1.104-.028*v,.0006*v),2,hip,spineAxis,'end',.34);
  const rim=[];for(let i=0;i<64;i++)rim.push(bl(i/64*PI*2,1.0755,.0016));line(rim,3,hip,.0013,true);
  const f=bl(0,1.090,.0045);k.gem([f[0],f[1],f[2]],.0078,4,hip,1.5);
  {const p=[];for(let i=0;i<20;i++){const a=i/20*PI*2;p.push([Math.sin(a)*.012,1.090+Math.cos(a)*.016,f[2]-.002]);}line(p,3,hip,.0016,true);}}
 // what the tassets lie on: her hips as they are, with the room cloth and steel need and a slight flare downward
 // (it was a bell wider than the coat's skirt at every height: 30 cm across at the belt and 50 at its hem)
 const HIP=T.hang([1.07,1.04,1.01,.98,.95,.92,.89,.86,.83,.80,.77,.74,.71,.68],1.07,y=>{const t=(1.07-y)/.39;return[.007+.014*t,.009+.020*t,.009+.012*t];},2.6),hipAt=shellOfRows(HIP,2.6);
 const bell=(a,y,h=0)=>hipAt(a,y,h);
 const on=a0=>(p,q,h)=>bell(a0+p,q,h);
 // a narrow fall of plum silk closes the front between them
 {const fall=(u,v)=>{const w=.040*(1-.55*v*v),y=1.062-v*.270,c=bell(0,y,.0015);return[(u*2-1)*w,y-.026*(1-Math.abs(u*2-1))*v*v,c[2]-.004*Math.cos((u*2-1)*PI*.5)];};
  k.add(outward(grid(14,10,fall),spineAxis),5,hip);
  const edge=[];for(let i=0;i<=14;i++)edge.push(fall(0,i/14));for(let i=1;i<=10;i++)edge.push(fall(i/10,1));for(let i=13;i>=0;i--)edge.push(fall(1,i/14));line(edge,3,hip,.0011);}
 const tail=on(PI);
 wrap([[-.20,1.052],[.20,1.052],[.22,.955],[.12,.860],[0,.805],[-.12,.860],[-.22,.955]],tail,2,hip,spineAxis,{depth:.004,bulge:.003,lift:.004});
 for(const s of[-1,1]){
  const side=s>0?'L':'R',thigh=bone('thigh'+side),seat=two('hips','thigh'+side,.34);
  // two pointed tassets a side — over the thigh, and over the hip toward the back — each a single plate that goes with the leg
  for(const[a0,w,len,lower]of[[s*.50,.24,.760,thigh],[s*1.72,.34,.735,seat]]){
   const at=on(a0),m=(1.0+len)/2;
   wrap([[-w,1.050],[w,1.050],[w*1.10,1.050-(1.050-len)*.36],[w*.70,1.050-(1.050-len)*.74],[0,len],[-w*.70,1.050-(1.050-len)*.74],[-w*1.10,1.050-(1.050-len)*.36]],at,1,lower,spineAxis,{depth:.004,bulge:.003,lift:.0045});
   if(lower===thigh)line([at(0,1.01,.0105),at(0,m,.0115),at(0,len+.045,.0105)],4,lower,.001);
   rivet(at(-w*.70,1.030,.0090),lower);rivet(at(w*.70,1.030,.0090),lower);
  }
  // A pair of clean, pointed overskirts replaces the straight trouser outline.
  // Plum silk peeks through the front opening and below the black outer fold.
  // The split leaves the advancing leg free, while a small thigh influence
  // lets the front edges follow a lunge without dragging the rear mantle.
  const silkWeight=(px,py,pz)=>{const f=ease(.95,.66,py)*ease(-.03,.13,pz)*.26;return[[I.hips,I['thigh'+side],0,0],[1-f,f,0,0]];};
  for(const lining of[true,false]){
   const start=lining?.60:.77,span=lining?2.16:1.91;
   const cloth=(u,v)=>{const a=s*(start+u*span),fold=Math.cos(u*Math.PI*6)*(.002+.008*v),
    len=.27+.15*u+.055*Math.sin(u*Math.PI)+(lining?.040:0),tip=.036*Math.pow(Math.max(0,1-Math.abs(u-.50)/.26),2),
    y=1.025-v*(len+tip),c=bell(a,Math.max(.68,y),.0012+fold-(lining?.003:0)+.012*Math.max(0,.68-y)/.2);
    return[c[0],y,c[2]];};
   k.add(grid(32,42,cloth),lining?5:0,silkWeight);
   if(!lining){const hem=[];for(let i=0;i<=42;i++)hem.push(cloth(i/42,1));line(hem,3,silkWeight,.0010);
    const front=[];for(let i=0;i<=20;i++)front.push(cloth(0,i/20));line(front,3,silkWeight,.0011);}
  }
  // ---------------------------------------------------------------- the shoulder and the arm
  const S=rig.baseBind[I['uarm'+side]],arm=bone('uarm'+side),farm=bone('farm'+side),big=s>0;
  // along the arm from the shoulder (t), at radius r, angle phi round it: 0 is up and out, +PI/2 the front
  const ap=(t,r,phi)=>[S.x+s*S2*(t+Math.cos(phi)*r),S.y-S2*t+S2*Math.cos(phi)*r,S.z+Math.sin(phi)*r];
  const armAxis=c=>{const t=((c.x-S.x)*s*S2-(c.y-S.y)*S2);return[S.x+s*S2*t,S.y-S2*t,S.z];};
  // A small cap on the shoulder and two lames down the arm from under it, each ending in a point like a scale: all of it
  // lies on the arm (the cap stood 4 cm off the shoulder and the lames 3 cm off the arm, a second plate over the left cap).
  // The cap goes half with the collar bone, so that an arm raised overhead does not turn it into her neck.
  const A=limb.arm(s,S),aR=limb.armR,capW=two('clav'+side,'uarm'+side,.45);
  const cap=(u,v)=>{const t=-.030+v*.092,phi=(u*2-1)*1.75;return A(t,phi,.0075*Math.sin(Math.min(1,v*1.4)*PI*.5)+.0035*(1-v));};
  sheet(12,40,cap,1,capW,armAxis,'all',.10);
  {const p=[];for(let i=0;i<=40;i++)p.push(cap(i/40,1));line(p,3,capW,.0016);}
  {const p=[];for(let i=0;i<=20;i++){const t=-.020+i/20*.072;p.push(A(t,0,.0105));}line(p,2,capW,.0024);}
  for(let j=0;j<2;j++){
   const t0=.050+j*.040,span=1.70-j*.14,w=j===0?two('clav'+side,'uarm'+side,.72):arm;
   const lame=(u,v)=>{const phi=(u*2-1)*span,pt=.028*Math.pow(Math.cos(phi/span*PI*.5),2.2);return A(t0+v*(.050+pt),phi,.0050-j*.0012+.0020*v);};
   sheet(8,36,lame,j===1?2:1,w,armAxis,'end',.20);
   const p=[];for(let i=0;i<=36;i++)p.push(lame(i/36,1.02));line(p,3,w,.0015);
   if(j===0){const g=[];for(let i=0;i<=16;i++){const phi=(i/16*2-1)*span*.62;g.push(A(t0+.026,phi,.0072));}line(g,4,w,.00095);}
  }
  // the elbow cop, and the bracer with a low turned cuff
  sheet(8,24,(u,v)=>{const q=(u*2-1)*1.25;return A(.224+v*.070,-PI/2+q,.0040+.0050*Math.sin(v*PI)*Math.cos(q*.8));},2,farm,armAxis,'all',.2);
  const vr=t=>aR(t)+.0035;
  sheet(10,36,(u,v)=>{const t=.288+v*.170;return A(t,u*PI*2,.0035);},1,farm,armAxis,'both',.07);
  for(const t of[.290,.456]){const p=[];for(let i=0;i<36;i++)p.push(A(t,i/36*PI*2,.0045));line(p,3,farm,.0014,true);}
  const cuff=(u,v)=>A(.284+v*.034,u*PI*2,.0072-.0034*v);
  sheet(6,36,cuff,2,farm,armAxis,'start',.3);
  {const p=[];for(let i=0;i<36;i++)p.push(cuff(i/36,0));line(p,3,farm,.0016,true);}
  // two blades over the back of the forearm, the shorter lying on the longer; the longer ends in a point over the hand
  const fore=(c,t,h)=>ap(t,vr(t)+.0015+h,PI*.5-.25+c/.04);
  wrap([[-.026,.300],[.026,.300],[.029,.360],[.017,.432],[0,.462],[-.017,.432],[-.029,.360]],fore,2,farm,armAxis,{depth:.0035,bulge:.002,passes:1});
  wrap([[-.021,.294],[.021,.294],[.023,.334],[0,.386],[-.023,.334]],fore,1,farm,armAxis,{depth:.0035,lift:.004,bulge:.002,passes:1});
  // ---------------------------------------------------------------- the leg
  const thighB=bone('thigh'+side),shinB=bone('shin'+side),tx=s*.089,legAxis=c=>[tx,c.y,.004];
  // every plate of the leg lies on the leg (limbsOf): a cuisse over the front of the thigh, a knee cop that rises to a
  // point above the knee, a greave down the shin
  const Lg=limb.leg(s);
  wrap([[-.044,.846],[.044,.846],[.047,.74],[.028,.622],[0,.592],[-.028,.622],[-.047,.74]],Lg,1,thighB,legAxis,{depth:.004,bulge:.0025,lift:.0018});
  line([Lg(0,.826,.0078),Lg(0,.72,.0080),Lg(0,.615,.0072)],2,thighB,.0020);
  const kneeW=(x,y)=>{const f=.7*ease(.525,.60,y);return[[I['shin'+side],I['thigh'+side],0,0],[1-f,f,0,0]];};
  wrap([[-.034,.556],[0,.608],[.034,.556],[.039,.502],[.025,.460],[0,.446],[-.025,.460],[-.039,.502]],Lg,2,kneeW,legAxis,{depth:.005,bulge:.003,lift:.0018});
  line([Lg(0,.592,.0090),Lg(0,.52,.0102),Lg(0,.458,.0086)],3,kneeW,.0013);
  wrap([[-.030,.452],[0,.432],[.030,.452],[.029,.33],[.020,.20],[0,.165],[-.020,.20],[-.029,.33]],Lg,1,shinB,legAxis,{depth:.004,bulge:.0025,lift:.0018});
  line([Lg(0,.420,.0080),Lg(0,.31,.0080),Lg(0,.185,.0072)],2,shinB,.0022);
 }
 const layer=k.finish();layer.mesh.visible=false;layer.mesh.userData.costumePhaseRange=[1,2];
 layer.mesh.userData.nagiHarness={fitted:true,wornEdges:true,layeredPauldrons:true,pointedKneeCops:true,layeredSilk:'black-and-grape',accent:'thin-wine-violet-grooves'};return[layer];
}
