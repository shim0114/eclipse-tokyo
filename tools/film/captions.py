# Captions for a cut: a label burnt into a scene's pictures, lower left, in the game's interface typeface (Chakra Petch,
# from node_modules/@fontsource: `npm install`). Used by assemble.py and gif.py for a scene that has "caption" (and "sub").
# The plan may set "caption_font" (a font file, relative to the repository) and "caption_at": [x, y] as fractions of the
# picture (default [0.05, 0.775]: over the heroine's health bar, clear of the dialogue box and of the buttons); a scene
# may set its own "caption_at" where that corner is taken (the duel select's list of knights).
import os, subprocess
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
FONT = 'node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff2'
SUBFONT = 'node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-600-normal.woff2'
def picture_size(file):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], capture_output=True, text=True).stdout.strip()
    w, h = out.split(','); return int(w), int(h)
def esc(t):      # the text of a drawtext filter inside a filter graph
    for a, b in (('\\', '\\\\'), ("'", "\u2019"), (':', '\\:'), ('%', '\\%'), (',', '\\,'), (';', '\\;'), ('[', '\\['), (']', '\\]')): t = t.replace(a, b)
    return t
def font(plan, key, default):
    f = plan.get(key) or default; f = f if os.path.isabs(f) else os.path.join(ROOT, f)
    if not os.path.exists(f): raise SystemExit(f'caption font not found: {f} (run `npm install`, or set "{key}" in the plan)')
    return f.replace('\\', '/').replace(':', '\\:')
def caption_filters(scene, size, plan, enable=None):
    """ffmpeg filters (a string, '' if the scene has no caption) that draw the scene's caption on pictures of `size`"""
    text = scene.get('caption')
    if not text: return ''
    w, h = size; x, y = scene.get('caption_at') or plan.get('caption_at', [0.05, 0.775]); px, py = round(w * x), round(h * y)
    fs = round(h * 0.056); pad = round(h * 0.017); en = f":enable='{enable}'" if enable else ''
    out = [f"drawtext=fontfile={font(plan, 'caption_font', FONT)}:text='{esc(text)}':fontsize={fs}:fontcolor=0xd9ff58:x={px}:y={py}:box=1:boxcolor=0x10140a@0.86:boxborderw={pad}{en}"]
    if scene.get('sub'):
        fs2 = round(h * 0.027)
        out.append(f"drawtext=fontfile={font(plan, 'caption_subfont', SUBFONT)}:text='{esc(scene['sub'])}':fontsize={fs2}:fontcolor=0xf4f6ea:x={px}:y={py + fs + pad + round(h * 0.012)}:box=1:boxcolor=0x10140a@0.86:boxborderw={round(pad * 0.62)}{en}")
    return ','.join(out)
