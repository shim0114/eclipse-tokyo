import { bgm, se } from './zanshin_stems.js';
import { mixLaunch } from './zanshin_wind.js';

// The film score was printed in two passes using the same master gain. The
// musical instruments and the blade / wind therefore sum to the same mix,
// but the two user switches still act independently, even in mid-phrase.
const cache = new WeakMap();
const length = 336 / 60;
async function decode(ctx, text) {
  const bin = atob(text), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  // Older WebKit uses callbacks only. Other decoders may skip different
  // numbers of MP3 priming samples. Locate the pulse in the silent leader
  // in the *decoded* sample rate, then discard the entire leader.
  const audio = await new Promise((resolve, reject) => {
    ctx.decodeAudioData(bytes.buffer, resolve, reject)?.then(resolve, reject);
  });
  const hz = audio.sampleRate, left = audio.getChannelData(0);
  let edge = 0;
  while (edge < hz * .08 && Math.abs(left[edge]) < .21) edge++;
  const first = edge + Math.round(hz * 3431 / 48000), count = Math.round(hz * length);
  if (edge >= hz * .08 || first + count > left.length) throw new Error('Zanshin stem timing');
  for (let ch = 0; ch < audio.numberOfChannels; ch++) {
    const data = audio.getChannelData(ch);
    data.copyWithin(0, first, first + count);
    data.fill(0, count);
    data.fill(0, Math.round(130 * hz / 60), Math.round(136 * hz / 60));
  }
  return audio;
}

export function warmZanshin(G) {
  const A = G.audio, ctx = A?.ctx;
  if (!ctx?.decodeAudioData || !A.gates) return;
  let bank = cache.get(ctx);
  if (!bank) {
    // Preserve the normal bus gains across back-to-back ultimates, even
    // while a previous recovery ramp is still in flight.
    const buses = [A.musBus, A.sfxOut, A.ambBus, ...A.rets].map(n => [n.gain, n.gain.value]);
    bank = { buses };
    cache.set(ctx, bank);
    bank.ready = Promise.all([decode(ctx, bgm), decode(ctx, se)])
      .then(([music, effects]) => {
        mixLaunch(effects);
        bank.stems = { bgm: music, se: effects };
      })
      .catch(() => { /* The live game instruments below also work without an MP3 decoder. */ });
  }
  return bank.ready;
}

// The stage, voices and their reverbs step aside for the mix. Do not change
// either user gate or the adaptive ducking used by the pause menu.
function bed(bank, now, play) {
  for (const [gain, normal] of bank.buses) {
    gain.setTargetAtTime(play ? 0 : normal, now, play ? .038 : .074);
  }
}
function silence(s, now) {
  for (const { src, gain } of s.live) {
    gain.gain.setTargetAtTime(0, now, .003);
    src.stop(now + .018);
  }
  s.live.length = 0;
}
function seek(A, s, bank, offset, now) {
  silence(s, now);
  for (const ch of ['bgm', 'se']) {
    const src = A.ctx.createBufferSource(), gain = A.ctx.createGain();
    src.buffer = bank.stems[ch];
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.94, now + .006);
    src.connect(gain);
    gain.connect(A.gates[ch]);
    src.onended = () => { src.disconnect(); gain.disconnect(); };
    src.start(now, offset);
    s.live.push({ src, gain });
  }
  s.start = now - offset;
}

// For an unavailable decoder or a trigger before the first decode finishes,
// cross each sound cue once even if the frame clock steps over it.
const cues = [
  [0, 'ultStart', .59], [37, 'step', .52], [79, 'guardUp', .73],
  [136, 'teleport', .82], [142, 'dashCut', .75],
  [154, 'hitHeavy', 1], [162, 'ultSlash', .75, 1.14], [168, 'hitShell', .81],
  [174, 'ultSlash', .77], [180, 'riposte', .69], [186, 'hitBig', .88],
  [201, 'cutH', 1], [215, 'stomp', .8], [265, 'koto', .96, .6], [267, 'ultEnd', .66]
];
export function updateZanshinSound(G, z) {
  const A = G.audio, ctx = A?.ctx;
  if (!ctx || ctx.state === 'closed') return;
  warmZanshin(G);
  const s = z.sound ??= { live: [], last: -1 }, bank = cache.get(ctx), now = A.now();
  if (G.paused || z.j >= 336) {
    stopZanshinSound(G, z);
    return;
  }
  if (bank?.stems && !s.failed) {
    try {
      const offset = Math.max(0, z.j / 60);
      if (!s.live.length) bed(bank, now, true);
      // The simulation caps long frames at 50 ms. Resync after a stall,
      // without quantising every impact to the render refresh rate.
      if (!s.live.length || Math.abs(now - s.start - offset) > .061)
        seek(A, s, bank, offset, now);
    } catch {
      silence(s, now);
      bed(bank, now, false);
      s.failed = true;
    }
  }
  if (!bank?.stems || s.failed) {
    for (const [j, name, v, pitch = 1] of cues)
      if (s.last < j && j <= z.j) A.sfx(name, v, pitch);
  }
  s.last = z.j;
}

export function stopZanshinSound(G, z) {
  const s = z?.sound, A = G.audio;
  if (!s?.live.length || !A?.ctx || A.ctx.state === 'closed') return;
  const now = A.now();
  silence(s, now);
  bed(cache.get(A.ctx), now, false);
}
