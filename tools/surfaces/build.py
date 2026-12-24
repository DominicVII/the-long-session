#!/usr/bin/env python3
# Builds assets/surfaces/ from surface sets published under CC0 by Poly Haven (https://polyhaven.com/license) and
# ambientCG (https://ambientcg.com, polished marble). This is the project's own converter: it reads the published
# colour, normal (OpenGL convention) and ARM maps (ambient occlusion in red, roughness in green, metal in blue) at 1k
# and writes
#   <set>_d_1k.webp / <set>_d_512.webp     colour, sRGB
#   <set>_n_1k.webp / _512 / _256          normal, linear
#   <set>_a_512.webp / <set>_a_256.webp    AO / roughness / metal, linear
#   surfaces.json                          each set's true size in metres, its mean colour (linear) and roughness
# Halving is done in linear light for colour and on unit vectors for normals, so a smaller map keeps the tone and
# the relief of the larger one.
#
# It also lays floors: LAID sets cut a scan into the game's own tile layout (the 1 m squares of the Rotunda's
# checkerboard, the polished marble of the halls, the slabs of a pavement), each tile a different piece of the stone,
# turned or mirrored, with a tight joint between tiles and each tile set a hair out of level, as a real floor is.
#
# usage: python3 -I tools/surfaces/build.py <polyhaven-assets.json> <polyhaven dir> <ambientcg dir> <out dir>
#   <polyhaven-assets.json>  https://api.polyhaven.com/assets?t=textures (for sizes and authors)
#   <polyhaven dir>          <set>/d.jpg, <set>/n.jpg, <set>/a.jpg for each set in SETS (the 1k jpg files)
#   <ambientcg dir>          <asset>/d.jpg, n.jpg, r.jpg: the _Color, _NormalGL and _Roughness files of the 2K-JPG
#                            download of each ambientCG asset a LAID set uses
import json
import os
import sys

import numpy as np
from PIL import Image

# The sets the game uses, by the surface they give it (see js/world/surfaces.js for which material takes which).
SETS = [
    'granite_tile',                                                                # polished granite
    'sandstone_blocks_08',                                                         # the Capitol's cut stone
    'painted_plaster_wall', 'white_stucco_02',                                     # walls inside and out
    'wooden_panels', 'herringbone_parquet', 'diagonal_parquet',                    # panelling and floors
    'wood_table_001', 'dark_wood', 'american_walnut_veneer', 'flamed_black_veneer',  # furniture woods
    'red_brick', 'asphalt_01', 'gravel_floor',                                     # streets and yards
    'leafy_grass', 'aerial_grass_rock', 'brown_mud_02', 'dry_decay_leaves',       # lawns, fields, beds, leaves
    'roof_slates_03', 'green_metal_rust',                                          # roofs: slate, patinated copper
    'brown_leather', 'quatrefoil_jacquard_fabric', 'velour_velvet', 'hessian_230', 'scuba_suede',  # leather, cloth
    'bark_willow', 'poly_wool_herringbone', 'rough_linen',                         # bark; carpet and silk relief
]
# Sets the game dyes to its own colours (plaster in sage or red, velvet in blue, leaves in green, leather in green):
# their colour map is kept as light and shade only (linear luminance, no hue of its own), so a dye takes cleanly.
NEUTRAL = {'painted_plaster_wall', 'white_stucco_02', 'velour_velvet', 'quatrefoil_jacquard_fabric', 'scuba_suede',
           'brown_leather', 'dry_decay_leaves', 'green_metal_rust', 'poly_wool_herringbone', 'rough_linen'}


# Laid floors and walls. src: the scans, 'acg:<asset>' (ambientCG; taken as 2 m across) or 'ph:<set>' (Poly Haven,
# at its true size); a checkerboard takes its light squares from the first and its dark squares from the second.
# grid: tiles across the set; size: the set in metres as the game's design lays it (the material's own tile, so the
# set is drawn at the size the room was designed with); joint: half the joint's width in mm; grout: how dark the joint
# is; tone: how much one tile differs from the next; tilt: how far a tile is out of level (radians);
# levels: for a checkerboard, the mean brightness (linear) of the light and the dark stone in the game's design;
# within: the scan is itself laid in tiles, this many across and down, and each piece is cut from inside one of them,
# clear of its joints.
LAID = {
    'laid_marble': dict(src=['acg:Marble005'], grid=2, size=2.0, joint=3.0, grout=0.62, tone=0.025, tilt=0.004,
                        name='Laid marble (white, grey-veined)'),
    'laid_checker': dict(src=['acg:Marble001', 'acg:Marble009'], grid=4, size=4.0, joint=4.0, grout=0.55, tone=0.02,
                         tilt=0.004, levels=[0.66, 0.0135], name='Laid checkerboard (cream and green-black marble)'),
    'laid_concrete': dict(src=['ph:concrete_floor_worn_001'], grid=2, size=3.0, joint=8.0, grout=0.36, tone=0.05,
                          tilt=0.006, name='Laid pavement slabs (worn concrete)'),
    'laid_granite': dict(src=['ph:granite_tile_03'], within=(3, 2), grid=4, size=6.0, joint=12.0, grout=0.28,
                         tone=0.06, tilt=0.006, name='Laid granite flags'),
}


def srgb_to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lin_to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def halve(a):
    h, w = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2
    a = a[:h, :w]
    return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) * 0.25


def load(path, size=1024):
    im = Image.open(path).convert('RGB')
    if im.size != (size, size):
        im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im).astype(np.float64) / 255.0


def save(a, path, q):
    Image.fromarray(np.clip(np.round(a * 255), 0, 255).astype(np.uint8)).save(path, 'WEBP', quality=q, method=6)


def colour(src, out, name, neutral=False):
    lin = srgb_to_lin(load(src))
    if neutral:
        y = lin @ np.array([0.2126, 0.7152, 0.0722])
        lin = np.repeat((y / max(1e-6, float(np.percentile(y, 99.5))) * 0.8)[..., None], 3, axis=2)
    save(lin_to_srgb(lin), f'{out}/{name}_d_1k.webp', 84)
    save(lin_to_srgb(halve(lin)), f'{out}/{name}_d_512.webp', 84)
    return [round(float(x), 5) for x in lin.reshape(-1, 3).mean(0)]


def normal(src, out, name):
    v = load(src) * 2 - 1
    v /= np.maximum(np.linalg.norm(v, axis=2, keepdims=True), 1e-6)
    # how much relief the map carries (mean tilt away from flat), for the record
    relief = round(float(np.mean(1 - v[..., 2])), 4)
    save(v * 0.5 + 0.5, f'{out}/{name}_n_1k.webp', 90)
    for r in ('512', '256'):
        v = halve(v)
        v /= np.maximum(np.linalg.norm(v, axis=2, keepdims=True), 1e-6)
        save(v * 0.5 + 0.5, f'{out}/{name}_n_{r}.webp', 90)
    return relief


def arm(src, out, name):
    a = load(src)
    h = halve(a)
    save(h, f'{out}/{name}_a_512.webp', 88)
    save(halve(h), f'{out}/{name}_a_256.webp', 88)
    return round(float(a[..., 1].mean()), 4), round(float(a[..., 0].mean()), 4), round(float(a[..., 2].mean()), 4)


def resample(a, n):
    # a float image to n x n: an area average going down, Lanczos going up
    if a.shape[0] == n:
        return a
    f = Image.BOX if a.shape[0] > n else Image.LANCZOS
    return np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32), 'F').resize((n, n), f))
                     for c in range(a.shape[2])], axis=2).astype(np.float64)


def piece(img, frac, ox, oy, n, within=None):
    # a square piece of a seamless scan, frac of its width, from (ox, oy), running round its edges, at n x n. Within
    # (cols, rows, col, row): the piece is cut from inside that one of the scan's own tiles, clear of its joints
    h, w = img.shape[:2]
    if within:
        cols, rows, c, r = within
        tw, th = w / cols, h / rows
        m = int(min(tw, th) * 0.92)
        x0 = int(c * tw + (tw - m) * (0.04 + 0.92 * ox)) if tw > m else int(c * tw)
        y0 = int(r * th + (th - m) * (0.04 + 0.92 * oy)) if th > m else int(r * th)
        ys, xs = (np.arange(m) + y0) % h, (np.arange(m) + x0) % w
        return resample(img[ys][:, xs], n)
    m = int(round(frac * w))
    ys, xs = (np.arange(m) + int(oy * h)) % h, (np.arange(m) + int(ox * w)) % w
    return resample(img[ys][:, xs], n)


def turn(img, k, flip, vec=False):
    # k quarter turns (anticlockwise as seen), then mirrored left to right; a normal map's vectors turn with it
    img = np.rot90(img, k).copy()
    if vec:
        for _ in range(k % 4):
            x, y = img[..., 0].copy(), img[..., 1].copy()
            img[..., 0], img[..., 1] = -y, x
    if flip:
        img = img[:, ::-1].copy()
        if vec:
            img[..., 0] = -img[..., 0]
    return img


def lay(name, spec, ph_meta, ph_dir, acg_dir, out, N=1024):
    rng = np.random.default_rng(sum(map(ord, name)))   # the same floor every time it is built
    srcs = []
    for s in spec['src']:
        kind, a = s.split(':')
        if kind == 'acg':
            d = srgb_to_lin(load(f'{acg_dir}/{a}/d.jpg', 2048))
            n = load(f'{acg_dir}/{a}/n.jpg', 2048) * 2 - 1
            r = load(f'{acg_dir}/{a}/r.jpg', 2048)[..., :1]
            o = np.ones_like(r)
            srcs.append(dict(d=d, n=n, r=r, o=o, m=2.0, by='ambientCG', ref=a))
        else:
            d = srgb_to_lin(load(f'{ph_dir}/{a}/d.jpg'))
            n = load(f'{ph_dir}/{a}/n.jpg') * 2 - 1
            arm_ = load(f'{ph_dir}/{a}/a.jpg')
            dims = ph_meta[a].get('dimensions') or [2000, 2000]
            srcs.append(dict(d=d, n=n, r=arm_[..., 1:2], o=arm_[..., 0:1], m=dims[0] / 1000, by='Poly Haven', ref=a,
                             authors=sorted((ph_meta[a].get('authors') or {}).keys())))
    for i, lv in enumerate(spec.get('levels') or []):
        y = srcs[i]['d'] @ np.array([0.2126, 0.7152, 0.0722])
        srcs[i]['d'] = srcs[i]['d'] * (lv / max(1e-6, float(y.mean())))
    g, size = spec['grid'], spec['size']
    T = N // g
    tile_m = size / g
    D, Nn, R, O = np.zeros((N, N, 3)), np.zeros((N, N, 3)), np.zeros((N, N, 1)), np.zeros((N, N, 1))
    for j in range(g):          # rows, from the top
        for i in range(g):      # columns
            src = srcs[(i + j) % 2] if len(srcs) > 1 else srcs[0]
            frac = min(1.0, tile_m / src['m'])
            ox, oy, k, fl = rng.random(), rng.random(), int(rng.integers(4)), bool(rng.integers(2))
            wi = None
            if spec.get('within'):
                wc, wr = spec['within']
                wi = (wc, wr, int(rng.integers(wc)), int(rng.integers(wr)))
            sl = (slice(j * T, (j + 1) * T), slice(i * T, (i + 1) * T))
            tone = 1 + rng.normal(0, spec['tone'])
            D[sl] = turn(piece(src['d'], frac, ox, oy, T, wi), k, fl) * tone
            nn = turn(piece(src['n'], frac, ox, oy, T, wi), k, fl, vec=True)
            nn[..., 0] += rng.normal(0, spec['tilt']); nn[..., 1] += rng.normal(0, spec['tilt'])
            Nn[sl] = nn
            R[sl] = turn(piece(src['r'], frac, ox, oy, T, wi), k, fl)
            O[sl] = turn(piece(src['o'], frac, ox, oy, T, wi), k, fl)
    # the joints: a narrow groove along every tile edge, darker, matt and in shadow
    px = (np.arange(N) % T) + 0.5
    edge = np.minimum(px, T - px)
    dist = np.minimum(edge[None, :], edge[:, None])
    w = spec['joint'] / 1000 / (size / N)             # half-width in pixels
    t = np.clip(dist / max(w, 0.5), 0, 1)
    m = (1 - t * t * (3 - 2 * t))[..., None]           # 1 on the joint line, 0 on the face of the tile
    D = D * (1 - m * (1 - spec['grout']))
    R = np.clip(R + m * 0.35, 0, 1)
    O = O * (1 - m * 0.55)
    hgt = -m[..., 0] * max(w, 0.5) * 0.9               # the groove, in pixels of depth
    gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 0.5
    gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 0.5
    Nn[..., 0] += -gx
    Nn[..., 1] += gy                                   # rows run down; the map's y runs up
    Nn /= np.maximum(np.linalg.norm(Nn, axis=2, keepdims=True), 1e-6)
    save(lin_to_srgb(D), f'{out}/{name}_d_1k.webp', 84)
    save(lin_to_srgb(halve(D)), f'{out}/{name}_d_512.webp', 84)
    save(Nn * 0.5 + 0.5, f'{out}/{name}_n_1k.webp', 90)
    h = Nn
    for r in ('512', '256'):
        h = halve(h); h /= np.maximum(np.linalg.norm(h, axis=2, keepdims=True), 1e-6)
        save(h * 0.5 + 0.5, f'{out}/{name}_n_{r}.webp', 90)
    A = np.concatenate([O, R, np.zeros_like(R)], axis=2)
    save(halve(A), f'{out}/{name}_a_512.webp', 88)
    save(halve(halve(A)), f'{out}/{name}_a_256.webp', 88)
    by = sorted({x['by'] for x in srcs})
    return {
        'name': spec['name'], 'size': [size, size], 'fit': True, 'laid': [x['by'] + ': ' + x['ref'] for x in srcs],
        'mean': [round(float(x), 5) for x in D.reshape(-1, 3).mean(0)], 'neutral': False,
        'rough': round(float(R.mean()), 4), 'ao': round(float(O.mean()), 4), 'metal': 0.0,
        'relief': round(float(np.mean(1 - Nn[..., 2])), 4),
        'authors': sorted({a for x in srcs for a in x.get('authors', [])}) or by,
    }


def main():
    assets, dl, acg, out = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
    meta = json.load(open(assets))
    os.makedirs(out, exist_ok=True)
    man = {'source': 'Poly Haven (polyhaven.com) and ambientCG (ambientcg.com), CC0', 'sets': {}}
    for s in SETS:
        m = meta[s]
        dims = m.get('dimensions') or [2000, 2000]
        mean = colour(f'{dl}/{s}/d.jpg', out, s, s in NEUTRAL)
        relief = normal(f'{dl}/{s}/n.jpg', out, s)
        rough, ao, metal = arm(f'{dl}/{s}/a.jpg', out, s)
        man['sets'][s] = {
            'name': m.get('name', s), 'size': [dims[0] / 1000, dims[1] / 1000],
            'mean': mean, 'neutral': s in NEUTRAL, 'rough': rough, 'ao': ao, 'metal': metal, 'relief': relief,
            'authors': sorted((m.get('authors') or {}).keys()),
        }
        print(f'{s:28s} {dims[0] / 1000:4.1f} m  mean {mean}  rough {rough:.2f}  ao {ao:.2f}  relief {relief:.3f}')
    for name, spec in LAID.items():
        man['sets'][name] = r = lay(name, spec, meta, dl, acg, out)
        print(f'{name:28s} {spec["size"]:4.1f} m  mean {r["mean"]}  rough {r["rough"]:.2f}  ao {r["ao"]:.2f}  relief {r["relief"]:.3f}')
    with open(f'{out}/surfaces.json', 'w') as f:
        json.dump(man, f, separators=(',', ':'))
    total = sum(os.path.getsize(f'{out}/{x}') for x in os.listdir(out))
    print(f'{len(SETS) + len(LAID)} sets, {total / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
