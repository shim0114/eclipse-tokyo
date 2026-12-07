// Third-person action camera with target framing, shake, FOV kicks and scripted cinematic overrides.
const _v = new THREE.Vector3(), _t = new THREE.Vector3(), _p = new THREE.Vector3();
const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };

export class GameCamera {
  constructor(camera) {
    this.cam = camera;
    this.yaw = Math.PI; this.pitch = 0.2; this.dist = 4.1; this.distT = 4.1;
    this.target = new THREE.Vector3(0, 1.2, 0);
    this.trauma = 0; this.shakeT = 0;
    this.fovBase = 50; this.fovKick = 0;
    this.idle = 0;
    this.cine = null; this.cineT = 0;
    this.focus = null; // Vector3 to keep in frame (enemy / boss)
    this.focusW = 0;
    this.height = 1.28;
    this.side = 0.0;
    this.zoomK = 1;
    this.dragonRise = 0;
    // loft: someone the fight is about has left the floor (a duel art sets loftT every frame she is up; it falls back by
    // itself). The camera drops back and lower and opens, so that she and the floor under her opponent are both in frame.
    this.loft = 0; this.loftT = 0;
    // whip: seconds for which the camera comes round to its target quickly (she has just crossed to the heroine's other side)
    this.whip = 0;
  }
  shake(a) { this.trauma = Math.min(1, this.trauma + a); }
  kick(f) { this.fovKick = Math.max(this.fovKick, f); }
  snapBehind(yaw) { this.yaw = yaw + Math.PI; this.idle = 9; }
  // scripted shot: fn(t) -> { pos:[x,y,z], tgt:[x,y,z], fov }
  play(fn, dur) { this.cine = fn; this.cineT = 0; this.cineDur = dur || 1e9; }
  stopCine() { this.cine = null; }
  // Where the follow camera stands for the yaw, pitch, distance and target it holds now (no input, no shake), as a scripted
  // shot's { pos, tgt, fov }: a shot that ends on this hands over to play without a jump.
  followPose(G) {
    const cam = this.cam, cp = Math.cos(this.pitch), d = this.distT * this.zoomK, rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const y = Math.max(this.target.y + Math.sin(this.pitch) * d + 0.15, (G && G.stage ? G.stage.groundY : 0) + 0.25);
    const narrow = cam.aspect < 1 ? 1 - cam.aspect : 0;
    return { pos: [this.target.x + Math.sin(this.yaw) * cp * d + rx * this.side, y, this.target.z + Math.cos(this.yaw) * cp * d + rz * this.side],
      tgt: [this.target.x + rx * this.side, this.target.y, this.target.z + rz * this.side], fov: (this.fovBase + narrow * 40) / (1 + narrow * 0.8) };
  }
  update(dt, rawDt, player, input, G) {
    const cam = this.cam;
    const dragon = G?.state === 'play' && !G.cinematic && G.flow?.boss?.alive && G.flow.boss.dragonActive ? G.flow.boss : null;
    const dragonEdge = dragon && player && G.stage?.arena ? Math.max(0,Math.min(1,(Math.hypot(player.pos.x-(G.stage.cx||0),player.pos.z-(G.stage.cz||0))-(G.stage.arena-4))/2)) : 0;
    // Read the wind-up before the wings rise, so a leaping strike does not leave
    // the camera behind. The ground warning and the player's feet stay in view.
    const rising = dragon && ['slam', 'transform'].includes(dragon.art?.active?.kind) ? 1 : 0;
    this.dragonRise = dragon ? this.dragonRise + (rising - this.dragonRise) * Math.min(1, rawDt * 4.5) : 0;
    this.shakeT += rawDt;
    this.trauma = Math.max(0, this.trauma - rawDt * 1.9);
    this.fovKick = Math.max(0, this.fovKick - rawDt * 26);
    const sh = this.trauma * this.trauma;
    const sx = (Math.sin(this.shakeT * 71.3) + Math.sin(this.shakeT * 113.7 + 1.3)) * 0.5 * sh;
    const sy = (Math.sin(this.shakeT * 83.1 + 2.1) + Math.sin(this.shakeT * 127.9)) * 0.5 * sh;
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
        const k = this.idle > 0.6 ? this.focusW : this.focusW * 0.15;
        this.yaw = lerpAngle(this.yaw, want, Math.min(1, rawDt * (this.whip > 0 ? 6.5 : 1.6 * k))); this.whip = Math.max(0, this.whip - rawDt);
        if (this.idle > 0.8) this.pitch += ((dragon ? .32 : .27) - this.pitch) * Math.min(1, rawDt * 0.9);
      } else if (moving && this.idle > 1.0) {
        const want = player.yaw + Math.PI;
        this.yaw = lerpAngle(this.yaw, want, Math.min(1, rawDt * 0.9));
        this.pitch += (0.2 - this.pitch) * Math.min(1, rawDt * 0.8);
      }
      _t.set(player.pos.x, player.pos.y + this.height, player.pos.z);
      if (this.focus && this.focusW > 0) { _v.copy(this.focus).sub(_t); _v.y = 0; const d = _v.length(); _t.addScaledVector(_v, (dragon ? Math.min(.45,3.4/Math.max(d,.5)) : Math.min(0.28, 0.7 / Math.max(d, 0.5))) * this.focusW); }
      if (dragon) _t.y += (dragon.pos.y + 2.35 + dragonEdge*.8 + this.dragonRise*2.4 - _t.y) * (.58+dragonEdge*.22);
      _t.y += this.loft * 2.0;
      this.target.lerp(_t, Math.min(1, rawDt * 11));
    }
    this.loft += (this.loftT - this.loft) * Math.min(1, rawDt * 4.5); this.loftT = 0;
    this.dist += (this.distT * this.zoomK + this.dragonRise*2.4 + this.loft * 3.0 - this.dist) * Math.min(1, rawDt * 3.5);
    const pitch = this.pitch - this.loft * .21, cp = Math.cos(pitch), spi = Math.sin(pitch);
    _p.set(this.target.x + Math.sin(this.yaw) * cp * this.dist, this.target.y + spi * this.dist + 0.15, this.target.z + Math.cos(this.yaw) * cp * this.dist);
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
    cam.position.set(_p.x + rx * (this.side + sx * 0.22), _p.y + sy * 0.2, _p.z + rz * (this.side + sx * 0.22));
    cam.lookAt(this.target.x + rx * this.side, this.target.y + sy * 0.1, this.target.z + rz * this.side);
    cam.rotateZ(sx * 0.02);
    const f = this.fovBase + this.fovKick + (cam.aspect < 1 ? (1 - cam.aspect) * 40 : 0) + dragonEdge*18 + this.dragonRise*7 + this.loft * 9;
    if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
  }
  // camera-relative ground basis (forward, right) as yaw angle
  get forwardYaw() { return this.yaw + Math.PI; }
}
