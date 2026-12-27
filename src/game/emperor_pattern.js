// A salvo is laid out in a local frame fixed at the first warning. Turn the
// open end toward clear water, so the palace wall never seals the last lane.
const TAU=Math.PI*2;
export function lane(stage,origin,boss){
  const dx=stage.cx-origin.x,dz=stage.cz-origin.z;
  const yaw=Math.hypot(dx,dz)>5?Math.atan2(dx,dz):Math.atan2(origin.x-boss.x,origin.z-boss.z);
  let best=-Infinity,axis;
  for(let i=0;i<24;i++){
    const a=yaw+i*TAU/24,x=Math.sin(a),z=Math.cos(a);
    const bx=boss.x-origin.x,bz=boss.z-origin.z,t=Math.min(8,Math.max(0,bx*x+bz*z));
    const clearance=Math.hypot(bx-t*x,bz-t*z);
    const edge=stage.arena-Math.hypot(dx-8*x,dz-8*z);
    const score=Math.min(2.5,clearance)*2+Math.min(2,edge)+Math.cos(a-yaw)-.2*Math.max(0,t);
    if(score>best){best=score;axis={x,z};}
  }
  return {x:origin.x,z:origin.z,forward:axis};
}
export function formation(stage,frame,pattern,beat){
  const {x,z,forward:f}=frame,points=[],pitch=3.18;
  function mark(side,depth,r=1.72){
    const u=x+pitch*(f.z*side+f.x*depth),v=z+pitch*(f.z*depth-f.x*side);
    if(Math.hypot(u-stage.cx,v-stage.cz)<stage.arena+r-.45)
      points.push({x:u,z:v,r});
  }
  const row=(depth,n)=>{for(let i=-n;i<=n;i++)mark(i,depth);};
  if(pattern===0){
    // Crossbar, enclosing rails, then two bars advancing through the gap.
    if(beat===0)row(0,1);
    else if(beat<3){
      for(const side of [-1,1])for(let j=-1;j<=2;j++)mark(side*(3-beat),j);
    }else row(beat-3,2);
  }else if(pattern===1){
    // Checkerboard: the unlit diagonal of one beat becomes the next target.
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
      if((Math.abs(i)+Math.abs(j))%2===beat%2)mark(i,j,1.89);
  }else{
    // Close from the circumference inwards. The middle is struck last.
    if(beat===2)mark(0,0,2.41);
    else{
      const n=beat===0?12:6;
      for(let i=0;i<n;i++){
        const a=(i+beat*.5)*TAU/n;
        mark(Math.cos(a)*(2-beat),Math.sin(a)*(2-beat),1.78);
      }
    }
  }
  return points;
}
export function beginBarrage(b){
  const lead=b.easy?1.06:b.hard?.73:.86;
  const gap=(b.easy?.52:b.hard?.415:.46)-b.phase*.025;
  let warning=0;
  b.waves=[];
  for(let pattern=0;pattern<=b.phase;pattern++){
    if(pattern)warning=b.waves.at(-1).at+.12;
    const n=pattern===0?5:3;
    for(let beat=0;beat<n;beat++){
      b.waves.push({pattern,beat,warning,at:warning+lead,points:null,fired:false});
      warning+=gap;
    }
  }
  b.castEnd=b.waves.at(-1).at+.51;
}
export function advanceBarrage(b){
  const {G,t}=b,p=G.player;
  for(const wave of b.waves){
    if(t+1e-8<wave.warning)break;
    if(!wave.points){
      if(!wave.beat){
        b.frame=lane(G.stage,p.pos,b.pos);
        G.audio.sfx('laserCharge',.69,.79+.16*wave.pattern);
      }
      wave.points=formation(G.stage,b.frame,wave.pattern,wave.beat);
    }
    if(wave.fired||t+1e-8<wave.at)continue;
    wave.fired=true;b.lastPulse=wave.at;
    const last=wave===b.waves.at(-1);
    G.cam.shake(last?.46:.17);
    G.audio.sfx('laser',.61,.8+.08*wave.beat);
    G.audio.sfx(last?'explode':'stomp',last?.85:.55,last?.57:.81);
    // Overlapping pillars share a single impact. Use precisely the same
    // footprints as the material, with no extra margin for a hurtbox.
    const hit=p.hitPos||p.pos;
    const q=wave.points.find(q=>Math.hypot(q.x-hit.x,q.z-hit.z)<=q.r);
    if(q){
      const from=new THREE.Vector3(q.x,G.stage.groundY,q.z);
      p.tryHit({owner:b,from,dmg:(last?154:106)*b.damage(),knock:last?8:4,unblockable:true});
      if(!b.alive||b.state!=='barrage')return;
    }
  }
  if(t>=b.castEnd)b.recover(.73);
}
