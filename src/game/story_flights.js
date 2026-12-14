// Each composition accounts for the 11% bars. Take in the public square
// before coming down to Kaguya. Time, eye XYZ, sightline XYZ and vertical FOV.
const SHOTS = {
  1: [ // Scramble, digital facades, then an arc round her right shoulder.
    [0,-14,24,-21, 2,15,12,73],
    [2.6,-8,17,-22, 1,12,11,69],
    [4.6,-2.4,8,-18, 0,6,10,57],
    [7,2.6,2.1,-11.6, 0,1.5,-7,40],
  ],
  2: [ // Reverse the drift to separate the Radio Kaikan fins and the arcade.
    [0,10,20,-22, 0,15,11,70],
    [2.7,3.5,13,-22, 0,11.9,13,66],
    [5,-3.1,4.3,-17, 1,8.2,21,54],
    [8.6,-1.54,1.7,-11.12, 0,1.35,-7,42],
  ],
  3: [ // From the pagodas into a symmetrical lantern alley.
    [0,13.6,17,-16.8, -1,6.3,7,70],
    [2.6,6.1,10.2,-18.6, 0,5.9,10,65],
    [4.8,0,3.2,-16.8, 0,6.7,23,48],
    [7.6,-1.54,1.7,-11.12, 0,1.35,-7,42],
  ],
  4: [ // Tower Terrace is 63 m tall at z=39. Keep the mast AND feet in view.
    [0,-9,29,-22, 0,31,39,75],
    [2.65,1,22,-23, 0,30,39,73],
    [4.9,6.21,7.9,-17, 0,19,39,60],
    [7.6,1.54,1.7,-11.12, 0,1.35,-7,42],
  ],
  5: [ // Stay inside the moving lift's 22m collar, bank with the rails.
    [0,15.2,23,-11.8, 0,2.7,0,70],
    [2.35,6.2,14,-18, 0,2.6,0,67],
    [4.1,-1.1,5.9,-14.1, 0,1.9,-2,50],
    [5.9,-1.86,1.7,-8.77, 0,1.35,-5,42],
  ],
  keep: [ // Only once the guide rails have vanished below the deck.
    [0,5.8,10.7,-18, 6,11.5,29,65],
    [.98,3.5,7.2,-16, 4.5,10.3,31,61],
    [2.49,-1.81,.87,-6.69, 1,4.84,24,48],
  ],
  6: [ // Both the seal and the pale Earth are visible before the waterline shot.
    [0,3.4,9.7,-33, 1,11.4,0,76],
    [1.85,5.9,6,-25, 1,8.9,0,73],
  ],
};
export const SEA_REVEAL=3.78;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>t*t*(3-2*t);
function key([time,x,y,z,X,Y,Z,fov],narrow){
  x*=1-.39*narrow;
  const yaw=Math.atan2(X-x,Z-z),pitch=Math.atan2(Y-y,Math.hypot(X-x,Z-z));
  return [time,x,y,z,yaw,pitch,fov];
}
// Shape-preserving cubic in each camera channel. Tangents go to zero at
// reversals; interpolate the viewing angles, not a rapidly shortening target.
function curve(keys){
  const tangents=keys.map((k,i)=>k.map((v,j)=>{
    if(i===keys.length-1)return 0;
    const b=keys[i+1],n=(b[j]-v)/(b[0]-k[0]);
    if(!i)return n;
    const a=keys[i-1],m=(v-a[j])/(k[0]-a[0]);
    return m*n>0?2*m*n/(m+n):0;
  }));
  return t=>{
    let i=0;
    while(i<keys.length-2&&keys[i+1][0]<t)i++;
    const a=keys[i],b=keys[i+1],h=b[0]-a[0],s=clamp((t-a[0])/h),k=ease(s);
    const at=j=>a[j]+(b[j]-a[j])*k+h*s*(1-s)*((1-s)*tangents[i][j]-s*tangents[i+1][j]);
    const x=at(1),y=at(2),z=at(3),yaw=at(4),pitch=at(5),r=10*Math.cos(pitch);
    return {pos:[x,y,z],tgt:[x+r*Math.sin(yaw),y+10*Math.sin(pitch),z+r*Math.cos(yaw)],fov:at(6)};
  };
}
export function storyFlight(act,aspect,end){
  const narrow=clamp((1-aspect)/.44);
  const keys=SHOTS[act].map(frame=>key(frame,narrow));
  if(end)keys.push(key([act===6?SEA_REVEAL:keys[keys.length-1][0]+1.1,...end.pos,...end.tgt,end.fov],0));
  const sample=curve(keys);
  if(act!==1)return sample;
  // Keep a real orbit radius as we pass the heroine, avoiding a near clip
  // at her shoulder on the way into the first spoken close-up.
  return t=>{
    if(t<=7)return sample(t);
    const k=ease(clamp((t-7)/2.6)),x=keys[3][1],a=Math.atan2(x,-4.6)*(1-k)+.559*k;
    const r=Math.hypot(x,4.6)*(1-k)+Math.hypot(1.5,2.4)*k;
    return {pos:[r*Math.sin(a),2.1-.65*k,-7+r*Math.cos(a)],tgt:[0,1.5-.12*k,-7],fov:40-6*k};
  };
}

// The follow camera can still be looking where the previous boss fell.
// Seed it before the establishing shot and meet its actual lens at the end.
export function arriveInWard(G,act){
  const {cam,player:p}=G;
  cam.target.set(p.pos.x,p.pos.y+cam.height,p.pos.z);
  cam.dist=cam.distT=3.8;
  cam.play(storyFlight(act,G.camera.aspect,act===1?null:cam.followPose(G)));
}
