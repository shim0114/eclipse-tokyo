// node --no-warnings tools/check-readout.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LANGS, setLang} from '../src/core/i18n.js';
import {BattleReadout} from '../src/game/battle_readout.js';

const template = readFileSync(new URL('../src/index.html', import.meta.url),'utf8');
const labels = [...template.matchAll(/data-meter="(\w+)"/g)].map(m=>({dataset:{meter:m[1]}}));
const elements = new Map();
function leaf() {
  const classes = new Set();
  return {textContent:'',style:{},classList:{toggle(name,on){if(on)classes.add(name);else classes.delete(name);},contains:name=>classes.has(name)}};
}
const keys = Array.from({length:5},leaf);
const doc = {
  querySelectorAll:sel=>sel==='[data-meter]'?labels:keys,
  getElementById(id){
    assert.equal(template.split('id="'+id+'"').length,2,id);
    if(!elements.has(id))elements.set(id,leaf());
    return elements.get(id);
  }
};
const get = id=>doc.getElementById(id).textContent;
for(const [lang] of LANGS){
  delete globalThis.document;
  setLang(lang,false);
  globalThis.document=doc;
  const b={phase:0,immortal:true,isBoss:true,broken:0};
  const G={flow:{boss:b},input:{touch:false,padInUse:false},player:{maxHp:1000,skillCD:0},canUlt:()=>false};
  const out=new BattleReadout({G});
  assert(labels.length>=5 && labels.every(v=>v.textContent?.trim()));
  out.hero(.42);assert(get('life-hero').includes('420 / 1000'));
  assert.equal(out.enemy(.4,.7),.66);
  assert.equal(get('stability-value'),'70%');
  b.phase=1;assert.equal(out.enemy(.1,.7),.33);
  b.phase=2;b.broken=2.41;
  assert.equal(out.enemy(.05,.72),.05);
  assert(get('stability-value').startsWith('2.5'));
  b.broken=0;out.enemy(.05,.65);assert.equal(get('stability-value'),'65%');
  G.mode='duel';G.duels={practice:true};b.duel={};out.enemy(1,1);
  assert(doc.getElementById('life-enemy').classList.contains('single'));
  out.art=.999999;out.update();assert.equal(get('art-value'),'99%');
  out.art=1;out.update();
  const far=get('art-value');assert(far.includes('100%'));
  G.canUlt=()=>true;out.update();
  assert.notEqual(get('art-value'),far);
  assert(get('art-label').includes('[Q]'));
  out.lock(.57,8.85);assert(get('clash-name').includes('57%'));
  assert(get('clash-clock').startsWith('8.9'));assert(get('prompt-t').includes('J /'));
  G.input.touch=true;out.update();out.lock(.62,2.5);assert(!get('prompt-t').includes('J /'));
  G.input.padInUse=true;out.update();out.lock(.75,2);assert.equal(keys[4].textContent,'X');
  assert(get('prompt-t').includes('X /'));assert(get('art-label').includes('[RB]'));
  console.log('PASS',lang,'forms, stagger timer, practice, charge, target, input hints, blade lock');
}
