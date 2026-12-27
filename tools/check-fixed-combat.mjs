// Regression: an old maxed save must fight exactly like a new save.
// Run with `node tools/check-fixed-combat.mjs` after npm install.
import assert from 'node:assert/strict';
import * as THREE from 'three';

globalThis.THREE = THREE;
globalThis.document = { getElementById: () => null };
const { Meta, BASE_POWER, FEATS } = await import('../src/game/meta.js');

const oldSave = {
  shards: 99999, wp: 'odachi', best: 50, bond: 42,
  up: { blade: 5, life: 5, shadow: 3, glow: 3, ult: 3, skill: 3, reroll: 3, seed: 2, purse: 5, wake: 1 },
  wpn: Object.fromEntries(['katana', 'odachi', 'twin', 'nagi'].map(k => [k, { own: 1, kills: 9000 }])),
};
const make = saved => {
  const stored = structuredClone(saved);
  const G = {
    rawTime: 0, diff: { name: 'normal', hp: 1 }, enemies: [],
    hud: { rank: '', toast() {}, shards() {} }, audio: { sfx() {} },
  };
  const M = new Meta(G, { get: () => structuredClone(stored), set: () => {} });
  return { G, M };
};
const fresh = make({}), legacy = make(oldSave);
assert.deepEqual(legacy.G.pow, fresh.G.pow, 'Legacy upgrades/mastery cannot raise base stats');
assert.equal(legacy.M.weapon.k, 'katana');
assert.equal(legacy.M.d.wp, 'katana');
assert.equal(legacy.M.d.bond, 42, 'Social progress survives the migration');
assert.deepEqual(legacy.M.d.up, oldSave.up, 'Historical purchases are preserved, without applying them');

for (const mode of [null, 'duel', 'skirmish', 'endless']) {
  legacy.G.mode = mode;
  legacy.M.startRun();
  legacy.M.boons = { edge: 5, vital: 4, fury: 2, glass: 1, thousand: 1, low: 3, full: 3, umbra: 1, hami: 1 };
  legacy.M.run.hami = 100;
  legacy.G.player = { hp: 10, maxHp: 1000, afterT: 8, applyPow() {}, setWeapon(k) { this.weapon = k; } };
  legacy.G.slowT = 5;
  legacy.M.d.wp = 'twin';
  legacy.M.recalc();
  assert.deepEqual(legacy.G.pow, BASE_POWER, `${mode}: no run, weapon, mastery or purchase effects`);
  assert.equal(legacy.M.dyn(), 1, `${mode}: no hidden conditional damage multiplier`);
  assert.equal(legacy.M.run.revives, 0, `${mode}: no saved bonus lives`);
  assert.equal(legacy.M.pickBoon().next().done, true, `${mode}: no upgrade selection can block a run`);
  const money = legacy.M.d.shards;
  legacy.M.buy('blade'); legacy.M.buyWeapon('nagi'); legacy.M.equip('nagi');
  assert.equal(legacy.M.d.shards, money, 'Removed purchases cannot spend a player’s currency');
  assert.equal(legacy.G.player.weapon, 'katana');
}
assert(FEATS.every(f => !['max', 'arms', 'master', 'legend'].includes(f.k)), 'No unreachable upgrade achievements');
console.log('PASS: fresh and fully upgraded saves share fixed katana stats; all modes, conditional modifiers, revives and obsolete purchases checked.');
