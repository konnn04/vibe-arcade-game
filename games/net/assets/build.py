"""Sân Lưới: vợt, paddle, cầu, bóng, ghế trọng tài, khán giả thú, thùng gỗ và cảnh vật. Vợt chĩa xuống -Z, tay nắm ở gốc, mặt vợt nhìn theo Y."""
exec(open(ROOT + "/tools/blender/kit.py", encoding="utf8").read())
O, I, W = (0, 0, 0), (1, 1, 1), (-1, 1)
DK, GR, CR, WD, WL, GN, GL = "#22242e", "#8a92a4", "#fff4dc", "#7a4a2a", "#b07a44", "#3f8f45", "#62b04c"
def bx(x, y, z, w, d, h, c, rot=O): return ("box", (x, y, z), (w / 2, d / 2, h / 2), rot, c)
def cy(x, y, z, r, h, c, rot=O): return ("cyl", (x, y, z), (r, r, h / 2), rot, c)
def tb(pts, r, c): return ("tube", O, I, O, c, (pts, r))
def mk(n, parts, bevel=0.004, seg=14, dist=0.3, power=0.7, grad=None): return shade(hard(n, parts, bevel, seg), dist=dist, rays=22, power=power, grad=grad)
def ell(cx, cz, rx, rz, n=26): return [(cx + rx * math.cos(k / n * 2 * PI), 0, cz + rz * math.sin(k / n * 2 * PI)) for k in range(n + 1)]
# Vợt cầu lông: cán quấn, thân mảnh, khung bầu, lưới đan
zc, rx, rz = -0.6, 0.118, 0.148; strings = []
for k in range(-5, 6):
    x = k * 0.02; h = rz * math.sqrt(max(0, 1 - (x / rx) ** 2)); strings.append(bx(x, 0, zc, 0.0028, 0.002, h * 2, "#f8f8f0"))
for k in range(-6, 7):
    z = k * 0.022; h = rx * math.sqrt(max(0, 1 - (z / rz) ** 2)); strings.append(bx(0, 0, zc + z, h * 2, 0.002, 0.0028, "#f8f8f0"))
mk("racket", [cy(0, 0, -0.06, 0.017, 0.2, CR), *[("torus", (0, 0, 0.03 - k * 0.024), (0.0172,) * 3, O, "@d", 0.1) for k in range(8)], cy(0, 0, 0.045, 0.021, 0.016, "@"), ("cone", (0, 0, -0.18), (0.017, 0.017, 0.03), (PI, 0, 0), "@d"), cy(0, 0, -0.31, 0.0065, 0.28, DK), tb(ell(0, zc, rx, rz), 0.0085, "@"), bx(0, 0, zc + rz, 0.03, 0.014, 0.02, "@d"), *strings], 0, 12, 0.05, 0.4)
# Paddle: mặt nhám hai màu, viền cao su
mk("paddle", [cy(0, 0, -0.045, 0.019, 0.17, DK), *[("torus", (0, 0, 0.02 - k * 0.024), (0.0195,) * 3, O, GR, 0.09) for k in range(6)], ("soft", (0, 0, -0.29), (0.112, 0.013, 0.155), O, DK), ("soft", (0, 0, -0.29), (0.102, 0.0165, 0.145), O, "@"), ("soft", (0, 0, -0.33), (0.07, 0.0185, 0.06), O, "@l"), bx(0, 0, -0.145, 0.05, 0.022, 0.05, DK)], 0.004, 14, 0.06, 0.5)
# Quả cầu: đầu bần chĩa về -Y (thành +Z trong game), 12 lông xoè
fe = []
for k in range(12):
    a = k / 12 * 2 * PI; c, s = math.cos(a), math.sin(a); fe.append(tb([(c * 0.014, 0.01, s * 0.014), (c * 0.034, 0.075, s * 0.034)], [0.0022, 0.0016], "#e8e4d8")); fe.append(("box", (c * 0.031, 0.062, s * 0.031), (0.0095, 0.02, 0.0012), (0, 0, 0), "#ffffff"))
def feather():
    bm = bmesh.new()
    for k in range(12):
        a = k / 12 * 2 * PI; d = 0.27; q = [(0.02, 0.035), (0.036, 0.085)]
        v = [bm.verts.new((math.cos(a + s * d) * r, y, math.sin(a + s * d) * r)) for r, y in q for s in W]; f = bm.faces.new([v[0], v[1], v[3], v[2]]); g = [bm.verts.new(p.co * 1.0 + Vector((0, 0.0005, 0))) for p in v]; bm.faces.new([g[2], g[3], g[1], g[0]])
    o = link("fe", bm); paint(o, lambda c, _: tuple(lin("#ffffff"))); return o
sh = hard("sh", [("ball", (0, -0.006, 0), (0.0145, 0.016, 0.0145), O, "#fff2d8"), ("cyl", (0, 0.007, 0), (0.0148, 0.0148, 0.004), (P2, 0, 0), "@"), *[f for f in fe if f[0] == "tube"], ("torus", (0, 0.045, 0), (0.0235,) * 3, (P2, 0, 0), "@d", 0.05)], 0, 8); join("shuttle", [sh, feather()])
# Bóng pickleball: nhựa vàng chanh, lỗ tối rải đều
hol = []
for k in range(26):
    z = 1 - (k + 0.5) / 13; a = k * 2.39996; r = math.sqrt(1 - z * z); d = Vector((math.cos(a) * r, math.sin(a) * r, z)); hol.append(("cyl", tuple(d * 0.0985), (0.0135, 0.0135, 0.003), tuple(d.to_track_quat("Z", "Y").to_euler()), "#6d7a12"))
hard("pball", [("ball", O, (0.1,) * 3, O, "#e8f03a"), *hol], 0, 12)
# Bóng chuyền: sáu mặt, mỗi mặt ba dải, có đường chỉ
def vball():
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=0.1); o = link("vball", bm); P = ["#ff7a50", "#fff6e4", "#1f9c9c"]
    def col(c, _):
        v = [abs(q) for q in c]; m = max(range(3), key=lambda i: v[i]); u = c[(m + 1) % 3] / v[m]; w = c[(m + 2) % 3] / v[m]; b = 0 if u < -0.34 else 2 if u > 0.34 else 1; e = min(abs(abs(u) - 0.34), 1 - abs(u), 1 - abs(w)); k = 0.62 if e < 0.05 else 1; q = lin(P[b]); return (q[0] * k, q[1] * k, q[2] * k, 1)
    paint(o, col); [setattr(p, "use_smooth", True) for p in o.data.polygons]
vball()
# Ghế trọng tài cao
mk("chair", [*[tb([(sx * 0.5, sy * 0.45, 0), (sx * 0.32, sy * 0.3, 1.5)], 0.035, "#f4f0e6") for sx in W for sy in W], *[bx(0, -0.45 + k * 0.045, 0.3 + k * 0.36, 0.86 - k * 0.09, 0.07, 0.045, "@") for k in range(4)], bx(0, 0, 1.52, 0.78, 0.74, 0.07, WL), bx(0, 0.36, 1.95, 0.78, 0.06, 0.7, "@"), *[bx(s * 0.4, 0, 1.78, 0.06, 0.6, 0.05, "#f4f0e6") for s in W]], 0.01, 10, 0.5)
# Khán giả: bốn kiểu tai, màu ăn theo người xem
def fan(n, ears): shade(hard(n, [("ball", (0, 0, 0.36), (0.21, 0.17, 0.3), O, "@"), ("ball", (0, -0.02, 0.84), (0.27, 0.25, 0.25), O, "@"), ("ball", (0, -0.2, 0.77), (0.13, 0.09, 0.085), O, CR), ("ball", (0, -0.285, 0.8), (0.032, 0.02, 0.024), O, DK), *[("ball", (s * 0.1, -0.235, 0.9), (0.03, 0.022, 0.045), O, DK) for s in W], *[("ball", (s * 0.25, -0.06, 0.52), (0.07, 0.07, 0.17), (0, s * -0.9, 0), "@") for s in W], *ears], 0, 9), dist=0.25, rays=12, power=0.6)
fan("fan0", [("cone", (s * 0.17, 0, 1.08), (0.085, 0.05, 0.12), (0, s * 0.3, 0), "@") for s in W]); fan("fan1", [("ball", (s * 0.2, 0, 1.04), (0.09, 0.05, 0.09), O, "@d") for s in W]); fan("fan2", [("ball", (s * 0.09, 0, 1.23), (0.055, 0.04, 0.2), (0, s * 0.15, 0), "@") for s in W]); fan("fan3", [("ball", (s * 0.31, 0.02, 0.86), (0.13, 0.04, 0.17), (0, s * 0.2, 0), "@d") for s in W])
# Thùng gỗ để đập
mk("crate", [bx(0, 0, 0.4, 0.74, 0.74, 0.74, WL), *[bx(sx * 0.37, sy * 0.37, 0.4, 0.09, 0.09, 0.8, WD) for sx in W for sy in W], *[bx(0, s * 0.385, z, 0.8, 0.04, 0.09, WD) for s in W for z in (0.06, 0.74)], *[bx(s * 0.385, 0, z, 0.04, 0.8, 0.09, WD) for s in W for z in (0.06, 0.74)], *[bx(0, s * 0.385, 0.4, 0.95, 0.03, 0.08, WD, (0, 0.74, 0)) for s in W], *[("torus", (0, 0, 0.79), (r,) * 3, O, c, 0.2) for r, c in ((0.26, "@"), (0.14, CR))], cy(0, 0, 0.78, 0.07, 0.03, "@")], 0.008, 14, 0.3)
# Mái đình cong: thềm, cột son, hai tầng mái ngói đao cong
def roof(z, w, d, h, c):
    bm = bmesh.new(); n = 14; rows = []
    for j in range(5):
        v = j / 4; row = []
        for i in range(n + 1):
            u = i / n * 2 - 1; e = abs(u) ** 5 * (1 - v) ** 2 * 0.9; row.append(((u * (w * (1 - v * 0.28))), d * (1 - v), z + h * (v ** 0.75) + e))
        rows.append(row)
    for s in W:
        G = [[bm.verts.new((x, y * -s, zz)) for x, y, zz in r] for r in rows]; H = [[bm.verts.new((x, y * -s, zz - 0.14)) for x, y, zz in r] for r in rows]
        for j in range(4):
            for i in range(n):
                q = [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]]; bm.faces.new(q if s > 0 else q[::-1]); q = [H[j][i], H[j][i + 1], H[j + 1][i + 1], H[j + 1][i]]; bm.faces.new(q[::-1] if s > 0 else q)
        for i in range(n): q = [H[0][i], H[0][i + 1], G[0][i + 1], G[0][i]]; bm.faces.new(q if s > 0 else q[::-1])
    for s in W:
        p = [bm.verts.new((s * w * (1 - v * 0.28), y * d * (1 - v), z + h * v ** 0.75 + 0.9 * (1 - v) ** 2)) for v, y in ((0, -1), (0.5, -1), (1, 0), (0.5, 1), (0, 1))]; bm.faces.new(p if s > 0 else p[::-1])
    o = link("roof", bm); cc = lin(c); paint(o, lambda q, _: tuple(Vector((cc[0], cc[1], cc[2])) * (0.8 + 0.28 * (math.sin(q.x * 9) > 0))) + (1,)); return o
RD, TL = "#a8322a", "#b8573a"
base = hard("db", [bx(0, 0, 0.3, 13, 7, 0.6, "#b8a890"), bx(0, -3.9, 0.15, 4, 1, 0.3, "#c8baa0"), *[cy(x, y, 2.2, 0.2, 3.4, RD) for x in (-5.4, -3.3, -1.2, 1.2, 3.3, 5.4) for y in (-2.7, 2.7)], bx(0, 1.4, 2.1, 11.4, 0.2, 3.1, "#7a3a24"), *[bx(x, 1.26, 1.9, 1.7, 0.12, 2.4, "#c8843a") for x in (-4.3, -2.2, 0, 2.2, 4.3)], bx(0, -2.7, 3.75, 12, 0.24, 0.34, "#8a2a22"), bx(0, -2.86, 3.3, 3, 0.08, 0.7, "#d8a83a"), *[("ball", (x, -2.95, 2.75), (0.24, 0.24, 0.3), O, "#ff5a3a") for x in (-4.3, -2.2, 2.2, 4.3)], ("ball", (0, 0, 7.75), (0.42, 0.2, 0.42), O, "#f0c040"), *[tb([(s * 0.6, 0, 7.4), (s * 1.6, 0, 7.75), (s * 2.6, 0, 7.45), (s * 3.6, 0, 7.8), (s * 4.1, 0, 8.3)], [0.2, 0.18, 0.15, 0.1, 0.03], "#d8a83a") for s in W]], 0.03, 10)
shade(join("dinh", [base, roof(3.9, 7.8, 4.6, 1.9, TL), roof(5.6, 5.8, 2.9, 1.8, TL)]), dist=1.6, rays=18, power=0.7)
# Tháp gạch cổ ven biển
tw = [bx(0, 0, 0.6, 5, 5, 1.2, "#a8583a")]
for i, (w, h, z) in enumerate(((3.9, 4.2, 1.2), (3.1, 1.7, 5.6), (2.4, 1.4, 7.5), (1.7, 1.1, 9.1))):
    tw += [bx(0, 0, z + h / 2, w, w, h, "#b8684a"), bx(0, 0, z + h + 0.1, w + 0.45, w + 0.45, 0.22, "#8f4632")] + [bx(sx * w * 0.33, -w / 2 - 0.05, z + h / 2, 0.3, 0.16, h, "#9c5038") for sx in W] + [("cone", (sx * w * 0.45, sy * w * 0.45, z + h + 0.55), (0.22, 0.22, 0.42), O, "#a8583a") for sx in W for sy in W]
tw += [bx(0, -2.2, 2.4, 1.5, 0.9, 2.6, "#9c5038"), bx(0, -2.68, 2.2, 0.9, 0.1, 2, "#3a2420"), ("cone", (0, -2.2, 4.1), (0.95, 0.6, 0.75), O, "#9c5038"), ("cone", (0, 0, 11.1), (0.6, 0.6, 1), O, "#a8583a")]
mk("tower", tw, 0.03, 8, 1.2)
# Dừa: thân cong, tàu lá có gân
def fronds(n, cz, L, cols, cx=0):
    bm = bmesh.new(); lay = []
    for k in range(n):
        a = k / n * 2 * PI + (k % 2) * 0.2; up = 0.5 + 0.35 * ((k * 7) % 5) / 5; ca, sa = math.cos(a), math.sin(a); prev = None
        for i in range(7):
            t = i / 6; r = L * t * (1 - 0.12 * t); z = cz + math.sin(up) * L * t * 0.9 - L * 0.95 * t * t; w = 0.34 * math.sin(min(1, t * 1.15 + 0.08) * PI) ** 0.7 + 0.015; c = Vector((cx + ca * r, sa * r, z)); s = Vector((-sa, ca, 0)) * w; row = [bm.verts.new(c - s - Vector((0, 0, w * 0.55))), bm.verts.new(c), bm.verts.new(c + s - Vector((0, 0, w * 0.55)))]
            if prev:
                for q in range(2): bm.faces.new([prev[q], prev[q + 1], row[q + 1], row[q]]); 
            prev = row
    g = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:]); bmesh.ops.reverse_faces(bm, faces=[f for f in g["geom"] if isinstance(f, bmesh.types.BMFace)]); o = link("fr", bm); A, B = lin(cols[0]), lin(cols[1]); paint(o, lambda c, _: tuple(A.lerp(B, max(0, min(1, 0.5 + noise.noise(c * 1.7) * 0.9))))); return o
tr = hard("tr", [tb([(0, 0, 0), (0.1, 0, 1.6), (0.35, 0, 3.4), (0.8, 0, 5.4)], [0.24, 0.17, 0.14, 0.12], "#a8804e"), *[("torus", (0.1 + 0.05 * k * k * 0.12, 0, 0.7 + k * 0.62), (0.175 - k * 0.006,) * 3, O, "#8a6238", 0.16) for k in range(7)], *[("ball", (0.8 + math.cos(a) * 0.2, math.sin(a) * 0.2, 5.2), (0.14, 0.14, 0.16), O, "#7a9a3a") for a in (0.3, 2.3, 4.4)]], 0, 9); shade(join("palm", [tr, fronds(11, 5.45, 2.7, ("#2f7f3c", "#6fb84a"), 0.8)]), dist=0.8, rays=12, power=0.5)
# Cây bóng mát và cây đa có rễ
shade(join("tree", [hard("t0", [tb([(0, 0, 0), (0.05, 0, 1.3), (-0.1, 0.05, 2.6)], [0.3, 0.2, 0.16], "#7a5636"), tb([(0, 0, 1.5), (0.7, 0, 2.5)], [0.13, 0.07], "#7a5636")], 0, 8), flesh("t1", [("ball", (0, 0, 3.6), (1.5, 1.4, 1.1), O, GN), ("ball", (0.95, 0.1, 3.0), (0.9, 0.9, 0.7), O, GL), ("ball", (-0.9, -0.2, 3.1), (0.95, 0.9, 0.75), O, GN), ("ball", (0.1, 0.1, 4.4), (0.95, 0.9, 0.7), O, GL)], 0.16, 620, 0.16, 0.3, 2)]), dist=1.1, rays=14, power=0.7)
shade(join("banyan", [hard("b0", [tb([(0, 0, 0), (0, 0, 2.4), (0.2, 0, 4)], [0.95, 0.6, 0.45], "#6a4e38"), *[tb([(math.cos(a) * 1.5, math.sin(a) * 1.5, 0), (math.cos(a) * 0.7, math.sin(a) * 0.7, 0.7), (math.cos(a) * 0.4, math.sin(a) * 0.4, 2)], [0.12, 0.2, 0.16], "#6a4e38") for a in (0.2, 1.4, 2.5, 3.7, 4.9)], *[tb([(x, y, 3.6), (x * 1.04, y, 0.1)], 0.045, "#8a6a4c") for x, y in ((1.7, 0.4), (-1.9, -0.2), (1.2, -1.3), (-1.1, 1.2), (2.3, -0.5))]], 0, 8), flesh("b1", [("ball", (0, 0, 5), (3.4, 3, 1.5), O, GN), ("ball", (2.2, 0.4, 4.4), (1.7, 1.6, 1.1), O, GL), ("ball", (-2.3, -0.3, 4.5), (1.8, 1.7, 1.1), O, GN), ("ball", (0.3, -0.4, 6), (2.1, 2, 1.1), O, GL)], 0.26, 900, 0.22, 0.3, 2)]), dist=1.8, rays=14, power=0.75)
# Bồn nước sân thượng, thuyền thúng, ghế đá, loa, cúp
mk("tank", [*[bx(sx * 0.6, sy * 0.6, 0.6, 0.12, 0.12, 1.2, GR) for sx in W for sy in W], bx(0, 0, 1.22, 1.5, 1.5, 0.08, GR), ("lathe", (0, 0, 1.28), I, O, "#c8d4dc", [(0, 0), (0.75, 0), (0.8, 0.1), (0.8, 1.5), (0.62, 1.8), (0.2, 1.88), (0.2, 2), (0, 2)]), *[("torus", (0, 0, 1.6 + k * 0.42), (0.8,) * 3, O, "#9fb0bc", 0.035) for k in range(3)], tb([(0.7, 0, 1.45), (1.05, 0, 1.4), (1.05, 0, 0)], 0.05, "#7a8a96")], 0.01, 20, 0.7)
mk("basket", [("lathe", O, I, O, "#a87a3a", [(0, 0), (0.7, 0.05), (1.1, 0.3), (1.2, 0.6), (1.12, 0.62), (1, 0.34), (0.6, 0.12), (0, 0.1)]), ("torus", (0, 0, 0.6), (1.16,) * 3, O, "#7a5224", 0.06), bx(0, 0, 0.42, 2, 0.24, 0.06, WL), tb([(-0.6, 0.5, 0.5), (1.4, 0.9, 0.85)], 0.03, WD)], 0.01, 20, 0.5)
mk("bench", [bx(0, 0, 0.45, 1.7, 0.45, 0.09, "#c8c4b8"), *[bx(s * 0.6, 0, 0.21, 0.2, 0.4, 0.42, "#a8a498") for s in W], bx(0, 0.2, 0.78, 1.7, 0.08, 0.42, "#c8c4b8")], 0.02, 8, 0.4)
mk("cup", [("lathe", O, I, O, "#ffcf3a", [(0, 0.12), (0.12, 0.12), (0.05, 0.2), (0.045, 0.34), (0.1, 0.4), (0.21, 0.55), (0.25, 0.85), (0.22, 0.86), (0.18, 0.58), (0, 0.46)]), *[tb([(s * 0.23, 0, 0.78), (s * 0.4, 0, 0.76), (s * 0.38, 0, 0.58), (s * 0.18, 0, 0.5)], 0.024, "#ffcf3a") for s in W], bx(0, 0, 0.06, 0.34, 0.34, 0.13, "#6a2a2a"), bx(0, -0.172, 0.06, 0.2, 0.01, 0.07, "#ffcf3a")], 0.01, 20, 0.3)
export(ROOT + "/games/net/assets/net.glb")
