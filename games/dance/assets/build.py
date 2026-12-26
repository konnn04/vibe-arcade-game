"""Vũ Hội Ngón Tay: giày nhảy, loa, quả cầu gương, đèn, cổng sân khấu, sao."""
exec(open(ROOT + "/tools/blender/kit.py", encoding="utf8").read())
O, I, W, D, G, CR = (0, 0, 0), (1, 1, 1), (-1, 1), "#2a2438", "#ffc12e", "#fff4dc"
Y, X = (P2, 0, 0), (0, P2, 0)
def out(n, parts, bevel=0.02, seg=14, dist=0.3, grad=None): return shade(hard(n, parts, bevel, seg), dist=dist, rays=18, grad=grad)
# Giày nhìn từ trên, mũi hướng -Y, dài khoảng 1
b = flesh("sb", [("ball", (0, -0.24, 0.17), (0.25, 0.25, 0.15), O, "@"), ("ball", (0, 0.05, 0.2), (0.21, 0.3, 0.17), O, "@"), ("ball", (0, 0.27, 0.24), (0.2, 0.18, 0.21), O, "@")], voxel=0.025, tris=700, lumps=0, mott=0.03, smooth=3)
d = hard("sd", [("lathe", (0, 0, 0.055), (0.27, 0.51, 0.055), O, CR, [(0, 1), (0.9, 1), (1, 0.5), (1, -0.6), (0.9, -1), (0, -1)]), ("ball", (0, -0.42, 0.13), (0.17, 0.08, 0.08), O, CR), ("ball", (0, 0.27, 0.4), (0.13, 0.11, 0.06), O, D), ("box", (0, 0.45, 0.28), (0.045, 0.02, 0.11), O, G)] + [("cyl", (0, -0.13 + k * 0.085, 0.325 + k * 0.016), (0.02, 0.02, 0.12), X, CR) for k in range(4)] + [("cone", (s * 0.2, 0.06, 0.2), (0.05, 0.05, 0.14), (0, s * P2 * 0.6, 0), "@l") for s in W], 0.01, 14)
shade(join("shoe", [b, d]), dist=0.3, rays=18)
out("speaker", [("box", (0, 0, 1.1), (0.7, 0.5, 1.1), O, "#3a2f52"), ("box", (0, -0.51, 1.1), (0.62, 0.02, 1.02), O, "#241c38")] + sum([[("torus", (0, -0.54, z), (r, r, r * 0.7), Y, c, 0.13), ("lathe", (0, -0.5, z), (r * 0.86, r * 0.86, 0.1), Y, "#181226", [(0, -0.2), (0.4, -0.3), (1, 0.6), (1, 0.2), (0, -0.8)]), ("ball", (0, -0.52, z), (r * 0.32, 0.06, r * 0.32), O, G)] for z, r, c in ((0.68, 0.46, "#ff4fa0"), (1.62, 0.33, "#3fc8ff"))], []) + [("cyl", (s * 0.5, -0.53, 2.05), (0.06, 0.06, 0.03), Y, G) for s in W], 0.04, 24, 0.5)
out("ball", [("ico", O, (0.99, 0.99, 0.99), O, "#6a7a98", 3)] + [("box", (math.cos(a) * math.cos(t), math.sin(a) * math.cos(t), math.sin(t)), (0.02, 0.095, 0.095), (0, -t, a), ("#dff0ff", "#a8c8e8", "#ffffff", "#c8b8f0")[(i * 3 + j) % 4]) for i, t in enumerate([-1.3 + k * 0.236 for k in range(12)]) for j, a in enumerate([k * 2 * PI / max(3, round(27 * math.cos(t))) for k in range(max(3, round(27 * math.cos(t))))])] + [("cyl", (0, 0, 1.05), (0.16, 0.16, 0.1), O, G)], 0, 12, 0.2)
out("spot", [("cyl", (0, 0, 0), (0.3, 0.3, 0.36), O, "#3a2f52"), ("cyl", (0, 0, -0.38), (0.36, 0.36, 0.05), O, "#241c38"), ("cyl", (0, 0, -0.42), (0.29, 0.29, 0.02), O, "#fff4c0"), ("torus", (0, 0, 0.1), (0.42, 0.42, 0.42), Y, "#5a4a78", 0.08), ("cyl", (0, 0, 0.62), (0.06, 0.06, 0.2), O, "#5a4a78")], 0.02, 18)
def tr(x0, x1, z): 
    n = 14; p = []
    for y, zz in ((-0.22, z), (0.22, z), (0, z + 0.4)): p.append(("cyl", ((x0 + x1) / 2, y, zz), (0.06, 0.06, (x1 - x0) / 2), X, "#8a7ab0"))
    for k in range(n):
        x = x0 + (k + 0.5) * (x1 - x0) / n
        p.append(("cyl", (x, 0, z), (0.03, 0.03, 0.24), (P2, 0, 0.5 if k % 2 else -0.5), "#6a5a90")); p += [("cyl", (x, s * 0.11, z + 0.2), (0.03, 0.03, 0.24), (s * 0.5, 0, 0), "#6a5a90") for s in W]
    return p
out("truss", tr(-7, 7, 0), 0, 8)
out("arch", [("tube", O, I, O, c, ([(math.cos(a) * r, 0, math.sin(a) * r * 0.86) for a in [PI * k / 20 for k in range(21)]], 0.2)) for r, c in ((5.6, "#ff4fa0"), (5.15, "#ffc12e"), (4.7, "#3fc8ff"))] + [("ball", (math.cos(a) * 5.9, -0.16, math.sin(a) * 5.9 * 0.86), (0.13, 0.13, 0.13), O, "#fff0a0") for a in [PI * k / 24 for k in range(25)]], 0, 10)
out("star", [("cone", (math.cos(a) * 0.22, 0, math.sin(a) * 0.22), (0.17, 0.07, 0.27), (0, P2 - a, 0), G) for a in [P2 + k * 2 * PI / 5 for k in range(5)]] + [("ball", O, (0.2, 0.09, 0.2), O, "#ffe27a")], 0, 10)
export(ROOT + "/games/dance/assets/dance.glb")
