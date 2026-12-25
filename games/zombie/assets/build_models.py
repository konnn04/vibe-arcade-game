"""Dựng mẫu 3D trong Blender và xuất .glb. Chạy trong Blender:
    ROOT = r"D:/đường/dẫn/repo"; exec(open(ROOT + "/games/zombie/assets/build_models.py", encoding="utf8").read())
Mặt trước là -Y (thành +Z trong three.js). Làm việc trong scene riêng "ArcadeLAN".
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

SC = bpy.data.scenes.get("ArcadeLAN") or bpy.data.scenes.new("ArcadeLAN")
for o in list(SC.collection.all_objects):
    bpy.data.objects.remove(o, do_unlink=True)
bpy.context.window.scene = SC
random.seed(4)

def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return Vector([v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c])

def mat():
    m = bpy.data.materials.get("ArcadeVC") or bpy.data.materials.new("ArcadeVC")
    if hasattr(m, "use_nodes") and not m.node_tree: m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    if not any(n.type == "VERTEX_COLOR" for n in nt.nodes):
        v = nt.nodes.new("ShaderNodeVertexColor"); v.layer_name = "Col"
        nt.links.new(v.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.7
    return m
MAT = mat()

def prim(kind, at, size, rot=(0, 0, 0), seg=16):
    """size là nửa kích thước theo ba trục."""
    bm = bmesh.new()
    if kind == "ball": bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg * 2 // 3), radius=1)
    elif kind == "box": bmesh.ops.create_cube(bm, size=2)
    elif kind == "cyl": bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=1, radius2=1, depth=2)
    elif kind == "cone": bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=1, radius2=0.02, depth=2)
    M = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1))
    bm.transform(M)
    return bm, M

def link(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); SC.collection.objects.link(o)
    return o

def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    old = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(old)

def paint(o, fn):
    me = o.data
    a = me.color_attributes.get("Col") or me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    for i, v in enumerate(me.vertices):
        a.data[i].color = (*fn(v.co, v.normal), 1)
    me.color_attributes.active_color = a

def flesh(name, parts, voxel=0.035, tris=900, lumps=0.012):
    """Hàn các khối thành một thân liền rồi tô màu theo khối gần nhất."""
    bm = bmesh.new(); inv = []
    for k, at, size, rot, col in parts:
        p, M = prim(k, at, size, rot)
        me = bpy.data.meshes.new("t"); p.to_mesh(me); p.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
        inv.append((M.inverted(), min(size), lin(col)))
    o = link(name, bm)
    r = o.modifiers.new("r", "REMESH"); r.mode = "VOXEL"; r.voxel_size = voxel
    s = o.modifiers.new("s", "SMOOTH"); s.factor = 0.5; s.iterations = 4
    apply(o)
    for v in o.data.vertices: v.co += v.normal * noise.noise(v.co * 9) * lumps
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    d = o.modifiers.new("d", "DECIMATE"); d.ratio = min(1, tris / n)
    apply(o)
    def col(c, _):
        jag = noise.noise(c * 14) * 0.05
        best = min(inv, key=lambda q: ((q[0] @ c).length - 1) * q[1] + jag * (1 if q[2].length > 0.4 else -1) * 0.3)
        return best[2] * (0.88 + 0.24 * noise.noise(c * 6 + Vector((3, 1, 7))))
    paint(o, col)
    for p in o.data.polygons: p.use_smooth = True
    return o

def hard(name, parts, bevel=0.0):
    """Chi tiết cứng: giữ nguyên cạnh, có vát."""
    objs = []
    for k, at, size, rot, col in parts:
        seg = 14 if k != "ball" else 10
        bm, _ = prim(k, at, size, rot, seg)
        if bevel and k in ("box", "cyl"):
            w = min(bevel, min(size) * 0.45)
            es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.9]
            bmesh.ops.bevel(bm, geom=es, offset=w, segments=2, affect="EDGES", profile=0.6)
        x = link(name + "_p", bm); c = lin(col)
        paint(x, lambda *_: c)
        for p in x.data.polygons: p.use_smooth = k in ("ball",)
        objs.append(x)
    return join(name, objs)

def join(name, objs):
    with bpy.context.temp_override(scene=SC, active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
        if len(objs) > 1: bpy.ops.object.join()
    objs[0].name = name; objs[0].data.name = name
    return objs[0]

def shade(o, dist=0.45, rays=28, power=0.85):
    """Nướng bóng khe kẽ (AO) thẳng vào màu đỉnh."""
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
        c = a.data[i].color
        a.data[i].color = (c[0] * k, c[1] * k, c[2] * k * (0.96 + 0.04 * k), 1)
    me.materials.clear(); me.materials.append(MAT)
    return o

def zed(tag, skin, cloth, pants, fat=1.0, head=0.31, slim=1.0, extra=()):
    dark = "#3a1420"
    b = flesh(f"{tag}_body", [
        ("ball", (0, 0.02, 0.98), (0.30 * fat, 0.21 * fat, 0.36), (0.12, 0, 0), cloth),
        ("ball", (0, 0, 0.72), (0.25 * fat, 0.18 * fat, 0.16), (0, 0, 0), pants),
        ("ball", (0, 0.03, 1.2), (0.33 * slim * fat, 0.17, 0.14), (0, 0.08, 0), cloth),
        ("cyl", (0, -0.03, 1.3), (0.10, 0.10, 0.12), (0.25, 0, 0), skin),
        ("ball", (0, -0.08, 1.55), (head, head * 0.95, head * 1.02), (0, 0.1, 0), skin),
        ("ball", (0.02, -0.17, 1.39), (head * 0.74, head * 0.72, head * 0.45), (0.2, 0.12, 0), skin),
        ("ball", (-head * 0.95, -0.04, 1.55), (0.05, 0.08, 0.1), (0, 0, 0.3), skin),
        ("ball", (head * 0.95, -0.04, 1.58), (0.05, 0.08, 0.1), (0, 0, -0.3), skin),
        *[e for e in extra if e[0] != "hard"]], tris=1500)
    y = -0.08 - head * 0.9
    d = [("ball", (-0.12, y + 0.03, 1.6), (0.085, 0.05, 0.09), (0, 0, 0), dark), ("ball", (0.13, y + 0.03, 1.62), (0.07, 0.05, 0.075), (0, 0, 0), dark),
         ("ball", (-0.12, y - 0.0, 1.6), (0.055, 0.04, 0.058), (0, 0, 0), "#fff3a8"), ("ball", (0.13, y - 0.0, 1.62), (0.042, 0.04, 0.045), (0, 0, 0), "#fff3a8"),
         ("ball", (-0.115, y - 0.035, 1.595), (0.02, 0.015, 0.022), (0, 0, 0), "#7a1010"), ("ball", (0.128, y - 0.035, 1.615), (0.016, 0.015, 0.018), (0, 0, 0), "#7a1010"),
         ("box", (0.02, y + 0.015, 1.385), (0.13, 0.05, 0.05), (0.1, 0.1, 0), dark),
         *[("cone", (0.02 + x, y - 0.025, 1.385 + s * 0.035), (0.02, 0.02, 0.03), (0 if s < 0 else math.pi, 0, 0), "#f0e6c0") for x, s in ((-0.09, 1), (-0.03, 1), (0.05, 1), (0.1, 1), (-0.06, -1), (0.07, -1))],
         # Mảng thịt hở lộ xương sườn
         ("ball", (0.13 * fat, -0.155 * fat, 0.98), (0.11, 0.06, 0.13), (0, 0, 0), "#8f2438"),
         *[("cyl", (0.13 * fat, -0.21 * fat, 0.91 + i * 0.06), (0.014, 0.014, 0.085), (0, math.pi / 2, 0.1), "#efe3c4") for i in range(3)],
         ("cone", (0.05, -0.05, 1.55 + head), (0.035, 0.035, 0.09), (0.3, 0.3, 0), "#2a2030"), ("cone", (-0.08, 0.0, 1.55 + head * 0.96), (0.035, 0.035, 0.08), (0, -0.4, 0), "#2a2030"),
         *[e[1] for e in extra if e[0] == "hard"]]
    shade(join(f"{tag}_body", [b, hard(tag + "_d", d)]))
    f = 0.75 + 0.25 * fat
    a = flesh(f"{tag}_arm", [("ball", (0, 0, -0.06), (0.11 * f, 0.11 * f, 0.15), (0, 0, 0), cloth), ("ball", (0, 0, -0.25), (0.075 * f, 0.075 * f, 0.19), (0, 0, 0), skin), ("ball", (0, 0, -0.46), (0.085 * f, 0.08 * f, 0.09), (0, 0, 0), skin),
        *[("ball", (x * f, -0.01, -0.56), (0.022 * f, 0.022 * f, 0.075), (0, x * -2, 0), skin) for x in (-0.06, -0.02, 0.025, 0.065)]], voxel=0.022, tris=420, lumps=0.006)
    shade(join(f"{tag}_arm", [a, hard(tag + "_c", [("cone", (x * f, -0.01, -0.645), (0.014, 0.014, 0.03), (math.pi, 0, 0), "#e8dcc0") for x in (-0.07, -0.022, 0.028, 0.076)])]))
    shade(flesh(f"{tag}_leg", [("ball", (0, 0, -0.18), (0.125 * f, 0.13 * f, 0.26), (0, 0, 0), pants), ("ball", (0, 0.01, -0.44), (0.08 * f, 0.085 * f, 0.18), (0, 0, 0), skin), ("ball", (0, -0.07, -0.615), (0.095 * f, 0.17 * f, 0.075), (0, 0, 0), "#2c2436")], voxel=0.028, tris=320, lumps=0.006))

zed("walk", "#86c45c", "#5d4b94", "#3d4668")
zed("run", "#b9d36a", "#c2452f", "#2f3a4a", fat=0.82, head=0.28, slim=0.95, extra=[("ball", (0, 0.05, 1.6), (0.32, 0.3, 0.33), (0, 0, 0), "#c2452f")])
zed("spit", "#d8c94a", "#7d6a3a", "#4a4436", fat=1.4, extra=[
    ("ball", (0, -0.24, 0.92), (0.27, 0.22, 0.27), (0, 0, 0), "#c9e84a"), ("ball", (0.2, -0.1, 1.33), (0.12, 0.12, 0.11), (0, 0, 0), "#c9e84a"),
    *[("hard", ("ball", p, (r, r, r), (0, 0, 0), "#e9ff7a")) for p, r in (((-0.14, -0.42, 1.0), 0.06), ((0.1, -0.45, 0.86), 0.075), ((0.02, -0.45, 1.05), 0.045), ((0.25, -0.2, 1.38), 0.05))]])
zed("brute", "#9a6fc4", "#4b4458", "#33303f", fat=1.35, head=0.27, slim=1.15, extra=[
    ("ball", (-0.36, 0.02, 1.2), (0.2, 0.19, 0.19), (0, 0, 0), "#9a6fc4"), ("ball", (0.36, 0.02, 1.2), (0.2, 0.19, 0.19), (0, 0, 0), "#9a6fc4"), ("ball", (0, 0.16, 1.22), (0.3, 0.2, 0.22), (0, 0, 0), "#9a6fc4"),
    ("hard", ("cone", (-0.17, -0.08, 1.86), (0.06, 0.06, 0.15), (0, -0.45, 0), "#efe3c4")), ("hard", ("cone", (0.17, -0.08, 1.86), (0.06, 0.06, 0.15), (0, 0.45, 0), "#efe3c4")),
    *[("hard", ("cone", (x, 0.06, 1.42), (0.05, 0.05, 0.1), (0, x * 0.9, 0), "#8a8f9c")) for x in (-0.46, -0.32, 0.32, 0.46)],
    ("hard", ("box", (0, -0.27, 0.8), (0.12, 0.03, 0.07), (0, 0, 0), "#c79a3a"))])

M, W, D, S = "#39404e", "#8a5530", "#1d212b", "#aab2c0"
P2 = math.pi / 2
# Súng: nòng chĩa về -Y, tay cầm ở gốc toạ độ.
guns = {
    "pistol": [("box", (0, -0.12, 0.085), (0.032, 0.17, 0.038), (0, 0, 0), S), ("box", (0, -0.1, 0.035), (0.028, 0.14, 0.022), (0, 0, 0), M), ("box", (0, 0.02, -0.05), (0.028, 0.042, 0.085), (0.22, 0, 0), W), ("cyl", (0, -0.3, 0.09), (0.016, 0.016, 0.02), (P2, 0, 0), D), ("box", (0, -0.27, 0.13), (0.006, 0.012, 0.012), (0, 0, 0), "#ff4b3e"), ("box", (0, 0.03, 0.13), (0.02, 0.012, 0.01), (0, 0, 0), D), ("box", (0, -0.07, -0.02), (0.008, 0.045, 0.006), (0, 0, 0), D), ("box", (0, -0.115, 0.0), (0.008, 0.006, 0.026), (0, 0, 0), D), *[("box", (0, 0.0 + i * 0.016, 0.085), (0.035, 0.004, 0.026), (0, 0, 0), M) for i in range(3)]],
    "smg": [("box", (0, -0.16, 0.08), (0.042, 0.24, 0.055), (0, 0, 0), M), ("cyl", (0, -0.5, 0.085), (0.026, 0.026, 0.13), (P2, 0, 0), D), ("cyl", (0, -0.62, 0.085), (0.036, 0.036, 0.05), (P2, 0, 0), S), ("box", (0, 0.02, -0.05), (0.03, 0.04, 0.085), (0.22, 0, 0), D), ("box", (0, -0.2, -0.11), (0.026, 0.045, 0.15), (-0.14, 0, 0), "#ffb61e"), ("box", (0, 0.2, 0.07), (0.022, 0.14, 0.022), (0, 0, 0), D), ("box", (0, 0.33, 0.03), (0.026, 0.024, 0.08), (0, 0, 0), D), ("box", (0, -0.15, 0.15), (0.018, 0.12, 0.016), (0, 0, 0), D), ("cyl", (0, -0.15, 0.19), (0.026, 0.026, 0.06), (P2, 0, 0), "#19c8d6"), ("cyl", (0, -0.36, -0.0), (0.024, 0.024, 0.06), (0, 0, 0), D), *[("box", (0, -0.42 - i * 0.045, 0.085), (0.032, 0.007, 0.032), (0, 0, 0), M) for i in range(4)]],
    "shotgun": [("cyl", (0, -0.52, 0.105), (0.024, 0.024, 0.42), (P2, 0, 0), M), ("cyl", (0, -0.47, 0.05), (0.021, 0.021, 0.35), (P2, 0, 0), D), ("box", (0, -0.03, 0.075), (0.036, 0.15, 0.056), (0, 0, 0), S), ("box", (0.034, -0.05, 0.09), (0.006, 0.07, 0.022), (0, 0, 0), D), ("box", (0, 0.13, 0.035), (0.028, 0.07, 0.036), (0.35, 0, 0), W), ("box", (0, 0.32, -0.02), (0.03, 0.17, 0.062), (0.16, 0, 0), W), ("box", (0, 0.49, -0.045), (0.032, 0.014, 0.075), (0.16, 0, 0), D), ("cyl", (0, -0.42, 0.05), (0.04, 0.04, 0.13), (P2, 0, 0), W), *[("cyl", (0, -0.51 + i * 0.03, 0.05), (0.0435, 0.0435, 0.005), (P2, 0, 0), D) for i in range(7)], ("box", (0, 0.03, -0.012), (0.008, 0.055, 0.005), (0, 0, 0), D), ("box", (0, 0.03, 0.01), (0.006, 0.006, 0.022), (0.2, 0, 0), S), ("ball", (0, -0.92, 0.137), (0.009, 0.009, 0.009), (0, 0, 0), "#ffb61e"), ("cyl", (0, -0.85, 0.078), (0.03, 0.03, 0.012), (P2, 0, 0), S), *[("cyl", (-0.045, -0.1 + i * 0.05, 0.075), (0.017, 0.017, 0.045), (0, 0, 0), "#d8352a") for i in range(4)], *[("cyl", (-0.045, -0.1 + i * 0.05, 0.035), (0.0185, 0.0185, 0.012), (0, 0, 0), "#d9a63a") for i in range(4)]],
    "rocket": [("cyl", (0, -0.15, 0.13), (0.085, 0.085, 0.5), (P2, 0, 0), "#5a6b45"), ("cyl", (0, -0.66, 0.13), (0.105, 0.105, 0.05), (P2, 0, 0), D), ("cyl", (0, 0.37, 0.13), (0.115, 0.115, 0.045), (P2, 0, 0), D), ("cone", (0, -0.75, 0.13), (0.075, 0.075, 0.09), (P2, 0, 0), "#ff4b3e"), ("box", (0, 0.02, -0.04), (0.028, 0.04, 0.09), (0.2, 0, 0), D), ("box", (0, -0.28, -0.02), (0.026, 0.035, 0.08), (0, 0, 0), D), ("box", (0.1, -0.16, 0.2), (0.03, 0.08, 0.045), (0, 0, 0), M), ("cyl", (0.1, -0.25, 0.2), (0.026, 0.026, 0.014), (P2, 0, 0), "#19c8d6"), *[("cyl", (0, y, 0.13), (0.092, 0.092, 0.014), (P2, 0, 0), "#ffb61e") for y in (-0.42, 0.18)]],
}
for n, parts in guns.items(): shade(hard(n, parts, 0.008), dist=0.12, power=0.7)

def export(path, names):
    for o in SC.collection.all_objects: o.select_set(o.name in names)
    kw = dict(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True, export_animations=False, export_texcoords=False, use_active_scene=True)
    props = bpy.ops.export_scene.gltf.get_rna_type().properties
    if "export_vertex_color" in props: kw["export_vertex_color"] = "ACTIVE"
    if "export_all_vertex_colors" in props: kw["export_all_vertex_colors"] = False
    bpy.ops.export_scene.gltf(**{k: v for k, v in kw.items() if k in props})

export(ROOT + "/games/zombie/assets/models.glb", {o.name for o in SC.collection.all_objects})
export(ROOT + "/games/buckshot/assets/shotgun.glb", {"shotgun"})
for i, o in enumerate(sorted(SC.collection.all_objects, key=lambda o: o.name)):
    print(o.name, "tris", sum(len(p.vertices) - 2 for p in o.data.polygons), "dims", [round(v, 2) for v in o.dimensions])
