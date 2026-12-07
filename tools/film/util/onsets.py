# The moments a take's sound jumps up (10 ms steps): to compare the timing of two takes.
import sys, wave, array, math
def onsets(f):
    w = wave.open(f); a = array.array('h'); a.frombytes(w.readframes(w.getnframes())); sr = w.getframerate(); st = sr // 100 * 2
    e = [math.sqrt(sum(x * x for x in a[i:i + st:4]) / (st / 4)) for i in range(0, len(a) - st, st)]
    out = []
    for i in range(3, len(e)):
        base = max(60.0, sum(e[i - 3:i]) / 3)
        if e[i] > base * 2.2 and e[i] > 500 and (not out or i - out[-1] > 8): out.append(i)
    return [round(i / 100, 2) for i in out]
for f in sys.argv[1:]: print(f.split('/')[-2], onsets(f))
