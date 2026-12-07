# Do two takes sound at the same moments? Loudness in 10 ms steps, compared.
import sys, wave, array, math
def env(f):
    w = wave.open(f); a = array.array('h'); a.frombytes(w.readframes(w.getnframes())); sr = w.getframerate(); st = sr // 100 * 2
    return [math.sqrt(sum(x * x for x in a[i:i + st:4]) / (st / 4)) for i in range(0, len(a) - st, st)]
a, b = env(sys.argv[1]), env(sys.argv[2]); n = min(len(a), len(b)); a, b = a[:n], b[:n]
ma, mb = sum(a) / n, sum(b) / n
c = sum((x - ma) * (y - mb) for x, y in zip(a, b)) / math.sqrt(max(1e-9, sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b)))
print(f'{sys.argv[1]} vs {sys.argv[2]}: loudness curves agree {c:.4f}; largest step difference {max(abs(x - y) for x, y in zip(a, b)):.0f} (of 32768)')
