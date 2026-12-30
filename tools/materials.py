"""Rebuild the seamless surface library. Run from the project root with numpy and Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

OUT = Path('public/art')
OUT.mkdir(exist_ok=True)
rng = np.random.default_rng(33071)
N = 1024
y, x = np.mgrid[:N, :N].astype('f')

def noise(cols, rows=None):
    """Periodic bicubic value noise."""
    rows = rows or cols
    grid = rng.standard_normal((rows, cols)).astype('f')
    pad = np.pad(grid, 2, mode='wrap')
    return np.asarray(Image.fromarray(pad).resize((N, N), Image.Resampling.BICUBIC,
                                                 box=(2, 2, cols+2, rows+2)))

def fbm(start, count, decay=.65):
    return sum(noise(start << k) * decay**k for k in range(count))

def sat(a):
    return np.clip(a, 0, 1)

def rgb(a, color):
    return a[..., None] * np.array(color)

def save(name, array, quality=85):
    Image.fromarray(np.clip(array, 0, 255).astype('uint8')).save(OUT/(name+'.webp'), quality=quality, method=5)

def material(name, color, height, rough):
    save(name, color)
    dx, dy = [np.roll(height, 1, axis=i) - np.roll(height, -1, axis=i) for i in (1, 0)]
    norm = np.sqrt(dx*dx + dy*dy + 1)
    save(name+'-n', np.stack([128+126*dx/norm, 128-126*dy/norm, sat(rough)*255], axis=-1), 88)

def scratches(count, split=False):
    canvas = Image.new('L', (N, N))
    draw = ImageDraw.Draw(canvas)
    def branch(sx, sy, theta, length, size):
        for i in range(length):
            theta += rng.normal(0, .52 if split else .06)
            d = rng.uniform(2, 11)
            ex, ey = sx + d*np.cos(theta), sy + d*np.sin(theta)
            for a in (0, -N, N):
                for b in (0, -N, N):
                    draw.line((sx+a, sy+b, ex+a, ey+b), int(rng.uniform(80, 255)), size)
            sx, sy = ex, ey
            if split and size > 1 and rng.random() < .08:
                branch(sx, sy, theta + rng.normal(), length//3, size-1)
    for _ in range(count):
        branch(*rng.uniform(0, N, 2), rng.uniform(0, 6.28), rng.integers(16, 90) if split else rng.integers(1, 11),
               int(rng.integers(1, 4)) if split else 1)
    return np.asarray(canvas.filter(ImageFilter.GaussianBlur(.55)))/255.

def cement():
    chips = sat((fbm(96, 4) - 2.15)*2)
    dirt = fbm(4, 8, .78)
    pits = sat(noise(480)-1.65)
    grain = noise(1024)
    streak = noise(200, 3)*.5 + noise(60, 4) + noise(500, 6)*.2
    warp = noise(160)*.68
    line = np.minimum(abs((y+warp+128)%256-128), abs((x+warp+256)%512-256))
    joint = sat(1.65-line*.66)
    run = np.exp(-((y+warp)%256)/75)*sat(streak*.5+.3)
    holes = np.hypot(x%256-128, y%256-128)+warp*.32
    tie = sat(5-holes) + .44*sat(1.5-abs(holes-6))
    fissure = scratches(7, True)
    patina = sat(.22*streak+.18*dirt-.05)
    v = 162 + dirt*8 + grain*9 - pits*42 - chips*18 - joint*44 - run*48 - tie*78 - fissure*66
    height = dirt*.09 + grain*.044 - pits*.36 - joint*.42 - chips*.23 - tie - fissure*.5
    material('cast', rgb(v,[1,.987,.946])-rgb(patina,[19,24,27]), height, .84+.04*dirt-.09*run)

def ground():
    grit = noise(830)
    gravel = fbm(230, 3)
    stains = fbm(4, 8, .69)
    cracks = scratches(14, True)
    aggregate = sat((gravel-1.1)*1.65)
    patch = sat((stains + .1*grit - .62)*6)
    dust = sat(fbm(6, 7)*.6-.1)
    v = 112 + gravel*12 + grit*12 + aggregate*38 - cracks*77 + stains*6
    color = (rgb(v,[.965,.974,1]) + rgb(dust,[38,28,13]))*(1-.43*patch[...,None])
    height = (.1*grit+.13*gravel + .11*aggregate - cracks*.7+stains*.12)*(1-.91*patch)
    material('grit',color,height,.88-.75*patch+.035*grit)

def metal():
    grain = noise(960)
    rust = fbm(7, 8, .78)
    scuff = scratches(920)
    brushed = noise(8, 1024)
    flake = sat((rust+.24*grain-2.85)*4)
    stain = noise(125, 5)
    v = 195+grain*6+stain*7+brushed*4+scuff*84-rust*9
    color = rgb(v,[1,1,1]) - rgb(flake,[41,77,107])
    material('alloy',color,grain*.031+brushed*.02-.22*flake-.16*scuff,.54+.085*rust+.06*stain-.33*scuff)

def shale():
    warp = fbm(4, 6)*16
    layer = np.sin((y+warp)*np.pi/32 + np.sin(x*np.pi/256))
    slab = noise(12, 40)+noise(20, 65)*.7+layer*.6
    detail = fbm(40, 5, .8)
    seam = sat(1-abs(slab)*5)
    v = 134 + detail*11 + slab*11 - seam*40 + noise(950)*8
    material('stone',rgb(v,[1,.91,.8]),slab*.58+detail*.18-seam*.62,.93+detail*.03)

if __name__ == '__main__':
    cement()
    ground()
    metal()
    shale()
    save('cloud', 125+fbm(5,8,.6)*40, 90)

    film = fbm(3, 8, .79)
    speckle = noise(1024)
    runoff = fbm(8, 6, .6) + noise(80, 3)*.8 + noise(370, 6)*.28
    corrosion = fbm(12, 7, .74) + speckle*.3
    save('weather', np.stack([127+film*36+speckle*17,128+runoff*39,127+corrosion*45], axis=-1))
