"""Windows of the DocRoute house, modelled and rendered with Blender (Cycles).

Everything is built here from boxes, curves and lights: no downloaded models,
no generated pictures. Run without a window:

  blender -b --factory-startup -P design/house/house.py -- \
      --set proof --out <folder> [--light night|day] [--scale 1.0] [--samples 128]

Units are metres. X to the right, Z up, Y into the building; the wall is y = 0
and the camera stands in the street (negative Y), a little below the window and
shifted up, so verticals stay vertical as on an architect's elevation.
"""
import bpy, math, random, sys, os
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


# ----------------------------------------------------------------- the scene

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATERIALS.clear()


def setup_render(width, height, samples, transparent):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.transparent_max_bounces = 12
    scene.cycles.sample_clamp_indirect = 4
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "16"
    scene.render.use_persistent_data = True
    return scene


MATERIALS = {}


def rgb(value):
    """#rrggbb to linear RGB."""
    value = value.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(value[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def material(name, colour="#ffffff", rough=0.7, metal=0.0, emit=None, power=0.0, bump=0.0, bump_scale=60.0,
             translucent=0.0, coat=0.0):
    key = (name, colour, rough, metal, emit, power, bump, bump_scale, translucent, coat)
    if key in MATERIALS:
        return MATERIALS[key]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = rgb(colour)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if coat:
        shader.inputs["Coat Weight"].default_value = coat
        shader.inputs["Coat Roughness"].default_value = 0.12
    if emit:
        shader.inputs["Emission Color"].default_value = rgb(emit)
        shader.inputs["Emission Strength"].default_value = power
    if bump:
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = bump_scale
        noise.inputs["Detail"].default_value = 6
        node = nodes.new("ShaderNodeBump")
        node.inputs["Strength"].default_value = bump
        node.inputs["Distance"].default_value = 0.01
        links.new(noise.outputs[0], node.inputs["Height"])
        links.new(node.outputs["Normal"], shader.inputs["Normal"])
        coord = nodes.new("ShaderNodeTexCoord")
        links.new(coord.outputs["Object"], noise.inputs["Vector"])
    if translucent:
        out = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")
        mix = nodes.new("ShaderNodeMixShader")
        mix.inputs[0].default_value = translucent
        through = nodes.new("ShaderNodeBsdfTranslucent")
        through.inputs["Color"].default_value = rgb(colour)
        links.new(shader.outputs[0], mix.inputs[1])
        links.new(through.outputs[0], mix.inputs[2])
        links.new(mix.outputs[0], out.inputs["Surface"])
    MATERIALS[key] = mat
    return mat


def glass(reflect=0.10):
    """Window glass that lets light straight through and mirrors a little sky."""
    key = ("glass", reflect)
    if key in MATERIALS:
        return MATERIALS[key]
    mat = bpy.data.materials.new("glass")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    mix = nodes.new("ShaderNodeMixShader")
    clear = nodes.new("ShaderNodeBsdfTransparent")
    shine = nodes.new("ShaderNodeBsdfGlossy")
    shine.inputs["Roughness"].default_value = 0.03
    fresnel = nodes.new("ShaderNodeLayerWeight")
    fresnel.inputs["Blend"].default_value = 0.25
    add = nodes.new("ShaderNodeMath")
    add.operation = "ADD"
    add.use_clamp = True
    add.inputs[1].default_value = reflect
    links.new(fresnel.outputs["Fresnel"], add.inputs[0])
    links.new(add.outputs[0], mix.inputs[0])
    links.new(clear.outputs[0], mix.inputs[1])
    links.new(shine.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], out.inputs["Surface"])
    MATERIALS[key] = mat
    return mat


# ------------------------------------------------------------------- shapes

def link(obj, mat=None, parent=None):
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def mesh(name, verts, faces, mat, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    if smooth:
        for poly in data.polygons:
            poly.use_smooth = True
    return link(bpy.data.objects.new(name, data), mat)


def box(name, x0, x1, y0, y1, z0, z1, mat, bevel=0.0, seg=3):
    verts = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    obj = mesh(name, verts, faces, mat)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = seg
        mod.limit_method = "ANGLE"
    return obj


def lathe(name, profile, mat, at=(0, 0, 0), steps=40):
    """A turned object: profile is a list of (radius, height)."""
    verts, faces = [], []
    for r, z in profile:
        for i in range(steps):
            a = 2 * math.pi * i / steps
            verts.append((at[0] + r * math.cos(a), at[1] + r * math.sin(a), at[2] + z))
    for j in range(len(profile) - 1):
        for i in range(steps):
            k = (i + 1) % steps
            faces.append((j * steps + i, j * steps + k, (j + 1) * steps + k, (j + 1) * steps + i))
    return mesh(name, verts, faces, mat, smooth=True)


def ball(name, at, r, mat, scale=(1, 1, 1), sub=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=at)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.materials.append(mat)
    return obj


def tube(name, points, r, mat, cyclic=False):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = r
    curve.bevel_resolution = 4
    spline = curve.splines.new("NURBS" if len(points) > 3 else "POLY")
    spline.points.add(len(points) - 1)
    for p, co in zip(spline.points, points):
        p.co = (*co, 1)
    spline.use_endpoint_u = True
    spline.order_u = 3
    spline.use_cyclic_u = cyclic
    return link(bpy.data.objects.new(name, curve), mat)


def plate(name, outline, y, depth, mat, bevel=0.004, handles="AUTO"):
    """A flat shape cut from a sheet, drawn in the XZ plane."""
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = depth / 2
    curve.bevel_depth = bevel
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(outline) - 1)
    for p, co in zip(spline.bezier_points, outline):
        p.co = (co[0], co[1], 0)
        p.handle_left_type = p.handle_right_type = handles
    spline.use_cyclic_u = True
    obj = link(bpy.data.objects.new(name, curve), mat)
    obj.rotation_euler = (math.pi / 2, 0, 0)
    obj.location = (0, y, 0)
    return obj


def light(name, kind, at, power, colour="#ffffff", size=0.1, rot=(0, 0, 0)):
    data = bpy.data.lights.new(name, kind)
    data.energy = power
    data.color = rgb(colour)[:3]
    if kind == "AREA":
        data.shape = "DISK"
        data.size = size
    elif kind == "SUN":
        data.angle = size
    else:
        data.shadow_soft_size = size
    obj = bpy.data.objects.new(name, data)
    obj.location = at
    obj.rotation_euler = rot
    bpy.context.collection.objects.link(obj)
    return obj


# ------------------------------------------------------------ the window

W, H = 1.18, 1.86          # the opening
CELL_W, CELL_H = 1.90, 2.80  # one window, its shadow and a little wall
CENTRE = 0.94              # the height of the middle of that cell
DEPTH = 0.26               # how thick the wall is
FLOOR, CEILING = -0.86, 2.12
ROOM_W, ROOM_D = 3.3, 3.2


HOLDOUT = True


def wall(colour="#808080", holdout=False, opening=True):
    mat = material("plaster", colour, rough=0.92)
    far = 7
    parts = [box("wall", -far, far, 0, DEPTH, -far, far, mat)] if not opening else [
        box("wall-l", -far, -W / 2, 0, DEPTH, -far, far, mat),
        box("wall-r", W / 2, far, 0, DEPTH, -far, far, mat),
        box("wall-t", -W / 2, W / 2, 0, DEPTH, H, far, mat),
        box("wall-b", -W / 2, W / 2, 0, DEPTH, -far, 0, mat),
    ]
    for part in parts:
        part.is_holdout = holdout and HOLDOUT
    return parts


def surround(colour="#f3efe6", sill=True):
    """Stucco around the opening: architrave, a cornice above, a sill."""
    stucco = material("stucco", colour, rough=0.85, bump=0.25, bump_scale=60)
    a = 0.15
    for name, x0, x1, z0, z1 in (
        ("arch-l", -W / 2 - a, -W / 2 + 0.004, -0.02, H),
        ("arch-r", W / 2 - 0.004, W / 2 + a, -0.02, H),
        ("arch-t", -W / 2, W / 2, H - 0.004, H + a),
    ):
        box(name, x0, x1, -0.035, 0.02, z0, z1, stucco, bevel=0.008)
    for side in (-1, 1):
        x = side * (W / 2 + a / 2)
        box("corner", x - a / 2, x + a / 2, -0.048, 0.02, H - 0.002, H + a, stucco, bevel=0.008)
        rosette = lathe("rosette", [(0.0, 0.02), (0.018, 0.018), (0.026, 0.006), (0.036, 0.012), (0.05, 0.010), (0.056, 0.0)], stucco, steps=32)
        rosette.rotation_euler = (math.pi / 2, 0, 0)
        rosette.location = (x, -0.046, H + a / 2)
    # an outer lip, one step prouder
    for name, x0, x1, z0, z1 in (
        ("lip-l", -W / 2 - a - 0.03, -W / 2 - a + 0.02, -0.02, H + a + 0.03),
        ("lip-r", W / 2 + a - 0.02, W / 2 + a + 0.03, -0.02, H + a + 0.03),
        ("lip-t", -W / 2 - a - 0.03, W / 2 + a + 0.03, H + a - 0.02, H + a + 0.03),
    ):
        box(name, x0, x1, -0.055, 0.0, z0, z1, stucco, bevel=0.012)
    # cornice on a frieze
    top = H + a + 0.03
    box("frieze", -W / 2 - a - 0.02, W / 2 + a + 0.02, -0.03, 0.0, top, top + 0.10, stucco, bevel=0.006)
    box("cornice-1", -W / 2 - a - 0.05, W / 2 + a + 0.05, -0.075, 0.0, top + 0.10, top + 0.135, stucco, bevel=0.01)
    box("cornice-2", -W / 2 - a - 0.10, W / 2 + a + 0.10, -0.135, 0.0, top + 0.135, top + 0.19, stucco, bevel=0.014)
    if not sill:
        return
    # sill on two consoles
    box("sill", -W / 2 - a - 0.09, W / 2 + a + 0.09, -0.16, DEPTH * 0.5, -0.075, 0.0, stucco, bevel=0.014)
    for side in (-1, 1):
        x = side * (W / 2 + a - 0.05)
        box("console", x - 0.05, x + 0.05, -0.095, 0.0, -0.225, -0.075, stucco, bevel=0.02)


def reveal(colour="#e9e4d8"):
    """The painted inside of the opening, so the wall colour stops at the edge."""
    mat = material("reveal", colour, rough=0.8)
    t = 0.006
    box("rev-l", -W / 2, -W / 2 + t, 0.0, DEPTH, 0, H, mat)
    box("rev-r", W / 2 - t, W / 2, 0.0, DEPTH, 0, H, mat)
    box("rev-t", -W / 2, W / 2, 0.0, DEPTH, H - t, H, mat)


FRAME_Y = 0.13
TRANSOM = 1.27


def leaf(side, angle, paint, pane):
    """One casement, hinged on the outer edge, opening into the room."""
    hinge = bpy.data.objects.new("hinge", None)
    bpy.context.collection.objects.link(hinge)
    hinge.location = (side * (W / 2 - 0.05), FRAME_Y + 0.02, 0)
    w, s, d = W / 2 - 0.055, 0.052, 0.042
    z0, z1 = 0.055, TRANSOM - 0.03
    x = (lambda v: -side * v)
    parts = []
    for name, a, b, c, e in (
        ("stile-1", 0, s, z0, z1), ("stile-2", w - s, w, z0, z1), ("rail-1", 0, w, z0, z0 + s + 0.012), ("rail-2", 0, w, z1 - s, z1),
    ):
        lo, hi = sorted((x(a), x(b)))
        parts.append(box(name, lo, hi, 0, d, c, e, paint, bevel=0.006))
    lo, hi = sorted((x(s * 0.7), x(w - s * 0.7)))
    parts.append(box("pane", lo, hi, d * 0.45, d * 0.55, z0 + s * 0.7, z1 - s * 0.7, pane))
    for part in parts:
        part.parent = hinge
    hinge.rotation_euler = (0, 0, -side * math.radians(angle))
    return hinge


def frame(colour="#fbfaf5", angles=(0, 0), reflect=0.10):
    paint = material("paint", colour, rough=0.38, coat=0.25)
    pane = glass(reflect)
    f = 0.055
    y0, y1 = FRAME_Y, FRAME_Y + 0.06
    box("fr-l", -W / 2, -W / 2 + f, y0, y1, 0, H, paint, bevel=0.006)
    box("fr-r", W / 2 - f, W / 2, y0, y1, 0, H, paint, bevel=0.006)
    box("fr-t", -W / 2, W / 2, y0, y1, H - f, H, paint, bevel=0.006)
    box("fr-b", -W / 2, W / 2, y0 - 0.02, y1, 0, f, paint, bevel=0.008)
    box("fr-transom", -W / 2, W / 2, y0 - 0.025, y1, TRANSOM - 0.035, TRANSOM + 0.04, paint, bevel=0.012)
    # the light above the transom, with one bar
    box("fr-bar", -0.022, 0.022, y0 + 0.01, y1 - 0.01, TRANSOM, H, paint, bevel=0.005)
    box("pane-t", -W / 2 + f, W / 2 - f, y0 + 0.03, y0 + 0.034, TRANSOM + 0.03, H - f, pane)
    for side, angle in zip((-1, 1), angles):
        leaf(side, angle, paint, pane)
    if angles == (0, 0):
        box("meeting", -0.03, 0.03, y0 - 0.012, y1, 0.05, TRANSOM - 0.02, paint, bevel=0.01)


def room(walls="#e8c79a", floor="#8a5a3a", ceiling="#f4efe4"):
    """The room behind the window."""
    paint = material("room-wall", walls, rough=0.9)
    x, y0, y1 = ROOM_W / 2, DEPTH, DEPTH + ROOM_D
    t = 0.05
    box("room-back", -x, x, y1, y1 + t, FLOOR, CEILING, paint)
    box("room-l", -x - t, -x, y0, y1, FLOOR, CEILING, paint)
    box("room-r", x, x + t, y0, y1, FLOOR, CEILING, paint)
    box("room-floor", -x, x, y0, y1, FLOOR - t, FLOOR, material("room-floor", floor, rough=0.5))
    box("room-ceiling", -x, x, y0, y1, CEILING, CEILING + t, material("room-ceiling", ceiling, rough=0.9))
    # the street wall from inside, so no light leaks
    for a, b, c, d in ((-x, -W / 2, FLOOR, CEILING), (W / 2, x, FLOOR, CEILING), (-W / 2, W / 2, FLOOR, 0), (-W / 2, W / 2, H, CEILING)):
        box("room-front", a, b, y0, y0 + 0.02, c, d, paint)


# ----------------------------------------------------------- things in it

def pendant(x=0.25, y=1.5, z=1.5, shade="#f2d9a8", warm="#ffb765", power=70, on=True):
    cord = material("cord", "#2a2a2e", rough=0.6)
    tube("cord", [(x, y, CEILING), (x, y, z + 0.17)], 0.006, cord)
    glow = 7.0 if on else 0.0
    lathe("shade", [(0.03, 0.18), (0.10, 0.17), (0.185, 0.07), (0.20, 0.0), (0.195, -0.002), (0.18, 0.065), (0.09, 0.16)],
          material("shade", shade, rough=0.55, emit=warm if on else None, power=1.4 if on else 0), at=(x, y, z))
    ball("bulb", (x, y, z + 0.03), 0.055, material("bulb", "#fff2d8", emit="#ffd9a0" if on else None, power=glow * 4))
    if on:
        light("pendant", "POINT", (x, y, z - 0.08), power, warm, size=0.12)


def curtains(colour="#f5efe2", open_by=0.55, y=DEPTH + 0.10, through=0.45, drop=-0.55):
    """Two curtains; open_by 0 is closed, 1 is fully drawn aside."""
    mat = material("curtain", colour, rough=0.95, translucent=through)
    half = W / 2 + 0.22
    cover = half * (1 - open_by * 0.78)
    for side in (-1, 1):
        n, verts, faces = 90, [], []
        waves = 7
        for i in range(n + 1):
            t = i / n
            x = side * (half - cover * t)
            fold = 0.035 * math.sin(t * waves * 2 * math.pi) + 0.012 * math.sin(t * waves * 5.3 * math.pi + 1)
            for j in range(9):
                v = j / 8
                z = H + 0.12 - (H + 0.12 - drop) * v
                verts.append((x + side * 0.02 * v * math.sin(t * 9), y + fold * (0.55 + 0.45 * v), z))
        for i in range(n):
            for j in range(8):
                a = i * 9 + j
                faces.append((a, a + 1, a + 10, a + 9))
        mesh("curtain", verts, faces, mat, smooth=True)
    tube("rail", [(-half - 0.05, y, H + 0.13), (half + 0.05, y, H + 0.13)], 0.012, material("rail", "#b58a4a", rough=0.35, metal=0.8))


def plant(x=0.0, y=0.02, z=0.0, size=1.0, pot="#c4583a", leafc="#3f7a45", seed=1, leaves=26):
    rnd = random.Random(seed)
    s = size
    lathe("pot", [(0.0, 0.0), (0.052 * s, 0.0), (0.072 * s, 0.11 * s), (0.08 * s, 0.112 * s), (0.08 * s, 0.135 * s), (0.068 * s, 0.135 * s), (0.064 * s, 0.11 * s), (0, 0.11 * s)],
          material("pot", pot, rough=0.8), at=(x, y, z))
    green = [material(f"leaf{i}", c, rough=0.5, translucent=0.25) for i, c in enumerate((leafc, "#5c9656", "#2f6439"))]
    for _ in range(leaves):
        a = rnd.uniform(0, 2 * math.pi)
        tilt = rnd.uniform(0.15, 1.15)
        length = rnd.uniform(0.13, 0.25) * s
        width = length * rnd.uniform(0.16, 0.25)
        verts, faces, n = [], [], 7
        for i in range(n + 1):
            t = i / n
            bend = tilt * (0.45 + 0.75 * t)
            r = length * t * math.sin(bend)
            h = length * t * math.cos(bend * 0.8)
            half = width * math.sin(math.pi * (0.08 + 0.92 * t)) * 0.55
            cx, cy = r * math.cos(a), r * math.sin(a)
            px, py = -math.sin(a) * half, math.cos(a) * half
            verts += [(x + cx - px, y + cy - py, z + 0.12 * s + h), (x + cx, y + cy, z + 0.12 * s + h - half * 0.35), (x + cx + px, y + cy + py, z + 0.12 * s + h)]
        for i in range(n):
            b = i * 3
            faces += [(b, b + 1, b + 4, b + 3), (b + 1, b + 2, b + 5, b + 4)]
        mesh("leaf", verts, faces, rnd.choice(green), smooth=True)


def flowerbox(flower="#e2492f", seed=3):
    """Geraniums on the sill, the way half of Central Europe has them."""
    rnd = random.Random(seed)
    clay = material("trough", "#5a4238", rough=0.8)
    box("trough", -0.47, 0.47, -0.145, 0.015, 0.0, 0.13, clay, bevel=0.012)
    greens = [material(f"ger{i}", c, rough=0.6, translucent=0.2) for i, c in enumerate(("#3c7a3f", "#4f9150", "#2c5f36"))]
    blooms = [material(f"bloom{i}", c, rough=0.55, translucent=0.2) for i, c in enumerate((flower, "#f0694c", "#c9341f"))]
    for _ in range(120):
        x = rnd.uniform(-0.49, 0.49)
        y = rnd.uniform(-0.19, 0.02)
        z = 0.12 + rnd.uniform(-0.03, 0.12) * (1 - abs(x) * 0.5)
        r = rnd.uniform(0.022, 0.042)
        ball("ger", (x, y, z), r, rnd.choice(greens), scale=(1.15, 0.9, 0.35 + rnd.random() * 0.4), sub=1)
    for _ in range(17):
        x, y, z = rnd.uniform(-0.46, 0.46), rnd.uniform(-0.18, -0.02), rnd.uniform(0.22, 0.33)
        for _ in range(16):
            v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * 0.032
            ball("petal", (x + v.x, y + v.y, z + v.z * 0.8), 0.0135, rnd.choice(blooms), sub=1)
        tube("stalk", [(x, y + 0.01, 0.1), (x, y, z)], 0.003, greens[0])


def cat(x=0.28, y=0.055, z=0.055, colour="#2b2730", flip=1, size=1.0):
    fur = material("fur", colour, rough=0.95)
    f, k = flip, size
    body = lathe("cat-body", [(0.0, 0.0), (0.09, 0.0), (0.108, 0.03), (0.112, 0.07), (0.103, 0.12), (0.085, 0.17), (0.066, 0.215), (0.054, 0.25), (0.05, 0.28), (0.0, 0.30)],
                 fur, steps=32)
    body.scale = (0.86 * k, 0.8 * k, k)
    body.location = (x, y, z)
    body.rotation_euler = (0, -f * 0.10, 0)
    hx, hz = x - f * 0.034 * k, z + 0.305 * k
    ball("cat-head", (hx, y - 0.012 * k, hz), 0.064 * k, fur, scale=(1.05, 0.95, 0.88))
    for s in (-1, 1):
        bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.027 * k, depth=0.062 * k, location=(hx + s * 0.038 * k, y - 0.01 * k, hz + 0.058 * k))
        ear = bpy.context.object
        ear.rotation_euler = (0, s * 0.30, 0)
        ear.scale = (1, 0.6, 1)
        ear.data.materials.append(fur)
        ball("paw", (x + s * 0.034 * k - f * 0.02 * k, y - 0.085 * k, z + 0.016 * k), 0.024 * k, fur, scale=(0.9, 1.3, 0.7))
    tube("tail", [(x + f * 0.07 * k, y, z + 0.03 * k), (x + f * 0.15 * k, y - 0.03, z + 0.018 * k), (x + f * 0.21 * k, y - 0.04, z + 0.02 * k),
                  (x + f * 0.235 * k, y - 0.045, z + 0.06 * k), (x + f * 0.21 * k, y - 0.045, z + 0.10 * k)], 0.017 * k, fur)


def shelf(x=-0.75, z=0.62, rows=3, width=1.15, seed=5):
    rnd = random.Random(seed)
    wood = material("shelf", "#8b5e3c", rough=0.6)
    y1 = DEPTH + ROOM_D
    for r in range(rows):
        zr = z + r * 0.40
        box("board", x - width / 2, x + width / 2, y1 - 0.26, y1, zr - 0.02, zr, wood, bevel=0.003)
        cx = x - width / 2 + 0.03
        while cx < x + width / 2 - 0.08:
            if rnd.random() < 0.16:
                cx += rnd.uniform(0.05, 0.16)
                continue
            w, h = rnd.uniform(0.022, 0.05), rnd.uniform(0.19, 0.30)
            c = rnd.choice(("#c8452e", "#24508f", "#e8b84a", "#f0e6d2", "#2f6d5a", "#7a2f43", "#3a3f58", "#d9824a", "#8fb3c9"))
            box("book", cx, cx + w, y1 - 0.22, y1 - 0.02, zr, zr + h, material("book", c, rough=0.7), bevel=0.002)
            cx += w + 0.003
    for s in (-1, 1):
        box("side", x + s * width / 2 - 0.012, x + s * width / 2 + 0.012, y1 - 0.26, y1, z - 0.1, z + rows * 0.40, wood)


def picture(x, z, w, h, colour="#d8694a", border="#f5f1e8"):
    y1 = DEPTH + ROOM_D
    box("frame", x - w / 2 - 0.03, x + w / 2 + 0.03, y1 - 0.03, y1, z - h / 2 - 0.03, z + h / 2 + 0.03, material("picframe", "#2b2723", rough=0.5), bevel=0.004)
    box("mount", x - w / 2, x + w / 2, y1 - 0.034, y1 - 0.02, z - h / 2, z + h / 2, material("mount", border, rough=0.9))
    box("print", x - w * 0.32, x + w * 0.32, y1 - 0.037, y1 - 0.03, z - h * 0.34, z + h * 0.34, material("print", colour, rough=0.9))


def person(x=0.0, y=DEPTH + 0.55, top="#c4563a", skin="#c98d6b", hair="#2a1d1a", long=False, cup=False, turn=0.0, lean=0.0, height=0.0):
    """Someone at home, from the waist up."""
    cloth = material("cloth", top, rough=0.95)
    flesh = material("skin", skin, rough=0.6)
    curl = material("hair", hair, rough=0.85)
    z = -0.10 + height
    torso = lathe("torso", [(0.0, -0.5), (0.15, -0.5), (0.155, -0.2), (0.165, 0.1), (0.19, 0.38), (0.195, 0.50), (0.165, 0.575), (0.075, 0.615), (0.05, 0.63), (0.0, 0.63)], cloth, steps=36)
    torso.scale = (1.04, 0.62, 1.0)
    torso.location = (x, y, z)
    torso.rotation_euler = (lean, 0, turn)
    ball("neck", (x, y, z + 0.655), 0.05, flesh, scale=(0.95, 0.95, 1.5))
    hz = z + 0.80
    ball("head", (x, y - 0.012, hz), 0.105, flesh, scale=(0.82, 0.92, 1.12))
    ball("hair", (x, y + 0.022, hz + 0.028), 0.113, curl, scale=(0.90, 0.95, 1.06))
    dark = material("eye", "#231a1c", rough=0.4)
    for s in (-1, 1):
        ball("eye", (x + s * 0.034, y - 0.103, hz + 0.004), 0.0105, dark, sub=2)
        ball("ear", (x + s * 0.086, y - 0.004, hz - 0.004), 0.021, flesh, scale=(0.5, 0.8, 1.2), sub=2)
    ball("nose", (x, y - 0.112, hz - 0.022), 0.0155, flesh, scale=(0.85, 0.9, 1.1), sub=2)
    tube("smile", [(x - 0.026, y - 0.098, hz - 0.052), (x - 0.010, y - 0.103, hz - 0.060), (x + 0.010, y - 0.103, hz - 0.060), (x + 0.026, y - 0.098, hz - 0.052)], 0.0032, material("mouth", "#8e3b34", rough=0.6))
    if long:
        ball("hair-2", (x, y + 0.055, hz - 0.12), 0.115, curl, scale=(0.95, 0.5, 1.5))
    for s in (-1, 1):
        shoulder = (x + s * 0.185, y, z + 0.50)
        if cup and s == 1:
            pts = [shoulder, (x + 0.235, y - 0.05, z + 0.32), (x + 0.20, y - 0.20, z + 0.27), (x + 0.10, y - 0.25, z + 0.42)]
        else:
            pts = [shoulder, (x + s * 0.235, y - 0.02, z + 0.30), (x + s * 0.225, y - 0.09, z + 0.08), (x + s * 0.17, y - 0.17, z - 0.06)]
        tube("arm", pts, 0.047, cloth)
    if cup:
        ball("hand", (x + 0.095, y - 0.255, z + 0.445), 0.036, flesh)
        lathe("cup", [(0.0, 0.0), (0.03, 0.0), (0.038, 0.09), (0.034, 0.09), (0.028, 0.01), (0.0, 0.01)], material("cup", "#f3f0e6", rough=0.3), at=(x + 0.07, y - 0.285, z + 0.43))


def reader(x=0.12, y=DEPTH + 0.5, top="#3d6a8f", hair="#1f1a1c", skin="#d8a888"):
    """A student at the desk by the window, lamp on, head over the papers."""
    person(x, y, top=top, hair=hair, skin=skin, height=-0.12, lean=0.10)
    wood = material("desk", "#a5744a", rough=0.5)
    box("desk", -0.95, 0.95, DEPTH + 0.02, DEPTH + 0.42, -0.02, 0.025, wood, bevel=0.004)
    steel = material("lamp-arm", "#2c3038", rough=0.35, metal=0.6)
    tube("lamp-1", [(-0.38, DEPTH + 0.24, 0.03), (-0.44, DEPTH + 0.24, 0.33), (-0.25, DEPTH + 0.22, 0.60)], 0.011, steel)
    lathe("lamp-foot", [(0.0, 0.02), (0.08, 0.018), (0.085, 0.0)], steel, at=(-0.38, DEPTH + 0.24, 0.025))
    head = lathe("lamp-head", [(0.025, 0.10), (0.045, 0.09), (0.10, 0.0), (0.095, 0.0), (0.04, 0.085)], material("lamp-shade", "#e4572e", rough=0.4), at=(0, 0, 0))
    head.location = (-0.22, DEPTH + 0.22, 0.54)
    head.rotation_euler = (0, math.radians(-24), 0)


def books(x, y, z, colours=("#24508f", "#e4572e", "#f0b542"), width=0.34, seed=2):
    rnd = random.Random(seed)
    for i, c in enumerate(colours):
        w, h = width * rnd.uniform(0.86, 1.0), rnd.uniform(0.045, 0.062)
        o = rnd.uniform(-0.02, 0.02)
        box("cover", x - w / 2 + o, x + w / 2 + o, y - 0.11, y + 0.11, z, z + h, material("cover", c, rough=0.45), bevel=0.006)
        box("pages", x - w / 2 + o + 0.012, x + w / 2 + o + 0.003, y - 0.113, y + 0.10, z + 0.008, z + h - 0.008, material("pages", "#f6efdd", rough=0.9))
        z += h
    return z


def blind(cover=0.5, colour="#f2e3c2", y=DEPTH + 0.03, slats=False):
    top = H - 0.02
    low = top - (H - 0.06) * cover
    if not slats:
        mat = material("blind", colour, rough=0.95, translucent=0.55)
        box("blind", -W / 2 + 0.05, W / 2 - 0.05, y, y + 0.004, low, top, mat)
        box("blind-bar", -W / 2 + 0.05, W / 2 - 0.05, y - 0.012, y + 0.012, low - 0.02, low + 0.006, material("blind-bar", "#e9d8b3", rough=0.7), bevel=0.004)
        return
    mat = material("slat", colour, rough=0.45, translucent=0.15)
    z = top
    while z > low:
        slat = box("slat", -W / 2 + 0.05, W / 2 - 0.05, -0.014, 0.014, -0.0012, 0.0012, mat)
        slat.location = (0, y, z)
        slat.rotation_euler = (math.radians(38), 0, 0)
        z -= 0.034


def lantern(x=0.1, y=1.3, z=1.36, r=0.25, warm="#ffc37a", power=62, on=True):
    tube("cord", [(x, y, CEILING), (x, y, z + r)], 0.005, material("cord", "#2a2a2e"))
    ball("lantern", (x, y, z), r, material("lantern", "#fff3dd", rough=0.9, emit=warm if on else None, power=2.6 if on else 0), scale=(1, 1, 0.94), sub=4)
    if on:
        light("lantern", "POINT", (x, y - 0.3, z - 0.32), power, warm, size=0.25)


def garland(z=1.62, y=DEPTH + 0.06, on=True, colours=("#ffd08a",)):
    wire = material("wire", "#1f2a22", rough=0.7)
    pts = [(-W / 2 + 0.03 + (W - 0.06) * i / 12, y, z - 0.11 * math.sin(math.pi * ((i % 6) / 6))) for i in range(13)]
    tube("wire", pts, 0.0035, wire)
    for i, p in enumerate(pts):
        c = colours[i % len(colours)]
        ball("bulb", (p[0], p[1] - 0.004, p[2] - 0.022), 0.0165, material("fairy", "#fff0d0", emit=c if on else None, power=26 if on else 0), sub=2)


def kitchen(seed=4):
    rnd = random.Random(seed)
    y1 = DEPTH + ROOM_D
    wood = material("kitchen-board", "#b98452", rough=0.55)
    for z in (0.86, 1.32):
        box("board", -1.3, 1.3, y1 - 0.24, y1, z - 0.018, z + 0.008, wood, bevel=0.003)
        x = -1.2
        while x < 1.2:
            c = rnd.choice(("#f4efe2", "#e4572e", "#2d6f8f", "#f0b542", "#dfe6e2", "#7fae8b"))
            kind = rnd.choice(("jar", "plates", "mug", "bowl"))
            mat = material("ware", c, rough=0.35, coat=0.3)
            at = (x + 0.08, y1 - 0.13, z + 0.008)
            if kind == "jar":
                h = rnd.uniform(0.14, 0.24)
                lathe("jar", [(0, 0), (0.055, 0), (0.06, h * 0.8), (0.045, h * 0.86), (0.05, h), (0, h)], mat, at=at, steps=24)
            elif kind == "mug":
                lathe("mug", [(0, 0), (0.042, 0), (0.046, 0.1), (0.04, 0.1), (0.036, 0.01), (0, 0.01)], mat, at=at, steps=24)
            elif kind == "bowl":
                lathe("bowl", [(0, 0), (0.04, 0), (0.085, 0.07), (0.08, 0.07), (0.035, 0.01), (0, 0.01)], mat, at=at, steps=24)
            else:
                for i in range(5):
                    lathe("plate", [(0, 0), (0.05, 0), (0.095, 0.012), (0.095, 0.016), (0, 0.006)], mat, at=(at[0], at[1], at[2] + i * 0.014), steps=28)
            x += rnd.uniform(0.17, 0.28)


def bicycle(x=0.05, z=1.28):
    y = DEPTH + ROOM_D - 0.10
    tyre, steel = material("tyre", "#24262b", rough=0.8), material("bike", "#e4572e", rough=0.3, coat=0.4)
    for dx in (-0.42, 0.42):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.27, minor_radius=0.014, major_segments=64, minor_segments=10, location=(x + dx, y, z), rotation=(math.pi / 2, 0, 0))
        bpy.context.object.data.materials.append(tyre)
        for i in range(9):
            a = math.pi * i / 9
            tube("spoke", [(x + dx - 0.26 * math.cos(a), y, z - 0.26 * math.sin(a)), (x + dx + 0.26 * math.cos(a), y, z + 0.26 * math.sin(a))], 0.0018, material("spoke", "#9aa0a8", rough=0.4))
    a, b, c, d, e = (-0.42, 0), (-0.08, 0), (-0.17, 0.34), (0.27, 0.36), (0.42, 0)
    for p, q in ((a, b), (b, c), (c, a), (c, d), (d, b), (d, e)):
        tube("bar", [(x + p[0], y, z + p[1]), (x + q[0], y, z + q[1])], 0.014, steel)
    tube("handle", [(x + 0.27, y, z + 0.36), (x + 0.25, y, z + 0.45), (x + 0.36, y, z + 0.48)], 0.011, tyre)
    box("saddle", x - 0.27, x - 0.09, y - 0.04, y + 0.03, z + 0.38, z + 0.41, tyre, bevel=0.012)


def laundry(z=1.12, y=DEPTH + 0.30):
    tube("line", [(-W / 2 - 0.2, y, z + 0.03), (0, y, z), (W / 2 + 0.2, y, z + 0.03)], 0.004, material("line", "#efe9da"))
    shirt = [(-0.15, 0), (-0.06, 0.012), (0, -0.02), (0.06, 0.012), (0.15, 0), (0.235, -0.13), (0.17, -0.18), (0.135, -0.13), (0.14, -0.47), (-0.14, -0.47), (-0.135, -0.13), (-0.17, -0.18), (-0.235, -0.13)]
    for x, c, k in ((-0.33, "#f4efe4", 0.95), (0.06, "#e4572e", 0.86), (0.41, "#3f7fb5", 0.8)):
        plate("shirt", [(x + px * k, z + 0.005 + pz * k) for px, pz in shirt], y, 0.006, material("shirt", c, rough=0.95, translucent=0.35), bevel=0.004, handles="VECTOR")


def tulips(x=0.0, y=0.03, z=0.0, colour="#e4572e", vase="#e9eef2", size=1.0, seed=8):
    rnd = random.Random(seed)
    k = size
    lathe("vase", [(0, 0), (0.05 * k, 0), (0.062 * k, 0.07 * k), (0.042 * k, 0.17 * k), (0.05 * k, 0.21 * k), (0.045 * k, 0.21 * k), (0.036 * k, 0.17 * k), (0, 0.15 * k)],
          material("vase", vase, rough=0.2, coat=0.6), at=(x, y, z))
    stem, bloom = material("stem", "#4c8a4a", rough=0.6), material("tulip", colour, rough=0.5, translucent=0.2)
    for i in range(8):
        a = 2 * math.pi * i / 8 + rnd.uniform(-0.3, 0.3)
        r = rnd.uniform(0.05, 0.14) * k
        h = rnd.uniform(0.34, 0.46) * k
        p = (x + r * math.cos(a), y + r * math.sin(a) * 0.6, z + h)
        tube("stem", [(x, y, z + 0.14 * k), (x + r * 0.3 * math.cos(a), y, z + h * 0.6), p], 0.004 * k, stem)
        ball("tulip", (p[0], p[1], p[2] + 0.022 * k), 0.03 * k, bloom, scale=(0.82, 0.82, 1.3), sub=3)
        tube("blade", [(x, y, z + 0.15 * k), (x + r * 1.1 * math.cos(a + 0.5), y - 0.01, z + h * 0.55), (x + r * 1.7 * math.cos(a + 0.5), y - 0.02, z + h * 0.72)], 0.0065 * k, stem)


def aquarium(on=True):
    y0 = DEPTH + 0.18
    box("tank-stand", -0.5, 0.5, y0, y0 + 0.36, -0.86, 0.06, material("tank-stand", "#3a2a22", rough=0.6))
    water = material("water", "#1b8fa3", rough=0.2, emit="#34c6d8" if on else None, power=1.5 if on else 0)
    box("water", -0.47, 0.47, y0 + 0.10, y0 + 0.34, 0.07, 0.55, water)
    box("tank-lid", -0.5, 0.5, y0, y0 + 0.36, 0.55, 0.61, material("tank-lid", "#1c1e24", rough=0.4), bevel=0.006)
    weed = material("weed", "#2fae62", rough=0.7, emit="#1f7a44" if on else None, power=0.5 if on else 0)
    rnd = random.Random(3)
    for i in range(12):
        x = rnd.uniform(-0.42, 0.42)
        tube("weed", [(x, y0 + 0.08, 0.07), (x + 0.03, y0 + 0.08, 0.2), (x - 0.02, y0 + 0.08, 0.27), (x + 0.03, y0 + 0.08, 0.27 + rnd.uniform(0, 0.16))], 0.009, weed)
    for x, z, c in ((-0.2, 0.36, "#ff8a3c"), (0.16, 0.27, "#ffb13c"), (0.27, 0.44, "#ff6a3c")):
        fish = material("fish", c, rough=0.4, emit=c if on else None, power=0.9 if on else 0)
        ball("fish", (x, y0 + 0.06, z), 0.045, fish, scale=(1.35, 0.4, 0.72))
        plate("fin", [(x + 0.05, z), (x + 0.105, z + 0.04), (x + 0.105, z - 0.04)], y0 + 0.06, 0.004, fish, bevel=0.001)
    if on:
        light("tank", "AREA", (0, DEPTH + 0.6, 0.9), 16, "#5fd6e6", size=0.7, rot=(math.radians(0), 0, 0))


def telescope(x=0.05, y=DEPTH + 0.5):
    brass, dark = material("brass", "#d9a441", rough=0.25, metal=0.9), material("scope", "#24427a", rough=0.35, coat=0.4)
    tube("scope", [(x + 0.24, y + 0.2, 0.28), (x - 0.18, y - 0.16, 0.72)], 0.05, dark)
    tube("scope-end", [(x - 0.15, y - 0.13, 0.69), (x - 0.21, y - 0.19, 0.75)], 0.06, brass)
    for a in (0.6, 2.6, 4.7):
        tube("leg", [(x + 0.03, y, 0.45), (x + 0.03 + 0.35 * math.cos(a), y + 0.3 * math.sin(a), -0.86)], 0.013, brass)


def dog(x=0.1, y=0.03, z=0.02):
    fur, dark, nose = material("dog", "#c98a4b", rough=0.95), material("dog-ear", "#7d4d28", rough=0.95), material("dog-nose", "#1d1a1c", rough=0.3)
    ball("dog-chest", (x, y + 0.24, z + 0.02), 0.17, fur, scale=(0.95, 0.8, 1.35))
    ball("dog-head", (x, y + 0.14, z + 0.34), 0.112, fur, scale=(0.95, 0.95, 0.95))
    ball("dog-snout", (x, y + 0.035, z + 0.305), 0.062, material("dog-light", "#ead3b0", rough=0.95), scale=(0.95, 1.25, 0.8))
    ball("dog-nose", (x, y - 0.04, z + 0.325), 0.02, nose, scale=(1.2, 0.8, 0.85))
    for s in (-1, 1):
        ball("dog-ear", (x + s * 0.105, y + 0.15, z + 0.33), 0.066, dark, scale=(0.5, 0.75, 1.45))
        ball("dog-eye", (x + s * 0.042, y + 0.048, z + 0.37), 0.0125, nose, sub=2)
        tube("dog-leg", [(x + s * 0.09, y + 0.22, z + 0.08), (x + s * 0.09, y + 0.08, z + 0.05), (x + s * 0.09, y - 0.03, z + 0.03)], 0.036, fur)
        ball("dog-paw", (x + s * 0.09, y - 0.045, z + 0.03), 0.04, fur, scale=(1.0, 1.25, 0.8))


def guitar(x=0.5, z=1.05):
    y = DEPTH + ROOM_D - 0.06
    wood, dark = material("guitar", "#c8752f", rough=0.3, coat=0.5), material("guitar-dark", "#2b1c16", rough=0.5)
    body = [(x - 0.10, z + 0.16), (x - 0.095, z + 0.06), (x - 0.15, z - 0.08), (x - 0.12, z - 0.21), (x, z - 0.245), (x + 0.12, z - 0.21), (x + 0.15, z - 0.08), (x + 0.095, z + 0.06), (x + 0.10, z + 0.16), (x, z + 0.205)]
    plate("guitar", body, y, 0.06, wood, bevel=0.008)
    box("neck", x - 0.022, x + 0.022, y - 0.05, y - 0.03, z + 0.05, z + 0.66, dark, bevel=0.003)
    box("head", x - 0.034, x + 0.034, y - 0.05, y - 0.03, z + 0.64, z + 0.77, wood, bevel=0.006)
    ball("hole", (x, y - 0.036, z + 0.03), 0.045, dark, scale=(1, 0.12, 1))


# --------------------------------------------- the papers of a move, on the sill

SILL = (-0.03, 0.0)  # y, z of the middle of the sill


def paper(x=0.0, tilt=-14, w=0.36, h=0.50, lines=True, stamp=None, y=0.02, z=0.0, turn=0.0, colour="#fbf8ef", title=None):
    """A sheet standing on the sill, leaning back."""
    root = bpy.data.objects.new("paper", None)
    bpy.context.collection.objects.link(root)
    root.location = (x, y, z + 0.004)
    root.rotation_euler = (math.radians(tilt), 0, math.radians(turn))
    parts = [box("sheet", -w / 2, w / 2, 0, 0.006, 0, h, material("sheet", colour, rough=0.9), bevel=0.002)]
    ink = material("ink", "#4a5470", rough=0.9)
    if title:
        parts.append(box("title", -w * 0.34, w * 0.34, -0.002, 0.001, h * 0.82, h * 0.89, material("title", title, rough=0.8)))
    if lines:
        for i in range(7):
            zz = h * (0.72 - i * 0.075)
            parts.append(box("line", -w * 0.36, w * (0.36 if i % 3 else 0.18), -0.002, 0.001, zz, zz + 0.008, ink))
    if stamp:
        red = material("stamp-ink", stamp, rough=0.8)
        for major, minor in ((0.066, 0.0055), (0.047, 0.003)):
            bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=56, minor_segments=8, location=(w * 0.17, -0.002, h * 0.19), rotation=(math.pi / 2, 0, 0))
            ring = bpy.context.object
            ring.scale = (1, 1, 0.5)
            ring.data.materials.append(red)
            parts.append(ring)
        for i in range(3):
            parts.append(box("mark", w * 0.17 - 0.028 + i * 0.005, w * 0.17 + 0.028 - i * 0.006, -0.0035, 0.001, h * 0.19 + 0.012 - i * 0.017, h * 0.19 + 0.020 - i * 0.017, red))
    for part in parts:
        part.parent = root
    return root


def mortarboard(x, y, z):
    cloth, gold = material("cap", "#20264a", rough=0.85), material("tassel", "#f0b542", rough=0.6)
    lathe("cap", [(0.095, 0.0), (0.10, 0.07), (0.0, 0.085)], cloth, at=(x, y, z))
    board = box("board", -0.17, 0.17, -0.17, 0.17, 0, 0.012, cloth, bevel=0.004)
    board.location = (x, y, z + 0.085)
    board.rotation_euler = (math.radians(9), math.radians(3), math.radians(42))
    tube("string", [(x, y, z + 0.102), (x + 0.10, y - 0.10, z + 0.10), (x + 0.155, y - 0.155, z + 0.06), (x + 0.155, y - 0.16, z - 0.02)], 0.004, gold)
    ball("tassel", (x + 0.155, y - 0.16, z - 0.045), 0.018, gold, scale=(0.8, 0.8, 2.0))


def clock(x, y, z, r=0.135):
    red, face, dark = material("clock", "#e4572e", rough=0.3, coat=0.5), material("clock-face", "#fffaf0", rough=0.6), material("clock-hand", "#20264a", rough=0.6)
    body = lathe("clock", [(0, 0), (r, 0), (r * 1.06, 0.02), (r * 1.06, 0.07), (r, 0.09), (0, 0.09)], red, steps=56)
    body.rotation_euler = (math.pi / 2, 0, 0)
    body.location = (x, y + 0.045, z + r + 0.035)
    dial = lathe("dial", [(0, 0.004), (r * 0.88, 0.004), (r * 0.9, 0)], face, steps=56)
    dial.rotation_euler = (math.pi / 2, 0, 0)
    dial.location = (x, y - 0.045, z + r + 0.035)
    c = z + r + 0.035
    for a, length, w in ((math.radians(52), r * 0.5, 0.010), (math.radians(-28), r * 0.72, 0.007)):
        tube("hand", [(x, y - 0.054, c), (x + length * math.sin(a), y - 0.054, c + length * math.cos(a))], w / 2, dark)
    for i in range(12):
        a = 2 * math.pi * i / 12
        ball("tick", (x + r * 0.76 * math.sin(a), y - 0.05, c + r * 0.76 * math.cos(a)), 0.0065, dark, sub=2)
    for s in (-1, 1):
        ball("bell", (x + s * r * 0.62, y, c + r * 1.05), 0.05, material("bell", "#f0b542", rough=0.25, metal=0.7), scale=(1, 1, 0.72))
        tube("foot", [(x + s * r * 0.5, y, c - r * 0.85), (x + s * r * 0.8, y, z)], 0.011, red)


def pencils(x, y, z):
    lathe("cup", [(0, 0), (0.052, 0), (0.056, 0.13), (0.05, 0.13), (0.047, 0.01), (0, 0.01)], material("pencil-cup", "#2d6f8f", rough=0.35, coat=0.4), at=(x, y, z))
    for i, c in enumerate(("#f0b542", "#e4572e", "#3f7a45", "#f4efe4")):
        a = i * 1.7
        top = (x + 0.055 * math.cos(a), y + 0.03 * math.sin(a), z + 0.27 + 0.02 * (i % 2))
        tube("pencil", [(x + 0.01 * math.cos(a), y, z + 0.02), top], 0.0085, material("pencil", c, rough=0.5))
        ball("tip", top, 0.0095, material("tip", "#2a2430"), sub=2)


def rubber_stamp(x, y, z, k=1.0):
    wood, red = material("stamp-wood", "#b06a35", rough=0.35, coat=0.5), material("stamp-base", "#20264a", rough=0.5)
    lathe("stamp", [(0, 0.07 * k), (0.045 * k, 0.07 * k), (0.03 * k, 0.12 * k), (0.026 * k, 0.17 * k), (0.045 * k, 0.215 * k), (0.052 * k, 0.25 * k), (0.038 * k, 0.285 * k), (0, 0.295 * k)], wood, at=(x, y, z))
    lathe("stamp-base", [(0, 0), (0.075 * k, 0), (0.078 * k, 0.01), (0.078 * k, 0.055 * k), (0.06 * k, 0.075 * k), (0, 0.075 * k)], red, at=(x, y, z))


def passport(x, y, z, colour="#7a1f33", tilt=-15, turn=0, k=1.0):
    root = bpy.data.objects.new("passport", None)
    bpy.context.collection.objects.link(root)
    root.location = (x, y, z + 0.004)
    root.rotation_euler = (math.radians(tilt), 0, math.radians(turn))
    w, h = 0.25 * k, 0.35 * k
    gold = material("gold", "#e8bf62", rough=0.35, metal=0.7)
    parts = [
        box("pass-back", -w / 2, w / 2, 0.012, 0.018, 0, h, material("pass", colour, rough=0.5), bevel=0.004),
        box("pass-pages", -w / 2 + 0.004, w / 2 - 0.004, 0.004, 0.013, 0.004, h - 0.004, material("pages", "#f6efdd")),
        box("pass-front", -w / 2, w / 2, 0.0, 0.006, 0, h, material("pass", colour, rough=0.5), bevel=0.004),
        box("pass-line", -w * 0.30, w * 0.30, -0.002, 0.001, h * 0.80, h * 0.835, gold),
        box("pass-line2", -w * 0.22, w * 0.22, -0.002, 0.001, h * 0.16, h * 0.19, gold),
    ]
    for major in (0.058 * k, 0.034 * k):
        bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=0.0035, major_segments=48, minor_segments=8, location=(0, -0.001, h * 0.5), rotation=(math.pi / 2, 0, 0))
        bpy.context.object.data.materials.append(gold)
        parts.append(bpy.context.object)
    parts.append(box("pass-eq", -0.058 * k, 0.058 * k, -0.003, 0.001, h * 0.5 - 0.002, h * 0.5 + 0.002, gold))
    for part in parts:
        part.parent = root


def desk_bell(x, y, z):
    lathe("bell", [(0.095, 0.02), (0.092, 0.045), (0.07, 0.085), (0.035, 0.108), (0, 0.113)], material("bell", "#f0b542", rough=0.18, metal=0.85), at=(x, y, z), steps=48)
    lathe("bell-foot", [(0, 0), (0.105, 0), (0.105, 0.016), (0, 0.018)], material("bell-foot", "#20264a", rough=0.4), at=(x, y, z), steps=48)
    lathe("bell-knob", [(0.012, 0.11), (0.012, 0.128), (0.02, 0.132), (0.016, 0.142), (0, 0.145)], material("bell", "#f0b542", rough=0.18, metal=0.85), at=(x, y, z), steps=24)


def keys(x, y, z):
    """A key ring with a tag, hanging from the frame."""
    brass, tag = material("key", "#e2b04a", rough=0.25, metal=0.85), material("key-tag", "#e4572e", rough=0.45)
    top = z + 0.98
    tube("key-string", [(x, y, z + 1.55), (x, y, top + 0.055)], 0.0045, material("string", "#f4efe4"))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.055, minor_radius=0.006, major_segments=48, minor_segments=10, location=(x, y, top), rotation=(math.pi / 2, 0, 0))
    bpy.context.object.data.materials.append(brass)
    for dx, angle, k in ((-0.045, 12, 1.0), (0.055, -14, 0.88)):
        root = bpy.data.objects.new("key", None)
        bpy.context.collection.objects.link(root)
        root.location = (x + dx * 0.6, y - 0.01, top - 0.05)
        root.rotation_euler = (0, math.radians(angle), 0)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.05 * k, minor_radius=0.014 * k, major_segments=40, minor_segments=10, location=(0, 0, -0.05 * k), rotation=(math.pi / 2, 0, 0))
        parts = [bpy.context.object]
        parts[0].data.materials.append(brass)
        parts.append(box("shank", -0.012 * k, 0.012 * k, -0.008, 0.008, -0.36 * k, -0.10 * k, brass, bevel=0.004))
        for i, zz in enumerate((-0.345, -0.30, -0.255)):
            parts.append(box("bit", 0.0, (0.055 if i != 1 else 0.038) * k, -0.006, 0.006, zz * k - 0.012, zz * k + 0.012, brass, bevel=0.002))
        for part in parts:
            part.parent = root
    label = box("tag", -0.05, 0.05, -0.006, 0.006, -0.20, 0.0, tag, bevel=0.012)
    label.location = (x + 0.012, y - 0.03, top - 0.05)
    label.rotation_euler = (0, math.radians(3), 0)


def umbrella(x, y, z):
    cloth = [material(f"umb{i}", c, rough=0.7, translucent=0.25) for i, c in enumerate(("#e4572e", "#f6efdd"))]
    r, h, n = 0.40, 0.20, 8
    root = bpy.data.objects.new("umbrella", None)
    bpy.context.collection.objects.link(root)
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        verts, faces, m = [], [], 8
        for j in range(m + 1):
            t = j / m
            rr, zz = r * math.sin(t * math.pi / 2), h * math.cos(t * math.pi / 2) - 0.02 * t
            for q in range(5):
                a = a0 + (a1 - a0) * q / 4
                sag = 1 - 0.07 * math.sin(math.pi * q / 4) * t
                verts.append((rr * sag * math.cos(a), rr * sag * math.sin(a), zz + 0.02 * math.sin(math.pi * q / 4) * t))
        for j in range(m):
            for q in range(4):
                b = j * 5 + q
                faces.append((b, b + 1, b + 6, b + 5))
        mesh("gore", verts, faces, cloth[i % 2], smooth=True).parent = root
    steel = material("umb-steel", "#2c3038", rough=0.3, metal=0.7)
    tube("umb-stick", [(0, 0, h + 0.05), (0, 0, -0.46)], 0.009, steel).parent = root
    tube("umb-hook", [(0, 0, -0.44), (0, 0, -0.54), (0.03, 0, -0.585), (0.075, 0, -0.565), (0.08, 0, -0.52)], 0.014, material("umb-hook", "#b06a35", rough=0.35, coat=0.4)).parent = root
    root.location = (x, y, z + 0.50)
    root.rotation_euler = (math.radians(58), math.radians(-24), 0)


def first_aid(x, y, z):
    shell, cross = material("aid", "#f7f5ee", rough=0.35, coat=0.4), material("aid-cross", "#2f8a5b", rough=0.5)
    box("aid", x - 0.20, x + 0.20, y - 0.07, y + 0.07, z, z + 0.29, shell, bevel=0.022)
    box("aid-lid", x - 0.203, x + 0.203, y - 0.073, y + 0.073, z + 0.196, z + 0.202, material("aid-gap", "#c9cfcb", rough=0.6))
    for w, h in ((0.052, 0.15), (0.15, 0.052)):
        box("cross", x - w / 2, x + w / 2, y - 0.078, y - 0.068, z + 0.11 - h / 2, z + 0.11 + h / 2, cross, bevel=0.003)
    tube("aid-handle", [(x - 0.08, y, z + 0.285), (x - 0.075, y, z + 0.345), (x + 0.075, y, z + 0.345), (x + 0.08, y, z + 0.285)], 0.012, material("aid-gap", "#c9cfcb", rough=0.6))


def helmet(x, y, z):
    shell = material("helmet", "#f0b542", rough=0.28, coat=0.6)
    lathe("helmet", [(0.205, 0.0), (0.20, 0.012), (0.158, 0.02), (0.155, 0.08), (0.13, 0.15), (0.08, 0.195), (0, 0.21)], shell, at=(x, y, z), steps=56)
    for s in (-0.045, 0, 0.045):
        tube("rib", [(x + s, y - 0.155, z + 0.05), (x + s, y - 0.12, z + 0.155), (x + s, y, z + 0.212), (x + s, y + 0.12, z + 0.155)], 0.011, shell)


def briefcase(x, y, z, colour="#8a4a2a"):
    leather, brass = material("case", colour, rough=0.45, coat=0.25), material("case-lock", "#e2b04a", rough=0.25, metal=0.85)
    box("case", x - 0.245, x + 0.245, y - 0.065, y + 0.065, z, z + 0.31, leather, bevel=0.022)
    box("case-gap", x - 0.247, x + 0.247, y - 0.067, y + 0.067, z + 0.196, z + 0.203, material("case-dark", "#3b1f14", rough=0.7))
    for s in (-1, 1):
        box("lock", x + s * 0.13 - 0.022, x + s * 0.13 + 0.022, y - 0.074, y - 0.060, z + 0.175, z + 0.228, brass, bevel=0.004)
    tube("case-handle", [(x - 0.07, y, z + 0.305), (x - 0.065, y, z + 0.365), (x + 0.065, y, z + 0.365), (x + 0.07, y, z + 0.305)], 0.013, leather)


def suitcase(x, y, z, colour="#e4572e", k=1.0, turn=0):
    root = bpy.data.objects.new("suitcase", None)
    bpy.context.collection.objects.link(root)
    root.location = (x, y, z)
    root.rotation_euler = (0, 0, math.radians(turn))
    shell, dark = material("suit", colour, rough=0.35, coat=0.4), material("suit-dark", "#20264a", rough=0.5)
    parts = [box("suit", -0.21 * k, 0.21 * k, -0.11 * k, 0.11 * k, 0.045 * k, 0.66 * k, shell, bevel=0.035 * k, seg=5)]
    for i in range(6):
        xx = (-0.145 + i * 0.058) * k
        parts.append(box("rib", xx - 0.008 * k, xx + 0.008 * k, -0.117 * k, -0.105 * k, 0.11 * k, 0.60 * k, shell, bevel=0.004))
    for s in (-1, 1):
        parts.append(ball("wheel", (s * 0.155 * k, 0, 0.026 * k), 0.027 * k, dark, scale=(0.7, 1, 1)))
        parts.append(tube("rod", [(s * 0.075 * k, 0.06 * k, 0.64 * k), (s * 0.075 * k, 0.06 * k, 0.92 * k)], 0.008 * k, material("rod", "#b9c0c8", rough=0.25, metal=0.8)))
    parts.append(box("grip", -0.095 * k, 0.095 * k, 0.045 * k, 0.075 * k, 0.91 * k, 0.94 * k, dark, bevel=0.008))
    parts.append(tube("top-handle", [(-0.06 * k, -0.02 * k, 0.65 * k), (-0.055 * k, -0.02 * k, 0.70 * k), (0.055 * k, -0.02 * k, 0.70 * k), (0.06 * k, -0.02 * k, 0.65 * k)], 0.011 * k, dark))
    for part in parts:
        part.parent = root


def residence_card(x, y, z):
    root = bpy.data.objects.new("card", None)
    bpy.context.collection.objects.link(root)
    root.location = (x, y, z + 0.01)
    root.rotation_euler = (math.radians(-16), math.radians(-5), 0)
    w, h = 0.44, 0.28
    parts = [
        box("card", -w / 2, w / 2, 0, 0.012, 0, h, material("card", "#f3c9bd", rough=0.3, coat=0.5), bevel=0.012),
        box("card-top", -w / 2 + 0.002, w / 2 - 0.002, -0.0025, 0.002, h * 0.80, h - 0.014, material("card-top", "#24508f", rough=0.4)),
        box("card-photo", -w * 0.43, -w * 0.18, -0.003, 0.002, h * 0.16, h * 0.70, material("card-photo", "#dfe6ee", rough=0.6)),
        box("card-chip", w * 0.26, w * 0.40, -0.004, 0.002, h * 0.46, h * 0.66, material("gold", "#e8bf62", rough=0.35, metal=0.7), bevel=0.003),
    ]
    parts.append(ball("card-head", (-w * 0.305, -0.002, h * 0.51), 0.026, material("card-ink", "#5a6787", rough=0.8), scale=(1, 0.15, 1.15)))
    parts.append(ball("card-body", (-w * 0.305, -0.002, h * 0.27), 0.043, material("card-ink", "#5a6787", rough=0.8), scale=(1, 0.1, 0.85)))
    for i in range(4):
        parts.append(box("card-line", -w * 0.10, w * (0.20 if i % 2 else 0.12), -0.003, 0.002, h * (0.62 - i * 0.12), h * (0.62 - i * 0.12) + 0.010, material("card-ink", "#5a6787", rough=0.8)))
    for part in parts:
        part.parent = root


def globe(x, y, z, r=0.15):
    mat = bpy.data.materials.new("globe")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    noise, ramp = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeValToRGB")
    noise.inputs["Scale"].default_value = 9.5
    noise.inputs["Detail"].default_value = 5
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].color = rgb("#3f8fc4")
    ramp.color_ramp.elements[1].color = rgb("#e9c46a")
    ramp.color_ramp.elements[1].position = 0.53
    links.new(noise.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs[0], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 0.3
    brass = material("brass", "#d9a441", rough=0.25, metal=0.9)
    ball("globe", (x, y, z + r + 0.09), r, mat, sub=5)
    bpy.ops.mesh.primitive_torus_add(major_radius=r * 1.10, minor_radius=0.007, major_segments=64, minor_segments=10, location=(x, y, z + r + 0.09), rotation=(math.pi / 2, math.radians(22), 0))
    bpy.context.object.data.materials.append(brass)
    lathe("globe-foot", [(0, 0), (0.09, 0), (0.085, 0.014), (0.02, 0.03), (0.014, 0.085), (0, 0.09)], brass, at=(x, y, z))


def family_photo(x, y, z):
    root = bpy.data.objects.new("photo", None)
    bpy.context.collection.objects.link(root)
    root.location = (x, y, z + 0.005)
    root.rotation_euler = (math.radians(-13), 0, math.radians(-4))
    w, h = 0.42, 0.34
    wood = material("photo-frame", "#b06a35", rough=0.35, coat=0.4)
    parts = [box("photo-back", -w / 2, w / 2, 0.006, 0.02, 0, h, wood, bevel=0.006), box("photo-bg", -w / 2 + 0.03, w / 2 - 0.03, 0.001, 0.008, 0.03, h - 0.03, material("photo-bg", "#f3dcb2", rough=0.8))]
    for a, b, c, d in ((-w / 2, -w / 2 + 0.034, 0, h), (w / 2 - 0.034, w / 2, 0, h), (-w / 2, w / 2, 0, 0.034), (-w / 2, w / 2, h - 0.034, h)):
        parts.append(box("photo-edge", a, b, -0.012, 0.01, c, d, wood, bevel=0.005))
    for dx, k, c, hair in ((-0.085, 1.0, "#24508f", "#2a1d1a"), (0.02, 0.92, "#e4572e", "#6b3a1f"), (0.105, 0.62, "#3f7a45", "#2a1d1a")):
        parts.append(ball("ph-body", (dx, -0.002, 0.035 + 0.055 * k), 0.062 * k, material("ph-body", c), scale=(0.85, 0.08, 1.1)))
        parts.append(ball("ph-head", (dx, -0.004, 0.035 + 0.155 * k), 0.034 * k, material("ph-skin", "#d8a888"), scale=(0.9, 0.12, 1.05)))
        parts.append(ball("ph-hair", (dx, -0.0025, 0.035 + 0.172 * k), 0.036 * k, material("ph-hair", hair), scale=(1.0, 0.1, 0.8)))
    for part in parts:
        part.parent = root


def piggy(x, y, z, k=1.0):
    pink, dark, gold = material("pig", "#f08d86", rough=0.35, coat=0.5), material("pig-dark", "#7a2f3a", rough=0.6), material("coin", "#f0b542", rough=0.25, metal=0.8)
    ball("pig", (x, y, z + 0.145 * k), 0.13 * k, pink, scale=(1.28, 0.95, 0.94), sub=4)
    snout = lathe("snout", [(0, 0.05 * k), (0.043 * k, 0.05 * k), (0.047 * k, 0.04 * k), (0.047 * k, 0.0)], pink, steps=28)
    snout.rotation_euler = (math.radians(90), 0, math.radians(-38))
    snout.location = (x - 0.115 * k, y - 0.085 * k, z + 0.14 * k)
    for s in (-1, 1):
        ball("nostril", (x - 0.152 * k + s * 0.013 * k, y - 0.128 * k + s * 0.010 * k, z + 0.142 * k), 0.0075 * k, dark, sub=2)
        ball("pig-eye", (x - 0.098 * k + s * 0.036 * k, y - 0.098 * k + s * 0.012 * k, z + 0.196 * k), 0.0095 * k, dark, sub=2)
        bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.032 * k, depth=0.06 * k, location=(x - 0.07 * k + s * 0.055 * k, y - 0.045 * k, z + 0.268 * k))
        ear = bpy.context.object
        ear.rotation_euler = (math.radians(20), math.radians(-24 + s * 14), 0)
        ear.scale = (1, 0.45, 1)
        ear.data.materials.append(pink)
        for t in (-1, 1):
            lathe("trotter", [(0.0, 0.0), (0.030 * k, 0.0), (0.034 * k, 0.07 * k), (0.0, 0.08 * k)], pink, at=(x + s * 0.085 * k, y + t * 0.05 * k, z), steps=20)
    tube("pig-tail", [(x + 0.155 * k, y, z + 0.16 * k), (x + 0.185 * k, y - 0.01, z + 0.175 * k), (x + 0.18 * k, y - 0.02, z + 0.205 * k), (x + 0.165 * k, y - 0.02, z + 0.19 * k)], 0.006 * k, pink)
    coin = lathe("coin", [(0, 0), (0.052 * k, 0), (0.052 * k, 0.010 * k), (0, 0.010 * k)], gold, steps=40)
    coin.rotation_euler = (math.pi / 2, 0, 0)
    coin.location = (x + 0.012 * k, y, z + 0.30 * k)


def laptop(x, y, z, on=True, k=1.0):
    shell, dark = material("laptop", "#c9d0da", rough=0.3, metal=0.7), material("laptop-dark", "#20264a", rough=0.5)
    w, h = 0.46 * k, 0.29 * k
    box("base", x - w / 2, x + w / 2, y - 0.15 * k, y + 0.12 * k, z, z + 0.014 * k, shell, bevel=0.005)
    root = bpy.data.objects.new("lid", None)
    bpy.context.collection.objects.link(root)
    root.location = (x, y + 0.115 * k, z + 0.014 * k)
    root.rotation_euler = (math.radians(-14), 0, 0)
    screen = material("screen", "#f7fafc", rough=0.3, emit="#eaf2ff", power=0.9 if on else 0.25)
    ink, red = material("screen-ink", "#4a5470", rough=0.9), material("screen-red", "#e4572e", rough=0.8)
    parts = [box("lid", -w / 2, w / 2, 0, 0.012 * k, 0, h, dark, bevel=0.006),
             box("screen", -w / 2 + 0.014 * k, w / 2 - 0.014 * k, -0.002, 0.002, 0.018 * k, h - 0.014 * k, screen),
             box("s-title", -w * 0.40, w * 0.02, -0.004, 0.0, h * 0.74, h * 0.82, material("screen-title", "#20264a", rough=0.8)),
             box("s-button", w * 0.12, w * 0.40, -0.004, 0.0, h * 0.16, h * 0.29, red, bevel=0.002)]
    for i in range(3):
        parts.append(box("s-field", -w * 0.40, w * 0.40, -0.004, 0.0, h * (0.60 - i * 0.12), h * (0.60 - i * 0.12) + 0.007 * k, ink))
    for part in parts:
        part.parent = root


def railing(half, z0=-0.02, z1=0.98, y=-0.62, side=True):
    iron = material("iron", "#1d2230", rough=0.4, metal=0.5)
    for z in (z0 + 0.05, z1 - 0.13):
        tube("rail", [(-half, y, z), (half, y, z)], 0.012, iron)
    box("top-rail", -half - 0.02, half + 0.02, y - 0.024, y + 0.024, z1 - 0.02, z1 + 0.012, iron, bevel=0.008)
    n = int(half * 2 / 0.115)
    for i in range(n + 1):
        x = -half + 2 * half * i / n
        tube("bar", [(x, y, z0), (x, y, z1 - 0.01)], 0.0075, iron)
    for i in range(0, n, 1):
        x = -half + 2 * half * (i + 0.5) / n
        bpy.ops.mesh.primitive_torus_add(major_radius=0.036, minor_radius=0.0055, major_segments=28, minor_segments=8, location=(x, y, z1 - 0.075), rotation=(math.pi / 2, 0, 0))
        bpy.context.object.data.materials.append(iron)
    if side:
        for s in (-1, 1):
            for yy in (y + 0.12, y + 0.24, y + 0.36, y + 0.48):
                tube("bar", [(s * half, yy, z0), (s * half, yy, z1 - 0.01)], 0.0075, iron)
            box("top-rail", s * half - 0.024, s * half + 0.024, y, 0.0, z1 - 0.02, z1 + 0.012, iron, bevel=0.008)


# ------------------------------------------------------------- light, camera

def outside(kind):
    world = bpy.data.worlds.new("sky")
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    back = next(n for n in nodes if n.type == "BACKGROUND")
    coord = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    ramp = nodes.new("ShaderNodeValToRGB")
    links.new(coord.outputs["Generated"], sep.inputs[0])
    links.new(sep.outputs["Z"], ramp.inputs[0])
    links.new(ramp.outputs[0], back.inputs["Color"])
    stops = ramp.color_ramp.elements
    if kind == "night":
        # The same half hour after sunset as in street.py.
        stops[0].color, stops[0].position = rgb("#9c94a4"), 0.0
        stops[1].color, stops[1].position = rgb("#3f66a4"), 0.6
        mid = stops.new(0.14)
        mid.color = rgb("#7088b8")
        back.inputs["Strength"].default_value = 0.36
        light("moon", "SUN", (0, 0, 0), 0.08, "#c9d3ea", size=0.25, rot=(math.radians(52), 0, math.radians(-34)))
    else:
        stops[0].color, stops[0].position = rgb("#dfe9f2"), 0.0
        stops[1].color, stops[1].position = rgb("#5b9be0"), 0.6
        back.inputs["Strength"].default_value = 1.05
        light("room-fill", "AREA", (0, DEPTH + 1.0, CEILING - 0.05), 42, "#fff4e2", size=1.6)
        light("sun", "SUN", (0, 0, 0), 5.6, "#fff0d6", size=0.012, rot=(math.radians(48), 0, math.radians(-38)))


def street_lamp(power):
    """The lamps of the street, from below: stucco reads against a dark wall."""
    light("street", "AREA", (-0.9, -3.4, -1.6), power, "#ffd3a0", size=2.4, rot=(math.radians(122), 0, math.radians(-14)))


def camera(cell_w, cell_h, centre_z, distance=15.0, below=3.4):
    cam = bpy.data.cameras.new("cam")
    obj = bpy.data.objects.new("cam", cam)
    bpy.context.collection.objects.link(obj)
    bpy.context.scene.camera = obj
    obj.location = (0, -distance, centre_z - below)
    obj.rotation_euler = (math.pi / 2, 0, 0)
    cam.sensor_fit = "VERTICAL"
    cam.sensor_height = 36
    cam.lens = 36 * distance / cell_h
    cam.shift_y = below / cell_h
    cam.clip_end = 100
    return obj


def render(path):
    scene = bpy.context.scene
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# --------------------------------------------------------------- the scenes
#
# Every scene has two lives: at night the lamp is on, by day the casements
# stand open. "closed" is the same window with nobody at home.

STREET = 62   # how strong the street lamps are at the windows of the first screen


def base(kind, on, angles=None, walls="#e2b071", floor="#8a5a3a", holdout=True, sill=True):
    outside(kind)
    if kind == "night" and STREET:
        street_lamp(STREET)
    wall(holdout=holdout)
    surround(sill=sill)
    reveal()
    if angles is None:
        angles = (0, 0) if kind == "night" else (64, 76)
    if not on:
        angles = (0, 0)
    frame(angles=angles, reflect=(0.05 if on else 0.12) if kind == "night" else (0.14 if on else 0.30))
    room(walls, floor)


def h_cat(n):
    base(n, True, walls="#e09a55"); pendant(on=n == "night"); curtains(open_by=0.75); shelf(); picture(0.8, 1.35, 0.5, 0.62); cat(); plant(-0.33, 0.06, 0.055, 1.25)

def h_tea(n):
    base(n, True, walls="#e8c565"); pendant(-0.45, on=n == "night"); person(0.08, top="#2f6d8f", cup=True); picture(-0.8, 1.45, 0.45, 0.55, "#2f6d5a"); curtains("#f6eedd", 0.9)

def h_lace(n):
    base(n, True, walls="#f0d9a8", angles=(0, 0) if n == "night" else (70, 0)); pendant(0, on=n == "night", power=85); curtains("#fbf4e4", 0.12, through=0.6); flowerbox()

def h_kitchen(n):
    base(n, True, walls="#6fb3a4"); pendant(0.1, 1.2, 1.34, shade="#e4572e", on=n == "night"); kitchen(); plant(0.36, 0.05, 0.055, 0.9, pot="#f3f0e6", seed=7)

def h_student(n):
    base(n, True, walls="#8fae7c")
    reader()
    if n == "night": light("desk", "SPOT", (-0.2, DEPTH + 0.2, 0.60), 9, "#ffd9a0", size=0.05).data.spot_size = 2.3; light("room", "POINT", (0.9, 2.2, 1.5), 62, "#ffb765", size=0.2)
    picture(0.55, 1.5, 0.62, 0.46, "#f0b542"); picture(-0.35, 1.55, 0.36, 0.5, "#24508f")

def h_books(n):
    base(n, True, walls="#c8744a"); lantern(0.35, 1.2, 1.42, 0.2, on=n == "night"); shelf(-0.35, 0.5, 4, 2.4, seed=11); curtains("#7a2f43", 0.86, through=0.25)

def h_tv(n):
    base(n, True, walls="#5f78a8", angles=(0, 0) if n == "night" else (0, 72))
    y1 = DEPTH + ROOM_D
    on = n == "night"
    box("tv", -0.72, 0.42, y1 - 0.09, y1 - 0.03, 0.92, 1.58, material("tv", "#0d1220", rough=0.2, emit="#7fb6ff" if on else None, power=3.2 if on else 0), bevel=0.01)
    if on: light("tv", "AREA", (-0.15, y1 - 0.4, 1.3), 42, "#86b4ff", size=0.8, rot=(math.radians(-90), 0, 0))
    person(0.30, DEPTH + 0.9, top="#39405c", hair="#1c1716", height=-0.12); plant(-0.36, 0.05, 0.055, 1.0, seed=21)

def h_blind(n):
    base(n, True, walls="#f0b86a", angles=(0, 0) if n == "night" else (58, 0)); pendant(0.0, on=n == "night", power=90); blind(0.52); plant(-0.3, 0.05, 0.055, 1.35, seed=9, leaves=34); plant(0.34, 0.05, 0.055, 0.85, pot="#2d6f8f", seed=14)

def h_party(n):
    on = n == "night"
    base(n, True, walls="#d98aa0"); garland(on=on, colours=("#ffd08a", "#ff9a7a", "#9fe0ff")); picture(-0.55, 1.32, 0.5, 0.7, "#24508f"); picture(0.2, 1.42, 0.42, 0.42, "#f0b542"); guitar(0.72, 1.0)
    if on: light("room", "POINT", (0.2, 1.6, 1.5), 52, "#ff9f86", size=0.3)

def h_lantern(n):
    base(n, True, walls="#f2e2c6"); lantern(0.0, 1.25, 1.36, 0.29, on=n == "night"); tulips(0.32, 0.05, 0.055, "#d94a6a"); curtains("#f4efe4", 0.93)

def h_two(n):
    base(n, True, walls="#e6b34f"); pendant(0.0, 1.9, 1.62, on=n == "night"); person(-0.27, top="#e4572e", hair="#5b3420", long=True, turn=0.25); person(0.27, DEPTH + 0.62, top="#2b4a7a", hair="#17120f", skin="#8d5a3c", turn=-0.25, height=0.05); curtains("#efe2c8", 0.94)

def h_slats(n):
    base(n, True, walls="#e8a25c", angles=(0, 0)); pendant(0.1, on=n == "night", power=95); blind(1.0 if n == "night" else 0.62, "#f4e9d2", slats=True); cat(-0.25, 0.03, 0.0, "#d08a4a", flip=-1)

def h_jungle(n):
    base(n, True, walls="#3f7f6e"); pendant(0.2, 1.1, 1.45, shade="#f0b542", on=n == "night", power=95)
    plant(-0.35, 0.05, 0.055, 1.7, seed=31, leaves=40); plant(0.02, 0.05, 0.055, 1.1, pot="#f3f0e6", seed=32); plant(0.37, 0.05, 0.055, 1.5, pot="#24508f", seed=33, leaves=36); plant(-0.6, DEPTH + 1.8, 0.8, 3.0, seed=34, leaves=30)

def h_bike(n):
    base(n, True, walls="#e9d7b0"); pendant(-0.55, 1.6, 1.62, shade="#24508f", on=n == "night", power=85); bicycle(0.05, 1.22); curtains("#24508f", 0.96, through=0.2)

def h_laundry(n):
    base(n, True, walls="#a9c6d8"); laundry(); pendant(0.0, 1.8, 1.6, on=n == "night", power=80)

def h_fish(n):
    base(n, True, walls="#44607e", angles=(0, 0) if n == "night" else (66, 70)); aquarium(n == "night")
    if n == "night": light("room", "POINT", (0.8, 2.4, 1.6), 16, "#ffb765", size=0.2)
    picture(0.5, 1.5, 0.5, 0.4, "#e4572e")

def h_star(n):
    base(n, True, walls="#7f8fd0"); telescope(); pendant(-0.35, 1.7, 1.62, shade="#f0b542", on=n == "night", power=105)
    if n == "night": light("low", "POINT", (0.7, 1.0, 0.1), 14, "#ffb765", size=0.2)
    picture(0.6, 1.45, 0.55, 0.55, "#f0b542", border="#20264a")

def h_dog(n):
    base(n, True, walls="#ecc07a", angles=(68, 74)); dog(0.02); pendant(0.45, 1.6, 1.55, on=n == "night"); picture(-0.7, 1.42, 0.5, 0.4, "#7fae8b")
    if n == "night": light("front", "AREA", (0, -0.7, 0.9), 2.4, "#ffc890", size=0.5, rot=(math.radians(62), 0, 0))

def h_gallery(n):
    base(n, True, walls="#b94a3e"); pendant(0.0, 1.5, 1.6, shade="#f3f0e6", on=n == "night", power=95)
    for x, z, w, h, c in ((-0.75, 1.5, 0.42, 0.52, "#f0b542"), (-0.18, 1.32, 0.5, 0.38, "#24508f"), (0.44, 1.52, 0.4, 0.5, "#7fae8b"), (-0.22, 0.86, 0.4, 0.34, "#e8a090"), (0.42, 0.92, 0.5, 0.4, "#f4efe4")): picture(x, z, w, h, c)
    tulips(-0.33, 0.05, 0.055, "#f0b542", vase="#24508f")

def h_flowers(n):
    base(n, True, walls="#f0cf8a", angles=(0, 0) if n == "night" else (72, 78)); pendant(-0.2, on=n == "night", power=85); flowerbox("#d94a8a", seed=12); shelf(0.7, 0.62, 3, 1.1, seed=17); curtains("#fdf7ea", 0.9)

HOUSE = [h_cat, h_tea, h_lace, h_kitchen, h_student, h_books, h_tv, h_blind, h_party, h_lantern,
         h_two, h_slats, h_jungle, h_bike, h_laundry, h_fish, h_star, h_dog, h_gallery, h_flowers]


def c_curtains(n):
    base(n, False, walls="#6a6f86"); curtains("#dfe3ea", 0.02, through=0.2)

def c_blind(n):
    base(n, False, walls="#6a6f86"); blind(0.98, "#e3e6ec")

def c_dark(n):
    base(n, False, walls="#6a6f86"); curtains("#cfd6e2", 0.8, through=0.2); plant(0.3, 0.05, 0.055, 0.95, seed=5)

def c_half(n):
    base(n, False, walls="#6a6f86"); blind(0.42, "#d9dee8")

CLOSED = [c_curtains, c_blind, c_dark, c_half]



def portraits(x, y, z):
    """Two passport photos, one a little in front of the other."""
    skin, hair, coat = material("ph-skin", "#d8a888"), material("ph-hair", "#2a1d1a"), material("ph-body", "#24508f")
    for dx, dy, dz, turn, lean in ((0.115, 0.055, 0.0, -7, -13), (-0.095, -0.03, 0.0, 6, -15)):
        root = bpy.data.objects.new("portrait", None)
        bpy.context.collection.objects.link(root)
        root.location = (x + dx, y + dy, z + 0.004)
        root.rotation_euler = (math.radians(lean), 0, math.radians(turn))
        w, h = 0.27, 0.35
        parts = [
            box("print", -w / 2, w / 2, 0, 0.006, 0, h, material("print", "#fdfbf5", rough=0.35, coat=0.3), bevel=0.002),
            box("print-bg", -w / 2 + 0.018, w / 2 - 0.018, -0.002, 0.002, 0.018, h - 0.018, material("print-bg", "#cfdfe8", rough=0.6)),
            ball("po-body", (0, -0.002, 0.052), 0.098, coat, scale=(1.0, 0.05, 0.92), sub=4),
            ball("po-neck", (0, -0.004, 0.142), 0.030, skin, scale=(0.9, 0.12, 1.3)),
            ball("po-hair", (0, -0.003, 0.226), 0.066, hair, scale=(0.98, 0.06, 1.05), sub=4),
            ball("po-head", (0, -0.006, 0.208), 0.056, skin, scale=(0.88, 0.10, 1.10), sub=4),
        ]
        # The shoulders end at the edge of the print.
        parts.append(box("print-foot", -w / 2, w / 2, -0.0075, 0.002, 0, 0.018, material("print", "#fdfbf5", rough=0.35, coat=0.3)))
        for part in parts:
            part.parent = root


def coins(x, y, z, count=5, r=0.062, seed=4):
    rng = random.Random(seed)
    gold = material("coin", "#f0b542", rough=0.25, metal=0.8)
    for i in range(count):
        lathe("coin", [(0, 0), (r, 0), (r + 0.001, 0.003), (r + 0.001, 0.014), (r - 0.002, 0.017), (r - 0.010, 0.017), (r - 0.012, 0.014), (0, 0.014)], gold,
              at=(x + rng.uniform(-0.005, 0.005), y + rng.uniform(-0.004, 0.004), z + i * 0.0172), steps=48)


def envelope(x, y, z):
    root = bpy.data.objects.new("envelope", None)
    bpy.context.collection.objects.link(root)
    root.location = (x, y, z + 0.004)
    root.rotation_euler = (math.radians(-14), 0, math.radians(3))
    w, h = 0.48, 0.32
    cover, flap = material("envelope", "#f7efdc", rough=0.85), material("envelope-flap", "#efe3c8", rough=0.85)
    parts = [
        box("envelope", -w / 2, w / 2, 0, 0.012, 0, h, cover, bevel=0.004),
        plate("envelope-flap", [(-w / 2 + 0.004, h - 0.002), (w / 2 - 0.004, h - 0.002), (0.018, h * 0.42), (-0.018, h * 0.42)], -0.007, 0.007, flap, bevel=0.002, handles="VECTOR"),
    ]
    seal = lathe("wax", [(0, 0), (0.044, 0), (0.047, 0.006), (0.040, 0.012), (0.030, 0.012), (0.027, 0.008), (0, 0.008)], material("wax", "#c4421e", rough=0.4, coat=0.4), steps=40)
    seal.rotation_euler = (math.pi / 2, 0, 0)
    seal.location = (0, -0.008, h * 0.45)
    parts.append(seal)
    for part in parts:
        part.parent = root


# The steps of a move. The things stand on the sill, a little larger than life.

def larger(things, k):
    """Runs a builder and scales what it made around the middle of the sill."""
    before = set(bpy.data.objects)
    things()
    root = bpy.data.objects.new("things", None)
    bpy.context.collection.objects.link(root)
    for obj in list(bpy.data.objects):
        if obj not in before and obj is not root and obj.parent is None:
            obj.parent = root
    root.scale = (k, k, k)
    root.location = (0, 0.03 * (1 - k), 0)


def step(things, walls, size=1.6):
    def build(kind, on=True):
        globals().update(STREET=0)
        base(kind, on, walls=walls, angles=(66, 78))
        if kind == "night" and on:
            pendant(0.42, 1.7, 1.62, power=85)
            light("sill", "AREA", (-0.25, -1.05, 1.15), 11, "#ffd3a0", size=0.7, rot=(math.radians(52), 0, math.radians(-14)))
        elif on:
            pendant(0.42, 1.7, 1.62, on=False)
        if on:
            curtains("#f6eedd", 0.95)
        else:
            curtains("#dfe3ea", 0.05, through=0.2)
        larger(things, size)
    return build


def s_apply():
    top = books(0.0, -0.02, 0.0)
    mortarboard(0.0, -0.02, top)

def s_entrance():
    clock(-0.13, -0.02, 0.0); pencils(0.22, -0.02, 0.0)

def s_record():
    paper(0.0, stamp="#d8412b", title="#20264a", w=0.40, h=0.54)

def s_legalise():
    paper(-0.14, stamp="#24508f", w=0.34, h=0.46, y=0.04, title="#a33b22"); rubber_stamp(0.20, -0.05, 0.0, 1.12)

def s_file():
    passport(-0.15, 0.0, 0.0, k=1.12, turn=6); desk_bell(0.20, -0.04, 0.0)

def s_report():
    keys(0.0, 0.0, -0.26)

def s_insurance():
    umbrella(-0.05, -0.02, 0.0)

def s_medical():
    first_aid(0.0, -0.02, 0.0)

def s_vacancy():
    helmet(0.0, 0.0, 0.0)

def s_contract():
    paper(-0.06, w=0.40, h=0.52, title="#2f6d5a", turn=4)
    tube("pen", [(0.20, -0.08, 0.012), (0.33, -0.02, 0.34)], 0.013, material("pen", "#e4572e", rough=0.3, coat=0.5))
    ball("pen-tip", (0.195, -0.083, 0.005), 0.012, material("bell", "#f0b542", rough=0.18, metal=0.85))

def s_setup():
    briefcase(0.0, -0.02, 0.0)

def s_civil():
    family_photo(-0.08, 0.02, 0.0); tulips(0.27, -0.02, 0.0, "#e4572e", size=0.86)

def s_card():
    residence_card(0.0, 0.02, 0.0)

def s_official():
    globe(0.0, -0.01, 0.0, 0.17)

def s_money():
    piggy(0.0, -0.02, 0.0, 1.12)

def s_online():
    laptop(0.0, -0.02, 0.0)

def s_photos():
    portraits(0.0, 0.0, 0.0)

def s_fee():
    paper(-0.10, stamp=None, w=0.30, h=0.50, title="#2f6d5a", y=0.04, turn=3); coins(0.17, -0.05, 0.0, 6); coins(0.29, -0.01, 0.0, 3, seed=9)

def s_letter():
    envelope(0.0, 0.0, 0.0)

STEPS = {
    "apply": (s_apply, "#e8b565", 1.65), "entrance": (s_entrance, "#7fb0a2", 1.65), "record": (s_record, "#d98a5c", 1.6), "legalise": (s_legalise, "#e6c27a", 1.6),
    "file": (s_file, "#8fae7c", 1.6), "report": (s_report, "#7f9fc6", 1.42), "insurance": (s_insurance, "#8aa9cf", 1.12), "medical": (s_medical, "#e3a58f", 1.65),
    "vacancy": (s_vacancy, "#7d9cc0", 1.75), "contract": (s_contract, "#e8b565", 1.5), "setup": (s_setup, "#a9b98a", 1.5), "civil": (s_civil, "#e2c08c", 1.42),
    "card": (s_card, "#7fb0a2", 1.65), "official": (s_official, "#dba06a", 1.6), "money": (s_money, "#8aa9cf", 1.75), "online": (s_online, "#d98a5c", 1.55),
    "photos": (s_photos, "#e2c08c", 1.55), "fee": (s_fee, "#8fae7c", 1.5), "letter": (s_letter, "#7f9fc6", 1.6),
}


def arrive(kind, on=True):
    """Home: a wide balcony door, the suitcase already there."""
    global W, H, TRANSOM, ROOM_W
    keep = (W, H, TRANSOM, ROOM_W)
    W, H, TRANSOM, ROOM_W = 2.36, 2.02, 1.52, 4.6
    globals().update(STREET=0)
    base(kind, True, walls="#e6ac5e", angles=(82, 82), sill=False)
    on = kind == "night"
    lantern(0.30, 1.7, 1.86, 0.23, on=on, power=95)
    garland(1.72, on=on)
    shelf(-1.15, 0.42, 4, 1.3, seed=23)
    picture(0.35, 1.32, 0.62, 0.46, "#24508f")
    picture(1.15, 1.42, 0.44, 0.58, "#e4572e")
    curtains("#f6eedd", 0.96)
    suitcase(0.62, -0.30, -0.02, k=1.12, turn=-14)
    cat(-0.70, -0.30, -0.02, size=1.25, flip=-1)
    plant(-1.02, -0.28, -0.02, 1.9, seed=41, leaves=38)
    railing(1.36)
    stone = material("stucco", "#f3efe6", rough=0.85, bump=0.25, bump_scale=60)
    box("slab", -1.5, 1.5, -0.74, 0.0, -0.17, -0.03, stone, bevel=0.02)
    for s in (-1, 1):
        box("bracket", s * 1.02 - 0.08, s * 1.02 + 0.08, -0.5, 0.0, -0.42, -0.17, stone, bevel=0.03)
    if on:
        light("front", "AREA", (-0.3, -1.9, 1.5), 16, "#ffcf98", size=0.9, rot=(math.radians(60), 0, math.radians(-8)))
    result = (W, H)
    W, H, TRANSOM, ROOM_W = keep
    return result


# ------------------------------------------------- cornice, belt, plinth, door
#
# The first three repeat sideways, so they are seen by a parallel camera that
# looks up at the same angle as the one in the street.

LOOK_UP = math.atan(3.4 / 15)


def moulding(name, outline, mat, half=4.0):
    """An outline in (depth, height), pulled along the wall."""
    n = len(outline)
    verts = [(-half, -d, z) for d, z in outline] + [(half, -d, z) for d, z in outline]
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    faces += [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    return mesh(name, verts, faces, mat)


def arc(d0, z0, d1, z1, bulge, n=8):
    """Points of a soft curve between two corners of an outline."""
    out = []
    for i in range(n + 1):
        t = i / n
        k = math.sin(math.pi * t) * bulge
        dx, dz = d1 - d0, z1 - z0
        out.append((d0 + dx * t + dz * k, z0 + dz * t - dx * k))
    return out


def cornice():
    stucco = material("stucco", "#f3efe6", rough=0.85)
    top = [(0, 0.30), (0.05, 0.30)] + arc(0.05, 0.30, 0.10, 0.345, -0.25) + [(0.36, 0.345), (0.36, 0.42)] + arc(0.36, 0.42, 0.45, 0.50, 0.22) + [(0.45, 0.535), (0, 0.56)]
    moulding("corona", top, stucco)
    moulding("bed", [(0, 0.12), (0.03, 0.12)] + arc(0.03, 0.12, 0.055, 0.15, 0.25) + [(0.055, 0.30), (0, 0.30)], stucco)
    moulding("astragal", [(0, -0.10), (0.02, -0.10)] + arc(0.02, -0.10, 0.02, -0.065, -0.6) + [(0, -0.065)], stucco)
    for i in range(-32, 32):
        x = (i + 0.5) * 0.125
        box("dentil", x - 0.036, x + 0.036, -0.105, 0, 0.175, 0.272, stucco, bevel=0.004)
    for i in range(-8, 8):
        x = (i + 0.5) * 0.5
        box("modillion", x - 0.055, x + 0.055, -0.315, 0, 0.292, 0.348, stucco, bevel=0.012)
        box("modillion-2", x - 0.045, x + 0.045, -0.16, 0, 0.268, 0.30, stucco, bevel=0.014)


def belt():
    stucco = material("stucco", "#f3efe6", rough=0.85)
    moulding("belt", [(0, 0), (0.03, 0)] + arc(0.03, 0.0, 0.07, 0.05, -0.25) + [(0.095, 0.05), (0.095, 0.095), (0.07, 0.115), (0, 0.125)], stucco)


def plinth(colour):
    stone = material("stone", colour, rough=0.92, bump=0.5, bump_scale=26)
    box("joint", -6, 6, 0.012, 0.3, -2, 3, material("joint", "#8a8e98", rough=1.0))
    for row in range(-2, 5):
        for i in range(-7, 8):
            x = i + (0.5 if row % 2 else 0.0)
            box("ashlar", x - 0.492, x + 0.492, -0.045, 0.2, row * 0.4 + 0.008, row * 0.4 + 0.392, stone, bevel=0.022)


def parallel_camera(cell_w, cell_h, centre_z):
    cam = bpy.data.cameras.new("cam")
    obj = bpy.data.objects.new("cam", cam)
    bpy.context.collection.objects.link(obj)
    bpy.context.scene.camera = obj
    cam.type = "ORTHO"
    cam.sensor_fit = "HORIZONTAL"
    cam.ortho_scale = cell_w
    obj.rotation_euler = (math.pi / 2 + LOOK_UP, 0, 0)
    obj.location = (0, -15 * math.cos(LOOK_UP), centre_z - 15 * math.sin(LOOK_UP))


def hallway(w, top, on):
    """What one sees through the glass: a staircase under a lamp."""
    paint = material("hall", "#dfa45c", rough=0.9)
    pale = material("hall-pale", "#f2e4cb", rough=0.9)
    deep, half = 3.0, w + 0.5
    box("hall-back", -half, half, deep, deep + 0.04, 0, top + 0.4, paint)
    for s in (-1, 1):
        box("hall-side", s * half - 0.02, s * half + 0.02, 0.27, deep, 0, top + 0.4, paint)
    box("hall-ceiling", -half, half, 0.27, deep, top + 0.38, top + 0.42, pale)
    box("hall-floor", -half, half, 0.27, deep, -0.04, 0.0, material("hall-floor", "#7a4a30", rough=0.4))
    wood = material("hall-stair", "#8d5533", rough=0.5)
    for i in range(9):
        x = -0.55 + i * 0.17
        box("tread", x, half, 1.5, 2.6, 0.0, 0.17 * (i + 1), wood if i % 2 else material("hall-stair-2", "#9c6240", rough=0.5), bevel=0.008)
        tube("baluster", [(x + 0.08, 1.52, 0.17 * (i + 1)), (x + 0.08, 1.52, 0.17 * (i + 1) + 0.78)], 0.014, pale)
    tube("handrail", [(-0.55, 1.52, 0.90), (0.98, 1.52, 2.43)], 0.032, material("rail-wood", "#5a3220", rough=0.4))
    box("runner", -0.42, 0.1, 0.27, 1.5, 0.0, 0.012, material("runner", "#b8382a", rough=0.9))
    ball("hall-lamp", (-0.28, 1.1, 2.42), 0.15, material("hall-lamp", "#fff3dd", rough=0.4, emit="#ffd49a" if on else None, power=5 if on else 0))
    tube("hall-cord", [(-0.28, 1.1, 2.56), (-0.28, 1.1, top + 0.38)], 0.008, material("iron", "#1d2230", rough=0.4, metal=0.5))
    light("hall", "POINT", (-0.28, 0.9, 2.1), 58 if on else 26, "#ffbf78" if on else "#fff1dc", size=0.16)


def door(kind):
    """The way in: a double door under a light, two steps up from the street."""
    outside(kind)
    on = kind == "night"
    stucco = material("stucco", "#f3efe6", rough=0.85, bump=0.25, bump_scale=60)
    stone = material("step", "#b9b6b0", rough=0.9, bump=0.4, bump_scale=30)
    paint = material("door-paint", "#1c5a4c", rough=0.32, coat=0.4)
    brass = material("brass", "#d9a441", rough=0.25, metal=0.9)
    w, h, top = 0.80, 2.18, 2.86
    for name, x0, x1, z0, z1, y0, y1 in (
        ("jamb", -w - 0.24, -w, 0, top + 0.02, -0.07, 0.26), ("jamb", w, w + 0.24, 0, top + 0.02, -0.07, 0.26),
        ("lintel", -w - 0.24, w + 0.24, top, top + 0.24, -0.07, 0.26), ("hood-1", -w - 0.30, w + 0.30, top + 0.24, top + 0.30, -0.16, 0.0),
        ("hood-2", -w - 0.38, w + 0.38, top + 0.30, top + 0.38, -0.26, 0.0),
        ("base", -w - 0.27, -w + 0.0, 0, 0.30, -0.10, 0.1), ("base", w, w + 0.27, 0, 0.30, -0.10, 0.1),
    ):
        box(name, x0, x1, y0, y1, z0, z1, stucco, bevel=0.012)
    hallway(w, top, on)
    box("mullion", -w, w, 0.10, 0.20, h, h + 0.075, paint, bevel=0.01)
    for x in (-w + 0.03, 0.0, w - 0.03):
        box("bar", x - 0.028, x + 0.028, 0.12, 0.18, h + 0.06, top, paint, bevel=0.006)
    box("rail", -w, w, 0.12, 0.18, top - 0.05, top, paint, bevel=0.006)
    box("transom-glass", -w, w, 0.15, 0.154, h + 0.06, top, glass(0.05 if on else 0.22))
    for s in (-1, 1):
        a, b = sorted((s * 0.006, s * (w - 0.004)))
        # stiles and rails around a glass panel and a solid one
        for x0, x1, z0, z1 in ((a, a + 0.13, 0, h), (b - 0.13, b, 0, h), (a, b, 0, 0.22), (a, b, 0.86, 1.0), (a, b, h - 0.14, h)):
            box("leaf", x0, x1, 0.13, 0.19, z0, z1, paint, bevel=0.008)
        box("panel", a + 0.12, b - 0.12, 0.155, 0.185, 0.2, 0.88, paint)
        box("panel-raised", a + 0.18, b - 0.18, 0.140, 0.16, 0.28, 0.80, paint, bevel=0.012)
        box("door-glass", a + 0.12, b - 0.12, 0.158, 0.162, 0.98, h - 0.12, glass(0.05 if on else 0.22))
        tube("pull", [(s * 0.075, 0.12, 1.02), (s * 0.075, 0.07, 1.04), (s * 0.075, 0.07, 1.34), (s * 0.075, 0.12, 1.36)], 0.012, brass)
    box("letter", 0.24, 0.56, 0.122, 0.135, 0.905, 0.955, brass, bevel=0.004)
    for i, (d, z) in enumerate(((0.36, -0.13), (0.70, -0.26))):
        box("step", -w - 0.42 - i * 0.2, w + 0.42 + i * 0.2, -d, 0.3, z, z + 0.13, stone, bevel=0.014)
    # two lanterns
    for s in (-1, 1):
        x = s * (w + 0.52)
        iron = material("iron", "#1d2230", rough=0.4, metal=0.5)
        tube("arm", [(x, 0, 2.2), (x, -0.10, 2.27), (x, -0.20, 2.24)], 0.012, iron)
        lathe("cap", [(0.0, 0.10), (0.03, 0.09), (0.095, 0.02), (0.095, 0.0)], iron, at=(x, -0.2, 2.13), steps=6)
        lathe("lamp", [(0.05, -0.20), (0.075, 0.0)], material("lamp-glass", "#fff3dd", rough=0.4, emit="#ffc37a" if on else None, power=7 if on else 0), at=(x, -0.2, 2.13), steps=6)
        lathe("foot", [(0.0, -0.235), (0.05, -0.20)], iron, at=(x, -0.2, 2.13), steps=6)
        if on:
            light("lamp", "POINT", (x, -0.42, 2.02), 9, "#ffbf78", size=0.08)
    # a clipped bush in a pot on each side of the steps
    rnd = random.Random(6)
    ball("bush-heart", (-(w + 0.52), -0.42, 0.33), 0.19, material("bush-heart", "#23482b", rough=0.9))
    ball("bush-heart", (w + 0.52, -0.42, 0.33), 0.19, material("bush-heart", "#23482b", rough=0.9))
    greens = [material(f"bush{i}", c, rough=0.7, translucent=0.15) for i, c in enumerate(("#3c7a3f", "#4f9150", "#2c5f36"))]
    for s in (-1, 1):
        x = s * (w + 0.52)
        lathe("tub", [(0, -0.26), (0.13, -0.26), (0.17, 0.06), (0.185, 0.06), (0.185, 0.10), (0, 0.10)], material("tub", "#c4583a", rough=0.8), at=(x, -0.42, 0))
        for _ in range(330):
            v = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * rnd.uniform(0.19, 0.235)
            ball("bush", (x + v.x, -0.42 + v.y, 0.33 + v.z), rnd.uniform(0.024, 0.04), rnd.choice(greens), scale=(1.1, 0.9, 0.7), sub=1)


# ------------------------------------------------------------- the street
#
# On the home page every country is a house, and the houses differ in their
# roofs. A gable is drawn in front of the painted wall of the page: the wall
# itself stays transparent and the page cuts its paint to the same outline
# (--set outlines prints it as a CSS polygon).

HOUSE_W = 3.8
GABLE = dict(cell=(HOUSE_W, 3.3), centre=1.2)


def bow(a, b, bulge, n=9):
    """Points from a to b on a soft curve, without the last one."""
    out = []
    for i in range(n):
        t = i / n
        k = math.sin(math.pi * t) * bulge
        dx, dz = b[0] - a[0], b[1] - a[1]
        out.append((a[0] + dx * t - dz * k, a[1] + dz * t + dx * k))
    return out


def both(left):
    """The whole outline from its left half (from the foot to the top)."""
    return left + [(-x, z) for x, z in reversed(left) if abs(x) > 1e-6]


E = HOUSE_W / 2
OUTLINES = {
    "CZ": both([(-E, 0), (-E, 0.52), (-1.50, 0.52)] + bow((-1.50, 0.52), (-0.98, 1.30), -0.24) + [(-0.98, 1.30), (-0.98, 1.42)]
               + bow((-0.86, 1.42), (-0.50, 1.98), -0.22) + [(-0.50, 1.98), (-0.50, 2.06)] + bow((-0.44, 2.06), (0, 2.34), 0.20) + [(0, 2.34)]),
    "PL": both([(-E, 0), (-E, 0.66), (-1.58, 0.66)] + bow((-1.58, 0.66), (-1.18, 1.16), 0.26) + [(-1.18, 1.16), (-1.18, 1.34), (-1.04, 1.34)]
               + bow((-1.04, 1.34), (-0.52, 1.94), -0.26) + [(-0.52, 1.94), (-0.52, 2.10), (0, 2.42)]),
    "NL": both([(-E, 0), (-E, 0.46), (-1.52, 0.46), (-1.52, 0.90), (-1.16, 0.90), (-1.16, 1.34), (-0.80, 1.34), (-0.80, 1.78), (-0.44, 1.78), (-0.44, 2.26), (0, 2.26)]),
    "DE": both([(-E, 0), (0, 2.42)]),
}


def side_by_side(line, d):
    """The line moved sideways by d (to its left), with true corners."""
    out = []
    n = len(line)
    for i, (x, z) in enumerate(line):
        normals = []
        for a, b in ((i - 1, i), (i, i + 1)):
            if a < 0 or b >= n:
                continue
            dx, dz = line[b][0] - line[a][0], line[b][1] - line[a][1]
            size = math.hypot(dx, dz) or 1
            normals.append((-dz / size, dx / size))
        if len(normals) == 1:
            nx, nz = normals[0]
        else:
            (ax, az), (bx, bz) = normals
            k = 1 + ax * bx + az * bz
            nx, nz = (ax + bx) / max(k, 0.35), (az + bz) / max(k, 0.35)
        out.append((x + nx * d, z + nz * d))
    return out


def band(line, outer, inner, y0, y1, mat, bevel=0.01):
    """A flat strip that follows the edge of a gable."""
    a, b = side_by_side(line, outer), side_by_side(line, -inner)
    verts, faces = [], []
    for (ox, oz), (ix, iz) in zip(a, b):
        verts += [(ox, y0, oz), (ix, y0, iz), (ix, y1, iz), (ox, y1, oz)]
    for i in range(len(line) - 1):
        p, q = i * 4, (i + 1) * 4
        faces += [(p + k, q + k, q + (k + 1) % 4, p + (k + 1) % 4) for k in range(4)]
    faces += [(0, 1, 2, 3), tuple(len(verts) - 4 + k for k in (3, 2, 1, 0))]
    obj = mesh("band", verts, faces, mat)
    mod = obj.modifiers.new("bevel", "BEVEL")
    mod.width, mod.segments, mod.limit_method = bevel, 2, "ANGLE"
    return obj


def gable_wall(country):
    """The painted part, for the shadows; a hole in the picture otherwise."""
    outline = OUTLINES.get(country, [(-E, 0), (E, 0)])
    line = [(-E, -3.0)] + outline + [(E, -3.0)]
    n = len(line)
    verts = [(x, 0.0, z) for x, z in line] + [(x, DEPTH, z) for x, z in line]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    obj = mesh("gable-wall", verts, faces, material("plaster", "#808080", rough=0.92))
    obj.is_holdout = HOLDOUT


def loft(x, z, w, h, on, trim, arch=False, sill=True):
    """A small attic window in a frame."""
    warm = material("loft-lit", "#c98a4a", rough=0.6, emit="#ff9a48", power=0.95)
    pane = warm if on else material("loft-pane", "#33475f", rough=0.12, coat=0.6)
    white = material("frame", "#fbfaf5", rough=0.5)
    outline = [(x - w / 2, z), (x - w / 2, z + h)] + (bow((x - w / 2, z + h), (x + w / 2, z + h), 0.42, 12) if arch else []) + [(x + w / 2, z + h), (x + w / 2, z)]
    n = len(outline)
    mesh("loft-pane", [(px, -0.012, pz) for px, pz in outline], [tuple(range(n))], pane)
    band(outline, 0.075, 0.012, -0.06, 0.0, trim, bevel=0.012)
    top = z + h + (0.42 * w if arch else 0)
    box("bar", x - 0.016, x + 0.016, -0.03, -0.012, z, top, white)
    box("bar", x - w / 2, x + w / 2, -0.03, -0.012, z + h * 0.58, z + h * 0.58 + 0.03, white)
    if sill:
        box("loft-sill", x - w / 2 - 0.11, x + w / 2 + 0.11, -0.10, 0.0, z - 0.06, z, trim, bevel=0.012)


def finial(x, z, trim, kind="ball", k=1.0):
    if kind == "ball":
        box("block", x - 0.10 * k, x + 0.10 * k, -0.09, 0.14, z - 0.02, z + 0.10 * k, trim, bevel=0.012)
        ball("ball", (x, 0.02, z + 0.20 * k), 0.105 * k, trim)
    else:
        box("block", x - 0.09 * k, x + 0.09 * k, -0.08, 0.12, z - 0.02, z + 0.10 * k, trim, bevel=0.012)
        lathe("obelisk", [(0.0, 0.62 * k), (0.012 * k, 0.60 * k), (0.062 * k, 0.12 * k), (0.062 * k, 0.09 * k), (0.0, 0.09 * k)], trim, at=(x, 0.02, z), steps=4)
        ball("tip", (x, 0.02, z + 0.64 * k), 0.035 * k, trim)


def string_course(trim, z=0.0, proud=0.13):
    """The moulding between the wall and the roof."""
    moulding("string", [(0, z - 0.16), (0.03, z - 0.16)] + arc(0.03, z - 0.16, proud * 0.75, z - 0.05, -0.22) + [(proud, z - 0.05), (proud, z + 0.02), (proud * 0.7, z + 0.045), (0, z + 0.06)], trim, half=E)


def tiled_slope(width, z0, rise, colours, tile=(0.19, 0.24), y0=0.02, lean=0.9, taper=0.0, round_end=True):
    """Rows of flat tiles, leaning back from the street."""
    rnd = random.Random(12)
    mats = [material(f"tile-{c}", c, rough=0.75) for c in colours]
    rows = int(rise / (tile[1] * 0.72))
    for row in range(rows):
        t = row / max(rows - 1, 1)
        half = width / 2 - taper * t
        z = z0 + rise * row / rows
        y = y0 + lean * rise * row / rows
        n = int(half * 2 / tile[0]) + 1
        for i in range(n + 1):
            x = -half + (i + (0.5 if row % 2 else 0)) * tile[0]
            a, b = max(x - tile[0] / 2 + 0.006, -half), min(x + tile[0] / 2 - 0.006, half)
            if b - a < 0.03:
                continue
            obj = box("tile", a, b, y - 0.03, y + 0.0, z - 0.03, z + tile[1], rnd.choice(mats), bevel=0.012, seg=2)
            obj.rotation_euler = (0, 0, 0)
    half = width / 2 - taper * 0.6
    mesh("under", [(-half, y0 + 0.03, z0 - 0.02), (half, y0 + 0.03, z0 - 0.02), (half, y0 + 0.03 + lean * rise, z0 + rise), (-half, y0 + 0.03 + lean * rise, z0 + rise)], [(0, 1, 2, 3)], mats[0])


def chimney(x, z, y, brick="#b4583f"):
    red = material("chimney", brick, rough=0.9)
    cap = material("stucco", "#f3efe6", rough=0.85)
    box("chimney", x - 0.14, x + 0.14, y, y + 0.28, z - 0.7, z + 0.42, red, bevel=0.01)
    box("cap", x - 0.18, x + 0.18, y - 0.04, y + 0.32, z + 0.42, z + 0.49, cap, bevel=0.012)
    for s in (-1, 1):
        lathe("pot", [(0.0, 0.0), (0.045, 0.0), (0.038, 0.15), (0.0, 0.15)], red, at=(x + s * 0.07, y + 0.14, z + 0.49), steps=16)


def gable(country, kind):
    # The attic of the house on /check is dark until every paper is ready.
    on = kind == "night" and "--attic-dark" not in ARGS
    outside(kind)
    gable_wall(country)
    if kind == "night":
        street_lamp(95)
    trim = material("stucco", "#f3efe6", rough=0.85, bump=0.2, bump_scale=60)
    line = OUTLINES.get(country)
    if country == "SK":
        # Bratislava: a tiled roof with a dormer.
        string_course(trim, 0.04, 0.17)
        tiled_slope(HOUSE_W, 0.12, 1.55, ("#c4573a", "#b84c33", "#d0664a", "#a94632"))
        box("ridge", -E, E, 1.42, 1.56, 1.64, 1.72, material("ridge", "#a94632", rough=0.8), bevel=0.03)
        chimney(1.15, 1.72, 1.2)
        for x in (-0.86, 0.36):
            y = 0.16
            box("dormer", x - 0.36, x + 0.36, y, 1.2, 0.30, 1.10, trim, bevel=0.01)
            hood = [(x - 0.47, 1.10), (x, 1.44), (x + 0.47, 1.10)]
            band(hood, 0.05, 0.03, y - 0.10, 1.4, material("tile-#b84c33", "#b84c33", rough=0.75), bevel=0.01)
            mesh("pediment", [(x - 0.42, y, 1.09), (x + 0.42, y, 1.09), (x, y, 1.40)], [(0, 1, 2)], trim)
            group = bpy.data.objects.new("dormer-window", None)
            bpy.context.collection.objects.link(group)
            before = set(bpy.data.objects)
            loft(x, 0.42, 0.42, 0.52, on, trim, sill=True)
            for obj in set(bpy.data.objects) - before:
                obj.parent = group
            group.location = (0, y, 0)
    elif country == "AT":
        # Vienna: a balustrade with urns before a copper roof.
        string_course(trim, 0.04, 0.17)
        box("rail-1", -E, E, -0.07, 0.10, 0.08, 0.17, trim, bevel=0.01)
        box("rail-2", -E, E, -0.08, 0.11, 0.55, 0.65, trim, bevel=0.014)
        for i in range(27):
            x = -E + 0.21 + i * (HOUSE_W - 0.42) / 26
            lathe("baluster", [(0.0, 0.0), (0.036, 0.0), (0.036, 0.03), (0.020, 0.06), (0.044, 0.16), (0.018, 0.29), (0.034, 0.34), (0.034, 0.38), (0.0, 0.38)], trim, at=(x, 0.02, 0.17), steps=14)
        for x in (-E + 0.1, -0.62, 0.62, E - 0.1):
            box("pier", x - 0.10, x + 0.10, -0.10, 0.13, 0.08, 0.69, trim, bevel=0.012)
            lathe("urn", [(0.0, 0.0), (0.075, 0.0), (0.03, 0.06), (0.03, 0.09), (0.12, 0.20), (0.115, 0.27), (0.14, 0.29), (0.05, 0.33), (0.03, 0.40), (0.0, 0.42)], trim, at=(x, 0.02, 0.69), steps=24)
        copper = material("copper", "#6fae9b", rough=0.55, metal=0.1)
        seam = material("copper-seam", "#5d9a88", rough=0.55, metal=0.1)
        verts = [(-E, 0.35, 0.3), (E, 0.35, 0.3), (E, 0.95, 1.78), (-E, 0.95, 1.78)]
        mesh("mansard", verts, [(0, 1, 2, 3)], copper)
        for i in range(20):
            x = -E + (i + 0.5) * HOUSE_W / 20
            tube("seam", [(x, 0.33, 0.3), (x, 0.93, 1.78)], 0.012, seam)
        box("curb", -E, E, 0.86, 1.05, 1.76, 1.87, seam, bevel=0.03)
        chimney(-1.25, 1.88, 1.2, "#d8cdbb")
        group = bpy.data.objects.new("lucarne", None)
        bpy.context.collection.objects.link(group)
        before = set(bpy.data.objects)
        box("lucarne-body", -0.42, 0.42, 0.0, 0.9, 0.62, 1.22, trim, bevel=0.01)
        plate("lucarne-top", [(-0.46, 1.20), (-0.30, 1.44), (0, 1.55), (0.30, 1.44), (0.46, 1.20)], 0.05, 0.12, trim, handles="VECTOR")
        loft(0, 0.78, 0.44, 0.38, on, trim, arch=True, sill=True)
        for obj in set(bpy.data.objects) - before:
            obj.parent = group
        group.location = (0, 0.36, 0.10)
    elif country == "CH":
        # The Alps: boards under a wide low roof.
        wood = [material(f"board{i}", c, rough=0.8, bump=0.3, bump_scale=18) for i, c in enumerate(("#a5683c", "#98603a", "#b0733f"))]
        dark = material("beam", "#6a3f26", rough=0.75)
        slope = lambda x: 0.32 + (1 - abs(x) / 2.0) * 1.12
        n = 24
        for i in range(n):
            a, b = -1.78 + i * 3.56 / n, -1.78 + (i + 1) * 3.56 / n
            verts = [(a + 0.004, y, 0) for y in (-0.05, 0.05)] + [(b - 0.004, y, 0) for y in (-0.05, 0.05)] + [(a + 0.004, y, slope(a)) for y in (-0.05, 0.05)] + [(b - 0.004, y, slope(b)) for y in (-0.05, 0.05)]
            mesh("board", verts, [(0, 2, 6, 4), (1, 5, 7, 3), (0, 4, 5, 1), (2, 3, 7, 6), (4, 6, 7, 5)], wood[(i * 5) % 3])
        box("sole", -E, E, -0.12, 0.04, -0.12, 0.06, dark, bevel=0.014)
        eaves = [(-2.05, 0.26), (0, 1.50), (2.05, 0.26)]
        band(eaves, 0.0, 0.15, -0.46, -0.40, dark, bevel=0.012)
        band(eaves, 0.10, 0.0, -0.52, 1.2, material("shingle", "#7c7f8a", rough=0.85), bevel=0.012)
        for x in (-1.45, -0.72, 0.0, 0.72, 1.45):
            box("purlin", x - 0.06, x + 0.06, -0.42, 0.02, slope(x) - 0.16, slope(x) - 0.03, dark, bevel=0.01)
        red = material("shutter", "#c8412d", rough=0.55)
        group = bpy.data.objects.new("chalet-window", None)
        bpy.context.collection.objects.link(group)
        before = set(bpy.data.objects)
        for x in (-0.52, 0.52):
            loft(x, 0.34, 0.36, 0.44, on, trim, sill=False)
            for s in (-1, 1):
                box("shutter", x + s * 0.36 - 0.09, x + s * 0.36 + 0.09, -0.04, 0.0, 0.31, 0.81, red, bevel=0.008)
        for obj in set(bpy.data.objects) - before:
            obj.parent = group
        group.location = (0, -0.05, 0)
        flowerbox_at = [(x, -0.16, 0.26) for x in (-0.52, 0.52)]
        rnd = random.Random(4)
        leaf_green, bloom = material("geranium-leaf", "#3f7a45", rough=0.7), material("geranium", "#e2492f", rough=0.6)
        for cx, cy, cz in flowerbox_at:
            box("window-box", cx - 0.26, cx + 0.26, cy - 0.06, cy + 0.06, cz - 0.10, cz, dark, bevel=0.01)
            for _ in range(46):
                ball("bloom", (cx + rnd.uniform(-0.25, 0.25), cy + rnd.uniform(-0.07, 0.05), cz + rnd.uniform(0.0, 0.10)), rnd.uniform(0.020, 0.034), bloom if rnd.random() < 0.5 else leaf_green, sub=1)
    elif country == "DE":
        # Fachwerk: dark timber on the painted wall.
        timber = material("timber", "#54321f", rough=0.8, bump=0.3, bump_scale=20)
        inside = lambda z: E * (1 - z / 2.42)
        for z, h in ((0.02, 0.15), (0.92, 0.13), (1.58, 0.11)):
            half = inside(z + h / 2)
            box("sill-beam", -half, half, -0.05, 0.0, z, z + h, timber, bevel=0.008)
        def strut(x0, z0, x1, z1, w=0.055):
            dx, dz = x1 - x0, z1 - z0
            size = math.hypot(dx, dz)
            nx, nz = -dz / size * w, dx / size * w
            verts = [(x0 + nx, y, z0 + nz) for y in (-0.04, 0.0)] + [(x0 - nx, y, z0 - nz) for y in (-0.04, 0.0)] + [(x1 + nx, y, z1 + nz) for y in (-0.04, 0.0)] + [(x1 - nx, y, z1 - nz) for y in (-0.04, 0.0)]
            mesh("strut", verts, [(0, 2, 6, 4), (1, 5, 7, 3), (0, 4, 5, 1), (2, 3, 7, 6), (0, 1, 3, 2), (4, 6, 7, 5)], timber)
        for s in (-1, 1):
            strut(s * 1.02, 0.15, s * 1.02, 0.95)
            strut(s * 0.44, 0.15, s * 0.44, 1.60)
            strut(s * 1.72, 0.12, s * 1.08, 0.94)
            strut(s * 0.98, 0.18, s * 0.50, 0.94)
            strut(s * 0.86, 1.02, s * 0.48, 1.58)
        strut(0, 1.66, 0, 2.3)
        loft(0, 0.26, 0.52, 0.56, on, trim, sill=True)
        loft(0, 1.12, 0.34, 0.36, on, trim, sill=True)
        roof = [(-2.0, -0.12), (0, 2.44), (2.0, -0.12)]
        band(roof, 0.02, 0.10, -0.20, -0.14, timber, bevel=0.01)
        band(roof, 0.13, 0.0, -0.24, 0.6, material("tile-#b84c33", "#b84c33", rough=0.75), bevel=0.014)
        for side in (-1, 1):
            for i in range(15):
                t = (i + 0.5) / 15
                x, z = side * 2.0 * (1 - t), -0.12 + 2.56 * t
                nx, nz = side * 0.788, 0.616
                obj = box("verge", -0.105, 0.105, -0.27, 0.05, -0.028, 0.028, material(f"tile-{('#c4573a', '#a94632')[i % 2]}", ("#c4573a", "#a94632")[i % 2], rough=0.75), bevel=0.02)
                obj.location = (x + nx * 0.115, 0, z + nz * 0.115)
                obj.rotation_euler = (0, side * math.atan2(2.56, 2.0), 0)
    elif country == "NL":
        # The Hague and Haarlem: a stepped gable with a hoisting beam.
        string_course(trim, 0.03, 0.10)
        for s in (-1, 1):
            for x, z in ((1.71, 0.46), (1.34, 0.90), (0.98, 1.34), (0.62, 1.78)):
                box("coping", s * x - 0.225, s * x + 0.225, -0.10, 0.20, z - 0.005, z + 0.085, trim, bevel=0.014)
        box("coping", -0.50, 0.50, -0.10, 0.20, 2.255, 2.345, trim, bevel=0.014)
        finial(0, 2.34, trim, "ball", 0.95)
        band([(-0.86, 0.62), (0.86, 0.62)], 0.045, 0.045, -0.035, 0.0, trim)
        band([(-0.72, 1.56), (0.72, 1.56)], 0.04, 0.04, -0.035, 0.0, trim)
        for x in (-0.86, 0.86):
            loft(x, 0.14, 0.36, 0.32, on, trim, sill=False)
        green = material("shutter-green", "#1c5a4c", rough=0.45)
        for s in (-1, 1):
            a, b = sorted((s * 0.012, s * 0.25))
            box("loft-door", a, b, -0.03, 0.0, 0.72, 1.36, green, bevel=0.01)
            for z in (0.84, 1.20):
                box("strap", a + 0.02, b - 0.02, -0.042, -0.03, z, z + 0.028, material("iron", "#1d2230", rough=0.4, metal=0.5))
        band([(-0.26, 0.68), (-0.26, 1.39), (0.26, 1.39), (0.26, 0.68)], 0.07, 0.0, -0.055, 0.0, trim, bevel=0.012)
        beam = material("beam", "#6a3f26", rough=0.75)
        box("hoist", -0.05, 0.05, -0.62, 0.1, 1.74, 1.85, beam, bevel=0.01)
        iron = material("iron", "#1d2230", rough=0.4, metal=0.5)
        tube("rope", [(0, -0.52, 1.76), (0, -0.52, 1.52)], 0.009, iron)
        tube("hook", [(0, -0.52, 1.52), (0.035, -0.52, 1.48), (0.03, -0.52, 1.43), (-0.02, -0.52, 1.43)], 0.010, iron)
    else:
        # Telč and Gdańsk: gables with curves, balls and obelisks.
        string_course(trim, 0.03, 0.13)
        band(line, 0.0, 0.15, -0.04, 0.0, trim, bevel=0.008)
        band(line, 0.05, 0.05, -0.10, 0.12, trim, bevel=0.014)
        if country == "CZ":
            for s in (-1, 1):
                finial(s * 1.70, 0.56, trim, "ball")
                finial(s * 0.92, 1.46, trim, "ball", 0.72)
            finial(0, 2.36, trim, "ball", 1.05)
            band([(-0.92, 1.30), (0.92, 1.30)], 0.045, 0.045, -0.06, 0.0, trim)
            loft(-0.42, 0.36, 0.38, 0.50, on, trim, arch=True)
            loft(0.42, 0.36, 0.38, 0.50, on, trim, arch=True)
            rose = lathe("oculus", [(0.0, 0.0), (0.16, 0.0), (0.16, 0.05), (0.22, 0.05), (0.24, 0.0)], trim, steps=40)
            rose.rotation_euler, rose.location = (math.pi / 2, 0, 0), (0, 0, 1.70)
            glow = material("loft-lit", "#c98a4a", rough=0.6, emit="#ff9a48", power=0.95) if on else material("loft-pane", "#33475f", rough=0.12, coat=0.6)
            disc = lathe("oculus-pane", [(0.0, 0.012), (0.162, 0.012), (0.162, 0.0)], glow, steps=40)
            disc.rotation_euler, disc.location = (math.pi / 2, 0, 0), (0, 0, 1.70)
        else:
            for s in (-1, 1):
                finial(s * 1.73, 0.70, trim, "obelisk", 0.95)
                finial(s * 1.11, 1.38, trim, "obelisk", 0.80)
            finial(0, 2.42, trim, "ball", 0.9)
            band([(-1.12, 1.22), (1.12, 1.22)], 0.05, 0.05, -0.07, 0.0, trim)
            for x in (-0.62, 0.0, 0.62):
                loft(x, 0.32, 0.34, 0.58, on, trim, sill=True)
            loft(0, 1.46, 0.34, 0.34, on, trim, arch=True)


GABLES = ("SK", "CZ", "AT", "DE", "CH", "PL", "NL")


def css_outlines():
    """The outline of every painted gable as a CSS polygon for the page."""
    (w, h), centre = GABLE["cell"], GABLE["centre"]
    top = centre + h / 2
    for country, line in OUTLINES.items():
        points = ", ".join(f"{(x + w / 2) / w * 100:.4g}% {(top - z) / h * 100:.4g}%" for x, z in line)
        print(f"CSS {country}: polygon({points})")


# ----------------------------------------------------------------- the runs

def look():
    view = bpy.context.scene.view_settings
    view.view_transform = "AgX"
    try:
        view.look = "AgX - Medium High Contrast"
    except TypeError as error:
        print("LOOK", error)


def shoot(path, build, kind, width, samples, cell=(CELL_W, CELL_H), centre=None, exposure=None, flat=False):
    if os.path.exists(path) and "--force" not in ARGS:
        return
    reset()
    setup_render(width, round(width * cell[1] / cell[0]), samples, True)
    look()
    bpy.context.scene.view_settings.exposure = exposure if exposure is not None else (0.42 if kind == "night" else 0.46)
    build()
    if flat:
        parallel_camera(cell[0], cell[1], centre)
    else:
        camera(cell[0], cell[1], CENTRE if centre is None else centre)
    render(path)
    print("DONE", os.path.basename(path), flush=True)


def shadow_pair(path, build, kind, width, samples, opening=True, **more):
    """The same thing in front of a wall that shows, and the wall alone: the
    difference is the shadow the thing throws (see pack.mjs)."""
    global HOLDOUT
    HOLDOUT = False
    shoot(path + "-with.png", build, kind, width, samples, **more)
    def bare():
        outside(kind)
        wall(opening=opening)
    shoot(path + "-bare.png", bare, kind, width, samples, **more)
    HOLDOUT = True


if __name__ == "__main__":
    out = os.path.abspath(arg("--out", "."))
    os.makedirs(out, exist_ok=True)
    kinds = (arg("--light"),) if arg("--light") else ("night", "day")
    samples = int(arg("--samples", 96))
    width = int(arg("--width", 460))
    which = arg("--set", "all")
    only = arg("--only")
    if which == "outlines":
        css_outlines()
        kinds = ()
    for kind in kinds:
        if which in ("all", "house"):
            for i, scene in enumerate(HOUSE):
                if only and only not in scene.__name__: continue
                shoot(os.path.join(out, f"house-{kind}-{i:02d}.png"), lambda: scene(kind), kind, width, samples)
        if which in ("all", "closed"):
            for i, scene in enumerate(CLOSED):
                shoot(os.path.join(out, f"closed-{kind}-{i:02d}.png"), lambda: scene(kind), kind, width, samples)
        if which in ("all", "steps"):
            for name, (things, walls, size) in STEPS.items():
                if only and only != name: continue
                shoot(os.path.join(out, f"step-{kind}-{name}.png"), lambda: step(things, walls, size)(kind), kind, width, samples)
        if which in ("all", "arrive"):
            shoot(os.path.join(out, f"arrive-{kind}.png"), lambda: arrive(kind), kind, int(width * 2), samples, cell=(CELL_W * 2, CELL_H), centre=0.96)
        if which in ("all", "shade"):
            shadow_pair(os.path.join(out, f"shade-{kind}-window"), lambda: base(kind, False), kind, 480, samples * 2)
            shadow_pair(os.path.join(out, f"shade-{kind}-arrive"), lambda: arrive(kind), kind, 640, samples * 2, cell=(CELL_W * 2, CELL_H), centre=0.96)
        if which in ("all", "gables"):
            for country in GABLES:
                if only and only != country: continue
                more = dict(GABLE)
                attic = "-dark" if "--attic-dark" in ARGS else ""
                shoot(os.path.join(out, f"gable-{kind}-{country.lower()}{attic}.png"), lambda: gable(country, kind), kind, width, samples, **more)
                if "--plain" in ARGS: continue
                HOLDOUT = False
                shoot(os.path.join(out, f"shade-{kind}-gable-{country.lower()}-with.png"), lambda: gable(country, kind), kind, width, samples, **more)
                def alone():
                    outside(kind)
                    gable_wall(country)
                    if kind == "night":
                        street_lamp(95)
                shoot(os.path.join(out, f"shade-{kind}-gable-{country.lower()}-bare.png"), alone, kind, width, samples, **more)
                HOLDOUT = True
        if which in ("all", "house-parts", "door"):
            def tile(build):
                def run():
                    outside(kind)
                    if kind == "night":
                        street_lamp(46)
                    wall(holdout=True, opening=False)
                    build()
                return run
            for name, build, cell, centre, px in () if which == "door" else (("cornice", cornice, (1.0, 0.92), 0.10, 480), ("belt", belt, (1.0, 0.30), 0.02, 480)):
                more = dict(cell=cell, centre=centre, flat=True)
                shoot(os.path.join(out, f"{name}-{kind}.png"), tile(build), kind, px, samples * 2, **more)
                shadow_pair(os.path.join(out, f"shade-{kind}-{name}"), tile(build), kind, px, samples * 2, opening=False, **more)
            def ground():
                outside(kind)
                if kind == "night":
                    street_lamp(40)
                plinth("#a9adb6")
            shoot(os.path.join(out, f"plinth-{kind}.png"), ground, kind, 640, samples * 2, cell=(2.0, 0.8), centre=0.4, flat=True)
            def way_in():
                globals().update(W=1.60, H=2.86)
                wall(holdout=True)
                door(kind)
                globals().update(W=1.18, H=1.86)
            more = dict(cell=(3.4, 3.9), centre=1.62)
            shoot(os.path.join(out, f"door-{kind}.png"), way_in, kind, 760, samples * 2, **more)
            shadow_pair(os.path.join(out, f"shade-{kind}-door"), way_in, kind, 760, samples * 2, opening=False, **more)
