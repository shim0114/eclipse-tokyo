// Small, functional fastenings for the contemporary outfits. Each fitting is
// skinned and participates in the same body morph as its garment.
import { SDF, meshSDF } from '../core/sdf.js';
import { makeToonSet, applyToonSet, solidSurf } from './toon.js';
import { prepareBodyMorph } from './heroine_body.js';

const cache = new Map();
function sculpt(key, build, lo, hi, cell = 0.002) {
  if (!cache.has(key)) {
    const s = new SDF(); s.slack = 0.003; build(s);
    const m = meshSDF(s, lo, hi, cell), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
    g.setIndex(new THREE.BufferAttribute(m.indices, 1)); cache.set(key, g);
  }
  return cache.get(key).clone();
}

export function buildSuitGear(h) {
  const rig = h.rig, P = h.pal, outfit = h.look.outfit, out = [];
  const add = (name, geometry, bone, color, metal = false) => {
    const n = geometry.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { si[i * 4] = rig.index[bone]; sw[i * 4] = 1; }
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    const set = makeToonSet(solidSurf({ color, spec: metal ? 0.56 : 0.07, gloss: metal ? 48 : 26 }), { skinning: true });
    set.uniforms.uOutlineW.value = 0.0004;
    const mesh = new THREE.SkinnedMesh(geometry, applyToonSet(geometry, set));
    mesh.name = name; mesh.frustumCulled = false; mesh.bind(rig.skeleton, new THREE.Matrix4());
    h.group.add(mesh); h.sets.push(set); h._ownGeo.push(geometry); h.bodyMorphs.push(prepareBodyMorph(mesh));
    out.push(mesh); return mesh;
  };
  const steel = P.gold.map((v, i) => v * 0.35 + P.white[i] * 0.65);
  const buckle = sculpt('tailored-buckle', s => {
    s.box([0.025, 1.097, 0.100], [0.018, 0.012, 0.003], 0.0025, { k: 0 });
    s.box([0.025, 1.097, 0.100], [0.012, 0.0065, 0.009], 0.0018, { op: 1, k: 0 });
    s.box([0.027, 1.097, 0.104], [0.0014, 0.009, 0.0012], 0.0006, { k: 0 });
  }, [-.002, 1.078, .09], [.051, 1.116, .112], .0015);
  add('waist-fastening', buckle, 'spine', steel, true);
  if (outfit === 'luna') {
    const pouch = sculpt('utility-pouch', s => {
      s.box([-.172, 1.014, -.005], [.023, .036, .013], .006, { k: 0, rot: [0, .22, -.08] });
      s.box([-.172, 1.039, .009], [.0235, .012, .004], .003, { k: .002, rot: [0, .22, -.08] });
    }, [-.211,.964,-.03],[-.136,1.065,.032]);
    add('utility-pouch', pouch, 'hips', P.suit.map(v => v * .7));
    const clasp = sculpt('utility-clasp', s => {
      s.box([-.172, 1.029, .014], [.006,.006,.0025], .0015, { k: 0, rot: [0,.22,-.08] });
    }, [-.184,1.018,.005],[-.159,1.04,.022],.0012);
    add('pouch-clasp', clasp, 'hips', steel, true);
  }
  return out;
}
