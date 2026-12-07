# How alike two takes' sound files are: the largest difference and the correlation over the common length.
import sys, wave, array, math
def load(f):
    w = wave.open(f); a = array.array('h'); a.frombytes(w.readframes(w.getnframes())); return a, w.getframerate()
a, sr = load(sys.argv[1]); b, _ = load(sys.argv[2]); n = min(len(a), len(b))
st = 7; A = a[:n:st]; B = b[:n:st]
mx = max(abs(x - y) for x, y in zip(A, B)); sab = sum(x * y for x, y in zip(A, B)); saa = sum(x * x for x in A); sbb = sum(y * y for y in B)
print(f'{sys.argv[1]} vs {sys.argv[2]}: {n / 2 / sr:.2f} s, largest difference {mx} of 32768, correlation {sab / math.sqrt(max(1, saa * sbb)):.4f}')
