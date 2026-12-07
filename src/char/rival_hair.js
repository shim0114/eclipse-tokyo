// NPC-only back hair. The normal heroine hairstyles use their original path.
import { makeToonSet, applyToonSet, solidSurf } from './toon.js';
import { hairUniforms, rivalPortrait } from './heroine_head.js';
import { SoftSystem } from './soft.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = t => t * t * (3 - 2 * t);
const taper = t => Math.min(1, .5 + t * 6) * (1 - .9 * Math.pow(Math.max(0, (t - .58) / .42), 1.5));

class TiedHairSystem extends SoftSystem {
  update(dt) {
    super.update(dt);
    // The loose tendrils use the 60 Hz solver. A tied coil must follow the head
    // on every render frame, including 120 Hz frames with no physics step.
    for (const strand of this.strands) if (strand.pin >= strand.n) {
      for (let i = 0; i < strand.n; i++) {
        strand.pos[i].copy(strand.tgt[i]); strand.prev[i].copy(strand.tgt[i]);
      }
    }
    this._write();
  }
}

function strand(h, points, opt = {}) {
  const rest = points.map(p => h._headLocal(p));
  const out = {
    bone: h.rig.b('head'), rest,
    width: .03, thick: .013, profile: taper, tipExt: .004,
    stiff0: .72, stiff1: .045, stiffPow: 2.6, damping: .95,
    gravityScale: .3, radius: .01, pin: 2, outline: .78,
    ...opt, normal: V(...(opt.normal || [0, 0, -1])).normalize(),
  };
  if (opt.followTorso) {
    const hb = h.rig.baseBind[h.rig.index.head], cb = h.rig.baseBind[h.rig.index.chest];
    out.bone2 = h.rig.b('chest');
    out.rest2 = rest.map(v => V(hb.x + v.x - cb.x, hb.y + v.y - cb.y, hb.z + v.z - cb.z));
    const torsoStart=opt.torsoStart||0;
    out.w2 = rest.map((_, i) => ease(Math.max(0,Math.min(1, (i / (rest.length - 1)-torsoStart) / .52))) * .93);
  }
  return out;
}

function curve(points, segments = 20) {
  return new THREE.CatmullRomCurve3(points.map(p => V(...p))).getPoints(segments).map(v => v.toArray());
}

function naval(h) {
  const strands = [];
  // Two low ties sit behind the ears. Wide S-curves keep the lower tails soft
  // and visibly wavy even after the physics settles.
  for (const side of [-1, 1]) for (let j = 0; j < 8; j++) {
    const a = j * Math.PI * 2 / 8, spread = j === 0 ? 0 : .016;
    const points = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22, fan = ease(Math.min(1, t * 5));
      const wave = Math.sin(t * Math.PI * 3.3 - .25) * .018 * fan;
      points.push([
        side * (.086 + .052 * (1 - Math.exp(-t * 7)) + wave + Math.cos(a) * spread * fan),
        1.602 - t * (.46 + .025 * Math.sin(a)),
        -.066 - .047 * (1 - Math.exp(-t * 7)) + Math.sin(a) * spread * fan + Math.sin(t * 7) * .009,
      ]);
    }
    strands.push(strand(h, points, { normal: [side * .45, 0, -1], width: .031, thick: .015, stiff1: .075, gravityScale: .22, followTorso: true }));
  }
  // Discreet midnight ties; no crown ornaments or the heroine's gold cuffs.
  const material = solidSurf({ color: [.075, .09, .14], spec: .08, gloss: 25 });
  const group = h._headLocalGroup();
  for (const side of [-1, 1]) {
    const knot = h._mk(new THREE.SphereGeometry(.009, 12, 8), material, { outlineW: .0008 });
    knot.position.set(side * .09, 1.603, -.071); group.add(knot);
    for (const wing of [-1, 1]) {
      const bow = h._mk(new THREE.SphereGeometry(1, 14, 10), material, { outlineW: .0008 });
      bow.scale.set(.020, .010, .005); bow.position.set(side * .09 + wing * .018, 1.606, -.073);
      bow.rotation.z = -wing * .34; group.add(bow);
    }
  }
  return strands;
}

function obsidian(h) {
  const strands=[];
  // Shoulder-length, loose layered hair. A rounded, feathered hem replaces the
  // pinned bun; the lower strands follow the torso enough to clear the gorget.
  for(let layer=0;layer<2;layer++){
    const count=layer?9:17;
    for(let j=0;j<count;j++){
      const a=(-87+j*174/(count-1))*Math.PI/180,sx=Math.sin(a),cz=-Math.cos(a),points=[];
      const length=(.490-.046*Math.abs(sx))*(layer?.95:1);
      for(let i=0;i<=24;i++){
        const t=i/24,crown=Math.min(1,t/.28),phi=crown*1.72,tail=Math.max(0,(t-.28)/.72);
        const r=.101*Math.sin(phi)+.017*tail;
        const y=t<.28?1.652+.103*Math.cos(phi):1.6367-tail*(length-.118);
        const turn=Math.sin(t*Math.PI*1.5+j*.19)*.006*tail;
        points.push([sx*(r+turn),y-layer*.003,-.018+cz*(.119*Math.sin(phi)+.027*tail)-.010*tail-layer*.003]);
      }
      strands.push(strand(h,points,{normal:[sx,0,cz],width:layer?.022:.028,thick:layer?.010:.014,
        profile:t=>Math.min(1,.1+t*4)*(t<.68?1:1-.92*Math.pow((t-.68)/.32,1.5)),
        pin:7,stiff1:.08,gravityScale:.18,followTorso:true,torsoStart:.28,outline:.72}));
    }
  }
  // Swept face-framing locks curve away from the cheeks, then rest above the
  // breastplate. They leave both eyes and the silver neckline visible.
  for(const side of[-1,1])for(let j=0;j<3;j++){
    const d=j*.010,points=curve([[side*(.077+d*.2),1.615,.021],[side*(.099+d),1.535,.047],
      [side*(.111+d),1.445,.061],[side*(.119+d*.8),1.366+j*.018,.078]],18);
    strands.push(strand(h,points,{normal:[side*.5,0,1],width:j?.012:.020,thick:.007,
      stiff1:.10,gravityScale:.17,radius:.006,followTorso:true,outline:.65}));
  }
  return strands;
}

function crimson(h) {
  const strands = [];
  // A dense, layered curtain reaches the waist. Its lower half follows the
  // torso so a head turn cannot pull the long red silhouette through the body.
  for (let layer = 0; layer < 2; layer++) {
    const count = layer ? 9 : 17;
    for (let j = 0; j < count; j++) {
      const phi = (-86 + j * 172 / (count - 1)) * Math.PI / 180;
      const sx = Math.sin(phi), cz = -Math.cos(phi), points = [];
      const length = (.71 - .055 * Math.abs(sx)) * (layer ? .94 : 1);
      for (let i = 0; i <= 22; i++) {
        const t = i / 22, open = ease(Math.min(1, t * 5));
        const radius = (.083 + (.148 - .083) * open) * (layer ? .91 : 1);
        points.push([sx * radius + sx * Math.sin(t * 5.5 + j * .2) * .007 * t,
          1.607 - t * length - layer * .009,
          -.026 + cz * (.097 + .058 * open) - t * .012 - layer * .007]);
      }
      strands.push(strand(h, points, { normal: [sx, 0, cz], width: layer ? .028 : .033, thick: layer ? .012 : .016,
        profile: t => Math.min(1, .55 + t * 5) * (t < .82 ? 1 : 1 - .88 * Math.pow((t - .82) / .18, 1.2)),
        stiff1: .028, gravityScale: .42, followTorso: true }));
    }
  }
  for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
    const d = j * .011;
    const points = curve([
      [side * (.081 + d * .25), 1.606, .028],
      [side * (.105 + d), 1.493, .061],
      [side * (.155 + d), 1.36, .111],
      [side * (.168 + d), 1.208, .121],
      [side * (.129 + d), 1.001 + j * .026, .106],
    ], 22);
    strands.push(strand(h, points, { normal: [side * .35, 0, 1], width: j ? .017 : .023, thick: .008,
      stiff1: .04, gravityScale: .28, radius: .008, followTorso: true, outline: .7 }));
  }
  return strands;
}

export function buildRivalHair(h, portrait, surface) {
  if (!rivalPortrait(portrait)) return false;
  const strands = ({ naval, obsidian, crimson })[portrait](h);
  const set = makeToonSet(surface, { aData: true, uniforms: hairUniforms(h.pal) });
  set.uniforms.uOutlineW.value = .0011;
  h.sets.push(set);
  const HairSystem = SoftSystem;
  h.hair = new HairSystem(strands, [set.main, set.outline, set.shadow], { ring: 8, gravity: -7.5, colliders: h._colliders() });
  applyToonSet(h.hair.geometry, set);
  h.hair.mesh.name = `portrait-hair-${portrait}`;
  h.scene.add(h.hair.mesh);
  return true;
}
