# The film's sound, laid out on one timeline from a plan (called by assemble.py, which resolves the plan's paths first).
#   scenes: each may bring its own sound ("file", read from "start" seconds, faded in "fin" and out "fout" seconds);
#           a scene without "file" has only the music bed under it.
#   beds:   one piece of music under several scenes ("from" .. "to", by scene name), read from "offset" seconds, so it can
#           carry on from the take before it; "fout" fades its end, "gain" scales it, "rise": [seconds, level] brings it up
#           from a lower level when the take before it ends with its music held down by the game.
#           "aside": [{"scene": name, "from": s, "to": s}, ...]: stretches (seconds into that scene; left out: the whole
#           scene) where the bed steps aside, as the stage's music does in the game while the ultimate plays its own
#           soundtrack (which the scene's effects take brings). It goes and comes back on the game's curves (time
#           constants of 38 ms and 74 ms); a stretch that begins where the bed begins is silent from the first sample.
#   xfade:  seconds by which a bed starts before its first scene (a short overlap instead of a click).
# usage: python3 tools/film/mixaudio.py <resolved plan.json> <out.wav>      (48 kHz stereo 16-bit in and out; needs numpy)
import wave, numpy as np, json, sys
SR = 48000
def load(f, a=0.0, b=None):
    w = wave.open(f); assert w.getframerate() == SR and w.getnchannels() == 2
    w.setpos(int(round(a * SR))); n = w.getnframes() - int(round(a * SR)) if b is None else int(round((b - a) * SR))
    return np.frombuffer(w.readframes(n), dtype='<i2').reshape(-1, 2).astype(np.float64) / 32768.0
def fade(x, fin=0.0, fout=0.0):
    x = x.copy(); n = len(x)
    if fin > 0: k = min(n, int(fin * SR)); x[:k] *= np.linspace(0, 1, k)[:, None]
    if fout > 0: k = min(n, int(fout * SR)); x[n - k:] *= np.linspace(1, 0, k)[:, None]
    return x
plan = json.load(open(sys.argv[1])); out = sys.argv[2]
total = sum(s['secs'] for s in plan['scenes']); mix = np.zeros((int(round(total * SR)) + SR, 2))
def put(x, at): i = int(round(at * SR)); n = min(len(x), len(mix) - i); mix[i:i + n] += x[:n]
t = 0.0; X = plan['xfade']
for s in plan['scenes']:
    s['at'] = t
    if s.get('file'):                      # (a scene may have no sound of its own: only the music bed under it)
        x = load(s['file'], s.get('start', 0.0), s.get('start', 0.0) + s['secs']); put(fade(x, s.get('fin', 0.04), s.get('fout', 0.16)), t)
    t += s['secs']
# music beds: one piece of music under several scenes (it carries on from the take before it: the same music at the same place)
for m in plan.get('beds', [plan['music']] if 'music' in plan else []):
    a = next(s['at'] for s in plan['scenes'] if s['name'] == m['from']); b = next(s['at'] + s['secs'] for s in plan['scenes'] if s['name'] == m['to'])
    L = min(X, m['offset'])                                # (the early start, as far as the file reaches back: none at offset 0)
    x = load(m['file'], m['offset'] - L, m['offset'] + (b - a)) * m.get('gain', 1.0)
    # (when the take before it ends with its music held down by the game, the music comes up from that level instead of jumping)
    if m.get('rise'):
        secs, g0 = m['rise']; k = min(len(x), int((L + secs) * SR)); ramp = np.ones(len(x)); ramp[:k] = np.concatenate([np.full(int(L * SR), g0), np.linspace(g0, 1, k - int(L * SR))]); x = x * ramp[:, None]
    at = a - L
    if at < 0: x = x[int(round(-at * SR)):]; at = 0.0      # (a bed under the very first scene has nothing before it to overlap)
    x = fade(x, L, m.get('fout', 0.35))
    if m.get('aside'):
        g = np.ones(len(x)); tt = at + np.arange(len(x)) / SR       # (the film's time at each of the bed's samples)
        for z in m['aside']:
            sc = next(s for s in plan['scenes'] if s['name'] == z['scene']); t0 = sc['at'] + z.get('from', 0.0); t1 = sc['at'] + z.get('to', sc['secs'])
            if t0 <= a + 1e-9: g[tt < t1] = 0.0
            else: k = (tt >= t0) & (tt < t1); g[k] *= np.exp(-(tt[k] - t0) / 0.038)
            k = tt >= t1; g[k] *= 1.0 - np.exp(-(tt[k] - t1) / 0.074)
        x = x * g[:, None]
    put(x, at)
mix = mix[:int(round(total * SR))]
print('peak before limiting', float(np.abs(mix).max()), 'seconds', len(mix) / SR)
w = wave.open(out, 'w'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.clip(mix * 0.7, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
