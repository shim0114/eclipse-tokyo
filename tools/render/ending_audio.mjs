// Check the actual isolated SE or music from the live ultimate.
// Optional test dependency shared with tools/check-audio-switches.mjs --render.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { OfflineAudioContext } from '../../out/audio-test/node_modules/node-web-audio-api/index.js';
import { AudioSys } from '../../src/game/audio.js';
import { warmZanshin, updateZanshinSound, stopZanshinSound } from '../../src/game/zanshin_sound.js';

const dir=process.env.FRAMES_DIR||'out/frames',rate=48000, music=!!process.env.BGM;
const ctx=new OfflineAudioContext(2,rate*336/60,rate);
const audio=new AudioSys(), G={audio}, z={j:0};
audio.channels.bgm=music;
audio.channels.se=!music;
audio.init(ctx);
await warmZanshin(G);
for(z.j=0;z.j<336;z.j++){
  audio.vt=z.j/60;
  updateZanshinSound(G,z);
  assert.equal(z.sound.live.length,2,'Expected decoded stems on separate gates');
}
audio.vt=336/60;
stopZanshinSound(G,z);
const render=await ctx.startRendering();
const samples=new Float32Array(render.length*2);
for(let c=0;c<2;c++){
  const data=render.getChannelData(c);
  for(let i=0;i<data.length;i++)samples[i*2+c]=data[i];
}
function rms(a,b){
  const s=samples.subarray(a*1600,b*1600);
  return Math.sqrt(s.reduce((v,x)=>v+x*x,0)/s.length);
}
const hush=rms(132,136), accent=music?rms(265,273):rms(154,161);
console.log({music,hush,accent});
assert.ok(hush<.0005 && accent>.003);
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(dir+(music?'/BGM.f32':'/SE.f32'),Buffer.from(samples.buffer));
