# Split the source mask into UV islands (faces joined by edges whose UVs match on both sides),
# report each island's UV box, 3D box, face count, and render an id-colored front view + a UV layout png.
import bpy, bmesh, sys, os, json, colorsys
from mathutils import Vector
argv = sys.argv[sys.argv.index("--") + 1:]
out_dir = argv[0]
os.makedirs(out_dir, exist_ok=True)
o = next(x for x in bpy.data.objects if x.type == 'MESH')
M = o.matrix_world
bm = bmesh.new(); bm.from_mesh(o.data)
bm.faces.ensure_lookup_table()
uvl = bm.loops.layers.uv.active

def uv_eq(a, b):
    return (a - b).length < 1e-5

parent = list(range(len(bm.faces)))
def find(i):
    while parent[i] != i:
        parent[i] = parent[parent[i]]; i = parent[i]
    return i
for e in bm.edges:
    lf = e.link_faces
    if len(lf) != 2:
        continue
    f1, f2 = lf
    # loops of each face on this edge
    def edge_uvs(f):
        for l in f.loops:
            if l.edge == e:
                return {l.vert.index: l[uvl].uv.copy(), l.link_loop_next.vert.index: l.link_loop_next[uvl].uv.copy()}
    a, b = edge_uvs(f1), edge_uvs(f2)
    if all(uv_eq(a[k], b[k]) for k in a):
        ra, rb = find(f1.index), find(f2.index)
        if ra != rb:
            parent[ra] = rb
isl = {}
for f in bm.faces:
    isl.setdefault(find(f.index), []).append(f.index)
items = sorted(isl.values(), key=len, reverse=True)
rep = []
face_island = {}
for k, fs in enumerate(items):
    us = [l[uvl].uv for fi in fs for l in bm.faces[fi].loops]
    ps = [M @ v.co for fi in fs for v in bm.faces[fi].verts]
    c = sum(ps, Vector()) / len(ps)
    rep.append({"id": k, "faces": len(fs),
                "uv_min": [round(min(u[i] for u in us), 3) for i in range(2)],
                "uv_max": [round(max(u[i] for u in us), 3) for i in range(2)],
                "min": [round(min(p[i] for p in ps)) for i in range(3)],
                "max": [round(max(p[i] for p in ps)) for i in range(3)],
                "ctr": [round(c[i]) for i in range(3)]})
    for fi in fs:
        face_island[fi] = k
json.dump(rep, open(os.path.join(out_dir, "islands.json"), "w"), indent=0)
json.dump(face_island, open(os.path.join(out_dir, "face_island.json"), "w"))
print("ISLANDS", len(items))

# id-colored render: assign per-face material by island id (mod 24 hues) and label big islands
me = o.data
mats = []
for k in range(24):
    m = bpy.data.materials.new(f"c{k}")
    h = (k * 0.6180339) % 1.0
    r, g, b = colorsys.hsv_to_rgb(h, 0.75, 0.95)
    m.diffuse_color = (r, g, b, 1)
    mats.append(m)
me.materials.clear()
for m in mats:
    me.materials.append(m)
for p in me.polygons:
    p.material_index = face_island[p.index] % 24
bm.free()

sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'FLAT'
sc.display.shading.color_type = 'MATERIAL'
sc.render.resolution_x = 1400; sc.render.resolution_y = 1400
pts = [M @ v.co for v in me.vertices]
mn = Vector([min(p[i] for p in pts) for i in range(3)]); mx = Vector([max(p[i] for p in pts) for i in range(3)])
ctr = (mn + mx) / 2; size = max(mx - mn)
cd = bpy.data.cameras.new("c"); cd.type = 'ORTHO'; cd.ortho_scale = size * 1.05; cd.clip_end = size * 20
cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
for name, d in {"front": (0, -1, 0), "q34": (0.7, -1, 0.35), "top": (0, -0.3, 1)}.items():
    dv = Vector(d).normalized()
    cam.location = ctr + dv * size * 3
    cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(out_dir, f"islands_{name}.png")
    bpy.ops.render.render(write_still=True)
print("CAM", list(ctr), size)
