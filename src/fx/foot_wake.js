// A heel sends two thin blades of water out behind it. During a skid the
// outside edge of the sole scrapes a longer, lower arc across the ground.
// These use the spare vertices of CutSparks after the actual hit feedback.
const V = () => new THREE.Vector3();
const a=V(), b=V();
const hues={
  player:[.66,.39,1], moon:[1,.23,.24], water:[.15,.86,1], scarlet:[1,.18,.35],
  power:[.77,.31,1], flame:[1,.46,.16], echo:[.26,.78,1]
};
const frost=[.41,.79,1], ember=[1,.65,.26];
const sat=x=>Math.max(0,Math.min(1,x));
const fract=x=>x-Math.floor(x);

// Sample once from the solved skeleton, including authored spin, boot pitch,
// and the actor's scale. A lowered toe can touch before the heel comes down.
function sole(m,y,f){
  const z=m[9]<0?.113:-.039;
  f.x=m[12]+z*m[8]-.093*m[4];
  f.z=m[14]+z*m[10]-.093*m[6];
  f.clearance=m[13]+z*m[9]-.111*m[5]-y;
}
export class FootWake {
  constructor(){
    this.events=Array.from({length:14},()=>({life:0}));
    this.clear();
  }
  clear(){
    this.actors=new WeakMap();
    this.count=0;
    for(const s of this.events)s.life=0;
  }
  sample(actor,dt,key){
    const {G,h}=actor;
    if(!G.stage || G.cinematic || G.state!=='play' || actor.dragonActive ||
       actor.alive===false || actor.state==='dead'||actor.state==='wait'||!h.group.visible){
      this.actors.delete(h);
      return;
    }
    if(!(dt>0))return;
    const p=h.group.position, y=G.stage.groundY||0;
    let q=this.actors.get(h);
    if(!q){
      q={feet:['footL','footR'].map(id=>({m:h.rig.b(id).matrixWorld.elements}))};
      this.actors.set(h,q);
    }
    const dx=p.x-q.x,dz=p.z-q.z, d=Math.hypot(dx,dz), v=d/dt;
    q.x=p.x;q.z=p.z;
    // Never draw a stroke between a teleport and the new pose or across
    // a scene change. Keep tracking during hit-stop without a new emitter.
    const reset=q.stage!==G.stage||!Number.isFinite(v)||dt>.085||v>80||d>2.75;
    q.stage=G.stage;
    if(reset){
      q.turnT=q.speed=q.age=q.d=q.fx=0;q.fz=1;
      for(const f of q.feet){sole(f.m,y,f);f.low=f.clearance<.055;}
      return;
    }
    const speed=Math.max(v,q.speed*Math.exp(-dt*7.2));
    // Keep the rear boot's last contact before the lunge clears the floor.
    const push=actor.state!=='run' && v>3.4 && q.speed<=3.4 && q.age>.096;
    const rear=q.feet[0].clearance<q.feet[1].clearance?q.feet[0]:q.feet[1];
    const release=push && rear.clearance<.105, x0=rear.x,z0=rear.z;
    const turn=v>2.5 && q.speed>4.2 && dx*q.fx+dz*q.fz<d*.42;
    // The brake mark follows the incoming course on the first grounded
    // frame. Later contacts must follow the new direction.
    if(turn){q.turnT=.128;q.inX=q.fx;q.inZ=q.fz;}
    else q.turnT=Math.max(0,q.turnT-dt);
    const brake=(v<q.speed*.68 && q.speed>4.4) || q.turnT>0;
    if(d>1e-5 && (!brake || turn)){q.fx=dx/d;q.fz=dz/d;}
    q.speed=speed;
    q.age+=dt;q.d+=d;
    let foot, low=Infinity, landed=false;
    for(const f of q.feet){
      sole(f.m,y,f);
      const touch=!f.low && f.clearance<.041;
      f.low=f.clearance<(f.low?.082:.041);
      if(touch||(!landed && f.clearance<low)){
        foot=f; low=f.clearance;landed=touch;
      }
    }
    if(!(speed>3.1) || q.age<.061 || !foot || (!release && low>.107) || p.y-y>.085)return;
    const rushing=v>9.9 && actor.state!=='run';
    // Distance and contact, not FPS, govern how much spray a dash throws.
    if(!release && !landed && (!brake && !(rushing && q.d>.85) || q.d<.32))return;
    const s=this.events[this.count++%this.events.length];
    s.age=0;s.long=brake||rushing||release;s.life=s.long?.235:.19;
    s.x=release?x0:foot.x;s.y=y+.038;s.z=release?z0:foot.z;s.fx=q.turnT?q.inX:q.fx;s.fz=q.turnT?q.inZ:q.fz;
    s.side=(release?rear:foot)===q.feet[0]?1:-1;
    s.col=hues[key]||hues.moon;
    s.wet=G.stage.wet||key==='water'||key==='echo';
    s.power=(.56+.51*sat((speed-3.1)/8.2))*(key==='echo'?.84:1);
    s.seed=fract(this.count*.61803);
    q.turnT=q.age=q.d=0;
  }
  draw(batch,dt){
    for(const s of this.events){
      if(!s.life)continue;
      const u=s.age/s.life, fade=1-u, strength=s.power*fade;
      const advance=u*(2-u), dx=s.fx,dz=s.fz;
      // Short white glint at the actual sole, widening into a hollow wake.
      const shine=s.wet?frost:ember;
      if(u<.44){
        const w=.15+.34*advance;
        a.set(s.x-w*dz,s.y,s.z+w*dx);
        b.set(s.x+w*dz,s.y,s.z-w*dx);
        batch.strip(a,b,.094,shine,.82*strength*(1-u/.44));
      }
      for(let j=0;j<2;j++){
        const side=j===0?s.side:-s.side;
        const reach=(s.long?1.43:.87)*(.68+.38*s.power)*(j?.72:1)*(.34+.66*advance);
        for(let i=0;i<=7;i++){
          const k=i/7, t=k*k, arc=k*(1-k);
          const width=side*((.035+.32*advance)*k+.52*arc+.102*advance);
          const back=reach*(.45*k+.55*t)-.092;
          const lift=(s.wet?.87:.43)*arc*fade*(j?.73:1);
          b.set(s.x-dx*back+dz*width,s.y+lift,s.z-dz*back-dx*width);
          if(i){
            batch.strip(a,b,j?.05:.083,j?shine:s.col,strength*(j?.93:1.18),2*(i-1)/7-1,2*k-1);
            // The crest leaves a broken, sharply foreshortened reflection.
            if(s.wet && s.long && i>1 && i<7){
              const ay=a.y,by=b.y;
              a.y=b.y=s.y;
              batch.strip(a,b,.026,shine,.49*strength,2*(i-1)/7-1,2*k-1);
              a.y=ay;b.y=by;
            }
          }
          a.copy(b);
        }
      }
      // Ballistic droplets peel away, or short metal filings on dry stone.
      for(let i=0;i<(s.wet?8:5);i++){
        const noise=fract(s.seed+i*.61803), t=u*(1+.35*noise);
        if(t>=1)continue;
        const side=(i%2?1:-1)*(.29+noise*.5), drift=.33+.85*fract(i*.331+s.seed);
        const lift=(s.wet?.64:.25)+.58*noise;
        const x=side*dz-dx*drift, z=-side*dx-dz*drift;
        const trail=Math.max(0,t-.073);
        a.set(s.x+x*trail,s.y+lift*trail*(1-trail),s.z+z*trail);
        b.set(s.x+x*t,s.y+lift*t*(1-t),s.z+z*t);
        batch.strip(a,b,.017+.014*noise,i%3?shine:s.col,1.36*strength,-1,1,1.25);
      }
      s.age+=dt;
      if(s.age>=s.life)s.life=0;
    }
  }
}
