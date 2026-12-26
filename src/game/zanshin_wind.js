import { Kit } from './audio_dsp.js';

// Mix once into the decoded SE buffer. The wind and its two reflections
// then follow the existing pause, seek and channel controls sample for sample.
export function mixLaunch(audio) {
  const hz = audio.sampleRate, start = Math.round(135 * hz / 60);
  const n = Math.round(152 * hz / 60) - start, step = 2 * Math.PI / hz;
  let seed = 407215;
  function band(lo, hi) {
    const kit = new Kit(hz, n / hz, seed++);
    const f = Math.sqrt(lo * hi);
    const x = kit.noise({ d: n / hz, f, q: f / (hi - lo), a: 0, h: 1 }).o;
    let power = 0;
    for (let i = 0; i < n; i++) power += x[i] * x[i];
    const gain = Math.sqrt(n / power);
    for (let i = 0; i < n; i++) x[i] *= gain;
    return x;
  }
  const wobble = band(18,112), low = band(60,390), mid = band(80,650), gust = band(400,1900);
  const hiss = band(4100,10600), air = band(1850,4300), flutter = band(16,93), edge = band(800,6200);
  const wind = [new Float32Array(n), new Float32Array(n)];
  const left = audio.getChannelData(0), right = audio.numberOfChannels > 1 && audio.getChannelData(1);
  const early = Math.round(.0163 * hz), late = Math.round(.0269 * hz);
  const curve = (t,a,b) => Math.exp(-.5 * (t < 0 ? t/a : t/b)**2);
  const gain = p => Math.SQRT2 * Math.cos((1+p) * Math.PI/4);
  let flow = 0, high = 0, bass = 2.99;
  for (let i = 0; i < n; i++) {
    // Lead the master compressor so the pressure wave lands on frame 140.
    const t = i/hz - 4.9/60 + .010;
    flow += step * (680 - 410*Math.tanh(t/.013) + 26*wobble[i]);
    high += step * Math.min(hz*.45, 4360 - 2140*Math.tanh((t+.006)/.019) + 74*flutter[i]);
    bass += step * (108 - 47*Math.tanh((t-.002)/.010));
    const body = (.53*Math.sin(flow)*low[i] + .64*Math.cos(1.52*flow+.43)*mid[i] + .29*gust[i])
      * .052 * curve(t-.002,.022,.032);
    const rush = (.025*(hiss[i]+.36*air[i]) + .013*Math.sin(high)) * curve(t+.004,.013,.020);
    const snap = edge[i] * .033 * curve(t+.0025,.0009,.0032);
    const thump = (Math.sin(bass) + .36*Math.sin(2*bass+.16) + .11*Math.sin(3*bass+.42))
      * .091 * curve(t-.003,.005,.018);

    // The high air sweeps across the field faster than the low pressure wave.
    const steer = Math.tanh((t+.002)/.021), pan = .79*Math.tanh((t-.002)/.013);
    const gate = Math.min(1, i/(.013*hz), (n-i)/(.08*hz));
    const duck = .122 * curve(t+.006,.027,.033);
    for (let c = 0; c < 2; c++) {
      const other = wind[1-c], side = c ? -1 : 1;
      wind[c][i] = body*gain(side*.67*steer) + rush*gain(side*pan) + snap*gain(side*.26*steer);
      const echo = (i >= early ? .146*other[i-early] : 0) + (i >= late ? .079*other[i-late] : 0);
      const accent = 1.14 * (wind[c][i] + echo + thump*gain(side*.055*steer));
      const data = c && right ? right : left;
      data[start+i] += gate * (accent - duck*data[start+i]) * (right ? 1 : .5);
    }
  }
}
