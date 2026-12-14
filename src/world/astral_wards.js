import {bayPavilion} from './bay_pavilion.js';
// District-specific construction. The local x axis runs round the arena and -z faces the player.
const {sin,cos,PI}=Math,tau=PI*2;
const metal=[.081,.09,.149],blue=[.079,.147,.277],ash=[.268,.244,.323],silver=[.484,.521,.632],white=[1.01,1.16,1.42],cyan=[.147,.87,1.56],ice=[.287,.47,1.28],gold=[1.68,.873,.337],rose=[1.41,.24,.481],black=[.032,.031,.087],red=[.565,.091,.13],peach=[1.31,.767,.52];
const scale=(c,t)=>c.map(k=>k*t);
const radial=(a,r,y)=>[r*sin(a),y,r*cos(a)];
function site(b,a,r,y0=0,s=1){
 const P=(x,y,z=0)=>[sin(a)*(r+z*s)+cos(a)*x*s,y0+y*s,cos(a)*(r+z*s)-sin(a)*x*s];
 const slab=(x,y,z,w,h,d,c,m=0,k=1)=>b.block(...P(x,y,z),w*s,h*s,d*s,c,m,a,k);
 const rod=(A,B,d,c,e=0,n=4,t=d)=>b.rod(P(...A),P(...B),d*s,c,e,n,t*s);
 const panel=(x,y,z,w,h,c,m=1)=>b.face([P(x+w/2,y-h/2,z),P(x-w/2,y-h/2,z),P(x-w/2,y+h/2,z),P(x+w/2,y+h/2,z)],c,m);
 return {P,slab,rod,panel};
}
// A sweeping facade on a reinforced concrete core. The curved mullions
// continue through the sign's service levels and return to the street below.
function lanternTower(b,a,r,w,h,colour,k,lite){
 const {P,slab,rod}=site(b,a,r);
 const N=lite?9:15;
 const arc=(i,y,off=0)=>{const t=(i/N-.5)*2.24;return P(sin(t)*(.54*w+off),y,w*.52-cos(t)*(.54*w+off));};
 slab(0,h*.49,w*.688,w*.895,h*.98,w*.77,blue,-1);
 const band=(y,v,c,m=0,f=0)=>{
   for(let i=0;i<N;i++){
     b.face([arc(i,y,f),arc(i+1,y,f),arc(i+1,v,f),arc(i,v,f)],c,m,[1-i/N,0,1-(i+1)/N,0,1-(i+1)/N,1,1-i/N,1]);
   }
 };
 band(.08,h,blue,-1);band(3.94,4.52,metal,0,.28);
 const top=Math.min(h*.77,w*.89+4.6);
 band(4.53,top,colour,-10-k%4,.24);band(top,top+.28,metal,0,.29);
 band(4.32,4.4,white,1,.336);band(top+.19,top+.26,colour,1,.31);
 for(let i=0;i<=N;i++){
  b.rod(arc(i,top+.26,.055),arc(i,h,.055),.071,ash,0,4);
  b.rod(arc(i,.03,.1),arc(i,3.98,.1),.094,ash,0,4);
 }
 for(let v=top+.38;v<h;v+=3.78){
  band(v,v+.126,silver,0,.12);
  if(!lite)band(v-.111,v-.057,colour,1,.15);
 }
 band(h,h+.31,colour,1,.13);
 slab(0,h+1,w*.57,w*.55,2.04,w*.42,metal);
 for(let j=-1;j<=1;j++){
  rod([.18*w*j,h,.54*w],[.18*w*j,h+5+j,.54*w],.071,ash);
  rod([.18*w*j,h+5+j,.54*w],[.18*w*j,h+5.24+j,.54*w],.102,rose,2);
 }
}
function storefront(b,a,r,width,light,k,lite){
 const {P,slab,panel,rod}=site(b,a,r);
 slab(0,.095,-1.53,width,.19,3.45,ash);
 slab(0,3.62,-.645,width,.61,1.698,metal);
 slab(0,3.174,-.79,width*.98,.096,1.737,light,1);
 slab(0,3.81,-1.521,width,.339,.09,scale(light,.37),1);
 slab(0,3.992,-1.569,width,.058,.045,light,1);
 const panes=width>9?6:4,dx=(width-.56)/panes;
 for(let j=0;j<panes;j++){
   let x=(j+.5-panes/2)*dx;
   const door=j===1||j===2;
   panel(x,1.679,-.225,dx,2.85,door?blue:scale(k%2?peach:light,.764),-4);
   slab(x-dx/2,1.654,-.285,.101,3.25,.12,ash);
   if(door)slab(x+dx*(j===1?.405:-.405),1.39,-.36,.054,.55,.04,gold);
   else if(!lite)slab(x,.347,-.348,dx,.345,.316,metal);
   if(k%3===1){
     b.face([P(x-dx/2,3.55,-1.562),P(x+dx/2,3.55,-1.562),P(x+dx/2,3.028,-2.179),P(x-dx/2,3.028,-2.179)],j%2?light:white,1);
     panel(x,2.91,-2.177,dx,.24,j%2?light:white,1);
   }
 }
 const signX=width*.334;
 if(k%3!==1){
   slab(signX,1.242,-1.33,1.23,2.165,.76,metal);
   panel(signX,1.524,-1.72,1.068,1.3,light,-4);
   panel(signX,.582,-1.72,.93,.28,black);
   panel(signX+.382,.96,-1.742,.27,.12,gold);
 }
 slab(0,2.62,-.34,width,.106,.162,metal);
 if(!lite){
   for(const j of [-1,1]){
    const x=(width*.5-.173)*j;
    slab(x,1.96,-.4,.28,3.86,.77,ash);slab(x,1.731,-.83,.038,2.55,.025,light,1);
    if(k%3===0)panel(.82*x,2.085,-1.7,.732,1.893,scale(light,.72),-3);
   }
   for(let i=0;i<12;i++)panel((i-5.5)*width*.067,3.796,-1.58,.084+(i%3)*.033,.198,white,1);
 }
}
// The rails, switches and waiting lights stay fixed, the carriages share one
// rotating coordinate frame so that the couplers follow the radius exactly.
export function railway(root,b,u,r,height,accent,lite,rate=.224){
 const n=100,L=2*r*Math.tan(PI/n);
 for(let i=0;i<n;i++){
   const a=tau*(i+.5)/n;
   const {slab,rod}=site(b,a,r,height);
   slab(0,-.21,0,L*1.045,.385,2.17,metal);
   slab(0,-.054,-1.118,L*1.045,.071,.09,accent,1);
   slab(0,-.405,0,.18,.172,2.34,ash);
   if(!lite)slab(0,-.37,-.82,L*1.03,.18,.13,silver);
   if(i%10===3){
     rod([0,-height,.27],[0,-1.823,.27],.602,ash,0,6,.482);
     for(const j of [-1,1]){
       rod([0,-2.45,.27],[j*2.17,-.473,.27],.31,ash);
       rod([j*.47,-2.43,-.067],[j*2.55,-.51,-.067],.049,accent,1);
       slab(j*1.23,-.51,0,2.482,.245,2.45,metal);
     }
   }
 }
 const train=new b.constructor();
 for(let set=0;set<2;set++)for(let i=-2;i<=2;i++){
   const a=i*4.503/r+set*PI;
   const {slab,panel,rod}=site(train,a,r,height);
   slab(0,.896,0,4.35,1.405,1.815,silver);
   slab(0,1.655,0,4.22,.19,1.81,white,0,.83);
   slab(0,1.801,.1,2.73,.177,1.24,ash);
   slab(0,.18,0,4.13,.216,1.565,metal);
   for(let s of [-1,1]){
     slab(0,1.068,s*.91,4.38,.86,.034,black);
     slab(0,.467,s*.924,4.35,.173,.068,set?cyan:accent,1);
     for(let l=-2;l<=2;l++){
       const x=.814*l;
       const c=l===0?scale(white,.35):l%2?[.91,.695,.453]:[1.06,.96,.78];
       panel(x,1.11,s*.942,l===0?.49:.71,.53,c,3);
       if(l===0)slab(0,.951,s*.954,.044,1.31,.023,metal);
     }
     for(let x of [-1.457,1.457]){
       slab(x,.143,s*.704,.618,.238,.283,black);
       slab(x,1.893,s*.312,.463,.082,.441,metal);
       slab(x,1.172,s*.954,.031,.562,.028,metal);
     }
     if(Math.abs(i)===2){
       const d=Math.sign(i);
       rod([2.142*d,.54,s*.68],[2.244*d,.54,s*.68],.11,d>0?white:rose,1,6,.062);
       if(s<0)slab(d*2.169,1.122,0,.079,.626,1.632,blue);
       slab(d*2.201,1.147,.375*s,.084,.521,.678,black);
     }
   }
 }
 const cars=train.mesh(u);root.add(cars);
 return time=>{cars.rotation.y=(time*rate-.5)%tau;};
}
// Two streets cross at 45° to the long walk. Each shop faces traffic,
// with its projecting directory perpendicular to the facade. Keep all
// eight flanks below the landmark signs, tapering into the distance.
function shibuyaStreets(b,letters,lite){
 const inks=[ice,peach,rose,cyan,gold],names=['書店','音楽','映像','ヒカリ','ルナ'];
 for(let arm=0;arm<4;arm++){
   const avenue=(arm+.5)*PI/2;
   for(const side of [-1,1]){
     const a=avenue+side*PI/2;
     const {slab,panel,rod}=site(b,a,12.46);
     for(let j=0;j<(lite?3:5);j++){
       const k=(j*3+arm*2+(side>0?1:0))%5,w=8.26;
       const x=-side*(35.26+j*8.9),h=6.68+1.49*k+.6*j;
       slab(x,h/2,3.8,w,h,7.59,k%2?metal:blue,-1);
       slab(x,h+.48,3.62,w*.51,1.21,2.41,metal);
       slab(x,h+.2,-.12,w+.33,.213,.33,silver);
       for(let y=3.31;y<h;y+=2.91){
          slab(x,y,-.18,w,.24,.39,ash);
          if(!lite)slab(x,y-.16,-.27,w,.056,.22,inks[k],.47);
       }
       panel(x,1.39,-.057,w-.46,2.69,scale(inks[(k+2)%5],.58),-4);
       slab(x,3.03,-.36,w-.15,.29,.75,inks[k],.84);
       if(lite&&j>0)continue;
       // The visible side of the hanging blade faces the intersection.
       const end=x+side*(w/2-.35),sign=site(b,avenue,Math.abs(end));
       slab(end,5.63,-.76,.226,5.62,1.47,black);
       sign.panel(side*11.7,5.63,-.124,1.33,5.39,scale(inks[k],.48));
       letters(b,sign.P,names[k],side*11.7,6.72,.884,-.186);
       if(j%2===0){
         const post=end+side*1.17;
         rod([post,0,-2.35],[post,5.7,-2.35],.078,ash);
         rod([post,5.65,-2.35],[post,6.2,-3.64],.07,silver);
         slab(post,6.17,-4.05,.32,.14,.97,white,1);
       }
     }
   }
 }
 for(const side of [-1,1]){
   const a=side*PI/2;
   const {slab,panel}=site(b,a,36.8);
   slab(0,5.87,4.13,13.63,11.74,8.26,metal,-1);
   for(let y=3.4;y<11.7;y+=2.71){
     slab(0,y,-.28,13.62,.26,.58,ash);
     slab(0,y-.18,-.49,13.6,.058,.12,peach,.76);
   }
   panel(0,5.1,-.074,8.2,2.29,scale(ice,.52),-4);
   storefront(b,a,36.8,13.61,side<0?gold:ice,4,lite);
 }
}
export function metropolis(b,id,rng,letters,lite){
 const tech=id==='akiba',park=id==='tower',scramble=id==='stage1';
 if(scramble)shibuyaStreets(b,letters,lite);
 const count=tech?24:20;
 // Pocket plazas leave a line of sight between the LED buildings. Keep
 // each facade and all its attached signs, roof furniture and wiring together.
 const plazas=tech?[4,9,11,12,13,14,18,19]:park?[2,7,12,17]:[1,2,3,7,8,9,11,12,13,17,18,19];
 const inks=tech?[cyan,rose,ice,[1.01,.29,1.65],peach]:park?[gold,peach,cyan]:[rose,gold,[1.12,.737,1.44],cyan,ice];
 const signs=tech?['基板','真空管','無線','模型','電脳','音響','回路','映像']:['ルナ','ミライ','月光','ヒカリ','レトロ','サクラ','オト','アステル'];
 for(let i=0;i<count;i++){
   const a=i*tau/count;
   // Streets have vanishing points. At each opening two more blocks step back into the fog.
   if(i%5===0){
    if(i===0&&park)continue;
    // Keep the Chuo-dori junction and the Kanda river open right down to the water.
    if(tech&&(i===10||i===15)){
      for(let k=0;k<6;k++)rng();
      continue;
    }
    if(tech&&i!==0){
      // Steel shop arcade, kept behind the railway so the train passes in front.
      const {P,rod,panel,slab}=site(b,a,34.27);
      for(let m of [-1,1]){
        const x=m*5.29;
        slab(x,4.11,0,.286,8.21,.51,metal);
        slab(x,3.983,-.27,.069,7.961,.074,cyan,1);
        rod([x,4.512,0],[m*3.741,6.343,0],.121,ash);
        panel(x*.774,5.119,.024,1.263,2.457,m<0?rose:ice,-3);
      }
      slab(0,7.216,0,11.513,1.911,.68,metal);
      panel(0,7.227,-.361,11.095,1.627,scale(ice,.407));
      for(let s of [-1,1]){
        panel(0,7.227+s*.745,-.37,11.141,.063,cyan);
        for(let k=0;k<5;k++){
          const x=s*(3.167+k*.456);
          rod([x,6.849,-.438],[x+s*.272,7.22,-.438],.047,rose,1);
          rod([x,7.599,-.438],[x+s*.272,7.22,-.438],.047,cyan,1);
        }
      }
      for(let j=-2;j<=2;j++)panel(j*.58,7.22,-.407,.42,.128,j===0?white:ice);
    }
    for(let k=0;k<3;k++)for(let s of [-1,1]){
     const h=13+rng()*34;
     if(k===1)continue;
     const setback=park?11:tech?10:8;
     const offset=(park?5.4:tech?6.1:7.2)+k*1.9;
     const angle=a+(scramble?PI/4:0)+s*Math.atan2(offset,42+12*k+setback);
     const {slab,P}=site(b,angle,42+12*k+setback);
     slab(9*s,h/2,0,8.3,h,10,blue,-1);
     slab(4.84*s,h*.45,-4.23,.168,h*.83,1.64,inks[(i+k)%inks.length],1);
     slab(5.56*s,6.1,-5.22,1.58,10.76,.54,metal);
     slab(5.56*s,6.1,-5.516,1.42,10.51,.064,scale(inks[(3*k+i+2)%inks.length],.78),1);
     letters(b,P,signs[(i+3*k+(s>0?2:1))%signs.length],5.56*s,8.71,.967,-5.615);
    }
    continue;
   }

   const r=(park?45:tech?34:31)+rng()*5.7,w=r*(tau/count)*((tech?.765:.845)+.12*rng());
   const h=(park?10:15)+rng()**1.71*(tech?23:34);
   // Preserve the random draws for every later building.
   const curved=(i%5===1&&i!==11)||i===count-1&&tech;
   if(plazas.includes(i)){
     if(!curved)for(let k=0;k<5;k++)rng();
     if(!park||i%2===0)rng();
     continue;
   }
   const {P,slab,rod,panel}=site(b,a,r);
   const light=inks[(i+(tech?2:0))%inks.length],accent=inks[(i+3)%inks.length];
   if(curved){
     lanternTower(b,a,r,w*1.1,h+5,light,tech?i+1:i-1,lite);
   }else{
     slab(0,h*.5,5,w,h,10,[.079,.093+.082*rng(),.22+.079*rng()],-1);
     slab(0,h+.17,5,w*1.024,.38,10.17,metal);
     slab(0,h+.355,5,w*1.03,.079,10.25,light,1);
     const gap=2.764+rng()*1.412;
     for(let j=4.04;j<h-.5;j+=gap){
       slab(0,j,-.153,w+.078,.21,.317,ash);
       if(!lite&&i%3!==0)slab(0,j-.137,-.282,w+.02,.067,.131,scale(light,.65),1);
     }
     for(let j of [-1,1]){
       slab(j*w*.471,h*.49,-.155,.373,h,.528,metal);
       slab(j*w*.472,h*.508,-.44,.086,h*.941,.063,accent,1);
       const height=1+rng()*3;
       slab(j*w*.23,h+.65,3,w*.36,1.21,2.75,ash);
       rod([j*w*.22,h,3],[j*w*.22,h+height+2,3],.083,silver);
       rod([j*w*.22,h+height+2,3],[j*w*.22,h+height+2.23,3],.093,rose,2);
     }
     const m=i%2?-1:1, xt=4.92+w*.31;
     if(i%4!==3){
       const x=-m*.126*w;
       slab(x,xt,-.481,.616*w,.628*w,.611,black);
       panel(x,xt,-.8,w*.576,w*.58,light,-10-(i*3+1)%4);
       for(const s of [-1,1])panel(x,xt+s*w*.301,-.807,w*.579,.08,accent);
     }else for(let j=0;j<3;j++){
        const c=inks[(i+j)%inks.length];
        slab(-m*w*.102,5.36+j*1.84,-.45,w*.593,1.53,.43,metal);
        // Three shopping-gallery floors, with recessed frames and
        // thin cove lights instead of flat strips at billboard scale.
        const x=-m*w*.102,y=5.36+j*1.84;
        for(let k=-1;k<=1;k++){
          panel(x+k*w*.185,y,-.687,w*.181,1.269,scale(c,.67),-4);
          slab(x+(k+.5)*w*.185,y,-.723,.063,1.375,.164,metal);
        }
        slab(x,y+.673,-.736,w*.57,.069,.183,c,1);
        slab(x,y-.673,-.847,w*.57,.107,.51,silver);
        slab(x,y-.746,-.83,w*.57,.051,.495,metal);
     }
     if(tech||i%2===1){
      const y=xt+w*.37;
      slab(-.07*w,y,-.46,w*.72,.44,.96,metal);
      for(const s of [-1,1])rod([s*w*.334,y,-.82],[s*w*.334,y+.84,-.82],.053,silver);
      rod([-.335*w,y+.86,-.82],[.335*w,y+.86,-.82],.051,gold,1);
      if(tech&&h>y+3.41){
        panel(-m*.109*w,y+2.63,-.43,w*.52,3.4,scale(accent,.33));
        b.hoop(P(-m*.109*w,y+2.63,-.61),1.31,.044,accent,a,0,0,tau,22);
        letters(b,P,i%2?'月':'光',-m*.109*w,y+3.53,1.73,-.722);
      }
     }
   }
   if(!park||i%2===0){
     const m=i%2?-1:1, x=m*w*.352, len=Math.min(h-5.1,6.3+6.87*rng()),y=4.43+len*.5;
     const text=signs[i%signs.length],s=Math.min(w*.117,len/(1.4*text.length+.72));
     slab(x,y,-.922,w*.192,len+.174,.631,metal);
     panel(x,y,-1.257,w*.174,len,scale(accent,.385));
     letters(b,P,text,x,y+s*(text.length*1.39-.39)*.5,s,-1.368);
     for(let j of [-1,1])panel(x+j*w*.078,y,-1.31,.048,len-.181,light);
   }
   storefront(b,a,r,w,light,i,lite);
   if(park&&i%2)continue;
   if(scramble)continue;
   if(tech&&[1,2,3,8,16,21,22,23].includes(i))continue;
   const kit=site(b,a,25.47);
   const x=2.74;
   for(const j of [-1,1]){
     kit.rod([j*2.14,0],[j*2.14,1.18],.085,ash);
     kit.rod([j*2.14,.803],[j*2.14,.956],.09,light,1);
     kit.rod([-2.14,.76+j*.29],[2.14,.76+j*.29],.045,silver);
   }
   kit.rod([x,0],[x,5.76],.104,metal);
   kit.rod([x,5.72],[x,6.36,-.89],.072,ash);
   kit.slab(x,6.34,-1.02,.462,.221,1.201,ash);
   kit.slab(x,6.22,-1.031,.378,.048,1.14,white,1);
   if(!tech&&!park&&i%5===3){
     // Alternating mast banners, held clear of the circular rail edge.
     kit.rod([x-1.12,5.233,.024],[x,5.233,.024],.037,ash);
     kit.panel(x-.598,3.887,.024,1.039,2.676,light,-3);
   }
   if(i%5===1||i%5===4){
     kit.slab(x-1.657,4.92,0,2.393,.85,.563,metal);
     for(const y of [4.671,5.169])kit.rod([x,y],[x-.523,y],.063,metal,0,6);
     // Recessed hood and convex lens. A tube alone leaves an empty hole
     // looking down the street. Adjacent signals have opposing aspects.
     for(let k=0;k<3;k++){
       const cx=x-1.033-.62*k,lit=k===(i%5===4?0:2);
       const c=k===2?[2.15,.079,.038]:[.042,1.65,1.21];
       const colour=lit?c:[.031,.047,.072];
       kit.rod([cx,4.92,-.276],[cx,4.92,-.446],.237,metal,0,12,.247);
       kit.rod([cx,4.92,-.446],[cx,4.92,-.474],.247,ash,0,12,.218);
       kit.rod([cx,4.92,-.474],[cx,4.92,-.422],.218,black,0,12,.194);
       const centre=kit.P(cx,4.92,-.458);
       for(let j=0;j<12;j++){
         const rim=m=>kit.P(cx+.195*cos(m*tau/12),4.92+.195*sin(m*tau/12),-.422);
         b.face([centre,rim(j+1),rim(j)],colour,lit?1:0);
       }
       if(lit)kit.slab(cx,5.191,-.312,.313,.036,.048,scale(c,.66),1);
     }
   }
   // A cable span stops before the road opening. Park wiring runs
   // underground. Street span ends sit on short ceramic insulators.
   if(!lite&&!park&&i%3&&i%5!==4){
    const end=x+7*w*.118;
    kit.rod([end,0],[end,5.682],.081,metal,0,7);
    for(const post of [x,end])for(let j=0;j<2;j++){
      const y=5.17+j*.26;
      kit.rod([post,y],[post,y,.441],.035,metal,0,4);
      kit.rod([post,y,.327],[post,y,.427],.067,ash,0,6);
    }
    for(let j=0;j<2;j++)for(let k=0;k<7;k++){
     let px=v=>x+v*w*.118,py=v=>5.17+j*.26-.67*sin(v*PI/7);
     kit.rod([px(k),py(k),.41],[px(k+1),py(k+1),.41],.021,black,0,3);
    }
   }
 }
}

// Layered meshes with separate leeward and snow-lit facets. The lower ridges
// are topped with a sparse line of cedar crowns.
export function mountainRange(b,rng,id,lite){
 const bay=id==='moonBay',lift=id==='stage2',N=lite?100:177;
 for(let j=0;j<3;j++){
   // In the lift scene the cloud sheet lies 17 m below the deck. Sink
   // every ridge beneath it so no strip of unoccluded sky peeks through.
   const ring=[],dist=[275,185,109][j];
   for(let i=0;i<N;i++){
     const a=i*tau/N;
     let height=.159+.073*cos(4*a+j*1.6)+.067*sin(11*a-j*4.9)+.064*rng()+.052*cos(15*a+.68*j);
     if(bay)height*=.056+.345*(1.-cos(a-.168));
     // A low, broken ridge above the cloud deck silhouettes the main keep.
     if(lift)height*=.29+.105*cos(3*a-.4);
     let H=(.99-j*.257)*dist*height;
     const f=dist*(1+.148*rng());
     ring.push([radial(a,f,H),radial(a+.037*rng(),f*.922,H*.716-.084*rng()*f),radial(a,f*.81,lift?-35:-4.1)]);
   }
   for(let i=0;i<N;i++){
      const [x,y,z]=ring[i],[X,Y,Z]=ring[(i+1)%N];
      const c=[.051+j*.021,.07+j*.016,.208+j*.015];
      b.face([x,y,X],scale(c,1.28+.31*rng()),-8);
      b.face([y,Y,X],scale(c,.77+rng()*.28),-8);
      b.face([y,Y,Z,z],scale(c,.68),-8);
      if(j===2&&!lite&&!bay){
       for(let k=0;k<4;k++){
         const t=k/4,h=.951+rng()*2.11,w=h*.227;
         const p=x.map((n,f)=>n*(1-t)+X[f]*t);
         b.face([[p[0]+w,p[1]-.79,p[2]-w],[p[0],p[1]+h,p[2]],[p[0]-w,p[1]-.79,p[2]+w]],c,-8);
       }
      }
   }
 }
}

// Karahafu-style overhanging roofs. The ridge has a flatter curve inboard,
// with a deep fascia and a second, gilded run along each outer corner.
function roof(b,A,w,d,h,s,N,peak=1){
 for(const side of [-1,1])for(const end of [false,true]){
  const edge=(t,k,y=0)=>{
   let x=w-(w-Math.max(.06,w-d))*k,z=d*(1-k);
   const lift=(.107*t*t+.227*t**4)*(1-k)*d*.47;
   const H=h+lift+peak*(.62*k+.49*k*k)+y;
   return end?A(x*side,H,z*t):A(t*x,H,z*side);
  };
  for(let i=0;i<N;i++){
   const p=2*i/N-1,q=2*(i+1)/N-1;
   for(const k of [0,.52]){
    let next=k===0?.52:1;
    b.face([edge(p,k),edge(q,k),edge(q,next),edge(p,next)],blue,-7);
   }
   b.face([edge(p,0,-.171),edge(q,0,-.171),edge(q,0),edge(p,0)],metal);
   b.face([edge(p,0,-.082),edge(q,0,-.082),edge(q,0,-.05),edge(p,0,-.05)],gold,1);
   b.face([edge(p,0,-.171),edge(q,0,-.171),edge(q,.52,-.41),edge(p,.52,-.41)],red);
   if(N>=10&&!end){
     // Overlapping rafter ends and small brass shoes catch an alternating
     // highlight under the dark soffit of the large, curved temple roofs.
     for(let j=0;j<3;j++){
       const f=p+(q-p)*(j+.5)/3;
       b.rod(edge(f,-.003,-.182),edge(f,.235,-.37),.073*s,metal,0,4);
       b.rod(edge(f,-.012,-.186),edge(f,.017,-.198),.071*s,[.79,.424,.177],0,4);
     }
   }
  }
  if(!end)for(let i of [-1,1]){
    b.rod(edge(i,0,.038),edge(i,.52,.038),.054*s,ash,0,4);
    b.rod(edge(i,.52,.038),edge(i,1,.038),.054*s,ash,0,4);
    b.rod(edge(i,0),edge(i,0,.41),.117*s,gold,1,4,.017*s);
  }
 }
 if(w>d)b.rod(A(d-w,h+peak*1.11,0),A(w-d,h+peak*1.11,0),.173*s,ash,0,6);
}
export function pagoda(b,a,r,s,count){
 const {P,slab,rod,panel}=site(b,a,r,0,s);
 for(let j=0;j<count;j++){
   const w=2.81-j*.185, h=3.08*j, d=w*.687;
   slab(0,h+1.21,0,d*2,2.49,d*2,red);
   slab(0,h+.526,0,d*2.49,.184,d*2.49,metal);
   slab(0,h+2.25,0,d*2.41,.256,d*2.41,red);
   slab(0,h+2.079,0,d*2.29,.062,d*2.29,peach,1);
   for(const i of [-1,1]){
      for(let l=-2;l<=2;l++){
       const x=d*l*.372,v=i*(d+.021),col=(l+j)%2?peach:[1.67,.467,.21];
       panel(x,h+1.43,v,d*.3,1.14,col,-5);
       b.face([P(v,h+.86,x-d*.15),P(v,h+.86,x+d*.15),P(v,h+2,x+d*.15),P(v,h+2,x-d*.15)],col,-5);
      }
      for(const k of [-1,1]){
       rod([d*i,h+.5,d*k],[d*i,h+2.42,d*k],.119,red);
       rod([d*i,h+1.72,d*k],[d*i*1.57,h+2.61,d*k*1.57],.094,red);
       rod([d*i*1.2,h+.56,d*k*1.2],[d*i*1.2,h+1.13,d*k*1.2],.063,red);
      }
      rod([-1.21*d,h+.995,d*i*1.21],[1.21*d,h+.995,d*i*1.21],.043,red);
      rod([d*i*1.21,h+.995,-d*1.21],[d*i*1.21,h+.995,d*1.21],.043,red);
   }
   roof(b,P,w*1.34,w*1.34,h+2.49,s,6,j===count-1?2:1.47);
 }
 const top=3.08*count+1.37;
 rod([0,top,0],[0,top+3.91,0],.128,gold,1,6,.012);
 for(let i=0;i<7;i++)rod([0,top+i*.33,0],[0,top+i*.33+.139,0],.46-i*.046,gold,1,7);
}
export function temple(b,a,r,s,lantern){
 const {P,slab,rod,panel}=site(b,a,r,0,s);
 slab(0,.12,0,17.65,.34,11.37,ash);
 for(let i=0;i<4;i++)slab(0,.31+i*.174,0,16.73-i*.38,.217,10.4-i*.43,metal);
 slab(0,3.86,0,13.55,5.96,5.32,red);
 for(let k=-4;k<=4;k++){
    const x=k*1.55;
    panel(x,2.48,-2.681,1.375,2.79,k===0?rose:peach,-5);
    panel(x,5.97,-2.681,1.385,1.85,gold,-5);
    rod([x-.775,.74,-3.36],[x-.775,7.34,-3.36],.138,red,0,6);
    slab(x,4.29,-3.52,.304,.503,2.414,red);
    slab(x,7.25,-3.51,.355,.389,2.521,red);
    // Tapered brackets, gold bearing plates and iron caps at each bay.
    for(let base of [4.275,7.19]){
      for(let i=0;i<3;i++){
        const y=base-.48+i*.163;
        slab(x,y,-3.498-i*.213,.47+.18*i,.178,.696+i*.308,i===1?metal:red);
        slab(x,y+.091,-3.886-i*.382,.544+.168*i,.037,.138,[.759,.44,.19]);
      }
      slab(x,base+.03,-4.789,.286,.242,.038,[.821,.551,.239]);
    }
    if(k%2)panel(x,2.98,-3.62,1.11,2.47,k<0?red:blue,-3);
 }
 for(let i of [-1,1]){
   for(let j=0;j<4;j++){
    let x=(1.97+j*1.537)*i;
    rod([x,.68,-4.16],[x,4.44,-4.16],.173,red,0,6);
    rod([x,1.44,-4.16],[x,1.56,-4.16],.21,gold,1,6);
    rod([x,3.81,-4.16],[x+.67*i,4.62,-4.76],.131,red);
    if(b.festivalLamp)rod([x+.671*i,4.297,-4.886],[x+.67*i,4.62,-4.76],.02,gold,1);
    lantern(b,P(x+.671*i,3.89,-4.886),s*.764);
   }
 }
 slab(0,6.918,0,15.6,.47,7.34,red);
 slab(0,6.71,0,15.19,.103,7.22,gold,1);
 slab(0,4.58,0,15.81,.228,8.54,red);
 roof(b,P,9.355,5.61,4.41,s,12,1.817);
 roof(b,P,9.068,5.315,7.62,s,12,3.187);
 if(b.festivalLamp)rod([0,4.57,-4.8],[0,4.58,-4.08],.063,metal,0);
 lantern(b,P(0,3.31,-4.8),s*2.24);
 slab(0,6.14,-3.89,1.575,1.939,.42,gold);
 slab(0,6.13,-3.942,1.43,1.81,.45,black);
 b.hoop(P(0,6.22,-4.19),s*.478,.058*s,gold,a,0,0,tau,22);
 for(let i=-1;i<=1;i+=2){
   rod([5.461*i,11.09,0],[5.781*i,11.99,0],.32,gold,1,5,.042);
 }
}

// Preserve the original wheel in Lunar Tide. The theatre replaces it
// only when building the home view of the same stretch of water.
function ferrisWheel(root,b,u,lite){
 const a=.371,R=6.61,y=7.79,r=61;
 const {P,rod,slab}=site(b,a,r);
 for(let s of [-1,1]){
   for(let k of [-1,1]){
     rod([s*3.168,0,2.4*k],[0,y,1.14*k],.173,silver,0,5);
     rod([s*3.168,0,2.4*k],[s*1.071,y*.685,1.54*k],.061,cyan,1);
   }
   slab(0,.342,2.36*s,7.8,.745,1.534,metal);
   slab(0,.716,2.36*s,7.67,.073,1.385,peach,1);
 }
 rod([0,y,-1.535],[0,y,1.528],.487,gold,1,9);
 const w=new b.constructor();
 const polar=(t,r,z=0)=>[r*cos(t),r*sin(t),z];
 const N=24;
 for(let k=0;k<N;k++){
  let t=k*tau/N,l=(k+1)*tau/N;
  const pulse=[rose,peach,gold,cyan,ice,white][Math.floor(k/4)];
  for(let s of [-1,1]){
    let z=s*.68;
    w.rod(polar(t,R,z),polar(l,R,z),.049,pulse,1,4);
    w.rod(polar(t,R,z),polar(l,R-.58,z),.029,silver,1,3);
    if(k%2===0)w.rod(polar(t,.49,z),polar(t,R,z),.025,pulse,1,3);
    if(!lite){
     w.rod(polar(t,R-.58,z),polar(l,R-.58,z),.027,white,1,3);
     w.rod(polar(t,1.98,z),polar(l,1.98,z),.028,rose,1,3);
    }
  }
  w.rod(polar(t,R,-.68),polar(t,R,.68),.064,metal);
  const [x,h]=polar(t,R);
  // Small rounded gondolas suspended between the two rims.
  w.rod([x,h,-.567],[x,h,.567],.414,pulse,1,7);
  w.rod([x,h,-.61],[x,h,-.567],.34,blue,0,7);
  w.rod([x,h,-.61],[x,h,-.621],.331,white,1,7,.016);
 }
 const wheel=w.mesh(u),align=new THREE.Group();
 align.position.set(...P(0,y));align.rotation.y=a;align.add(wheel);root.add(align);
 return wheel;
}
export function waterfront(root,b,u,lite,home=false){
 const wheel=home?null:ferrisWheel(root,b,u,lite);
 if(home)bayPavilion(root,b,u,lite,site(b,.396,60));
 for(let i=0;i<67;i++){
   const v=i*tau/67;
   let k=site(b,v,68);
   k.slab(0,.339,1.517,6.71,.724,4.578,metal);
   k.slab(0,.68,-.798,6.41,.068,.133,i%4?ice:peach,1);
   for(let x of [-2.47,0,2.47]) {
     k.rod([x,.31,-.916],[x,1.223,-.916],.068,ash);
     k.rod([x,1.22,-.916],[x,1.36,-.916],.087,gold,1);
   }
   if(i%4===2){
     k.slab(0,1.115,1.244,3.719,1.032,2.61,blue);
     k.panel(0,1.295,-.089,3.47,.388,i%3?cyan:peach,-5);
     k.slab(0,1.744,1.244,4.26,.207,3.04,ash,0,.63);
   }
 }
 // The pleasure boats pass the theatre as they cross the bay.
 const fleet=new b.constructor();
 for(let j=0;j<3;j++){
   const k=site(fleet,j*2.094-.056,31+j*2.605,.05,.78);
   k.slab(0,.329,0,8.22,.693,2.55,metal,0,1.176);
   k.slab(0,.63,0,9.658,.086,2.967,red);
   k.slab(0,1.261,0,6.819,1.173,2.016,red);
   for(const s of [-1,1]){
     k.panel(0,1.318,s*1.018,6.63,.86,peach,-5);
     k.slab(0,.84,s*1.223,8.812,.065,.069,peach,1);
     k.slab(0,.992,s*1.29,8.595,.064,.065,red);
     for(let i=-4;i<=4;i++){
      let x=i*.782;
      k.rod([x,.725,s*1.056],[x,1.93,s*1.056],.052,red);
      k.rod([x,1.373,s*1.321],[x,1.731,s*1.321],.144,i%2?gold:rose,-6,6);
     }
     for(let m=0;m<9;m++){
       const t=m/9;
       let wake=(p,d)=>k.P(-3.846-p*7,.053+.024*sin(17*p),s*(1.134+p*2.485+d));
       fleet.face([wake(t,0),wake(t+.104,0),wake(t+.12,.032),wake(t,.118)],scale(white,.49-.34*t),1);
     }
   }
   k.slab(0,1.939,0,7.569,.264,2.937,blue,0,.747);
   k.rod([-2.434,1.862,0],[-2.434,3.531,0],.056,ash);
   k.rod([-2.434,3.47,0],[-2.434,3.66,0],.087,rose,2);
 }
 const boats=fleet.mesh(u);root.add(boats);
 return t=>{if(wheel)wheel.rotation.z=t*.132;boats.rotation.y=t*.028;boats.position.y=.039*sin(t*1.7)};
}

// Tokyo communications spire. Three steel arch segments and a dark lift
// shaft provide a human scale below the observation rooms.
export function observatory(b,a,r,s){
 const {P,rod,slab,panel}=site(b,a,r,0,s);
 const amber=[1.52,.39,.147];
 slab(0,.16,0,8.21,.382,8.126,ash);
 slab(0,6.423,0,1.185,12.762,1.211,metal,-1);
 for(let m of [-1,1]){
   slab(.41*m,5.79,-.662,.079,11.46,.09,peach,1);
   for(let j of [-1,1]){
      slab(m*3.474,.312,j*3.474,1.087,.83,1.087,metal,0,.837);
      slab(m*3.474,.559,j*3.474,1.054,.118,1.078,amber,1);
      rod([3.34*m,.53,3.343*j],[2.05*m,3.48,2.041*j],.15,red);
      rod([3.21*m,.54,3.242*j],[1.91*m,3.47,1.971*j],.045,peach,1);
      rod([3.15*m,0,3.166*j],[2.38*m,2.57,2.443*j],.157,red,0,5);
   }
   for(let k=0;k<22;k++){
      const arc=(t,offset=0)=>[3.29*cos(t*PI/22),.61+2.322*sin(t*PI/22)+offset,m*(3.437-.61*sin(t*PI/22))];
      rod(arc(k),arc(k+1),.053,amber,1);
      rod(arc(k,.326),arc(k+1,.326),.098,red,0,3);
      if(k%2)rod(arc(k),arc(k,.328),.029,gold,1,3);
   }
 }
 for(const [y,w,d] of [[3.69,4.977,.3],[7.62,3.08,.209],[10.53,4.712,1.382]]){
   slab(0,y,0,w,d,w,metal);
   slab(0,y-d*.54,0,w*1.03,.071,w*1.03,amber,1);
   slab(0,y+d*.54,0,w*1.04,.049,w*1.04,peach,1);
   if(y>9){
     panel(0,y,-w*.51,w,.754,peach,-5);
     for(let j=-6;j<=6;j++)slab(j*w/12,y,-w*.514,.049,1.275,.058,red);
   }
 }
 for(let j=0;j<18;j++){
  let {P,rod,slab}=site(b,j*tau/18,27.71);
  slab(0,.208,.725,9.71,.462,2.61,metal);
  slab(0,.443,.731,9.611,.051,2.663,amber,1);
  for(let x of [-3.76,0,3.76]){
   rod([x,.356],[x,2.631],.076,metal);
   rod([x,2.124],[x,2.737],.147,peach,1,6);
   rod([x,2.704],[x,2.951],.21,metal,0,6,.058);
  }
 }
}

// Suspended reliquaries and the armillary. Place the wheels and the
// platforms on independent axes, so they move in parallax on the ascent.
export function celestial(root,b,u,id,rng,lite){
 const fire=id==='purgatory',lift=id==='stage2',light=fire?[1.82,.417,.173]:lift?cyan:peach;
 const rot=new b.constructor(),N=72;
 const R=lift?29:22;
 const polar=(t,k,z=0)=>[R*k*cos(t),R*k*sin(t),z];
 for(let i=0;i<N;i++){
   const t=i*tau/N,v=(i+1)*tau/N;
   rot.rod(polar(t,1),polar(v,1),.186,metal,0,5);
   rot.rod(polar(t,1.007,-.087),polar(v,1.007,-.087),.042,gold,1,4);
   rot.rod(polar(t,.933),polar(v,.933),.081,light,1,4);
   rot.rod(polar(t,1.013),polar(t,i%3?.982:.895),.044,peach,1,3);
   if(i%6===0){
     rot.face([polar(t,.76),polar(t-.044,.949),polar(t,1.183),polar(t+.044,.949)],metal);
     rot.face([polar(t,.792,-.026),polar(t-.039,.946,-.026),polar(t,1.161,-.026)],light,1);
     rot.rod(polar(t,.86,-.044),polar(t,1.053,-.044),.066,gold,1,4);
   }
   if(i%3!==0)rot.rod(polar(t,.963),polar(v,.963),.041,gold,1,3);
 }
 const orbit=rot.mesh(u);
 orbit.position.set(0,lift?12:18,lift?72:87);orbit.rotation.x=.224;root.add(orbit);
 for(let j=0;j<(lite?14:24);j++){
   const a=j*2.39996+.45,r=53+rng()*37;
   const y=(j%5===0?-7:0)+rng()*14;
   const {slab,rod,panel,P}=site(b,a,r,y,.815+rng()*.881);
   const h=2.75+rng()*6.43;
   if(lift&&j%3===1)continue;
   let color=j%3?light:gold;
   // Faceted, tapered stone with a hollow colonnade around a glowing core.
   rod([0,-7.6],[0,0],.23,metal,0,8,4.85);
   rod([0,-.86],[0,-.62],4.44,color,1,8,4.52);
   rod([0,-.19],[0,.268],5,blue,0,8,4.82);
   rod([0,.253],[0,.691],4.169,ash,0,8,3.316);
   rod([0,.423],[0,h*.68],1.924,metal,0,8,.157);
   rod([0,h*.68],[0,h*1.14],.187,color,1,5,.012);
   for(let k=0;k<8;k++){
     const t=k*tau/8;
     let x=cos(t)*3.492,z=sin(t)*3.492;
     let top=h*(fire?.342+.629*rng():.808);
     rod([x,.256,z],[x,top,z],.152,ash,0,5);
     rod([x,top-.331,z],[x,top-.171,z],.241,color,1,5);
     rod([x,-1.497,z],[x,-6.392-k*.53,z],.039,color,1,3,.009);
     if(!fire)rod([x,top,z],[3.492*cos(t+tau/8),top,3.492*sin(t+tau/8)],.193,metal);
   }
   if(fire)for(let j=0;j<4;j++)slab(rng()*4-2,h+rng()*2,rng()*4-2,.826,1.28,.823,red,0,.43);
   else {
     panel(2.45,h*.808-1.723,-2.54,1.23,3.408,blue,-3);
     panel(-2.45,h*.808-1.723,-2.54,1.23,3.408,blue,-3);
     b.hoop(P(0,h*.81),4.297,.057,color,a,PI/2,0,tau,16);
   }
 }
 // Cloud deck viewed down the sides of the lift. Stop outside the inner ring.
 if(lift)for(let i=0;i<96;i++){
   let t=tau*i/96,v=tau*(i+1)/96;
   b.face([radial(t,17,-17),radial(v,17,-17),radial(v,202,-17),radial(t,202,-17)],blue,-9);
 }
 return (t,alt)=>{orbit.rotation.z=t*.057;orbit.position.y=13+(lift?9*(1-alt):4);};
}

// Deep frames seen through the balance and the lava court. Leave the
// approach open to the landmark at the other end of each street.
export function outerArcade(b,id,lite){
 const fire=id==='purgatory';
 const obsidian=[.082,.042,.072],basalt=[.152,.083,.116],bronze=[.651,.314,.132];
 const ivory=[.76,.775,.843], gilt=[.843,.653,.361], azure=[.44,.81,1.36];
 const count=fire?9:10;
 for(let j=0;j<count;j++){
   const a=tau*j/count;
   const {P,rod,slab}=site(b,a,fire?39:37);
   if(fire){
     // Fractured basalt lancets, not a continuous fire wall. Molten seams
     // follow the foot of the fracture and fade towards the broken tip.
     const hot=[1.93,.268,.059],core=[1.15,.151,.099];
     for(let s of [-1,1]){
       const h=9+(j*11+7*s+14)%9,skew=((3*j+2*s+7)%5-1.7)*.64;
       const point=(t,u=0,v=0)=>[s*(8.7+skew*t+u),h*t,v+1.87*t*t];
       rod(point(-.64),point(.07),1.34,basalt,0,6,2.5);
       rod(point(.06),point(.78),2.52,obsidian,0,6,1.51);
       rod(point(.78),point(1.37,-.81),1.51,basalt,0,6,.038);
       const crack=(i,k=0)=>point(i*.107,-.471+.219*sin(23*i+j)+k,-2.29+.149*i);
       for(let i=0;i<7;i++){
         rod(crack(i),crack(i+1),.083,hot,1,4,.068);
         if(i%2===0)rod(crack(i),crack(i+1,.68),.052,core,1,3,.009);
       }
       for(let k=0;k<3;k++){
         const f=.16+.147*k;
         rod(point(f),point(f+.019),2.64-k*.249,bronze,0,8);
         rod(point(f+.021),point(f+.029),2.59-k*.249,core,1,8);
       }
       const span=lite?5:9;
       const rib=t=>point(.51+.384*sin(1.45*t),-7.46*(1.-cos(1.31*t)),.003);
       for(let i=0;i<span;i++){
         rod(rib(i/span),rib((i+1)/span),.73-.39*i/span,basalt,0,5);
         const seam=t=>{const p=rib(t);p[2]-=.59-.34*t;return p;};
         rod(seam(i/span),seam((i+1)/span),.052,hot,1,4);
       }
     }
   }else{
     // A hollow, gold-edged vault. Its centre remains empty, so the stairs
     // and planets read against the sky from the standard combat camera.
     const turn=j%2?1.:1.18;
     const rib=(i,d=0,z=0)=>[(9.8+d)*cos(i),(8.28+(8.15+d)*sin(i))*turn,z];
     const span=lite?16:28;
     for(let k=0;k<span;k++){
       const a=PI*k/span,c=PI*(k+1)/span;
       rod(rib(a),rib(c),.542,ivory,0,7);
       rod(rib(a,-.583,-.16),rib(c,-.583,-.16),.062,gilt,0,5);
       rod(rib(a,.386,-.467),rib(c,.386,-.467),.049,gold,1,5);
       if(k%2===0)rod(rib(a,-.647,-.21),rib(a,.468,-.52),.043,gilt,0,4);
     }
     for(let s of [-1,1]){
       const x=s*9.8,h=8.28*turn;
       rod([x,-3.9],[x,h],.724,ivory,0,10,.46);
       for(let u of [-.32,.32])rod([x+u,.32,-.467],[x+u,h,-.379],.048,gilt,0,6);
       for(let y of [.45,h-.83,h-.43]){
         slab(x,y,0,1.87,.32,2.28,ivory);
         slab(x,y+.19,0,1.93,.072,2.34,gilt);
       }
       rod([x,h-.16,-.755],[x,h-2.45,-.755],.043,azure,1,4,.007);
     }
     const apex=16.43*turn;
     b.hoop(P(0,apex,-.78),1.27,.091,gilt,a,0,0,tau,18,0);
     rod([0,apex-1.75,-.819],[0,apex,-.819],.037,peach,1,6,.363);
     rod([0,apex,-.819],[0,apex+2.61,-.819],.363,gold,1,6,.017);
   }
 }
}

// Additional district-specific structures sit well behind the existing
// combat architecture. They catch the light above the playable roofline.
export function district(b,id,rng){
 if(['glass','roof','station'].includes(id)){
  const glass=id==='glass',station=id==='station',hue=glass?[.33,1.25,1.021]:station?peach:cyan;
  for(let j=0;j<16;j++){
    const a=(j+.47)*tau/16,r=43+rng()*31,h=10+rng()*(glass?39:26),w=5.2+rng()*7.13;
    if(glass&&[1,4,6,9,12,14].includes(j))continue;
    const {P,slab,panel,rod}=site(b,a,r);
    if(glass){
      // Faceted prism with a white spine, stepped crown and a luminous blade.
      for(let k=-1;k<=1;k++){
       const y=h*.81+k*3.66,x=k*w*.34;
       slab(x,y*.5,0,w*.326,y,w*.81,blue,-1);
       slab(x,y+.11,0,w*.327,.224,w*.841,hue,1);
       slab(x-w*.156,y*.5,-w*.412,.092,y,.094,hue,1);
       for(let f=2;f<y;f+=4.57)slab(x,f,-w*.419,w*.317,.112,.26,silver);
      }
      rod([w*.339,h*.81+3.69],[w*.339,h+14.294],.336,hue,1,4,.021);
    }else if(station){
      slab(0,h*.5,w*.49,w,h,w,blue,-1);
      slab(0,h+.113,w*.49,w*1.04,.24,w*1.049,ash);
      for(let k=0;k<4;k++)slab(0,k*h*.22,-.168,w*1.033,.162,.463,hue,1);
      panel(0,h*.673,-.291,w*.71,w*.48,j%2?cyan:peach,-10-j%4);
    }else{
      // Antenna towers and gantry ribs through the drizzle.
      const x=w*.401;
      slab(0,h*.43,0,w,h*.86,w,metal,-1);
      slab(0,h*.905,0,w*.68,h*.09,w*.74,ash);
      for(let s of [-1,1]){
       rod([x*s,2,-x*1.28],[x*s,h,-x*1.28],.124,silver);
       rod([x*s,h,-x*1.28],[x*s,h+6.219,-x*1.28],.068,ash);
       rod([x*s,h+6.219,-x*1.28],[x*s,h+6.494,-x*1.28],.142,rose,2);
       for(let k=0;k<7;k++){
         rod([x*s,h*k*.125,-x*1.28],[-x*s,h*(k+1)*.125,-x*1.28],.104,ash);
       }
      }
      for(let k=0;k<3;k++)slab(0,h*.885-.994*k,-w*.53,w,.113,.22,hue,1);
    }
  }
  if(station){
   // The station concourse has paired iron vaults and terminal clocks.
   for(let side of [0,PI]){
    for(let r of [36,41,46]){
     const {P,rod,slab}=site(b,side,r);
     for(let k=0;k<32;k++){
       const arc=(m,d=0,z=0)=>[(18-d)*cos(m*PI/32),4+(10-d)*sin(m*PI/32),z];
       rod(arc(k),arc(k+1),.216,metal);
       rod(arc(k,.947),arc(k+1,.947),.078,peach,1);
       rod(arc(k,.947),arc(k+1),.077,silver);
       if(k%2===0&&r!==46)rod(arc(k),arc(k,0,5),.119,ash);
     }
     if(r===36){
       b.hoop(P(0,10.49,-.4),1.941,.121,gold,side,0,0,tau,27);
       rod([0,10.49,-.44],[.91,11.73,-.44],.111,white,1);
       rod([0,10.49,-.44],[-.931,10.24,-.44],.105,white,1);
       for(let i=0;i<12;i++){
          const pt=k=>[k*sin(i*PI/6),10.49+k*cos(i*PI/6),-.43];
          rod(pt(1.573),pt(1.86),.051,peach,1);
       }
     }
    }
   }
  }
 }
 if(id==='ruins'){
   // Broken lancets and an outer ambulatory.
   for(let j=0;j<23;j++){
    let a=(j+.5)*tau/23, r=46.21;
    const {P,rod,slab,panel}=site(b,a,r),H=9.18+rng()*8;
    slab(0,2.128,2,12.871,4.29,4,metal);
    for(let s of [-1,1]){
      const h=j%4===0&&s<0?H*.376:H;
      slab(5.804*s,h*.5,0,1.21,h,2.411,ash);
      slab(5.804*s,h-.299,0,1.67,.486,2.713,silver);
      rod([5.79*s,4.161,-1.543],[5.79*s,h*1.044,-1.543],.201,blue,0,6);
      for(let k=0;k<(h===H?8:2);k++){
        const Q=i=>[s*5.793*(1-Math.pow(i/8,1.51)),h+i*.74,-.146];
        rod(Q(k),Q(k+1),.403,ash,0,5);
        rod(Q(k).map((x,u)=>u===1?x-.63:x),Q(k+1).map((x,u)=>u===1?x-.63:x),.064,peach,1,3);
      }
    }
    if(j%4){
     b.hoop(P(0,H+.916),2.461,.124,silver,a,0,0,tau,23,0);
     for(let k=0;k<8;k++)rod([0,H+.916],[2.461*cos(k*PI/4),H+.916+2.461*sin(k*PI/4)],.085,ash);
    }
   }
 }
}
