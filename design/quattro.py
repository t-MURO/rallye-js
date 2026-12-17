"""Generate an original Sport quattro S1 E2 for Blender 4.3. All distances in metres, +Y forward."""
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
group('01 Monocoque')
box('Floor pan',K,(0,0,.197),(1.4,3.98,.092),.028)
box('Rear bulkhead',D,(0,-.83,.545),(1.49,.08,.72),.022)
box('Firewall',K,(0,.827,.52),(1.51,.06,.65),.024)
box('Engine bay',B,(0,1.395,.537),(1.285,1.26,.511),.042)
box('Cooling bay',K,(0,-1.403,.53),(1.31,1.24,.586),.03)
# Crown, bonnet, and boot
band('Crowned roof',W,[[(-w,y,h-.024),(-w+.064,y,h),(0,y,h+.011),(w-.064,y,h),(w,y,h-.024)] for y,w,h in [(-.892,.64,1.314),(-.74,.671,1.367),(-.15,.682,1.387),(.206,.673,1.372),(.305,.649,1.342)]])
box('Headliner',D,(0,-.27,1.328),(1.282,1.038,.033),.014)
band('Bonnet',W,[[(-w,y,z-.018),(-w+.06,y,z),(w-.06,y,z),(w,y,z-.018)] for y,w,z in [(.77,.821,.9),(1.07,.822,.883),(1.93,.811,.808),(2.024,.802,.777)]])
box('Rear deck',W,(0,-1.706,.879),(1.57,.685,.104),.023)
for s in sides:
    sheet('Quarter infill',W,[(s*.807,-1.26,.837),(s*.807,-.447,.837),(s*.807,-.447,.878),(s*.807,-1.26,.921)],.028)
    box('Door outer skin',W,(s*.797,.018,.537),(.062,1.324,.68),.018)
    box('Door card',W,(s*.753,.02,.549),(.04,1.238,.57),.02)
    box('Armrest',W,(s*.715,.036,.591),(.057,.438,.057),.015)
    box('Release lever',A,(s*.721,.249,.705),(.012,.116,.02),.006)
    box('Interior window ledge',B,(s*.769,.012,.856),(.091,1.424,.049),.016)
    box('Sill',Y,(s*.837,.021,.194),(.123,1.406,.113),.012)
    box('Window rubber',B,(s*.791,-.136,.873),(.059,1.824,.036),.009)
    path('Cant rail',W,[(s*.8,.818,.85),(s*.651,.277,1.337),(s*.65,-.827,1.326),(s*.79,-1.503,.903)],.04)
    beam('B post',B,(s*.798,-.388,.86),(s*.666,-.412,1.337),.032)
    sheet('C pillar',W,[(s*.79,-1.56,.87),(s*.79,-1.077,.87),(s*.667,-.67,1.331),(s*.653,-.885,1.349)],.027)
    sheet('Rear quarter light',G,[(s*.788,-1.092,.873),(s*.791,-.39,.873),(s*.661,-.41,1.33),(s*.663,-.679,1.33)])
    sheet('Side window',G,[(s*.795,-.382,.875),(s*.795,.797,.875),(s*.649,.263,1.34),(s*.663,-.4,1.34)])
    beam('Window guide',B,(s*.79,.491,.88),(s*.686,.392,1.244),.009)
    beam('Mirror arm',B,(s*.791,.53,.895),(s*.927,.538,.971),.024)
    box('Mirror housing',B,(s*.943,.539,.992),(.166,.092,.098),.032)
    box('Mirror',A,(s*.943,.493,.992),(.132,.009,.071),.004)
    box('Handle',K,(s*.834,-.319,.793),(.025,.149,.032),.007)
    for y in [-.522,.653]:box('Shut line',K,(s*.829,y,.554),(.004,.006,.602))
    box('Side flash',Y,(s*.83,.021,.692),(.006,1.288,.145))
    for j,m in enumerate([M,R,K]):
        y=-.255-j*.086
        sheet('Sport stripes',m,[(s*.836,y,.25),(s*.836,y+.078,.25),(s*.836,y+.318,.77),(s*.836,y+.24,.77)])
    a=pi*s/2
    box('Door panel surround',K,(s*.841,.296,.554),(.004,.442,.474))
    box('Competition panel',W,(s*.845,.296,.521),(.004,.429,.397))
    text('SANREMO  85',W,(s*.85,.296,.757),.047,a)
    text('5',K,(s*.851,.296,.531),.454,a,.065)
    text('quattro',K,(s*.902,.013,.196),.089,a,.12)
    text('Audi',K,(s*.84,-.423,.379),.069,a)
    text('Sport',K,(s*.84,-.426,.326),.062,a,.18)
    for h in [.296,.811]:box('Pinstripe',K,(s*.835,.027,h),(.004,1.219,.007))
    for j in range(3):
        box('Window flag',[K,R,Y][j],(s*.796,-.68,.979-j*.013),(.003,.073,.013))
    text('W. Röhrl',W,(s*.8,-.824,.966),.037,a)
    for j in range(3):
        box('Window flag',[K,R,Y][j],(s*.797,-.68,.929-j*.013),(.003,.073,.013))
    text('C. Geistdörfer',W,(s*.8,-.848,.916),.031,a)
    box('Front flare accent',Y,(s*.94,1.148,.774),(.006,.854,.036))
    box('Rear flare accent',Y,(s*.941,-1.152,.809),(.006,.844,.062))
    for i in range(4):box('Wing exit',K,(s*.944,-1.756,.777-i*.027),(.009,.289,.013))
    for i in range(4):box('Wing exit',M,(s*.947,1.791,.713-i*.016),(.007,.257,.008))
    # Flared wings with real cutouts and inner return lips
    for y in (1.157,-1.067):
        arch=[(-.394,.177),(-.392,.38)]+[(.386*cos(pi-i*pi/20),.342+.389*sin(pi-i*pi/20)) for i in range(21)]+[(.395,.38),(.404,.165)]
        for i in range(len(arch)-1):
            (u,h),(v,k)=arch[i:i+2]
            def top(d):return (.824-.074*(y+d-1.157)) if y>0 else .888
            if i>=1 and i<=21:
                sheet('Wing face',W,[(s*.936,y+u,h),(s*.936,y+v,k),(s*.936,y+v,top(v)),(s*.936,y+u,top(u))])
            sheet('Wheel well',K,[(s*.935,y+u,h),(s*.66,y+u,h),(s*.66,y+v,k),(s*.935,y+v,k)])
            beam('Arch lip',W,(s*.934,y+u,h),(s*.934,y+v,k),.009,8)
        low,high=(-.49,.856) if y>0 else (-.956,.448)
        for u,v in [(low,-.387),(.387,high)]:
            sheet('Quarter panel',W,[(s*.936,y+u,.157),(s*.936,y+v,.157),(s*.936,y+v,top(v)),(s*.936,y+u,top(u))],.012)
        band('Wing shoulder',W,[[(s*.936,y+u,top(u)),(s*.895,y+u,top(u)+.034),(s*.766,y+u,top(u)+.043)] for u in (low,high)])
        for edge in (low,high):
            h=top(edge)
            sheet('Shoulder end cap',W,[(s*.936,y+edge,h),(s*.895,y+edge,h+.034),(s*.766,y+edge,h+.043),(s*.766,y+edge,h-.014)],.004)
        box('Mud flap',K,(s*.822,y-.408,.173),(.229,.018,.274),.007)
        for u in (low,high):sheet('Wing return',W,[(s*.937,y+u,.156),(s*.937,y+u,top(u)),(s*.779,y+u,top(u)+.037),(s*.779,y+u,.166)],.01)
        for i in range(7):
            u=low+.038+i*(high-low-.076)/6
            disc('Wing rivet',A,(s*.94,y+u,top(u)-.022),.005,.006,X,8)
    box('Intake surround',K,(s*.942,-.681,.552),(.017,.113,.455),.008)
    for i in range(7):box('Intake vane',M,(s*.954,-.683,.367+i*.058),(.017,.106,.011),.003)
    for y,h in [(1.794,.59),(-1.741,.601)]:
        box('Gold shoulder',Y,(s*.944,y,h),(.006,.403,.124))
        text('Audi Sport' if y>0 else 'BOSCH',K,(s*.95,y,h),.061,a,.1)
    text('MICHELIN',K,(s*.947,1.792,.332),.055,a,.11)
    text('quattro',K,(s*.946,-1.743,.382),.08,a,.12)
sheet('Windshield',G,[(-.793,.835,.884),(.793,.835,.884),(.651,.282,1.341),(-.651,.282,1.341)])
sheet('Rear screen',G,[(-.768,-1.541,.922),(.768,-1.541,.922),(.65,-.871,1.33),(-.65,-.871,1.33)])
beam('Front seal',B,(-.805,.828,.894),(.805,.828,.894),.015)
for s in sides:
    beam('Wiper arm',B,(s*.342,.847,.904),(s*.342-.168,.761,.963),.007)
    beam('Wiper blade',K,(s*.342-.351,.775,.958),(s*.342+.106,.748,.975),.009)
    for y in [1.029,1.841]:
        z=.892-(y-1.03)*.087
        disc('Bonnet pin',A,(s*.674,y,z),.029,.01,Z)
        beam('Retaining clip',B,(s*.655,y-.015,z+.008),(s*.695,y+.015,z+.008),.004)
    for i in range(9):
        y=1.069+.045*i
        box('Bonnet louvre',K,(s*.43,y,.894-(y-1.03)*.087),(.343,.029,.014),.005,(-.086,0,0))
    for j,m in enumerate([Y,R,M]):
        x=s*(.466+j*.077)
        sheet('Bonnet flash',m,[(x,1.53,.846),(x+s*.069,1.53,.846),(x+s*.193,1.927,.812),(x+s*.116,1.927,.812)])
text('Audi Sport',K,(0,1.712,.83),.164,pi,.08,-pi/2+.088)
group('02 Aero and lighting')
box('Grille bezel',K,(0,2.008,.628),(1.796,.073,.267),.026)
for i in range(8):box('Grille slat',M,(0,2.05,.531+i*.026),(1.044,.02,.008),.003)
for i in range(4):ring('Four rings',A,((i-1.5)*.094,2.077,.633),.056,.008)
box('Air dam',W,(0,2.013,.331),(1.87,.135,.346),.026)
box('Apron flash',Y,(0,2.083,.446),(1.812,.012,.06),.005)
box('Centre duct',B,(0,2.085,.341),(.826,.013,.126),.006)
for i in range(21):box('Intercooler fin',M,((i-10)*.038,2.095,.34),(.006,.007,.114))
band('Snowplough',W,[[(-w,y,z),(w,y,z)] for y,z,w in [(2.071,.314,.925),(2.134,.197,.984),(2.23,.128,1.005)]])
box('Splitter',Y,(0,2.136,.122),(2.024,.227,.041),.011)
box('Splitter lip',K,(0,2.137,.095),(2.038,.232,.019),.007)
text('quattro',K,(0,2.17,.188),.105,pi,.15,-.52)
for s in sides:
    sheet('Dive plane',W,[(s*.933,2.069,.434),(s*.933,1.619,.174),(s*1.013,2.227,.129),(s*.994,2.205,.197)],.017)
    box('Outer duct',K,(s*.665,2.086,.352),(.309,.023,.129),.01)
    for i in range(4):box('Duct rib',M,(s*.665,2.101,.303+i*.031),(.305,.009,.006))
    box('Lamp pocket',M,(s*.683,2.05,.637),(.31,.035,.188),.014)
    box('Headlamp',L,(s*.676,2.069,.64),(.271,.016,.147),.007)
    for i in range(12):box('Lens flute',A,(s*(.556+i*.022),2.079,.64),(.004,.004,.137))
    box('Indicator',H,(s*.856,2.052,.624),(.063,.028,.147),.01)
    for j in range(2):
        x=s*(.241+j*.226);z=.488-j*.061
        beam('Lamp support',B,(x,2.063,z),(x,2.153,z),.039)
        disc('Aux housing',B,(x,2.153,z),.115,.098)
        ring('Lamp rim',A,(x,2.204,z),.102,.008)
        disc('Reflector',L,(x,2.206,z),.097,.009)
        for k in range(-4,5):
            h=(.092**2-(k*.019)**2)**.5
            beam('Lens prism',A,(x+k*.019,2.213,z-h),(x+k*.019,2.213,z+h),.0014,6)
        text('HELLA',K,(x,2.216,z),.038,pi)
for s in sides:
    box('Flank dam',W,(s*.934,1.84,.151),(.045,.525,.068),.012)
    sheet('Splitter return',Y,[(s*.947,1.583,.156),(s*.949,1.583,.119),(s*1.019,2.24,.103),(s*1.019,2.24,.141)],.014)
    sheet('Side apron',W,[(s*.94,1.583,.157),(s*.94,1.61,.189),(s*.94,2.071,.41),(s*1.012,2.224,.139)],.009)
box('Rear apron',W,(0,-2.015,.54),(1.789,.13,.71),.038)
box('Twin radiator intake',K,(0,-2.083,.454),(1.626,.039,.34),.016)
for s in sides:
    for j in range(11):box('Radiator slat',M,(s*.413,-2.107,.306+j*.029),(.765,.01,.01))
    for j in range(4):box('Radiator brace',A,(s*(.077+j*.199),-2.117,.454),(.009,.009,.309))
    box('Tail bezel',K,(s*.615,-2.084,.758),(.483,.047,.18),.013)
    box('Tail light',J,(s*.59,-2.109,.758),(.352,.021,.146),.01)
    box('Reverse',L,(s*.458,-2.122,.731),(.077,.006,.052))
    box('Rear flasher',H,(s*.804,-2.109,.758),(.065,.022,.143),.007)
    for j in range(5):box('Lens rib',R,(s*.591,-2.122,.703+j*.027),(.331,.004,.004))
    sheet('Wing upright',W,[(s*.697,-1.47,.921),(s*.697,-1.845,1.241),(s*.697,-2.093,1.244),(s*.697,-1.993,.886)],.033)
    sheet('Wing endplate',W,[(s*.91,-1.657,1.149),(s*.91,-2.085,1.128),(s*.91,-2.179,1.388),(s*.91,-2.04,1.291),(s*.91,-1.682,1.246)],.018)
    text('Audi',R,(s*.924,-1.887,1.207),.078,s*pi/2)
    for j in range(7):box('Cooling louvre',B,(s*.464,-1.569-j*.047,.944),(.369,.034,.023),.007)
box('Backbone',W,(0,-2.109,.451),(.044,.045,.346),.011)
box('Rear lip',Y,(0,-2.086,.211),(1.814,.112,.066),.012)
box('Plate',K,(0,-2.093,.759),(.502,.023,.133),.008)
text('IN • NQ 31',W,(0,-2.107,.76),.08)
box('Main plane',W,(0,-1.881,1.206),(1.828,.45,.069),.024,(-.121,0,0))
box('Gurney flap',Y,(0,-2.111,1.246),(1.825,.025,.077),.007)
text('Audi Sport',K,(0,-2.128,1.25),.074,0,.13)
disc('Exhaust tip',A,(-.612,-2.083,.152),.061,.217)
disc('Exhaust bore',K,(-.612,-2.194,.152),.052,.005)
ring('Tow eye',R,(.51,-2.139,.165),.036,.008)
beam('Aerial',K,(.123,-.513,1.39),(.123,-.657,1.776),.004)
disc('Antenna mount',B,(.123,-.513,1.397),.022,.025,Z)
for s in sides:
    for y in (1.157,-1.067):
        p=V((s*.801,y,.331));group('Tire'+('F' if y>0 else 'R')+('L' if s<0 else 'R'),p)
        def ax(u):return p+s*X*u
        disc('Gravel tyre',T,p,.331,.192,X,64)
        for a in sides:ring('Shoulder',T,ax(a*.091),.3,.031,X,64)
        disc('Sidewall',T,ax(.105),.305,.026,X,64)
        ring('Bead',B,ax(.12),.261,.003,X)
        disc('Wheel barrel',K,ax(.117),.219,.012,X)
        ring('Rim flange',W,ax(.125),.209,.013,X)
        ring('Rim lip',A,ax(.132),.221,.004,X)
        disc('Brake disc',M,ax(.124),.146,.008,X)
        disc('Hub',W,ax(.139),.079,.048,X)
        disc('Centre',A,ax(.164),.032,.009,X)
        for i in range(5):
            t=2*pi*i/5;v=U*cos(t)+Z*sin(t);w=U*sin(t)-Z*cos(t)
            disc('Wheel nut',M,ax(.164)+v*.051,.01,.016,X,6)
            a=ax(.142)
            sheet('Spoke',W,[a+.05*v+.034*w,a+.21*v+.022*w,a+.21*v-.022*w,a+.05*v-.034*w],.026)
        for i in range(40):
            t=i*pi/20
            box('Tread block',B,p+.329*(U*cos(t)+Z*sin(t)),(.181,.005,.028),.001,(t,.15,0))
group('03 Safety cell')
for s in sides:
    path('Main hoop',W,[(s*.681,-.552,.2),(s*.681,-.552,.864),(s*.577,-.552,1.254),(s*.523,-.552,1.291),(0,-.552,1.291)],.024)
    path('Cage leg',W,[(s*.58,-.566,1.271),(s*.596,.239,1.279),(s*.715,.731,.864),(s*.715,.742,.229)],.023)
    beam('Side intrusion bar',W,(s*.683,-.55,.717),(s*.698,.676,.27),.019)
    beam('Cross brace',W,(s*.633,-.571,.235),(-s*.565,-.578,1.232),.017)
    beam('Cage padding',D,(s*.599,.244,1.274),(s*.71,.71,.886),.032)
    box('Bucket cushion',D,(s*.356,-.105,.355),(.449,.508,.137),.051)
    box('Bucket shell',B,(s*.356,-.36,.721),(.457,.123,.788),.058,(.155,0,0))
    box('Head restraint',D,(s*.356,-.437,1.084),(.24,.156,.245),.048)
    text('RECARO',W,(s*.356,-.354,1.121),.036,pi)
    for a in sides:
        x=s*.356+a*.101
        box('Shoulder opening',K,(x,-.309,.962),(.081,.022,.051),.01)
        path('Harness',R,[(x,-.297,.97),(x,-.234,.783),(x,-.173,.44),(s*.356,-.121,.424)],.024)
        box('Harness clasp',A,(x,-.224,.715),(.059,.026,.072),.007)
        box('Seat bolster',B,(s*.356+a*.212,-.23,.595),(.084,.236,.452),.041,(.26,0,0))
    disc('Lap buckle',A,(s*.356,-.118,.441),.047,.031,Z)
    disc('Release',R,(s*.356,-.118,.459),.027,.007,Z)
box('Tunnel',W,(0,.022,.307),(.212,1.498,.22),.043)
beam('Shifter',A,(0,.143,.4),(0,.047,.704),.012)
# Turned knob with a cylindrical middle and rolled shoulders
knob=box('Gear knob',K,(0,.047,.721),(.058,.058,.06),.027)
knob.modifiers['Rolled edge'].segments=9
beam('Hydraulic handbrake',M,(-.08,.257,.41),(-.088,.151,.67),.012)
beam('Handbrake grip',K,(-.088,.151,.67),(-.093,.112,.757),.018)
# Exposed gear gate and bare pedal box
for side in [-1,1]:
    path('Braided cable',K,[(.195*side,.486,.688),(.255*side,.529,.576),(.304*side,.609,.565),(.419*side,.718,.506)],.006)
    for i in range(3):disc('Cable gland',A,(.197*side+i*.025,.485,.662),.009,.023,Z,10)
box('Mounting plate',A,(0,.151,.426),(.175,.284,.012),.005)
box('Gate cutout',K,(0,.145,.434),(.105,.128,.006),.002)
for s in sides:
    box('Gear tower',M,(s*.05,.139,.474),(.008,.099,.094),.003)
    for yy in [.032,.259]:disc('Bolt',M,(s*.072,yy,.436),.007,.008,Z,6)
beam('Selector pivot',A,(-.068,.127,.483),(.068,.127,.483),.014)
disc('Knob ferrule',B,(0,.06,.667),.021,.053,V((0,-.3,1)).normalized())
for i in range(3):
    beam('Gear wiring',B,(.061+i*.006,.131,.482),(.077+i*.006,.228,.443),.003)
    beam('Gear wiring',B,(.077+i*.006,.228,.443),(.077+i*.006,.469,.403),.003)
for j in range(3):
    x=[-.506,-.383,-.259][j]
    beam('Pedal lever',M,(x+.014,.749,.571),(x,.643,.346),.012)
    disc('Hinge',A,(x+.014,.749,.57),.017,.041,X)
    if j<2:
        box('Clutch' if not j else 'Brake',T,(x,.63,.346),(.072,.026,.097),.01)
        for i in range(7):box('Moulded rubber',D,(x,.615,.313+.011*i),(.061,.005,.004),.001)
    else:
        box('Throttle blade',A,(x,.623,.356),(.068,.015,.136),.007)
        for i in range(7):
            for k in range(3):disc('Drilling',K,(x+.017*(k-1),.614,.307+.016*i),.004,.003,U,10)
box('Heel plate',M,(-.394,.47,.276),(.352,.221,.005),.002)
for i in range(12):
    for j in range(5):
        box('Anti-slip rib',A,(-.549+.028*i,.392+.038*j,.28),(.019,.004,.002),0,(0,0,(-1)**(i+j)*.58))
box('Footrest',M,(-.617,.611,.36),(.081,.022,.184),.011,(-.23,0,0))
for i in range(3):
    disc('Footrest recess',K,(-.617,.587+i*.012,.322+i*.049),.016,.005,V((0,1,-.23)).normalized())
for j in range(4):
    path('Loom',B,[(-.716,.59,.65),(-.658,.611,.59-j*.009),(-.603,.658,.56-j*.009),(-.552,.715,.49-j*.009)],.005)
group('04 Instrument carrier')
Panel=material('Anodised instrument plate','191a1c',.57,.14)
Dial=material('Silk black VDO dial','0b0c0f',.68)
Ivory=material('Dial printing','e6e2d5',.5,0,1,.28)
Lime=material('Tachometer printing','d1dd72',.57,0,1,.25)
Yellow=material('Tachometer hand','ffdb24',.48,0,1,.28)
Blue=material('Horn badge • blue enamel','14579c',.27,.2)
Leather=material('Leather rim','151519',.41)
Screw=material('Black oxide','29292b',.42,.51)
Grey=material('Grey rubber bellows','49494a',.67)
Offwhite=material('Painted rollbar','dedbd0',.41,.12)
def fastener(x,y,z,r=.0035):
    disc('Panel screw',Screw,(x,y,z),r,.003,U,10)
    box('Screw slot',K,(x,y-.0018,z),(r*1.35,.0006,.00085))
# Bare steel shell and full-width painted cross-tube, without a moulded hood.
box('Scuttle',D,(0,.692,.826),(1.528,.407,.096),.018)
box('Under scuttle',K,(0,.736,.699),(1.475,.122,.184),.022)
beam('Ivory scuttle tube',Offwhite,(-.765,.462,.894),(.765,.462,.894),.025,36)
for s in sides:
    beam('Return tube',Offwhite,(s*.746,.461,.893),(s*.748,.762,.888),.022)
    box('Demister plenum',B,(s*.358,.736,.874),(.557,.058,.015),.006)
    for k in range(13):
        box('Demister fin',D,(s*.358+(k-6)*.039,.736,.882),(.004,.052,.005))
    beam('Knee bar',Offwhite,(s*.733,.637,.738),(s*.615,.373,.241),.021)
    box('Inner sill',Offwhite,(s*.688,.016,.269),(.126,1.321,.083),.018)
    box('Pressed door skin',Offwhite,(s*.734,.008,.541),(.012,1.139,.565),.005)
    for z in [.394,.446,.72]:beam('Pressed rib',Offwhite,(s*.713,-.428,z),(s*.713,.551,z),.008)
    beam('Door pull',K,(s*.681,.081,.64),(s*.681,.314,.64),.011)
    for y in [.081,.314]:beam('Handle end',K,(s*.681,y,.64),(s*.718,y,.64),.011)
    box('Footwell',Offwhite,(s*.366,.463,.258),(.526,.666,.029),.011)
    box('Toe board',Offwhite,(s*.37,.762,.416),(.534,.026,.354),.012,(-.22,0,0))
    box('Inner wing',Offwhite,(s*.656,.587,.37),(.161,.38,.244),.064)
box('Driver instrument board',Panel,(-.421,.474,.772),(.668,.018,.193),.004)
box('Passenger instrument board',Panel,(.385,.479,.776),(.691,.021,.178),.006)
for x in [-.737,-.558,-.295,-.095]:
    for z in [.684,.857]:fastener(x,.463,z)
# The faces share the same plane but have distinct numerals, ranges and index colours.
def gauge(x,z,r,label,numbers,kind=None,angle=-90,chrome=False):
    global col
    original=col
    center=V((x,.448,z))
    rev=kind=='RevNeedle'
    speed=kind=='SpeedNeedle'
    ink=Lime if rev else Ivory
    disc('Gauge cup '+label,K,(x,.462,z),r,.016,U,48)
    ring('Folded rim',A if chrome else Screw,(x,.454,z),r*.921,r*.07,U,48)
    disc('Printed face '+label,Dial,(x,.454,z),r*.868,.004,U,56)
    count=(len(numbers)-1)*(4 if speed or rev else 5)
    major=4 if speed or rev else 5
    start=-224; sweep=268
    def vec(deg):return V((cos(rad(deg)),0,-sin(rad(deg))))
    for i in range(count+1):
        a=start+sweep*i/count
        v=vec(a)
        colour=N if rev and i>count*.82 else ink
        tick=r*(.135 if i%major==0 else .069)
        p=center+v*(r*.823-tick*.5)+U*.002
        box('Graduation',colour,p,(tick,.00065,r*(.022 if i%major==0 else .012)),0,(0,rad(a),0))
        if i%major==0:
            text(str(numbers[i//major]),colour,center+U*.002+v*r*.555,r*(.168 if speed else .19))
    if speed:
        for zz,readout in [(.208,'0 0 0 0 3'),(-.231,'0 0 0')]:
            box('Odometer aperture',D,(x,.4503,z+r*zz),(.041 if zz>0 else .026,.0015,.0085))
            text(readout,Ivory,(x,.449,z+r*zz),.0076)
    if rev:
        for a in range(-9,33,3):
            beam('Limit sector',N,center+vec(a)*r*.72,center+vec(a)*r*.816,.0012,5)
    text(label,ink,(x,.449,z-r*(.446 if speed else .342)),r*(.119 if kind else .208))
    if kind:text('VDO',Ivory,(x,.449,z-r*.589),r*.091)
    disc('Needle bearing',Screw,(x,.442,z),r*.082,.006,U,20)
    if kind:group(kind,center)
    v=vec(start if kind else angle);w=V((-v.z,0,v.x))
    m=Yellow if rev else (Ivory if chrome else N)
    sheet('Enamel pointer',m,[center-v*r*.176+w*r*.035,center+v*r*.804+w*r*.012,center+v*r*.804-w*r*.012,center-v*r*.176-w*r*.035],.0012)
    col=original
gauge(-.666,.759,.057,'km/h',range(0,201,20),'SpeedNeedle')
gauge(-.539,.722,.040,'FUEL P',range(0,11,2),angle=-144,chrome=True)
gauge(-.463,.814,.041,'OIL T',[60,90,120,150],angle=-148)
gauge(-.451,.733,.037,'WATER T',[40,80,120],angle=-139)
gauge(-.355,.802,.057,'RPM x 1000',range(11),'RevNeedle')
gauge(-.257,.809,.037,'GAS %',[0,25,50,75,100],angle=-157)
gauge(-.275,.725,.035,'OIL P',[0,2,4,6,8],angle=-138)
gauge(-.191,.725,.034,'VOLT',[8,12,16],angle=-67)
for x,z,m in [(-.542,.818,A),(-.118,.804,R)]:
    disc('Pull-switch flange',A,(x,.454,z),.021,.014)
    disc('Pull-switch stem',M,(x,.437,z),.011,.036)
    disc('Pull-switch knob',m,(x,.415,z),.021,.017)
    ring('Knurled edge',m,(x,.407,z),.018,.003)
for z in [.711,.751]:
    disc('Stalk nut',A,(-.122,.45,z),.008,.016,U,6)
    beam('Toggle',K,(-.122,.444,z),(-.122,.414,z+.01),.0035)
def vent(x):
    box('Air outlet surround',Grey,(x,.479,.64),(.165,.049,.079),.008)
    box('Air outlet',K,(x,.452,.64),(.152,.01,.067),.004)
    for i in range(4):box('Horizontal grille',M,(x,.443,.618+i*.015),(.149,.01,.003))
    for i in [-1,0,1]:box('Vertical grille',D,(x+i*.046,.441,.639),(.004,.007,.062))
    box('Vent tab',Grey,(x+.023,.435,.641),(.024,.012,.009),.003)
vent(-.19);vent(.27)
# Upper bank, two tiers of push switches and lower removable fuse and warning panel.
group('04 Centre electrics')
box('Upper switch tray',K,(.039,.463,.765),(.243,.056,.204),.005)
for row in range(2):
    for i in range(8):
        x=-.059+i*.027;z=.845-row*.036
        disc('Fuse collar',M,(x,.432,z),.009,.008,U,16)
        disc('Fuse cap',B,(x,.422,z),.007,.016,U,12)
        box('Fuse index',Grey,(x,.413,z),(.009,.001,.001))
for j in range(2):
    for i in range(6):
        x=-.059+i*.038;z=.759-j*.049
        box('Rocker frame',Screw,(x,.418,z),(.036,.039,.045),.003)
        m=R if (i,j)==(4,0) else (K if i==5 or (j and not i) else D)
        box('Rocker',m,(x,.393,z),(.033,.021,.041),.004,((1 if j else -1)*.178,0,0))
        box('Rocker index',Grey if m!=R else W,(x,.381,z+.004),(.014,.001,.002))
for j in range(6):
    for i in range(2):
        box('Rocker witness mark',A,(-.059+j*.038,.379,.755-i*.049),(.009,.001,.001))
box('Lower electrical panel',Panel,(.04,.427,.552),(.251,.055,.228),.005)
for x in [-.075,.155]:
    for z in [.45,.653]:fastener(x,.397,z,.005)
jewels=[material('Yellow lens','ce8621'),material('Red lens','982028'),material('Green lens','16654d')]
for j in range(6):
    x=-.053+j*.037
    disc('Indicator bezel',Screw,(x,.391,.631),.015,.016)
    disc('Warning jewel',jewels[[1,0,0,1,1,2][j]],(x,.382,.631),.0119,.005)
    box('Engraving strip',Grey,(x,.396,.605),(.027,.002,.006))
    box('Breaker mount',K,(x,.392,.574),(.03,.017,.041),.003)
    disc('Hex nut',A,(x,.38,.574),.0091,.01,U,6)
    beam('Breaker toggle',Screw,(x,.374,.574),(x,.351,.565+.017*(j%2)),.004)
    if j<2:
        box('Lower rocker',K if j==0 else R,(x,.379,.509),(.029,.039,.045),.004,(-.16,0,0))
    else:
        for z in [.486,.526]:
            disc('Auxiliary fuse',B,(x,.388,z),.011,.026,U,12)
            disc('Fuse button',Grey,(x,.374,z),.006,.005,U,12)
for side in [-1,1]:
    path('Wiring sheath',K,[(.04+side*.083,.428,.454),(.04+side*.084,.421,.392),(.04+side*.049,.482,.343),(.041,.651,.356)],.008)
# Co-driver hardware and ducting.
box('Navigator shelf',M,(.426,.449,.702),(.489,.125,.02),.006)
box('Radio unit',B,(.301,.452,.743),(.23,.129,.056),.006)
for i in range(7):disc('Radio key',Grey if i!=2 else jewels[2],(.236+i*.021,.381,.743),.005,.014,U,10)
for x in [.211,.391]:disc('Knurled knob',Screw,(x,.378,.743),.017,.026)
box('Co-driver dash insert',Panel,(.273,.451,.817),(.223,.028,.088),.006)
disc('Vent bezel',Screw,(.325,.429,.815),.038,.017)
disc('Adjustable air outlet',K,(.325,.416,.815),.031,.017)
for i in [-2,-1,0,1,2]:box('Louvre',M,(.325,.405,.815+i*.01),(.052-abs(i)*.005,.009,.002),.0008)
for i in range(2):
    x=.195+.04*i
    disc('Navigator control',K,(x,.425,.814),.015,.034,U,20)
    box('Control index',W,(x,.406,.821),(.002,.003,.009))
box('Navigation bracket',B,(.504,.44,.817),(.241,.107,.099),.007)
box('Tripmeter visor',K,(.504,.373,.855),(.25,.077,.016),.004)
for x in [.452,.553]:
    box('Trip window',Grey,(x,.383,.809),(.087,.009,.038),.002)
    box('Counter window',K,(x,.377,.809),(.079,.005,.028))
    text('0 0 0 0',Ivory,(x,.373,.809),.018)
for i in range(2):
    xx=.313+i*.065
    path('Passenger duct',Grey,[(xx,.671,.702),(xx,.623,.587),(xx+.07,.531,.437),(xx+.07,.393,.334),(xx+.083,-.228,.312)],.031)
    for y in [.29,.253,.022]:ring('Duct band',Screw,(xx+.079,y,.326),.031,.003)
# Steering wheel, column and stalks. The steel spokes are solid, with no centre stripe.
group('04 Column')
hub=V((-.355,.293,.768))
axis=V((0,1,-.338)).normalized()
rise=V((0,.338,1)).normalized()
beam('Steering shaft',Screw,hub,hub+axis*.307,.029)
for i in range(12):
    disc('Bellows',Grey if i%2 else D,hub+axis*(.027+i*.011),.045 if i%2 else .04,.014,axis)
for s in sides:
    start=hub+axis*.17+X*(s*.035)
    end=start+V((s*.18,-.034,s*.046))
    beam('Column stalk',B,start,end,.008)
    beam('Stalk end',D,end-X*(s*.063),end,.013)
    text('< >' if s<0 else 'W',Ivory,end-X*(s*.018)-U*.013,.011)
box('Roof header',B,(0,.269,1.325),(1.316,.099,.063),.019)
beam('Mirror stalk',K,(0,.27,1.335),(0,.387,1.22),.008)
box('Mirror shell',K,(0,.392,1.206),(.221,.031,.072),.014)
box('Rearview glass',Mirror,(0,.374,1.206),(.204,.006,.056),.002)
group('Steering',hub)
def wheelpoint(x,z,d=0):return hub+X*x+rise*z+axis*d
ring('Leather grip',Leather,hub,.165,.016,axis,96,12)
ring('Inside seam',Screw,hub-axis*.006,.151,.0015,axis,96,6)
for i in range(96):
    t=i*pi/48
    beam('Stitch',Grey,wheelpoint(.151*cos(t),.151*sin(t),-.009),wheelpoint(.151*cos(t+.034),.151*sin(t+.034),-.009),.00046,4)
for s in sides:
    sheet('Thumb grip',Leather,[wheelpoint(s*x,z) for x,z in [(.096,.031),(.129,.038),(.149,.065),(.164,.045),(.164,-.033),(.143,-.045),(.123,-.008),(.096,-.011)]],.026)
    sheet('Flat steel arm',Panel,[wheelpoint(s*x,z) for x,z in [(.01,.04),(.114,.036),(.114,-.013),(.072,-.018),(.033,-.043)]],.009)
sheet('Lower leather',Leather,[wheelpoint(x,z) for x,z in [(-.02,-.09),(-.032,-.157),(.032,-.157),(.02,-.09)]],.022)
sheet('Centre pressing',Panel,[wheelpoint(x,z,-.006) for x,z in [(-.084,.038),(.084,.038),(.078,-.015),(.044,-.039),(.024,-.104),(-.024,-.104),(-.044,-.039),(-.078,-.015)]],.006)
disc('Padded horn boss',K,hub-axis*.014,.041,.016,axis)
ring('Horn bezel',Screw,hub-axis*.024,.035,.0024,axis)
disc('Blue Audi button',Blue,hub-axis*.026,.019,.005,axis)
for i in range(4):ring('Audi emblem',W,wheelpoint((i-1.5)*.006,0,-.029),.0041,.00052,axis,18,5)
for i in range(6):
    a=pi*i/3+pi/2
    disc('Recessed bolt',Screw,wheelpoint(.045*cos(a),.045*sin(a),-.012),.0042,.003,axis,8)
    disc('Allen key socket',K,wheelpoint(.045*cos(a),.045*sin(a),-.014),.002,.001,axis,6)
text('momo',Y,wheelpoint(0,-.063,-.011),.019,0,0,-.326)
# Bake lettering to outlines so the file is font-independent.
b.context.view_layer.update()
def select(objs):
    b.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    b.context.view_layer.objects.active=objs[0]
select([o for o in scene.objects if o.type=='FONT'])
b.ops.object.convert(target='MESH')
group('05 Cameras and softboxes')
def camera(name,eye,target,lens):
    d=b.data.cameras.new(name);o=b.data.objects.new(name,d);col.objects.link(o)
    d.lens=lens;d.clip_start=.018;o.location=eye;o.rotation_euler=(V(target)-V(eye)).to_track_quat('-Z','Y').to_euler()
    return o
camera('Exterior',(-4.65,5.63,2.38),(0,.14,.705),47)
scene.camera=camera('Cockpit overview',(-.218,-.661,1.203),(-.084,.433,.72),26)
scene.camera.data.clip_start=.74
close=camera('Instruments',(-.654,-.332,1.007),(-.252,.441,.728),30)
close.data.clip_start=.282
for p,target,power,size in [((-.334,-.15,1.215),(-.284,.41,.69),5,.51),((.47,.05,1.08),(.127,.45,.63),3,.43)]:
    l=b.data.lights.new('Cabin softbox','AREA');l.energy=power;l.shape='DISK';l.size=size
    o=b.data.objects.new('Cabin softbox',l);col.objects.link(o);o.location=p;o.rotation_euler=(V(target)-V(p)).to_track_quat('-Z','Y').to_euler()
camera('Driver',(-.355,-.198,1.147),(-.355,3,.761),16)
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
b.ops.wm.save_as_mainfile(filepath=str(out/'Sport-quattro-S1.blend'),compress=True)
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
b.ops.export_scene.gltf(filepath=str(out.parent/'models'/'quattro.glb'),export_format='GLB',export_animations=False,export_cameras=False,export_lights=False)
