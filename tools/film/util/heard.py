# Where is a stretch of one sound heard in another? A reference stretch (seconds a..b of a take's sound) is slid along each
# file, a take's sound.wav or a finished video, and every place it matches is printed: the second where the stretch would
# begin there, and how closely it matches (1 = the same sound; a sound with other sound over it matches less).
# Made to check a cut for the ultimate's own soundtrack, which is the same recording every time: it must be found once for
# every ultimate the pictures show, where they show it, and never in a music-only run.
# usage: python3 tools/film/util/heard.py <reference.wav> <a> <b> <file> [more files] [--min=0.3]
#   e.g. the ultimate of the Lunar Tide take (it begins at 4.3 s there), looked for in the main film and in the modes':
#        python3 tools/film/util/heard.py tools/film/out/takes/m0_moon/sound.wav 4.6 9.4 out/eclipse-tokyo-astra-main-1080p.mp4 out/eclipse-tokyo-astra-modes-1080p.mp4
#        (the main film opens with an ultimate: heard once, at 0.33 s; the modes film shows none: heard nowhere)
# needs: numpy; ffmpeg for a file that is not a 16-bit wav
import os, subprocess, sys, tempfile, wave
import numpy as np
args = [a for a in sys.argv[1:] if not a.startswith('--')]; opts = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
if len(args) < 4: sys.exit('usage: heard.py <reference.wav> <a> <b> <file> [more files] [--min=0.3]')
K = 6                                                                  # (compared at 8 kHz, mono: plenty to tell one sound from another)
def load(f):
    tmp = None
    if not f.lower().endswith('.wav'):
        tmp = os.path.join(tempfile.mkdtemp(prefix='heard_'), 'a.wav')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-vn', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', tmp], check=True); f = tmp
    w = wave.open(f); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').reshape(-1, w.getnchannels()).astype(np.float64).mean(1) / 32768.0
    if tmp: os.remove(tmp)
    n = len(x) // K * K; return x[:n].reshape(-1, K).mean(1), sr / K
ref, rate = load(args[0]); a, b = float(args[1]), float(args[2]); ref = ref[int(a * rate):int(b * rate)]; ref = ref - ref.mean()
floor = float(opts.get('min', 0.3))
for f in args[3:]:
    y, r2 = load(f); assert abs(r2 - rate) < 1, 'both sounds must be at 48 kHz'
    if len(y) < len(ref): print(f'{f}: shorter than the stretch'); continue
    y = y - y.mean(); n = len(y) + len(ref)
    c = np.fft.irfft(np.fft.rfft(y, n) * np.fft.rfft(ref[::-1], n), n)[len(ref) - 1:len(y)]
    e = np.sqrt(np.convolve(y * y, np.ones(len(ref)), 'valid')[:len(c)] * (ref * ref).sum()) + 1e-9
    q = c[:len(e)] / e; found = []
    while True:
        i = int(np.argmax(q))
        if q[i] < floor: break
        found.append((i / rate, float(q[i]))); q[max(0, i - len(ref) // 2):i + len(ref) // 2] = -1
    print(f'{f}: {len(y) / rate:.1f} s, the stretch is heard ' + (', '.join(f'at {t:.2f} s ({m:.2f})' for t, m in sorted(found)) if found else 'nowhere'))
