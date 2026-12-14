// These 18 recordings were synthesized specifically for this score.
// They live in the game bundle, so the first action never waits for a fetch.
import data from './ensemble.json' with { type:'json' };
const pitches=[48,55,60,67,74,81];
export async function prepareEnsemble(A) {
  const ctx=A.ctx;
  if(!ctx.decodeAudioData)return;
  A.ensemble={legato:{},spiccato:{},choir:{}};
  // Two workers limit decoder contention on phones. Even a browser with
  // no MP3 codec can keep playing the synth arrangement.
  const queue=['legato','spiccato','choir'].flatMap(k=>pitches.map(m=>[k,m]));
  async function load() {
    while(queue.length&&ctx.state!=='closed') {
      const [k,m]=queue.shift();
      try {
        const bin=atob(data[k][m]), bytes=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
        const b=await ctx.decodeAudioData(bytes.buffer);
        if(b?.duration) A.ensemble[k][m]=b;
      } catch { /* The underlying synth part continues on decode failure. */ }
    }
  }
  await Promise.all([load(),load()]);
}
export function playSection(p,t,k,m,dur,gain,pan,lag) {
  const bank=p.A.ensemble?.[k];
  if(!bank)return;
  const key=pitches.reduce((a,b)=>Math.abs(m-a)<=Math.abs(m-b)?a:b);
  if(!bank[key])return;
  const c=p.A.ctx, x=c.createBufferSource(), f=c.createGain();
  x.buffer=bank[key]; x.playbackRate.value=2**((m-key)/12);
  if(x.detune)x.detune.value=p.cents;
  x.connect(f);
  const b=c.createStereoPanner?.();
  if(b){ b.pan.value=pan;f.connect(b);b.connect(p.section); }else f.connect(p.section);
  const start=t+lag, len=x.buffer.duration/x.playbackRate.value;
  const end=start+(k==='spiccato'?len:Math.min(len,dur+.06));
  const release=k==='choir'?.188:k==='legato'?.116:.023;
  const g=f.gain;
  g.setValueAtTime(gain,start);g.setValueAtTime(gain,Math.max(start,end-release));
  g.linearRampToValueAtTime(0,end);
  x.onended=()=>{x.disconnect();f.disconnect();b?.disconnect();const i=p.live.indexOf(x);if(i>=0)p.live.splice(i,1);};
  p.live.push(x);x.start(start);x.stop(end+.01);
}
