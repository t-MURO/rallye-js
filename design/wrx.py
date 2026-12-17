"""SWRT Impreza S10 cockpit, based on the WT53 SRT photographs in Girardo's 2004 gallery."""
from cabin import *
dx=-.405
blue=material('WR blue painted tube','124592',.31,.44)
flock=material('Flocked dashboard','242326',.95)
suede=material('Sparco suede','1d1b20',.97)
lemon=material('Fluorescent yellow vinyl','ebff1a',.43,0,1,.32)
amber=material('Electroluminescent amber','e7b958',.44,0,1,.74)
lcd=material('Display filter','0e0e14',.29)
black=material('Oxide hardware','313239',.41,.63)
silver=material('Turned alloy','bbbcc0',.29,.74)
anodized=material('Blue anodised collars','137dc0',.23,.57)
carbon=material('Carbon twill','242429',.35,.24)
weave=b.data.images.new('2x2 diagonal twill',width=64,height=64)
pix=[]
for y in range(64):
    for x in range(64):
        warp=(x//8-y//8)%4<2
        k=((x if warp else y)%8)/7
        v=(.098 if warp else .155)+.05*sin(pi*k)
        pix.extend([v,v,v+.009,1.])
weave.pixels[:]=pix;weave.pack()
tex=carbon.node_tree.nodes.new('ShaderNodeTexImage');tex.image=weave
carbon.node_tree.links.new(tex.outputs['Color'],carbon.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
def twill(o):
    g=o.data;uv=g.uv_layers.new()
    for poly in g.polygons:
        which=max(range(3),key=lambda i:abs(poly.normal[i]))
        for j in poly.loop_indices:
            p=g.vertices[g.loops[j].vertex_index].co
            uv.data[j].uv=(p[(which+1)%3]*47,p[(which+2)%3]*47)
    return o
def profile(n,m,outline,y0,y1,r=0):
    v=[(x,y,z) for y in (y0,y1) for x,z in outline];k=len(outline)
    f=[tuple(range(k)),tuple(reversed(range(k,2*k)))]+[(i,i+k,k+(i+1)%k,(i+1)%k) for i in range(k)]
    o=mesh(n,m,v,f,bevel=r)
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(o.data);bm.free()
    return o
shell(dx,blue)
group('S10 dashboard')
# Continuous upper pad with the raised driver's instrument arch and central duct aperture.
def pad(name,rows):
    verts=[]
    for x,y,z,h in rows:
        verts.extend([(x,y+.058,z-h),(x,y+.009,z-h+.027),(x,y,z-.055),(x,y+.014,z-.022),(x,y+.051,z),(x,.846,z-.012),(x,.934,z-.041),(x,.941,z-h)])
    faces=[tuple(range(8)),tuple(range(len(verts)-8,len(verts)))]
    for i in range(len(rows)-1):
        for j in range(8):
            a=8*i+j;c=8*i+(j+1)%8;faces.append((a,a+8,c+8,c))
    o=mesh(name,flock,verts,faces,bevel=.012)
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(o.data);bm.free()
    for p in o.data.polygons:p.use_smooth=True
pad('Instrument scuttle',[(-.78,.681,.917,.161),(-.643,.66,.945,.186),(-.555,.679,1.003,.24),(dx,.674,1.037,.277),(-.26,.68,1.006,.25),(-.18,.66,.956,.182),(-.13,.661,.948,.162)])
pad('Passenger dash',[(.102,.604,.947,.173),(.245,.576,.956,.194),(.46,.589,.953,.196),(.69,.61,.945,.192),(.789,.664,.925,.156)])
pad('Centre crown',[(-.169,.565,.957,.092),(-.105,.533,.965,.109),(.027,.535,.962,.111),(.136,.574,.948,.102)])
# Curved, deep anti-reflection visor.
outer=[(-.23,-.111),(-.23,-.042),(-.21,.021),(-.167,.076),(-.104,.106),(-.036,.12),(.04,.12),(.117,.109),(.17,.088),(.204,.036),(.218,-.044),(.212,-.111)]
for n,(sx,ex) in enumerate([(-.222,-.081),(.081,.208)]):
    profile('Binnacle cheek',flock,[(dx+sx,.807),(dx+ex,.807),(dx+ex,.988 if n==0 else .927),(dx+sx,.925 if n==0 else .988)],.606,.706,.014)
rows=[]
for x,z in outer:
    y=.564-.064*((z+.111)/.231)
    rows.append([(dx+x,y,.917+z),(dx+x*.956,y-.005,.917+.91*z),(dx+x*.932,.685,.917+.88*z),(dx+x,.69,.917+z)])
o=band('Wrap-around instrument hood',flock,rows)
for p in o.data.polygons:p.use_smooth=True
o.modifiers.new('Hood thickness','SOLIDIFY').thickness=.004
box('Column aperture',K,(dx,.646,.803),(.211,.068,.084),.009)
tilt=-.22
screen=V((dx,.635,.917));up=V((0,-sin(tilt),cos(tilt)));normal=V((0,cos(tilt),sin(tilt)))
def sc(x,z,d=0):return screen+X*x+up*z+normal*d
box('Instrument bezel',flock,sc(0,0,.026),(.191,.054,.157),.012,(tilt,0,0))
box('Anti-glare glass',lcd,screen,(.158,.002,.119),.001,(tilt,0,0))
group('Display',screen)
def label(t,x,z,h,m=amber):text(t,m,sc(x,z,-.00165),h,tilt=tilt)
def line(a,c,r=.00016,m=amber):beam('Scale',m,sc(*a,-.0015),sc(*c,-.0015),r,5)
for k,(z0,z1,h,steps) in enumerate([(-.022,.013,.019,25),(-.055,-.032,.013,39)]):
    def bar(i):
        u=i/steps;return (-.074+.094*u,z0+(z1-z0)*(1-(1-u)**2))
    for i in range(steps+1):
        x,z=bar(i);line((x,z),(x,z+h))
        if i:
            a,c=bar(i-1);line((a,c),(x,z));line((a,c+h),(x,z+h))
    for i in range(6 if k==0 else 4):
        x,z=bar(i*steps/5 if k==0 else (i+.65)*steps/4.5)
        label(str(i+3 if k==0 else 50+i*50),x,z-.005,.0096 if k==0 else .0074)
label('ENGINE RPM',.007,-.009,.0063);label('ROAD SPEED KPH',.003,-.054,.0058)
label('N',.035,.039,.032);label('0',.015,-.046,.009,N)
for i,(t,v) in enumerate([('THROTTLE','0%'),('WATER TEMP','38'),('OIL PRESSURE','0.0'),('OIL TEMP','38'),('BATTERY VOLT','11.3')]):
    x,z=(.026,.009-.015*(i-1)) if i else (-.074,.034)
    for j in range(15):
        u=j/14;line((x+.032*u,z),(x+.032*u,z+.006*u),.00012)
    line((x,z),(x+.032,z+.006));line((x,z),(x+.032,z))
    label(t,x+.014,z-.0038,.0051);label(v,x+.041,z+.001,.005)
for i in range(5):
    x=-.022+i*.0086
    for a,c in [((x,.039),(x,.046)),((x,.046),(x+.008,.046)),((x+.008,.046),(x+.008,.039)),((x+.008,.039),(x,.039))]:line(a,c)
group('SWRT fascia')
twill(profile('Centre air box',carbon,[(-.162,.811),(.123,.811),(.11,.902),(.093,.924),(.055,.939),(-.097,.938),(-.136,.915)],.513,.626,.009))
def decal(x,z,k=1):
    def graphic(points):
        sheet('Team vinyl',lemon,[(x+u*k,.511,z+v*k) for u,v in points],.0004)
    for i in range(3):
        a=.037-.009*i
        graphic([(.091,.046-i*.009),(.045,a),(.004,.025-i*.009),(-.014,.016-i*.009),(.033,.035-i*.009)])
    def curve(t):return (.078-.176*sin(t*pi*.84),.043-.086*t)
    graphic([curve(i/32) for i in range(33)]+[(u+.042*sin(i/32*pi*.82),v+.012*sin(i/32*pi)) for i in range(32,-1,-1) for u,v in [curve(i/32)]])
    for u,v,r in [(-.036,.001,.012),(-.007,-.009,.006),(-.017,-.016,.005),(-.022,.008,.005),(-.008,.015,.005),(.002,.003,.004)]:
        graphic([(u+cos(pi*i/4)*r*(.32 if i%2 else 1),v+sin(pi*i/4)*r*(.32 if i%2 else 1)) for i in range(8)])
    text('SUBARU',lemon,(x+.042,.511,z-.034),.019,slant=.12)
decal(-.016,.874)
for x in [-.148,.107]:
    beam('Duct clip',A,(x,.503,.806),(x,.504,.844),.002)
for s in sides:
    beam('Air trunk',T,(s*.194,.677,.708),(s*.194,.509,.708),.04)
    for i in range(17):ring('Hose rib',B,(s*.194,.512+i*.01,.708),.04,.0025)
    disc('Outlet',K,(s*.194,.507,.708),.036,.004)
    for i in range(-2,3):box('Vent vane',M,(s*.194+.012*i,.501,.708),(.003,.011,.061-.006*abs(i)),.001)
group('Column and paddle')
hub=V((dx,.298,.786));axis=V((0,1,-.28)).normalized();rise=V((0,.28,1)).normalized()
def wp(x,z,d=0):return hub+X*x+rise*z+axis*d
def wd(n,m,x,z,r,d,h):return disc(n,m,wp(x,z,d),r,h,axis)
wd('Steering shaft',M,0,0,.018,.235,.418)
wd('Quick release',silver,0,0,.047,.07,.131)
for i in range(9):ring('Spline gaiter',T,wp(0,0,.021+i*.011),.046,.0045,axis)
wd('Release collar',black,0,0,.049,.119,.021)
for i in range(-10,11):
    t=i*.05
    beam('Right shift paddle',suede,wp(.146*cos(t),.146*sin(t),.074),wp(.146*cos(t+.05),.146*sin(t+.05),.074),.009,20)
beam('Paddle arm',M,wp(.012,0,.081),wp(.146,0,.074),.006)
path('Coil cord',K,[wp(-.022+.009*cos(i*pi/4),-.039-i*.00093,.058+.009*sin(i*pi/4)) for i in range(141)],.0026)
path('Cable',K,[wp(-.022,-.166,.058),wp(-.014,-.186,.066),wp(-.01,-.198,.22),wp(0,-.106,.371)],.003)
group('Steering',hub)
ring('Suede rim',suede,hub,.161,.0165,axis,96,16)
def flat(n,mat,pts,d,t):return sheet(n,mat,[wp(x,z,d) for x,z in pts],t)
flat('Pressed three spoke wheel',black,[(-.16,.018),(-.062,.026),(-.031,.041),(0,.045),(.032,.041),(.063,.026),(.16,.018),(.16,-.015),(.068,-.015),(.046,-.024),(.025,-.067),(.017,-.155),(-.017,-.155),(-.025,-.067),(-.046,-.024),(-.068,-.015),(-.16,-.015)],0,.006)
for s in sides:
    flat('Suede grip',suede,[(s*.088,.022),(s*.14,.028),(s*.162,.049),(s*.16,-.048),(s*.13,-.018),(s*.085,-.016)],-.003,.016)
    wd('Spoke button',K,s*.076,.007,.006,-.009,.012)
wd('Hub recess',K,0,0,.026,-.003,.005)
ring('Hub edge',M,wp(0,0,-.008),.022,.002,axis)
wd('Drive nut',black,0,0,.014,-.008,.006)
disc('Socket',K,wp(0,0,-.012),.009,.004,axis,6)
for i in range(6):
    x,z=.034*sin(i*pi/3),.034*cos(i*pi/3)
    wd('Countersunk screw',M,x,z,.0048,-.004,.003)
    disc('Allen key',K,wp(x,z,-.006),.0024,.002,axis,6)
text('sparco',W,wp(0,-.074,-.005),.014,slant=.11,tilt=-math.atan(.28))
wd('Button surround',K,0,-.091,.011,-.008,.013)
wd('Green button',C,0,-.091,.007,-.016,.006)
flat('Lower rim padding',suede,[(-.016,-.11),(.016,-.11),(.035,-.158),(-.035,-.158)],-.003,.016)
group('Carbon switch console')
angle=-.845
cu=V((0,-sin(angle),cos(angle)));cn=V((0,cos(angle),sin(angle)))
def cp(x,z,d=0):return V((0,.39,.584))+x*X+z*cu+d*cn
def plate(n,x,z,w,h,d,m=carbon):
    o=box(n,m,cp(x,z,d),(w,.009,h),.003,(angle,0,0))
    if m==carbon:twill(o)
# A wedge keeps the console face clear of the equipment bay.
contour=[(.25,.414),(.25,.447),(.52,.685),(.695,.685),(.695,.414)]
v=[(x,y,z) for x in (-.166,.166) for y,z in contour]
twill(mesh('Electrics enclosure',carbon,v,[tuple(range(5)),tuple(reversed(range(5,10)))]+[(i,i+5,(i+1)%5+5,(i+1)%5) for i in range(5)],bevel=.007))
for s in sides:
    for i,m in enumerate([K,R,H,B]):
        path('Loom',m,[(s*(.169+i*.008),.53,.624),(s*(.177+i*.01),.561,.609),(s*(.183+i*.014),.605,.638),(s*(.196+i*.014),.63,.697),(s*(.222+i*.014),.65,.756)],.003)
    for i,m in enumerate([A,K,R,B] if s<0 else []):
        path('Pedal harness',m,[(dx-.088+i*.009,.698,.782),(dx-.067+i*.01,.585,.689),(dx-.061+i*.007,.515,.666),(dx-.03+i*.005,.44,.69)],.003)
    disc('Hose finisher',M,(s*.194,.588,.708),.044,.012)
    for j in range(5):
        disc('Hose clamp',black,(s*.194,.588+.003*j,.708),.0445,.001)

plate('Fuse panel',0,0,.34,.34,0)
for s in sides:
    plate('Removable panel',s*.101,0,.124,.301,-.006)
    for j in [-1,1]:
        for u in [-1,1]:
            disc('Dzus',A,cp(s*.101+.055*u,j*.14,-.013),.0038,.004,cn,10)
    for j in range(2):
        for i,colr in enumerate(([R,T,blue,K,Y],[K,R,R,T,T])[j]):
            x=.101*s+(i-2)*.022;z=.11-.045*j
            disc('Switch sleeve',M,cp(x,z,-.017),.008,.014,cn)
            disc('Push cap',colr,cp(x,z,-.027),.0058,.007,cn)
            text((('AUX','PUMP','FAN','IGN','ON'),('FIRE','WIPES','WASH','AIR','BLOW'))[j][i],W,cp(x,z+.013,-.012),.0058,tilt=angle)
    for i in range(3):
        x=.101*s+(i-1)*.033;z=-.035 if i==1 else -.012
        ring('Anodised bezel',anodized,cp(x,z,-.015),.008,.0023,cn)
        beam('Toggle',A,cp(x,z,-.014),cp(x,z+.01,-.042),.0035)
        disc('Toggle cap',T,cp(x,z+.01,-.042),.004,.009,cn)
        text(('AC CON','PUMP','AUX FAN')[i],W,cp(x,z+.016,-.012),.008,tilt=angle)
    for i in range(2):disc('Rheostat',B if i==0 else W,cp(s*.101+.033*i-.016,-.09,-.02),.007,.014,cn)
for z in [.134,-.156]:
    disc('Isolator',anodized,cp(0,z,-.016),.016,.022,cn)
    box('Master cut off',R,cp(0,z,-.038),(.051,.021,.022),.005,(angle,0,0))
    text('OFF',Y,cp(0,z,-.049),.011,tilt=angle)
disc('Selector',silver,cp(0,0,-.026),.025,.034,cn)
box('Selector handle',M,cp(0,0,-.046),(.013,.012,.048),.004,(angle,0,0))
group('Handbrake')
twill(box('Handbrake housing',carbon,(0,.025,.443),(.166,.365,.095),.012))
disc('Pivot',silver,(-.082,.139,.501),.031,.04,X)
beam('Lever',M,(-.081,.139,.501),(-.081,.111,.742),.018)
path('Curved handgrip',suede,[(-.081,.111,.717),(-.081,.104,.811),(-.081,.09,.845),(-.081,.075,.856)],.017)
for i in range(6):
    disc('Brake bias', [R,Y,T,M,Y,T][i],(0,-.109+.04*i,.502),.011,.023,Z)
finish('wrx',dx)
