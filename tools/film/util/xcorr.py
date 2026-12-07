# Where does the start of take B's music sit in the end of take A? (lag in ms that lines them up best, from loudness in 5 ms steps of the low band)
import sys, wave, array, math
def load(f):
    w = wave.open(f); a = array.array('h'); a.frombytes(w.readframes(w.getnframes())); sr = w.getframerate()
    m = [(a[i] + a[i + 1]) / 2 for i in range(0, len(a) - 1, 2)]; return m, sr
def env(m, sr, step):
    # crude low-pass (bass and drums carry the beat), then energy per step
    y = 0.0; out = []; acc = 0.0; n = 0; k = 0.02
    for x in m:
        y += (x - y) * k; acc += y * y; n += 1
        if n == step: out.append(math.sqrt(acc / n)); acc = 0.0; n = 0
    return out
A, sr = load(sys.argv[1]); B, _ = load(sys.argv[2]); secs = float(sys.argv[3]); step = sr // 200
ea = env(A[-int(secs * sr):], sr, step); eb = env(B[:int(secs * sr)], sr, step)
def corr(lag):
    xs = ea[max(0, lag):len(ea) + min(0, lag)]; ys = eb[max(0, -lag):len(eb) + min(0, -lag)]; n = min(len(xs), len(ys))
    mx = sum(xs[:n]) / n; my = sum(ys[:n]) / n
    return sum((x - mx) * (y - my) for x, y in zip(xs[:n], ys[:n])) / math.sqrt(max(1e-9, sum((x - mx) ** 2 for x in xs[:n]) * sum((y - my) ** 2 for y in ys[:n])))
res = sorted(((corr(l), l) for l in range(-120, 121)), reverse=True)[:5]
print('best alignments (correlation, lag ms):', [(round(c, 3), l * 5) for c, l in res], '| at zero lag:', round(corr(0), 3))
