#!/usr/bin/env python3
"""Turn the generated footage into what the site ships.

    python3 tools/media.py <source-dir>

The source dir holds the files under the names in SRC below. Outputs land in
assets/hero/ (scroll film frames), assets/video/ (short loops) and
assets/img/v2/ (stills). Re-run it whenever a clip is replaced.

Watermarks: the Veo clips carry a small sparkle in the bottom-right corner.
Every crop below keeps the frame left of x=1700 (1080p clips) or above
y=1650 (the portrait clip), so the sparkle is framed out, never painted over.
The footer of the site says the film and lifestyle images are AI-generated.
"""
import os, shutil, subprocess, sys, tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = {
    'night': 'v-night-916.mp4',      # portrait: the dip at night, push into the sheet
    'morning': 'v-morning-916.mp4',  # portrait: the layers, then the morning stretch
    'film': 'v-film-169.mp4',        # landscape: the whole night-to-morning story
    'room': 'v-room-169.mp4',        # landscape: empty sunlit room, slow pan
    'parents': 'v-parents-916.mp4',  # portrait: older couple, morning chai
    'dip': 'dip.jpg',
    'diwan': 'diwan.webp',
}
# Frames kept from each 24 fps film: [first, last (exclusive), step].
# Slow beats get every frame, so the scrub stays smooth where the page lingers.
SETS = {
    'd': {'segs': [[0, 34, 2], [34, 82, 1], [82, 240, 2]], 'q': 60},
    'm': {'segs': [[0, 120, 3], [120, 228, 2], [228, 254, 1], [254, 372, 2], [372, 433, 3]], 'q': 58},
}


def run(*a):
    subprocess.run(a, check=True)


def ff(*a):
    run('ffmpeg', '-v', 'error', '-y', *a)


def frames(src_args, vf, name):
    spec = SETS[name]
    out = os.path.join(ROOT, 'assets', 'hero', name)
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    tmp = tempfile.mkdtemp()
    ff(*src_args, *(['-vf', vf] if vf else []), '-c:v', 'libwebp', '-quality', str(spec['q']),
       '-compression_level', '6', os.path.join(tmp, '%04d.webp'))
    have = sorted(os.listdir(tmp))
    keep = [i for a, b, s in spec['segs'] for i in range(a, b, s)]
    total = 0
    for i in keep:
        f = os.path.join(tmp, '%04d.webp' % (i + 1))
        if not os.path.exists(f):
            continue
        dst = os.path.join(out, '%04d.webp' % i)
        shutil.copy(f, dst)
        total += os.path.getsize(dst)
    shutil.rmtree(tmp)
    print('%s: %d of %d frames, %.2f MB' % (name, len(keep), len(have), total / 1e6))


def loop(src, vf, out, mode, crf=27):
    """mode 'pingpong' plays forward then back; 'xfade' blends the tail into the head."""
    if mode == 'pingpong':
        fc = '[0:v]%s,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[v]' % vf
    else:
        dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]))
        x = 0.8
        fc = ('[0:v]%s,split[s1][s2];[s1]trim=%.3f:%.3f,setpts=PTS-STARTPTS[b];'
              '[s2]trim=0:%.3f,setpts=PTS-STARTPTS[a];[b][a]xfade=transition=fade:duration=%.3f:offset=%.3f[v]'
              % (vf, x, dur, x, x, dur - 2 * x))
    ff('-i', src, '-filter_complex', fc, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow',
       '-crf', str(crf), '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart', out)
    poster = out.replace('.mp4', '.webp')
    ff('-i', out, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '72', poster)
    print('%s: %.2f MB, poster %.0f KB' % (os.path.basename(out), os.path.getsize(out) / 1e6, os.path.getsize(poster) / 1e3))


def still(img, box, size, out, q=78):
    im = img.crop(box).resize(size, Image.LANCZOS)
    im.save(out, 'WEBP', quality=q, method=6)
    print('%s: %.0f KB' % (os.path.basename(out), os.path.getsize(out) / 1e3))


def grab(src, t, vf):
    tmp = tempfile.mktemp(suffix='.png')
    ff('-ss', str(t), '-i', src, '-frames:v', '1', '-vf', vf, tmp)
    im = Image.open(tmp).convert('RGB')
    os.remove(tmp)
    return im


def main(sd):
    S = {k: os.path.join(sd, v) for k, v in SRC.items()}
    img = os.path.join(ROOT, 'assets', 'img', 'v2')
    vid = os.path.join(ROOT, 'assets', 'video')
    os.makedirs(img, exist_ok=True)
    os.makedirs(vid, exist_ok=True)

    # Scroll film. Landscape: crop the sparkle out, then 1280x720.
    frames(['-i', S['film']], 'crop=1680:945:10:68,scale=1280:720:flags=lanczos', 'd')
    # Portrait: the two Meta clips joined (no visible watermark), 540 wide.
    frames(['-i', S['night'], '-i', S['morning'], '-filter_complex', '[0:v][1:v]concat=n=2:v=1,scale=540:958:flags=lanczos[c]', '-map', '[c]'],
           None, 'm')
    # Opening posters: frame 0 at full resolution and high quality. The page shows these on
    # landing (phones are ~1170 px wide, retina laptops ~2880) and hands over to the film
    # frames once the visitor scrolls. The live ones are AI upscales (see tools/upscale.py), so
    # this plain lanczos version is only written when a poster is missing.
    hero = os.path.join(ROOT, 'assets', 'hero')
    if not os.path.exists(os.path.join(hero, 'poster-d.webp')):
        ff('-i', S['film'], '-frames:v', '1', '-vf', 'crop=1680:945:10:68,scale=2240:1260:flags=lanczos,unsharp=7:7:0.7:5:5:0',
           '-c:v', 'libwebp', '-quality', '84', '-compression_level', '6', os.path.join(hero, 'poster-d.webp'))
    if not os.path.exists(os.path.join(hero, 'poster-m.webp')):
        ff('-i', S['night'], '-frames:v', '1', '-vf', 'scale=1080:1915:flags=lanczos,unsharp=7:7:0.75:5:5:0',
           '-c:v', 'libwebp', '-quality', '86', '-compression_level', '6', os.path.join(hero, 'poster-m.webp'))

    # Loops for the parents section (4:5) and the final close (16:9).
    loop(S['parents'], 'crop=1080:1350:0:300,scale=720:900:flags=lanczos', os.path.join(vid, 'parents.mp4'), 'xfade')
    loop(S['room'], 'crop=1680:945:10:68,scale=1280:720:flags=lanczos', os.path.join(vid, 'room.mp4'), 'pingpong', 29)

    # Stills, all 4:5 at 1080x1350 (720x900 for the persona cards).
    still(Image.open(S['dip']).convert('RGB'), (0, 0, 1408, 1760), (1080, 1350), os.path.join(img, 'dip.webp'))
    d = Image.open(S['diwan']).convert('RGB')
    w = d.width; h = round(w * 5 / 4)
    still(d, (0, (d.height - h) // 2, w, (d.height - h) // 2 + h), (720, 900), os.path.join(img, 'p-diwan.webp'))
    # Persona photos taken from the films themselves, same man, same room.
    still(grab(S['film'], 8.6, 'null'), (500, 0, 1364, 1080), (720, 900), os.path.join(img, 'p-back.webp'))
    still(grab(S['parents'], 2.4, 'null'), (0, 300, 1080, 1650), (720, 900), os.path.join(img, 'p-parents.webp'))
    still(grab(S['room'], 1.0, 'null'), (826, 0, 1690, 1080), (720, 900), os.path.join(img, 'p-couple.webp'))

    # Material close-ups for "what's inside": one frame of the morning clip
    # shows the three layers stacked, so each card is a crop of the same shot.
    stack = grab(S['morning'], 0, 'null')
    for name, box in (('mat-latex', (0, 10, 704, 410)), ('mat-hr', (0, 425, 704, 805)), ('mat-bonded', (0, 840, 704, 1240))):
        still(stack, box, (box[2] - box[0], box[3] - box[1]), os.path.join(img, name + '.webp'), 74)
    # The research band: the man sitting up, smiling, in morning light (film at 7 s).
    morn = grab(S['film'], 7.0, 'null')
    still(morn, (0, 40, 1700, 996), (1600, 900), os.path.join(img, 'band-morning-d.webp'), 72)
    still(morn, (660, 0, 1524, 1080), (720, 900), os.path.join(img, 'band-morning-m.webp'), 74)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
