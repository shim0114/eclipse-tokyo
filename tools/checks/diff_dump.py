# Compares dumps written by dump_touch.mjs and saved as d_<name>.json in the current folder: which values differ between
# two runs, leaving out those that already differ between two runs of the same kind (noise).
# usage: python3 tools/checks/diff_dump.py <base name> <other name> [<a second base, to measure the noise>]
import json, sys
def load(n): return json.load(open(f'd_{n}.json'))
base=load(sys.argv[1]); noise=set()
if len(sys.argv)>3 and sys.argv[3]:
    b2=load(sys.argv[3])
    for part in ('fight','after'):
        if part in base and part in b2:
            for k in set(base[part])|set(b2[part]):
                if base[part].get(k)!=b2[part].get(k): noise.add((part,k))
o=load(sys.argv[2])
def num(s):
    try: return [float(x) for x in str(s).split(',')]
    except: return None
for part in ('fight','after'):
    if part not in o or part not in base: continue
    rows=[]
    for k in sorted(set(base[part])|set(o[part])):
        a,b=base[part].get(k),o[part].get(k)
        if a==b: continue
        na,nb=num(a),num(b); small = na and nb and len(na)==len(nb) and max(abs(x-y) for x,y in zip(na,nb))<0.02
        if small: continue
        rows.append(('~ ' if (part,k) in noise else '!! ')+f'{k}: {str(a)[:60]}  ->  {str(b)[:60]}')
    print(f'--- {part}: {sys.argv[2]} vs {sys.argv[1]}  ({len(rows)} differ; "~" also differs between two untouched runs)')
    for r in rows: 
        if r.startswith('!!') or len(sys.argv)>4: print('  '+r)
