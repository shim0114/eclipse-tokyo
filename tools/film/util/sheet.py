# A contact sheet of a take: every <step>th picture from frame <a> to <b>, with its time written on it.
# usage: python3 tools/film/util/sheet.py <take dir> <sheet.jpg> <a> <b> <step> [columns=4] [tile width=480]      (needs Pillow)
import sys, glob
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]
a, b, step = int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
cols = int(sys.argv[6]) if len(sys.argv) > 6 else 4
tw = int(sys.argv[7]) if len(sys.argv) > 7 else 480
fs = [f for f in sorted(glob.glob(d + '/f*.jpg')) if a <= int(f[-9:-4]) <= b and (int(f[-9:-4]) - a) % step == 0]
ims = [Image.open(f) for f in fs]
if not ims: sys.exit('no frames')
w, h = ims[0].size; th = tw * h // w
rows = (len(ims) + cols - 1) // cols
sh = Image.new('RGB', (tw * cols, th * rows))
for i, (f, im) in enumerate(zip(fs, ims)):
    im = im.resize((tw, th)); ImageDraw.Draw(im).text((6, 4), f'{int(f[-9:-4]) / 30:.1f}s', fill=(255, 255, 0))
    sh.paste(im, ((i % cols) * tw, (i // cols) * th))
sh.save(out, quality=86); print(len(ims), 'frames', sh.size)
