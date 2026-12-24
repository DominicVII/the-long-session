#!/usr/bin/env python3
"""Builds assets/people/proxies.json and its bindings: MakeHuman's CC0 low-poly whole bodies (the proxy meshes
male1591 and female1605), bound to the base mesh the way a garment is, for the crowds of the battlefield and the
parade ground, where hundreds of people stand at once.

    python3 -I tools/people/proxy.py PROXYMESHES OUT

PROXYMESHES is the proxymeshes folder of MakeHuman's system assets (CC0; see assets/people/CREDITS.md). OUT is
assets/people. The bindings have the same layout as the garments' in human.json (see build.py), so js/actors/human.js
shapes them for a look and fits them onto the game's skeleton with the code that dresses everyone else. This program
is ours.
"""
import sys, os, json, gzip
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mh  # noqa: E402

SRC, OUT = sys.argv[1:3]
BODIES = {'m1591': 'male1591', 'f1605': 'female1605'}


class Bin:
    def __init__(self):
        self.blob = bytearray(); self.arrays = {}

    def put(self, name, a):
        a = np.ascontiguousarray(a)
        while len(self.blob) % 8:
            self.blob.append(0)
        self.arrays[name] = [len(self.blob), a.dtype.str.lstrip('<|'), list(a.shape)]
        self.blob.extend(a.tobytes())

    def save(self, name):
        with open(os.path.join(OUT, name + '.gz'), 'wb') as f:
            f.write(gzip.compress(bytes(self.blob), 9, mtime=0))
        return name + '.gz'


def parse_proxy(path):
    meta, refs, ws, offs = {}, [], [], []
    sec = None
    for line in open(path, encoding='utf-8', errors='replace'):
        s = line.strip()
        if not s or s.startswith('#'):
            continue
        p = s.split()
        if p[0] == 'verts':
            sec = 'v'; continue
        if s[0].isalpha():
            meta.setdefault(p[0], []).append(p[1:]); sec = None; continue
        if sec == 'v':
            if len(p) == 1:
                refs.append((int(p[0]),) * 3); ws.append((1.0, 0.0, 0.0)); offs.append((0.0, 0.0, 0.0))
            else:
                refs.append(tuple(int(x) for x in p[:3])); ws.append(tuple(float(x) for x in p[3:6])); offs.append(tuple(float(x) for x in p[6:9]))
    return meta, np.array(refs), np.array(ws), np.array(offs)


def split_mesh(faces, VT):
    """Triangles over (vertex, uv) pairs; a vertex is split where its texture coordinates differ."""
    key, verts, uvs, tris = {}, [], [], []
    for f in faces:
        ids = []
        for v, t in f:
            k = (v, t)
            if k not in key:
                key[k] = len(verts); verts.append(v); uvs.append(VT[t] if t >= 0 else (0.0, 0.0))
            ids.append(key[k])
        for i in range(1, len(ids) - 1):
            tris.append((ids[0], ids[i], ids[i + 1]))
    return np.array(verts), np.array(uvs, dtype=np.float64), np.array(tris)


manifest = {'v': 1, 'about': 'MakeHuman CC0 low-poly proxy bodies, bound to the base mesh (see tools/people/proxy.py)', 'wear': {}}
for key, folder in BODIES.items():
    d = os.path.join(SRC, folder)
    meta, refs, ws, offs = parse_proxy(os.path.join(d, folder + '.proxy'))
    V, VT, F = mh.load_obj(os.path.join(d, meta['obj_file'][0][0]))
    if len(V) != len(refs):
        raise SystemExit(f'{key}: {len(V)} verts but {len(refs)} bindings')
    sc = {}
    for ax in ('x', 'y', 'z'):
        v1, v2, ref = meta[ax + '_scale'][0]
        sc[ax] = [int(v1), int(v2), float(ref) * mh.DM, 0]
    rv, ruv, rtris = split_mesh([f for g, m_, f in F], VT)
    b = Bin()
    if np.abs(ws).max() >= 7.99:
        print('   weights out of range for', key, float(np.abs(ws).max()))
    b.put('refs', refs.astype(np.uint16))
    b.put('w', np.clip(np.round(ws * 4096), -32767, 32767).astype(np.int16))
    b.put('off', np.clip(np.round(offs * mh.DM * 1e5), -32767, 32767).astype(np.int16))
    b.put('rv', rv.astype(np.uint16))
    b.put('uv', np.round(np.clip(ruv, 0, 1) * 65535).astype(np.uint16))
    b.put('t', rtris.astype(np.uint16))
    info = {'n': len(V), 'scale': sc, 'rn': len(rv), 'tris': len(rtris), 'src': folder}
    info['bin'] = b.save('w_' + key + '.bin'); info['arrays'] = b.arrays
    manifest['wear'][key] = info
    print(f'  {key}: {folder} v={len(V)} render={len(rv)} tris={len(rtris)}')

with open(os.path.join(OUT, 'proxies.json'), 'w') as f:
    json.dump(manifest, f, separators=(',', ':'))
print('wrote', os.path.join(OUT, 'proxies.json'))
