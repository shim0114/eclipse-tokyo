# A copy of a video that fits under a size limit (a site's upload cap): two-pass x264 at the bitrate the limit allows,
# scaled down if asked. The sound is re-encoded to AAC.
# usage: python3 tools/film/fit.py <in.mp4> <out.mp4> --mb=9.5 [--h=720] [--audio=128] [--pictures=<an earlier copy>]
#   --mb     the size to stay under, in megabytes of 1,000,000 bytes (aim a little below the site's limit)
#   --h      the height of the copy (default: the source's); the width follows
#   --audio  kb/s for the sound (default 128)
#   --pictures=<an earlier copy>  for a film whose sound alone was changed: that copy's pictures are kept as they are and
#            only the sound is encoded again, from <in.mp4> (--h is not used; the result must still fit under --mb)
# needs: ffmpeg, ffprobe
import os, subprocess, sys, tempfile
args = [a for a in sys.argv[1:] if not a.startswith('--')]; opts = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
if len(args) != 2 or 'mb' not in opts: sys.exit('usage: fit.py <in.mp4> <out.mp4> --mb=9.5 [--h=720] [--audio=128] [--pictures=<an earlier copy>]')
src, out = os.path.abspath(args[0]), os.path.abspath(args[1]); limit = float(opts['mb']) * 1e6; audio = int(opts.get('audio', 128))
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout)
if opts.get('pictures'):
    pic = os.path.abspath(opts['pictures']); pdur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', pic], capture_output=True, text=True).stdout)
    if abs(pdur - dur) > 0.05: sys.exit(f'{pic} is {pdur:.2f} s long, {src} {dur:.2f} s: not the same film')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', pic, '-i', src, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', f'{audio}k', '-movflags', '+faststart', out + '.tmp.mp4'], check=True)
    size = os.path.getsize(out + '.tmp.mp4')
    if size > limit: os.remove(out + '.tmp.mp4'); sys.exit(f'{size / 1e6:.2f} MB with the new sound: over the limit of {opts["mb"]} MB (encode the pictures again, without --pictures)')
    os.replace(out + '.tmp.mp4', out); print(f'{out}: {size / 1e6:.2f} MB (limit {opts["mb"]}), {dur:.1f} s, pictures as in {os.path.basename(pic)}, sound {audio} kb/s'); sys.exit(0)
vf = ['-vf', f"scale=-2:{int(opts['h'])}:flags=lanczos"] if opts.get('h') else []
kbps = limit * 8 / dur / 1000 * 0.985 - audio                     # (1.5 % kept back for the container)
if kbps < 200: sys.exit(f'{dur:.1f} s does not fit in {opts["mb"]} MB at any useful quality')
log = os.path.join(tempfile.mkdtemp(prefix='fit_'), 'pass')
common = ['-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']
for attempt in range(4):
    rate = ['-b:v', f'{int(kbps)}k', '-maxrate', f'{int(kbps * 2)}k', '-bufsize', f'{int(kbps * 4)}k', '-passlogfile', log]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src] + vf + common + rate + ['-pass', '1', '-an', '-f', 'null', os.devnull], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src] + vf + common + rate + ['-pass', '2', '-c:a', 'aac', '-b:a', f'{audio}k', '-movflags', '+faststart', out + '.tmp.mp4'], check=True)
    size = os.path.getsize(out + '.tmp.mp4')
    if size <= limit: break
    kbps *= limit / size * 0.98                                    # (over: once more, a little lower)
else: sys.exit(f'still {size / 1e6:.2f} MB after four tries')
os.replace(out + '.tmp.mp4', out)
print(f'{out}: {size / 1e6:.2f} MB (limit {opts["mb"]}), {dur:.1f} s, video {int(kbps)} kb/s, sound {audio} kb/s')
