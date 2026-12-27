// node --no-warnings tools/check-airframes.mjs [--low]
// Simulates the production actors with the real meshes, without a renderer.
import assert from 'node:assert/strict';
import * as THREE from 'three';

globalThis.THREE = THREE;
const noop = () => {};
const gradient = () => ({ addColorStop: noop });
const ctx = new Proxy({
  createLinearGradient: gradient, createRadialGradient: gradient,
  measureText: () => ({ width: 10 }),
}, { get: (o, k) => o[k] ?? noop });
globalThis.document = {createElement: () => ({getContext: () => ctx})};
globalThis.window = {__G: {qname: process.argv.includes('--low') ? 'low' : 'high'}};
const {Drone} = await import('../src/game/enemies.js');
const {BitEnemy} = await import('../src/game/enemy_bit.js');
const {ToroEnemy} = await import('../src/game/enemy_toro.js');
const finite = p => p.toArray().forEach(x => assert(Number.isFinite(x)));
const V = () => new THREE.Vector3();

function verifyMesh(mesh) {
  const attrs = mesh.geometry.attributes;
  for (const a of Object.values(attrs)) assert(a.array.every(Number.isFinite));
  const v = V();
  for (let i=0; i<attrs.position.count; i++) {
    assert(Math.abs(v.fromBufferAttribute(attrs.normal,i).length()-1) < .001);
    assert(mesh.skeleton.bones[attrs.skinIndex.getX(i)]);
  }
}

for (const fps of [20,30,60,120]) {
  const dt = 1/fps;
  const G = {
    scene:new THREE.Scene(), audio:{sfx:noop}, player:{pos:V(), vel:V(), hitPos:V(), tryHit:noop},
    stage:{cx:0, cz:0, groundY:0, arena:24, addTele:()=>({w:0}), freeTele:noop},
    diff:{hp:1, aggro:1, dmg:1}, tokenMax:{melee:2, ranged:2}, tokens:{melee:0, ranged:0},
    hud:{say:noop, toast:noop, damage:noop}, cam:{shake:noop},
    vfx:{
      glow:finite, ring:p=>{finite(p);return {};}, beam:(a,b)=>{finite(a);finite(b);},
      burst:finite, flare:finite,
    },
    onEnemyKilled:noop, bolts:0, time:0,
    spawnBolt(p,d){finite(p);finite(d);this.bolts++;},
  };
  const drone = new Drone(G,1,8), bee = new BitEnemy(G,2,7), ward = new ToroEnemy(G,-1,8);
  G.enemies = [drone,bee,ward];
  for (const e of G.enemies) {
    e.cool = .9;
    verifyMesh(e.mesh);
  }
  let dive=false, extension=0, sweep=0;
  for (let f=0; f<4*fps; f++) {
    G.time += dt;
    for (const e of G.enemies) if (!e.remove) e.update(dt);
    G.scene.updateMatrixWorld();
    for (const e of G.enemies) {
      e.mesh.skeleton.update();
      assert(e.mesh.skeleton.boneMatrices.every(Number.isFinite));
    }
    if (f===Math.round(1.45*fps)) assert.equal(drone.takeHit({dmg:1,from:G.player.pos}), 'blocked');
    if (f===Math.round(2.7*fps)) {
      assert.equal(ward.takeHit({dmg:9999,from:G.player.pos}),'kill');
      assert.equal(drone.ward,null);
    }
    if (f===3*fps) assert.equal(drone.takeHit({dmg:9999,from:G.player.pos}),'kill');
    dive ||= bee.state==='dive';
    extension = Math.max(extension, drone.airframe.optic.parent.position.z);
    sweep = Math.max(sweep, -bee.mesh.skeleton.bones[1].rotation.y);
  }
  assert(dive && sweep>.66, 'wings should tuck before the dive');
  assert(G.bolts===1 && extension>.37, 'the lens extends as the drone charges');
  for (const e of G.enemies) {
    assert(e.remove);
    e.dispose();
  }
  assert(!G.scene.children.length);
  console.log('PASS', fps, 'fps: wing sweep, barrier, attack, dissolution and cleanup');
}
