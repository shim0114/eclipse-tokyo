// "Inaba": a palm-sized rabbit-eared navigator drone that follows Kaguya.
import { makeToonSet, applyToonSet, solidSurf } from './toon.js';

const _t = new THREE.Vector3();

export class Companion {
  constructor(scene) {
    const g = new THREE.Group();
    this.sets = [];
    const mk = (geo, surf, outline = true) => { const s = makeToonSet(surf, { outline, shadow: false }); s.uniforms.uOutlineW.value = 0.0014; this.sets.push(s); const m = new THREE.Mesh(geo, applyToonSet(geo, s)); m.frustumCulled = false; return m; };
    const white = solidSurf({ color: [0.96, 0.95, 0.99], spec: 0.5, gloss: 60 });
    const dark = solidSurf({ color: [0.12, 0.11, 0.18], spec: 0.5, gloss: 60 });
    const glow = solidSurf({ color: [0.5, 0.9, 1.0], emis: [1.0, 2.2, 2.8] });
    const pink = solidSurf({ color: [1.0, 0.6, 0.85], emis: [1.6, 0.6, 1.2] });
    const warm=solidSurf({color:[1,.72,.32],spec:.63,gloss:63});
    const ball=(node,p,axes,shade,ink=true)=>{
      const m=mk(new THREE.SphereGeometry(1,20,14),shade,ink);m.scale.set(...axes);m.position.set(...p);node.add(m);return m;
    };
    const drop=(node,pts,scale,shade)=>{
      const geo=new THREE.LatheGeometry(pts.map(([w,h])=>new THREE.Vector2(w,h)),24);
      const o=mk(geo,shade);o.scale.set(...scale);node.add(o);return o;
    };
    // Continuous curved shell and recessed plum-coloured face.
    drop(g,[[0,-.085],[.044,-.076],[.074,-.052],[.102,-.023],[.104,.018],[.081,.062],[.051,.079],[0,.087]],[1,1,.855],white);
    ball(g,[0,.001,.051],[.088,.066,.048],dark);
    this.eyes=[];this.ears=[];
    for(const m of [-1,1]){
      const pivot=new THREE.Group();pivot.position.set(.043*m,.058,-.024);g.add(pivot);
      drop(pivot,[[.009,0],[.022,.037],[.028,.091],[.025,.118],[.014,.149],[.002,.169],[0,.17]],[1,1,.596],white);
      ball(pivot,[0,.086,.011],[.015,.057,.007],pink,false);
      const cap=mk(new THREE.TorusGeometry(.019,.004,7,19),warm);cap.rotation.x=1.571;cap.position.y=.024;pivot.add(cap);
      this.ears.push({piv:pivot,m,a:0,v:0});
      const eye=mk(new THREE.SphereGeometry(.013,12,10),glow,false);
      eye.position.set(.033*m,.005,.094);eye.scale.set(.796,1.5,.446);this.eyes.push(eye);g.add(eye);
      ball(g,[m*.057,-.016,.085],[.013,.005,.006],pink,false);
      const wing=ball(g,[m*.098,-.038,-.024],[.026,.017,.066],white);
      wing.rotation.y=-m*.62;
      const fin=mk(new THREE.OctahedronGeometry(.02),warm);fin.scale.set(.87,1.56,1);fin.position.set(m*.094,.01,.008);g.add(fin);
    }
    const crest=mk(new THREE.OctahedronGeometry(.016),warm);crest.position.set(0,.065,.065);g.add(crest);
    const smile=mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.014,-.013],[0,-.022],[.014,-.013]].map(([x,y])=>new THREE.Vector3(x,y,.098))),13,.0015,5,false),pink,false);
    g.add(smile);
    ball(g,[0,-.043,-.078],[.043,.041,.04],white);
    this.ring=new THREE.Group();this.ring.position.y=-.085;this.ring.rotation.x=Math.PI/2;g.add(this.ring);
    for(const k of [0,1,2]){
      const arc=mk(new THREE.TorusGeometry(.099,.0026,6,19,1.56),glow,false);arc.rotation.z=Math.PI*k*2/3;
      this.ring.add(arc);
    }
    this.group = g; scene.add(g);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.t = Math.random() * 10; this.talk = 0; this.inited = false;
  }
  setVisible(v) { this.group.visible = v; }
  update(dt, player, camera) {
    this.t += dt; this.talk = Math.max(0, this.talk - dt);
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    // hover off her left shoulder, a little behind
    _t.set(player.pos.x + c * 0.62 - s * 0.35, player.pos.y + 1.72 + Math.sin(this.t * 2.1) * 0.05, player.pos.z - s * 0.62 - c * 0.35);
    if (!this.inited) { this.pos.copy(_t); this.inited = true; }
    const old = this.pos.clone();
    this.pos.lerp(_t, 1 - Math.exp(-dt * 4.5));
    this.vel.subVectors(this.pos, old).multiplyScalar(1 / Math.max(dt, 1e-3));
    const g = this.group;
    g.position.copy(this.pos);
    // face where she is facing, glance at the camera while talking
    let yaw = player.yaw;
    if (this.talk > 0 && camera) yaw = Math.atan2(camera.position.x - this.pos.x, camera.position.z - this.pos.z);
    let d = ((yaw - g.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    g.rotation.y += d * Math.min(1, dt * 6);
    g.rotation.z = Math.sin(this.t * 1.3) * 0.08;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    for (const e of this.ears) {
      const target = -Math.min(1.0, sp * 0.12) + (this.talk > 0 ? Math.sin(this.t * 18) * 0.25 : 0);
      e.v += ((target - e.a) * 90 - e.v * 9) * Math.min(dt, 0.033); e.a += e.v * Math.min(dt, 0.033);
      e.piv.rotation.x = e.a; e.piv.rotation.z = -e.m * (0.22 + Math.sin(this.t * 2 + e.m) * 0.04);
    }
    const blink = 1-.92*Math.exp(-(((this.t%3.46-.22)/.053)**2));
    for (const e of this.eyes) e.scale.y = 1.5 * blink * (this.talk > 0 ? 1.15 : 1);
    this.ring.rotation.z += dt * 3;
  }
}
