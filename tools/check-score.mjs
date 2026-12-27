// node tools/check-score.mjs — run the same chord and ensemble writers as
// the live sequencer. No browser or device output is needed.
import assert from 'node:assert/strict';
import { compile, SONGS } from '../src/game/audio_songs.js';
import { AudioSys } from '../src/game/audio.js';
import { ensembleNotes } from '../src/game/string_score.js';
import { prepareEnsemble, playSection } from '../src/game/ensemble.js';

// Boss routing also needs to work during the title card (before a boss
// is bound) and with a translated display name.
const music=new AudioSys();
music.music('boss');
for(const [act,boss,id] of [[5,{name:'ミカゲ'},'mikage'], [6,null,'emperor'],
  [1,{name:'月の帝'},'emperor'], [1,{kind:'emperor',name:'Lunar Emperor'},'emperor'],
  [5,null,'mikage'],[1,null,'tsuchi']]){
  music.G={act,flow:{boss}};
  assert.equal(music._resolve(),id);
}
assert.equal(SONGS.emperor.ph.length,3);
assert.equal(SONGS.emperor.key,62); // D4, the first koto harmonic
let calls=0;
const A={ ctx:{ state:'running', async decodeAudioData(buffer){
  assert(buffer.byteLength>5000);
  const b=new Uint8Array(buffer);
  assert((b[0]===255 && (b[1]&224)===224) || String.fromCharCode(...b.slice(0,3))==='ID3');
  calls++;
  return {duration:buffer.byteLength/20000};
}}};
await prepareEnsemble(A);
assert.equal(calls,18);
function node(){
  return {connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}},
    playbackRate:{},start(t){this.t=t;},stop(t){
      assert(t>this.t&&Number.isFinite(this.playbackRate.value));
      this.onended();
    }};
}
A.ctx.createBufferSource=A.ctx.createGain=node;
const p={A,live:[],cents:0};
let notes=0;
for(const [id,S] of Object.entries(SONGS)){
  const score=compile(id);
  assert.deepEqual(score.warns,[]);
  for(const [phase,names] of score.forms.entries()){
    const part=S.ph?.[phase]||S, sd=15/(part.bpm||S.bpm);
    const run=heat=>{
      const events=[];
      for(const name of names){
        const sec=score.sec[name];
        let chord;
        for(let bar=0;bar<sec.bars;bar++){
          for(let s=0;s<16;s++){
            chord=sec.ch[bar].find(c=>c.at===s)??chord;
            ensembleNotes(id,phase,bar,s,chord,sec,sd,part.tp||0,S,heat,(...e)=>{
              const [k,n,d,g,pan,lag]=e;
              assert(A.ensemble[k]&&Number.isInteger(n)&&n>=36&&n<=96);
              assert(d>.02&&d<5&&g>0&&g<.7&&Math.abs(pan)<1&&lag>=0&&lag<sd);
              playSection(p,1,...e);assert.equal(p.live.length,0);
              events.push(k);notes++;
            });
          }
        }
      }
      return events;
    };
    const cold=run(0), hot=run(1);
    if(id==='mikage'||id==='battle'||id==='emperor')assert(hot.length>cold.length);
    if(id==='mikage'&&phase===2)assert(hot.includes('choir'));
    if(id==='emperor'){
      for(const role of ['choir','legato','spiccato'])assert(cold.includes(role));
      assert.equal(names.reduce((n,key)=>n+score.sec[key].bars,0),16);
      assert.deepEqual(Object.values(score.sec[names[0]].mel.lead).slice(0,4).map(e=>e[0][1]),[0,7,11,12]);
    }
    if(id==='title')assert.deepEqual(cold,hot);
  }
}
const fallback={ctx:{decodeAudioData:async()=>{throw Error('codec unavailable');}}};
await prepareEnsemble(fallback);
assert.equal(Object.keys(fallback.ensemble.legato).length,0);
console.log('PASS',Object.keys(SONGS).length,'scores,',notes,'ensemble events, 18 samples, adaptive accents, decode fallback.');
