import {spider} from './astra_guard.js';
// Assault platform "Tsuchigumo" (earth spider): the walker's hard-surface model. One skinned mesh of rigid pieces, each
// modelled around its own pivot: hull, turret, abdomen, four armour shells that the fight blows off (flanks, deck, brow),
// and six legs of three links (coxa, femur, tibia with its claw).
//   hull frame: +Z = nose, +Y = up.   leg pieces: +Y runs towards the next joint, X is the hinge axis.
import { Bones } from './mech_geo.js';
import { makeMechSet, mechMesh } from './mech_mat.js';

// Satin titanium shell, graphite castings and pale ground steel. Keep the
// lens brighter than the position lights so the sensor stays readable at range.
const GLOW = [.97,.455,.284];
const PAL = {
  ARMOR:  { c: [.319,.32,.313], r:.322, m:.71, cls:'METAL' },
  ARMOR2: { c: [.091,.097,.104], r:.415, m:.64, cls:'METAL' },
  ARMOR3: { c: [.222,.212,.194], r:.295, m:.84, cls:'METAL' },
  LENS:   { c: [.016,.018,.021], r:.086, cls:'LENS', e:[3.59,1.11,.51] },
  GLOW:   { c: [.031,.029,.027], r:.28, cls:'GLOW', e:[1.596,.605,.275] },
  CORE:   { c: [.04,.032,.029], r:.302, cls:'CORE', e:[2.47,1.112,.628] },
  VENT:   { c: [.066,.069,.073], r:.47, m:.87, cls:'VENT', p1:.023 },
};
export const TANK_L0 = 1.0, TANK_L1 = 2.74, TANK_L2 = 3.71, TANK_LEGS = 6;

function build(B){return spider(B,[TANK_L0,TANK_L1,TANK_L2]);}

export function makeTankModel() {
  const B = new Bones();
  B.add('hull', null); B.add('turret', 'hull', [0, 0.95, 0.2]); B.add('abdomen', 'hull', [0, 0.15, -1.9]);
  for (const n of ['plT', 'plN', 'plL', 'plR']) B.add(n, 'hull');
  for (let i = 0; i < TANK_LEGS; i++) { B.add('cx' + i, null); B.add('up' + i, null); B.add('lo' + i, null); B.add('sleeve' + i, null); B.add('guide' + i, null); }
  const t0 = performance.now();
  const geo = build(B);
  const set = makeMechSet({ palette: PAL, glow: GLOW, detail: 1.15, shadowFade: 0.035 });
  const mesh = mechMesh(geo, set, B.list);
  const root = B.root; root.add(mesh);
  const hull = B.b('hull'), turret = B.b('turret'), abdomen = B.b('abdomen');
  const eye = new THREE.Object3D(); eye.position.set(0, 0, 2.42); hull.add(eye);
  const muzzles = [];
  for (const m of [1, -1]) { const mz = new THREE.Object3D(); mz.position.set(m * 0.33, 0.14, 2.3); turret.add(mz); muzzles.push(mz); }
  const legs = []; for (let i = 0; i < TANK_LEGS; i++) legs.push({ cx: B.b('cx' + i), up: B.b('up' + i), lo: B.b('lo' + i), sleeve: B.b('sleeve' + i), guide: B.b('guide' + i) });
  const plates = { T: B.b('plT'), N: B.b('plN'), L: B.b('plL'), R: B.b('plR') };
  console.log(`[tank] verts=${geo.attributes.position.count} bones=${B.list.length} build=${(performance.now() - t0) | 0}ms`);
  return { root, hull, turret, abdomen, plates, eye, muzzles, legs, set, mesh, geo };
}
