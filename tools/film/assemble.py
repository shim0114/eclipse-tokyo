# The cut from a plan: each scene is a stretch of a take's pictures (one encoded file each, same settings), joined without
# re-encoding; the sound is laid out by mixaudio.py from the same plan.
# usage: python3 tools/film/assemble.py <plan.json> <out.mp4> [--work=<dir>]
#   paths in the plan ("dir", "file") are relative to the plan's "root" (itself relative to the plan file), or absolute
#   --work: where the encoded scenes and the mixed sound are kept (default: <out.mp4>.work). A scene already encoded there
#           is reused, so changing one scene's frames re-encodes that scene only.
#   a scene may carry a caption (a label burnt into its pictures, lower left, in the game's interface typeface):
#     "caption": "PARRY", and optionally "sub": "answer the white glint" (a smaller second line) — see captions.py
# needs: ffmpeg, ffprobe, numpy
import hashlib, json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from captions import caption_filters, picture_size
args = [a for a in sys.argv[1:] if not a.startswith('--')]; opts = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
if len(args) != 2: sys.exit(__doc__ or 'usage: assemble.py <plan.json> <out.mp4> [--work=<dir>]')
plan_file, out = os.path.abspath(args[0]), os.path.abspath(args[1])
HERE = os.path.dirname(os.path.abspath(__file__))
plan = json.load(open(plan_file)); root = os.path.normpath(os.path.join(os.path.dirname(plan_file), plan.get('root', '.')))
def full(p): return p if os.path.isabs(p) else os.path.normpath(os.path.join(root, p))
for s in plan['scenes']:
    s['dir'] = full(s['dir'])
    if s.get('file'): s['file'] = full(s['file'])
for m in plan.get('beds', []): m['file'] = full(m['file'])
work = os.path.abspath(opts.get('work', out + '.work')); os.makedirs(work, exist_ok=True); os.chdir(work)
FPS = int(plan.get('fps', 30))
ENC = ['-vf', 'scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-maxrate', '22M', '-bufsize', '44M',
       '-profile:v', 'high', '-g', str(FPS * 2), '-r', str(FPS), '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']
lines = []
for s in plan['scenes']:
    a, b = s['frames']; n = b - a; s['secs'] = n / FPS
    cap = caption_filters(s, picture_size(os.path.join(s['dir'], f'f{a:05d}.jpg')), plan)
    v = f"v_{s['name']}_{a}_{b}{'_fo' if s.get('vfade_out') else ''}{'_fi' if s.get('vfade_in') else ''}{'_c' + hashlib.md5(cap.encode()).hexdigest()[:8] if cap else ''}.mp4"
    # (a scene made before its take was filmed again is made anew: its file is older than the take's pictures)
    if os.path.exists(v) and os.path.getmtime(v) < os.path.getmtime(os.path.join(s['dir'], f'f{a:05d}.jpg')): os.remove(v)
    if not os.path.exists(v):
        tmp = 'tmp_' + v
        enc = list(ENC)
        if s.get('vfade_out'): enc[1] = f"fade=t=out:st={max(0, n / FPS - s['vfade_out']):.3f}:d={s['vfade_out']}," + enc[1]      # (a fade inside the scene's own file)
        if s.get('vfade_in'): enc[1] = f"fade=t=in:st=0:d={s['vfade_in']}," + enc[1]
        if cap: enc[1] = cap + ',' + enc[1]      # (drawn before the fades, so that a caption fades with its picture)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-start_number', str(a), '-i', os.path.join(s['dir'], 'f%05d.jpg'), '-frames:v', str(n)] + enc + [tmp], check=True); os.rename(tmp, v)
    got = int(subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', v], capture_output=True, text=True).stdout.strip())
    assert got == n, (v, got, n)
    lines.append(f"file '{v}'"); print(f"{s['name']}: frames {a}..{b - 1} = {n / FPS:.2f} s")
open('list.txt', 'w').write('\n'.join(lines) + '\n')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', 'tmp_video.mp4'], check=True); os.replace('tmp_video.mp4', 'video.mp4')
json.dump(plan, open('plan_resolved.json', 'w'), indent=1)
subprocess.run([sys.executable, os.path.join(HERE, 'mixaudio.py'), 'plan_resolved.json', 'tmp_mix.wav'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'tmp_mix.wav', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', 'sound_all.wav'], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'video.mp4', '-i', 'sound_all.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', 'tmp_out.mp4'], check=True); os.replace('tmp_out.mp4', out)
print(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration,size,bit_rate', '-of', 'default=nw=1', out], capture_output=True, text=True).stdout)
