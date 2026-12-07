# Tiles the stills listed by move_shots.mjs / ult_shots.mjs (their <out-prefix>.json: {shots, cols}) into one sheet.
# usage: python3 tools/checks/sheet.py <shots.json> <sheet.jpg> [scale=0.5]      (needs Pillow)
import json, sys
from PIL import Image
d = json.load(open(sys.argv[1])); shots, cols = d['shots'], d['cols']
scale = float(sys.argv[3]) if len(sys.argv) > 3 else .5
ims = [Image.open(f).convert('RGB') for f in shots]
w, h = int(ims[0].width * scale), int(ims[0].height * scale)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (w * cols, h * rows))
for i, im in enumerate(ims): sheet.paste(im.resize((w, h)), ((i % cols) * w, (i // cols) * h))
sheet.save(sys.argv[2]); print(sheet.size)
