// Third-person action camera with target framing, shake, FOV kicks and scripted cinematic overrides.
const _v = new THREE.Vector3(), _t = new THREE.Vector3(), _p = new THREE.Vector3();
const follow = (dt, rate) => -Math.expm1(-dt*rate);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };

export class GameCamera {
  constructor(camera) {
    this.cam = camera;
    this.yaw = Math.PI; this.pitch = 0.2; this.dist = 4.1; this.distT = 4.1;
    this.target = new THREE.Vector3(0, 1.2, 0);
    this.trauma = 0; this.shakeT = 0;
    this.push = this.pushAge = this.cutSide = this.pass = this.surge = this.drift = 0;
    this.forward = this.pace = this.bank = this.windUp = this.parryBeat = this.skim = 0;
    this.closeCross = false;
    this.motionPref = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.fovBase = 50; this.fovKick = 0;
    this.idle = 0;
    this.cine = null; this.cineT = 0;
    this.focus = null; // Vector3 to keep in frame (enemy / boss)
    this.focusW = 0;
    this.height = 1.28;
    this.side = 0.0;
    this.zoomK = 1;
    this.dragonRise = 0; this.dragonPan = 0;
    // loft: someone the fight is about has left the floor (a duel art sets loftT every frame she is up; it falls back by
    // itself). The camera drops back and lower and opens, so that she and the floor under her opponent are both in frame.
    this.loft = 0; this.loftT = 0;
    // whip: seconds for which the camera comes round to its target quickly (she has just crossed to the heroine's other side)
    this.whip = 0;
  }
  // One side-weighted push per contact. Do not accumulate camera motion
  // from the number of enemies on screen or feed roll back into the stick.
  impulse(amount,side=0) {
    this.push=Math.min(1.14,Math.max(amount,this.push*Math.exp(-12*this.pushAge)));
    this.pushAge=0; this.cutSide=side;
  }
  shake(a) { this.trauma = Math.min(1, this.trauma + a); }
  kick(f) { this.fovKick = Math.max(this.fovKick, f); }
  snapBehind(yaw) { this.yaw = yaw + Math.PI; this.idle = 9; }
  // scripted shot: fn(t) -> { pos:[x,y,z], tgt:[x,y,z], fov }
  play(fn, dur) { this.cine = fn; this.cineT = 0; this.cineDur = dur || 1e9; }
  stopCine() { this.cine = null; }
  // Where the follow camera stands for the yaw, pitch, distance and target it holds now (no input, no shake), as a scripted
  // shot's { pos, tgt, fov }: a shot that ends on this hands over to play without a jump.
  // At blade range the eye line is eight metres overhead. Open the lens
  // and tilt up as the gap closes, keeping the heroine's feet below the seal.
  throneNear(p, q) { return clamp((10 - Math.hypot(p.x-q.x, p.z-q.z))/8, 0, 1); }
  throneDistance(p,q) { return 7.65 + 1.42*this.throneNear(p,q); }
  followPose(G) {
    const cam = this.cam, cp = Math.cos(this.pitch), d = this.distT * this.zoomK, rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const y = Math.max(this.target.y + Math.sin(this.pitch) * d + 0.15, (G && G.stage ? G.stage.groundY : 0) + 0.25);
    const narrow = cam.aspect < 1 ? 1 - cam.aspect : 0;
    return { pos: [this.target.x + Math.sin(this.yaw) * cp * d + rx * this.side, y, this.target.z + Math.cos(this.yaw) * cp * d + rz * this.side],
      tgt: [this.target.x + rx * this.side, this.target.y, this.target.z + rz * this.side], fov: (this.fovBase + (G?.stage?.name==='regalia'?4:0) + narrow * 40) / (1 + narrow * 0.8) };
  }
  update(dt, rawDt, player, input, G) {
    const cam = this.cam;
    const dragon = G?.state === 'play' && !G.cinematic && G.flow?.boss?.alive && G.flow.boss.dragonActive ? G.flow.boss : null;
    const throne = G?.stage?.name==='regalia' && player && this.focus && this.focusW>.01;
    const nearThrone = throne ? this.throneNear(player.pos,this.focus) : 0;
    const streetPitch = G?.stage?.name==='akiba' ? .134 : G?.stage?.name==='stage1' ? .168 : .27;
    const dragonEdge = dragon && player && G.stage?.arena ? Math.max(0,Math.min(1,(Math.hypot(player.pos.x-(G.stage.cx||0),player.pos.z-(G.stage.cz||0))-(G.stage.arena-4))/2)) : 0;
    // Read the wind-up before the wings rise, so a leaping strike does not leave
    // the camera behind. The ground warning and the player's feet stay in view.
    const flight = dragon?.art?.active?.kind === 'flight' ? dragon.art.active : null;
    const rising = flight ? 1.2*Math.min(1,Math.max(0,(.913-flight.age/flight.end)/.15)) :
      dragon && ['slam', 'transform', 'pillars'].includes(dragon.art?.active?.kind) ? 1 : 0;
    if(flight)this.loftT=Math.max(this.loftT,rising*.57);
    this.dragonRise = dragon ? this.dragonRise + (rising - this.dragonRise) * follow(rawDt, 4.5) : 0;
    // A small push and roll with acceleration, independent of combat timing.
    const controlled = !!input && !this.cine && !!player;
    const reduced = !!this.motionPref?.matches;
    const motion = reduced ? .18 : 1;
    const run=controlled && player.state==='run' ? Math.min(1,player.speed/9.65) : 0;
    const dash=controlled && player.state==='dodge';
    const skill=controlled && player.state==='skill' && player.skillPhase===1;
    const lunge=controlled && player.state==='attack' && player.lunge && player.lunge.done<player.lunge.d;
    const pursuit = controlled && player.state==='attack' && player.lunge?.pursuit;
    const drive=dash ? clamp(1-player.dodgeT/.30,0,1) : skill ? clamp(1-(player.t-.10)/.22,0,1) :
      lunge ? pursuit ? .98 : Math.min(.62,player.lunge.d*.17) : 0;
    // The direction of travel is independent of which enemy she is facing.
    // Strafe has transverse flow. Backstep pulls the street into the frame.
    const heading = (dash ? player.dodgeYaw : run && player.vel ? Math.atan2(player.vel.x, player.vel.z) : player?.yaw || 0) - this.forwardYaw;
    const velocity = drive + .30*run;
    this.drift += (velocity*Math.sin(heading)-this.drift)*follow(rawDt,23);
    this.forward += (velocity*Math.cos(heading)-this.forward)*follow(rawDt,23);
    this.pace += (run-this.pace)*follow(rawDt,run>this.pace?11:7);
    const draw = controlled && player.state==='charge' ? Math.min(1,player.charge/.72) :
      controlled && player.state==='skill' && !skill ? .85 : 0;
    this.windUp += (draw-this.windUp)*follow(rawDt,draw>0?14:27);
    if(!controlled){
      this.push=this.pass=this.surge=this.drift=this.forward=this.bank=this.windUp=this.pace=this.skim=0;
      G?.post?.u?.uFlow?.value.set(0,0,0,0);
      G?.post?.u?.uCenter?.value.set(.5,.5);
    }
    if(this.pushAge===0)this.parryBeat=player?.sinceParry<.06 ? 1 : 0;
    this.pushAge+=rawDt;
    // The first 45 ms catch the strike. A much softer return follows it.
    // Work in real seconds so the camera settles even during hit-stop.
    const beat=this.push*Math.exp(-10*this.pushAge), recoil=motion*beat*Math.sin(27*this.pushAge);
    this.surge+=(drive-this.surge)*follow(rawDt,drive>this.surge?35:13);
    this.speedLines=controlled ? motion*Math.min(1, this.surge*1.05+beat*.94+.34*this.pace**3) : 0;
    this.bank += (motion*((controlled ? player.turnLean||0 : 0)*.0025-.058*this.drift)-this.bank)*follow(rawDt,14);
    // Pull out through the trailing cuts so both ends of the rush are in
    // shot. Let a manual look override any automated turn after crossing.
    if(skill && this.focus && player.t<.24 && !dragon) this.pass=.68;
    this.pass=Math.max(0,this.pass-rawDt);
    const passing=Math.min(1,this.pass*3.25);
    if (cam.aspect>=1 || !passing || !this.focus) this.closeCross=false;
    else if (skill && player.dashRun?.from) {
      const from=player.dashRun.from;
      this.closeCross=Math.hypot(from.x-this.focus.x,from.z-this.focus.z)<6;
    }
    const portraitPass = this.closeCross && controlled && !dragon && this.focusW>.1;
    let extraRoom=0;
    this.shakeT += rawDt;
    this.trauma = Math.max(0, this.trauma - rawDt * 1.9);
    this.fovKick = Math.max(0, this.fovKick - rawDt * 26);
    const sh = this.trauma * this.trauma * motion;
    const sx = (Math.sin(this.shakeT * 71.3) + Math.sin(this.shakeT * 94.7 + 1.3)) * 0.5 * sh;
    const sy = (Math.sin(this.shakeT * 83.1 + 2.1) + Math.sin(this.shakeT * 99.9)) * 0.5 * sh;
    if (this.cine) {
      this.cineT += rawDt;
      const s = this.cine(this.cineT, Math.min(1, this.cineT / this.cineDur));
      if (s) {
        cam.position.set(s.pos[0] + sx * 0.12, s.pos[1] + sy * 0.12, s.pos[2]);
        if (s.up) cam.up.set(...s.up);
        else cam.up.set(Math.sin((s.roll || 0)), Math.cos((s.roll || 0)), 0);
        cam.lookAt(s.tgt[0], s.tgt[1], s.tgt[2]);
        const cf = (s.fov || 50) * (cam.aspect < 1 ? 1 + (1 - cam.aspect) * 0.8 : 1);
        if (cam.fov !== cf) { cam.fov = cf; cam.updateProjectionMatrix(); }
        return;
      }
    }
    cam.up.set(0, 1, 0);
    const lx = input ? input.look.x : 0, ly = input ? input.look.y : 0;
    if (lx || ly) { this.yaw -= lx * 0.0032; this.pitch = Math.min(1.05, Math.max(-0.12, this.pitch + ly * 0.0026)); this.idle = 0; } else this.idle += rawDt;
    // auto framing
    if (player) {
      const moving = player.speed > 1.5;
      if (this.focus && this.focusW > 0) {
        // frame the pair from slightly off the line between them and a little higher, so the heroine never hides her target
        const base = Math.atan2(player.pos.x - this.focus.x, player.pos.z - this.focus.z);
        const off = ((this.yaw - base + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        if (!this.focusSide || Math.abs(off) > 0.5) this.focusSide = off >= 0 ? 1 : -1;
        const want = base + this.focusSide * 0.38;
        const k = this.idle > 0.6 ? (portraitPass ? Math.min(.55,this.focusW) : this.focusW) : this.focusW * 0.15;
        const nextYaw = lerpAngle(this.yaw, want, follow(rawDt, this.whip > 0 ? 6.8 : (flight ? 3 : 1.7+5.3*passing)*k));
        this.yaw = portraitPass ? this.yaw+clamp(nextYaw-this.yaw,-6*rawDt,6*rawDt) : nextYaw;
        this.whip = Math.max(0, this.whip - rawDt);
        if (this.idle > 0.8) this.pitch += ((dragon ? .32 : G?.stage?.name==='moonBay' ? .184 : throne ? .012-.114*nearThrone : streetPitch) - this.pitch) * follow(rawDt, throne ? 4.5 : 0.9);
      } else if (moving && this.idle > 1.0) {
        const want = player.yaw + Math.PI;
        this.yaw = lerpAngle(this.yaw, want, follow(rawDt, 0.9));
        this.pitch += (0.2 - this.pitch) * follow(rawDt, 0.8);
      }
      _t.set(player.pos.x, player.pos.y + this.height, player.pos.z);
      if (this.focus && this.focusW > 0) { _v.copy(this.focus).sub(_t); _v.y = 0; const d = _v.length(); _t.addScaledVector(_v, (dragon ? Math.min(.45,3.4/Math.max(d,.5)) : Math.min(.28+.21*passing, (.7+3.4*passing) / Math.max(d, .5))) * this.focusW); }
      if (dragon) _t.y += (dragon.pos.y + 3.45 + dragonEdge*.65 + this.dragonRise*1.5 - _t.y) * (.58+dragonEdge*.22);
      if(throne) _t.y += (2.49+.63*nearThrone-this.height)*clamp(this.focusW/.9,0,1);
      _t.y += this.loft * 2.0;
      if (portraitPass) {
        // During a through-cut the nearer of the two subjects switches.
        // Use their midpoint and bias toward the nearer one in perspective.
        const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
        const x=(player.pos.x-this.focus.x)*.5, z=(player.pos.z-this.focus.z)*.5;
        const lateral=x*c-z*s, depth=x*s+z*c;
        const mix=passing*clamp(this.focusW/.35,0,1);
        const bias=lateral*depth/Math.max(4,this.dist);
        _t.x+=(player.pos.x-x+c*bias-_t.x)*mix;
        _t.z+=(player.pos.z-z-s*bias-_t.z)*mix;
        // Anticipate the widest moment of the orbit before she reaches
        // the end of her dash. Pull back only as much as the phone needs.
        const end=player.dashRun?.to || player.pos;
        const span=Math.hypot(end.x-this.focus.x,end.z-this.focus.z);
        const width=Math.tan((this.fovBase+40*(1-cam.aspect))*Math.PI/360)*cam.aspect;
        extraRoom=mix*clamp(span*.60/width-this.distT*this.zoomK-1.72,0,6.5);
      }
      // Keep a fast side dodge within the portrait frame.
      this.target.lerp(_t, follow(rawDt, portraitPass ? 38 : 11+Math.abs(this.drift)*(cam.aspect<1?27:10)));
      if (controlled && !dragon && !portraitPass && (pursuit || dash || skill || this.surge>.15)) {
        // Bound lag in camera space rather than snapping to the player.
        // A pursuit can cover 7.5 m in a handful of frames, even towards
        // the lens, where the available width shrinks the fastest.
        const x=player.pos.x-this.target.x, z=player.pos.z-this.target.z;
        const c=Math.cos(this.yaw), s=Math.sin(this.yaw);
        // Reserve the leading edge for the target at the end of a chase.
        // Fade this lead in with travel, not the animation's startup.
        const lead = pursuit ? clamp(player.lunge.done/3,0,1)*.85 : 0;
        const depth=x*s+z*c+lead*Math.cos(player.yaw-this.yaw);
        const rear=Math.max(0,depth-.24*this.dist);
        const width = Math.max(1,this.dist-depth+rear)*cam.aspect*.34;
        const halfWidth = Math.max(.01,width-lead);
        const side=x*c-z*s+lead*Math.sin(player.yaw-this.yaw);
        const over=side-clamp(side,-halfWidth,halfWidth);
        this.target.x+=c*over+s*rear;
        this.target.z+=c*rear-s*over;
      }
    }
    this.loft += (this.loftT - this.loft) * follow(rawDt, 4.5); this.loftT = 0;
    this.dist += (this.distT * this.zoomK + this.dragonRise*2.4 + this.loft * 3.0 + 1.72*passing + extraRoom - this.dist) * follow(rawDt, 3.5+(extraRoom>0 ? 8 : 6)*passing);
    // Move in while opening the lens. The subject keeps its size but near
    // objects sweep past much faster. Leave the boss and manual aim room.
    const rush = motion*(.95*this.pace + this.surge*.69)*(dragon ? 0 : 1-.51*passing);
    const low = rush * clamp(this.idle*2,0,1) * clamp((this.pitch+.02)*6,0,1);
    this.skim += (low-this.skim)*follow(rawDt,13);
    // A low angle for the eclipse only while the boss is transforming.
    // Relinquish framing on manual aim, well before the seven strokes.
    const total = G?.stage?.setEclipse && G.flow?.boss?.state === 'eclipse' ? G.flow.boss.t : 0;
    const framing = clamp(total*1.44,0,1)*clamp((2.56-total)*1.35,0,1)*clamp(this.idle*2,0,1)*motion;
    const dip = framing*framing*(3-2*framing);
    const pitch = this.pitch - this.loft * .21 - .087*this.skim - (.07+this.pitch)*dip, cp = Math.cos(pitch), spi = Math.sin(pitch);
    const dolly = this.dist - Math.min(.55,this.dist*.12)*rush;
    _p.set(this.target.x + Math.sin(this.yaw) * cp * dolly, this.target.y + spi * dolly + 0.15, this.target.z + Math.cos(this.yaw) * cp * dolly);
    const minY = (G && G.stage ? G.stage.groundY : 0) + 0.25;
    if (_p.y < minY) _p.y = minY;
    // The large body needs a wider shot, while the camera stays inside the
    // architectural perimeter instead of retreating through castle columns.
    if (dragon && G.stage?.arena) {
      const cx=G.stage.cx||0,cz=G.stage.cz||0,dx=_p.x-cx,dz=_p.z-cz,r=Math.hypot(dx,dz),limit=G.stage.arena+1.8;
      if(r>limit){_p.x=cx+dx*limit/r;_p.z=cz+dz*limit/r;_p.y=Math.max(_p.y,minY+6.1);}
    }
    // right vector for side offset and shake
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const strike = recoil * this.cutSide * .117, offset = this.side + strike;
    cam.position.set(_p.x + rx * (offset + sx * 0.18), _p.y + sy * 0.16, _p.z + rz * (offset + sx * 0.18));
    cam.lookAt(this.target.x + rx * offset, this.target.y + sy * 0.09, this.target.z + rz * offset);
    const lift = motion*(this.pace*8.3 + this.surge*5.8 + this.fovKick - this.windUp*3.8);
    const f = this.fovBase + (throne?4+5*nearThrone:0) + Math.min(16.5,lift) - recoil*(throne?3.4:6.9) + (cam.aspect < 1 ? (1 - cam.aspect) * 40 : 0) + (dragon ? 5 : 0) + dragonEdge*22 + this.dragonRise*8 + this.loft * 9 + 7*dip;
    // In portrait the outstretched neck crosses the narrow side of the
    // frame before the chest does. Pan only when the jaw leaves the inner
    // frame, and only as far as the floor at the player's feet permits.
    let pan=0;
    if(dragon && cam.aspect<1.15 && this.idle>.4 && dragon.dragon?.mouthAnchor){
      cam.updateMatrixWorld();
      const half=Math.tan(f*Math.PI/360)*cam.aspect;
      _v.setFromMatrixPosition(dragon.dragon.mouthAnchor.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
      _t.copy(player.pos).applyMatrix4(cam.matrixWorldInverse);
      const jaw=Math.atan2(_v.x,-_v.z),feet=Math.atan2(_t.x,-_t.z);
      const edge=Math.atan(.67*half),floor=Math.atan(.79*half);
      const excess=jaw-Math.max(-edge,Math.min(edge,jaw));
      pan=-Math.max(feet-floor,Math.min(feet+floor,excess));
    }
    this.dragonPan=dragon ? this.dragonPan+(pan-this.dragonPan)*follow(rawDt,13) : 0;
    if(this.dragonPan)cam.rotateY(this.dragonPan);
    cam.rotateZ(sx * 0.015 + this.bank + .033*recoil*this.cutSide);
    if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
    const u = G?.post?.u;
    if (controlled && u?.uFlow) {
      // Anchor the protected, sharp region to the crossing of the weapons.
      // The post shader only bends the edges around that contact.
      const shock = reduced ? 0 : beat * (dash || (skill && !player.skillHitN) ? 0 : 1);
      u.uFlow.value.set(motion*this.drift,motion*this.forward, this.parryBeat ? -shock : shock, Math.min(1,this.pushAge*5));
      const center = u.uCenter.value;
      if (shock>.045) {
        cam.updateMatrixWorld();
        _v.copy(player.pos); _v.y+=1.1;
        if (this.parryBeat && player.bladeBase && player.bladeTip) _v.copy(player.bladeBase).lerp(player.bladeTip,.4);
        else if (this.focus && this.focusW>.1) {
          _v.x+=(this.focus.x-_v.x)*.65;
          _v.z+=(this.focus.z-_v.z)*.65;
        }
        _v.project(cam);
        if (_v.z < 1 && _v.z > -1) center.set(.5+clamp(.5*_v.x,-.20,.20),.5+clamp(.5*_v.y,-.15,.15));
      } else {
        const k=follow(rawDt,20);
        center.x+=(.5-center.x)*k; center.y+=(.5-center.y)*k;
      }
    }
  }
  // camera-relative ground basis (forward, right) as yaw angle
  get forwardYaw() { return this.yaw + this.dragonPan + Math.PI; }
}
