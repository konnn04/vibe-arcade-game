"""Mười hai con thú chibi: thân liền một khối dựng từ trường khoảng cách, vải và vân lông vẽ thẳng lên ảnh, gắn xương mềm.
Toạ độ như three.js: x sang trái con vật, y lên, z ra trước. Ra pets.bin (lưới, xương) và pet_<i>.webp (ảnh; kênh alpha: 1 màu cố định, 0.5 lông ăn theo màu, 0.12 vải ăn theo màu).
Xương và góc dang tay phải khớp với BIND trong src/pet.ts."""
import bpy, json, struct, sys, os
import numpy as np
OUT = ROOT + "/packages/kit3d/assets/"
ONLY = os.environ.get("PET"); SIZE = 1024; TRIS = 6400; VOX = 0.02
BONES = ["hip", "chest", "head", "earL", "earR", "tail1", "tail2", "armL", "foreL", "handL", "armR", "foreR", "handR", "legL", "shinL", "legR", "shinR"]
TH = 0.85; H = np.array([0, 1.4, 0.0])
V = lambda *a: np.array(a, dtype=np.float32)

def hexc(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return c.astype(np.float32)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ell(p, c, r, rot=None):
    q = p - V(*c)
    if rot is not None: q = q @ rot
    r = V(*r); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -min(r))
def cone(p, a, b, ra, rb):
    a = V(*a); b = V(*b); ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def R(x=0, y=0, z=0):
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])).astype(np.float32)
HASH = np.random.default_rng(5).random((64, 64, 64)).astype(np.float32)
def noise(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); o = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): o = o + HASH[(i[..., 0] + dx) % 64, (i[..., 1] + dy) % 64, (i[..., 2] + dz) % 64] * np.abs(1 - dx - f[..., 0]) * np.abs(1 - dy - f[..., 1]) * np.abs(1 - dz - f[..., 2])
    return o

class Pet:
    """Gom các khối. Mỗi khối: hàm khoảng cách, xương, độ hoà vào phần trước."""
    def __init__(s): s.parts = []; s.sharp = []; s.cut = []
    def add(s, bone, k, f): s.parts.append((bone, k, f)); return f
    def e(s, bone, c, r, k=0.08, rot=None): return s.add(bone, k, lambda p: ell(p, c, r, rot))
    def c(s, bone, a, b, ra, rb, k=0.06): return s.add(bone, k, lambda p: cone(p, a, b, ra, rb))
    def both(s, bone, c, r, k=0.08, rot=None):
        for q, n in ((1, "L"), (-1, "R")):
            m = None if rot is None else R(rot[0], rot[1] * q, rot[2] * q); s.e(bone + n if bone in ("ear",) else bone, (c[0] * q, c[1], c[2]), r, k, m)
    def base(s, p):
        d = None
        for _, k, f in s.parts: d = f(p) if d is None else smin(d, f(p), k)
        for k, f in s.cut: d = -smin(-d, f(p), k)
        return d
    def sdf(s, p):
        d = s.base(p); b = d
        for th, reg in s.sharp: d = np.minimum(d, np.maximum(b - th, reg(p)))
        return d
    def weights(s, p):
        D = np.full(p.shape[:-1] + (len(BONES),), 9.0, dtype=np.float32)
        for b, _, f in s.parts: i = BONES.index(b); D[..., i] = np.minimum(D[..., i], f(p))
        D = np.maximum(D, -0.05); w = np.exp(-(D - D.min(-1, keepdims=True)) / 0.024); w[w < 0.03] = 0; return w / w.sum(-1, keepdims=True)

DIR = V(np.sin(TH), -np.cos(TH), 0); SH = V(0.235, 0.9, 0)
def limb(q, t, z=0): v = SH + DIR * t; return (v[0] * q, v[1], v[2] + z)
def body(P, belly=1.0, arm=1.0, leg=1.0, head=(0.43, 0.385, 0.385)):
    P.e("hip", (0, 0.6, 0.015), (0.25 * belly, 0.2, 0.225 * belly), 0.05); P.e("chest", (0, 0.79, 0), (0.225 * (0.5 + belly / 2), 0.23, 0.2), 0.12); P.e("chest", (0, 0.98, 0), (0.16, 0.14, 0.15), 0.08)
    P.e("head", H, head, 0.05); P.both("head", (0.19, 1.29, 0.09), (0.225, 0.2, 0.235), 0.12)
    for q, n in ((1, "L"), (-1, "R")):
        P.c("arm" + n, limb(q, 0), limb(q, 0.21), 0.092 * arm, 0.082 * arm, 0.07); P.c("fore" + n, limb(q, 0.22), limb(q, 0.4), 0.082 * arm, 0.088 * arm, 0.05); P.e("hand" + n, limb(q, 0.475, 0.005), (0.098 * arm, 0.1 * arm, 0.092 * arm), 0.045, R(0, 0, q * TH))
        P.e("hand" + n, limb(q, 0.43, 0.085), (0.04, 0.046, 0.042), 0.035)
        P.c("leg" + n, (q * 0.135, 0.52, 0), (q * 0.145, 0.32, 0), 0.135 * leg, 0.112 * leg, 0.07); P.c("shin" + n, (q * 0.145, 0.29, 0), (q * 0.15, 0.13, 0), 0.108 * leg, 0.098 * leg, 0.05); P.e("shin" + n, (q * 0.155, 0.075, 0.055), (0.112 * leg, 0.078, 0.165), 0.055)
def chain(P, bones, pts, rad, k=0.05):
    n = len(pts) - 1
    for i in range(n): P.c(bones[min(len(bones) - 1, i * len(bones) // n)], pts[i], pts[i + 1], rad[i], rad[i + 1], k)

# Vùng áo: trả về khoảng cách, âm là trong áo
def armT(p, q): v = p - SH * V(q, 1, 1); return v @ (DIR * V(q, 1, 1))
def isarm(p): return ss(0.03, 0.08, np.maximum(armT(p, 1), armT(p, -1)) * (np.abs(p[..., 0]) > 0.2))
def shirt(lo, sleeve, neck=1.03): return lambda p: np.maximum(np.maximum(np.maximum(-0.262 - p[..., 2], p[..., 2] - 0.33), np.maximum(lo - p[..., 1], p[..., 1] - neck)), np.where(np.abs(p[..., 0]) > 0.24, np.maximum(armT(p, 1), armT(p, -1)) - sleeve, -1))
def pants(hi, lo): return lambda p: np.maximum(np.maximum(p[..., 1] - hi, lo - p[..., 1]), np.where(np.abs(p[..., 0]) > 0.3, 1, -1))
def scarf(P, y=1.0, r=0.2):
    P.add("chest", 0.012, lambda p: np.hypot(np.hypot(p[..., 0], p[..., 2] * 1.05) - r, (p[..., 1] - y) * 1.0) - 0.056); P.e("chest", (0.075, y - 0.1, 0.2), (0.05, 0.13, 0.028), 0.012, R(-0.12, 0, 0.25)); P.e("chest", (0.045, y - 0.015, 0.232), (0.048, 0.04, 0.034), 0.015)
    return lambda p: np.minimum(np.minimum(np.hypot(np.hypot(p[..., 0], p[..., 2] * 1.05) - r, p[..., 1] - y) - 0.066, ell(p, (0.075, y - 0.1, 0.2), (0.06, 0.14, 0.04), R(-0.12, 0, 0.25))), ell(p, (0.045, y - 0.015, 0.232), (0.056, 0.048, 0.044)))

class Ink:
    """Màu từng điểm: rgb và kênh a."""
    def __init__(s, p, n): s.p = p; s.n = n; s.rgb = np.ones(p.shape, np.float32); s.a = np.full(p.shape[:-1], 0.5, np.float32)
    def on(s, m, c, a=1.0):
        m = np.clip(m, 0, 1); c = hexc(c) if isinstance(c, str) else c; s.rgb += (c - s.rgb) * m[..., None]; s.a += (a - s.a) * m
    def dim(s, m, v): s.rgb *= (1 - np.clip(m, 0, 1) * (1 - v))[..., None]
def soft(d, w=0.02): return 1 - ss(-w, w, d)
def line2(p, pts, w):
    d = np.full(p.shape[:-1], 9.0, np.float32); q = p[..., :2]
    for a, b in zip(pts, pts[1:]): a = V(*a); b = V(*b); ab = b - a; t = np.clip(((q - a) @ ab) / (ab @ ab), 0, 1); d = np.minimum(d, np.linalg.norm(q - a - t[..., None] * ab, axis=-1))
    return soft(d - w, 0.004) * (p[..., 2] > 0.1)
def mouth(I, y, w=0.07, d=0.035, drop=0.05):
    pts = [(w * np.sin(t), y - drop - d * (1 - np.cos(t * 1.0)) * 0 + 0.0 - d * np.abs(np.sin(t * 2)) * 0.8 + (abs(t) / 1.57) ** 2 * d * 0.6) for t in np.linspace(-1.57, 1.57, 15)]
    I.on(line2(I.p, pts, 0.0065), "#3a2026"); I.on(line2(I.p, [(0, y), (0, y - drop)], 0.006), "#3a2026")
CREAM = "#fff0dc"; DARK = V(0.2, 0.17, 0.2); PINK = "#f7a8a4"

def cat():
    P = Pet(); body(P); P.both("ear", (0.255, 1.735, -0.01), (0.125, 0.2, 0.07), 0.05, (0, 0.25, -0.32)); P.e("head", (0, 1.285, 0.34), (0.125, 0.085, 0.09), 0.07); nose = P.e("head", (0, 1.325, 0.425), (0.034, 0.025, 0.024), 0.01)
    chain(P, ["tail1", "tail2"], [(0, 0.6, -0.2), (0.05, 0.56, -0.4), (0.16, 0.66, -0.54), (0.22, 0.86, -0.56), (0.17, 1.03, -0.5)], [0.062, 0.06, 0.058, 0.058, 0.055]); sh = shirt(0.55, 0.3); P.sharp.append((0.022, sh))
    def col(I):
        p = I.p; x = np.abs(p[..., 0]); st = lambda v, w=0.55: ss(w, w + 0.18, np.sin(v))
        I.dim(st(p[..., 1] * 60 + x * 26) * ss(0.27, 0.34, x) * (p[..., 1] > 1.12) * (p[..., 2] < 0.28) * (p[..., 1] < 1.56), 0.5); I.dim(np.maximum(line2(p, [(0, 1.62), (0, 1.8)], 0.02), np.maximum(line2(p, [(0.075, 1.63), (0.095, 1.78)], 0.016), line2(p, [(-0.075, 1.63), (-0.095, 1.78)], 0.016))), 0.5)
        for q in (1, -1): I.dim(st(armT(p, q) * 62) * (armT(p, q) > 0.3) * (p[..., 0] * q > 0.24), 0.55)
        I.dim(st(np.hypot(p[..., 1], p[..., 2]) * 48) * (p[..., 2] < -0.3) * (p[..., 1] < 1.12), 0.5); I.dim(st(p[..., 1] * 62) * (p[..., 1] < 0.42) * (p[..., 1] > 0.12), 0.6)
        I.on(soft(ell(p, (0, 1.265, 0.36), (0.165, 0.11, 0.16)), 0.03), CREAM); I.on(soft(p[..., 1] - 0.11, 0.015), CREAM)
        for q in (1, -1): I.on(soft(ell(p, (q * 0.255, 1.725, 0.055), (0.075, 0.14, 0.05), R(0, 0.25 * q, -0.32 * q)), 0.02), PINK); I.on(soft(0.41 - armT(p, q), 0.012) * (p[..., 0] * q > 0.24), CREAM)
        I.on(soft(sh(p), 0.006), V(1, 1, 1), 0.12); I.on(soft(np.abs(p[..., 1] - 0.585) - 0.012, 0.004) * (sh(p) < 0), "#fff6e6"); I.on(soft(ell(p, (0, 0.8, 0.22), (0.085, 0.07, 0.1)), 0.008) * (sh(p) < 0), "#fff6e6"); I.on(np.maximum(soft(ell(p, (0, 0.785, 0.25), (0.036, 0.03, 0.1)), 0.005), np.maximum.reduce([soft(ell(p, (a, b, 0.25), (0.014, 0.016, 0.1)), 0.004) for a, b in ((-0.036, 0.815), (0, 0.832), (0.036, 0.815))])) * (sh(p) < 0), V(1, 1, 1), 0.12)
        mouth(I, 1.305); I.on(soft(nose(p) - 0.004, 0.005), "#e8788a")
    return P, col, dict(eye=(0.165, 1.405, 0.088, 0.106), iris="#7ac84a", slit=1, whisk=1)

def shiba():
    P = Pet(); body(P, 1.02); P.both("ear", (0.25, 1.735, 0.0), (0.105, 0.155, 0.065), 0.06, (0.15, 0.2, -0.3)); P.both("head", (0.23, 1.25, 0.06), (0.215, 0.18, 0.22), 0.08); P.e("head", (0, 1.27, 0.36), (0.135, 0.095, 0.13), 0.08); nose = P.e("head", (0, 1.335, 0.475), (0.046, 0.034, 0.032), 0.01)
    chain(P, ["tail1", "tail1", "tail2", "tail2"], [(0, 0.66, -0.2), (0.03, 0.8, -0.34), (0.05, 0.96, -0.32), (0.06, 1.0, -0.2), (0.06, 0.92, -0.14)], [0.085, 0.105, 0.105, 0.085, 0.05]); sc = scarf(P, 1.0, 0.185)
    def col(I):
        p = I.p; I.on(soft(ell(p, (0, 1.2, 0.3), (0.3, 0.155, 0.28)), 0.045), CREAM); I.on(soft(ell(p, (0, 0.68, 0.23), (0.17, 0.32, 0.16)), 0.05), CREAM)
        for q in (1, -1): I.on(soft(ell(p, (q * 0.13, 1.555, 0.34), (0.042, 0.027, 0.08), R(0, 0, q * 0.25)), 0.01), CREAM); I.on(soft(ell(p, (q * 0.25, 1.72, 0.06), (0.06, 0.1, 0.045), R(0.15, 0.2 * q, -0.3 * q)), 0.02), PINK); I.on(soft(0.37 - armT(p, q), 0.03) * (p[..., 0] * q > 0.24), CREAM)
        I.on(soft(p[..., 1] - 0.16, 0.04), CREAM); I.on(soft(ell(p, (0.06, 0.88, -0.17), (0.12, 0.13, 0.09)), 0.04) * (p[..., 2] < -0.12), CREAM)
        I.on(soft(sc(p), 0.005) * (p[..., 1] < 1.09), V(1, 1, 1), 0.12); I.on(soft(sc(p), 0.004) * (np.sin(p[..., 0] * 90) * np.sin(p[..., 1] * 90 + 1) * np.sin(p[..., 2] * 90) > 0.28), "#fff6e6"); mouth(I, 1.3, 0.075, 0.035, 0.045); I.on(soft(nose(p) - 0.004, 0.005), "#2a2028")
    return P, col, dict(eye=(0.165, 1.42, 0.072, 0.088), iris="#4a2c1a")

def rabbit():
    P = Pet(); body(P, 1.0, 0.95); P.both("head", (0.2, 1.26, 0.12), (0.22, 0.19, 0.24), 0.1)
    for q, n in ((1, "L"), (-1, "R")): P.e("ear" + n, (q * 0.17, 2.0, -0.06), (0.09, 0.3, 0.055), 0.05, R(-0.1, q * 0.2, -q * 0.14))
    P.both("head", (0.052, 1.285, 0.385), (0.068, 0.056, 0.06), 0.03); nose = P.e("head", (0, 1.335, 0.42), (0.032, 0.022, 0.024), 0.01); teeth = P.e("head", (0, 1.215, 0.392), (0.032, 0.036, 0.016), 0.006); P.e("tail1", (0, 0.6, -0.27), (0.11, 0.11, 0.1), 0.04)
    ov = lambda p: np.maximum(p[..., 1] - 0.76, np.maximum(0.27 - p[..., 1], np.where(np.abs(p[..., 0]) > 0.31, 1, -1))); bib = lambda p: np.maximum(np.maximum(p[..., 1] - 0.93, 0.7 - p[..., 1]), np.maximum(np.abs(p[..., 0]) - 0.135, -p[..., 2])); strap = lambda p: np.maximum(np.maximum(p[..., 1] - 1.0, 0.72 - p[..., 1]), np.abs(np.abs(p[..., 0]) - 0.125) - 0.028)
    cl = lambda p: np.minimum(np.minimum(ov(p), bib(p)), strap(p)); P.sharp.append((0.02, cl))
    def col(I):
        p = I.p; I.on(soft(ell(p, (0, 1.25, 0.36), (0.17, 0.12, 0.2)), 0.04), CREAM); I.on(soft(ell(p, (0, 0.95, 0.2), (0.15, 0.14, 0.16)), 0.05), CREAM); I.on(soft(ell(p, (0, 0.6, -0.31), (0.13, 0.13, 0.1)), 0.02), "#fffaf0"); I.on(soft(p[..., 1] - 0.13, 0.03), CREAM)
        for q in (1, -1): I.on(soft(ell(p, (q * 0.172, 1.99, 0.0), (0.05, 0.235, 0.05), R(-0.1, q * 0.2, -q * 0.14)), 0.018) * (I.n[..., 2] > 0), PINK); I.on(soft(0.4 - armT(p, q), 0.03) * (p[..., 0] * q > 0.24), CREAM)
        I.on(soft(cl(p), 0.005), V(1, 1, 1), 0.12); I.dim(soft(np.abs(cl(p) + 0.014) - 0.0035, 0.002), 0.62); I.on(np.maximum(soft(ell(p, (0.11, 0.9, 0.2), (0.024, 0.024, 0.12)), 0.004), soft(ell(p, (-0.11, 0.9, 0.2), (0.024, 0.024, 0.12)), 0.004)), "#ffd24a"); I.dim(soft(np.abs(np.maximum(np.abs(p[..., 0]) - 0.075, np.abs(p[..., 1] - 0.8) - 0.055)) - 0.004, 0.003) * (p[..., 2] > 0.1), 0.6)
        mouth(I, 1.315, 0.06, 0.03, 0.045); I.on(soft(teeth(p) - 0.003, 0.003), "#ffffff"); I.dim(line2(p, [(0, 1.18), (0, 1.245)], 0.003) * (teeth(p) < 0.006), 0.6); I.on(soft(nose(p) - 0.004, 0.005), "#ee8a98")
    return P, col, dict(eye=(0.18, 1.415, 0.082, 0.108), iris="#8a4a2a", lash=1)

def panda():
    P = Pet(); body(P, 1.14, 1.12, 1.08, (0.45, 0.395, 0.39)); P.both("ear", (0.31, 1.725, -0.02), (0.125, 0.125, 0.07), 0.04, (0, 0.2, 0)); P.e("head", (0, 1.28, 0.35), (0.125, 0.092, 0.1), 0.07); nose = P.e("head", (0, 1.33, 0.44), (0.046, 0.03, 0.028), 0.01); P.e("tail1", (0, 0.56, -0.26), (0.085, 0.08, 0.075), 0.04); vest = lambda p: np.maximum(shirt(0.52, 0.015, 1.0)(p), np.where(p[..., 2] > 0, 0.055 + (p[..., 1] - 0.7) * 0.12 - np.abs(p[..., 0]), -1)); P.sharp.append((0.024, vest))
    def col(I):
        p = I.p; I.on(np.ones(p.shape[:-1]), "#fffaf0", 0.86); D = DARK * 0.8
        for q in (1, -1): I.on(soft(ell(p, (q * 0.175, 1.385, 0.34), (0.118, 0.15, 0.16), R(0, 0, -q * 0.5)), 0.012), D, 0.62); I.on(soft(ell(p, (q * 0.31, 1.74, -0.02), (0.15, 0.13, 0.1)), 0.02), D, 0.62); I.on(soft(-0.02 - armT(p, q), 0.03) * (p[..., 0] * q > 0.19), D, 0.62)
        I.on(soft(p[..., 1] - 0.43, 0.02) * (np.abs(p[..., 0]) > 0.02), D, 0.62); I.on(soft(np.abs(p[..., 1] - 0.95) - 0.06, 0.04) * (vest(p) > 0) * (p[..., 1] < 1.02), D, 0.62)
        I.on(soft(vest(p), 0.005), V(1, 1, 1), 0.12); I.on(soft(np.abs(vest(p) + 0.012) - 0.005, 0.002) * (p[..., 2] > -0.1), "#ffe08a"); 
        for y in (0.62, 0.72, 0.82): I.on(soft(ell(p, (0.1, y, 0.25), (0.02, 0.02, 0.12)), 0.003), "#ffe08a")
        mouth(I, 1.3, 0.065, 0.032, 0.042); I.on(soft(nose(p) - 0.004, 0.005), "#2a2028")
    return P, col, dict(eye=(0.17, 1.395, 0.07, 0.084), iris="#5a3a24")

def fox():
    P = Pet(); body(P, 0.95, 0.94); P.both("ear", (0.27, 1.77, -0.01), (0.125, 0.23, 0.065), 0.05, (0, 0.25, -0.24)); P.both("head", (0.3, 1.24, 0.08), (0.17, 0.12, 0.16), 0.09, (0, 0.3, -0.5)); P.c("head", (0, 1.3, 0.28), (0, 1.27, 0.46), 0.125, 0.052, 0.08); nose = P.e("head", (0, 1.297, 0.512), (0.036, 0.028, 0.028), 0.01)
    chain(P, ["tail1", "tail1", "tail2", "tail2"], [(0, 0.58, -0.2), (0.06, 0.52, -0.42), (0.16, 0.64, -0.6), (0.22, 0.86, -0.64), (0.2, 1.06, -0.56)], [0.06, 0.125, 0.16, 0.13, 0.03], 0.06); sh = shirt(0.54, 0.2, 0.97); P.sharp.append((0.022, sh)); sc = scarf(P, 1.0, 0.18)
    def col(I):
        p = I.p; I.on(soft(ell(p, (0, 1.2, 0.36), (0.31, 0.115, 0.4)) , 0.03) * (np.abs(p[..., 0]) > -1), CREAM); I.on(soft(ell(p, (0.25, 1.24, 0.2), (0.15, 0.12, 0.2)), 0.03) + soft(ell(p, (-0.25, 1.24, 0.2), (0.15, 0.12, 0.2)), 0.03), CREAM)
        tl = ss(0.86, 0.92, p[..., 1] + noise(p * 22) * 0.07) * (p[..., 2] < -0.4) * (p[..., 1] < 1.2); I.on(tl, "#fff8ec")
        for q in (1, -1): I.on(soft(ell(p, (q * 0.272, 1.75, 0.05), (0.07, 0.155, 0.045), R(0, 0.25 * q, -0.24 * q)), 0.02), CREAM); I.dim(ss(1.86, 1.93, p[..., 1] + noise(p * 24) * 0.05), 0.16); I.dim(soft(0.32 - armT(p, q), 0.03) * (p[..., 0] * q > 0.24), 0.2)
        I.dim(soft(p[..., 1] - 0.27, 0.04), 0.2); I.on(soft(sh(p), 0.005), "#f4ead6"); I.on(soft(np.abs(p[..., 1] - 0.62) - 0.02, 0.004) * (sh(p) < 0), V(1, 1, 1), 0.12); I.on(soft(np.abs(p[..., 1] - 0.7) - 0.02, 0.004) * (sh(p) < 0), V(1, 1, 1), 0.12); I.on(soft(sc(p), 0.005) * (p[..., 1] < 1.09), V(1, 1, 1), 0.12); I.dim(soft(np.sin(np.arctan2(p[..., 0], p[..., 2]) * 26) - 0.86, 0.1) * 0 + 0, 1)
        mouth(I, 1.265, 0.055, 0.025, 0.03); I.on(soft(nose(p) - 0.004, 0.005), "#2a2028")
    return P, col, dict(eye=(0.168, 1.405, 0.076, 0.092), iris="#d8902a", lash=0, tilt=0.16)

def tiger():
    P = Pet(); body(P, 1.08, 1.12, 1.06, (0.45, 0.395, 0.39)); P.both("ear", (0.29, 1.735, -0.01), (0.115, 0.115, 0.065), 0.05, (0, 0.2, 0)); P.both("head", (0.066, 1.275, 0.36), (0.092, 0.075, 0.08), 0.04); P.e("head", (0, 1.2, 0.33), (0.085, 0.05, 0.07), 0.05); nose = P.e("head", (0, 1.34, 0.425), (0.052, 0.032, 0.03), 0.012)
    chain(P, ["tail1", "tail2"], [(0, 0.6, -0.2), (-0.05, 0.54, -0.42), (-0.17, 0.62, -0.58), (-0.24, 0.84, -0.6), (-0.2, 1.02, -0.52)], [0.07, 0.066, 0.064, 0.064, 0.068]); sh = shirt(0.56, -0.03, 1.02); sho = lambda p: np.maximum(np.maximum(p[..., 1] - 0.56, -0.25 - p[..., 2]), np.maximum(0.33 - p[..., 1], np.where(np.abs(p[..., 0]) > 0.32, 1, -1))); P.sharp += [(0.02, sh), (0.026, sho)]
    def col(I):
        p = I.p; x = np.abs(p[..., 0]); w = noise(p * 9) * 1.6; st = lambda v, c=0.45: ss(c, c + 0.12, np.sin(v + w)); B = 0.1; hd = (p[..., 1] > 1.08)
        I.on(soft(ell(p, (0, 1.24, 0.37), (0.19, 0.115, 0.2)), 0.03), "#fffaf0"); I.on((soft(ell(p, (0.17, 1.535, 0.33), (0.085, 0.045, 0.1)), 0.02) + soft(ell(p, (-0.17, 1.535, 0.33), (0.085, 0.045, 0.1)), 0.02)), "#fffaf0"); I.on(soft(ell(p, (0, 0.45, 0.2), (0.15, 0.12, 0.12)), 0.03), "#fffaf0")
        I.dim(st(p[..., 1] * 48 + x * 14) * ss(0.26, 0.33, x + (p[..., 2] < 0) * 0.25) * hd * (p[..., 1] < 1.66), B)
        for a in ([(0, 1.6), (0, 1.79)], [(-0.075, 1.64), (0.075, 1.64)], [(-0.1, 1.7), (0.1, 1.7)], [(-0.06, 1.755), (0.06, 1.755)]): I.dim(line2(p, a, 0.0125), B)
        for q in (1, -1): I.dim(st(armT(p, q) * 58, 0.35) * (p[..., 0] * q > 0.24) * (armT(p, q) > 0.02), B); I.dim(soft(ell(p, (q * 0.29, 1.79, -0.03), (0.16, 0.09, 0.1)), 0.02) * (p[..., 1] > 1.72), B); I.on(soft(ell(p, (q * 0.29, 1.725, 0.05), (0.066, 0.07, 0.05)), 0.014), "#fff0e6"); I.on(soft(0.42 - armT(p, q), 0.012) * (p[..., 0] * q > 0.24), "#fffaf0")
        I.dim(st(np.hypot(p[..., 1] - 0.8, p[..., 2]) * 44, 0.3) * (p[..., 2] < -0.3) * (p[..., 1] < 1.12), B); I.dim(st(p[..., 1] * 58, 0.35) * (p[..., 1] < 0.36) * (p[..., 1] > 0.11), B); I.on(soft(p[..., 1] - 0.095, 0.015), "#fffaf0")
        I.on(soft(sh(p), 0.005), "#fff6e6"); I.on(soft(np.abs(sh(p) + 0.012) - 0.007, 0.002), V(1, 1, 1), 0.12); I.on(soft(sho(p), 0.005), V(1, 1, 1), 0.12); I.on(soft(np.abs(np.abs(p[..., 0]) - 0.262) - 0.012, 0.003) * (sho(p) < 0), "#fff6e6")
        s5 = np.hypot(p[..., 0], p[..., 1] - 0.8); an = np.arctan2(p[..., 0], p[..., 1] - 0.8); I.on(soft(s5 - 0.062 * (0.72 + 0.28 * np.cos(an * 5)), 0.004) * (p[..., 2] > 0), V(1, 1, 1), 0.12)
        mouth(I, 1.31, 0.075, 0.035, 0.045); I.on(soft(nose(p) - 0.004, 0.005), "#e07a80")
    return P, col, dict(eye=(0.175, 1.42, 0.076, 0.09), iris="#e0b030", whisk=1)

def elephant():
    P = Pet(); body(P, 1.16, 1.14, 1.16, (0.42, 0.4, 0.38)); P.e("head", (0, 1.6, 0.06), (0.25, 0.17, 0.23), 0.1)
    for q, n in ((1, "L"), (-1, "R")): P.e("ear" + n, (q * 0.53, 1.42, -0.07), (0.27, 0.3, 0.045), 0.06, R(0, q * 0.42, -q * 0.12)); P.e("ear" + n, (q * 0.55, 1.24, -0.06), (0.17, 0.17, 0.042), 0.05, R(0, q * 0.42, 0)); P.c("head", (q * 0.13, 1.2, 0.33), (q * 0.165, 1.13, 0.5), 0.036, 0.018, 0.015)
    chain(P, ["head"], [(0, 1.36, 0.3), (0, 1.25, 0.46), (0, 1.1, 0.535), (0, 0.98, 0.56), (0, 0.93, 0.65), (0, 0.98, 0.72)], [0.12, 0.098, 0.08, 0.07, 0.064, 0.058], 0.06); chain(P, ["tail1", "tail2"], [(0, 0.66, -0.22), (0, 0.52, -0.34), (0, 0.38, -0.36)], [0.03, 0.022, 0.045]); sh = shirt(0.52, 0.12, 1.0); P.sharp.append((0.022, sh))
    def col(I):
        p = I.p; x = np.abs(p[..., 0]); I.rgb[:] = V(0.92, 0.92, 0.96); tk = (p[..., 2] > 0.4) * (x < 0.13) * (p[..., 1] < 1.36); I.dim(tk * ss(0.72, 0.95, np.sin(p[..., 1] * 95 + p[..., 2] * 60)), 0.74); I.dim(ss(0.6, 0.85, noise(p * 26)), 0.93)
        for q in (1, -1): I.on(soft(ell(p, (q * 0.53, 1.37, -0.02), (0.2, 0.26, 0.09), R(0, q * 0.42, -q * 0.12)), 0.035) * (I.n[..., 2] > 0.1) * (x > 0.36), "#f6b0a8", 0.86); I.on(soft(cone(p, (q * 0.13, 1.2, 0.36), (q * 0.165, 1.13, 0.5), 0.042, 0.024), 0.004), "#fffbe8"); I.on(soft(0.5 - armT(p, q), 0.006) * (p[..., 0] * q > 0.24) * (np.sin(p[..., 2] * 60) > 0.1) * 0, CREAM)
        toe = (p[..., 1] < 0.09) * (p[..., 2] > 0.13); I.on(toe * ss(0.1, 0.3, np.sin((x - 0.155) * 62 + 1.57)), "#fff4e0"); I.on((p[..., 2] < -0.28) * soft(p[..., 1] - 0.43, 0.02) * (x < 0.08), "#4a3a48")
        I.on(soft(sh(p), 0.005), V(1, 1, 1), 0.12); bd = np.sin(p[..., 1] * 62) > 0.15; I.on(soft(sh(p), 0.005) * bd, "#fff6e6"); I.on(soft(np.abs(p[..., 1] - 0.985) - 0.018, 0.004) * (sh(p) < 0), V(1, 1, 1), 0.12)
    return P, col, dict(eye=(0.195, 1.43, 0.066, 0.08), iris="#4a3424", skin=1, lash=1)

def buffalo():
    P = Pet(); body(P, 1.14, 1.14, 1.1, (0.42, 0.385, 0.38)); P.e("head", (0, 1.25, 0.3), (0.215, 0.145, 0.16), 0.1); P.e("head", (0, 1.24, 0.39), (0.175, 0.11, 0.09), 0.05); P.e("head", (0, 1.735, 0.1), (0.14, 0.085, 0.13), 0.06)
    for q, n in ((1, "L"), (-1, "R")): P.e("ear" + n, (q * 0.5, 1.46, -0.03), (0.155, 0.078, 0.045), 0.04, R(0, q * 0.3, -q * 0.3)); chain(P, ["head"], [(q * 0.2, 1.66, -0.02), (q * 0.4, 1.76, -0.06), (q * 0.54, 1.9, -0.05), (q * 0.55, 2.08, 0.0), (q * 0.45, 2.2, 0.05)], [0.088, 0.078, 0.062, 0.042, 0.012], 0.025)
    chain(P, ["tail1", "tail2"], [(0, 0.66, -0.22), (0.02, 0.5, -0.36), (0.03, 0.34, -0.38)], [0.03, 0.022, 0.055]); sh = shirt(0.5, 0.34, 1.01); P.sharp.append((0.022, sh)); sc = lambda p: np.maximum(np.hypot(np.hypot(p[..., 0], p[..., 2]) - 0.19, p[..., 1] - 1.0) - 0.05, -9); P.add("chest", 0.01, lambda p: np.hypot(np.hypot(p[..., 0], p[..., 2]) - 0.185, p[..., 1] - 1.0) - 0.045)
    def col(I):
        p = I.p; x = np.abs(p[..., 0]); I.rgb[:] = V(0.56, 0.52, 0.54); I.dim(ss(0.55, 0.8, noise(p * V(40, 12, 40))), 0.86); I.on(soft(ell(p, (0, 1.235, 0.39), (0.2, 0.125, 0.14)), 0.03), "#e8c4b4", 0.86); hr = (p[..., 1] > 1.6) * (x > 0.17)
        d = np.minimum(*[np.minimum(cone(p, (q * 0.2, 1.66, -0.02), (q * 0.4, 1.76, -0.06), 0.095, 0.086), np.minimum(cone(p, (q * 0.4, 1.76, -0.06), (q * 0.54, 1.9, -0.05), 0.086, 0.07), np.minimum(cone(p, (q * 0.54, 1.9, -0.05), (q * 0.55, 2.08, 0), 0.07, 0.05), cone(p, (q * 0.55, 2.08, 0), (q * 0.45, 2.2, 0.05), 0.05, 0.03)))) for q in (1, -1)]); m = soft(d, 0.005) * (x > 0.21); I.on(m, "#d8c4a0"); I.dim(m * ss(0.5, 0.9, np.sin(np.hypot(x, p[..., 1] - 1.3) * 95)), 0.72); I.dim(m * ss(1.95, 2.15, p[..., 1]), 0.35)
        I.dim(soft(ell(p, (0, 1.74, 0.12), (0.17, 0.11, 0.17)), 0.02) * (0.6 + 0.4 * (np.sin(np.arctan2(p[..., 0], p[..., 2] + 0.1) * 24) > 0)), 0.35)
        for q in (1, -1): I.on(soft(ell(p, (q * 0.51, 1.45, 0.02), (0.1, 0.04, 0.05), R(0, q * 0.3, -q * 0.3)), 0.014), PINK); I.on(soft(ell(p, (q * 0.07, 1.285, 0.47), (0.027, 0.02, 0.06), R(0, 0, q * 0.4)), 0.006), "#4a2a30"); I.dim(soft(0.44 - armT(p, q), 0.02) * (p[..., 0] * q > 0.24), 0.45)
        I.dim(soft(p[..., 1] - 0.09, 0.01), 0.4); I.dim((p[..., 2] < -0.28) * soft(p[..., 1] - 0.41, 0.02) * (x < 0.09), 0.3); I.on(soft(sh(p), 0.005), V(1, 1, 1), 0.12); I.dim(line2(p, [(0, 0.5), (0, 0.97)], 0.005) * (sh(p) < 0), 0.6)
        for y in (0.6, 0.71, 0.82, 0.92): I.on(soft(ell(p, (0.032, y, 0.22), (0.017, 0.017, 0.15)), 0.003) * (sh(p) < 0), "#fff6e6")
        k = soft(sc(p), 0.005) * (p[..., 1] > 0.94) * (p[..., 1] < 1.07); ck = (np.sin(np.arctan2(p[..., 0], p[..., 2]) * 22) > 0) != (np.sin(p[..., 1] * 110) > 0); I.on(k, "#fff6e6"); I.on(k * ck, "#2a2430"); I.on(line2(p, [(-0.075, 1.2), (-0.03, 1.182), (0.03, 1.182), (0.075, 1.2)], 0.006), "#4a2a30")
    return P, col, dict(eye=(0.195, 1.445, 0.068, 0.084), iris="#5a3018", skin=1)

def mouse():
    P = Pet(); body(P, 0.98, 0.92, 0.94, (0.41, 0.37, 0.37))
    for q, n in ((1, "L"), (-1, "R")): P.e("ear" + n, (q * 0.37, 1.74, -0.05), (0.235, 0.235, 0.05), 0.05, R(0, q * 0.3, 0))
    P.c("head", (0, 1.29, 0.25), (0, 1.255, 0.44), 0.15, 0.06, 0.09); nose = P.e("head", (0, 1.275, 0.505), (0.045, 0.04, 0.038), 0.008); teeth = P.e("head", (0, 1.165, 0.4), (0.03, 0.045, 0.016), 0.006)
    chain(P, ["tail1", "tail1", "tail2", "tail2"], [(0, 0.55, -0.2), (0.05, 0.42, -0.42), (0.2, 0.46, -0.6), (0.3, 0.68, -0.64), (0.24, 0.92, -0.6), (0.3, 1.06, -0.54)], [0.045, 0.038, 0.034, 0.03, 0.026, 0.018], 0.04)
    sh = shirt(0.53, 0.33, 1.02); hood = lambda p: np.maximum(np.hypot(np.hypot(p[..., 0], p[..., 2] + 0.03) - 0.2, p[..., 1] - 1.0) - 0.062, -9); P.add("chest", 0.02, lambda p: np.hypot(np.hypot(p[..., 0], p[..., 2] + 0.03) - 0.2, p[..., 1] - 1.0) - 0.055); P.sharp.append((0.024, sh))
    def col(I):
        p = I.p; x = np.abs(p[..., 0]); I.on(soft(ell(p, (0, 1.2, 0.36), (0.2, 0.11, 0.24)), 0.04), CREAM); I.on(soft(p[..., 1] - 0.11, 0.02), PINK); I.on((p[..., 2] < -0.25) * (sh(p) > 0.01) * (p[..., 1] < 1.12), "#f2a49c")
        for q in (1, -1): I.on(soft(ell(p, (q * 0.375, 1.735, 0.0), (0.17, 0.175, 0.055), R(0, q * 0.3, 0)), 0.02) * (I.n[..., 2] > 0), PINK); I.on(soft(0.41 - armT(p, q), 0.012) * (p[..., 0] * q > 0.24) * (p[..., 1] > 0.5), CREAM)
        k = np.maximum(soft(sh(p), 0.005), soft(hood(p), 0.006) * (p[..., 1] < 1.08)); I.on(k, V(1, 1, 1), 0.12); I.on(soft(np.abs(p[..., 1] - 0.56) - 0.014, 0.004) * (sh(p) < 0), "#fff6e6"); I.dim(soft(np.abs(np.maximum(x - 0.12, np.abs(p[..., 1] - 0.68) - 0.065)) - 0.005, 0.003) * (p[..., 2] > 0.1) * (sh(p) < 0), 0.6)
        ch = np.minimum(ell(p, (0, 0.85, 0.22), (0.075, 0.055, 0.1)), ell(p, (0.02, 0.86, 0.22), (0.05, 0.065, 0.1))); I.on(soft(ch, 0.005) * (sh(p) < 0), "#ffd24a"); I.dim(np.maximum(soft(ell(p, (0.03, 0.865, 0.25), (0.014, 0.014, 0.1)), 0.003), soft(ell(p, (-0.03, 0.845, 0.25), (0.018, 0.016, 0.1)), 0.003)) * (sh(p) < 0), 0.75)
        for q in (1, -1): I.on(soft(cone(p, (q * 0.055, 0.99, 0.2), (q * 0.06, 0.86, 0.25), 0.012, 0.012), 0.003) * (p[..., 2] > 0.12), "#fff6e6")
        mouth(I, 1.235, 0.05, 0.022, 0.03); I.on(soft(teeth(p) - 0.003, 0.003), "#ffffff"); I.on(soft(nose(p) - 0.004, 0.005), "#ef6f82")
    return P, col, dict(eye=(0.165, 1.42, 0.074, 0.096), iris="#3a2430", whisk=1)

def pig():
    P = Pet(); body(P, 1.16, 1.06, 1.08, (0.445, 0.385, 0.385)); P.both("head", (0.24, 1.25, 0.08), (0.21, 0.18, 0.22), 0.08)
    for q, n in ((1, "L"), (-1, "R")): P.e("ear" + n, (q * 0.27, 1.73, 0.01), (0.115, 0.145, 0.05), 0.045, R(0.25, q * 0.25, -q * 0.45)); P.e("ear" + n, (q * 0.325, 1.77, 0.085), (0.075, 0.09, 0.04), 0.035, R(1.0, q * 0.2, -q * 0.6))
    sn = lambda p: np.maximum(ell(p, (0, 1.29, 0.42), (0.145, 0.108, 0.13)), p[..., 2] - 0.485); P.add("head", 0.03, sn)
    for q in (1, -1): P.cut.append((0.012, lambda p, q=q: ell(p, (q * 0.05, 1.292, 0.49), (0.022, 0.036, 0.035))))
    chain(P, ["tail1", "tail1", "tail2"], [(0, 0.62, -0.24), (0.05, 0.64, -0.34), (0.08, 0.73, -0.36), (0.02, 0.77, -0.38), (-0.03, 0.7, -0.41), (0.03, 0.65, -0.45), (0.09, 0.71, -0.47)], [0.034, 0.031, 0.029, 0.027, 0.025, 0.022, 0.014], 0.012)
    ov = lambda p: np.maximum(p[..., 1] - 0.74, np.maximum(0.25 - p[..., 1], np.where(np.abs(p[..., 0]) > 0.35, 1, -1))); bib = lambda p: np.maximum(np.maximum(p[..., 1] - 0.93, 0.7 - p[..., 1]), np.maximum(np.abs(p[..., 0]) - 0.15, -p[..., 2])); st = lambda p: np.maximum(np.maximum(p[..., 1] - 1.0, 0.7 - p[..., 1]), np.abs(np.abs(p[..., 0]) - 0.14) - 0.03); cl = lambda p: np.minimum(np.minimum(ov(p), bib(p)), st(p)); P.sharp.append((0.024, cl))
    def col(I):
        p = I.p; I.on(np.ones(p.shape[:-1]) * 0.34, "#ffc4c0", 0.62); I.on(soft(ell(p, (0, 1.29, 0.45), (0.155, 0.118, 0.12)), 0.012), "#ff9aa0"); I.dim(soft(ell(p, (0.05, 1.292, 0.49), (0.026, 0.04, 0.05)), 0.005) + soft(ell(p, (-0.05, 1.292, 0.49), (0.026, 0.04, 0.05)), 0.005), 0.42)
        for q in (1, -1): I.on(soft(ell(p, (q * 0.275, 1.715, 0.06), (0.06, 0.09, 0.045), R(0.25, q * 0.25, -q * 0.45)), 0.018), "#ff9aa0"); I.dim(soft(0.46 - armT(p, q), 0.01) * (p[..., 0] * q > 0.24) * (p[..., 1] > 0.5), 0.62)
        I.dim(soft(p[..., 1] - 0.085, 0.01), 0.5); I.on(soft(cl(p), 0.005), V(1, 1, 1), 0.12); I.dim(soft(np.abs(cl(p) + 0.016) - 0.0035, 0.002), 0.62)
        for q in (1, -1): I.on(soft(ell(p, (q * 0.125, 0.895, 0.2), (0.026, 0.026, 0.14)), 0.004), "#ffd24a")
        s5 = np.hypot(p[..., 0], p[..., 1] - 0.8); an = np.arctan2(p[..., 0], p[..., 1] - 0.8); I.on(soft(s5 - 0.05 * (0.75 + 0.25 * np.cos(an * 5)), 0.004) * (p[..., 2] > 0.1), "#fff6e6"); pt = np.maximum(np.abs(p[..., 0] - 0.2) - 0.05, np.abs(p[..., 1] - 0.4) - 0.05); I.on(soft(pt, 0.004) * (p[..., 2] > 0.02), "#fff0c8"); I.dim(soft(np.abs(pt + 0.012) - 0.003, 0.002) * (p[..., 2] > 0.02), 0.55)
        I.on(line2(p, [(-0.085, 1.17), (-0.04, 1.145), (0.04, 1.145), (0.085, 1.17)], 0.0065), "#7a3038")
    return P, col, dict(eye=(0.185, 1.43, 0.07, 0.09), iris="#5a2a30", skin=1, lash=1)

def monkey():
    P = Pet(); body(P, 0.94, 0.96, 0.95, (0.41, 0.385, 0.37))
    for q, n in ((1, "L"), (-1, "R")): P.e("ear" + n, (q * 0.45, 1.4, -0.02), (0.135, 0.15, 0.05), 0.04, R(0, q * 0.35, 0))
    P.e("head", (0, 1.265, 0.27), (0.215, 0.14, 0.17), 0.07); nose = P.e("head", (0, 1.335, 0.42), (0.045, 0.026, 0.03), 0.012)
    P.c("head", (0, 1.72, 0.06), (0.03, 1.86, 0.1), 0.075, 0.02, 0.05); P.c("head", (-0.07, 1.71, 0.04), (-0.11, 1.82, 0.05), 0.06, 0.018, 0.04); P.c("head", (0.08, 1.71, 0.03), (0.14, 1.8, 0.03), 0.06, 0.018, 0.04)
    chain(P, ["tail1", "tail1", "tail2", "tail2"], [(0, 0.58, -0.2), (0.04, 0.5, -0.42), (0.14, 0.6, -0.6), (0.2, 0.84, -0.66), (0.17, 1.06, -0.6), (0.08, 1.14, -0.5), (0.03, 1.05, -0.43), (0.08, 0.97, -0.45)], [0.052, 0.048, 0.046, 0.044, 0.042, 0.04, 0.038, 0.03], 0.03)
    vest = lambda p: np.maximum(shirt(0.53, -0.02, 1.0)(p), np.where(p[..., 2] > 0, 0.05 + (p[..., 1] - 0.7) * 0.1 - np.abs(p[..., 0]), -1)); sho = lambda p: np.maximum(np.maximum(p[..., 1] - 0.55, 0.3 - p[..., 1]), np.where(np.abs(p[..., 0]) > 0.32, 1, -1)); P.sharp += [(0.022, vest), (0.024, sho)]
    def col(I):
        p = I.p; I.dim(np.ones(p.shape[:-1]) * 0.5, 0.7); fc = np.minimum(np.minimum(ell(p, (0.115, 1.43, 0.36), (0.135, 0.14, 0.2)), ell(p, (-0.115, 1.43, 0.36), (0.135, 0.14, 0.2))), ell(p, (0, 1.265, 0.36), (0.225, 0.145, 0.24))); I.on(soft(fc, 0.014), "#ffdcb4"); I.on(soft(ell(p, (0, 0.72, 0.22), (0.12, 0.24, 0.14)), 0.04), "#ffdcb4")
        for q in (1, -1): I.on(soft(ell(p, (q * 0.455, 1.395, 0.03), (0.085, 0.1, 0.05), R(0, q * 0.35, 0)), 0.016) * (I.n[..., 2] > 0), "#ffc4a0"); I.on(soft(0.43 - armT(p, q), 0.012) * (p[..., 0] * q > 0.24) * (p[..., 1] > 0.5), "#ffdcb4")
        I.on(soft(p[..., 1] - 0.12, 0.015), "#ffdcb4"); I.on(soft(sho(p), 0.005), "#fff0c8"); lf = (np.sin(p[..., 0] * 46 + np.sin(p[..., 1] * 40)) * np.sin(p[..., 1] * 52) > 0.45); I.on(soft(sho(p), 0.005) * lf, V(1, 1, 1), 0.12)
        I.on(soft(vest(p), 0.005), V(1, 1, 1), 0.12); I.on(soft(np.abs(vest(p) + 0.014) - 0.006, 0.002), "#ffe08a"); I.dim(line2(p, [(-0.016, 1.332), (-0.012, 1.326)], 0.007) + line2(p, [(0.016, 1.332), (0.012, 1.326)], 0.007), 0.35)
        I.on(line2(p, [(-0.11, 1.255), (-0.06, 1.215), (0, 1.2), (0.06, 1.215), (0.11, 1.255)], 0.007), "#5a2a26")
    return P, col, dict(eye=(0.125, 1.435, 0.066, 0.086), iris="#5a3018")

def chick():
    P = Pet(); body(P, 1.12, 0.98, 0.9, (0.415, 0.39, 0.385)); beak = P.c("head", (0, 1.335, 0.33), (0, 1.3, 0.52), 0.085, 0.014, 0.018); low = P.c("head", (0, 1.27, 0.33), (0, 1.245, 0.44), 0.055, 0.014, 0.012)
    cmb = [P.e("head", (0, 1.8, 0.13), (0.04, 0.1, 0.085), 0.03), P.e("head", (0, 1.86, 0.0), (0.042, 0.125, 0.09), 0.03), P.e("head", (0, 1.79, -0.13), (0.038, 0.1, 0.08), 0.03)]; wat = [P.e("head", (q * 0.045, 1.145, 0.38), (0.036, 0.065, 0.03), 0.012) for q in (1, -1)]
    for q, y, z, b in ((0, 0.95, -0.56, "tail2"), (0.13, 0.86, -0.52, "tail2"), (-0.13, 0.86, -0.52, "tail2")): P.c("tail1", (0, 0.62, -0.18), (q * 0.6, 0.72, -0.36), 0.1, 0.085, 0.05); P.c(b, (q * 0.6, 0.72, -0.36), (q, y, z), 0.085, 0.03, 0.04)
    sc = scarf(P, 1.0, 0.19)
    def col(I):
        p = I.p; x = np.abs(p[..., 0]); I.on(soft(ell(p, (0, 0.68, 0.2), (0.21, 0.32, 0.2)), 0.05), "#fff6e0"); I.on(soft(ell(p, (0, 1.28, 0.3), (0.26, 0.17, 0.22)), 0.06) * 0.75, "#fff6e0"); f = ss(0.5, 0.9, np.sin(p[..., 1] * 70) * np.sin(x * 60 + np.floor(p[..., 1] * 70 / 3.1416) * 1.57)); I.dim(f * (p[..., 1] < 0.98) * (p[..., 1] > 0.42), 0.86)
        for q in (1, -1): I.dim(ss(0.2, 0.9, np.sin(armT(p, q) * 48)) * (p[..., 0] * q > 0.24) * (p[..., 1] > 0.5) * (armT(p, q) > 0.12), 0.78); I.on(soft(0.5 - armT(p, q), 0.02) * (p[..., 0] * q > 0.24) * (p[..., 1] > 0.5), "#fff6e0")
        I.dim(ss(-0.44, -0.52, p[..., 2]) * (p[..., 1] > 0.6) * (p[..., 1] < 1.15), 0.35); I.on(soft(p[..., 1] - 0.28, 0.012), "#ffa62e"); I.dim(ss(0.6, 0.95, np.sin(p[..., 1] * 110)) * (p[..., 1] < 0.27) * (p[..., 1] > 0.1), 0.86)
        r = np.minimum.reduce([c(p) for c in cmb + wat]); I.on(soft(r - 0.012, 0.008), "#e8362e"); I.on(soft(np.minimum(beak(p), low(p)) - 0.006, 0.005) * (p[..., 2] > 0.36), "#ffa62e"); I.dim(line2(p, [(-0.07, 1.292), (0, 1.284), (0.07, 1.292)], 0.005) * (p[..., 2] > 0.36), 0.5)
        I.on(soft(sc(p), 0.005) * (p[..., 1] < 1.09), V(1, 1, 1), 0.12); I.on(soft(sc(p), 0.004) * (np.sin(p[..., 0] * 70 + p[..., 1] * 40) > 0.55), "#fff6e6")
    return P, col, dict(eye=(0.185, 1.42, 0.07, 0.092), iris="#4a2a1a", lash=1)

PETS = [cat, panda, fox, rabbit, shiba, buffalo, elephant, tiger, mouse, pig, monkey, chick]

def nets(P):
    """Lưới bề mặt từ trường khoảng cách (surface nets), rồi kéo đỉnh sát mặt."""
    lo = np.array([-0.92, -0.06, -0.86]); n = np.array([92, 124, 84]); ax = [lo[i] + np.arange(n[i]) * VOX for i in range(3)]; G = np.stack(np.meshgrid(*ax, indexing="ij"), -1).astype(np.float32); f = P.sdf(G)
    c = n - 1; pos = np.zeros((*c, 3), np.float32); cnt = np.zeros(c, np.float32); cor = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; sl = lambda o: f[o[0]:o[0] + c[0], o[1]:o[1] + c[1], o[2]:o[2] + c[2]]
    for a in cor:
        for d in range(3):
            if a[d]: continue
            b = list(a); b[d] = 1; fa, fb = sl(a), sl(b); m = (fa < 0) != (fb < 0); t = np.where(m, fa / np.where(m, fa - fb, 1), 0)
            for q in range(3): pos[..., q] += np.where(m, a[q] + (t if q == d else 0), 0)
            cnt += m
    ok = cnt > 0; idx = np.full(c, -1); idx[ok] = np.arange(ok.sum()); I = np.argwhere(ok); v = (I + pos[ok] / cnt[ok][:, None]) * VOX + lo; F = []
    for d in range(3):
        e1, e2 = [q for q in range(3) if q != d]; s = [slice(1, c[q]) for q in range(3)]; s[d] = slice(0, c[d]); g = tuple(s); o = [x for x in s]; o[d] = slice(1, c[d] + 1); fa, fb = f[tuple(s)], f[tuple(o)]; W = np.argwhere((fa < 0) != (fb < 0)); base = W + np.array([x.start for x in s]); up = (fa < 0)[tuple(W.T)]
        def cell(x, y): q = base.copy(); q[:, e1] -= x; q[:, e2] -= y; return idx[tuple(q.T)]
        Q = np.stack([cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)], 1); fl = up if d != 1 else ~up; Q[~fl] = Q[~fl][:, ::-1]; F.append(Q)
    return snap(P, v.astype(np.float32)), np.concatenate(F)
def grad(P, v, e=0.004, base=False):
    f = P.base if base else P.sdf; g = np.stack([f(v + np.eye(3, dtype=np.float32)[i] * e) - f(v - np.eye(3, dtype=np.float32)[i] * e) for i in range(3)], -1); return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-6)
def snap(P, v, it=3):
    for _ in range(it): v = v - grad(P, v) * np.clip(P.sdf(v), -0.02, 0.02)[:, None]
    return v
B2 = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1); T3 = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)

def build(i):
    P, col, info = PETS[i](); v, F = nets(P); me = bpy.data.meshes.new("p"); me.from_pydata(B2(v).tolist(), [], F.tolist()); o = bpy.data.objects.new("p", me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    # Mặt giữ nhiều tam giác hơn thân
    vg = o.vertex_groups.new(name="g"); w = np.clip(0.35 + ss(1.1, 1.25, v[:, 1]) * ss(0.0, 0.25, v[:, 2]) * 0.65, 0, 1)
    for k, x in enumerate(w): vg.add([k], float(1 - x), "REPLACE")
    d = o.modifiers.new("d", "DECIMATE"); d.ratio = TRIS / (len(F) * 2); d.vertex_group = "g"; d.vertex_group_factor = 0.6; d.use_symmetry = False; d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier="d")
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.006, area_weight=0.3); bpy.ops.object.mode_set(mode="OBJECT"); me = o.data; me.calc_loop_triangles()
    V3 = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", V3); V3 = snap(P, T3(V3.reshape(-1, 3))); L = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("loops", L); LV = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", LV); UV = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get("uv", UV); UV = UV.reshape(-1, 2)
    N3 = grad(P, V3, 0.008); W3 = P.weights(V3)
    # Ảnh: tô từng tam giác thành toạ độ không gian rồi tính màu một lượt
    S = SIZE; pm = np.zeros((S, S, 3), np.float32); hit = np.zeros((S, S), bool)
    for t in L.reshape(-1, 3):
        u = UV[t] * S - 0.5; q = V3[LV[t]]; a = np.maximum(np.floor(u.min(0)).astype(int) - 1, 0); b = np.minimum(np.ceil(u.max(0)).astype(int) + 2, S); X, Y = np.meshgrid(np.arange(a[0], b[0]), np.arange(a[1], b[1])); e1, e2 = u[1] - u[0], u[2] - u[0]; det = e1[0] * e2[1] - e1[1] * e2[0]
        if abs(det) < 1e-9: continue
        dx, dy = X - u[0][0], Y - u[0][1]; s = (dx * e2[1] - dy * e2[0]) / det; r = (dy * e1[0] - dx * e1[1]) / det; m = (s >= -0.12) & (r >= -0.12) & (s + r <= 1.12); inn = (s >= 0) & (r >= 0) & (s + r <= 1); s = np.clip(s, 0, 1); r = np.clip(r, 0, 1); m &= inn | ~hit[a[1]:b[1], a[0]:b[0]]; pp = q[0] + s[..., None] * (q[1] - q[0]) + r[..., None] * (q[2] - q[0]); pm[a[1]:b[1], a[0]:b[0]][m] = pp[m]; hit[a[1]:b[1], a[0]:b[0]] |= m
    p = snap(P, pm[hit], 2); n = grad(P, p); I = Ink(p, n); 
    # Vân lông: sợi mảnh dọc theo chiều rủ xuống, loang nhạt theo mảng
    if not info.get("skin"): fl = noise(p * V(95, 20, 95) + noise(p * 7)[:, None] * 3) * 0.55 + noise(p * V(190, 42, 190)) * 0.45; I.dim(np.ones(len(p)), 1.0); fur = 0.74 + 0.42 * fl
    else: fur = 0.93 + 0.12 * noise(p * 60)
    col(I); I.on((soft(ell(p, (0.29, 1.285, 0.24), (0.075, 0.05, 0.14)), 0.03) + soft(ell(p, (-0.29, 1.285, 0.24), (0.075, 0.05, 0.14)), 0.03)) * 0.38, "#ff8a86"); cloth = I.a < 0.3; weave = 0.95 + 0.05 * np.sin(p[:, 0] * 420) * np.sin(p[:, 1] * 420) + (noise(p * 9) - 0.5) * 0.08; I.rgb *= np.where(cloth, weave, fur)[:, None]
    ao = np.ones(len(p), np.float32)
    for h in (0.03, 0.07, 0.14): ao *= np.clip(0.42 + 0.58 * P.sdf(p + n * h) / h, 0, 1) ** 0.55
    I.rgb *= (0.5 + 0.5 * ao)[:, None] * V(1, 1, 1) + (1 - ao)[:, None] * V(0.04, 0.0, 0.0); f = info["eye"]
    img = np.zeros((S, S, 4), np.float32); img[..., 3] = 0.5; img[hit, :3] = np.clip(I.rgb, 0, 1); img[hit, 3] = np.clip(I.a, 0.12, 1)
    for _ in range(6):
        for sh in ((0, 1), (0, -1), (1, 0), (-1, 0)): g = np.roll(hit, sh, (0, 1)) & ~hit; img[g] = np.roll(img, sh, (0, 1))[g]; hit = hit | g
    im = bpy.data.images.new(f"pet{i}", S, S, alpha=True); im.alpha_mode = "CHANNEL_PACKED"; im.pixels.foreach_set(img.ravel()); im.filepath_raw = OUT + f"pet_{i}.webp"; im.file_format = "WEBP"; sc = bpy.context.scene; sc.render.image_settings.file_format = "WEBP"; sc.render.image_settings.color_mode = "RGBA"; im.save(filepath=OUT + f"pet_{i}.webp", quality=88)
    # Đỉnh theo (vị trí, uv)
    key = np.concatenate([LV[L][:, None], np.round(UV[L] * 65535).astype(np.int64)], 1); uq, inv = np.unique(key, axis=0, return_inverse=True); vi = uq[:, 0]; ws = W3[vi]; od = np.argsort(-ws, 1)[:, :4]; wt = np.take_along_axis(ws, od, 1); wt = wt / wt.sum(1, keepdims=True)
    # Chỗ đặt mắt: chiếu từ trước vào mặt
    ex, ey, rx, ry = f; q = np.array([[ex, ey, 0.6]], np.float32)
    for _ in range(40): q[0, 2] -= P.base(q)[0] * 0.8
    en = grad(P, q, 0.05, True)[0]; info.update(at=[float(x) for x in q[0]], nrm=[float(x) for x in en])
    nz = np.array([[0, info.get("my", 1.23), 0.8]], np.float32)
    for _ in range(40): nz[0, 2] -= P.base(nz)[0] * 0.8
    info["mz"] = float(nz[0, 2]); info["n"] = len(uq); info["f"] = len(L) // 3; bpy.data.objects.remove(o, do_unlink=True); print("pet", i, "tris", info["f"], "verts", info["n"])
    return info, [np.round(V3[vi] * 10000).astype("<i2").tobytes(), np.round(N3[vi] * 127).astype("i1").tobytes(), uq[:, 1:].astype("<u2").tobytes(), od.astype("u1").tobytes(), np.round(wt * 255).astype("u1").tobytes(), inv.reshape(-1, 3).astype("<u2").tobytes()]

if __name__ != "pets_lib":
    todo = [int(ONLY)] if ONLY else range(len(PETS))
    for i in todo:
        info, blobs = build(i); head = json.dumps(info).encode(); open(OUT + f"pet_{i}.bin", "wb").write(struct.pack("<I", len(head)) + head + b"".join(blobs))
