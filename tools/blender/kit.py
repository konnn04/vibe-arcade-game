"""Bộ dựng mẫu 3D dùng chung cho các game. Mỗi file dựng nạp nó bằng exec, xem docs/ADD_GAME.md.
Mặt trước là -Y (thành +Z trong three.js), Z hướng lên. Làm trong scene riêng "ArcadeLAN", không đụng scene khác.
Màu: "#rrggbb" cố định; "@" màu người chơi, "@d" sẫm hơn, "@l" nhạt hơn (three.js tô bằng tint()).
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

SC = bpy.data.scenes.get("ArcadeLAN") or bpy.data.scenes.new("ArcadeLAN")
for o in list(SC.collection.all_objects): bpy.data.objects.remove(o, do_unlink=True)
if bpy.context.window: bpy.context.window.scene = SC
random.seed(4)
PI, P2 = math.pi, math.pi / 2

def lin(h):
    """Trả về r, g, b tuyến tính và a: 1 là màu cố định, 0 là nhân trọn với màu người chơi."""
    if h == "@": return Vector((1, 1, 1, 0))
    if h == "@d": return Vector((0.36, 0.34, 0.42, 0))
    if h == "@l": return Vector((1, 0.9, 0.72, 0.62))
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return Vector([*(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c), 1])

def mat():
    m = bpy.data.materials.get("ArcadeVC") or bpy.data.materials.new("ArcadeVC")
    if hasattr(m, "use_nodes") and not m.node_tree: m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    if not any(n.type == "VERTEX_COLOR" for n in nt.nodes):
        v = nt.nodes.new("ShaderNodeVertexColor"); v.layer_name = "Col"
        nt.links.new(v.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.6
    return m
MAT = mat()

def lathe(bm, prof, seg):
    """Tiện tròn quanh trục Z theo biên dạng [(bán kính, cao), ...]."""
    rings = [[bm.verts.new((r * math.cos(i / seg * 2 * PI), r * math.sin(i / seg * 2 * PI), z)) for i in range(seg)] if r > 1e-5 else [bm.verts.new((0, 0, z))] for r, z in prof]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            q = list(dict.fromkeys(q))
            if len(q) > 2: bm.faces.new(q)
    for r in (rings[0], rings[-1]):
        if len(r) > 2: bm.faces.new(r)

def tube(bm, pts, rad, seg):
    """Ống cong qua các điểm; rad là một số hoặc bán kính từng điểm."""
    pts = [Vector(p) for p in pts]; rs = rad if isinstance(rad, (list, tuple)) else [rad] * len(pts); rings = []; up = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        u = (up - t * up.dot(t)).normalized() if up else t.orthogonal().normalized(); up = u; v = t.cross(u)
        rings.append([bm.verts.new(p + (u * math.cos(k / seg * 2 * PI) + v * math.sin(k / seg * 2 * PI)) * rs[i]) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new([a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]])
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])

def prim(kind, at, size, rot=(0, 0, 0), seg=16, opt=None):
    """size là nửa kích thước theo ba trục. opt: biên dạng, điểm của ống, hoặc độ thuôn (đầu trước hẹp, thấp)."""
    bm = bmesh.new()
    if kind == "ball": bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg * 2 // 3), radius=1)
    elif kind in ("box", "soft"): bmesh.ops.create_cube(bm, size=2)
    elif kind == "cyl": bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=1, radius2=1, depth=2)
    elif kind == "cone": bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=1, radius2=0.02, depth=2)
    elif kind == "ico": bmesh.ops.create_icosphere(bm, subdivisions=opt or 1, radius=1)
    elif kind == "lathe": lathe(bm, opt, seg)
    elif kind == "tube": tube(bm, opt[0], opt[1], seg)
    elif kind == "slab":
        # Tấm cắt theo dáng nhìn nghiêng: opt là các điểm (y, z), dày theo x
        a, b = ([bm.verts.new((s, y, z)) for y, z in opt] for s in (-1, 1)); bm.faces.new(a); bm.faces.new(b[::-1])
        for i in range(len(opt)): j = (i + 1) % len(opt); bm.faces.new([a[i], b[i], b[j], a[j]])
    elif kind == "loft":
        # Vỏ hở: opt = (các vòng điểm nối tiếp nhau, hàm bỏ ô (vòng, cạnh), có khép vòng không). size là 1, có mặt trong lẫn mặt ngoài do người dựng tự lo
        rs = [[bm.verts.new(p) for p in ring] for ring in opt[0]]; n = len(rs[0]); shut = len(opt) < 3 or opt[2]
        for i in range(len(rs) - 1):
            for j in range(n if shut else n - 1):
                if not (opt[1] and opt[1](i, j)): k = (j + 1) % n; bm.faces.new([rs[i][j], rs[i][k], rs[i + 1][k], rs[i + 1][j]])
    elif kind == "torus":
        r = opt or 0.25; m = 8 if seg > 10 else 5; lathe(bm, [(1 + r * math.cos(k / m * 2 * PI), r * math.sin(k / m * 2 * PI)) for k in range(m + 1)], seg)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        # Hàm tiện tự bịt hai đầu; vòng khuyên thì phải để hở lòng
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) > 4], context="FACES_ONLY")
    if kind == "soft":
        # Bo mềm: chia lưới rồi đẩy nhẹ về phía khối cầu.
        bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=5 if seg > 20 else 3, use_grid_fill=True)
        for v in bm.verts:
            n = (abs(v.co.x) ** 5 + abs(v.co.y) ** 5 + abs(v.co.z) ** 5) ** 0.2
            v.co *= max(abs(v.co.x), abs(v.co.y), abs(v.co.z)) / n if n else 1
    if kind in ("box", "soft") and opt:
        for v in bm.verts:
            t = (1 - v.co.y) / 2; v.co.x *= 1 + (opt[0] - 1) * t; v.co.z = -1 + (v.co.z + 1) * (1 + (opt[1] - 1) * t)
    if kind != "loft": bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    M = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1))
    bm.transform(M)
    if M.determinant() < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm, M

def link(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); SC.collection.objects.link(o)
    return o

def apply(o):
    SC.view_layers[0].update()
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    old = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(old)

def paint(o, fn):
    me = o.data
    a = me.color_attributes.get("Col") or me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    for i, v in enumerate(me.vertices): a.data[i].color = fn(v.co, v.normal)
    me.color_attributes.active_color = a

def flesh(name, parts, voxel=0.035, tris=900, lumps=0.012, mott=0.24, smooth=4):
    """Hàn các khối thành một thân liền rồi tô màu theo khối gần nhất."""
    bm = bmesh.new(); inv = []
    for k, at, size, rot, col, *opt in parts:
        p, M = prim(k, at, size, rot, 24, *opt)
        me = bpy.data.meshes.new("t"); p.to_mesh(me); p.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
        inv.append((M.inverted(), min(size), lin(col)))
    o = link(name, bm)
    r = o.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = voxel
    s = o.modifiers.new("s", "SMOOTH"); s.factor = 0.5; s.iterations = smooth
    apply(o)
    if lumps:
        for v in o.data.vertices: v.co += v.normal * noise.noise(v.co * 9) * lumps
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    d = o.modifiers.new("d", "DECIMATE"); d.ratio = min(1, tris / n)
    apply(o)
    def col(c, _):
        jag = noise.noise(c * 14) * 0.05 if mott else 0
        best = min(inv, key=lambda q: ((q[0] @ c).length - 1) * q[1] + jag * (1 if q[2][0] > 0.4 else -1) * 0.3)
        q = best[2]; k = 1 - mott / 2 + mott * noise.noise(c * 6 + Vector((3, 1, 7)))
        return (q[0] * k, q[1] * k, q[2] * k, q[3])
    paint(o, col)
    for p in o.data.polygons: p.use_smooth = True
    return o

def hard(name, parts, bevel=0.0, seg=0, sharp=0.7, lod=0):
    """Chi tiết rời: cạnh có vát, mặt cong thì mịn. lod: món càng nhỏ so với cả mẫu càng ít cạnh, khỏi vát."""
    n0 = seg or 14; span = max((max(abs(at[i]) + (max(size) if k not in ("tube", "slab", "loft") else 0) for i in range(3)) for k, at, size, *_ in parts), default=1) or 1
    objs = []
    for k, at, size, rot, col, *opt in parts:
        big = (sorted(size)[1] if k not in ("tube", "slab", "loft") else max(opt[0][1]) if k == "tube" and isinstance(opt[0][1], (list, tuple)) else opt[0][1] if k == "tube" else 9) / span
        few = lod and (6 if big < 0.02 else 8 if big < 0.035 else 10 if big < 0.06 else 0)
        bm, _ = prim(k, at, size, rot, min(few or 99, seg or (10 if k == "ball" else 14)), *opt)
        if bevel and not (lod and k != "slab" and sorted(size)[0] / span < 0.012) and k in ("box", "cyl", "slab"):
            es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.9]
            bmesh.ops.bevel(bm, geom=es, offset=min(bevel, min(size) * 0.45), segments=1 if lod and (k == "slab" or few) else 2, affect="EDGES", profile=0.6)
        x = link(name + "_p", bm); c = tuple(lin(col))
        paint(x, lambda *_: c)
        for p in x.data.polygons: p.use_smooth = True
        x.data.set_sharp_from_angle(angle=sharp)
        objs.append(x)
    return join(name, objs)

def join(name, objs):
    with bpy.context.temp_override(scene=SC, view_layer=SC.view_layers[0], active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
        if len(objs) > 1: bpy.ops.object.join()
    objs[0].name = name; objs[0].data.name = name
    return objs[0]

def shade(o, dist=0.45, rays=28, power=0.85, grad=None):
    """Nướng bóng khe kẽ (AO) thẳng vào màu đỉnh. grad (z0, z1, k): tối dần xuống chân."""
    SC.view_layers[0].update()
    me = o.data; bvh = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
    dirs = []
    for i in range(rays):
        z = 1 - (i + 0.5) / rays; a = i * 2.39996; r = math.sqrt(1 - z * z)
        dirs.append(Vector((math.cos(a) * r, math.sin(a) * r, z)))
    a = me.color_attributes["Col"]
    for i, v in enumerate(me.vertices):
        q = v.normal.to_track_quat("Z", "Y"); hit = 0
        for d in dirs:
            h = bvh.ray_cast(v.co + v.normal * 0.004, q @ d, dist)
            if h[0]: hit += 1 - h[3] / dist
        k = 1 - power * hit / rays
        if grad: k *= grad[2] + (1 - grad[2]) * min(1, max(0, (v.co.z - grad[0]) / (grad[1] - grad[0])))
        c = a.data[i].color
        a.data[i].color = (c[0] * k, c[1] * k, c[2] * k * (0.96 + 0.04 * k), c[3])
    me.materials.clear(); me.materials.append(MAT)
    return o

def export(path, names=None):
    objs = [o for o in SC.collection.all_objects if names is None or o.name in names]
    for o in SC.collection.all_objects: o.select_set(o in objs, view_layer=SC.view_layers[0])
    kw = dict(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True, export_animations=False, export_texcoords=False, use_active_scene=True)
    props = bpy.ops.export_scene.gltf.get_rna_type().properties
    if "export_vertex_color" in props: kw["export_vertex_color"] = "ACTIVE"
    if "export_all_vertex_colors" in props: kw["export_all_vertex_colors"] = False
    with bpy.context.temp_override(scene=SC, view_layer=SC.view_layers[0]):
        bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in props})
    for o in sorted(objs, key=lambda o: o.name):
        print(o.name, "tris", sum(len(p.vertices) - 2 for p in o.data.polygons), "dims", [round(v, 2) for v in o.dimensions])

def spread(step=1.6, cols=8):
    """Xếp hàng để xem, chỉ gọi sau khi đã xuất."""
    for i, o in enumerate(sorted(SC.collection.all_objects, key=lambda o: o.name)): o.location = (i % cols * step, i // cols * step, 0)
