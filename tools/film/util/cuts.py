# A plan's cuts at a glance: for every scene its first, middle and last picture, one row per scene, with the scene's name,
# frame range and length written on it — to check where each cut begins and ends before (and after) assembling.
# usage: python3 tools/film/util/cuts.py <plan.json> <sheet.jpg> [tile width=640] [first scene] [last scene]      (needs Pillow)
import json, os, sys
from PIL import Image, ImageDraw
plan_file, out = os.path.abspath(sys.argv[1]), sys.argv[2]
tw = int(sys.argv[3]) if len(sys.argv) > 3 else 640
plan = json.load(open(plan_file)); root = os.path.normpath(os.path.join(os.path.dirname(plan_file), plan.get('root', '.')))
scenes = plan['scenes'][int(sys.argv[4]) if len(sys.argv) > 4 else 0:(int(sys.argv[5]) + 1) if len(sys.argv) > 5 else None]
fps = int(plan.get('fps', 30)); rows = []; t = 0.0
for s in plan['scenes']:
    a, b = s['frames']; s['_at'] = t; t += (b - a) / fps
for s in scenes:
    d = s['dir'] if os.path.isabs(s['dir']) else os.path.join(root, s['dir']); a, b = s['frames']
    ims = []
    for f in (a, (a + b - 1) // 2, b - 1):
        p = os.path.join(d, f'f{f:05d}.jpg')
        if not os.path.exists(p): sys.exit(f'missing {p}')
        im = Image.open(p); im = im.resize((tw, tw * im.size[1] // im.size[0])); ImageDraw.Draw(im).text((6, 4), f'{f}', fill=(255, 255, 0)); ims.append(im)
    row = Image.new('RGB', (tw * 3, ims[0].size[1])); [row.paste(im, (i * tw, 0)) for i, im in enumerate(ims)]
    label = f"{s['name']}  frames {a}..{b - 1}  {(b - a) / fps:.2f} s  at {s['_at']:.2f} s" + (f"  caption: {s['caption']}" if s.get('caption') else '')
    dr = ImageDraw.Draw(row); dr.rectangle((0, row.size[1] - 16, tw * 3, row.size[1]), fill=(0, 0, 0)); dr.text((6, row.size[1] - 14), label, fill=(255, 255, 255)); rows.append(row)
sheet = Image.new('RGB', (tw * 3, sum(r.size[1] for r in rows))); y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.size[1]
sheet.save(out, quality=86); print(len(rows), 'scenes', sheet.size, f'total {t:.2f} s')
