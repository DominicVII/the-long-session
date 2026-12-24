# MakeHuman data, read for the people pipeline (tools/people/build.py).
#
# Everything read here is MakeHuman's CC0 asset data: the hm08 base mesh, its shape targets, the default
# skeleton and its weights (MPFB2's data folder, LICENSE.ASSETS.md: CC0 1.0), and the clothes, hair, eyes,
# eyebrows, eyelashes and skins of the MakeHuman asset packs (each shared under CC0). No MakeHuman or MPFB
# program code is used; this file only parses their published file formats.
import gzip, json, math, os
import numpy as np

DM = 0.1   # MakeHuman works in decimetres; the game in metres


def load_obj(path):
    """Vertices, texture coordinates and faces of a Wavefront file. Faces keep their group and material."""
    V, VT, F = [], [], []
    group = mtl = None
    with open(path, encoding='utf-8', errors='replace') as f:
        for line in f:
            if line.startswith('v '):
                V.append([float(x) for x in line.split()[1:4]])
            elif line.startswith('vt '):
                VT.append([float(x) for x in line.split()[1:3]])
            elif line.startswith('g '):
                group = line.split(None, 1)[1].strip() if len(line.split()) > 1 else None
            elif line.startswith('usemtl '):
                mtl = line.split(None, 1)[1].strip()
            elif line.startswith('f '):
                idx = []
                for t in line.split()[1:]:
                    p = t.split('/')
                    idx.append((int(p[0]) - 1, int(p[1]) - 1 if len(p) > 1 and p[1] else -1))
                F.append((group, mtl, idx))
    return np.array(V, dtype=np.float64), (np.array(VT, dtype=np.float64) if VT else np.zeros((0, 2))), F


def load_target(path):
    """A shape target: vertex indices and their offsets (decimetres)."""
    idx, d = [], []
    with gzip.open(path, 'rt') as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            p = line.split()
            idx.append(int(p[0]))
            d.append([float(p[1]), float(p[2]), float(p[3])])
    return np.array(idx, dtype=np.int64), np.array(d, dtype=np.float64).reshape(-1, 3)


class Targets:
    """Shape targets, read once and cached."""
    def __init__(self, root):
        self.root = root
        self.cache = {}

    def get(self, name):
        if name not in self.cache:
            p = os.path.join(self.root, name + '.target.gz')
            self.cache[name] = load_target(p) if os.path.exists(p) else None
        return self.cache[name]

    def apply(self, V, name, w):
        t = self.get(name)
        if t is None or w == 0:
            return
        V[t[0]] += t[1] * w


def macro_weights(gender, age, muscle, weight, height=0.5, prop=0.5, race=None):
    """The weights MakeHuman gives its macro targets for a set of macro values (all 0..1)."""
    race = race or {'african': 1 / 3, 'asian': 1 / 3, 'caucasian': 1 / 3}
    G = {'female': 1 - gender, 'male': gender}
    if age < 0.5:
        young = max(0.0, (age - 0.1875) * 3.2)
        A = {'baby': max(0.0, 1 - age * 5.333), 'young': young, 'child': max(0.0, min(1.0, 5.333 * age) - young), 'old': 0.0}
    else:
        old = max(0.0, age * 2 - 1)
        A = {'baby': 0.0, 'child': 0.0, 'old': old, 'young': 1 - old}
    def three(v, lo, mid, hi):
        if v < 0.5:
            m = max(0.0, 1 - v * 2)
            return {lo: m, mid: 1 - m, hi: 0.0}
        m = max(0.0, v * 2 - 1)
        return {lo: 0.0, mid: 1 - m, hi: m}
    M = three(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle')
    W = three(weight, 'minweight', 'averageweight', 'maxweight')
    H = {'minheight': max(0.0, 1 - height * 2), 'maxheight': max(0.0, height * 2 - 1)}
    P = {'uncommonproportions': max(0.0, 1 - prop * 2), 'idealproportions': max(0.0, prop * 2 - 1)}
    out = {}
    for gk, gv in G.items():
        for ak, av in A.items():
            if gv * av <= 0:
                continue
            for rk, rv in race.items():
                if rv > 0:
                    out[f'{rk}-{gk}-{ak}'] = out.get(f'{rk}-{gk}-{ak}', 0) + gv * av * rv
            for mk, mv in M.items():
                for wk, wv in W.items():
                    b = gv * av * mv * wv
                    if b <= 0:
                        continue
                    out[f'universal-{gk}-{ak}-{mk}-{wk}'] = out.get(f'universal-{gk}-{ak}-{mk}-{wk}', 0) + b
                    for hk, hv in H.items():
                        if hv > 0:
                            out[f'height/{gk}-{ak}-{mk}-{wk}-{hk}'] = b * hv
                    if ak != 'baby':
                        for pk, pv in P.items():
                            if pv > 0:
                                out[f'proportions/{gk}-{ak}-{mk}-{wk}-{pk}'] = b * pv
    return out


def macro_mesh(base, T, **kw):
    V = base.copy()
    for name, w in macro_weights(**kw).items():
        T.apply(V, name, w)
    return V


# ------------------------------------------------------------------ skeleton
class Rig:
    """MakeHuman's default skeleton: where each bone's head and tail sit on a given mesh."""
    def __init__(self, rig_path, weights_path, groups):
        self.R = json.load(open(rig_path))
        W = json.load(open(weights_path))['weights']
        self.names = sorted(self.R.keys())
        self.bi = {n: i for i, n in enumerate(self.names)}
        self.parent = {n: self.R[n].get('parent') or None for n in self.names}
        self.groups = groups   # joint cube name -> vertex indices
        self.W = W

    def point(self, V, e):
        s = e.get('strategy')
        if s == 'CUBE':
            return V[self.groups[e['cube_name']]].mean(0)
        if s == 'VERTEX':
            return V[e['vertex_index']].copy()
        if s == 'MEAN':
            return V[e['vertex_indices']].mean(0)
        raise ValueError(e)

    def heads_tails(self, V):
        H = {n: self.point(V, self.R[n]['head']) for n in self.names}
        T = {n: self.point(V, self.R[n]['tail']) for n in self.names}
        return H, T

    def order(self):
        """Bones, parents first."""
        out, seen = [], set()
        def visit(n):
            if n in seen:
                return
            p = self.parent[n]
            if p:
                visit(p)
            seen.add(n); out.append(n)
        for n in self.names:
            visit(n)
        return out

    def dense_weights(self, nv):
        """A (vertices x bones) weight matrix, rows normalised where they have any weight."""
        Wm = np.zeros((nv, len(self.names)), dtype=np.float64)
        for b, lst in self.W.items():
            if b not in self.bi:
                continue
            j = self.bi[b]
            for vi, w in lst:
                if vi < nv:
                    Wm[vi, j] += w
        s = Wm.sum(1, keepdims=True)
        nz = s[:, 0] > 0
        Wm[nz] /= s[nz]
        return Wm


def frame(a, b):
    """An orthonormal frame from a primary direction a and a secondary direction b."""
    a = a / np.linalg.norm(a)
    b = b - a * np.dot(a, b)
    b = b / np.linalg.norm(b)
    return np.stack([a, b, np.cross(a, b)], 1)


def rot_between(a, b):
    """The smallest rotation taking direction a to direction b."""
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    v = np.cross(a, b); c = float(np.dot(a, b)); s = np.linalg.norm(v)
    if s < 1e-9:
        return np.eye(3) if c > 0 else -np.eye(3)
    k = v / s
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    ang = math.atan2(s, c)
    return np.eye(3) + math.sin(ang) * K + (1 - math.cos(ang)) * K @ K


def axis_angle(k, ang):
    k = k / np.linalg.norm(k)
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(ang) * K + (1 - math.cos(ang)) * K @ K
