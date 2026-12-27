// A stack of cross sections in the rig's bind space. The coordinate along the
// silhouette and the centre of each ring are independent of skeletal pivots.
// A spline table keeps the marching-cubes inner loop free of allocations.
function form(rows){
 const count=384,last=rows.length-1,lo=rows[0][0],hi=rows[last][0],step=(hi-lo)/count,table=new Float32Array((count+1)*4);
 for(let j=0,k=0;j<=count;j++){
   let y=lo+step*j;while(k<last-1&&y>rows[k+1][0])k++;
   const a=rows[Math.max(0,k-1)],b=rows[k],c=rows[k+1],d=rows[Math.min(last,k+2)],w=c[0]-b[0];
   const t=(y-b[0])/w,v=t*t*(3-2*t);
   for(let i=1;i<5;i++){
     const left=(c[i]-a[i])*w/(c[0]-a[0]),right=(d[i]-b[i])*w/(d[0]-b[0]);
     table[4*j+i-1]=b[i]+(c[i]-b[i])*v+t*(1-t)*((1-t)*left-t*right);
   }
 }
 return (x,y,z)=>{
   const u=Math.min(count,Math.max(0,(y-lo)/step)),i=Math.min(count-1,u|0),t=u-i,j=4*i;
   const ax=x-table[j]-(table[j+4]-table[j])*t,az=z-table[j+1]-(table[j+5]-table[j+1])*t;
   const rx=table[j+2]+(table[j+6]-table[j+2])*t,rz=table[j+3]+(table[j+7]-table[j+3])*t;
   const d=(Math.sqrt((ax*ax)/(rx*rx)+(az*az)/(rz*rz))-1)*Math.min(rx,rz);
   const cap=Math.max(lo-y,y-hi);
   return cap>0&&d>0 ? Math.sqrt(d*d+cap*cap):Math.max(cap,d);
 };
}
const gauss=(x,w)=>Math.exp(-x*x/(w*w));
export function carveAstra(s,I,B,noArms){
 const H=B.hip,W=B.waist,U=B.ribs,shoulder=B.shoulder;
 const trunk=form([
  [.854,0,-.009,.027*H,.035],[.882,0,-.01,.098*H,.067],[.914,0,-.008,.148*H,.084],
  [.962,0,-.011,.181*H,.105],[.996,0,-.006,.17*H,.104],[1.037,0,.001,.146*H,.092],
  [1.078,0,.003,.118*(H+W)/2,.081*W],[1.123,0,.005,.1035*W,.073*W],
  [1.157,0,.003,.103*W,.072*W],[1.205,0,-.003,.113*U,.076*U],
  [1.268,0,-.011,.125*U,.079*U],[1.319,0,-.014,.128*U,.082*U],
  [1.365,0,-.012,.124*U,.077*U],[1.395,0,-.012,shoulder*.93,.062*U],
  [1.42,0,-.015,shoulder*.85,.049],[1.44,0,-.019,.079,.034],[1.466,0,-.02,.032,.023]
 ]);
 s.fn((x,y,z)=>{
   let d=trunk(x,y,z);
   if(z>.035&&y>1&&y<1.22){
     d+=.00165*gauss(x,.011)*gauss(y-1.151,.065)+.00325*gauss(x,.0059)*gauss(y-1.108,.0086);
     d-=.00148*gauss(Math.abs(x)-.037,.026)*gauss(y-1.124,.078);
   }
   if(z<-.048)d+=.0039*gauss(x,.009)*gauss(y-1.26,.155);
   return d;
 },[0,1.154,0],.397,{bone:I.spine,k:0});
 const limb=(b,a,c,r,w,k)=>s.rcone(a,c,r,w,{bone:b,k});
 const oval=(b,c,r,k,rot)=>s.ellipsoid(c,r,{bone:b,k,rot});
 for(let m of [-1,1]){
   const side=m===1?'L':'R',id=name=>I[name+side];
   oval(id('glute')??I.hips,[m*.076*H,.943,-.067*H],[.101*H,.121,.097*H],.041,[.13,-m*.12,0]);
   const bu=B.bust,by=B.bustY;
   oval(I.chest,[m*.054,1.338+by,.036],[.066*bu,.075*bu,.044*bu],.048,[.29,m*.09,0]);
   oval(id('bust'),[m*.069,1.298+by,.063],[.079*bu,.082*bu,.077*bu],.045,[.29,m*.24,0]);
   oval(id('bust'),[m*.074,1.278+by,.076],[.065*bu,.061*bu,.071*bu],.029,[.04,m*.16,.11*m]);
   limb(I.chest,[m*.029,1.425,-.02],[m*shoulder,1.403,-.018],.034,.037,.029);
   limb(I.chest,[m*.016,1.416,.04],[m*.119,1.425,.006],.0056,.0043,.016);
   oval(I.chest,[m*.065,1.35,-.078],[.053,.066,.024],.027);
   const at=(t,z=0)=>[m*(shoulder+.70710678*t),1.408-.70710678*t,-.012+z],A=B.arm;
   if(!noArms){
     const upper=id('uarm'),fore=id('farm');
     oval(upper,at(.027),[.041*A,.053*A,.042*A],.024,[0,0,m*.7854]);
     limb(upper,at(.047),at(.253),.0375*A,.03*A,.024);
     oval(upper,at(.132,.012),[.025*A,.076,.022*A],.014,[0,0,.7854*m]);
     limb(fore,at(.26,-.005),at(.336),.029*A,.031*A,.018);
     limb(fore,at(.346),at(.494),.031*A,.021,.013);
   }
   const T=B.thigh,calf=B.calf,knee=B.knee??1;
   const leg=form([
    [.087,.092,-.016,.024,.024],[.14,.092,-.014,.027,.029],[.187,.0915,-.009,.027,.028],
    [.239,.091,-.008,.032,.0355],[.351,.093,-.019,.047*calf,.051*calf],[.397,.092,-.024,.051*calf,.054*calf],
    [.451,.091,-.013,.045*knee,.045*knee],[.491,.09,.001,.043*knee,.044*knee],[.521,.09,.004,.045*knee,.048*knee],
    [.566,.09,.002,.05*knee,.053*knee],[.663,.091,-.001,.067*T,.072*T],[.733,.092,-.003,.079*T,.085*T],
    [.807,.096,-.006,.09*T,.095*T],[.864,.096,-.015,.096*T,.096*T],
    [.916,.09,-.022,.089*T,.092*T],[.947,.084,-.026,.074*T,.075*T],[.994,.081,-.024,.031*T,.04*T]
   ]);
   s.fn((x,y,z)=>leg(m*x,y,z),[m*.092,.54,0],.496,{bone:id('thigh'),k:.028});
   oval(id('shin'),[m*.089,.515,.004+.042*knee],[.024*knee,.035*knee,.012*knee],.014);
   const foot=id('foot');
   limb(foot,[m*.092,.118,-.018],[m*.091,.041,.072],.032,.029,.014);
   oval(foot,[m*.092,.028,.107],[.035,.024,.06],.017,[-.08,0,0]);
   limb(foot,[m*.092,.097,-.036],[m*.092,.014,-.059],.029,.011,.013);
 }
 limb(I.neck,[0,1.442,-.022],[0,1.565,-.002],.04,.0355,.023);
 s.box([0,.672,0],[.0015,.167,.19],.003,{op:1,k:.007});
 // The longitudinal surfaces have no geometric seam at a joint. Only the
 // distance fields for bone weighting split at the waist, ribs and knees.
 const query=s.boneDists.bind(s);
 s.boneDists=(x,y,z,out)=>{
   query(x,y,z,out);
   const d=out[I.spine];
   out[I.hips]=Math.min(out[I.hips],d+Math.max(0,y-1.034)*.53);
   out[I.chest]=Math.min(out[I.chest],d+Math.max(0,1.182-y)*.54);
   out[I.spine]=d+Math.max(0,1.034-y,y-1.182)*.57;
   for(let k=0;k<2;k++){
     const thigh=k?I.thighR:I.thighL,shin=k?I.shinR:I.shinL,v=out[thigh];
     out[shin]=Math.min(out[shin],v+Math.max(y-.516,0)*.85);
     out[thigh]=v+Math.max(.516-y,0)*.85;
   }
 };
}
