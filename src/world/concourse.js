// Build the space past the readers in the same coordinate system as the
// canopy. The bank of escalators disappears behind the upper lintel.
const warm=[.819,.741,.575], light=[1.42,1.306,1.091],dark=[.036,.048,.071],
  via=[.26,.34,.437], steel=[.549,.572,.619],jade=[.045,.442,.194];
export function concourse(box,bays,lite){
 const width=4*bays;
 box(0,3.611,3.64,width,.185,7.2,via);
 box(0,1.78,7.08,width,3.63,.162,dark);
 for(const k of [-1,1]){
   box(k*(width*.5-.07),1.747,3.58,.176,3.503,7.14,via);
   box(k*(width*.5-.17),2.656,3.58,.04,.119,7.14,jade,1);
 }
 for(let i=0;i<bays;i++){
   const x=4*i+2-width/2;
   if(i>0){
     box(x-2,1.78,3.353,.478,3.56,.498,steel);
     box(x-2,.24,3.353,.51,.48,.531,dark);
     box(x-2,2.503,3.353,.486,.229,.511,jade,1);
   }
   for(let j=0;j<4;j++){
     const z=.69+j*1.61;
     box(x,3.425,z,3.91,.14,.492,dark);
     box(x,3.347,z,3.632,.062,.376,light,1);
   }
   if(i===Math.floor(bays/2)){
     for(let j=0;j<14;j++){
       const z=2.71+j*.308,y=.102+ j*.171;
       box(x,y,z,3.61,.183,.37,via);
       box(x,y+.073,z-.193,3.494,.027,.058,warm,1);
       for(const s of [-1,1])box(x+s*1.55,y+.936,z,.071,.178,.458,steel);
     }
   }else{
     // Shuttered kiosks behind alternating backlit route and fare panels.
     box(x,1.65,6.813,3.644,3.29,.32,via);
     box(x,1.686,6.61,3.37,1.586,.125,warm,.84);
     box(x,2.232,6.531,3.38,.237,.041,jade,.72);
     for(let j=0;j<3;j++){
       const u=x+(j-1)*1.127;
       box(u,.713,6.252,1.097,1.42,.72,steel);
       box(u,1.041,5.874,.718,.535,.067,dark);
       box(u,1.072,5.835,.548,.37,.025,j===1?warm:via,1);
       if(!lite)for(let l=0;l<3;l++)
         box(u,1.952-.153*l,6.522,.837-(l===2?.39:0),.052,.02,dark);
     }
   }
   if(!lite){
     for(let j=0;j<4;j++)box(x+(j-1.5)*.91,3.5,3.53,.061,.072,6.92,steel);
     box(x,2.566,2.482,2.78,.464,.165,dark);
     for(let j=0;j<2;j++)box(x+(j-.5)*1.296,2.566,2.393,1.171,.047,.025,j?light:jade,1);
   }
 }
}
