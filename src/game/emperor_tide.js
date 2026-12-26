// A single five-beat rite on the way into the last form. The water and
// the hit test share a clock and world-space radii centred on the arena.
const ascent=1.12,descent=1.08;
const rings=[[5.7,10.4],[10.85,14.5],[5.65,9.65],[1.25,4.36],[6.15,9.55]];
const aqua=[.4,1.86,2.12],gold=[2.3,1.37,.37];
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>x*x*(3-2*x);
const point=new THREE.Vector3();

export function beginTide(b){
  const {G,pos}=b,{cx,cz,groundY,arena:radius}=G.stage;
  const home=pos.clone(),hover=pos.clone(),p=G.player.pos;
  // Continue away from the player along their existing line of sight.
  // Intersect that ray with a circle beyond the shore so even a takeoff
  // at the near edge leaves the same clearance from the playable area.
  const dx=p.x-pos.x,dz=p.z-pos.z;
  const facing=Math.hypot(dx,dz)>.01?Math.atan2(dx,dz):b.yaw;
  const x=Math.sin(facing),z=Math.cos(facing),across=(pos.x-cx)*z-(pos.z-cz)*x;
  const back=Math.sqrt((3.4*radius)**2-across**2);
  hover.set(cx+across*z-back*x,groundY+9,cz-across*x-back*z);
  let warning=.98;
  const pace=b.easy?1.2:b.hard?.92:1;
  const waves=rings.map(([lo,hi],i)=>{
    const at=warning+pace*(i===0?1.45:1.08);
    const w={inner:lo*radius/16,outer:hi*radius/16,warning,at,fired:false};
    warning=at+.22;
    return w;
  });
  b.flight={home,hover,facing,cx,cz,radius,groundY,elapsed:0,height:0,landing:0,
    waves,band:null,end:waves[waves.length-1].at+.42+descent};
  b.set('flight');
  G.hud.toast('黒日・潮の裁き');
  G.audio.sfx('ultStart',.72,.91);
  point.copy(pos);point.y+=.08;
  G.vfx.ring(point,.21,6.4,aqua,.78);G.vfx.motes(point,3.2,42,gold);
}

function strike(b,w,last){
  const {G,flight:f}=b,p=G.player,h=p.hitPos||p.pos;
  const r=Math.hypot(h.x-f.cx,h.z-f.cz);
  w.fired=true;b.lastPulse=w.at;
  G.audio.sfx('laser',.75,last?.48:.72);G.audio.sfx('stomp',last?.86:.55,.78);
  G.cam.shake(last?.47:.29);
  point.copy(b.pos);point.y+=6.2;
  G.vfx.flare(point,last?3.9:2.6,gold,.23);
  // The luminous rims count as safe. A surge has one hit, even where
  // several overlapping curtains of light are visible.
  if(r<w.inner-1e-6||r>w.outer+1e-6){
    p.tryHit({owner:b,from:b.pos,dmg:(last?160:112)*b.damage(),knock:4,unblockable:true});
  }
}

export function advanceTide(b,dt){
  const {G,flight:f,t}=b;
  f.elapsed=t;
  f.landing=clamp((t-f.end+descent)/descent);
  f.height=smooth(clamp(t/ascent))*(1-smooth(f.landing));
  b.pos.lerpVectors(f.home,f.hover,f.height);
  b.pos.y+=.19*Math.sin((t-ascent)*3.87)*f.height;
  b.turn(f.landing>0?b.dirP():f.facing,5,dt);
  if(t>=f.end){
    b.pos.copy(f.home);b.immortal=false;b.hittable=b.targetable=true;
    G.audio.sfx('stomp',.81,.72);G.cam.shake(.32);
    point.copy(b.pos);point.y+=.07;
    G.vfx.ring(point,.03,5.2,aqua,.68);G.vfx.burst(point,29,{color:gold,speed:6,grav:5,life:.63});
    b.recover(1.35);
    return;
  }
  for(const w of f.waves){
    if(w.fired||t<w.warning)continue;
    if(w!==f.band){
      f.band=w;
      G.audio.sfx('laserCharge',.48,.78);
    }
    if(t>=w.at)strike(b,w,w===f.waves[f.waves.length-1]);
  }
  if(f.landing>0)f.band=null;
}
