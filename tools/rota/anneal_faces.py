# Annealing with a given list for the two wide walls (W, any length dividing 16), CON one slot ahead of NW.
import itertools, sys, time, random, math
BIGSET = ['Y', 'O', 'M', 'S', 'G', 'B']; LIVESET = ['H', 'G', 'Y', 'O', 'M', 'K', 'S']
DOM = {'NE': ['H', 'G', 'O', 'M', 'K', 'S'], 'SW': ['H', 'Y', 'O', 'M', 'K', 'S']}
NB = 8; NL = 16; T = 5 * NL
WALLS = ['BIG', 'CON', 'NW', 'NE', 'SW']
PW = {frozenset(k): v for k, v in {('BIG', 'NW'): 4, ('BIG', 'NE'): 4, ('NW', 'NE'): 3, ('SW', 'CON'): 3, ('NW', 'SW'): 0.7, ('NW', 'CON'): 0.5, ('BIG', 'SW'): 0.3, ('BIG', 'CON'): 0.3, ('NE', 'SW'): 0.3, ('NE', 'CON'): 0.3}.items()}
HOP = {6: 5, 7: 3, 8: 2, 9: 1}

def big_lists(pos, nw, con, comp):
    res = []; dom = []; n = len(nw)
    for j in range(NB):
        ok = []
        for b in BIGSET:
            good = True
            for w, L in (('NW', nw), ('CON', con)):
                if L[j % n] == b: good = False
                if pos['BIG'] < pos[w]:
                    if L[(j - 1) % n] == b: good = False
                else:
                    if L[(j + 1) % n] == b: good = False
            if good: ok.append(b)
        dom.append(ok)
    def rec(j, cur):
        if j == NB:
            for a in range(NB):
                for g in (1, 2):
                    if cur[a] == cur[(a + g) % NB]: return
            c = tuple(cur.count(b) for b in 'YMSOGB')
            if c not in comp: return
            res.append(list(cur)); return
        for b in dom[j]:
            cur.append(b); rec(j + 1, cur); cur.pop()
    rec(0, [])
    return res

def energy(pos, lists, detail=False):
    e = [None] * T
    for w in WALLS:
        L = lists[w]; n = len(L); p = pos[w]
        for j in range(NL): e[5 * j + p] = (L[j % n], w)
    idx = {}
    for n, x in enumerate(e): idx.setdefault(x[0], []).append((n, x[1]))
    E = 0.0; viol = 0; hops = {}
    for b, lst in idx.items():
        m = len(lst)
        for i in range(m):
            n1, w1 = lst[i]
            k = 1
            while k < m:
                n2, w2 = lst[(i + k) % m]; d = (n2 - n1) % T
                if d == 0 or d >= 10: break
                if w1 != w2 and d < 6: viol += 1
                k += 1
            n2, w2 = lst[(i + 1) % m]; d = (n2 - n1) % T
            if d == 0: d = T
            if w1 != w2 and d in HOP:
                wgt = PW.get(frozenset((w1, w2)), 1); E += wgt * HOP[d]
                if detail: hops[(w1, w2, d)] = hops.get((w1, w2, d), 0) + 1
    for w in WALLS:
        L = lists[w]; n = len(L)
        for j in range(n):
            for g in (1, 2):
                if L[j] == L[(j + g) % n]: viol += 1
            if L[j] == L[(j + 3) % n]: E += 2.5
    for w in ('NE', 'SW'):
        L = lists[w]
        for b in DOM[w]:
            c = L.count(b)
            if c == 0: E += 200
            E += 2 * (c - NL / float(len(DOM[w]))) ** 2
    E += 1000 * viol
    return (E, viol, hops) if detail else E

def anneal(pos, nw, con, bigs, rng, secs):
    lists = {'NW': nw[:], 'CON': con[:], 'BIG': rng.choice(bigs),
             'NE': [rng.choice(DOM['NE']) for _ in range(NL)], 'SW': [rng.choice(DOM['SW']) for _ in range(NL)]}
    E = energy(pos, lists); best = (E, {k: v[:] for k, v in lists.items()})
    t0 = time.time(); it = 0; Tm = 30.0
    while True:
        it += 1
        if it % 200 == 0:
            el = time.time() - t0
            if el > secs: break
            Tm = 30.0 * (1 - el / secs) ** 2 + 0.05
        r = rng.random(); undo = None
        if r < 0.06:
            old = lists['BIG']; lists['BIG'] = rng.choice(bigs); undo = ('BIG', old)
        else:
            w = 'NE' if rng.random() < 0.5 else 'SW'; L = lists[w]
            if r < 0.6:
                j = rng.randrange(NL); old = L[j]; L[j] = rng.choice(DOM[w]); undo = (w, j, old)
            else:
                j, k = rng.randrange(NL), rng.randrange(NL); L[j], L[k] = L[k], L[j]; undo = (w, j, k, None)
        E2 = energy(pos, lists)
        if E2 <= E or rng.random() < math.exp((E - E2) / Tm):
            E = E2
            if E < best[0]: best = (E, {k: v[:] for k, v in lists.items()})
        else:
            if undo[0] == 'BIG': lists['BIG'] = undo[1]
            elif len(undo) == 3: lists[undo[0]][undo[1]] = undo[2]
            else: L = lists[undo[0]]; L[undo[1]], L[undo[2]] = L[undo[2]], L[undo[1]]
    return best

if __name__ == '__main__':
    seed = int(sys.argv[1]); secs = float(sys.argv[2]); W = list(sys.argv[3]); order = sys.argv[4]   # order: positions of CON, NW, NE, SW
    rng = random.Random(seed)
    comp = {(1, 1, 1, 1, 2, 2)}
    pos = {'BIG': 0}; pos.update(dict(zip(['CON', 'NW', 'NE', 'SW'], [int(c) for c in order])))
    nw = W[:]; con = [W[(j + 1) % len(W)] for j in range(len(W))]
    bigs = big_lists(pos, nw, con, comp)
    if not bigs: print('no BIG list'); sys.exit()
    E, lists = anneal(pos, nw, con, bigs, rng, secs)
    E, viol, hops = energy(pos, lists, True)
    print(order, ''.join(W), round(E, 1), 'viol', viol, 'bigs', len(bigs), {k: ''.join(v) for k, v in lists.items()}, flush=True)
    print('    hops', sorted(hops.items(), key=lambda kv: kv[0][2]), flush=True)
