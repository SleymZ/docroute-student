"""The street on the home page: seven whole houses, one per checked country.

Uses the windows, people and roofs of house.py. A house is rendered twice,
once with everybody at home and once with every window dark, and pack.mjs cuts
the dark windows out of the second picture. So the page decides which windows
are lit, and it decides by the data (src/lib/coverage.ts).

  blender -b --factory-startup -P design/house/street.py -- --out <folder> \
      [--only SK] [--light night|day] [--state lit|dark] [--ppm 100] [--samples 160]

Units are metres, z = 0 is the pavement. The camera stands in the street at
the height of a person, so the cornices are seen from below and the wall
itself stays a flat plane: a place on the wall is a place in the picture.
"""
import bpy, json, math, os, random, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import house as h
from house import (arc, arg, ball, band, bow, box, glass, lathe, light, material, mesh, moulding, rgb, tube)

DEPTH = h.DEPTH

# ------------------------------------------------------------ the measures

FOOT = -0.62                 # the bottom edge of the picture, below the kerb
BELT = 2.40                  # the moulding over the ground floor
SILLS = (3.20, 6.40)         # the sills of the two floors
NAME = 9.38                  # the middle of the band with the name of the country
EAVES = 9.86                 # where the wall ends and the roof begins
TOP = 13.80                  # the top edge of the picture
BIG = 1.18                   # the windows are a little larger than in house.py
COLUMN = 0.255               # the windows stand this share of the width off the middle

# Walls are pictures of real plaster, wood and brick, so there is one colour
# for day and night and the light does the rest.
HOUSES = {
    "SK": dict(width=5.0, wall="#9db4c6", trim="#e9ecec", door="#2d5a4e"),
    "CZ": dict(width=4.8, wall="#d6ab7e", trim="#f3e8d8", door="#5b3a26"),
    "AT": dict(width=5.6, wall="#dcbf7c", trim="#f4ecd9", door="#3c4a3a"),
    "DE": dict(width=5.0, wall="#ddd3bb", trim="#5a3a28", door="#6b2f26"),
    "CH": dict(width=5.4, wall="#9a6a48", trim="#5c3a26", door="#7a4a2c"),
    "PL": dict(width=4.8, wall="#cf9f95", trim="#f2e6e0", door="#34435c"),
    "NL": dict(width=4.4, wall="#a15a46", trim="#ece6da", door="#1f4a40"),
}
ORDER = ("study", "work", "family", "business")


def new_group(build, at=(0, 0, 0), scale=(1, 1, 1)):
    """Runs a builder and moves everything it made as one thing."""
    before = set(bpy.data.objects)
    build()
    root = bpy.data.objects.new("group", None)
    bpy.context.collection.objects.link(root)
    for obj in list(bpy.data.objects):
        if obj not in before and obj is not root and obj.parent is None:
            obj.parent = root
    root.location, root.scale = at, scale
    return root


# ------------------------------------------------------------------- light

def sky(kind):
    world = bpy.data.worlds.new("sky")
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    back = next(n for n in nodes if n.type == "BACKGROUND")
    coord, sep, ramp = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeSeparateXYZ"), nodes.new("ShaderNodeValToRGB")
    links.new(coord.outputs["Generated"], sep.inputs[0])
    links.new(sep.outputs["Z"], ramp.inputs[0])
    links.new(ramp.outputs[0], back.inputs["Color"])
    stops = ramp.color_ramp.elements
    if kind == "night":
        # Half an hour after sunset: blue from above, the last light low down.
        stops[0].color, stops[0].position = rgb("#9c94a4"), 0.0
        stops[1].color, stops[1].position = rgb("#3f66a4"), 0.6
        stops.new(0.14).color = rgb("#7088b8")
        back.inputs["Strength"].default_value = 0.36
    else:
        stops[0].color, stops[0].position = rgb("#e4e6e4"), 0.0
        stops[1].color, stops[1].position = rgb("#86aed4"), 0.6
        back.inputs["Strength"].default_value = 0.92
        light("sun", "SUN", (0, 0, 0), 4.3, "#fff1dc", size=0.02, rot=(math.radians(50), 0, math.radians(-36)))


def street_lights(width):
    """Two lamps out of sight on both sides: warm at the doors, gone at the roof."""
    for s in (-1, 1):
        light("lamp", "POINT", (s * (width / 2 + 1.0), -3.8, 3.4), 38, "#ffd2a2", size=0.35)


# ------------------------------------------------------------------- walls

def plaster(name, colour, bump=0.35):
    """Lime plaster: large quiet clouds of colour, a fine grain, a darker foot."""
    key = ("wall", name, colour)
    if key in h.MATERIALS:
        return h.MATERIALS[key]
    mat = bpy.data.materials.new("wall-" + name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = 0.93
    coord = nodes.new("ShaderNodeTexCoord")
    cloud = nodes.new("ShaderNodeTexNoise")
    cloud.inputs["Scale"].default_value, cloud.inputs["Detail"].default_value = 0.9, 4
    links.new(coord.outputs["Object"], cloud.inputs["Vector"])
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    r, g, b, _ = rgb(colour)
    colours = [socket for socket in mix.inputs if socket.type == "RGBA"]
    colours[0].default_value = (r * 0.86, g * 0.86, b * 0.86, 1)
    colours[1].default_value = (min(1, r * 1.07), min(1, g * 1.07), min(1, b * 1.07), 1)
    links.new(cloud.outputs[0], mix.inputs[0])
    result = next(socket for socket in mix.outputs if socket.type == "RGBA")
    # Rain splashes: the lowest metre and a half is a little darker.
    sep, near = nodes.new("ShaderNodeSeparateXYZ"), nodes.new("ShaderNodeMapRange")
    links.new(coord.outputs["Object"], sep.inputs[0])
    links.new(sep.outputs["Z"], near.inputs["Value"])
    near.inputs["From Min"].default_value, near.inputs["From Max"].default_value = 0.0, 2.2
    near.inputs["To Min"].default_value, near.inputs["To Max"].default_value = 0.80, 1.0
    dark = nodes.new("ShaderNodeMix")
    dark.data_type, dark.blend_type = "RGBA", "MULTIPLY"
    dark.inputs[0].default_value = 1.0
    pair = [socket for socket in dark.inputs if socket.type == "RGBA"]
    links.new(result, pair[0])
    links.new(near.outputs[0], pair[1])
    links.new(next(socket for socket in dark.outputs if socket.type == "RGBA"), shader.inputs["Base Color"])
    grain, node = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeBump")
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = 9, 8
    node.inputs["Strength"].default_value, node.inputs["Distance"].default_value = bump, 0.02
    links.new(coord.outputs["Object"], grain.inputs["Vector"])
    links.new(grain.outputs[0], node.inputs["Height"])
    links.new(node.outputs["Normal"], shader.inputs["Normal"])
    h.MATERIALS[key] = mat
    return mat


def brick(colour):
    key = ("brick", colour)
    if key in h.MATERIALS:
        return h.MATERIALS[key]
    mat = bpy.data.materials.new("brick")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = 0.9
    coord, sep, flat, tex = (nodes.new(kind) for kind in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeCombineXYZ", "ShaderNodeTexBrick"))
    links.new(coord.outputs["Object"], sep.inputs[0])
    links.new(sep.outputs["X"], flat.inputs["X"])
    links.new(sep.outputs["Z"], flat.inputs["Y"])
    links.new(flat.outputs[0], tex.inputs["Vector"])
    r, g, b, _ = rgb(colour)
    tex.inputs["Color1"].default_value = (r * 1.12, g * 1.05, b, 1)
    tex.inputs["Color2"].default_value = (r * 0.78, g * 0.78, b * 0.82, 1)
    tex.inputs["Mortar"].default_value = (r * 0.62, g * 0.72, b * 0.8, 1)
    tex.inputs["Scale"].default_value = 1.0
    tex.inputs["Brick Width"].default_value, tex.inputs["Row Height"].default_value = 0.27, 0.095
    tex.inputs["Mortar Size"].default_value = 0.008
    links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    node = nodes.new("ShaderNodeBump")
    node.inputs["Strength"].default_value, node.inputs["Distance"].default_value, node.invert = 0.5, 0.012, True
    links.new(tex.outputs["Fac"], node.inputs["Height"])
    links.new(node.outputs["Normal"], shader.inputs["Normal"])
    h.MATERIALS[key] = mat
    return mat


def cut_wall(x0, x1, z0, z1, openings, mat):
    """One flat wall with rectangular holes."""
    xs = sorted({x0, x1, *(v for a, b, _, _ in openings for v in (a, b))})
    zs = sorted({z0, z1, *(v for _, _, a, b in openings for v in (a, b))})
    verts, faces = [], []
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            x, z = (a + b) / 2, (c + d) / 2
            if any(p < x < q and r < z < s for p, q, r, s in openings):
                continue
            for y, order in ((0.0, (0, 1, 2, 3)), (DEPTH, (3, 2, 1, 0))):
                n = len(verts)
                verts += [(a, y, c), (b, y, c), (b, y, d), (a, y, d)]
                faces.append(tuple(n + i for i in order))
    for a, b, c, d in openings:
        n = len(verts)
        verts += [(a, 0, c), (b, 0, c), (b, 0, d), (a, 0, d), (a, DEPTH, c), (b, DEPTH, c), (b, DEPTH, d), (a, DEPTH, d)]
        faces += [tuple(n + i for i in face) for face in ((0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0))]
    return mesh("facade", verts, faces, mat)


# ----------------------------------------------------- window dressings

def architrave(trim, wide=0.13, hood=True, sill=True, keystone=False, ears=False):
    W, H = h.W, h.H
    a = wide
    for name, x0, x1, z0, z1 in (("l", -W / 2 - a, -W / 2 + 0.004, 0, H), ("r", W / 2 - 0.004, W / 2 + a, 0, H), ("t", -W / 2 - a, W / 2 + a, H - 0.004, H + a)):
        box("arch-" + name, x0, x1, -0.045, 0.02, z0, z1, trim, bevel=0.012)
    if ears:
        for s in (-1, 1):
            x = s * (W / 2 + a + 0.03)
            box("ear", x - 0.05, x + 0.05, -0.045, 0.02, H - 0.26, H + a, trim, bevel=0.01)
    if keystone:
        mesh("key", [(-0.07, -0.085, H - 0.05), (0.07, -0.085, H - 0.05), (0.11, -0.085, H + a + 0.05), (-0.11, -0.085, H + a + 0.05),
                     (-0.07, 0.0, H - 0.05), (0.07, 0.0, H - 0.05), (0.11, 0.0, H + a + 0.05), (-0.11, 0.0, H + a + 0.05)],
             [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], trim)
    if hood:
        z = H + a + 0.05
        box("hood-1", -W / 2 - a - 0.03, W / 2 + a + 0.03, -0.08, 0, z, z + 0.05, trim, bevel=0.012)
        box("hood-2", -W / 2 - a - 0.09, W / 2 + a + 0.09, -0.15, 0, z + 0.05, z + 0.11, trim, bevel=0.016)
    if sill:
        box("sill", -W / 2 - a - 0.07, W / 2 + a + 0.07, -0.17, DEPTH * 0.5, -0.075, 0.0, trim, bevel=0.016)


def consoles(trim):
    """Vienna: a heavy hood on two consoles, with teeth under it."""
    W, H = h.W, h.H
    e = W / 2 + 0.13
    for s in (-1, 1):
        x = s * (e + 0.04)
        box("console", x - 0.05, x + 0.05, -0.12, 0.0, H - 0.20, H + 0.16, trim, bevel=0.025)
    n = 13
    for i in range(n):
        x = -e + 0.09 + i * (2 * e - 0.18) / (n - 1)
        box("tooth", x - 0.026, x + 0.026, -0.10, 0.0, H + 0.115, H + 0.165, trim, bevel=0.004)
    box("hood-1", -e - 0.10, e + 0.10, -0.15, 0.0, H + 0.165, H + 0.21, trim, bevel=0.012)
    box("hood-2", -e - 0.15, e + 0.15, -0.21, 0.0, H + 0.21, H + 0.275, trim, bevel=0.018)


def shutters(colour, open_out=0.52):
    W, H = h.W, h.H
    paint = material("shutter", colour, rough=0.55)
    for s in (-1, 1):
        a, b = sorted((s * (W / 2 + 0.07), s * (W / 2 + 0.07 + open_out)))
        for x0, x1, z0, z1 in ((a, a + 0.07, 0, H), (b - 0.07, b, 0, H), (a, b, 0, 0.09), (a, b, H - 0.09, H), (a, b, H * 0.52, H * 0.52 + 0.08)):
            box("shutter", x0, x1, -0.055, -0.012, z0, z1, paint, bevel=0.006)
        for i in range(24):
            z = 0.10 + i * (H - 0.2) / 24
            box("louvre", a + 0.06, b - 0.06, -0.042, -0.020, z, z + 0.05, paint)


def dots(name, places, mat):
    """Many small round things as one mesh: (x, y, z, radius)."""
    t = (1 + 5 ** 0.5) / 2
    k = math.hypot(1, t)
    points = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    sides = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
             (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    verts, faces = [], []
    for x, y, z, r in places:
        n = len(verts)
        verts += [(x + a / k * r, y + b / k * r, z + c / k * r) for a, b, c in points]
        faces += [(n + a, n + b, n + c) for a, b, c in sides]
    return mesh(name, verts, faces, mat, smooth=True)


def window_box(bloom="#d8412f", seed=3, wood="#5c3a26"):
    """Geraniums in front of the sill."""
    rnd = random.Random(seed)
    dark, leaf, flower = material("window-box", wood, rough=0.8), material("geranium-leaf", "#3f7a45", rough=0.75), material("bloom-" + bloom, bloom, rough=0.6)
    w = h.W / 2 + 0.05
    box("window-box", -w, w, -0.35, -0.16, -0.14, 0.0, dark, bevel=0.012)
    green, red = [], []
    for _ in range(330):
        x, y, z = rnd.uniform(-w, w), rnd.uniform(-0.39, -0.13), rnd.uniform(-0.09, 0.13)
        (red if rnd.random() < 0.42 and z > -0.05 else green).append((x, y, z, rnd.uniform(0.022, 0.038)))
    dots("leaves", green, leaf)
    dots("blooms", red, flower)


def awning(colour="#c4422c", pale="#f3eee2", out=0.62, rolled=False):
    """The striped blind of a shop: this window earns its living."""
    W, H = h.W, h.H
    half, top = W / 2 + 0.16, H + 0.10
    iron = material("iron", "#1d2230", rough=0.4, metal=0.5)
    if rolled:
        roll = lathe("roll", [(0, -half), (0.06, -half), (0.06, half), (0, half)], material("stripe-0", colour, rough=0.85), steps=20)
        roll.rotation_euler, roll.location = (0, math.pi / 2, 0), (0, -0.10, top - 0.05)
        return
    n = 9
    low = top - 0.52
    for i in range(n):
        a, b = -half + i * 2 * half / n, -half + (i + 1) * 2 * half / n
        cloth = material(f"stripe-{i % 2}", (colour, pale)[i % 2], rough=0.9, translucent=0.28)
        mesh("awning", [(a, -0.04, top), (b, -0.04, top), (b, -out, low), (a, -out, low)], [(0, 3, 2, 1)], cloth)
        scallop = [(a, low)] + [(a + (b - a) * t / 6, low - 0.13 - 0.045 * math.sin(math.pi * t / 6)) for t in range(7)] + [(b, low)]
        mesh("valance", [(x, -out, z) for x, z in scallop], [tuple(range(len(scallop)))], cloth)
    for s in (-1, 1):
        tube("awning-arm", [(s * (half - 0.03), 0, low - 0.05), (s * (half - 0.03), -out + 0.02, low)], 0.012, iron)


# -------------------------------------------------------- people and trades

SKINS = ("#e0b08f", "#c98d6b", "#8d5a3c", "#d8a888", "#6e4530", "#efc3a4")
HAIRS = ("#2a1d1a", "#5b3420", "#17120f", "#8a5a2c", "#3b2a22", "#c08a4a")


def head_at(height):
    return -0.10 + height + 0.80


def someone(x, i, top, y=DEPTH + 0.42, height=0.0, long=False, **more):
    h.person(x, y, top=top, skin=SKINS[i % 6], hair=HAIRS[(i * 5 + 1) % 6], long=long, height=height, **more)


def hard_hat(x, y, height, colour="#f0b12e"):
    shell = material("hat", colour, rough=0.3, coat=0.5)
    z = head_at(height) + 0.035
    hat = lathe("hat", [(0.150, 0.0), (0.146, 0.012), (0.118, 0.016), (0.115, 0.05), (0.092, 0.098), (0.05, 0.122), (0, 0.128)], shell, steps=40)
    hat.location, hat.scale = (x, y - 0.01, z), (0.92, 1.06, 1.0)
    tube("hat-rib", [(x, y - 0.13, z + 0.03), (x, y - 0.09, z + 0.10), (x, y, z + 0.132), (x, y + 0.09, z + 0.10)], 0.012, shell)


def vest(x, y, height):
    """A bright vest with two pale bands."""
    orange, pale = material("vest", "#e8702a", rough=0.8), material("vest-band", "#f4f0dc", rough=0.5)
    z = -0.10 + height
    for s in (-1, 1):
        box("vest", x + s * 0.105 - 0.062, x + s * 0.105 + 0.062, y - 0.150, y - 0.05, z + 0.02, z + 0.54, orange, bevel=0.03)
        box("vest-band", x + s * 0.105 - 0.063, x + s * 0.105 + 0.063, y - 0.154, y - 0.06, z + 0.23, z + 0.285, pale, bevel=0.01)


def cook_hat(x, y, height):
    white = material("cook", "#fbf8f0", rough=0.9)
    z = head_at(height) + 0.055
    lathe("cook-band", [(0.102, 0), (0.104, 0.10), (0, 0.10)], white, at=(x, y, z), steps=32)
    for i in range(7):
        a = 2 * math.pi * i / 7
        ball("cook-puff", (x + 0.062 * math.cos(a), y + 0.055 * math.sin(a), z + 0.145), 0.068, white)
    ball("cook-puff", (x, y, z + 0.17), 0.085, white)


def apron(x, y, height, colour="#f3eee2"):
    z = -0.10 + height
    box("apron", x - 0.125, x + 0.125, y - 0.158, y - 0.05, z - 0.3, z + 0.42, material("apron-" + colour, colour, rough=0.95), bevel=0.03)


def tie(x, y, height, colour="#a5382a"):
    z = -0.10 + height
    box("collar", x - 0.075, x + 0.075, y - 0.105, y, z + 0.55, z + 0.61, material("collar", "#f7f4ec", rough=0.9), bevel=0.012)
    box("tie", x - 0.022, x + 0.022, y - 0.150, y - 0.10, z + 0.24, z + 0.56, material("tie-" + colour, colour, rough=0.7), bevel=0.008)


def counter(top="#a5744a", front="#c9a06c"):
    box("counter", -1.05, 1.05, DEPTH - 0.02, DEPTH + 0.24, 0.02, 0.07, material("counter", top, rough=0.45), bevel=0.008)


def loaves(seed=2):
    rnd = random.Random(seed)
    crust = [material(f"crust{i}", c, rough=0.7) for i, c in enumerate(("#c98743", "#b5702f", "#dba05a"))]
    for i in range(7):
        x = -0.50 + i * 0.105
        ball("loaf", (x, DEPTH + 0.10 + rnd.uniform(-0.03, 0.03), 0.115), 0.058, rnd.choice(crust), scale=(1.0, 1.35, 0.78))


def shelves(goods, x=0.0, z0=0.72, rows=3, width=1.9, seed=3):
    """A wall of goods behind the keeper of the shop."""
    rnd = random.Random(seed)
    wood = material("shop-wood", "#7a4b2e", rough=0.6)
    y = DEPTH + h.ROOM_D - 0.28
    for r in range(rows):
        z = z0 + r * 0.40
        box("shop-shelf", x - width / 2, x + width / 2, y, y + 0.26, z, z + 0.035, wood, bevel=0.004)
        n = 9
        for i in range(n):
            px = x - width / 2 + (i + 0.5) * width / n
            goods(px, y + 0.12, z + 0.035, rnd)


def jar(x, y, z, rnd):
    colour = rnd.choice(("#c4422c", "#e0a035", "#5d8a62", "#2f6d8f", "#e9dcc0"))
    tall = rnd.uniform(0.15, 0.24)
    lathe("jar", [(0, 0), (0.062, 0), (0.066, tall * 0.8), (0.04, tall), (0, tall)], material("jar-" + colour, colour, rough=0.35, coat=0.4), at=(x, y, z), steps=20)


def bread(x, y, z, rnd):
    colour = rnd.choice(("#c98743", "#b5702f", "#dba05a"))
    ball("bread", (x, y, z + 0.06), 0.085, material("bread-" + colour, colour, rough=0.75), scale=(0.95, 1.1, 0.72))


def book_row(x, y, z, rnd):
    for i in range(3):
        colour = rnd.choice(("#24508f", "#c4422c", "#e0a035", "#5d8a62", "#e9dcc0"))
        tall = rnd.uniform(0.20, 0.30)
        box("book", x - 0.09 + i * 0.062, x - 0.036 + i * 0.062, y - 0.08, y + 0.08, z, z + tall, material("book-" + colour, colour, rough=0.6), bevel=0.004)


def plan_on_wall(x, z, w=0.62, ht=0.44):
    """A drawing of a building on the wall of the workshop."""
    y = DEPTH + h.ROOM_D
    box("sheet", x - w / 2, x + w / 2, y - 0.03, y - 0.015, z - ht / 2, z + ht / 2, material("sheet", "#2f5f92", rough=0.8))
    line = material("sheet-line", "#eaf2fa", rough=0.8)
    for a, b, c, d in ((-0.22, 0.10, -0.13, -0.115), (-0.22, 0.10, 0.10, 0.115), (-0.22, -0.205, -0.13, 0.115), (0.085, 0.10, -0.13, 0.115), (-0.06, -0.045, -0.13, 0.115), (0.10, 0.24, -0.02, -0.005)):
        box("sheet-line", x + a, x + b, y - 0.04, y - 0.03, z + c, z + d, line)


def teddy(x, y, z, k=1.0):
    fur, pale = material("teddy", "#b0783f", rough=0.95), material("teddy-pale", "#e4c391", rough=0.95)
    ball("teddy", (x, y, z + 0.085 * k), 0.085 * k, fur, scale=(0.95, 0.8, 1.05))
    ball("teddy", (x, y - 0.01, z + 0.225 * k), 0.070 * k, fur)
    ball("teddy", (x, y - 0.066 * k, z + 0.212 * k), 0.030 * k, pale)
    for s in (-1, 1):
        ball("teddy", (x + s * 0.052 * k, y, z + 0.285 * k), 0.026 * k, fur)
        ball("teddy", (x + s * 0.088 * k, y - 0.03, z + 0.115 * k), 0.032 * k, fur, scale=(0.8, 0.9, 1.5))
        ball("teddy", (x + s * 0.060 * k, y - 0.065 * k, z + 0.030 * k), 0.038 * k, fur)
        ball("teddy-eye", (x + s * 0.024 * k, y - 0.066 * k, z + 0.242 * k), 0.008 * k, material("eye", "#231a1c", rough=0.4), sub=2)


# ------------------------------------------------- the rooms of a house

WARM = ("#d9a066", "#d7b36c", "#cf9270", "#c6a873", "#d8ae86", "#cc9a62", "#d2a874")


def lamp_in_room(on, x=0.25, y=1.35, z=1.52, power=62, shade="#f2d9a8"):
    h.pendant(x, y, z, shade=shade, power=power, on=on)


def study(v, on):
    colour = ("#7e9a76", "#c98f58", "#5f86a0", "#b9774f", "#87a07a", "#a88a5c", "#6f8f8a")[v]
    h.room(colour)
    lamp_in_room(on, -0.30)
    shelves(book_row, rows=3, seed=11 + v)
    someone(0.17, v, ("#2f5f92", "#b8432e", "#e0a035", "#3d6a5a", "#7a3f58", "#2f5f92", "#d8763a")[v], height=0.02, long=v % 2 == 0)
    top = h.books(-0.24, 0.0, 0.0, colours=(("#24508f", "#c4422c", "#e0a035"), ("#3d6a5a", "#e0a035", "#24508f"))[v % 2], width=0.44)
    h.mortarboard(-0.24, 0.0, top)


def work(v, on):
    trade = ("builder", "cook", "office", "builder", "medic", "office", "cook")[v]
    h.room(("#8fa3b0", "#d9d2bd", "#c0986a", "#9fb0a4", "#a9c0c4", "#8c9fb4", "#cfc4a4")[v])
    lamp_in_room(on, -0.32)
    y = DEPTH + 0.40
    if trade == "builder":
        plan_on_wall(-0.36, 1.18)
        someone(0.14, v + 2, "#3f5878", y=y, height=0.04)
        vest(0.14, y, 0.04)
        hard_hat(0.14, y, 0.04)
        tool = material("toolbox", "#b8432e", rough=0.4, coat=0.3)
        box("toolbox", -0.50, -0.14, -0.09, 0.08, 0.0, 0.17, tool, bevel=0.018)
        box("toolbox-lid", -0.505, -0.135, -0.095, 0.085, 0.125, 0.135, material("toolbox-line", "#6f2418", rough=0.6))
        tube("toolbox-handle", [(-0.42, 0, 0.17), (-0.41, 0, 0.245), (-0.23, 0, 0.245), (-0.22, 0, 0.17)], 0.014, material("iron", "#1d2230", rough=0.4, metal=0.5))
    elif trade == "cook":
        shelves(jar, rows=3, seed=20 + v)
        someone(0.02, v + 1, "#f4f0e6", y=y, height=0.03)
        cook_hat(0.02, y, 0.03)
        steel = material("pan", "#c3c9cf", rough=0.22, metal=0.85)
        lathe("pot", [(0, 0), (0.12, 0), (0.125, 0.13), (0.117, 0.13), (0.112, 0.012), (0, 0.012)], steel, at=(-0.33, 0.0, 0.0), steps=40)
        lathe("pot-lid", [(0.127, 0.13), (0.07, 0.165), (0, 0.172)], steel, at=(-0.33, 0.0, 0.0), steps=40)
        ball("knob", (-0.33, 0.0, 0.185), 0.018, material("iron", "#1d2230", rough=0.4, metal=0.5))
    elif trade == "medic":
        someone(0.12, v + 1, "#f6f5ef", y=y, height=0.03, long=True)
        green = material("cross", "#2f8a5b", rough=0.6)
        wall_y = DEPTH + h.ROOM_D - 0.02
        for a, b in ((0.085, 0.26), (0.26, 0.085)):
            box("cross", -0.42 - a, -0.42 + a, wall_y - 0.03, wall_y, 1.24 - b, 1.24 + b, green, bevel=0.01)
        h.first_aid(-0.28, 0.0, 0.0)
    else:
        shelves(book_row, rows=2, z0=1.02, seed=5 + v)
        someone(0.18, v, "#33425f", y=y, height=0.03)
        tie(0.18, y, 0.03)
        grey = material("laptop-lid", "#aab2bd", rough=0.3, metal=0.6)
        box("laptop-base", -0.47, -0.07, -0.09, 0.14, 0.0, 0.016, grey, bevel=0.006)
        lid = box("laptop-lid", -0.20, 0.20, -0.007, 0.007, 0.0, 0.27, grey, bevel=0.006)
        lid.location, lid.rotation_euler = (-0.27, -0.09, 0.014), (math.radians(16), 0, 0)
        lathe("mug", [(0, 0), (0.035, 0), (0.04, 0.09), (0.034, 0.09), (0.03, 0.01), (0, 0.01)], material("mug", "#c4422c", rough=0.35), at=(0.02, -0.04, 0))


def family(v, on):
    h.room(("#d8ae7a", "#c97f6a", "#d9b45e", "#cf9a78", "#d2a45c", "#7f9fb4", "#dcb88c")[v])
    lamp_in_room(on, 0.0, 1.5, 1.58, power=70)
    h.picture(-0.62, 1.36, 0.46, 0.36, ("#2f5f92", "#e0a035", "#3d6a5a")[v % 3])
    h.picture(0.60, 1.42, 0.34, 0.44, ("#c4422c", "#2f6d8f", "#8a4a6a")[v % 3])
    y = DEPTH + 0.52
    someone(-0.27, v, ("#c4563a", "#3d6a5a", "#2f5f92", "#d8763a", "#7a3f58", "#c4422c", "#3f5878")[v], y=y, height=0.02, long=True, turn=0.18)
    someone(0.27, v + (3 if v % 2 else 0), ("#33425f", "#e0a035", "#7a3f58", "#3d6a5a", "#2f5f92", "#e9dcc0", "#c4563a")[v], y=y, height=0.09, turn=-0.18)
    # The child stands in front, half as tall.
    child = new_group(lambda: someone(0.0, v + 1, ("#e0a035", "#d8553f", "#7fb0a2", "#2f6d8f", "#e0a035", "#e4a0a0", "#5d8a62")[v], y=0.0, height=0.0, long=v % 3 == 1), (0.02, DEPTH + 0.20, -0.03), (0.66, 0.66, 0.66))
    if v % 2 == 0:
        teddy(-0.36, -0.02, 0.0, 1.05)
    else:
        h.cat(0.36, 0.0, 0.0, "#c98a4a" if v % 3 else "#2b2730", size=0.95)
    h.curtains("#f2e8d4", 0.97, through=0.3)
    return child


def business(v, on):
    goods = (bread, book_row, jar, bread, jar, jar, book_row)[v]
    h.room(("#d4a55e", "#a9b890", "#7f9c98", "#d0a878", "#c98f58", "#c0a06a", "#8fa3b0")[v])
    lamp_in_room(on, -0.28, 1.1, 1.36, power=62, shade=("#c4422c", "#2f5f92", "#e0a035", "#3d6a5a", "#f2d9a8", "#c4422c", "#e0a035")[v])
    shelves(goods, rows=3, seed=40 + v)
    counter()
    y = DEPTH + 0.52
    someone(0.20, v + 4, ("#33425f", "#c4563a", "#e9dcc0", "#2f6d8f", "#7a3f58", "#3d6a5a", "#d8763a")[v], y=y, height=0.02, long=v % 2 == 1)
    apron(0.20, y, 0.02, ("#f3eee2", "#33425f", "#c4422c", "#f3eee2", "#33425f", "#f3eee2", "#33425f")[v])
    if goods is bread:
        loaves(v)
    elif goods is jar:
        h.tulips(-0.36, 0.10, 0.07, "#d8553f", size=0.95, seed=v + 2)
        h.tulips(-0.16, 0.12, 0.07, "#e0a035", vase="#2f6d8f", size=0.8, seed=v + 5)
    else:
        h.books(-0.32, 0.12, 0.07, width=0.34, seed=v)
        lathe("cup", [(0, 0), (0.035, 0), (0.04, 0.09), (0.034, 0.09), (0.03, 0.01), (0, 0.01)], material("mug", "#c4422c", rough=0.35), at=(-0.05, 0.08, 0.07))


ROOMS = dict(study=study, work=work, family=family, business=business)
AWNINGS = ("#b8432e", "#2f5f7e", "#7a3f58", "#3d6a5a", "#b8432e", "#2f5f7e", "#c98a2e")


def dressing(country, purpose, trim, seed):
    """What stands around an opening, by the habits of each country."""
    shop = purpose == "business"
    if country == "SK":
        architrave(trim, hood=not shop)
    elif country == "CZ":
        architrave(trim, wide=0.15, hood=not shop, ears=True)
    elif country == "AT":
        architrave(trim, hood=False)
        if not shop:
            consoles(trim)
    elif country == "DE":
        architrave(material("timber", "#54321f", rough=0.8), wide=0.10, hood=False)
        if not shop:
            window_box("#d8412f", seed)
    elif country == "CH":
        architrave(material("white-paint", "#ece7da", rough=0.6), wide=0.07, hood=False)
        if not shop:
            shutters("#a8382a", 0.42)
            window_box(("#d8412f", "#e6a0a8")[seed % 2], seed)
    elif country == "PL":
        architrave(trim, wide=0.14, hood=not shop, keystone=not shop)
    else:
        architrave(trim, wide=0.09, hood=False, keystone=not shop)


def window(country, index, purpose, kind, lit):
    """One reason to move, seen from the street."""
    seed = index * 4 + ORDER.index(purpose)
    trim = material("trim-" + country, HOUSES[country]["trim"], rough=0.85, bump=0.15, bump_scale=60)
    dressing(country, purpose, trim, seed)
    h.reveal(HOUSES[country]["trim"] if country not in ("DE", "CH") else "#d8cdb8")
    night = kind == "night"
    if purpose == "business":
        awning(AWNINGS[index], rolled=not lit)
    if lit:
        # An open window is an open way.
        h.frame("#f6f3ea", angles=(74, 80), reflect=0.05 if night else 0.12)
        ROOMS[purpose](index, night)
        if night:
            light("sill", "AREA", (-0.1, -0.75, 1.15), 5.5, "#ffd3a0", size=0.6, rot=(math.radians(52), 0, math.radians(-8)))
        else:
            light("fill", "AREA", (0, DEPTH + 0.7, h.CEILING - 0.06), 62, "#fff1dc", size=1.4)
            light("front", "AREA", (0, -1.0, 1.0), 6, "#fff6ea", size=1.0, rot=(math.radians(80), 0, 0))
    else:
        h.frame("#e9e7e0", angles=(0, 0), reflect=0.16 if night else 0.34)
        h.room("#565c6c", "#3a3a40", "#6a6f7c")
        (h.blind, h.curtains)[seed % 2](*((0.97, "#c9ccd2") if seed % 2 == 0 else ("#cdd1d8", 0.04)), **(dict() if seed % 2 == 0 else dict(through=0.1)))


# ----------------------------------------------------------- ground floor

def entrance(country, kind):
    """The front door, 1.16 m wide, one step up."""
    look = HOUSES[country]
    night = kind == "night"
    trim = material("trim-" + country, look["trim"], rough=0.85, bump=0.15, bump_scale=60)
    if country == "CH":
        trim = material("door-frame", "#5c3a26", rough=0.75)
    paint = material("door-" + country, look["door"], rough=0.4, coat=0.3)
    stone = material("step", "#a9a7a2", rough=0.92, bump=0.4, bump_scale=30)
    brass = material("brass", "#d9a441", rough=0.25, metal=0.9)
    w, base, top = 0.58, 0.16, 2.18
    warm = material("fanlight", "#c98a4a", rough=0.6, emit="#ffa552", power=1.1) if night else material("fanlight-day", "#3a4a5c", rough=0.12, coat=0.6)
    arched = country in ("SK", "CZ", "PL")
    head = [(w * math.cos(math.pi * t / 14), top - 0.42 + w * 0.72 * math.sin(math.pi * t / 14)) for t in range(15)] if arched else [(w, top), (-w, top)]
    line = [(w, base)] + head + [(-w, base)]
    n = len(line)
    mesh("door-back", [(x, 0.10, z) for x, z in line], [tuple(range(n))], warm)
    band(list(reversed(line)), 0.17, 0.0, -0.07, 0.12, trim, bevel=0.014)
    if arched:
        # The spandrels between the arch and the straight opening.
        edge = [(w + 0.02, top + 0.06)] + [(x, z) for x, z in head] + [(-w - 0.02, top + 0.06)]
        mesh("spandrel", [(x, -0.002, z) for x, z in edge], [tuple(range(len(edge)))], wall_material(country))
        box("keystone", -0.08, 0.08, -0.11, 0.0, top - 0.06, top + 0.20, trim, bevel=0.014)
    else:
        box("door-hood", -w - 0.27, w + 0.27, -0.24, 0.0, top + 0.17, top + 0.25, trim, bevel=0.016)
    leaf_top = 1.78
    box("door-rail", -w, w, 0.03, 0.10, leaf_top, leaf_top + 0.07, paint, bevel=0.01)
    for s in (-1, 1):
        a, b = sorted((s * 0.006, s * w))
        box("door-leaf", a, b, 0.05, 0.10, base, leaf_top, paint, bevel=0.008)
        for z0, z1 in ((base + 0.12, base + 0.72), (base + 0.84, leaf_top - 0.10)):
            box("door-panel", a + 0.09, b - 0.09, 0.028, 0.06, z0, z1, paint, bevel=0.018)
    tube("door-pull", [(0.055, 0.05, 0.90), (0.055, 0.005, 0.92), (0.055, 0.005, 1.12), (0.055, 0.05, 1.14)], 0.013, brass)
    box("step", -w - 0.34, w + 0.34, -0.46, 0.1, 0.0, base, stone, bevel=0.018)
    # A lantern on each side.
    iron = material("iron", "#1d2230", rough=0.4, metal=0.5)
    for s in (-1, 1):
        x = s * (w + 0.52)
        tube("arm", [(x, 0, 1.98), (x, -0.10, 2.04), (x, -0.19, 2.01)], 0.013, iron)
        lathe("lantern-cap", [(0.0, 0.10), (0.03, 0.09), (0.10, 0.02), (0.10, 0.0)], iron, at=(x, -0.19, 1.90), steps=6)
        lathe("lantern", [(0.055, -0.21), (0.08, 0.0)], material("lantern-glass", "#fff3dd", rough=0.4, emit="#ffc37a" if night else None, power=7 if night else 0), at=(x, -0.19, 1.90), steps=6)
        lathe("lantern-foot", [(0.0, -0.245), (0.055, -0.21)], iron, at=(x, -0.19, 1.90), steps=6)
        if night:
            light("lantern", "POINT", (x, -0.45, 1.78), 6, "#ffbf78", size=0.08)


def wall_material(country, kind="night"):
    if country == "NL":
        return brick(deep(HOUSES[country]["wall"], 0.76) if kind == "day" else HOUSES[country]["wall"])
    if country == "CH":
        return material("chalet-foot", "#b9b1a2", rough=0.95, bump=0.4, bump_scale=10)
    return plaster(country, HOUSES[country]["wall"])


def boards(x0, x1, z0, z1, openings):
    """Planks across the front of the chalet."""
    wood = [h.material(f"plank{i}", c, rough=0.82, bump=0.35, bump_scale=14) for i, c in enumerate(("#9c6b48", "#90613f", "#a8764f"))]
    rows = round((z1 - z0) / 0.155)
    step = (z1 - z0) / rows
    for r in range(rows):
        a, b = z0 + r * step, z0 + (r + 1) * step
        cuts = sorted((p, q) for p, q, c, d in openings if c < b - 0.01 and d > a + 0.01)
        x = x0
        for p, q in cuts + [(x1, x1)]:
            if p - x > 0.02:
                box("plank", x, p, -0.03, 0.0, a + 0.005, b - 0.002, wood[(r * 7 + r // 3) % 3], bevel=0.006, seg=2)
            x = max(x, q)


def timber_frame(width):
    """Oak posts and rails of a half-timbered front."""
    oak = material("timber", "#54321f", rough=0.8, bump=0.3, bump_scale=20)
    e = width / 2
    for z, t in ((BELT - 0.02, 0.18), (SILLS[1] - 0.80, 0.14), (EAVES - 0.14, 0.14)):
        box("beam", -e, e, -0.05, 0.0, z, z + t, oak, bevel=0.01)
    for x in (-e + 0.08, 0.0, e - 0.08):
        box("post", x - 0.08, x + 0.08, -0.045, 0.0, BELT + 0.16, NAME - 0.38, oak, bevel=0.01)
    box("beam", -e, e, -0.05, 0.0, NAME - 0.44, NAME - 0.32, oak, bevel=0.01)


def rustic(width, mat, z0=0.40, z1=BELT - 0.03):
    """Vienna: the ground floor in broad courses of stone."""
    n = 5
    s = (z1 - z0) / n
    for i in range(n):
        for a, b in ((-width / 2, -0.76), (0.76, width / 2)):
            box("course", a, b, -0.05, 0.0, z0 + i * s + 0.018, z0 + (i + 1) * s - 0.018, mat, bevel=0.02)


def drain(x, top, copper="#7d8f86"):
    """The rainwater pipe between two neighbours."""
    pipe = material("drain", copper, rough=0.5, metal=0.4)
    tube("drain", [(x, -0.09, 0.12), (x, -0.09, top)], 0.042, pipe)
    lathe("hopper", [(0.05, -0.16), (0.10, 0.0), (0.0, 0.0)], pipe, at=(x, -0.09, top + 0.12), steps=16)
    for z in (1.4, 3.3, 5.2, 7.1, 9.0):
        if z < top:
            lathe("clip", [(0.052, 0), (0.052, 0.045), (0.0, 0.045), (0.0, 0.0)], pipe, at=(x, -0.09, z), steps=16)


def pavement(width):
    slab = [material(f"slab{i}", c, rough=0.95, bump=0.25, bump_scale=18) for i, c in enumerate(("#a7a59f", "#9f9d98", "#aeaca6"))]
    n = round(width / 0.6)
    s = width / n
    for row in range(5):
        for i in range(n):
            box("slab", -width / 2 + i * s + 0.006, -width / 2 + (i + 1) * s - 0.006, -0.8 * (row + 1) + 0.006, -0.8 * row, -0.12, 0.0, slab[(i * 5 + row * 3) % 3], bevel=0.01, seg=2)
    kerb = material("kerb", "#8d8b87", rough=0.95, bump=0.2, bump_scale=20)
    for i in range(round(width / 1.0)):
        k = width / round(width / 1.0)
        box("kerb", -width / 2 + i * k + 0.006, -width / 2 + (i + 1) * k - 0.006, -4.25, -4.0, -0.3, 0.015, kerb, bevel=0.03)
    # The road runs under the page.
    box("road", -width, width, -30, -4.2, -0.3, -0.13, material("road", "#5f6066", rough=0.95, bump=0.5, bump_scale=8))


# ------------------------------------------------ what stands at the doors

def iron():
    return material("iron", "#1d2230", rough=0.4, metal=0.5)


def ring(at, major, minor, mat):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=56, minor_segments=10, location=at, rotation=(math.pi / 2, 0, 0))
    bpy.context.object.data.materials.append(mat)


def bicycle(x, y=-0.24, paint="#c4422c"):
    black, body = material("tyre", "#23252c", rough=0.7), material("bike-" + paint, paint, rough=0.35, coat=0.5)
    r = 0.33
    back, front, seat, head, pedal = (x - 0.52, y, r), (x + 0.54, y, r), (x - 0.20, y, 0.84), (x + 0.36, y, 0.88), (x - 0.06, y, 0.30)
    for c in (back, front):
        ring(c, r, 0.020, black)
        for i in range(8):
            a = math.pi * i / 8
            tube("spoke", [(c[0] - r * math.cos(a), y, c[2] - r * math.sin(a)), (c[0] + r * math.cos(a), y, c[2] + r * math.sin(a))], 0.0025, material("spoke", "#b9c0c8", rough=0.3, metal=0.8))
    for a, b in ((back, pedal), (back, seat), (pedal, seat), (pedal, head), (seat, head), (head, front)):
        tube("bar", [a, b], 0.018, body)
    tube("post", [seat, (seat[0] - 0.03, y, 0.95)], 0.014, black)
    ball("saddle", (seat[0] - 0.04, y, 0.97), 0.085, black, scale=(1.5, 0.8, 0.45))
    tube("stem", [head, (head[0] - 0.03, y, 1.02), (head[0] - 0.13, y - 0.02, 1.04)], 0.014, black)
    box("basket", head[0] + 0.02, head[0] + 0.30, y - 0.13, y + 0.13, 0.80, 1.02, material("basket", "#b98a52", rough=0.9), bevel=0.02)
    dots("bunch", [(head[0] + 0.16 + 0.10 * math.cos(i * 2.4), y + 0.05 * math.sin(i), 1.04 + 0.03 * (i % 3), 0.035) for i in range(14)], material("bunch", "#e6a93c", rough=0.7))


def pot_tree(x, y=-0.34, shape="ball", tub="#b9674a"):
    rnd = random.Random(int(x * 100) + 7)
    lathe("tub", [(0, 0), (0.15, 0), (0.20, 0.34), (0.22, 0.34), (0.22, 0.40), (0, 0.40)], material("tub-" + tub, tub, rough=0.85), at=(x, y, 0), steps=28)
    leaf = [material(f"box-leaf{i}", c, rough=0.75) for i, c in enumerate(("#3f6f42", "#4f8450"))]
    places = ([], [])
    if shape == "ball":
        tube("stem", [(x, y, 0.38), (x, y, 0.80)], 0.022, material("bark", "#5c4632", rough=0.9))
        ball("heart", (x, y, 1.00), 0.23, leaf[0])
        for i in range(520):
            v = [rnd.gauss(0, 1) for _ in range(3)]
            k = rnd.uniform(0.22, 0.265) / math.sqrt(sum(c * c for c in v))
            places[i % 2].append((x + v[0] * k, y + v[1] * k, 1.00 + v[2] * k, rnd.uniform(0.024, 0.038)))
    else:
        lathe("heart", [(0.21, 0.40), (0.20, 0.55), (0, 1.36)], leaf[0], at=(x, y, 0), steps=20)
        for i in range(620):
            t, a = rnd.random() ** 1.3, rnd.uniform(0, 2 * math.pi)
            r = 0.225 * (1 - t) + 0.02
            places[i % 2].append((x + r * math.cos(a), y + r * math.sin(a), 0.42 + t * 0.98, rnd.uniform(0.022, 0.036)))
    for p, m in zip(places, leaf):
        dots("box-tree", p, m)


def bench(x, y=-0.30, w=1.15, wood="#8a5c3c", lean=True):
    slat = material("slat-" + wood, wood, rough=0.7)
    for i in range(3):
        box("seat", x - w / 2, x + w / 2, y - 0.20 + i * 0.13, y - 0.09 + i * 0.13, 0.43, 0.465, slat, bevel=0.01)
    if lean:
        for z in (0.60, 0.74, 0.88):
            box("lean", x - w / 2, x + w / 2, y + 0.19, y + 0.22, z, z + 0.10, slat, bevel=0.01)
    for s in (-1, 1):
        px = x + s * (w / 2 - 0.14)
        for a, b in (((px, y - 0.18, 0.0), (px, y - 0.16, 0.43)), ((px, y + 0.16, 0.0), (px, y + 0.21, 0.96 if lean else 0.43))):
            tube("leg", [a, b], 0.018, iron())


def cafe(x, y=-0.75):
    steel, wood = iron(), material("bistro", "#c4422c", rough=0.5, coat=0.3)
    lathe("table", [(0.27, 0.72), (0.27, 0.745), (0, 0.745)], material("marble", "#efece4", rough=0.3), at=(x, y, 0), steps=40)
    tube("table-leg", [(x, y, 0.0), (x, y, 0.72)], 0.022, steel)
    lathe("table-foot", [(0.17, 0.0), (0.03, 0.05), (0, 0.05)], steel, at=(x, y, 0), steps=24)
    for i in (-1, 1):
        lathe("cup", [(0, 0), (0.03, 0), (0.042, 0.07), (0.036, 0.07), (0.026, 0.01), (0, 0.01)], material("cup", "#f3f0e6", rough=0.3), at=(x + i * 0.12, y - 0.05, 0.745), steps=24)
    for s in (-1, 1):
        cx = x + s * 0.50
        box("chair-seat", cx - 0.18, cx + 0.18, y - 0.18, y + 0.18, 0.44, 0.465, wood, bevel=0.012)
        for dx in (-0.15, 0.15):
            for dy in (-0.15, 0.15):
                tube("chair-leg", [(cx + dx, y + dy, 0), (cx + dx * 0.9, y + dy * 0.9, 0.45)], 0.011, steel)
        px = cx + s * 0.17
        tube("chair-back", [(px, y - 0.15, 0.45), (px + s * 0.05, y - 0.15, 0.86), (px + s * 0.05, y + 0.15, 0.86), (px, y + 0.15, 0.45)], 0.013, steel)


def firewood(x, y=-0.22):
    bark, cut = material("log", "#6e4a30", rough=0.95), material("log-end", "#d3a873", rough=0.8)
    rnd = random.Random(9)
    z = 0.075
    for row in range(6):
        for i in range(8 - (row % 2)):
            r = rnd.uniform(0.060, 0.072)
            px = x - 0.52 + i * 0.148 + (0.074 if row % 2 else 0)
            for mat, k, dy in ((bark, 1.0, 0.0), (cut, 0.84, -0.006)):
                log = lathe("log", [(0, -0.17), (r * k, -0.17), (r * k, 0.17), (0, 0.17)], mat, steps=18)
                log.rotation_euler, log.location = (math.pi / 2, 0, 0), (px, y + dy, z)
        z += 0.128


def letterbox(x, colour="#c4422c"):
    red = material("letterbox", colour, rough=0.35, coat=0.4)
    box("letterbox", x - 0.15, x + 0.15, -0.22, 0.0, 0.92, 1.36, red, bevel=0.03)
    box("letter-slot", x - 0.10, x + 0.10, -0.232, -0.20, 1.23, 1.26, iron())
    box("letter-card", x - 0.09, x + 0.09, -0.226, -0.215, 1.02, 1.14, material("letter-card", "#f4efe2", rough=0.6), bevel=0.006)


def at_the_door(country):
    side = HOUSES[country]["width"] / 2 - 0.72
    if country == "SK":
        pot_tree(-0.98); pot_tree(0.98)
    elif country == "CZ":
        bench(-side - 0.02)
    elif country == "AT":
        cafe(side - 0.30)
        pot_tree(-1.02, shape="cone", tub="#e9e2d2")
    elif country == "DE":
        letterbox(-side + 0.05, "#e0a92c"); pot_tree(side - 0.45, tub="#8a8f96")
    elif country == "CH":
        firewood(-side + 0.12)
    elif country == "PL":
        letterbox(side - 0.05); pot_tree(-0.98, shape="cone")
    else:
        bicycle(-side + 0.10)


# ------------------------------------------- the square at the end of the street

SQUARE = 5.6
SIGNPOST = 0.95              # the post stands this far right of the middle
BOARDS = (3.30, 2.44)        # the upper edges of its two boards
BOARD = (3.40, 0.76)         # and their size


def square(kind):
    """A tree, a lamp and a signpost: for everyone whose house is not here."""
    night = kind == "night"
    sky(kind)
    if night:
        street_lights(SQUARE)
    rnd = random.Random(21)
    e = SQUARE / 2
    # A low hedge behind the pavement, so that the street does not end in nothing.
    hedge = [material(f"hedge{i}", c, rough=0.85) for i, c in enumerate(("#3d6640", "#4a7a4b", "#33573a"))]
    box("hedge", -e, e, 0.15, 0.75, 0.0, 1.02, hedge[2])
    places = ([], [], [])
    for i in range(5200):
        top = rnd.random() < 0.3
        places[i % 3].append((rnd.uniform(-e, e), rnd.uniform(0.10, 0.75) if top else rnd.uniform(0.07, 0.16), rnd.uniform(1.0, 1.09) if top else rnd.uniform(0.02, 1.06), rnd.uniform(0.035, 0.06)))
    for p, m in zip(places, hedge):
        dots("hedge-leaves", p, m)
    # The tree.
    tx, ty = -1.42, -0.9
    bark = material("trunk", "#6b5442", rough=0.95, bump=0.6, bump_scale=22)
    lathe("trunk", [(0.21, 0.0), (0.15, 0.25), (0.125, 1.6), (0.10, 2.9), (0.0, 3.4)], bark, at=(tx, ty, 0), steps=24)
    for a, l, z in ((0.5, 1.1, 2.5), (2.4, 1.2, 2.7), (4.1, 0.9, 2.6), (5.4, 1.0, 2.9)):
        tube("branch", [(tx, ty, z), (tx + math.cos(a) * l * 0.5, ty + math.sin(a) * 0.3, z + 0.7), (tx + math.cos(a) * l, ty + math.sin(a) * 0.5, z + 1.3)], 0.045, bark)
    crown = [material(f"leaf{i}", c, rough=0.8, translucent=0.2) for i, c in enumerate(("#5c8f4e", "#6fa35a", "#4a7a45", "#86b061"))]
    blobs = [(0.0, 0.0, 4.55, 1.12), (-0.62, 0.1, 4.0, 0.78), (0.70, 0.0, 4.05, 0.82), (0.32, 0.1, 5.15, 0.80), (-0.42, 0.0, 5.05, 0.78), (0.05, -0.3, 3.85, 0.72)]
    blobs = [(a * 0.9, b, 4.4 + (c - 4.4) * 0.92, r * 0.92) for a, b, c, r in blobs]
    for bx, by, bz, br in blobs:
        ball("crown-heart", (tx + bx, ty + by, bz), br * 0.80, crown[2])
    leaves = ([], [], [], [])
    for i in range(11000):
        bx, by, bz, br = blobs[rnd.randrange(len(blobs))]
        v = [rnd.gauss(0, 1) for _ in range(3)]
        k = br * rnd.uniform(0.80, 1.06) / math.sqrt(sum(c * c for c in v))
        shade = rnd.randrange(4) if v[2] > 0 else rnd.choice((0, 2, 2))
        leaves[shade].append((tx + bx + v[0] * k, ty + by + v[1] * k, bz + v[2] * k, rnd.uniform(0.035, 0.062)))
    for p, m in zip(leaves, crown):
        dots("crown", p, m)
    for i in range(4):
        box("tree-pit", tx - 0.5 if i != 1 else tx + 0.44, tx + 0.5 if i != 0 else tx - 0.44, ty - 0.5 if i != 3 else ty + 0.44, ty + 0.5 if i != 2 else ty - 0.44, 0.0, 0.03, iron(), bevel=0.006)
    # The signpost with a lantern on top. Its boards are drawn by the page,
    # because they carry words.
    px, py = SIGNPOST, -0.75
    lathe("post", [(0.15, 0.0), (0.15, 0.14), (0.085, 0.24), (0.09, 0.5), (0.052, 0.6), (0.044, 3.66), (0.075, 3.70), (0.075, 3.76), (0.0, 3.78)], iron(), at=(px, py, 0), steps=28)
    bench(px - 0.05, -0.10, 1.7)
    lathe("lamp-glass", [(0.085, 3.78), (0.165, 4.18)], material("lamp-glass-big", "#fff3dd", rough=0.4, emit="#ffc37a" if night else None, power=9 if night else 0), at=(px, py, 0), steps=6)
    lathe("lamp-cap", [(0.19, 4.18), (0.19, 4.205), (0.07, 4.35), (0.035, 4.43), (0.0, 4.46)], iron(), at=(px, py, 0), steps=6)
    if night:
        light("square-lamp", "POINT", (px, py - 0.5, 3.95), 95, "#ffc27c", size=0.14)
    pavement(SQUARE)


# --------------------------------------------------------- someone on the way

TRAVELLER = 2.40


def traveller(kind):
    """You, seen from behind, with everything you own in one suitcase."""
    night = kind == "night"
    sky(kind)
    if night:
        light("lamp", "POINT", (-2.4, -3.2, 3.2), 190, "#ffd2a2", size=0.5)
        light("lamp", "POINT", (1.6, 1.4, 2.6), 90, "#ffc58a", size=0.35)
    ground = box("ground", -3, 3, -3, 3, -0.1, 0.0, material("ground", "#a7a59f", rough=0.95))
    ground.is_shadow_catcher = True
    coat, trousers, skin, hair, shoe = (material(n, c, rough=r) for n, c, r in (("coat", "#e0a035", 0.85), ("trousers", "#2f3d5c", 0.9), ("skin-t", "#d8a888", 0.6), ("hair-t", "#3b2a22", 0.85), ("shoe", "#f0ece2", 0.6)))
    x = -0.55
    for s, dy in ((-1, 0.05), (1, -0.07)):
        tube("leg", [(x + s * 0.085, 0.0, 0.86), (x + s * 0.09, dy * 0.6, 0.46), (x + s * 0.095, dy, 0.09)], 0.075, trousers)
        ball("shoe", (x + s * 0.10, dy + 0.05, 0.05), 0.075, shoe, scale=(0.8, 1.6, 0.68))
    body = lathe("coat", [(0, 0.72), (0.215, 0.72), (0.205, 0.95), (0.185, 1.15), (0.20, 1.34), (0.165, 1.44), (0.07, 1.50), (0, 1.50)], coat, steps=40)
    body.scale, body.location = (1.0, 0.70, 1.0), (x, 0, 0)
    ball("neck", (x, 0, 1.52), 0.055, skin)
    ball("head", (x, 0.01, 1.665), 0.112, skin, scale=(0.86, 0.95, 1.12))
    ball("hair", (x, -0.018, 1.695), 0.124, hair, scale=(0.92, 0.95, 1.04))
    lathe("scarf", [(0.085, 1.47), (0.115, 1.50), (0.112, 1.55), (0.08, 1.575)], material("scarf", "#b8432e", rough=0.95), at=(x, 0, 0), steps=28)
    tube("arm-1", [(x - 0.19, 0, 1.36), (x - 0.265, -0.01, 1.10), (x - 0.245, 0.06, 0.86)], 0.058, coat)
    ball("hand-1", (x - 0.243, 0.07, 0.79), 0.045, skin)
    tube("arm-2", [(x + 0.19, 0, 1.36), (x + 0.28, -0.03, 1.12), (x + 0.315, -0.07, 0.94)], 0.058, coat)
    ball("hand-2", (x + 0.325, -0.075, 0.90), 0.045, skin)
    # The rucksack.
    sack = material("rucksack", "#3d6a5a", rough=0.8)
    box("rucksack", x - 0.155, x + 0.155, -0.30, -0.10, 0.92, 1.36, sack, bevel=0.06, seg=5)
    box("pocket", x - 0.11, x + 0.11, -0.345, -0.28, 0.96, 1.14, sack, bevel=0.03, seg=4)
    tube("loop", [(x - 0.03, -0.17, 1.36), (x - 0.025, -0.17, 1.41), (x + 0.025, -0.17, 1.41), (x + 0.03, -0.17, 1.36)], 0.009, sack)
    h.suitcase(x + 0.42, -0.10, 0.0, colour="#c4422c", k=0.98, turn=12)


# --------------------------------------------------------------- the house

def roof(country, kind, width):
    """The gable of house.py, as wide as the house, on its wall."""
    k = width / h.HOUSE_W
    line = h.OUTLINES.get(country)

    def build():
        h.STREET = 0
        night = kind == "night"
        keep_outside, keep_lamp, keep_wall = h.outside, h.street_lamp, h.gable_wall
        h.outside, h.street_lamp = (lambda *_: None), (lambda *_: None)
        def painted(_):
            if line:
                verts = [(x, 0.0, z) for x, z in line] + [(x, DEPTH, z) for x, z in line]
                n = len(line)
                faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
                mat = wall_material(country, kind)
                mesh("gable-wall", verts, faces, mat)
        h.gable_wall = painted
        try:
            h.gable(country, kind)
        finally:
            h.outside, h.street_lamp, h.gable_wall = keep_outside, keep_lamp, keep_wall
    new_group(build, (0, 0, EAVES), (k, 1.0 if k < 1.2 else 1.15, k * (0.96 if country in ("DE", "PL", "CZ") else 1.0)))


def recolour(country, kind):
    """house.py paints every moulding the same stucco; here it follows the
    house. Timber and brick carry light letters, so in the sun they are
    darker than they would be (5:1 with the letters on the page)."""
    trim = HOUSES[country]["trim"]
    keep = h.material
    def tinted(name, colour="#ffffff", *args, **more):
        if colour == "#f3efe6":
            colour = trim
        if kind == "day" and name.startswith(("plank", "board")):
            colour = deep(colour)
        return keep(name, colour, *args, **more)
    return keep, tinted


def deep(colour, k=0.72):
    """The same colour with less light in it (k is a share of each sRGB value)."""
    return "#" + "".join(f"{round(int(colour[i:i + 2], 16) * k):02x}" for i in (1, 3, 5))


def whole_house(country, kind, lit):
    look = HOUSES[country]
    index = list(HOUSES).index(country)
    width = look["width"]
    e = width / 2
    sky(kind)
    if kind == "night":
        street_lights(width)
    column = width * COLUMN
    half = h.W * BIG / 2
    openings = [(s * column - half, s * column + half, z, z + h.H * BIG) for z in SILLS for s in (-1, 1)]
    doorway = (-0.60, 0.60, 0.0, 2.24)
    trim = material("trim-" + country, look["trim"], rough=0.85, bump=0.15, bump_scale=60)
    if country == "CH":
        cut_wall(-e, e, 0, EAVES + 0.05, openings + [doorway], wall_material(country, kind))
        boards(-e, e, BELT + 0.10, EAVES, openings)
    else:
        cut_wall(-e, e, 0, EAVES + 0.05, openings + [doorway], wall_material(country, kind))
    # A plinth of stone, and the band between the ground floor and the flats.
    stone = material("plinth-stone", "#96948f", rough=0.95, bump=0.4, bump_scale=16)
    for a, b in ((-e, -0.76), (0.76, e)):
        box("plinth", a, b, -0.07, 0.0, 0.0, 0.40, stone, bevel=0.02)
    if country == "AT":
        rustic(width, plaster(country, look["wall"]))
    if country == "DE":
        timber_frame(width)
    elif country == "CH":
        box("sole", -e, e, -0.12, 0.0, BELT - 0.02, BELT + 0.14, material("beam", "#5c3a26", rough=0.75), bevel=0.014)
    else:
        moulding("belt", [(0, BELT), (0.03, BELT)] + arc(0.03, BELT, 0.07, BELT + 0.05, -0.25) + [(0.10, BELT + 0.05), (0.10, BELT + 0.10), (0.07, BELT + 0.125), (0, BELT + 0.135)], trim, half=e)
    new_group(lambda: entrance(country, kind))
    new_group(lambda: at_the_door(country))
    h.ROOM_W, h.ROOM_D = min(2.34, (width / 2 - 0.12) / BIG), 2.6
    h.FLOOR, h.CEILING = -0.70, 1.98
    for (z, s), purpose in zip(((SILLS[1], -1), (SILLS[1], 1), (SILLS[0], -1), (SILLS[0], 1)), ORDER):
        new_group(lambda: window(country, index, purpose, kind, lit), (s * column, 0, z), (BIG, BIG, BIG))
    roof(country, kind, width)
    if country not in ("CH", "DE"):
        drain(e - 0.10, EAVES - 0.30)
    pavement(width)


def shoot(country, kind, lit, out, ppm, samples):
    """A house by its country, or "square" and "traveller"."""
    alone = country in ("square", "traveller")
    path = os.path.join(out, f"street-{kind}-{country.lower()}{'' if alone else '-lit' if lit else '-dark'}.png")
    if (alone and not lit) or (os.path.exists(path) and "--force" not in h.ARGS):
        return
    foot, top = (-0.36, 1.90) if country == "traveller" else (FOOT, TOP)
    width, height = {"square": SQUARE, "traveller": TRAVELLER}.get(country) or HOUSES[country]["width"], top - foot
    if country == "traveller":
        ppm *= 1.6
    h.reset()
    scene = h.setup_render(round(width * ppm), round(height * ppm), samples, True)
    h.look()
    scene.view_settings.exposure = 0.35 if kind == "night" else 0.30
    if alone:
        (square if country == "square" else traveller)(kind)
    else:
        keep, h.material = recolour(country, kind)
        try:
            whole_house(country, kind, lit)
        finally:
            h.material = keep
    # The eye of someone standing across the street.
    distance, eye = 34.0, 1.65
    centre = (top + foot) / 2
    cam = bpy.data.cameras.new("cam")
    obj = bpy.data.objects.new("cam", cam)
    bpy.context.collection.objects.link(obj)
    scene.camera = obj
    obj.location, obj.rotation_euler = (0, -distance, eye), (math.pi / 2, 0, 0)
    cam.sensor_fit, cam.sensor_height = "VERTICAL", 36
    cam.lens = 36 * distance / height
    cam.shift_y = (centre - eye) / height
    cam.clip_end = 200
    h.render(path)
    print("DONE", os.path.basename(path), flush=True)


def measures():
    """Where things are, in shares of the picture, for the page (street.json)."""
    height = TOP - FOOT
    up = lambda z: round((TOP - z) / height * 100, 3)
    out = {}
    for country, look in HOUSES.items():
        width = look["width"]
        across = lambda x: round((x + width / 2) / width * 100, 3)
        column = width * COLUMN
        out[country] = dict(
            width=width, height=round(height, 3), name=up(NAME),
            windows={purpose: dict(x=across(s * column), sill=up(z), top=up(z + (h.H + 0.34) * BIG), left=across(s * column - 1.16), right=across(s * column + 1.16), foot=up(z - 0.12))
                     for (z, s), purpose in zip(((SILLS[1], -1), (SILLS[1], 1), (SILLS[0], -1), (SILLS[0], 1)), ORDER)},
        )
    out["square"] = dict(width=SQUARE, height=round(height, 3), boards=[
        dict(left=round((SIGNPOST - BOARD[0] / 2 + SQUARE / 2) / SQUARE * 100, 3), width=round(BOARD[0] / SQUARE * 100, 3), top=up(z), height=round(BOARD[1] / height * 100, 3)) for z in BOARDS])
    return out


if __name__ == "__main__":
    folder = os.path.abspath(arg("--out", "."))
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, "street.json"), "w", encoding="utf-8") as file:
        json.dump(measures(), file, indent=1)
    for country in (arg("--only").split(",") if arg("--only") else [*HOUSES, "square", "traveller"]):
        for kind in ((arg("--light"),) if arg("--light") else ("night", "day")):
            for state in ((arg("--state"),) if arg("--state") else ("lit", "dark")):
                shoot(country, kind, state == "lit", folder, float(arg("--ppm", 100)), int(arg("--samples", 160)))
