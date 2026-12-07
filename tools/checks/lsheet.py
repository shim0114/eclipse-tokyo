# Tiles the stills of lang_shots.mjs into one sheet.
# usage: python3 tools/checks/lsheet.py <out-prefix> <lang> <screen,screen,...> <sheet.jpg> [columns=2]      (needs Pillow)
import sys
from PIL import Image
pre, lang, names, out = sys.argv[1], sys.argv[2], sys.argv[3].split(','), sys.argv[4]
cols = int(sys.argv[5]) if len(sys.argv) > 5 else 2
ims = [Image.open(f'{pre}_{lang}_{n}.jpg') for n in names]
W, H = ims[0].size
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (W * cols, H * rows))
for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * W, (i // cols) * H))
sheet.save(out, quality=88); print(sheet.size)
