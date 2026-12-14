"""Urban furniture kit, in metres. Blender 4.3.2, no external add-ons.
blender -b --factory-startup -t 2 --python tools/blender/architecture.py
Set ASTRA_ARCHITECTURE_BLEND to save a copy of the editable scene.
"""
from math import sin, cos, pi
from pathlib import Path
from base64 import b64encode
from struct import pack
import os
import bpy
import bmesh
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.render.engine = 'BLENDER_EEVEE_NEXT'
root = Path(__file__).resolve().parents[2]
out = root / 'src/world/architecture_mesh.js'
stock = {}
seams = []
# In-game finishes are matched by slot, e.g. bronze at the tower,
# anodised blue along Chuo-dori. Viewport colours are for inspection.
inks = [
    ('Core', (0.034, 0.041, 0.06)), ('Graphite', (0.135, 0.16, 0.197)),
    ('Satin', (0.396, 0.453, 0.50)), ('Aluminium', (0.696, 0.72, 0.816)),
    ('Strip', (1.0, 0.827, 0.47)), ('Pilot', (0.22, 0.77, 1.0)),
    ('Glazing', (0.081, 0.176, 0.232)), ('Cladding', (0.127, 0.243, 0.387)),
    ('Glass block', (0.61, 0.419, 0.22)), ('White light', (1.0, 0.945, 0.90)),
]
CORE, DARK, STEEL, LIP, LAMP, PILOT, GLASS, PAINT, PANE, WHITE = range(len(inks))
materials = []
for name, color in inks:
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    materials.append(mat)


def panel(slot, *points):
    seams.append((slot, points))


def profile(slot, a, b, closed=False, capped=False):
    """Fold or extrude a sheet along two matched cross-sections."""
    assert len(a) == len(b)
    for i in range(len(a) - (not closed)):
        j = (i + 1) % len(a)
        panel(slot if isinstance(slot, int) else slot[i], a[i], a[j], b[j], b[i])
    if capped:
        assert closed
        face = slot if isinstance(slot, int) else slot[0]
        panel(face, *a[::-1])
        panel(face, *b)


def rect(slot, x, y, z, w, d, h):
    def loop(t):
        return [(x + i*w/2, y + j*d/2, t) for i,j in ((-1,-1), (1,-1), (1,1), (-1,1))]
    profile(slot, loop(z-h/2), loop(z+h/2), True, True)


def beam(slot, a, b, w, sides=4, end=None):
    along = (Vector(b) - Vector(a)).normalized()
    right = along.cross(Vector((1,0,0) if abs(along.z)>.94 else (0,0,1))).normalized()
    up = along.cross(right)
    def loop(p, r):
        return [Vector(p) + r*(sin(t)*right + cos(t)*up)
                for t in (2*pi*i/sides for i in range(sides))]
    profile(slot, loop(a,w), loop(b,w if end is None else end), True)


def store(name):
    # Preserve quads so the runtime's glass, bevel, UV and bounce-light
    # calculations are the same as those on the buildings they belong to.
    bm = bmesh.new()
    corners = {}
    for material, points in seams:
        face = []
        for p in points:
            key = tuple(round(v*1000) for v in p)
            if key not in corners:
                corners[key] = bm.verts.new([v*.001 for v in key])
            face.append(corners[key])
        bm.faces.new(face).material_index = material
    seams.clear()
    # Only triangulate n-gons. Keep authentic creases in the folded metal.
    ngons = [f for f in bm.faces if len(f.verts)>4]
    if ngons:
        bmesh.ops.triangulate(bm, faces=ngons, ngon_method='EAR_CLIP')
    bm.normal_update()
    if any(f.calc_area()<1e-6 for f in bm.faces):
        raise ValueError(name+' has a collapsed face')
    mesh = bpy.data.meshes.new(name)
    for mat in materials:
        mesh.materials.append(mat)
    bm.to_mesh(mesh)
    bm.free()
    if mesh.validate():
        raise ValueError('Invalid mesh '+name)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.location = ((len(stock)%3 - 1)*10.0, (len(stock)//3)*7.0, 0)
    stock[name] = obj


def fire_escape():
    # 2.71 m bank: alternating runs rise along the shallow face.
    # Front stringer, cut-tread nosings and two side landings.
    w, rise, n = 1.90, 1.355, 8
    for flip in (0, 1):
        m = 1-2*flip
        y = -.184 - .831*flip
        def p(t, dz=0, dy=0):
            return (m*w*(2*t-1), y+dy, (flip+t)*rise+dz)
        for i in range(n):
            t, u = i/n, (i+1)/n
            a,b,c = p(t, rise/n),p(u),p(t)
            panel(STEEL if i%2 else LIP, a, c, p(t,0,-.771), p(t,rise/n,-.771))
            panel(DARK, a,b,p(u,0,-.771),p(t,rise/n,-.771))
        for offset in (-.065, -.786):
            def channel(t):
                return [p(t,z,offset+d) for z,d in [(-.135,-.067),(-.135,0),(.108,0),(.108,-.067)]]
            profile([CORE, STEEL, LIP],channel(0),channel(1))
        edge = -.816
        for z,r in ((.487,.022),(.928,.043)):
            beam(LIP, p(0,z,edge),p(1,z,edge),r)
        for i in range(5):
            t=i*.25
            beam(STEEL,p(t,0,edge),p(t,.934,edge),.027)
        x = 2.35*m
        z = (flip+1)*rise
        rect(DARK,x,-.965,z-.096,.934,1.92,.192)
        rect(STEEL,x,-1.936,z+.388,.936,.112,.81)
        rect(LIP,x,-1.983,z+.844,1.047,.142,.128)
        rect(LAMP,x,-1.984,z-.114,.885,.088,.085)
        beam(DARK,(2.73*m,-1.792,-.18),(2.73*m,-1.792,2.53),.095)
        beam(STEEL,(x,-.061,z-.818),(x,-1.727,z-.132),.086)
        beam(LIP,(m*2.754,-1.941,z+.836),(m*2.754,-.127,z+.836),.053)
    store('stairs')


def condenser():
    # Folded grille and fan blades in a recess, not a decal.
    rect(DARK,0,.372,.67,1.794,.683,1.13)
    for s in (-1,1):
        rect(STEEL,s*.644,.322,.069,.13,.92,.138)
        rect(STEEL,s*.892,.333,.699,.098,.741,1.144)
    rect(LIP,0,.327,1.276,1.934,.788,.109)
    rect(STEEL,0,.335,.165,1.829,.74,.104)
    def ring(r,y,n=14):
        return [(-.296+r*cos(i*2*pi/n), y, .714+r*sin(i*2*pi/n)) for i in range(n)]
    profile([STEEL]*7+[LIP]*7,ring(.459,.022),ring(.418,-.063),True)
    profile(CORE,ring(.418,-.063),ring(.367,-.056),True)
    for i in range(7):
        a = 2*pi*i/7
        def p(t,r,n):
            return (-.296+r*cos(a+t),n,.714+r*sin(a+t))
        panel(STEEL,p(0,.079,-.086),p(.47,.091,-.082),
              p(.74,.347,-.062),p(.32,.348,-.096))
    panel(LIP,*ring(.098,-.086,7))
    rect(STEEL,.53,-.027,.681,.552,.131,1.006)
    rect(CORE,.514,-.106,.647,.351,.035,.632)
    for i in range(5):
        z=.378+.126*i
        panel(LIP,(.299,-.17,z),(.724,-.17,z),(.724,-.123,z+.048),(.299,-.123,z+.048))
    rect(PILOT,.55,-.105,1.09,.23,.06,.075)
    store('hvac')


def light():
    # S-shaped fork passes through the square concrete base and straightens
    # into a very shallow cantilever. Thinner as it reaches over traffic.
    rect(DARK,0,0,.462,.378,.378,.924)
    rect(LIP,0,0,.93,.402,.402,.074)
    rect(PILOT,0,0,1.095,.209,.217,.168)
    beam(STEEL,(0,0,1.151),(0,0,5.48),.141,6,.114)
    nodes = [(0,5.17,.156),(-.033,5.62,.172),(-.23,6.034,.19),
             (-.541,6.34,.184),(-.991,6.49,.15),(-1.45,6.55,.134),(-2.95,6.55,.09)]
    def section(i):
        x,z,h = nodes[i]
        a,b = nodes[max(0,i-1)],nodes[min(len(nodes)-1,i+1)]
        dir = Vector((b[0]-a[0],b[1]-a[1])).normalized()
        return [(x+dir.y*h*s,y,z-dir.x*h*s) for s,y in [(-1,-.136),(1,-.136),(1,.136),(-1,.136)]]
    for i in range(len(nodes)-1):
        profile([DARK,STEEL,LIP,STEEL],section(i),section(i+1),True)
    panel(LIP,*section(len(nodes)-1))
    beam(STEEL,(0,0,4.9),(-1.716,0,6.482),.041)
    rect(WHITE,-2.12,0,6.394,1.498,.249,.115)
    store('lamp')


def terrace():
    # Convex visor above a glazed entry, with swept brass endcaps and a
    # recessed strip of warm light. Rear plane y=0. Front projects 2.65 m.
    def ref(x):
        s = (x/3.16)**2
        depth=.927*s
        h=-.213*s
        return [(x,y+depth*k,z+h) for y,z,k in
                [(0,3.24,0),(-1.893,3.319,1),(-2.359,3.456,1),
                 (-2.627,3.694,1),(-2.64,3.786,1),(-2.473,3.837,1),
                 (-2.308,3.753,1),(-1.87,3.602,1),(0,3.487,0)]]
    for i in range(-5,5):
        a,b = ref(3.16*i/5),ref(3.16*(i+1)/5)
        profile([DARK, LAMP, PAINT, LIP, STEEL, LIP, STEEL, DARK],a,b)
        profile(STEEL,[(p[0],p[1],p[2]-.059) for p in a[:4]],
                [(p[0]+.065,p[1],p[2]-.059) for p in a[:4]])
    for sign in (-1, 1):
        panel(PAINT,*ref(3.16*sign))
        beam(STEEL,(sign*2.438,-.805,0),(sign*2.438,-.805,2.469),.127,6)
        beam(LIP,(sign*2.438,-.805,2.278),(sign*2.438,-1.853,3.199),.081)
        beam(LIP,(sign*2.438,-.805,2.278),(sign*2.438,-.108,3.199),.081)
        rect(PILOT,sign*2.44,-.932,1.321,.049,.04,1.567)
    rect(DARK,0,.315,1.723,6.268,.584,3.45)
    rect(CORE,0,-.084,.139,6.34,.325,.278)
    for j in range(-3,4):
        x=j*.882
        rect(STEEL,x+.413,-.086,1.644,.081,.207,2.965)
        for z,h,material in ((1.286,1.884,GLASS),(2.642,.605,PANE)):
            panel(material,(x-.424,-.09,z-h/2),(x+.401,-.09,z-h/2),
                  (x+.401,-.09,z+h/2),(x-.424,-.09,z+h/2))
    rect(STEEL,0,-.097,2.29,6.32,.139,.16)
    store('visor')


def corner():
    # Double-height portal for side entrances to the station and department stores.
    # Two nested surrounds create a shadow gap around the illuminated glass blocks.
    for s in (-1,1):
        beam(DARK,(s*1.54,-.03,0),(s*1.54,-.03,6.32),.258,6)
        beam(LIP,(s*1.41,-.245,.468),(s*1.41,-.245,5.644),.065)
        rect(PILOT,s*1.51,-.262,4.223,.084,.075,2.737)
        beam(STEEL,(s*1.42,-.04,2.04),(s*1.42,-1.687,2.897),.096)
        beam(STEEL,(s*1.458,-.119,3.24),(s*.339,-.119,5.94),.088)
        rect(DARK,s*.422,-.236,1.355,.048,.096,2.701)
    rect(STEEL,0,-.056,6.149,3.814,.455,.366)
    rect(WHITE,0,-.281,5.975,3.182,.088,.073)
    rect(PAINT,0,-.387,2.967,3.694,2.831,.231)
    rect(STEEL,0,-1.831,3.09,3.846,.247,.147)
    rect(LAMP,0,-1.798,2.883,3.687,.112,.128)
    rect(GLASS,0,.199,1.494,3.276,.397,2.955)
    rect(WHITE,0,-.064,2.496,2.916,.134,.061)
    rect(PANE,0,.143,4.477,2.833,.126,2.71)
    rect(CORE,0,.07,4.552,3.01,.079,.126)
    for s in (-1,0,1):
        rect(STEEL,s*.688,.02,4.467,.089,.123,2.815)
    store('portal')


def glazed_wall():
    # Recessed display bays with a fluted fascia and projecting sun fins.
    # A module is 5.44 m wide and 2.72 m high, with its sill as origin.
    for x in (-2.637,-1.334,0,1.334,2.637):
        beam(STEEL,(x,-.056,0),(x,-.056,2.72),.087)
    for i in range(4):
        x = (i-1.5)*1.32
        def pane(z,h,m):
            panel(m,(x-.61,0,z),(x+.61,0,z),(x+.61,0,z+h),(x-.61,0,z+h))
        pane(.241,1.48,GLASS)
        pane(1.875,.489,PANE)
    for z in (1.765,2.119,2.456):
        rect(STEEL,0,-.127,z,5.424,.361,.097)
    rect(PAINT,0,-.092,.069,5.466,.397,.254)
    rect(LIP,0,-.274,.185,5.482,.163,.054)
    for s in (-1,1):
        beam(LIP,(s*2.306,-.062,1.839),(s*2.306,-.886,2.61),.062)
    rect(DARK,0,-.386,2.625,5.5,1.127,.136)
    rect(LAMP,0,-.961,2.56,5.456,.147,.079)
    store('glassBay')


def dispenser():
    # Refrigerated shopfront vending machine. Wrap the shell over the top,
    # recess the product rail behind lit buttons and fold down the return slot.
    def shell(x):
        return [(x,y,z) for y,z in [(0,.126),(.704,.126),(.704,1.97),(.646,2.04),
                (.035,2.04),(-.068,1.949),(-.068,1.86),(0,1.794)]]
    profile([CORE,DARK,STEEL,LIP,PAINT,PAINT,STEEL,PAINT],
            shell(-.722),shell(.722),True,True)
    rect(CORE,0,.278,.066,1.368,.606,.136)
    for s in (-1,1):
        rect(PAINT,s*.659,-.017,1.024,.134,.118,1.796)
    rect(PAINT,0,-.039,.617,1.223,.119,.989)
    rect(STEEL,0,-.109,.377,1.18,.044,.296)
    rect(CORE,0,-.135,.383,1.052,.038,.19)
    rect(DARK,.404,-.143,.809,.298,.124,.424)
    rect(PILOT,.412,-.218,.886,.189,.041,.125)
    rect(WHITE,.412,-.212,.712,.112,.039,.042)
    rect(PANE,-.177,-.121,.814,.676,.042,.358)
    rect(WHITE,0,-.076,1.836,1.269,.092,.069)
    rect(PANE,0,-.036,1.478,1.153,.034,.711)
    for j in range(2):
        z=1.11+j*.354
        rect(STEEL,0,-.074,z,1.221,.128,.081)
        for k in range(7):
            x=(k-3)*.166
            h=.217+(k+j)%3*.026
            slot=[PAINT,LAMP,PILOT,STEEL,WHITE][(k*3+j)%5]
            panel(slot,(x-.054,-.084,z+.063),(x+.054,-.084,z+.063),
                  (x+.054,-.084,z+h),(x-.054,-.084,z+h))
            panel(CORE,(x-.054,-.084,z+h),(x+.054,-.084,z+h),
                  (x+.027,-.084,z+h+.048),(x-.027,-.084,z+h+.048))
            panel(WHITE,(x-.036,-.143,z-.011),(x+.036,-.143,z-.011),
                  (x+.036,-.143,z+.018),(x-.036,-.143,z+.018))
    store('dispenser')


for model in (fire_escape, condenser, light, terrace, corner, glazed_wall, dispenser):
    model()

# Store Y-up vertices once at 1 mm, index by 8 or 16 bits and encode face
# arity in the material byte. Runtime meshes join one city draw call.
lines = ['// Generated by tools/blender/architecture.py. See the script for regeneration.',
         'export const blocks = {']
for name,obj in stock.items():
    data = obj.data
    outbuf=bytearray(pack('<HH',len(data.vertices),len(data.polygons)))
    for v in data.vertices:
        outbuf.extend(pack('<hhh',*(round(v.co[k]*1000) for k in (0,2,1))))
    fmt = '<B' if len(data.vertices)<=256 else '<H'
    tris = 0
    for f in data.polygons:
        assert len(f.vertices) in (3,4)
        tris += len(f.vertices)-2
        outbuf.append(f.material_index + (128 if len(f.vertices)==4 else 0))
        for index in reversed(f.vertices):
            outbuf.extend(pack(fmt,index))
    print(name,len(data.vertices),'vertices',tris,'triangles',len(outbuf),'bytes')
    lines.append("  "+name+": '"+b64encode(outbuf).decode('ascii')+"',")
lines.append('};')
out.write_text('\n'.join(lines)+'\n',encoding='utf-8')
if os.environ.get('ASTRA_ARCHITECTURE_BLEND'):
    bpy.ops.wm.save_as_mainfile(filepath=os.environ['ASTRA_ARCHITECTURE_BLEND'],compress=True)
