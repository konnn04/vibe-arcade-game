"""Cây cỏ chibi trên đảo: tán bông mềm, mỗi loại vài dáng. Tên kết thúc bằng _x là bản nhẹ để nhìn từ xa."""
exec(open(ROOT + "/tools/blender/kit.py", encoding="utf8").read())
O, I = (0, 0, 0), (1, 1, 1)
R = random.Random(11)
def tb(c, r, *p): return ("tube", O, I, O, c, (list(p), r))
def hx(c): return lin(c)
def mix(a, b, k): return a * (1 - k) + b * k
def puff(name, blobs, cols, tris, leaves=0, spots=None, squash=0.62):
    """Tán lá: hàn các khối tròn cho mềm, tô sáng dần lên đỉnh, rắc cụm lá nhỏ trên mặt cho có chiều sâu."""
    lo = min(at[2] - s[2] for at, s in blobs); hi = max(at[2] + s[2] for at, s in blobs); size = max(max(s) for _, s in blobs)
    o = flesh(name + "_c", [("ball", at, s, O, cols[1]) for at, s in blobs], size * 0.1, tris, size * 0.05, 0, 3)
    a, b, c = (hx(q) for q in cols)
    def col(p, n):
        k = min(1, max(0, (p.z - lo) / (hi - lo) * 0.7 + n.z * 0.32 + noise.noise(p * (2.2 / size)) * 0.16)); q = mix(a, b, k * 2) if k < 0.5 else mix(b, c, k * 2 - 1)
        return (q[0], q[1], q[2], 1)
    paint(o, col); objs = [o]
    if leaves:
        vs = [v for v in o.data.vertices if v.normal.z > -0.35]; R.shuffle(vs); parts = []
        for i, v in enumerate(vs[:leaves]):
            k = min(1, max(0, (v.co.z - lo) / (hi - lo))); s = size * (0.1 + R.random() * 0.07); e = v.normal.to_track_quat("Z", "Y").to_euler()
            c1 = (spots[i % len(spots)] if spots and (i % 3 or len(spots) > 2) else (cols[2] if k > 0.35 else cols[1]))
            parts.append(("ico", tuple(v.co + v.normal * s * 0.12), (s, s * 0.8, s * squash * 0.6), tuple(e), c1, 1))
        h = hard(name + "_l", parts, 0, 6, 3.2); objs.append(h)
    return objs
def bark(name, parts, seg): return [hard(name + "_t", parts, 0, seg, 1.2)]
def tree(name, trunk, blobs, cols, tris=700, leaves=42, spots=None, dist=0.9):
    for x in (0, 1):
        objs = (bark(name, trunk, 5 if x else 9) if trunk else []) + puff(name, blobs, cols, 190 if x else tris, 0 if x else leaves, spots)
        shade(join(name + ("_x" if x else ""), objs[::-1]), dist=dist, rays=14, power=0.55)
        if x and spots:
            # Từ xa vẫn thấy hoa: nhuộm vài mảng
            at = bpy.data.objects[name + "_x"].data; ca = at.color_attributes["Col"]; s = hx(spots[0])
            for i, v in enumerate(at.vertices):
                if v.normal.z > -0.2 and noise.noise(v.co * 2.6) > -0.12 and v.co.z > min(p[0][2] for p in blobs) - 0.4: ca.data[i].color = (s[0] * 0.95, s[1] * 0.95, s[2] * 0.95, 1)
# Bàng, sồi: tán tròn xếp tầng
GR = ("#3f8a45", "#69b651", "#a6d866"); G2 = ("#4a9440", "#82c04a", "#c3e06a"); G3 = ("#2f7d50", "#54ab62", "#8fd486")
tree("bang0", [tb("#8a6547", [0.4, 0.27, 0.22, 0.13], (0, 0, -0.1), (0.05, 0, 0.8), (0, 0.05, 1.8), (0, 0, 3)), tb("#8a6547", [0.13, 0.07], (0, 0, 1.6), (0.9, 0.1, 2.7)), tb("#8a6547", [0.12, 0.07], (0, 0, 1.8), (-0.85, 0.2, 2.8))], [((0, 0, 3.7), (1.55, 1.5, 1.3)), ((1.15, 0.2, 3.1), (1.0, 1.0, 0.85)), ((-1.1, 0.35, 3.15), (1.05, 1.0, 0.85)), ((0.1, -1.05, 3.0), (1.0, 0.95, 0.8)), ((0.2, 0.2, 4.7), (0.95, 0.95, 0.75))], GR)
tree("bang1", [tb("#7d5c44", [0.44, 0.3, 0.25, 0.2], (0, 0, -0.1), (-0.05, 0, 0.7), (0.05, 0, 1.5), (0.02, 0, 2.6))], [((0, 0, 2.75), (1.9, 1.85, 0.85)), ((0.25, 0, 3.8), (1.4, 1.35, 0.75)), ((-0.1, 0.1, 4.65), (0.85, 0.85, 0.62))], G2)
tree("bang2", [tb("#8f6a4a", [0.34, 0.23, 0.17, 0.1], (0, 0, -0.1), (0.1, 0, 0.8), (-0.12, 0, 1.9), (0.1, 0, 3.2))], [((0, 0, 3.6), (1.3, 1.3, 1.75)), ((0.55, 0.3, 2.7), (0.85, 0.85, 0.75)), ((-0.5, -0.3, 2.95), (0.9, 0.9, 0.8))], G3)
# Phượng: tán dù phủ hoa đỏ cam
FL = ("#ff5a3c", "#ff7d4a", "#ff4538", "#ffb04a")
tree("phuong0", [tb("#93755a", [0.36, 0.24, 0.19, 0.12], (0, 0, -0.1), (0, 0, 0.9), (0.1, 0, 1.7), (0.7, 0.1, 2.9)), tb("#93755a", [0.17, 0.1], (0.08, 0, 1.6), (-0.9, 0.2, 2.9)), tb("#93755a", [0.14, 0.08], (0.08, 0, 1.5), (0, -0.9, 2.8))], [((0, 0, 3.35), (1.7, 1.7, 0.72)), ((1.25, 0.2, 3.1), (1.05, 1.0, 0.55)), ((-1.3, 0.3, 3.15), (1.05, 1.0, 0.55)), ((0.1, -1.3, 3.05), (1.0, 1.0, 0.5)), ((0, 1.25, 3.1), (1, 1, 0.52))], ("#4f8f3d", "#7ab04a", "#e8663c"), 720, 95, FL)
tree("phuong1", [tb("#8a6d55", [0.32, 0.22, 0.17, 0.1], (0, 0, -0.1), (-0.15, 0, 0.9), (0.2, 0, 2.0), (0, 0, 3.0))], [((0.2, 0, 3.4), (1.45, 1.4, 0.95)), ((-0.95, 0.35, 3.0), (0.9, 0.9, 0.65)), ((0.9, -0.6, 2.9), (0.85, 0.85, 0.6))], ("#4f8f3d", "#7ab04a", "#e8663c"), 640, 80, FL)
# Hoa đào, mai: cây nhỏ trước sân
tree("dao0", [tb("#6e4c3e", [0.22, 0.15, 0.1, 0.06], (0, 0, -0.1), (0.15, 0, 0.7), (-0.1, 0, 1.4), (0.3, 0, 2.2)), tb("#6e4c3e", [0.09, 0.05], (0, 0, 1.1), (-0.7, 0.1, 1.9))], [((0.1, 0, 2.35), (0.95, 0.9, 0.72)), ((-0.7, 0.1, 2.05), (0.6, 0.6, 0.48)), ((0.7, -0.2, 1.95), (0.55, 0.55, 0.42))], ("#d9688e", "#f795b4", "#ffd0dd"), 520, 60, ("#ffe3ea", "#ff9dbb", "#f7789f"))
tree("dao1", [tb("#6e5040", [0.2, 0.14, 0.09, 0.05], (0, 0, -0.1), (-0.12, 0, 0.7), (0.1, 0, 1.3), (0, 0, 2.1))], [((0, 0, 2.2), (0.85, 0.85, 0.75)), ((0.5, 0.3, 1.8), (0.5, 0.5, 0.42)), ((-0.5, -0.25, 1.85), (0.52, 0.5, 0.42))], ("#d99a22", "#f5c43a", "#ffe98a"), 480, 55, ("#fff0a0", "#ffcf3a", "#f0ae2a"))
# Thông: tầng chóp bo tròn, rủ mép
def pine(name, h, r, n, cols, lean=0):
    for x in (0, 1):
        seg = 8 if x else 14; p = [tb("#75513c", [0.27, 0.17, 0.1], (0, 0, -0.1), (0, 0, h * 0.35), (lean, 0, h * 0.8))]; m = max(3, n - 1) if x else n
        for k in range(m):
            t = k / (m - 1); z = h * (0.2 + 0.62 * t); q = r * (1 - t * 0.72); d = h * 0.34 * (1 - t * 0.25)
            p.append(("lathe", (lean * t, 0, z), (q, q, d), (0.05 * math.sin(k * 2), 0.05 * math.cos(k * 3), k), cols[min(2, int(t * 2.99))], [(0, 0.12), (0.5, 0.05), (0.9, -0.06), (1, 0.0), (0.94, 0.12), (0.66, 0.38), (0.34, 0.72), (0.1, 0.96), (0, 1)] if not x else [(0, 0.1), (1, 0), (0.6, 0.42), (0, 1)]))
        o = hard(name + ("_x" if x else ""), p, 0, seg, 3.2)
        # Mép lá gợn sóng
        for v in o.data.vertices:
            l = math.hypot(v.co.x, v.co.y)
            if l > 0.35: a = math.atan2(v.co.y, v.co.x); v.co.z -= 0.09 * math.sin(a * 7 + v.co.z * 3); v.co.x *= 1 + 0.05 * math.sin(a * 7); v.co.y *= 1 + 0.05 * math.sin(a * 7)
        shade(o, dist=0.7, rays=14, power=0.7)
pine("thong0", 5.6, 1.5, 5, ("#2f7a55", "#3f9361", "#62b377")); pine("thong1", 4.4, 1.55, 4, ("#357f4c", "#4b9c56", "#7abf68")); pine("thong2", 6.6, 1.3, 6, ("#2a6f58", "#378566", "#58a884"), 0.15)
# Dừa: thân cong có khấc, tàu lá rủ, chùm trái
def palm(name, pts, rad, n, L, c, nut="#8a5a34"):
    top = Vector(pts[-1])
    for x in (0, 1):
        p = [tb("#a98a62", [rad * (1.5 if i == 0 else 1 - 0.12 * i) for i in range(len(pts))], *pts)]
        if not x:
            for i in range(1, 11):
                t = i / 11 * (len(pts) - 1); j = int(t); a = Vector(pts[j]).lerp(Vector(pts[j + 1]), t - j); p.append(("torus", tuple(a), (rad * (1.08 - 0.1 * t),) * 3, (0, 0.12, 0), "#8a6d4a", 0.14))
            p += [("ball", (top.x + math.cos(k * 2.1) * 0.24, top.y + math.sin(k * 2.1) * 0.24, top.z - 0.16 - (k % 2) * 0.12), (0.17, 0.17, 0.19), O, nut if k % 2 else "#a8b84a") for k in range(5)]
        trunk = hard(name + "_t", p, 0, 6 if x else 9, 1.0)
        bm = bmesh.new(); cols = []; N = n - 2 if x else n; S = 3 if x else 7
        for k in range(N):
            a = k / N * 2 * PI + (k % 2) * 0.2; up = 0.55 + (k % 3) * 0.3; l = L * (0.9 + (k % 3) * 0.1); prev = None
            for i in range(S + 1):
                t = i / S; r = l * t; z = up * math.sin(t * 2.2) * 0.95 - t * t * l * 0.42; w = (0.12 + 0.5 * math.sin(min(1, t * 1.25 + 0.12) * PI)) * L * 0.2 * (0.86 if i % 2 and not x else 1)
                if i == S: w = 0.02
                d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-math.sin(a), math.cos(a), 0)); m = top + d * r + Vector((0, 0, z + 0.08)); dip = Vector((0, 0, -w * 0.5))
                q = [bm.verts.new(m + s * w + dip), bm.verts.new(m), bm.verts.new(m - s * w + dip)]
                if prev:
                    for j in (0, 1): bm.faces.new([prev[j], q[j], q[j + 1], prev[j + 1]])
                prev = q
        # Hai mặt lá: nhân đôi và lật
        g = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:]); fs = [f for f in g["geom"] if isinstance(f, bmesh.types.BMFace)]; bmesh.ops.reverse_faces(bm, faces=fs)
        for v in {v for f in fs for v in f.verts}: v.co.z -= 0.025
        o = link(name + "_l", bm); A, B = hx(c[0]), hx(c[1])
        def col(q, nn): k = min(1, (Vector((q.x, q.y, 0)) - Vector((top.x, top.y, 0))).length / L); u = mix(A, B, k * 0.9 + 0.1 * math.sin(q.x * 9 + q.y * 7)); return (u[0], u[1], u[2], 1)
        paint(o, col)
        for f in o.data.polygons: f.use_smooth = True
        shade(join(name + ("_x" if x else ""), [trunk, o]), dist=0.5, rays=10, power=0.4)
palm("dua0", [(0, 0, -0.1), (0.12, 0, 1.4), (0.42, 0, 2.9), (0.95, 0, 4.4)], 0.2, 11, 2.3, ("#4a9a3e", "#9ad45a")); palm("dua1", [(0, 0, -0.1), (-0.05, 0.05, 1.5), (0.05, 0.1, 3.2), (0.0, 0.2, 5.2)], 0.19, 10, 2.1, ("#3f9048", "#86cc62")); palm("dua2", [(0, 0, -0.1), (0.35, 0.1, 0.9), (0.95, 0.15, 1.8), (1.3, 0.1, 3.0)], 0.23, 10, 2.4, ("#58a23c", "#b2da5c"))
# Chuối: bẹ dày, tàu lá rộng, buồng chuối
def banana(name, n, h, L, turn):
    for x in (0, 1):
        p = [tb("#a8bd6a", [0.24, 0.19, 0.12], (0, 0, -0.1), (0.04, 0, h * 0.55), (0, 0.04, h))]
        for k in range(n):
            a = k * 2.4 + turn; d = (math.cos(a), math.sin(a)); z = h - 0.1 + (k % 3) * 0.12; U = 0.75 + (k % 2) * 0.3; w = 0.36
            pts = [(d[0] * L * t, d[1] * L * t, z + U * math.sin(t * 2.1) - t * t * 0.62 * L * 0.5) for t in ((0, 0.45, 1) if x else (0, 0.2, 0.45, 0.72, 1))]
            c = ("#5fae42", "#7cc650", "#4f9c3e")[k % 3]
            for i in range(len(pts) - 1):
                A, B = Vector(pts[i]), Vector(pts[i + 1]); M = (A + B) / 2; e = (B - A); q = e.to_track_quat("Y", "Z").to_euler(); wd = w * (0.55, 1, 1, 0.62)[i] if not x else w * (0.8, 0.8)[i]
                p.append(("ball" if not x else "box", tuple(M), (wd, e.length * 0.62, 0.03), tuple(q), c))
            if not x: p.append(tb("#cfe08a", 0.026, *[(q[0], q[1], q[2] + 0.03) for q in pts]))
        if not x: p += [tb("#7a8a3a", 0.035, (0, 0, h), (0.3, 0.1, h + 0.1), (0.42, 0.14, h - 0.5))] + [("ball", (0.42 + math.cos(k * 1.3) * 0.1, 0.14 + math.sin(k * 1.3) * 0.1, h - 0.2 - k * 0.045), (0.045, 0.045, 0.1), (0.5, 0, k * 1.3), "#ffd84a") for k in range(9)] + [("ball", (0.43, 0.14, h - 0.72), (0.08, 0.08, 0.14), O, "#a83a5a")]
        shade(hard(name + ("_x" if x else ""), p, 0, 6 if x else 8, 1.4), dist=0.5, rays=12, power=0.6)
banana("chuoi0", 8, 1.9, 1.7, 0); banana("chuoi1", 7, 1.45, 1.5, 1)
# Tre: bụi thân đốt, ngọn cong, lá túm
def bamboo(name, n):
    for x in (0, 1):
        p = []; leaf = []
        for k in range(n - 3 if x else n):
            a = k * 2.4; r = 0.12 + 0.34 * math.sqrt(k / n); h = 3.6 + (k * 37 % 10) * 0.16; b = 0.5 + (k % 3) * 0.3; c = ("#a9b94e", "#8fae46", "#c2c25c")[k % 3]
            f = lambda t: (math.cos(a) * (r + b * t * t), math.sin(a) * (r + b * t * t), h * t - 0.1 - t ** 4 * 0.5)
            p.append(tb(c, [0.06, 0.055, 0.045, 0.02], *[f(t) for t in (0, 0.35, 0.7, 1)]))
            if not x: p += [("torus", f(j / 7), (0.056,) * 3, O, "#74883a", 0.2) for j in range(1, 6)]
            for j in range(2 if x else 5):
                t = 0.52 + j * (0.24 if x else 0.11); q = f(min(1, t)); s = 0.34 if x else 0.25
                leaf.append(("ico", (q[0] + math.cos(j * 2.2 + k) * 0.18, q[1] + math.sin(j * 2.2 + k) * 0.18, q[2]), (s * 1.3, s, s * 0.62), (0, 0.4, j * 2.2 + k), ("#6fb24a", "#8ac75a", "#589c42")[(j + k) % 3], 1))
        shade(hard(name + ("_x" if x else ""), p + leaf, 0, 6, 1.6), dist=0.5, rays=12, power=0.6)
bamboo("tre0", 9); bamboo("tre1", 7)
# Bụi thấp: bụi tròn có hoa, dương xỉ, đá phủ rêu, nấm
def bush(name, cols, spots, k): 
    b = [((0, 0, 0.32), (0.6, 0.55, 0.45)), ((0.48, 0.1, 0.24), (0.4, 0.38, 0.33)), ((-0.42, 0.2, 0.26), (0.42, 0.4, 0.34)), ((0.05, -0.42, 0.22), (0.38, 0.36, 0.3))][:k]
    shade(join(name, puff(name, b, cols, 260, 26, spots)), dist=0.4, rays=12, power=0.5)
bush("bui0", GR, ("#ffd9e6", "#ff9cbc", "#fff4f0", "#8fcf5e"), 4); bush("bui1", G2, ("#ffe27a", "#fff3c0", "#b8dc62", "#b8dc62"), 3); bush("bui2", G3, None, 4)
def blades(name, n, h, cols, flowers=(), spread=0.42, wide=0.05):
    bm = bmesh.new(); tone = []
    for i in range(n):
        a = i * 2.39996; r = spread * math.sqrt((i + 0.5) / n); x, y = math.cos(a) * r, math.sin(a) * r; l = h * (0.65 + 0.5 * ((i * 53) % 17) / 17); d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0)); b = 0.18 + r * 0.7
        p0 = Vector((x, y, -0.03)); p1 = p0 + d * b * l * 0.35 + Vector((0, 0, l * 0.62)); p2 = p0 + d * b * l * 1.1 + Vector((0, 0, l))
        v = [bm.verts.new(p0 - s * wide), bm.verts.new(p0 + s * wide), bm.verts.new(p1 + s * wide * 0.72), bm.verts.new(p1 - s * wide * 0.72), bm.verts.new(p2)]
        bm.faces.new([v[0], v[1], v[2], v[3]]); bm.faces.new([v[3], v[2], v[4]])
    o = link(name + "_g", bm); A, B, C = (hx(c) for c in cols)
    def col(q, nn): k = max(0, min(1, q.z / h)); u = mix(A, B, k * 1.6) if k < 0.62 else mix(B, C, (k - 0.62) * 2.6); return (u[0], u[1], u[2], 1)
    paint(o, col); m = o.data
    # Pháp tuyến hướng lên để cỏ ăn sáng đều với mặt đất
    objs = [o]
    if flowers:
        p = []
        for i, c in enumerate(flowers):
            a = i * 2.3 + 0.4; r = 0.14 + 0.1 * (i % 3); x, y, z = math.cos(a) * r, math.sin(a) * r, h * (0.95 + (i % 3) * 0.16); p.append(tb("#6fae48", 0.012, (x, y, 0), (x, y, z)))
            p += [("ico", (x + math.cos(j * 1.2566) * 0.055, y + math.sin(j * 1.2566) * 0.055, z), (0.045, 0.045, 0.018), O, c, 1) for j in range(5)] + [("ico", (x, y, z + 0.012), (0.032, 0.032, 0.026), O, "#ffcf3a", 1)]
        objs.append(hard(name + "_f", p, 0, 4, 2))
    o = join(name, objs); o.data.materials.clear(); o.data.materials.append(MAT)
LC = ("#4d9440", "#79bb4c", "#b9de6c")
blades("co0", 16, 0.36, LC); blades("co1", 12, 0.5, ("#4d9440", "#83c052", "#d2e27c"), (), 0.32, 0.045); blades("co2", 11, 0.34, LC, ("#fff6ee", "#ffb7cf", "#fff6ee")); blades("co3", 11, 0.32, LC, ("#ffd94a", "#ff9a5a", "#c79bff"))
shade(hard("da0", [("ico", (0, 0, 0.16), (0.42, 0.34, 0.27), (0.1, 0.2, 0.4), "#b9b5a8", 2), ("ico", (0.42, 0.1, 0.08), (0.2, 0.17, 0.14), O, "#a8a498", 2), ("ico", (-0.05, 0, 0.37), (0.26, 0.21, 0.08), (0.1, 0.1, 0), "#8fbf5e", 1)], 0, 8, 1.2), dist=0.3, rays=12)
shade(hard("nam0", [q for x, y, s in ((0, 0, 1), (0.16, 0.08, 0.65), (-0.1, 0.13, 0.5)) for q in (("cyl", (x, y, 0.09 * s), (0.035 * s, 0.035 * s, 0.1 * s), O, "#fff1dc"), ("lathe", (x, y, 0.16 * s), (0.13 * s, 0.13 * s, 0.12 * s), O, "#ef5a48", [(0, 0), (1, 0), (0.95, 0.3), (0.6, 0.8), (0, 1)]), ("ball", (x + 0.05 * s, y - 0.06 * s, 0.245 * s), (0.022 * s,) * 3, O, "#fff6ee"), ("ball", (x - 0.05 * s, y - 0.03 * s, 0.26 * s), (0.02 * s,) * 3, O, "#fff6ee"))], 0, 9, 1.5), dist=0.2, rays=10)
export(ROOT + "/games/survival/assets/trees.glb")
