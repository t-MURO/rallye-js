"""Shared Blender 4.3 cockpit geometry and export helpers. Metres, +Y forward."""
import bpy as b, bmesh, math, os
from math import sin,cos,pi,radians as rad
from mathutils import Vector as V, Matrix
from pathlib import Path
out=Path(__file__).resolve().parent
b.ops.wm.read_factory_settings(use_empty=True)
scene=b.context.scene
scene.unit_settings.system='METRIC'
b.context.preferences.filepaths.save_version=0
def material(name,color,rough=.39,metal=0,alpha=1,glow=0):
    m=b.data.materials.new(name);m.use_nodes=True
    c=tuple((int(color[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
    m.diffuse_color=c[:3]+(alpha,)
    p=m.node_tree.nodes.get('Principled BSDF').inputs
    for key,value in [('Base Color',c),('Metallic',metal),('Roughness',rough),('Alpha',alpha),('Emission Color',c),('Emission Strength',glow)]:p[key].default_value=value
    if alpha<1:m.surface_render_method='BLENDED'
    return m
W=material('Alpine white','eeeae0',.26,.14)
Y=material('Sunflower','ffbb00',.28,.13)
R=material('Signal red','d31820',.31)
K=material('Jet black','101115',.52)
D=material('Anthracite flock','26282b',.86)
A=material('Aluminium','a6abb0',.28,.72)
M=material('Gunmetal','444851',.32,.56)
B=material('Satin black trim','17191f',.36)
T=material('Rubber','202024',.85)
G=material('Glazing','354861',.11,.16,.48)
Mirror=material('Centre mirror','7892a7',.18,.44)
L=material('Lamp reflector','ebe7d6',.18,.36,1,.28)
H=material('Amber','ff6d0a',.26,.15,1,.3)
J=material('BrakeLens','ba1013',.21,.17,1,.13)
F=material('Gauge ink','fff5cc',.55,0,1,.62)
N=material('Needle paint','ff481c',.4,0,1,.8)
C=material('Green lamp','23ff86',.28,0,1,1.3)
groups={}
def group(name,p=(0,0,0)):
    global col
    col=b.data.collections.new(name);scene.collection.children.link(col);groups[col]=V(p)
def add(n,data,m,p,rot=(0,0,0),bevel=0):
    o=b.data.objects.new(n,data);col.objects.link(o);o.location=p
    if hasattr(rot,'to_euler'):rot=rot.to_euler()
    o.rotation_euler=rot;data.materials.append(m)
    if bevel:
        mod=o.modifiers.new('Rolled edge','BEVEL');mod.segments=3;mod.width=bevel;mod.harden_normals=True
        mod=o.modifiers.new('Panel normals','WEIGHTED_NORMAL');mod.keep_sharp=True
    return o
def mesh(n,m,v,f,p=(0,0,0),rot=(0,0,0),bevel=0):
    g=b.data.meshes.new(n);g.from_pydata(v,[],f);g.update()
    return add(n,g,m,p,rot,bevel)
def box(n,m,p,d,bevel=0,rot=(0,0,0)):
    v=[(i*d[0]/2,j*d[1]/2,k*d[2]/2) for k in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    return mesh(n,m,v,[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)],p,rot,bevel)
def sheet(n,m,v,t=0):
    o=mesh(n,m,v,[tuple(range(len(v)))])
    if t:
        mod=o.modifiers.new('Panel depth','SOLIDIFY');mod.thickness=t;mod.offset=0
    return o
def beam(n,m,a,bp,r,sides=12):
    a=V(a);bp=V(bp);d=bp-a;v=[(r*cos(t*2*pi/sides),r*sin(t*2*pi/sides),z*d.length/2) for z in (-1,1) for t in range(sides)]
    f=[(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)]
    f+=[tuple(reversed(range(sides))),tuple(range(sides,sides*2))]
    o=mesh(n,m,v,f,(a+bp)/2,d.to_track_quat('Z','Y'))
    for i in range(sides):o.data.polygons[i].use_smooth=True
    return o
X=V((1,0,0));U=V((0,1,0));Z=V((0,0,1))
def disc(n,m,p,r,depth,axis=U,count=36):
    return beam(n,m,V(p)-axis*depth/2,V(p)+axis*depth/2,r,count)
def ring(n,m,p,r,t,axis=U,count=48,steps=8):
    v=[];f=[]
    for i in range(count):
        for j in range(steps):
            a=2*pi*i/count;q=2*pi*j/steps;w=r+t*cos(q)
            v.append((w*cos(a),w*sin(a),t*sin(q)))
            h=i*steps+j;l=i*steps+(j+1)%steps
            f.append((h,(h+steps)%(count*steps),(l+steps)%(count*steps),l))
    o=mesh(n,m,v,f,p,axis.to_track_quat('Z','Y'))
    for face in o.data.polygons:face.use_smooth=True
    return o
def path(n,m,pts,r):
    for a,c in zip(pts,pts[1:]):beam(n,m,a,c,r)
fontpath='/System/Library/Fonts/Supplemental/Arial Bold.ttf'
font=b.data.fonts.load(fontpath) if os.path.exists(fontpath) else None
def text(n,m,p,size,angle=0,slant=0,tilt=0):
    g=b.data.curves.new('Lettering','FONT');g.body=n;g.size=size;g.align_x='CENTER';g.align_y='CENTER';g.resolution_u=3;g.shear=slant
    if font:g.font=font
    return add(n,g,m,p,(pi/2+tilt,0,angle))
def band(n,m,rows):
    # A strip of sections running from left to right across the car.
    v=[point for row in rows for point in row];w=len(rows[0])
    f=[(i,i+1,i+1+w,i+w) for i in range(len(v)-w) if (i+1)%w]
    return mesh(n,m,v,f)
sides=(-1,1)
blue=material('Competition blue','18469c',.32,.35)

def shell(dx,cage):
    group('Interior structure')
    box('Toe board',K,(0,.777,.557),(1.61,.12,.646),.035)
    box('Footwells',T,(0,.1,.25),(1.55,1.55,.058),.025)
    box('Transmission tunnel',D,(0,.057,.322),(.283,1.52,.184),.057)
    box('Roof lining',D,(0,-.17,1.426),(1.29,.837,.09),.037)
    beam('Upper rail',cage,(-.56,.145,1.354),(.56,.145,1.354),.023)
    for s in sides:
        box('Door card',B,(.784*s,.071,.577),(.086,1.36,.639),.029)
        box('Window seal',T,(.757*s,.064,.884),(.069,1.327,.049),.016)
        box('Door recess',K,(.742*s,.191,.758),(.014,.205,.068),.006)
        beam('Latch',M,(.72*s,.108,.758),(.72*s,.226,.758),.009)
        for y in [-.42,-.22,.04,.32,.54]:
            disc('Door fastener',M,(.738*s,y,.83),.004,.008,X,8)
        beam('A pillar trim',B,(s*.75,.853,.845),(s*.576,.208,1.404),.042)
        path('Front leg',cage,[(.69*s,.63,.263),(.69*s,.659,.878),(.551*s,.144,1.354),(.55*s,-.62,1.354)],.024)
        beam('Side intrusion bar',cage,(s*.693,-.65,.777),(s*.695,.605,.325),.023)
        beam('Side intrusion bar',cage,(s*.697,-.65,.355),(s*.691,.567,.747),.023)
        beam('Energy absorbing foam',T,(s*.595,.303,1.206),(s*.552,.145,1.354),.03)
    for i,x in enumerate([dx-.103,dx,dx+.095]):
        beam('Pedal lever',M,(x,.642,.596),(x,.578,.389),.012)
        box('Pedal pad',A,(x,.561,.393),(.064,.017,.103 if i<2 else .142),.007,(-.2,0,0))
        for a in range(-1,2):
            for j in range(-2,3):
                disc('Grip insert',T,(x+a*.016,.55+j*.0036,.392+j*.018),.004,.005,U,10)
    box('Navigator footrest',M,(.374,.565,.385),(.408,.04,.257),.015,(-.43,0,0))
    for j in range(-2,3):
        for i in range(-4,5):
            disc('Lightening hole',K,(.374+i*.041,.54+j*.018,.394+j*.039),.012,.006,V((0,1,-.46)).normalized(),16)

def finish(name,dx,vehicle=False):
    stem=name+('-rally' if vehicle else '-cockpit')
    b.context.view_layer.update()
    def select(objs):
        b.ops.object.select_all(action='DESELECT')
        for o in objs:o.select_set(True)
        b.context.view_layer.objects.active=objs[0]
    letters=[o for o in scene.objects if o.type=='FONT']
    if letters:
        select(letters)
        b.ops.object.convert(target='MESH')
    group('Studio')
    def camera(name,eye,target,lens):
        d=b.data.cameras.new(name);o=b.data.objects.new(name,d);col.objects.link(o)
        d.lens=lens;d.clip_start=.018;o.location=eye;o.rotation_euler=(V(target)-V(eye)).to_track_quat('-Z','Y').to_euler()
        return o
    scene.camera=camera('Cockpit overview',(-.10,-.72,1.233),(-.035,.467,.737),25)
    camera('Instruments',(dx-.15,-.274,1.064),(dx+.083,.483,.832),35)
    for p,target,power,size in [((-.334,-.15,1.215),(-.284,.41,.69),5,.51),((.47,.05,1.08),(.127,.45,.63),3,.43)]:
        l=b.data.lights.new('Cabin softbox','AREA');l.energy=power;l.shape='DISK';l.size=size
        o=b.data.objects.new('Cabin softbox',l);col.objects.link(o);o.location=p;o.rotation_euler=(V(target)-V(p)).to_track_quat('-Z','Y').to_euler()
    camera('Driver',(dx,-.15,1.217),(dx,3,.756),16)
    if vehicle:
        scene.camera.data.clip_start=.73
        b.data.objects['Instruments'].data.clip_start=.27
        scene.camera=camera('Exterior',(-4.83,6.12,2.44),(0,.12,.697),53)
        camera('Rear three quarter',(4.76,-6.27,2.33),(0,-.12,.691),53)
        camera('Profile',(-8.2,0,1.013),(0,0,.707),55)
    for p,power,size in [((-3,2,5),440,5),((4,1,3),260,4),((1,-4,4),365,3)]:
        d=b.data.lights.new('Softbox','AREA');d.energy=power;d.shape='DISK';d.size=size
        o=b.data.objects.new('Softbox',d);col.objects.link(o);o.location=p;o.rotation_euler=(V((0,0,.6))-V(p)).to_track_quat('-Z','Y').to_euler()
    # The studio floor is excluded from the runtime GLB.
    ground=box('Studio ground',material('Studio slate','4c5664',.82),(0,0,-.021),(500,500,.032))
    ground.hide_set(True)
    scene.world=b.data.worlds.new('Studio');scene.world.color=(.24,.27,.33)
    scene.render.engine='CYCLES';scene.cycles.samples=16;scene.render.resolution_x=1920;scene.render.resolution_y=944
    scene.view_settings.view_transform='AgX'
    b.ops.object.select_all(action='DESELECT')
    for screen in b.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active;space.overlay.show_overlays=False;space.shading.color_type='MATERIAL'
                space.camera=scene.camera;space.region_3d.view_perspective='CAMERA';space.region_3d.view_camera_zoom=8
    # Preserve editable objects in the native scene. Batch only the exported version.
    # Native transform controls let artists pose the assemblies without joining their meshes.
    controls=[]
    for collection,pivot in groups.items():
        if not pivot.length:continue
        control=b.data.objects.new(collection.name+' pivot',None)
        control.location=pivot;control.empty_display_size=.065;collection.objects.link(control)
        controls.append(control)
        for o in collection.objects:
            if o!=control:
                o.parent=control;o.matrix_parent_inverse=Matrix.Translation(-pivot)
    b.context.view_layer.update()
    b.ops.wm.save_as_mainfile(filepath=str(out/(stem+'.blend')),compress=True)
    b.data.objects.remove(ground,do_unlink=True)
    for control in controls:
        for child in list(control.children):
            mat=child.matrix_world.copy();child.parent=None;child.matrix_world=mat
        b.data.objects.remove(control,do_unlink=True)
    for collection,pivot in groups.items():
        objs=[o for o in collection.objects if o.type=='MESH']
        if not objs:continue
        select(objs);b.ops.object.convert(target='MESH')
        if len(objs)>1:b.ops.object.join()
        o=b.context.object;o.name=collection.name
        b.ops.object.transform_apply(location=True,rotation=True,scale=True)
        o.data.transform(Matrix.Translation(-pivot));o.location=pivot
    b.ops.export_scene.gltf(filepath=str(out.parent/'models'/(stem+'.glb')),export_format='GLB',export_animations=False,export_cameras=False,export_lights=False)
