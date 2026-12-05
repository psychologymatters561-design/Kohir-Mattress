# AI upscale for the two opening posters (assets/hero/poster-m.webp and poster-d.webp).
#
# Real-ESRGAN x4plus, run on the CPU through ncnn, in tiles. No GPU and no paid service needed.
#   1. pip install --target <dir> ncnn numpy pillow        then set SR_PY=<dir>
#   2. Download realesrgan-x4plus.param and .bin (they ship in the realesrgan-ncnn-vulkan release)
#      into <data>/vk/models/                              then set SR_DATA=<data>
#   3. python3 -I tools/upscale.py frame0.png frame0-x4.png
#
# How the live posters were made (Dec 2026):
#   phone:  frame 0 of the night clip (540 x 958)  -> x4 -> lanczos down to 1242 x 2202 -> WebP
#   laptop: frame 0 of the film, 1120 x 630 crop  -> x4 -> lanczos down to 2560 x 1440 -> WebP
# tools/media.py writes plain lanczos posters only when these files are missing, so re-cutting
# the film never overwrites the sharper AI versions.
import sys, os
sys.path.insert(0, os.environ['SR_PY'])
import numpy as np, ncnn
from PIL import Image

HERE = os.environ['SR_DATA']
src, dst = sys.argv[1], sys.argv[2]
TILE = int(sys.argv[3]) if len(sys.argv) > 3 else 200
PAD, S = 10, 4

net = ncnn.Net()
net.opt.use_vulkan_compute = False
net.opt.num_threads = os.cpu_count() or 4
net.load_param(os.path.join(HERE, 'vk/models/realesrgan-x4plus.param'))
net.load_model(os.path.join(HERE, 'vk/models/realesrgan-x4plus.bin'))

img = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255.0
H, W, _ = img.shape
out = np.zeros((H * S, W * S, 3), np.float32)
for y in range(0, H, TILE):
    for x in range(0, W, TILE):
        y0, x0 = max(0, y - PAD), max(0, x - PAD)
        y1, x1 = min(H, y + TILE + PAD), min(W, x + TILE + PAD)
        tile = np.ascontiguousarray(img[y0:y1, x0:x1].transpose(2, 0, 1))
        ex = net.create_extractor()
        ex.input('data', ncnn.Mat(tile))
        _, o = ex.extract('output')
        o = np.array(o).transpose(1, 2, 0)
        ty, tx = (y - y0) * S, (x - x0) * S
        th, tw = (min(y + TILE, H) - y) * S, (min(x + TILE, W) - x) * S
        out[y * S:y * S + th, x * S:x * S + tw] = o[ty:ty + th, tx:tx + tw]
    print('row', y, 'of', H, flush=True)
Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(dst)
print('done', out.shape)
