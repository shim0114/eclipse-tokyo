"""Astra • the Gate and the Ram.  Rebuild the two infantry pressings in Blender.

    blender -b --factory-startup -t 2 --python-exit-code 2 --python tools/blender/machines.py
    # optionally append -- path/to/machines.blend to save the editable control cages.

Each section is a row of vertices in the local rig space in mm, +Z forward.
Blender stores them in metres, +Z up. Only evaluated geometry is exported.
Mirrored parts use one side of the evaluated surface, including normals along
the centre seam. On the rig they join the existing single indexed skin.
"""
import base64
import json
import math
from pathlib import Path
from collections import defaultdict, Counter
import struct
import sys

import bpy
from mathutils import Euler, Vector

PI = math.pi
A, K, T, B, D, R, V, L, H, E = range(10)
# slot and finish order shared with src/char/presswork.js
palette = [
    ('Enamel', (0.65, 0.69, 0.72), .35, .24),
    ('Obsidian', (.008, .011, .019), .84, .18),
    ('Brushed titanium', (.23, .27, .33), .76, .29),
    ('Gunmetal', (.042, .054, .071), .83, .29),
    ('Frame', (.016, .021, .032), .65, .25),
    ('Gasket', (.013, .018, .024), .09, .63),
    ('Dome', (.008, .016, .024), .75, .10),
    ('Scanner', (.05, 1.18, 3.8), .22, .14),
    ('Pilot', (.019, .45, 1.34), .24, .21),
    ('Beacon', (.05, 1.18, 3.8), .28, .13),
]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'MILLIMETERS'
outputs = {}
objects = []


def machine(name):
    global materials, actor, origin
    materials = []
    actor = name
    outputs[name] = {}
    origin = .55 if name == 'heavy' else -.55
    overrides = {A:(.11, .13, .15), T:(.40, .38, .36), L:(4.12, .48, .031),
                 H:(1.53, .19, .022), E:(4.12, .48, .031)} if name == 'heavy' else {}
    for i, (label, color, metal, rough) in enumerate(palette):
        rgb = (*overrides.get(i, color), 1.)
        mat = bpy.data.materials.new(name + ' • ' + label)
        mat.diffuse_color = rgb
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = rgb
        bsdf.inputs['Metallic'].default_value = metal
        bsdf.inputs['Roughness'].default_value = rough
        if i >= L:
            bsdf.inputs['Emission Color'].default_value = rgb
            bsdf.inputs['Emission Strength'].default_value = 1.8
        materials.append(mat)


def part(name):
    global section, mount
    section = name
    outputs[actor][name] = []
    mount = bpy.data.collections.new(actor + ' • ' + name)
    scene.collection.children.link(mount)


def form(name, rows, material, *, wrap=True, mirror='half', level=1, detail=False,
         shift=0., width=PI, v=None, bevel=0., cap=False):
    """Catmull-Clark control surface. Optional independent emitter UVs."""
    verts, faces, slots, us, vs = [], [], [], [], []
    n = len(rows[0])
    stride = n if wrap else n-1
    for i, row in enumerate(rows):
        assert len(row) == n
        for j, (x, y, z) in enumerate(row):
            verts.append((x*.001, -z*.001, y*.001))
            az = PI*(2*j/stride-1)
            us.append(.5 + (az-shift)/width*.5)
            vs.append(v[i] if v else i/(len(rows)-1))
            if i == len(rows)-1 or j >= stride:
                continue
            p, q = i*n+j, i*n+(j+1)%n
            faces.append((p, q, q+n, p+n))
            slots.append(material(i, az+PI/stride) if callable(material) else
                         material[i] if isinstance(material, list) else material)

    if cap:
        faces.extend([tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))])
        slots.extend([slots[0], slots[-1]])
        if material in (H,E):
            us = vs = [.5]*len(verts)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    mount.objects.link(obj)
    for mat in materials:
        mesh.materials.append(mat)
    for poly, slot in zip(mesh.polygons, slots):
        poly.material_index = slot
        poly.use_smooth = True
    for key, values in [('Light U', us), ('Light V', vs)]:
        attr = mesh.attributes.new(key, type='FLOAT', domain='POINT')
        attr.data.foreach_set('value', values)
    if level:
        cage = mesh.attributes.new('Parent face', type='INT', domain='FACE')
        cage.data.foreach_set('value', list(range(len(faces))))
    if bevel:
        b = obj.modifiers.new('Rolled edges', 'BEVEL')
        b.width = bevel*.001
        b.segments = 2
        b.limit_method = 'ANGLE'
        b.angle_limit = .41
        b.harden_normals = True
    if level:
        mod = obj.modifiers.new('Tooling surface', 'SUBSURF')
        mod.subdivision_type = 'CATMULL_CLARK'
        mod.levels = mod.render_levels = level
        mod.use_limit_surface = True
    obj.location = (origin, 0., 1.)
    if section == 'head':
        obj.location += Vector((0., -.106, .353) if actor == 'heavy' else (0., -.035, .389))
        obj.rotation_euler = Euler((.13 if actor == 'heavy' else .068, 0., 0.))
    if section == 'shoulder':
        obj.location += Vector((.303 if actor == 'heavy' else .209, 0., .214))
        obj.scale.z = -1
    if section == 'vane':
        obj.location += Vector((.170, .104, .171))
    if section == 'driver':
        obj.location += Vector((.0, -.68, -.75))
    objects.append((obj, actor, section, mirror, detail))
    # Counterpart for the editable assembly. The game reuses the same vertices.
    if mirror == 'pair' or section in ('shoulder', 'vane'):
        twin = obj.copy()
        mount.objects.link(twin)
        twin.scale.x = -1
        twin.location.x = 2*origin-obj.location.x


def shell(name, profile, material, *, cuts=16, fullness=.17, shape=None, **opts):
    """Station rows describe height, radii, depth, flank rise, centre X, roll, rake."""
    rows = []
    for i, spec in enumerate(profile):
        y, w, d, z, lift, x, roll, rake = (*spec, *([0]*(8-len(spec))))
        row = []
        for j in range(cuts):
            a = (2*j/cuts-1)*PI
            s, c = math.sin(a), math.cos(a)
            p = (x+w*s*(1+fullness*c*c), y+lift*s*s+roll*s+rake*c, z+d*c*(1+fullness*s*s))
            row.append(shape(*p, i, s, c) if shape else p)
        rows.append(row)
    form(name, rows, material, **opts)


def panel(name, profile, material, *, cuts=8, side=False, **opts):
    """A curved fairing. Positive inset leaves a raised centre ridge."""
    rows = []
    for spec in profile:
        y, w, z, inset, lift, x, roll = (*spec, *([0]*(7-len(spec))))
        row = []
        for j in range(cuts+1):
            u = j*2/cuts-1
            p = (x+u*w, y+lift*u*u+roll*u, z-inset*u*u)
            row.append((p[2], p[1], -p[0]) if side else p)
        rows.append(row)
    form(name, rows, material, wrap=False, **opts)


def cast(name, outline, thick, material, center=(0,0,0), rot=(0,0,0),
         bevel=2., mirror='pair', detail=False):
    """Form a capped casting with a small rolled bevel and weighted normals.
    Profile is traced on the outer surface, counterclockwise from the front.
    """
    rotation = Euler(rot).to_matrix()
    points = [Vector((*p, 0.)) if len(p)==2 else Vector(p) for p in outline]
    area = sum(a.x*b.y-a.y*b.x for a,b in zip(points, points[1:]+points[:1]))
    if area < 0:
        points.reverse()
    rows = [[Vector(center)+rotation@(p-Vector((0,0,t))) for p in points] for t in (thick,0)]
    form(name, rows, material, level=0, bevel=bevel, mirror=mirror, cap=True, detail=detail)


def head(heavy):
    # The wave is part of the helmet topology, with continuous normals
    # across the glass and light guide. Its ends sweep back into the crown.
    def shape(x, y, z, i, s, c):
        f = max(0., c)
        if heavy:
            return x*(1.05-.06*f*f), .863*y-6*f, z*1.055+8*f
        return x, y+4*f, z+3*f
    lift = -9 if heavy else 46
    width = PI*4/12
    crown = [
        (-119, 2, 3, 67), (-118, 22, 27, 64, 4), (-113, 35, 47, 47, 7),
        (-107, 43, 57, 40, 10), (-84, 55, 73, 30, 14), (-63, 68, 90, 18, 15),
        (-45, 76, 104, 8, lift*.85), (-31, 83, 113, 1, lift), (-22, 86, 117, -2, lift),
        (-13, 88, 119, -4, lift), (-4, 90, 122, -7, lift), (6, 91, 122, -8, lift),
        (17, 92, 122, -9, lift*.96), (38, 93, 121, -10, lift*.71),
        (62, 88, 110, -11, lift*.43), (83, 78, 96, -10, 7),
        (100, 62, 77, -10), (112, 41, 52, -10), (119, 20, 27, -10), (120, 1, 2, -9)]
    if heavy:
        crown[:7] = [
            (-125, 1, 2, 54), (-122, 26, 34, 40), (-112, 51, 59, 32, 7),
            (-96, 65, 83, 12, 7), (-88, 69, 88, 8, 5), (-64, 74, 99, 4, 2),
            (-45, 78, 109, 1, -4)]
        crown[10:] = [
            (-4, 91, 121,-7,lift), (6, 92, 123,-7,lift), (11,101,140,-5,lift),
            (17,104,141,-5,lift), (52,105,124,-9,-7),(79,93,105,-9,-8),
            (95,74,89,-10,-6),(102,46,68,-10), (106,21,30,-10), (106,1,2,-10)]
    def finish(i, az):
        if 7 <= i < 11 and abs(az) < width:
            return L
        if heavy and i == 11:
            return T
        if (3 <= i < 11 and abs(az) < width) or (not heavy and abs(az) < PI*.53):
            return V
        if i == 2:
            return T
        return A if heavy else K
    shell('01 • Sensor canopy', crown, finish, shape=shape, cuts=24,
          fullness=.301 if heavy else .119, width=width, v=[0]*8+[.25,.5,.75]+[1]*9)
    jaw = [
        (-111, 6, 34, 5, 2,-79), (-102, 21, 46, 4, 6,-65),
        (-77, 41, 66, 8, 8,-43), (-46, 58, 89, 11, 6,-15),
        (-20, 77, 99, 15, 8,2), (2, 73, 99, 14, 11,11),
        (15, 68, 99, 13, 12,17), (21, 61, 95, 15, 12,22),
        (29, 43, 91, 10, 9,24), (55, 8, 77, 2, 2,39)]
    if heavy:
        jaw = [(-107, 18, 39, 5,2,-61), (-98, 28,62,7,5,-62),
               (-72, 46,84,9,6,-44), (-48, 78,105,16,4,-28),
               (-41, 82,109,21,4,-24), (-37, 84,109,22,3,-23),
               (-31, 79,108,20,4,-18), (-19, 68,109,13,8,18),
               (-6, 48,109,10,6,28), (11,30,95,8,5,23)]
    panel('02 • Jaw return', jaw, [T, B, B, K, K, T, B, A, A] if heavy else
          [B, B, K, K, K, B, K, K, K], side=True, mirror='pair', cuts=6)
    f = 1.13 if heavy else 1.
    v = -11 if heavy else 0
    panel('03 • Bone conductor', [
        (-62+v, 1, 78*f, .5, 0,-40), (-55+v, 7, 86*f, 2, 1,-35),
        (-43+v, 9, 92*f, 2, 1,-29), (-28+v, 8, 98*f, 2, 1,-17),
        (-18+v, 5, 101*f, 2, 1,-9), (-12+v, 1, 99*f, .5, 0,-2)],
        H, side=True, mirror='pair', cuts=4, detail=True)
    if heavy:
        cast('04 • Jaw rail', [(-15,-28),(4,-37),(21,37),(-12,29)],
             17, B, (80,-59,67), (.32,.648,-.39), bevel=3.5)
        cast('05 • Cheek inset', [(-3,-20),(4,-23),(7,23),(-2,19)],
             6, T, (81,-60,72), (.32,.648,-.39), detail=True)
    else:
        cast('04 • Temple fairing', [(-14,-17),(5,-21),(13,8),(12,18),(-11,13)],
             13, B, (97,-7,-12), (.03,1.38,-.07), bevel=3.5)
        cast('05 • Temple inset', [(-4,-8),(2,-10),(5,8),(-5,6)],
             8, K, (100,-5,-12), (.03,1.38,-.07), detail=True)


def chest(heavy):
    # Narrow waist nested in the elastic bellows. The bottom of the
    # enamel plane tucks under a lower rail and sweeps upwards at the arms.
    def shape(x, y, z, i, s, c):
        if heavy:
            # Bring the collar back in under the neck.
            collar = max(0., min(1., (i-17)/5))
            return x*(1.485-.33*collar), y*1.06, z*(1.43-.42*collar)
        spread = 5*max(0., 1.-abs(i-9)/5)
        y -= 37*max(0., 1.-abs(i-9)/5)*max(c, 0.)**3
        return x+spread*s, y, z
    profile = [
        (-61, 66, 62,-8), (-51,113,92,-8,12), (-41,120,94,-7,18),
        (-32,122,96,-7,22), (-28,125,97,-8,24), (-9,130,103,-8,27),
        (19,139,112,-5,33), (24,142,116,-6,36), (26,144,119,-5,37),
        (32,149,123,-4,38), (44,151,126,-4,39), (97,169,138,-4,24),
        (145,185,146,-6,11), (178,192,146,-8,6), (201,192,137,-7,2),
        (221,184,123,-7,0), (236,155,107,-9,-1), (247,124,97,-11,-4),
        (248,116,91,-11,-3), (254,111,89,-11,-2), (262,87,81,-10,-1),
        (265,82,76,-9), (270,80,75,-8), (272,71,65,-8), (260,53,57,-9)]
    slots = [D, K, K, T, B, K, B, R, T, A, A, A, A, A, A, A, A, B, K, K, K, T, K, R]
    def mat(i, a):
        if 8 <= i < 18 and PI*.5 < abs(a) < PI*.82:
            return K if i != 13 else B
        return slots[i]
    shell('10 • Breastplate', profile, mat, shape=shape, cuts=24, fullness=.27 if heavy else .19)
    # Split, sunken gorget. A short pilot light is captured by the lower edge.
    if heavy:
        panel('11 • Intake', [
            (52, 8, 156, 2), (69, 81, 184, 7, 18), (96, 177, 208, 28, 33),
            (135, 238, 225, 53, 37), (173, 242, 226, 52, 40), (199, 235, 218, 51, 47),
            (221, 234, 213, 57, 33), (241, 221, 191, 56, 19), (257, 165, 145, 25, 1),
            (266, 86, 81, 13, 3)], [K,B,B,A,A,T,K,K,K], cuts=16)
        panel('12 • Radiator', [
            (92, 71, 189, 3, 12), (105, 97, 211, 6, 21),
            (148, 177, 234, 21, 31), (184, 201, 236, 25, 34),
            (207, 198, 222, 33, 30), (221, 187, 211, 29, 28)],
            [B,R,K,K,B], cuts=12)
        panel('13 • Thermal rail', [
            (167, 133, 229, 14,-19), (173, 141, 240, 14,-19),
            (179, 144, 242, 15,-20), (185, 145, 241, 15,-20),
            (191, 144, 232, 15,-21)], E, cuts=12)
        cast('14 • Radiator end bell', [(-41,-7),(-21,-36),(22,-49),(48,-29),
              (61,25),(13,59),(0,54),(-25,21)], 74, A, (179,169,208), (.03,.513,-.32), bevel=4)
        cast('15 • Bronze ridge', [(-18,-42),(-10,-40),(9,33),(2,40)],
             18, T, (155,174,225), (.08,.493,-.36), bevel=1.5)
        cast('16 • Exhaust', [(-22,-22),(16,-29),(32,16),(-11,32)],
             22, K, (192,167,206), (.0,.49,-.38), bevel=4)
        for i in range(3):
            cast('17 • Baffle', [(-16,-2),(16,-2),(16,2),(-16,2)],
                 8, B, (197+i,154+10*i,206-i), (.0,.49,-.47), bevel=1, detail=True)
    else:
        panel('11 • Throat', [
            (102, 2, 129, .1), (117, 17, 152, 2, 1), (133, 34, 156, 4, 3),
            (174, 57, 154, 7, 8), (198, 72, 147, 10, 7), (227, 92, 126, 16, 7),
            (251, 105, 87, 22, -5), (260, 92, 76, 19, -4), (264, 74, 59, 23, -5)],
            [B, K, K, V, V, K, K, K])
        panel('12 • Identity light', [
            (174, 47, 152, 4,-5), (177, 45, 157, 4,-5), (180, 46, 157, 4,-5),
            (183, 46, 156, 4,-5), (186, 46, 150, 4,-5)], H)
        cast('13 • Latch', [(-13,6),(0,-10),(13,6),(0,-4)],
             8, T, (0,141,159), (0.,.0,.0), bevel=.9, mirror=None, detail=True)
        cast('14 • Rib return', [(-16,-53),(4,-39),(14,23),(12,45),(-13,31),(-22,11)],
             46, K, (144,114,98), (.12,.737,-.362), bevel=6)
        cast('15 • Rib highlight', [(-12,-26),(-9,-23),(2,23),(-1,23)],
             16, T, (147,115,102), (.12,.737,-.362), bevel=.8, detail=True)

    if heavy:
        shell('18 • Neck seal', [(222,126,102,7),(252,116,96,7),(269,107,87,8),
              (278,97,79,14),(282,89,73,17),(285,80,69,17),(291,77,66,20),
              (300,74,65,22),(309,65,63,28)], [R,K,B,B,K,T,D,R])
    scale = 1.37 if heavy else 1.
    cast('18 • Dorsal rail', [(-70,-86),(-106,-19),(-96,66),(-64,88),(64,88),
          (96,66),(106,-19),(70,-86)], 64, K, (0,132,-163*scale),
         (.0, PI, 0.), bevel=12, mirror=None)
    for i in range(3):
        w = 64-7*i
        cast('19 • Heat exchanger', [(-w,-6),(-w-6,6),(w+6,6),(w,-6)],
             24, A if heavy else B, (0,119-i*24,-171*scale), (.07, PI, 0.),
             bevel=2.5, mirror=None, detail=True)
    cast('19 • Dorsal pilot', [(-55,-3),(-64,3),(64,3),(55,-3)], 6, H,
         (0,170,-167*scale), (0., PI, 0.), bevel=1, mirror=None)


def shoulder(heavy):
    # Much larger cross section and rearward rake on the Ram. No separate
    # spherical cap: the skirt wraps the upper arm as it pivots.
    if heavy:
        profile = [
            (-193, 3, 9,-53,0,47,0,2),(-190,79,91,-46,1,51,7,21),
            (-177,129,127,-38,7,51,16,31),(-148,145,146,-32,6,52,17,34),
            (-134,151,152,-29,5,53,15,37),(-89,173,178,-17,4,59,11,38),
            (-21,178,176,-8,0,62,18,29),(1,177,172,-6,0,63,26,18),
            (11,177,168,-4,0,63,28,14),(25,170,161,-3,0,59,31,9),
            (31,169,157,-5,0,57,34,7),(39,166,156,-4,0,53,39,3),
            (49,158,148,-4,0,47,41,-1),(57,149,145,-4,0,43,44,-4),
            (107,147,143,-4,0,42,56,-16),(119,124,130,-4,0,33,49,-17),
            (141,109,106,-4,0,26,43,-17),(153,68,80,1,0,19,33,-12)]
        slots = [K,B,T,A,A,A,A,T,B,R,K,K,K,T,B,K,D]
        emit = (9,13)
    else:
        profile = [
            (-90, 3, 4,-25,0,5),(-86,33,42,-23,0,6,0,4),
            (-73,55,68,-19,0,11,-5,11),(-63,71,84,-17,0,13,-6,15),
            (-33,82,96,-12,0,15,-2,17),(1,87,95,-6,0,15,6,12),
            (19,86,90,-3,0,14,15,6),(25,84,86,-2,0,14,16,2),
            (28,82,83,-2,0,14,19,-1),(32,80,82,-3,0,14,20,-4),
            (42,78,78,-3,0,14,24,-6),(52,75,75,-3,0,14,28,-9),
            (56,74,73,-4,0,14,29,-11),(62,69,69,-4,0,13,31,-13),
            (77,64,66,-5,0,9,35,-14),(91,48,58,-4,0,8,34,-12)]
        slots = [K,K,K,K,K,K,K,T,B,K,K,K,B,B,D]
        emit = (8,12)
    shift = PI*3/8
    width = PI*3/8
    def mat(i, az):
        if emit[0] <= i < emit[1] and abs(az-shift) < width:
            return H
        return slots[i]
    shell('20 • Shoulder shell', profile, mat, cuts=16, fullness=.36 if heavy else .22,
          mirror=None, shift=shift, width=width,
          v=[0]*emit[0]+[0,.25,.5,.75,1]+[1]*(len(profile)-emit[1]-1))


    if heavy:
        cast('21 • Outboard shell', [(-81,-68),(-38,-103),(53,-92),(109,-49),
             (113,73),(31,112),(-72,64),(-98,13)], 93, A, (227,-41,-2),
             (.0,1.49,.0), bevel=16, mirror=None)
        cast('22 • Strake', [(-63,-11),(66,-26),(55,-15),(-64,2)], 25, T,
             (235,24,3), (.0,1.49,.0), bevel=2, mirror=None)
        cast('23 • Cooling duct', [(-51,-26),(-31,-36),(53,-21),(54,39),(-42,28)],
             24, K, (234,-64,2), (.0,1.49,.0), bevel=6, mirror=None)
        for i in range(3):
            cast('24 • Chevron', [(-27,-3),(18,-3),(23,3),(-21,3)], 14, T,
                 (239,-81+i*14,3), (.0,1.49,.0), bevel=1.5, mirror=None, detail=True)
    else:
        cast('21 • Shoulder return', [(-22,-16),(0,-27),(13,-19),(19,-9),
             (14,32),(-25,14)], 16, K, (101,-4,-12), (.12,1.482,.01), bevel=4, mirror=None)


def vane():
    # Recessed cooling intakes flanking the Ram's spine. These use the
    # existing back pivots rather than riding on the shoulder bones.
    profile = [
        (-89,12,17,-35,0,15),(-61,57,77,-43,0,14),
        (21,77,86,-68,0,13), (109,89,99,-78,0,17,17,-16),
        (136,89,99,-91,0,18,19,-23), (141,88,98,-91,0,18,19,-23),
        (145,87,97,-91,0,18,19,-23), (151,85,95,-91,0,18,19,-23),
        (157,84,94,-91,0,18,19,-23), (186,79,89,-99,0,21,22,-29),
        (194,77,87,-99,0,21,22,-29), (197,64,78,-99,0,21,22,-29),
        (190,59,73,-99,0,21,22,-29), (173,54,69,-99,0,21,22,-29),
        (167,13,25,-99,0,21,6,-9), (166,1,2,-99,0,21)]
    shell('26 • Nacelle',profile,[K,B,A,A,K,H,H,H,K,A,T,T,R,R,R], cuts=12, fullness=.44,
          mirror=None, v=[0]*6+[.33,.66]+[1]*8)
    for i in range(3):
        cast('27 • Louver', [(-43,-4),(39,-4),(43,4),(-39,4)], 33, B, (21,199-i*10,-129+i*32),
             (-1.89,.0,.23), bevel=1, mirror=None, detail=True)
    cast('28 • Heat shield', [(-62,-44),(-37,-98),(51,-77),(66,78),(-51,111)],
         68, K, (21,34,-183), (-.18,PI,-.15), bevel=10, mirror=None)
    for i in range(3):
        cast('29 • Overflow', [(-43,-5),(49,4),(47,10),(-39,1)], 19, T,
             (24,48+i*19,-190-i*3), (-.18,PI,-.15), bevel=1.4, mirror=None, detail=True)


def driver():
    # Game-space mount and tip are unchanged. A relieved, bevelled silhouette
    # keeps the helmet and chest legible when viewed over the forward hand.
    cast('30 • Body', [(-119,-60),(-101,-119),(-46,-134),(-29,-159),(29,-159),
             (46,-134),(101,-119),(119,-60),(119,77),(66,159),(26,222),
             (0,240),(-26,222),(-66,159),(-119,77)], 164, A, (0,790,82),
             bevel=10, mirror=None)
    for side in (1,-1):
        angle = 0. if side>0 else PI
        cast('31 • End housing', [(-67,-96),(0,-155),(96,-160),(118,-131),(118,131),
             (96,160),(0,155),(-67,96)], 79, K, (111*side,790,113*side),
             (.0,angle,.0), bevel=9)
        cast('32 • Cooling line', [(-44,-33),(32,-94),(52,-92),(-42,-8)], 21, B,
             (123*side,785,120*side), (.0,angle,.0), bevel=4, detail=True)
        cast('33 • Lateral light', [(-37,-33),(32,-89),(41,-89),(-36,-24)],
             11, E, (123*side,785,122*side), (0.,angle,.0), bevel=1)
        cast('34 • Cover', [(-47,-80),(11,-99),(53,-75),(82,-47),(43,72),(11,99),(-47,87)],
             144, B, (9*side,790,91*side), (.0,angle,.0), bevel=11, mirror=None)
    cast('35 • Spine', [(-47,-104),(37,-127),(57,-119),(57,119),(37,127),(-47,104)],
         184, B, (144,790,92), bevel=8)
    cast('35 • End cap', [(-51,-122),(-36,-155),(32,-169),(52,-150),(52,150),
         (32,169),(-36,155),(-51,122)], 256, T, (249,790,128), bevel=11)
    cast('36 • Return', [(-87,-121),(-61,-145),(61,-145),(87,-121),(87,121),
         (61,145),(-61,145),(-87,121)], 15, B, (308,790,0), (.0,PI*.5,.0), bevel=5)
    cast('37 • Angular trim', [(-74,-108),(0,-121),(74,-108),(74,-100),
         (0,-109),(-74,-100)], 11, K, (310,790,0), (.0,PI*.5,.0), bevel=2)
    cast('38 • Band', [(-6,-145),(-5,-158),(4,-161),(6,-146),(6,146),(5,161),
         (-4,158),(-6,145)], 246, H, (190,790,123), bevel=4)


def pack(ob, mirror, detail):
    graph = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(graph)
    mesh = ev.to_mesh()
    mesh.calc_loop_triangles()
    split = mesh.corner_normals
    vertices, indices, simple = bytearray(), bytearray(), bytearray()
    which, corners = {}, {}
    u = mesh.attributes['Light U'].data
    v = mesh.attributes['Light V'].data
    def channel(x):
        return round(255 * min(max(x, 0.), 1.))
    for face in mesh.loop_triangles:
        if mirror == 'half' and face.center.x < 0:
            continue
        slot = face.material_index
        for i, loop in zip(face.vertices, face.loops):
            nrm = split[loop].vector.normalized()
            if nrm.length < .99:
                nrm = mesh.vertices[i].normal
            key = (i, slot, *(round(t*127) for t in nrm))
            if key not in which:
                p = mesh.vertices[i]
                x, y, z = p.co
                a, b, c = nrm
                assert nrm.length > .99, (ob.name, i)
                which[key] = len(which)
                vertices.extend(struct.pack('<3h3bBBB',
                    *(round(t*30000) for t in (x,z,-y)),
                    *(round(t*127) for t in (a,c,-b)),
                    channel(u[i].value), channel(v[i].value), slot))
            corners[(i,slot)] = which[key]
            indices.extend(struct.pack('<H', which[key]))

    # Build a second index buffer through the same Catmull-Clark limit
    # positions. It costs a fraction of another mesh, keeps seams aligned,
    # and uses the same highlight normals at both quality levels.
    parent = mesh.attributes.get('Parent face')
    if parent and not detail:
        groups = defaultdict(list)
        for p in mesh.polygons:
            if mirror == 'half' and p.center.x < 0:
                continue
            groups[parent.data[p.index].value].append(p)
        for quads in groups.values():
            usage = Counter(i for face in quads for i in face.vertices)
            boundary = {}
            for face in quads:
                ids = list(face.vertices)
                for a,b in zip(ids, ids[1:]+ids[:1]):
                    if usage[a] < 3 and usage[b] < 3:
                        boundary[a] = b
            a = next(i for i in usage if usage[i]==1)
            vs = []
            for j in range(4):
                vs.append(corners[(a, quads[0].material_index)])
                a = boundary[boundary[a]]
            a,b,c,d = vs
            simple.extend(struct.pack('<6H',a,b,c,a,c,d))
    ev.to_mesh_clear()
    return [int(bool(mirror)), int(detail), len(which), len(simple),
            base64.b64encode(vertices+indices+simple).decode('ascii')]


for model in ('trooper', 'heavy'):
    machine(model)
    for name, build in [('head', head), ('chest', chest), ('shoulder', shoulder)]:
        part(name)
        build(model == 'heavy')
    if model == 'heavy':
        part('vane')
        vane()
        part('driver')
        driver()
bpy.context.view_layer.update()
for obj, actor, section, mirror, detail in objects:
    outputs[actor][section].append(pack(obj, mirror, detail))
dest = Path(__file__).resolve().parents[2] / 'src/char/presswork_data.js'
dest.write_text('// Generated by tools/blender/machines.py — local positions, normals, optical UVs and indices.\n'
                + 'export default ' + json.dumps(outputs, separators=(',',':')) + ';\n')
print(dest, dest.stat().st_size, 'bytes')
if '--' in sys.argv:
    path = Path(sys.argv[sys.argv.index('--')+1]).resolve()
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)
