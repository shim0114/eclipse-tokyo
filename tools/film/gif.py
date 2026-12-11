# A silent looping picture from a plan — a GIF, or an animated WebP when the output's name ends in .webp. It reads the same
# "scenes" (take folder + frame range) as assemble.py; sound entries are ignored.
# A README shows either one moving without a click. WebP keeps full colour and is far smaller: 21 s at 1280x720 is about
# 9 MB as WebP, where a GIF of that length is 18 MB at 480 px wide.
# usage: python3 tools/film/gif.py <plan.json> <out.gif> [--w=640] [--fps=15] [--colors=256] [--dither=bayer:bayer_scale=4]
#                                                        [--palette=one|each] [--pre=<filter>]
#   --fps      15 takes every 2nd picture of a 30 fps take, 10 every 3rd: a rate that divides 30 keeps the motion even.
#              Another rate (12) takes the nearest picture each time, so the steps alternate between 2 and 3.
#   --palette  one: a single palette for the whole GIF (smallest file).  each: a palette per picture (truer colour on
#              scenes that differ a lot, but a larger file and some flicker in flat areas).
#   --dither   ffmpeg's paletteuse dither: bayer:bayer_scale=0..5 (higher = less pattern, more banding), sierra2_4a, none
#   --q        WebP only: quality 0..100 (default 60); the palette and dither options are for GIFs
#   --pre      an ffmpeg filter applied to the pictures first, e.g. --pre=hqdn3d=3:2:6:4 (a light denoise: pictures that
#              differ less from one to the next make a smaller GIF)
# needs: ffmpeg
import json, os, shutil, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from captions import caption_filters, picture_size
args = [a for a in sys.argv[1:] if not a.startswith('--')]; opts = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
if len(args) != 2: sys.exit('usage: gif.py <plan.json> <out.gif> [--w=640] [--fps=15] [--colors=256] [--dither=bayer:bayer_scale=4] [--palette=one|each]')
plan_file, out = os.path.abspath(args[0]), os.path.abspath(args[1])
plan = json.load(open(plan_file)); root = os.path.normpath(os.path.join(os.path.dirname(plan_file), plan.get('root', '.')))
SRC = int(plan.get('fps', 30)); FPS = int(opts.get('fps', 15)); W = int(opts.get('w', 640))
tmp = tempfile.mkdtemp(prefix='gif_'); n = 0; caps = []; size = None
try:
    for s in plan['scenes']:
        d = s['dir'] if os.path.isabs(s['dir']) else os.path.join(root, s['dir']); a, b = s['frames']; k = 0; n0 = n
        for f in (a + i * SRC // FPS for i in range(-(-(b - a) * FPS // SRC))):
            src = os.path.join(d, f'f{f:05d}.jpg')
            if not os.path.exists(src): sys.exit(f'missing {src}')
            os.symlink(src, os.path.join(tmp, f'{n:05d}.jpg')); n += 1; k += 1
        if size is None: sw, sh = picture_size(os.path.join(d, f'f{a:05d}.jpg')); size = (W, round(W * sh / sw / 2) * 2)
        # (a scene's caption, drawn on the scaled pictures of that scene only; --captions=0 leaves them out)
        if s.get('caption') and opts.get('captions', '1') != '0': caps.append(caption_filters(s, size, plan, enable=f'between(n,{n0},{n - 1})'))
        print(f"{s['name']}: frames {a}..{b - 1}, {k} pictures = {k / FPS:.2f} s")
    inp = ['-framerate', str(FPS), '-i', os.path.join(tmp, '%05d.jpg')]
    sc = (opts['pre'] + ',' if opts.get('pre') else '') + f'scale={W}:-2:flags=lanczos' + ''.join(',' + c for c in caps); dither = opts.get('dither', 'bayer:bayer_scale=4'); colors = opts.get('colors', '256')
    if out.lower().endswith('.webp'):
        tmpout = out + '.tmp.webp'
        cmd = ['ffmpeg', '-v', 'error', '-y'] + inp + ['-vf', sc, '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', opts.get('q', '60'), '-compression_level', '6', '-loop', '0', '-an', tmpout]
    elif opts.get('palette', 'one') == 'each':
        graph = f'{sc},split[a][b];[a]palettegen=stats_mode=single:max_colors={colors}[p];[b][p]paletteuse=new=1:dither={dither}'
        tmpout = out + '.tmp.gif'
        cmd = ['ffmpeg', '-v', 'error', '-y'] + inp + ['-lavfi', graph, '-loop', '0', tmpout]
    else:
        pal = os.path.join(tmp, 'palette.png')
        subprocess.run(['ffmpeg', '-v', 'error', '-y'] + inp + ['-vf', f'{sc},palettegen=stats_mode=diff:max_colors={colors}', pal], check=True)
        cmd = ['ffmpeg', '-v', 'error', '-y'] + inp + ['-i', pal, '-lavfi', f'{sc}[x];[x][1:v]paletteuse=dither={dither}:diff_mode=rectangle', '-loop', '0', out + '.tmp.gif']; tmpout = out + '.tmp.gif'
    subprocess.run(cmd, check=True); os.replace(tmpout, out)
    print(f'{out}: {n} pictures, {n / FPS:.1f} s at {FPS} fps, {W} px wide, {os.path.getsize(out) / 1e6:.1f} MB')
finally:
    shutil.rmtree(tmp, ignore_errors=True)
