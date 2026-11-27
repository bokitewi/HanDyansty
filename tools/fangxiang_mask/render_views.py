import sys, os, math, json
import bpy, mathutils, bmesh

argv = sys.argv[sys.argv.index("--") + 1:]
tex_path, out_dir = argv[0], argv[1]
os.makedirs(out_dir, exist_ok=True)

objs = [o for o in bpy.data.objects if o.type == 'MESH']
# relink texture
img = bpy.data.images.load(tex_path, check_existing=True)
for o in objs:
    for m in o.data.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == 'TEX_IMAGE':
                    n.image = img

# components
info = {}
for o in objs:
    bm = bmesh.new(); bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    seen = set(); comps = []
    for v in bm.verts:
        if v.index in seen: continue
        stack = [v]; seen.add(v.index); cnt = 0; fs = set()
        while stack:
            x = stack.pop(); cnt += 1
            for e in x.link_edges:
                y = e.other_vert(x)
                if y.index not in seen:
                    seen.add(y.index); stack.append(y)
        comps.append(cnt)
    comps.sort(reverse=True)
    info[o.name] = {"components": len(comps), "largest": comps[:15]}
    bm.free()
json.dump(info, open(os.path.join(out_dir, "components.json"), "w"), indent=1)

# world bounds
pts = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
mn = mathutils.Vector([min(p[i] for p in pts) for i in range(3)])
mx = mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
ctr = (mn + mx) / 2
size = max(mx - mn)

sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'
sc.display.shading.color_type = 'TEXTURE'
sc.display.shading.show_backface_culling = False
sc.render.resolution_x = 900
sc.render.resolution_y = 900
sc.render.film_transparent = False

cam_data = bpy.data.cameras.new("cam")
cam_data.type = 'ORTHO'
cam_data.ortho_scale = size * 1.15
cam = bpy.data.objects.new("cam", cam_data)
sc.collection.objects.link(cam)
sc.camera = cam
cam_data.clip_end = size * 20

views = {
    "front_-y": (0, -1, 0), "back_+y": (0, 1, 0), "left_-x": (-1, 0, 0),
    "right_+x": (1, 0, 0), "top_+z": (0, 0.001, 1), "q34": (0.7, -1, 0.35),
}
for name, d in views.items():
    dv = mathutils.Vector(d).normalized()
    cam.location = ctr + dv * size * 3
    cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(out_dir, name + ".png")
    bpy.ops.render.render(write_still=True)
print("BOUNDS", list(mn), list(mx))
print("RENDER_DONE", json.dumps(info))
