#!/usr/bin/env python3
"""Builds assets/people/ (the realistic people) from MakeHuman's CC0 data.

    python3 -I tools/people/build.py MPFB_DATA TARGETS MH_PACKS OUT

MPFB_DATA holds base.obj, rig.default.json and weights.default.json (MPFB2's src/mpfb/data/3dobjs and rigs/standard),
TARGETS is MPFB2's src/mpfb/data/targets, MH_PACKS a folder of the unpacked MakeHuman asset packs (system assets,
suits01, shirts01, pants01, shoes01). All of that data is CC0; see assets/people/CREDITS.md. This program is ours.

What it writes:
  human.json   the manifest: array offsets in human.bin, target names, landmarks, and every wearable's metadata
  human.bin    the base mesh and its morph basis, skin weights for the game's 25 bones, the body's render mesh,
               the face targets, and each wearable's binding to the body
  *.webp/jpg   textures: skin detail by people, sex and age; eyes, brows, lashes, teeth, hair; each garment's
               detail (light and shade) with its parts told apart, so a garment takes any colour
"""
import sys, os, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mh  # noqa: E402

Image.MAX_IMAGE_PIXELS = None
MPFB, TGT, PACKS, OUT = sys.argv[1:5]
os.makedirs(OUT, exist_ok=True)
BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'lidL', 'lidR', 'clavL', 'upperArmL', 'foreArmL', 'handL',
         'clavR', 'upperArmR', 'foreArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'eyeL', 'eyeR']
BI = {b: i for i, b in enumerate(BONES)}

# ------------------------------------------------------------------ the base mesh
V, VT, F = mh.load_obj(os.path.join(MPFB, 'base.obj'))
NV = len(V)
groups = {}
for g, m_, idx in F:
    groups.setdefault(g, []).append(idx)
cubes = {g: sorted({i for f in fs for i, _ in f}) for g, fs in groups.items() if g and g.startswith('joint-')}
ground = V[cubes['joint-ground']].mean(0)
P0 = (V - np.array([0, ground[1], 0])) * mh.DM            # metres, feet on y = 0
print('base', NV, 'verts; height', round(P0[:13380, 1].max(), 3))

# ------------------------------------------------------------------ the macro morph basis
T = mh.Targets(TGT)
macro_names = []
for g in ('female', 'male'):
    for a in ('young', 'old'):
        for mu in ('minmuscle', 'averagemuscle', 'maxmuscle'):
            for w in ('minweight', 'averageweight', 'maxweight'):
                macro_names.append(f'macrodetails/universal-{g}-{a}-{mu}-{w}')
        for r in ('african', 'asian', 'caucasian'):
            macro_names.append(f'macrodetails/{r}-{g}-{a}')
D = np.zeros((len(macro_names), NV * 3))
for i, n in enumerate(macro_names):
    t = T.get(n)
    if t is None:
        raise SystemExit('missing target ' + n)
    d = np.zeros((NV, 3)); d[t[0]] = t[1] * mh.DM; D[i] = d.reshape(-1)
# PCA without centring: the basis spans the targets themselves, so any blend of them is a blend of the basis
U, S, Vt = np.linalg.svd(D, full_matrices=False)
energy = np.cumsum(S ** 2) / np.sum(S ** 2)
K = len(macro_names)                          # every target kept: the basis is exact, only quantised
B = Vt[:K]                                   # K x 3NV, orthonormal rows
C = D @ B.T                                   # targets in the basis
err = np.abs(D - C @ B).reshape(len(macro_names), NV, 3)
print('PCA K', K, 'energy', round(float(energy[K - 1]), 6), 'max err mm', round(float(np.linalg.norm(err, axis=2).max() * 1000), 2))
# quantise each component to int8 with its own scale
Bs = np.abs(B).max(1) / 127.0
Bq = np.clip(np.round(B / Bs[:, None]), -127, 127).astype(np.int8)
qerr = np.abs(D - C @ (Bq * Bs[:, None])).reshape(len(macro_names), NV, 3)
print('  after int8, max err mm', round(float(np.linalg.norm(qerr, axis=2).max() * 1000), 2))

# ------------------------------------------------------------------ face targets (the look's face sliders and a person's own features)
FACE = {
    # name: [(target, sign)...]   the weight a person gives the name is applied to each target, with its sign
    'faceW+': ['head/head-scale-horiz-incr'], 'faceW-': ['head/head-scale-horiz-decr'],
    'jawW+': ['chin/chin-width-incr', 'chin/chin-bones-incr'], 'jawW-': ['chin/chin-width-decr', 'chin/chin-bones-decr'],
    'browH+': ['eyebrows/eyebrows-trans-up'], 'browH-': ['eyebrows/eyebrows-trans-down'],
    'noseL+': ['nose/nose-scale-vert-incr'], 'noseL-': ['nose/nose-scale-vert-decr'],
    'lipF+': ['mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr'], 'lipF-': ['mouth/mouth-upperlip-volume-decr', 'mouth/mouth-lowerlip-volume-decr'],
    'cheek+': ['cheek/l-cheek-bones-incr', 'cheek/r-cheek-bones-incr'], 'cheek-': ['cheek/l-cheek-bones-decr', 'cheek/r-cheek-bones-decr'],
    'noseHump+': ['nose/nose-hump-incr'], 'noseHump-': ['nose/nose-hump-decr'],
    'noseW+': ['nose/nose-scale-horiz-incr'], 'noseW-': ['nose/nose-scale-horiz-decr'],
    'noseTip+': ['nose/nose-point-width-incr'], 'noseTip-': ['nose/nose-point-width-decr'],
    'noseUp+': ['nose/nose-point-up'], 'noseUp-': ['nose/nose-point-down'],
    'nostril+': ['nose/nose-flaring-incr'], 'nostril-': ['nose/nose-flaring-decr'],
    'mouthW+': ['mouth/mouth-scale-horiz-incr'], 'mouthW-': ['mouth/mouth-scale-horiz-decr'],
    'chinP+': ['chin/chin-prominent-incr'], 'chinP-': ['chin/chin-prominent-decr'],
    'chinH+': ['chin/chin-height-incr'], 'chinH-': ['chin/chin-height-decr'],
    'eyeS+': ['eyes/l-eye-scale-incr', 'eyes/r-eye-scale-incr'], 'eyeS-': ['eyes/l-eye-scale-decr', 'eyes/r-eye-scale-decr'],
    'eyeBag+': ['eyes/l-eye-bag-incr', 'eyes/r-eye-bag-incr'],
    'lidFold+': ['eyes/l-eye-eyefold-down', 'eyes/r-eye-eyefold-down'], 'lidFold-': ['eyes/l-eye-eyefold-up', 'eyes/r-eye-eyefold-up'],
    'earS+': ['ears/l-ear-scale-incr', 'ears/r-ear-scale-incr'], 'earS-': ['ears/l-ear-scale-decr', 'ears/r-ear-scale-decr'],
    'earW+': ['ears/l-ear-wing-incr', 'ears/r-ear-wing-incr'],
    'oval': ['head/head-oval'], 'round': ['head/head-round'], 'square': ['head/head-square'], 'triangular': ['head/head-triangular'],
    'brow+': ['forehead/forehead-nubian-incr'], 'temple+': ['forehead/forehead-temple-incr'],
    'age+': ['head/head-age-incr'], 'age-': ['head/head-age-decr'],
    'fat+': ['head/head-fat-incr'], 'neckD+': ['neck/neck-double-incr'],
    'cupid+': ['mouth/mouth-cupidsbow-incr'], 'laugh+': ['mouth/mouth-laugh-lines-in'], 'dimple+': ['mouth/mouth-dimples-in'],
}
face = []
for name, tl in FACE.items():
    d = np.zeros((NV, 3))
    for tn in tl:
        t = T.get(tn)
        if t is None:
            print('  (no target', tn, ')'); continue
        d[t[0]] += t[1] * mh.DM
    nz = np.where(np.abs(d).max(1) > 2e-6)[0]
    if not len(nz):
        continue
    sc = float(np.abs(d[nz]).max() / 127.0)
    face.append((name, nz.astype(np.uint16), np.clip(np.round(d[nz] / sc), -127, 127).astype(np.int8), sc))
print('face targets', len(face), 'verts', sum(len(f[1]) for f in face))

# ------------------------------------------------------------------ skin weights onto the game's 25 bones
rig = mh.Rig(os.path.join(MPFB, 'rig.default.json'), os.path.join(MPFB, 'weights.default.json'), cubes)
def game_bone(n):
    chain, p = [], n
    while p:
        chain.append(p); p = rig.parent[p]
    side = 'L' if n.endswith('.L') else 'R' if n.endswith('.R') else ''
    if n.startswith('eye.'): return 'eye' + side
    if n.startswith('orbicularis03'): return 'lid' + side
    if 'jaw' in chain: return 'jaw'
    if 'head' in chain: return 'head'
    if n.startswith(('neck',)): return 'neck'
    if n in ('root', 'spine05') or n.startswith('pelvis'): return 'hips'
    if n in ('spine04', 'spine03'): return 'spine'
    if n in ('spine02', 'spine01') or n.startswith('breast'): return 'chest'
    if n.startswith(('clavicle', 'shoulder01')): return 'clav' + side
    if n.startswith('upperarm'): return 'upperArm' + side
    if n.startswith('lowerarm'): return 'foreArm' + side
    if n.startswith(('wrist', 'metacarpal', 'finger', 'thumb')): return 'hand' + side
    if n.startswith('upperleg'): return 'thigh' + side
    if n.startswith('lowerleg'): return 'shin' + side
    if n.startswith(('foot', 'toe')): return 'foot' + side
    for c in chain[1:]:
        g = game_bone(c)
        if g: return g
    return 'hips'
gmap = {n: game_bone(n) for n in rig.names}
Wg = np.zeros((NV, len(BONES)))
for b, lst in rig.W.items():
    j = BI[gmap[b]]
    for vi, w in lst:
        Wg[vi, j] += w
s = Wg.sum(1, keepdims=True); Wg /= np.where(s > 0, s, 1)
top = np.argsort(-Wg, 1)[:, :4]
tw = np.take_along_axis(Wg, top, 1); tw /= np.maximum(tw.sum(1, keepdims=True), 1e-9)
wq = np.round(tw * 255).astype(np.int32); wq[:, 0] += 255 - wq.sum(1)
WI, WW = top.astype(np.uint8), wq.astype(np.uint8)

# ------------------------------------------------------------------ landmarks (MakeHuman's joint cubes) and the body's render mesh
LM = {k[6:]: v for k, v in cubes.items()}

def split_mesh(faces, nverts_hint=None, part_of=None):
    """Triangles over (vertex, uv) pairs; a vertex is split where its texture coordinates (or part) differ."""
    key, verts, uvs, parts, tris = {}, [], [], [], []
    for fi, f in enumerate(faces):
        pt = part_of(fi) if part_of else 0
        ids = []
        for v, t in f:
            k = (v, t, pt)
            if k not in key:
                key[k] = len(verts); verts.append(v); uvs.append(VTcur[t] if t >= 0 else (0.0, 0.0)); parts.append(pt)
            ids.append(key[k])
        for i in range(1, len(ids) - 1):
            tris.append((ids[0], ids[i], ids[i + 1]))
    return np.array(verts), np.array(uvs, dtype=np.float64), np.array(parts, dtype=np.uint8), np.array(tris)

VTcur = VT
body_faces = [f for g, m_, f in F if g == 'body']
bV, bUV, _, bT = split_mesh(body_faces)
print('body render', len(bV), 'verts', len(bT), 'tris')

# ------------------------------------------------------------------ binary writer
class Bin:
    def __init__(self):
        self.blob = bytearray(); self.arrays = {}
    def put(self, name, a):
        a = np.ascontiguousarray(a)
        while len(self.blob) % 8: self.blob.append(0)
        self.arrays[name] = [len(self.blob), a.dtype.str.lstrip('<|'), list(a.shape)]
        self.blob.extend(a.tobytes())
    def save(self, name):
        import gzip
        with open(os.path.join(OUT, name + '.gz'), 'wb') as f:
            f.write(gzip.compress(bytes(self.blob), 9, mtime=0))
        return name + '.gz'
core = Bin(); put = core.put; arrays = core.arrays

put('P0', P0.astype(np.float32))
put('B', Bq); put('Bs', Bs.astype(np.float32)); put('C', C.astype(np.float32))
put('WI', WI); put('WW', WW)
put('bodyV', bV.astype(np.uint16)); put('bodyUV', np.round(np.clip(bUV, 0, 1) * 65535).astype(np.uint16)); put('bodyT', bT.astype(np.uint16))
for name, idx, d, sc in face:
    put('f:' + name + ':i', idx); put('f:' + name + ':d', d)

# ------------------------------------------------------------------ textures
def lin(a):
    a = a / 255.0
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)

def fill_holes(val, mask, it=24):
    """Spread covered texels outward into uncovered ones, so mip levels and filtering never pull in the background."""
    v = val.copy(); m = mask.astype(np.float64)
    if v.ndim == 2:
        v = v[..., None]
    for _ in range(it):
        if m.all():
            break
        vs = np.zeros_like(v); ms = np.zeros_like(m)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            vs += np.roll(np.roll(v * m[..., None], dy, 0), dx, 1); ms += np.roll(np.roll(m, dy, 0), dx, 1)
        grow = (m == 0) & (ms > 0)
        v[grow] = vs[grow] / ms[grow][:, None]; m[grow] = 1
    return v[..., 0] if val.ndim == 2 else v

def raster_parts(uv, tris, tri_part, size):
    """Part number of each texel (255 where no triangle lies), triangles drawn in texture space."""
    im = Image.new('L', (size, size), 255); d = ImageDraw.Draw(im)
    for (a, b, c), p in zip(tris, tri_part):
        pts = [(uv[a][0] * size, (1 - uv[a][1]) * size), (uv[b][0] * size, (1 - uv[b][1]) * size), (uv[c][0] * size, (1 - uv[c][1]) * size)]
        d.polygon(pts, fill=int(p))
    return np.array(im)

def blur(a, sigma):
    """A Gaussian blur, separable, wrapping at the edges."""
    r = max(1, int(math.ceil(sigma * 3)))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    for ax in (0, 1):
        a = sum(w * np.roll(a, i - r, ax) for i, w in enumerate(k))
    return a

def detail_map(rgb, part_img, nparts, soft=0.0, size=1024):
    """Light and shade of a garment's texture as a ratio to each part's own median, 0.5 meaning 1.0."""
    L = lin(rgb.astype(np.float64)) @ np.array([0.2126, 0.7152, 0.0722])
    if soft > 0:
        L = blur(L, soft)
    ratio = np.ones_like(L)
    for p in range(nparts):
        mk = part_img == p
        if mk.sum() < 8:
            continue
        med = np.median(L[mk]); ratio[mk] = L[mk] / max(med, 1e-4)
    covered = part_img != 255
    ratio = fill_holes(np.clip(ratio, 0, 1.99), covered)
    return Image.fromarray(np.clip(np.sqrt(ratio * 0.5) * 255 + 0.5, 0, 255).astype(np.uint8), 'L')

def save_webp(im, name, q=82, lossless=False):
    im.save(os.path.join(OUT, name), 'WEBP', quality=q, method=6, lossless=lossless)
    return name

# skin: the ratio of each texel to the skin's own mean colour, per people, sex and age; a person's colour times this
LUMA = np.array([0.2126, 0.7152, 0.0722])
def box(x, r, axis):
    """Mean over a window of 2r+1 along one axis, the edges held."""
    pad = [(r + 1, r) if i == axis else (0, 0) for i in range(x.ndim)]
    c = np.cumsum(np.pad(x, pad, mode='edge'), axis=axis)
    n = x.shape[axis]
    return (np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis) - np.take(c, np.arange(n), axis=axis)) / (2 * r + 1)
def blur3(x, r):
    """Three box passes each way: close to a gaussian of sigma r."""
    for axis in (0, 1):
        for _ in range(3): x = box(x, r, axis)
    return x
def skin_texture(d):
    """The diffuse map a skin's material names (the file names vary: _diffuse, _diffuse2, _diffuse3)."""
    if not os.path.isdir(d): return None
    for f in sorted(os.listdir(d)):
        if f.endswith('.mhmat'):
            for line in open(os.path.join(d, f), encoding='utf-8', errors='replace'):
                parts = line.split()
                if len(parts) >= 2 and parts[0] == 'diffuseTexture':
                    path = os.path.join(d, os.path.basename(parts[1]))
                    if os.path.isfile(path): return path
    pngs = sorted(f for f in os.listdir(d) if 'diffuse' in f and f.endswith('.png'))
    return os.path.join(d, pngs[0]) if pngs else None
SKINS = {}
for people, file_people in (('caucasian', 'lightskinned'), ('african', 'darkskinned'), ('asian', 'lightskinned')):
    for sex in ('male', 'female'):
        for age in ('young', 'middleage', 'old'):
            d = os.path.join(PACKS, 'makehuman_system_assets/x/skins', f'{age}_{people}_{sex}')
            png = skin_texture(d)
            if not png:
                print('  no skin', d); continue
            im = Image.open(png).convert('RGB').resize((1024, 1024), Image.LANCZOS)
            a = lin(np.array(im, dtype=np.float64))
            # the skin's own colour: the median of the torso and limbs
            body = a[100:700, 60:560].reshape(-1, 3)
            ref = np.median(body, 0)
            ratio = a / ref
            # The face of these maps is painted far redder and darker than the body (green and blue near 0.6 of it),
            # which turns every face orange once the person's own skin colour is laid over it. Even out the broad
            # colour field and keep the fine detail, with a little of the local warmth (lips, cheeks) and shade.
            lum = np.maximum(ratio @ LUMA, 1e-4)
            chroma = ratio / lum[..., None]
            lum = lum / np.maximum(blur3(lum, 20), 1e-3) ** 0.75
            chroma = chroma / np.maximum(blur3(chroma, 20), 1e-3) ** 0.85
            chroma = chroma / np.maximum(chroma @ LUMA, 1e-4)[..., None]
            r = np.clip(lum[..., None] * chroma, 0, 1.99) * 0.5
            out = Image.fromarray(np.clip(np.sqrt(r) * 255 + 0.5, 0, 255).astype(np.uint8), 'RGB')   # square root keeps the darks
            nm = f'skin_{people}_{sex}_{age}.jpg'
            out.save(os.path.join(OUT, nm), 'JPEG', quality=88, subsampling=0, optimize=True)
            SKINS[f'{people}_{sex}_{age}'] = nm
print('skins', len(SKINS))

# ------------------------------------------------------------------ wearables: anything MakeHuman binds to its base mesh
def find_dir(name):
    for root, dirs, files in os.walk(PACKS):
        if os.path.basename(root) == name and any(f.endswith('.mhclo') for f in files):
            return root
    raise SystemExit('no asset ' + name)

def parse_mhclo(path):
    meta, refs, ws, offs, dels = {}, [], [], [], []
    sec = None
    for line in open(path, encoding='utf-8', errors='replace'):
        s = line.strip()
        if not s or s.startswith('#'):
            continue
        p = s.split()
        if p[0] in ('verts',):
            sec = 'v'; continue
        if p[0] == 'delete_verts':
            sec = 'd'; continue
        if s[0].isalpha():
            meta.setdefault(p[0], []).append(p[1:]); continue
        if sec == 'v':
            if len(p) == 1:
                refs.append((int(p[0]), int(p[0]), int(p[0]))); ws.append((1.0, 0.0, 0.0)); offs.append((0.0, 0.0, 0.0))
            else:
                refs.append(tuple(int(x) for x in p[:3])); ws.append(tuple(float(x) for x in p[3:6])); offs.append(tuple(float(x) for x in p[6:9]))
        elif sec == 'd':
            i = 0
            while i < len(p):
                if i + 2 < len(p) and p[i + 1] == '-':
                    dels.extend(range(int(p[i]), int(p[i + 2]) + 1)); i += 3
                else:
                    dels.append(int(p[i])); i += 1
    return meta, np.array(refs), np.array(ws), np.array(offs), sorted(set(dels))

def hsv(rgb):
    r, g, b = rgb[..., 0] / 255, rgb[..., 1] / 255, rgb[..., 2] / 255
    mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b)
    v = mx; s = np.where(mx > 1e-6, (mx - mn) / np.maximum(mx, 1e-6), 0)
    h = np.zeros_like(mx); d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    return h, s, v

# part classifiers: from a texel's colour (and the triangle's place on the body) to a part number.
# parts: 0 the main cloth (coat, jersey, blouse...), 1 the shirt under it, 2 the tie or scarf, 3 trousers or skirt,
# 4 buttons and small hard things, 5 shoe leather, 6 soles
def cls_suit(rgb, pos):
    h, s, v = hsv(rgb)
    return np.where((v > 0.72) & (s < 0.18), 1, np.where((s > 0.4) & (v > 0.3) & ((h < 0.08) | (h > 0.9) | ((h > 0.05) & (h < 0.17))), 2, 0))
def cls_fsuit(rgb, pos):
    h, s, v = hsv(rgb)
    shirt = (v > 0.75) & (s < 0.2)
    accent = (s > 0.35) & (v > 0.35) & ~((h > 0.8) & (h < 0.95) & (v > 0.55))   # the scarf; not the pink suit cloth
    return np.where(shirt, 1, np.where(accent, 2, 0))
def cls_split(y):
    def f(rgb, pos):
        return np.where(pos[..., 1] < y, 3, 0)
    return f
def cls_one(rgb, pos):
    return np.zeros(rgb.shape[:-1], dtype=np.int64)
def cls_shoe(rgb, pos):
    return np.where(pos[..., 1] < 0.018, 6, 5)

WEAR = {
    # key: (asset folder, part classifier, soften the detail (texels), notes)
    'suit': ('toigo_male_suit_3', cls_suit, 0.6),
    'fsuit': ('toigo_female_suit', cls_fsuit, 0.6),
    'ftrouser': ('toigo_female_suit_2', cls_fsuit, 0.6),
    'blouse': ('female_elegantsuit01', cls_one, 4.0),
    'shirt': ('male_casualsuit03', cls_one, 3.0),
    'sweater': ('toigo_fisherman_sweater', cls_one, 0.0),
    'pants': ('toigo_wool_pants', cls_one, 0.8),
    'tee': ('elvs_crude_t-shirt_male', cls_one, 1.0),
    'ftee': ('joepal_crude_t-shirt_female', cls_one, 1.0),
    'shorts': ('cortu_jeans_shorts', cls_one, 5.0),
    'shoes': ('shoes04', cls_shoe, 0.0),
    'trainers': ('shoes05', cls_shoe, 0.0),
    # the face and head
    'eyes': ('high-poly', None, 0), 'brow1': ('eyebrow001', None, 0), 'brow2': ('eyebrow006', None, 0), 'brow3': ('eyebrow009', None, 0),
    'lash': ('eyelashes01', None, 0), 'teeth': ('teeth_base', None, 0), 'tongue': ('tongue01', None, 0),
    # hair: only cuts that leave both eyes clear (bob01, bob02, braid01 and short03 hang a fringe over one eye)
    'h_short01': ('short01', None, 0), 'h_short02': ('short02', None, 0), 'h_short04': ('short04', None, 0),
    'h_long01': ('long01', None, 0), 'h_ponytail01': ('ponytail01', None, 0), 'h_afro01': ('afro01', None, 0),
}

wear_meta = {}
for key, (folder, classify, soft) in WEAR.items():
    d = find_dir(folder)
    clo = [f for f in os.listdir(d) if f.endswith('.mhclo')][0]
    meta, refs, ws, offs, dels = parse_mhclo(os.path.join(d, clo))
    objf = meta['obj_file'][0][0]
    GV, GVT, GF = mh.load_obj(os.path.join(d, objf))
    if len(GV) != len(refs):
        raise SystemExit(f'{key}: {len(GV)} verts but {len(refs)} bindings')
    # how the offsets stretch with the body: [v1, v2, den, signed]; the scale on an axis is the span between two body
    # vertices on that axis over den (as MakeHuman's "scale" lines give it), or the signed span (its "shear" lines)
    sc = {}
    for i, ax in enumerate(('x', 'y', 'z')):
        if ax + '_scale' in meta:
            v1, v2, ref = meta[ax + '_scale'][0]
            sc[ax] = [int(v1), int(v2), float(ref) * mh.DM, 0]
        else:
            v1, v2, x1, x2 = meta['shear_' + ax][0]
            sc[ax] = [int(v1), int(v2), (float(x1) - float(x2)) * mh.DM, 1]
        s_ = (P0[sc[ax][0]][i] - P0[sc[ax][1]][i]) / sc[ax][2]
        if abs((abs(s_) if not sc[ax][3] else s_) - 1) > 0.25:
            print('   scale on', ax, 'for', key, 'is', round(float(s_), 3), 'on the neutral body')
    # where each garment vertex sits on the neutral body (for part classification by height)
    gpos = (P0[refs] * ws[..., None]).sum(1) + offs * mh.DM
    # texture
    mat = meta.get('material', [[None]])[0][0]
    tex = None
    if mat:
        mp = os.path.join(d, mat)
        if os.path.exists(mp):
            for line in open(mp, errors='replace'):
                p = line.split()
                if len(p) >= 2 and p[0] == 'diffuseTexture':
                    tex = os.path.normpath(os.path.join(os.path.dirname(mp), p[1]))
    if key == 'eyes':
        tex = os.path.join(PACKS, 'makehuman_system_assets/x/eyes/materials/brown_eye.png')
    VTcur = GVT
    faces = [f for g, m_, f in GF]
    info = {'n': len(GV), 'scale': sc, 'del': len(dels)}
    rgb = None
    if tex and os.path.exists(tex):
        timg = Image.open(tex).convert('RGBA')
        rgb = np.array(timg.resize((1024, 1024), Image.LANCZOS).convert('RGB'), dtype=np.float64)
        alpha = np.array(timg.resize((1024, 1024), Image.LANCZOS))[..., 3]
    part_of = None
    if classify is not None and rgb is not None:
        # pieces of cloth: faces joined through shared vertices; a piece that hangs mostly below the hips is trousers or a skirt
        par = list(range(len(GV)))
        def root(a):
            while par[a] != a:
                par[a] = par[par[a]]; a = par[a]
            return a
        for f in faces:
            r0 = root(f[0][0])
            for v, _ in f[1:]:
                r1 = root(v)
                if r1 != r0: par[r1] = r0
        comp_y = {}
        for v in range(len(GV)):
            comp_y.setdefault(root(v), []).append(gpos[v][1])
        comp_low = {k: float(np.mean(ys)) < 0.86 for k, ys in comp_y.items()}
        # a triangle's part: the majority over a few points inside it (texture colour and place on the body)
        tp = []
        for f in faces:
            pts = []
            for (va, ta) in f:
                pts.append((GVT[ta] if ta >= 0 else (0, 0), gpos[va]))
            uvc = np.mean([p[0] for p in pts], 0); pc = np.mean([p[1] for p in pts], 0)
            samples = [uvc] + [0.6 * np.array(p[0]) + 0.4 * uvc for p in pts]
            px = np.array([[rgb[int(np.clip((1 - u[1]) * 1023, 0, 1023)), int(np.clip(u[0] * 1023, 0, 1023))] for u in samples]])
            cl = classify(px, np.tile(pc, (1, len(samples), 1)))
            vals, cnt = np.unique(cl, return_counts=True)
            pt = int(vals[np.argmax(cnt)])
            if pt in (0, 3) and classify not in (cls_shoe,):
                pt = 3 if comp_low[root(f[0][0])] else 0
            tp.append(pt)
        part_of = lambda fi: tp[fi]
    if key == 'eyes':
        # the clear cornea over each eye maps onto the pale disc in the corner of the texture: its own part, drawn glossy and clear
        cornea = [int(np.mean([GVT[t][0] for _, t in f]) > 0.85 and np.mean([GVT[t][1] for _, t in f]) < 0.16) for f in faces]
        part_of = lambda fi: cornea[fi]
    rv, ruv, rparts, rtris = split_mesh(faces, part_of=part_of)
    info.update({'rn': len(rv), 'tris': len(rtris)})
    if part_of:
        info['parts'] = sorted(set(int(x) for x in rparts))
    # binding: its own file, fetched only when someone wears it. Weights as fractions of 4096, offsets in 1/100 mm
    wb = Bin()
    # MakeHuman's binding weights are used as they are (a point just outside its triangle has a negative weight), so
    # they are kept signed: fractions of 4096, which holds -8..8
    if np.abs(ws).max() >= 7.99:
        print('   weights out of range for', key, float(np.abs(ws).max()))
    wq_ = np.clip(np.round(ws * 4096), -32767, 32767).astype(np.int16)
    wb.put('refs', refs.astype(np.uint16)); wb.put('w', wq_); wb.put('off', np.clip(np.round(offs * mh.DM * 1e5), -32767, 32767).astype(np.int16))
    wb.put('rv', rv.astype(np.uint16)); wb.put('uv', np.round(np.clip(ruv, 0, 1) * 65535).astype(np.uint16)); wb.put('t', rtris.astype(np.uint16))
    wb.put('p', rparts)
    if dels:
        wb.put('del', np.array(dels, dtype=np.uint16))
    info['bin'] = wb.save('w_' + key + '.bin'); info['arrays'] = wb.arrays
    # textures
    if rgb is not None:
        if key == 'eyes':
            # the iris: where the eye is darker or more coloured than the white; its light and shade kept, its colour given per person
            h, s, v = hsv(rgb)
            iris = np.clip((s - 0.18) / 0.25, 0, 1) * (v < 0.75)
            iris = np.array(Image.fromarray((iris * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)), dtype=np.float64) / 255
            Lm = lin(rgb) @ np.array([0.2126, 0.7152, 0.0722])
            sclera = np.median(Lm[iris < 0.05])
            ir = np.median(Lm[iris > 0.8])
            detail = np.where(iris > 0.5, Lm / ir, Lm / sclera)
            o = np.stack([np.clip(detail * 0.5, 0, 1), iris, np.zeros_like(iris)], -1)
            im = Image.fromarray(np.clip(np.sqrt(o) * 255 + 0.5, 0, 255).astype(np.uint8), 'RGB').resize((512, 512), Image.LANCZOS)
            info['tex'] = save_webp(im, 'eyes.webp', 90)
        elif key.startswith(('brow', 'lash', 'h_')):
            Lm = lin(rgb) @ np.array([0.2126, 0.7152, 0.0722])
            a = alpha / 255.0
            med = np.median(Lm[a > 0.6]) if (a > 0.6).any() else 0.2
            ratio = fill_holes(np.clip(Lm / max(med, 1e-4), 0, 1.99), a > 0.2)
            g = np.clip(np.sqrt(ratio * 0.5) * 255 + 0.5, 0, 255).astype(np.uint8)
            size = (512 if key in ('h_afro01', 'h_short01') else 1024) if key.startswith('h_') else 256
            im = Image.merge('RGBA', [Image.fromarray(g)] * 3 + [Image.fromarray(alpha.astype(np.uint8))]).resize((size, size), Image.LANCZOS)
            info['tex'] = save_webp(im, key + '.webp', 85)
        elif key in ('teeth', 'tongue'):
            im = Image.fromarray(rgb.astype(np.uint8)).resize((512, 512), Image.LANCZOS)
            info['tex'] = save_webp(im, key + '.webp', 85)
        else:
            pimg = raster_parts(ruv, rtris, [rparts[t[0]] for t in rtris], 1024)
            dm = detail_map(rgb, pimg, 8, soft)
            info['tex'] = save_webp(dm, key + '.webp', 86)
    wear_meta[key] = info
    print(f'  {key:12s} {folder:30s} v={len(GV):6d} render={len(rv):6d} tris={len(rtris):6d} del={len(dels):5d} parts={info.get("parts")}')

# ------------------------------------------------------------------ beard: where a short full beard grows, in the body's texture space
def beard_weight(p):
    # p: metres on the neutral body. The face: eyes near y 1.547, mouth 1.505, chin about 1.44, ears at x +-0.075
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    ax = np.abs(x)
    face_front = np.clip((z - 0.02) / 0.03, 0, 1)
    under_cheek = np.clip((1.515 - y) / 0.02, 0, 1) * np.clip((y - 1.395) / 0.02, 0, 1)
    side = np.clip((0.072 - ax) / 0.012, 0, 1)
    lip_gap = 1 - np.clip(1 - np.abs(y - 1.497) / 0.004, 0, 1) * np.clip((0.024 - ax) / 0.004, 0, 1)
    moust = np.clip((1.513 - y) / 0.004, 0, 1) * np.clip((y - 1.502) / 0.003, 0, 1) * np.clip((0.028 - ax) / 0.006, 0, 1)
    return np.clip(np.maximum(under_cheek * side * face_front * lip_gap, moust * face_front), 0, 1)
bw = beard_weight(P0[bV])
im = Image.new('L', (512, 512), 0)
arr = np.zeros((512, 512)); cnt = np.zeros((512, 512))
for a, b, c in bT:
    if bw[a] + bw[b] + bw[c] <= 0:
        continue
    for t in np.linspace(0, 1, 5):
        for u in np.linspace(0, 1 - t, 5):
            w0, w1, w2 = 1 - t - u, t, u
            uv = bUV[a] * w0 + bUV[b] * w1 + bUV[c] * w2
            xi, yi = int(uv[0] * 511), int((1 - uv[1]) * 511)
            arr[yi, xi] += bw[a] * w0 + bw[b] * w1 + bw[c] * w2; cnt[yi, xi] += 1
mask = np.where(cnt > 0, arr / np.maximum(cnt, 1), 0)
mask = np.array(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(2.5)))
save_webp(Image.fromarray(mask), 'beard.webp', 90)

# ------------------------------------------------------------------ the manifest
manifest = {
    'v': 1, 'N': NV, 'K': K, 'arrays': arrays, 'macro': [n.split('/')[-1] for n in macro_names],
    'face': [f[0] for f in face], 'faceScale': {f[0]: f[3] for f in face},
    'landmarks': {k: v for k, v in LM.items()}, 'skins': SKINS, 'wear': wear_meta, 'beard': 'beard.webp',
    'bones': BONES,
}
core.save('human.bin'); blob = core.blob
with open(os.path.join(OUT, 'human.json'), 'w') as f:
    json.dump(manifest, f, separators=(',', ':'))
print('human.bin', round(len(blob) / 1e6, 2), 'MB; manifest', round(os.path.getsize(os.path.join(OUT, 'human.json')) / 1e3, 1), 'kB')
