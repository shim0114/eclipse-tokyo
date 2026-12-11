# Continuous-time check of a schedule as the game plays it: the still walls show the next programme breaking through in
# the last 14 % of each showing; a live wall may hold its old picture for up to LAT seconds after its change.
import sys, math
P = 9.0; LAT = float(sys.argv[4]) if len(sys.argv) > 4 else 0.1; G = 0.2; LEAD = 0.04
W8 = list('CMYCSYMS')
BIG = list(sys.argv[1]); NE = list(sys.argv[2]); SW = list(sys.argv[3])
pos = {'BIG': 0, 'CON': 1, 'NW': 2, 'NE': 3, 'SW': 4}
still = {'BIG': (BIG, 0 - pos['BIG'] / 5 + G), 'CON': (W8, 1 - pos['CON'] / 5 + G), 'NW': (W8, 0 - pos['NW'] / 5 + G)}
live = {'NE': (NE, -pos['NE'] / 5 + G + LEAD), 'SW': (SW, -pos['SW'] / 5 + G + LEAD)}
def shown(t):
    out = {}
    for w, (L, ph) in still.items():
        q = t / P + ph; k = math.floor(q); f = q - k; s = {L[k % len(L)]}
        if f > 0.86: s.add(L[(k + 1) % len(L)])
        out[w] = s
    for w, (L, ph) in live.items():
        q = t / P + ph; k = math.floor(q); f = q - k; s = {L[k % len(L)]}
        if f * P < LAT: s.add(L[(k - 1) % len(L)])
        out[w] = s
    return out
bad = 0; t = 0.0; mingap = {}
last_seen = {}   # brand -> (wall, time last seen)
while t < 16 * P * 2:
    sh = shown(t)
    ws = list(sh)
    for i in range(len(ws)):
        for j in range(i + 1, len(ws)):
            c = sh[ws[i]] & sh[ws[j]]
            if c:
                bad += 1
                if bad < 8: print('DUP t=%.2f %s %s %s' % (t, ws[i], ws[j], c))
    for w, s in sh.items():
        for b in s:
            if b in last_seen and last_seen[b][0] != w:
                gap = t - last_seen[b][1]; key = (last_seen[b][0], w)
                if gap > 0.011: mingap[key] = min(mingap.get(key, 99), gap)
            last_seen[b] = (w, t)
    t += 0.01
print('duplicates:', bad)
print('smallest pause before the same ad shows on another wall (s):')
for k, v in sorted(mingap.items(), key=lambda kv: kv[1]): print('   %s -> %s  %.2f' % (k[0], k[1], v))
# what the lobby opens with
for t0 in (0.0, 0.5, 3.0, 6.0, 9.5):
    print(t0, {w: ''.join(sorted(s)) for w, s in shown(t0).items()})
