"""Đền Hai Dòng, chương 5 của Hai Đứa. Đơn vị là mét trong game, gốc ở chân.
Dựng: blender --background --factory-startup --python-expr 'ROOT="<gốc repo>"; exec(open(ROOT + "/games/duo/assets/temple.py", encoding="utf8").read())'"""
exec(open(ROOT + "/tools/blender/kit.py", encoding="utf8").read())
O, I, W = (0, 0, 0), (1, 1, 1), (-1, 1)
S, SD, SL, MO, MD, AU, CU = "#8d9a8c", "#5f6e68", "#b9c2a8", "#5f9a4a", "#3f7a40", "#e0b050", "#c8764a"
def ring(n, r, f, ph=0): return [f(k / n * 2 * PI + ph, math.cos(k / n * 2 * PI + ph) * r, math.sin(k / n * 2 * PI + ph) * r) for k in range(n)]
def moss(n, r, z, seed): 
    random.seed(seed); return [("ball", (math.cos(a) * r, math.sin(a) * r, z + random.uniform(-.1, .1)), (random.uniform(.3, .6), random.uniform(.3, .6), random.uniform(.1, .2)), O, random.choice([MO, MD])) for a in [random.uniform(0, 6.28) for _ in range(n)]]
# Đầu tượng canh đền: lửa là con cáo tóc lửa, nước là con cá chép tóc sóng. "@" là màu mắt và hoa văn.
def totem(name, hair, ears, extra):
    f = flesh(name + "_f", [("soft", (0, 0, 2.3), (1.75, 1.35, 1.7), O, S), ("soft", (0, -1.15, 1.6), (0.95, 0.85, 0.65), O, SL), ("soft", (0, -0.95, 3.05), (1.5, 0.6, 0.35), O, SD), *[("ball", (s * 1.35, -0.75, 1.9), (0.55, 0.5, 0.5), O, S) for s in W], ("soft", (0, 0, 0.45), (2.1, 1.7, 0.5), O, SD), *ears], voxel=0.09, tris=2600, lumps=0.05, mott=0.3, smooth=3)
    d = [("ball", (s * 0.72, -1.3, 2.5), (0.36, 0.2, 0.3), (0, s * 0.25, 0), "#26302e") for s in W] + [("ball", (s * 0.72, -1.42, 2.5), (0.24, 0.14, 0.22), O, "@") for s in W]
    d += [("ball", (0, -1.98, 1.95), (0.28, 0.16, 0.18), O, "#33403c"), ("tube", O, I, O, "#33403c", ([(-0.6, -1.86, 1.35), (-0.3, -2.0, 1.22), (0, -2.03, 1.32), (0.3, -2.0, 1.22), (0.6, -1.86, 1.35)], 0.055))]
    d += [("box", (x, -1.73, 0.45), (0.3, 0.06, 0.22), O, "@d" if k % 2 else SL) for k, x in enumerate((-1.4, -0.7, 0, 0.7, 1.4))] + moss(12, 1.7, 0.95, 3) + moss(6, 0.9, 4.0, 8)
    shade(join(name, [f, hard(name + "_d", hair + d + extra, 0.03, 14)]), dist=1.2, rays=20, grad=(0, 2.4, 0.6))
fl = [("tube", O, I, O, SL if k % 2 else S, ([(x, 0, 3.6), (x * 1.25, 0.1, 4.4 + h * 0.4), (x * 1.1 + 0.18, 0.1, 4.6 + h), (x * 1.35 + 0.02, 0, 5.1 + h)], [0.52, 0.42, 0.24, 0.02])) for k, (x, h) in enumerate(((-1.2, 0), (-0.62, 0.55), (0, 1.0), (0.62, 0.55), (1.2, 0)))]
totem("totem_fire", fl, [("cone", (s * 1.45, 0.1, 3.9), (0.55, 0.35, 0.8), (0, s * 0.35, 0), S) for s in W], [("cone", (s * 0.35, -1.92, 1.1), (0.1, 0.1, 0.2), (PI, 0, 0), "#e8e4d0") for s in W])
wv = [("tube", O, I, O, SL if k % 2 else S, ([(x, 0.5 - k * 0.1, 3.5), (x, 0.4 - k * 0.1, 4.4), (x + 0.35, -0.1, 5.0), (x + 0.75, -0.5, 4.75), (x + 0.6, -0.6, 4.4)], [0.5, 0.42, 0.32, 0.2, 0.05])) for k, x in enumerate((-1.3, -0.65, 0, 0.65))]
totem("totem_water", wv, [("ball", (s * 1.95, 0.1, 2.4), (0.6, 0.16, 0.85), (0, s * 0.5, 0), S) for s in W], [("tube", O, I, O, SL, ([(s * 0.7, -1.75, 1.5), (s * 1.2, -2.0, 1.2), (s * 1.35, -2.0, 0.6)], [0.1, 0.07, 0.02])) for s in W] + [("torus", (s * 1.75, -0.35, 2.2 - k * 0.42), (0.26, 0.26, 0.26), (P2, 0, s * 0.9), SD, 0.16) for s in W for k in range(2)])
# Cột đá có vòng hoa văn, dây leo quấn quanh
co = [("lathe", O, I, O, S, [(1.25, 0), (1.25, 0.5), (1.0, 0.75), (0.86, 1.1), (0.8, 5), (0.84, 7.2), (1.05, 7.6), (1.3, 7.9), (1.3, 8.4), (0, 8.4)])] + [("lathe", (0, 0, z), I, O, c, [(0.8, 0), (0.97, 0.05), (0.97, 0.35), (0.8, 0.4)]) for z, c in ((1.9, SL), (4.4, AU), (6.3, SL))]
co += ring(8, 0.9, lambda a, x, y: ("box", (x, y, 3.3), (0.1, 0.05, 0.55), (0, 0, a + P2), SD)) + [("tube", O, I, O, MD, ([(math.cos(k * 0.55) * 0.98, math.sin(k * 0.55) * 0.98, k * 0.36) for k in range(22)], 0.07))]
lv = [("ball", (math.cos(k * 0.55) * 1.1, math.sin(k * 0.55) * 1.1, k * 0.36), (0.24, 0.24, 0.07), (0.6, k, 0), MO) for k in range(1, 22)] + moss(8, 1.15, 8.35, 4)
shade(join("column", [hard("co", co, 0, 16), hard("lv", lv, 0, 7)]), dist=0.8, rays=18, grad=(0, 3, 0.65))
# Lò than: "@" là vành báo của lửa
br = [("lathe", O, I, O, SD, [(0.55, 0), (0.55, 0.12), (0.26, 0.24), (0.2, 0.6), (0.34, 0.78), (0.72, 0.95), (0.86, 1.2), (0.78, 1.24), (0.6, 1.08), (0, 1.02)]), ("torus", (0, 0, 1.2), (0.82, 0.82, 0.3), O, "@", 0.09), ("torus", (0, 0, 0.62), (0.2, 0.2, 0.3), O, AU, 0.25)]
br += ring(9, 0.42, lambda a, x, y: ("ico", (x, y, 1.12), (0.17, 0.15, 0.13), (a, a, 0), "#3a2a2c")) + ring(4, 0.18, lambda a, x, y: ("ico", (x, y, 1.18), (0.16, 0.15, 0.14), (0, a, 0), "#5a3430")) + ring(4, 0.78, lambda a, x, y: ("cone", (x, y, 1.42), (0.09, 0.09, 0.26), (0, 0, a), AU), 0.4)
shade(hard("brazier", br, 0, 18), dist=0.35)
# Đài sen: tưới nước vào thì nở sáng
lo = [("lathe", O, I, O, SD, [(0.55, 0), (0.55, 0.12), (0.24, 0.26), (0.2, 0.62), (0.4, 0.8), (0.55, 0.86), (0, 0.9)]), ("ball", (0, 0, 1.02), (0.34, 0.34, 0.2), O, AU)]
lo += [("ball", (x, y, 1.16), (0.4, 0.09, 0.22), (0, -0.75, a), "@") for a, x, y in [(k / 8 * 2 * PI, math.cos(k / 8 * 2 * PI) * 0.62, math.sin(k / 8 * 2 * PI) * 0.62) for k in range(8)]] + [("ball", (x, y, 1.24), (0.34, 0.08, 0.17), (0, -1.05, a), "@l") for a, x, y in [((k + .5) / 7 * 2 * PI, math.cos((k + .5) / 7 * 2 * PI) * 0.4, math.sin((k + .5) / 7 * 2 * PI) * 0.4) for k in range(7)]] + ring(3, 0.6, lambda a, x, y: ("ball", (x, y, 0.16), (0.42, 0.3, 0.05), (0, 0, a), MO))
shade(hard("lotus", lo, 0, 16), dist=0.35)
# Nồi hơi đồng: bếp bên trái, phễu nước bên phải
bo = [("lathe", (0, 0, 0.5), I, O, CU, [(0.5, 0), (1.05, 0.25), (1.25, 0.8), (1.2, 1.3), (0.9, 1.7), (0.4, 1.9), (0.4, 2.0), (0, 2.0)]), ("torus", (0, 0, 1.3), (1.25, 1.25, 0.6), O, AU, 0.07), ("torus", (0, 0, 2.15), (0.98, 0.98, 0.6), O, AU, 0.07), ("lathe", (0, 0, 2.45), I, O, AU, [(0.45, 0), (0.45, 0.1), (0.2, 0.16), (0.2, 0.5), (0.34, 0.62), (0, 0.62)])]
bo += ring(4, 0.85, lambda a, x, y: ("tube", O, I, O, SD, ([(x, y, 0.8), (x * 1.25, y * 1.25, 0.45), (x * 1.3, y * 1.3, 0)], [0.14, 0.12, 0.18])), 0.78) + ring(12, 1.27, lambda a, x, y: ("ball", (x, y, 1.45), (0.06, 0.06, 0.06), O, SL))
bo += [("cyl", (0, -1.24, 1.75), (0.32, 0.32, 0.08), (P2 - .25, 0, 0), "#fff4dc"), ("torus", (0, -1.26, 1.75), (0.32, 0.32, 0.3), (P2 - .25, 0, 0), AU, 0.18), ("box", (0.08, -1.34, 1.82), (0.02, 0.02, 0.15), (0, 0.7, 0), "#d83a2a"), ("tube", O, I, O, CU, ([(1.05, 0, 1.9), (1.6, 0, 2.1), (1.75, 0, 2.7)], [0.16, 0.16, 0.18])), ("cone", (1.75, 0, 2.95), (0.45, 0.45, 0.35), (PI, 0, 0), "#4aa8e8"), ("box", (-1.1, 0, 0.32), (0.6, 0.5, 0.32), O, SD), ("box", (-1.1, -0.51, 0.3), (0.36, 0.02, 0.2), O, "#ff7a2a")]
shade(hard("boiler", bo, 0.03, 20), dist=0.5)
# Khối đá đẩy: mặt trên ở 0, cạnh 2 m, cao 1.5 m; "@" là hoa văn theo màu người đẩy được
cr = [("box", (0, 0, -0.75), (0.96, 0.96, 0.74), O, S), *[("box", (sx * 0.86, sy * 0.86, -0.75), (0.13, 0.13, 0.75), O, SL) for sx in W for sy in W], ("box", (0, 0, -0.03), (0.6, 0.6, 0.05), O, SD), ("lathe", (0, 0, -0.02), (0.42, 0.42, 1), O, "@", [(0.6, 0), (0.6, 0.05), (1, 0.05), (1, 0)])]
for k in range(4):
    a = k * P2; c, s = math.cos(a), math.sin(a)
    cr += [("box", (s * 0.97, -c * 0.97, -0.75), (0.5, 0.03, 0.4), (0, 0, a), SD), ("torus", (s * 1.0, -c * 1.0, -0.75), (0.26, 0.26, 0.3), (P2, 0, a), "@", 0.2), ("ball", (s * 1.0, -c * 1.0, -0.75), (0.1, 0.05, 0.1) if k % 2 == 0 else (0.05, 0.1, 0.1), O, "@")]
shade(hard("block", cr, 0.05, 16), dist=0.3)
# Cửa đền: khung vòm và hai cánh, hoa văn theo màu
dr = [("box", (s * 1.35, 0, 1.4), (0.3, 0.45, 1.4), O, S) for s in W] + [("box", (s * 1.35, -0.02, 0.2), (0.42, 0.55, 0.2), O, SL) for s in W] + [("box", (s * 1.35, -0.02, 2.75), (0.4, 0.52, 0.14), O, SL) for s in W]
dr += [("box", (math.cos(a) * 1.35, 0, 2.85 + math.sin(a) * 1.35), (0.24, 0.42, 0.32), (0, P2 - a, 0), S if k % 2 else SL) for k, a in enumerate([PI * (k + .5) / 7 for k in range(7)])] + [("ball", (0, -0.35, 4.35), (0.34, 0.2, 0.34), O, "@"), ("torus", (0, -0.4, 4.35), (0.42, 0.42, 0.3), (P2, 0, 0), AU, 0.16)]
dr += [("box", (s * 0.53, 0.12, 1.4), (0.51, 0.1, 1.4), O, "@d") for s in W] + [("cyl", (0, 0.12, 2.8), (1.05, 1.05, 0.1), (P2, 0, 0), "@d")] + [("box", (s * 0.53, 0.0, z), (0.36, 0.04, 0.42), O, "@") for s in W for z in (0.75, 1.9)] + [("torus", (s * 0.2, -0.05, 1.4), (0.12, 0.12, 0.2), (P2, 0, 0), AU, 0.25) for s in W] + moss(5, 1.3, 4.1, 2)
shade(hard("door", dr, 0.04, 18), dist=0.5)
# Bụi dương xỉ
fe = []
for i in range(11):
    a = i * 2.4; L = 1.3 + (i % 3) * 0.35; p = [(math.cos(a) * L * t, math.sin(a) * L * t, 0.1 + math.sin(t * 2.5) * (1.1 + (i % 2) * 0.5)) for t in (0, 0.3, 0.6, 0.85, 1.05)]
    fe += [("tube", O, I, O, MD, (p, [0.05, 0.045, 0.035, 0.02, 0.01]))]
    for t in range(1, 5):
        for s in W: q = p[t]; fe.append(("ball", (q[0] + math.cos(a + s * 1.4) * 0.2, q[1] + math.sin(a + s * 1.4) * 0.2, q[2]), (0.3 - t * 0.035, 0.1, 0.03), (0, 0.2, a + s * 1.1), MO if (i + t) % 2 else "#7ab85a"))
shade(hard("fern", fe, 0, 5), dist=0.6, rays=14, grad=(0, 1, 0.55))
export(ROOT + "/games/duo/assets/temple.glb")
