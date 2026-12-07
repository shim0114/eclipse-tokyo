import { FACE } from '../char/face_tex.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const V3 = () => new THREE.Vector3();
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
const at = V3(), local = V3(), eye = V3(), other = V3();
const isVisible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

// Intersect the rendered, posed character, rather than a rectangle over the
// screen. In particular a back/side view must never select the front of her shirt.
export function pickLobbyZone(h, camera, rect, x, y) {
  if (!h?.group.visible || !rect.width || !rect.height) return null;
  h.group.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  pointer.set((x - rect.left) / rect.width * 2 - 1, 1 - (y - rect.top) / rect.height * 2);
  ray.setFromCamera(pointer, camera);
  const entries = [];
  const add = (mesh, zone) => { if (mesh && isVisible(mesh)) entries.push({ mesh, zone }); };
  add(h.body?.mesh, 'body'); add(h.skirt?.mesh, 'cloth');
  for (const layer of h.garments || []) add(layer.mesh, /jacket/.test(layer.name) ? 'body' : /sleeve/.test(layer.name) ? 'arm' : 'cloth');
  for (const gear of h.gear || []) add(gear, gear.userData?.lobbyZone || 'cloth');
  add(h.head?.mesh, 'face'); add(h.hairCap?.mesh, 'head');
  for (const hand of h.hands || []) add(hand.mesh, 'hand');
  h.headRibbon?.traverse((o) => { if (o.isMesh) add(o, 'ears'); });
  if (h.bladeOn > .5) h.sword?.group.traverse((o) => { if (o.isMesh) add(o, 'sword'); });
  const hits = ray.intersectObjects(entries.map((e) => e.mesh), false);
  if (!hits.length) return null;
  const hit = hits[0], entry = entries.find((e) => e.mesh === hit.object);
  let where = entry.zone;
  if (where === 'face' || where === 'head') {
    h.rig.b('head').worldToLocal(local.copy(hit.point));
    h.rig.b('head').worldToLocal(eye.copy(camera.position));
    // Hair, the crown and the back of the head can be stroked. The face remains
    // a separate light tap target; closed eyes do not enlarge its hit area.
    where = where === 'head' || local.y > .10 || eye.z < 0 ? 'head' : 'face';
  } else if (where === 'body') {
    const chest = h.rig.b('chest');
    chest.worldToLocal(local.copy(hit.point)); chest.worldToLocal(eye.copy(camera.position));
    if (eye.z > .10 && local.z > .025 && local.y > .035 && local.y < .205 && Math.abs(local.x) < .15) where = 'chest';
    else {
      h.rig.b('hips').worldToLocal(local.copy(hit.point));
      where = local.y > .17 ? 'arm' : 'cloth';
    }
  }
  return { where, point: hit.point, object: hit.object };
}

// Once a real head hit starts a stroke, a generous projected crown keeps the
// gesture stable across fine strands and tiny silhouette gaps. No new region is
// selected by this helper, and leaving the crown ends the stroke.
export function insideHeadStroke(h, camera, rect, x, y) {
  const head = h.rig.b('head');
  head.localToWorld(at.set(0, .115, 0));
  other.copy(at); other.y += .12;
  at.project(camera); other.project(camera);
  if (at.z < -1 || at.z > 1) return false;
  const cx = rect.left + (at.x * .5 + .5) * rect.width;
  const cy = rect.top + (.5 - at.y * .5) * rect.height;
  const radius = Math.max(18, Math.abs(other.y - at.y) * .5 * rect.height);
  return Math.pow((x - cx) / (radius * 1.18), 2) + Math.pow((y - cy) / (radius * 1.2), 2) < 1;
}

// One additive layer, evaluated immediately before the normal animator/IK and
// spring pass. There are no animation wrappers and no second physics update.
export class LobbyMotion {
  constructor(G, random = Math.random) {
    this.G = G; this.random = random; this.owner = null; this.reset();
  }
  reset() {
    this.release();
    this.t = 0; this.phase = this.random() * Math.PI * 2; this.breathPhase = this.phase;
    this.weightFrom = 0; this.weightTo = (this.random() * 2 - 1) * .75;
    this.weightAge = 0; this.weightSpan = 3.5 + this.random() * 3;
    this.settleWait = 2.5 + this.random() * 4; this.settle = null;
    this.reaction = null; this.pet = 0; this.petAge = 10; this.petDirection = 0;
    this.actionWeight = 1; this.pending = [];
  }
  bind(p) {
    if (this.owner === p.h) return;
    this.release();
    const h = this.owner = p.h;
    this.animator = p.anim;
    this.saved = {
      breath: p.anim.breath, gain: h.jiggleGain,
      settings: h.secondaryMotion ? { ...h.secondaryMotion } : undefined,
      springs: h.jiggles.map((j) => ({ freq: j.freq, damp: j.damp, soft: j.soft, drive: j.drive.clone() })),
      wind: h.hair?.wind.clone(),
    };
  }
  release() {
    const h = this.owner, s = this.saved;
    if (h && s) {
      this.animator.breath = s.breath;
      // The global motion option can change while a lobby panel is open.
      // Respect that new choice when handing the heroine back to combat.
      h.jiggleGain = Number.isFinite(this.G.jiggle) ? this.G.jiggle : s.gain;
      h.secondaryMotion = s.settings ? { ...s.settings, gain: h.jiggleGain } : undefined;
      for (let i = 0; i < h.jiggles.length; i++) {
        const j = h.jiggles[i], old = s.springs[i];
        if (old) { j.freq = old.freq; j.damp = old.damp; j.soft = old.soft; j.drive.copy(old.drive); }
      }
      if (h.hair && s.wind) h.hair.wind.copy(s.wind);
    }
    this.owner = null; this.saved = null; this.animator = null;
  }
  suspend() {
    this.release(); this.reaction = null; this.pet = 0; this.petAge = 10; this.pending = [];
  }
  stroke(dx) {
    this.petAge = 0;
    this.petDirection += (clamp(dx / 14, -1, 1) - this.petDirection) * .24;
  }
  react(where) {
    this.reaction = { kind: where, age: 0, span: where === 'head' ? 2.7 : 2.3, side: this.random() < .5 ? -1 : 1 };
    if (where === 'chest') this.pending.push(['bust', { x: .012 * this.reaction.side, y: .055, z: -.085 }]);
    else if (where === 'cloth') this.pending.push(['hips', { x: .045 * this.reaction.side, y: .026, z: .012 }]);
    else if (where === 'arm' || where === 'hand') this.pending.push(['all', { x: .022 * this.reaction.side, y: .018, z: -.012 }]);
    // Repeated taps replace, rather than stack, a response.
    if (this.pending.length > 2) this.pending.splice(0, this.pending.length - 2);
  }
  pose(dt) {
    const G = this.G, p = G.player;
    if (!G.lobby?.on || G.state !== 'title' || G.studio?.on || !p?.h.group.visible) { this.suspend(); return; }
    this.bind(p);
    dt = Number.isFinite(dt) ? clamp(dt, 0, .05) : 0;
    this.t += dt; this.weightAge += dt; this.petAge += dt;
    const h = p.h, A = p.anim, v = G.studio?.params || {};
    const param = (k, def, lo, hi) => Number.isFinite(v[k]) ? clamp(v[k], lo, hi) : def;
    const breathAmount = param('breathAmount', .85, 0, 3), breathSpeed = param('breathSpeed', 1, .3, 2.5);
    const hairSway = param('hairSway', .5, 0, 2);
    const globalGain = Number.isFinite(G.jiggle) ? clamp(G.jiggle, 0, 1.5) : 1;
    h.setSecondaryMotion?.({ gain: Math.min(3, param('secondaryGain', 1, 0, 3) * globalGain), softness: param('softness', .45, 0, 1), asymmetry: param('asymmetry', .25, 0, 1) });
    A.breath = 0;
    if (this.weightAge >= this.weightSpan) {
      this.weightFrom = this.weightTo;
      this.weightTo = (this.random() * 2 - 1) * .95;
      this.weightAge = 0; this.weightSpan = 4.3 + this.random() * 4.2;
    }
    const w = this.weightFrom + (this.weightTo - this.weightFrom) * smooth(this.weightAge / this.weightSpan);
    const activeClip = A.cur && !A.cur.loop && !A.done;
    this.actionWeight += ((activeClip ? .28 : 1) - this.actionWeight) * (1 - Math.exp(-dt * 4));
    const k = this.actionWeight, t = this.t;
    this.breathPhase += dt * (1.75 + .14 * Math.sin(t * .17 + this.phase)) * breathSpeed;
    const br = (Math.sin(this.breathPhase) * .88 + Math.sin(this.breathPhase * .51 + 1.6) * .12) * breathAmount;
    // Keep weight changes inside the planted feet; larger shifts belong to the
    // authored step in lobbyShift, which moves the feet along with the pelvis.
    const shift = (w * .016 + Math.sin(t * .47 + this.phase) * .002) * k;
    A.add[0] += shift; A.add[1] += (br * .0015 - Math.abs(w) * .003) * k;
    A.add[2] += Math.sin(t * .31 + this.phase) * .004 * k;
    A.add[4] += w * 1.4 * k; A.add[5] -= w * 1.1 * k;
    A.add[6] -= br * .42; A.add[8] += w * .85 * k;
    A.add[9] -= br * 1.05; A.add[10] -= w * .85 * k;
    A.add[11] += (w * 1.45 + Math.sin(t * .63 + .8) * .34) * k;
    A.add[13] += Math.sin(t * .37 + this.phase) * .75 * k;
    A.add[17] += Math.sin(t * .43 + .4) * .65 * k;
    // A slow shoulder release occasionally accompanies a change of support.
    if (!this.settle) {
      this.settleWait -= dt;
      if (this.settleWait <= 0) this.settle = { age: 0, span: 2.5 + this.random(), side: this.random() < .5 ? -1 : 1, sent: false };
    }
    if (this.settle) {
      const s = this.settle; s.age += dt;
      const u = clamp(s.age / s.span, 0, 1), b = Math.pow(Math.sin(u * Math.PI), 2) * k;
      A.add[0] += s.side * b * .004; A.add[1] -= b * .002;
      A.add[9] += b * .7; A.add[62] -= b * 1.5; A.add[65] += b * 1.15;
      if (!s.sent && u > .38) {
        s.sent = true;
        this.pending.push(['all', { x: s.side * .018 * k, y: -.018 * k, z: .008 * k }]);
      }
      if (u >= 1) { this.settle = null; this.settleWait = 4 + this.random() * 7; }
    }
    this.pet += ((this.petAge < .18 ? 1 : 0) - this.pet) * (1 - Math.exp(-dt * 7));
    let happy = this.pet, shy = 0, side = 1;
    if (this.reaction) {
      const r = this.reaction; r.age += dt; side = r.side;
      const envelope = smooth(r.age / .18) * (1 - smooth((r.age - .35) / (r.span - .35)));
      if (r.kind === 'head') happy = Math.max(happy, envelope * .7);
      else if (r.kind === 'chest' || r.kind === 'face') shy = envelope * (r.kind === 'face' ? .5 : 1);
      else { A.add[10] += side * envelope * 2.2; A.add[17] += side * envelope * 1.8; }
      if (r.age >= r.span) this.reaction = null;
    }
    A.add[12] -= happy * .8; A.add[15] -= happy * 2.2;
    A.add[17] += happy * (1.1 + this.petDirection * 2.2);
    A.add[2] -= shy * .012; A.add[9] += shy * 3.1;
    A.add[15] += shy * 3.3; A.add[16] += shy * side * 7;
    A.add[31] += shy * .06; A.add[32] += shy * .045;
    A.add[62] -= shy * 2.5; A.add[65] += shy * 2.5;
    h.blush = Math.max(h.blush || 0, happy * .34, shy * .82);
    if (happy > .25) { h.setExpression(FACE.smileClosed); p.idleFaceT = Math.max(p.idleFaceT || 0, 2.3); }
    if (shy > .1) {
      if (this.reaction?.age > .4) h.setExpression(FACE.soft);
      h.gazeAway = Math.max(h.gazeAway || 0, .12); h.gazeAwayX = side * .0038;
      p.idleFaceT = Math.max(p.idleFaceT || 0, 2.1);
    }
    for (let i = 0; i < Math.min(2, h.jiggles.length); i++) h.jiggles[i].drive.set(0, br * .0015, br * .0017);
    if (h.hair && this.saved.wind) {
      h.hair.wind.copy(this.saved.wind);
      h.hair.wind.x += (Math.sin(t * .72 + this.phase) * .16 + happy * this.petDirection * .11) * hairSway;
      h.hair.wind.z += Math.cos(t * .41 + .3) * .075 * hairSway;
    }
    for (const [region, impulse] of this.pending) h.impulseSecondary?.(region, impulse);
    this.pending.length = 0;
  }
}
