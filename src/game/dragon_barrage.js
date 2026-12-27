// Each warning owns one immutable footprint. The dragon's attack clock drives
// the flashes, damage and wingbeats together even during a perfect dodge.
export const BARRAGE={first:.80,interval:.265,wind:.58,count:9,end:3.45};
const TAU=Math.PI*2;

function scatter(b,volley,recent,rand){
 const {stage,player}=b.G,spots=[];
 const {cx,cz,arena}=stage,occupied=recent.slice();
 function place(origin,min,max,r,aimed=false){
  let best,score=-Infinity;
  for(let sample=0;sample<16;sample++){
   const angle=TAU*rand(),d=Math.sqrt(min*min+rand()*(max*max-min*min));
   const x=origin.x+Math.cos(angle)*d,z=origin.z+Math.sin(angle)*d;
   // Keep the player's warning inside the arena even when she hugs the wall.
   const k=Math.min(1,(arena-r-.08)/(Math.hypot(x-cx,z-cz)||1));
   const q={x:cx+(x-cx)*k,z:cz+(z-cz)*k,r};
   let gap=Infinity;
   for(const other of occupied){
    gap=Math.min(gap,Math.hypot(q.x-other.x,q.z-other.z)-r-other.r);
   }
   if(gap>score){score=gap;best=q;}
   if(aimed||gap>.16)break;
  }
  spots.push(best);occupied.push(best);
 }
 // Four snapshots prevent standing still anywhere. The other eruptions
 // scatter near the dragon, the route around the player and the wider arena.
 const aim=volley%3===0||volley===BARRAGE.count-1;
 place(player.pos,aim?0:1.85,aim?.41:4.1,volley===BARRAGE.count-1?1.62:1.34,aim);
 place(b.pos,1.5,5.15,1.17+.23*rand());
 place({x:cx,z:cz},3.3,arena-1.6,1.28+.24*rand());
 return spots;
}

export function advanceBarrage(art,a,dt,rand=Math.random){
 const b=art.b,G=b.G,fx=art.pillarFx;
 const {first,interval,wind,count}=BARRAGE;
 fx.update(dt);
 // Consume all events crossed this frame in order. A burst is a single
 // damage test, never a lingering hitbox or a second hit from another pillar.
 while(a.fired<count){
  const at=first+a.fired*interval,show=first+a.warned*interval-wind;
  if(a.warned<count&&show<at){
   if(a.age+1e-9<show)break;
   const recent=a.waves.slice(-2).flatMap(w=>w.spots);
   const spots=scatter(b,a.warned,recent,rand);
   a.waves.push({at:show+wind,spots});
   for(const q of spots)fx.spawn(q.x,q.z,q.r,wind,Math.max(0,a.age-show));
   if(a.warned===0)G.audio.sfx('laserCharge',.59,1.24);
   a.warned++;continue;
  }
  if(a.age+1e-9<at)break;
  const i=a.fired++,last=i===count-1;
  a.lastImpact=at;
  G.audio.sfx('zap',.61,.85+.081*(i%4));
  G.audio.sfx(last?'bigExplode':'stomp',last?.91:.62,last?.81:.78+.11*(i%3));
  G.cam.shake(last?.44:.18);
  const p=G.player.pos;
  for(const q of a.waves[i].spots){
   if(Math.hypot(p.x-q.x,p.z-q.z)>q.r+1e-9)continue;
   const from=new THREE.Vector3(q.x,G.stage.groundY,q.z);
   art.hazards.impact(art.damage(84),from,{unblockable:true,knock:6});
   if(art.active!==a)return;
   break;
  }
 }
 const pulse=a.lastImpact===undefined?0:Math.exp(-Math.max(0,a.age-a.lastImpact)*12);
 art.motion={action:'pillars',progress:Math.min(1,a.age/a.end),intensity:1,pulse};
 if(a.age+1e-9>=a.end)art.finish(2.05,'idle');
}
