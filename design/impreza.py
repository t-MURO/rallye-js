"""Subaru WRC97. Reference: Girardo & Co, R19 WRC, photos 9–21 and 41."""
from cabin import *
dx=-.37
blue=material('World Rally blue','164fa2',.32,.42)
shell(dx,blue)
flock=material('Warm grey flock','555450',.95)
trim=material('Vent moulding','373636',.63)
graphite=material('Carbon laminate','25272a',.28,.32)
weave=material('Graphite filaments','35383c',.37,.32)
red=material('Anodised collars','b61936',.25,.48)
ink=material('Screen cobalt','12418a',.43,0,1,.28)
lcd=material('Prodrive LCD','f1ecd9',.4,0,1,.9)
green=material('Telemetry green','4b952b',.4,0,1,.3)
aqua=material('Shift insert','00aeb3',.31)
suede=material('Charcoal suede','302e2a',.96)
brass=material('MOMO boss','94866c',.29,.72)
def panel(n,m,outline,y,depth,r=.002):
    v=[(x,j,z) for j in (y,y+depth) for x,z in outline]
    k=len(outline)
    obj=mesh(n,m,v,[tuple(range(k)),tuple(reversed(range(k,2*k)))]+[((i+1)%k,i,i+k,(i+1)%k+k) for i in range(k)],bevel=r)
    bm=bmesh.new();bm.from_mesh(obj.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(obj.data);bm.free()
    return obj
def screw(x,y,z):
    disc('Fastener',A,(x,y,z),.0033,.003,U,8)
    disc('Socket',K,(x,y-.0017,z),.0017,.0006,U,6)
def vent(x,z,w,h,y):
    box('Vent surround',trim,(x,y,z),(w,.044,h),.014)
    box('Grille recess',K,(x,y-.020,z+.009),(w-.014,.014,h-.033),.006)
    for i in range(7):
        box('Adjustable louvre',M,(x,y-.029,z+.009+(i-3)*(h-.041)/7),(w-.021,.011,.0035),.001,(-.27,0,0))
    box('Adjuster slot',B,(x,y-.022,z-h/2+.011),(.042,.006,.011),.003)
    for i in range(9):box('Thumbwheel rib',M,(x+i*.0022-.009,y-.026,z-h/2+.011),(.0014,.003,.008),.0004)
group('Driver footwell')
box('Blue firewall',blue,(dx-.043,.689,.488),(.557,.041,.417),.018)
box('Painted floor',blue,(dx-.043,.36,.28),(.557,.618,.02),.009)
box('Heel mat',K,(dx,.32,.294),(.33,.31,.012),.005)
for i in [-1,1]:
    x=dx+.214*i
    box('Rest plate',A,(x,.512,.403),(.094,.042,.234),.008,(-.4,0,0))
    for j in range(5):
        for k in [-1,1]:
            disc('Relief hole',K,(x+k*.021,.49+.016*(j-2),.411+.038*(j-2)),.014,.005,V((0,1,-.42)).normalized(),16)
group('Dashboard')
# The production dash curves around the door caps and rises over the Prodrive pod.
rows=[]
for i in range(65):
    x=-.77+i*1.54/64
    bulge=max(0,1-((x-dx)/.284)**2)**.64
    lower=.70+.035*abs(x)
    front=.557+.098*abs(x)**2-.033*bulge
    top=.951+.093*bulge-.028*(abs(x)/.77)**3
    rows.append([(x,front+.18,lower),(x,front+.035,lower),(x,front+.009,lower+.02),(x,front,lower+.072),(x,front,top-.058),(x,front+.007,top-.031),(x,front+.03,top-.009),(x,front+.077,top),(x,.79,top-.016),(x,.884,.914),(x,.884,lower),(x,front+.18,lower)])
o=band('Sculpted flocked dash moulding',flock,rows)
for f in o.data.polygons:f.use_smooth=True
for row in [rows[0],rows[-1]]:sheet('End closure',flock,row[:-1],.004)
for s in sides:
    vent(s*.679,.826,.091,.146,.592)
    box('Demister duct',B,(s*.59,.765,.948),(.221,.047,.012),.005)
    for i in range(6):box('Demister fin',trim,(s*.59,.746+i*.007,.953),(.207,.002,.003))
# Passenger-side timing computer and recessed fuse strip
box('Co-driver pocket surround',trim,(.372,.566,.837),(.425,.121,.17),.041)
box('Recessed panel',K,(.372,.509,.833),(.391,.027,.123),.013)
box('Trip computer',B,(.401,.49,.854),(.255,.042,.062),.01)
for j in range(2):
    x=.34+j*.12
    box('Smoked display',material('Tint '+str(j),'261c22'),(x,.467,.854),(.105,.005,.039),.002)
    text(('000.00','00.00')[j],J,(x,.463,.854),.025)
for i in range(5):disc('Trip select',R if i>1 else A,(.209+i*.018,.486,.796),.005,.027)
box('Navigation module',M,(.403,.492,.799),(.186,.029,.033),.005)
text('prodrive',W,(.403,.476,.799),.017,slant=.19)
box('Shelf',graphite,(.358,.551,.663),(.408,.213,.015),.006)
box('Shelf lip',B,(.358,.449,.678),(.408,.012,.038),.005)
box('Release strap',H,(.169,.484,.694),(.028,.089,.056),.007)
group('Prodrive')
panel('Carbon binnacle',graphite,[(dx-.222,.764),(dx+.22,.764),(dx+.219,.901),(dx+.193,.955),(dx+.146,.985),(dx+.078,1.002),(dx-.08,1.002),(dx-.158,.982),(dx-.205,.94),(dx-.222,.897)],.49,.114,.014)
# Deep black inner recess with flared side walls.
box('Instrument well',K,(dx,.514,.894),(.208,.066,.19),.018)
# Tunnel back is a face in front of the dash. LCD plane is recessed into the tunnel.
for obj in list(b.data.objects):
    if obj.name in ['Instrument well','Carbon binnacle','Sculpted flocked dash moulding']:
        cutter=box('Aperture',K,(dx,.49,.894),(.191,.196,.165),.007)
        mod=obj.modifiers.new('Display aperture','BOOLEAN');mod.operation='DIFFERENCE';mod.object=cutter
        b.context.view_layer.objects.active=obj
        for modifier in list(obj.modifiers):b.ops.object.modifier_apply(modifier=modifier.name)
        b.data.objects.remove(cutter,do_unlink=True)
box('Screen frame',B,(dx,.583,.897),(.195,.043,.167),.008)
box('LCD substrate',lcd,(dx,.562,.899),(.14,.005,.105),.002)
text('prodrive',W,(dx,.56,.831),.022,slant=.23)
for side in sides:
    x=dx+side*.151
    box('Switch wing',graphite,(x,.484,.876),(.111,.045,.171),.019)
    for j in range(2):
        sx=x-.023+j*.046
        if side==-1:
            for i,labels in enumerate([('RECORD','BRAKE'),('SC','SPRAY'),('BRIGHT','PAGE')]):
                z=.823+i*.05
                text(labels[j],F,(sx,.460,z+.017),.008)
                if i==0 or (i==1 and j==1):
                    disc('Switch ferrule',red,(sx,.456,z),.011,.012)
                    ring('Lock collar',R,(sx,.449,z),.009,.0015)
                    beam('Toggle',A,(sx,.45,z),(sx,.431,z+.01),.003)
                    disc('Toggle knob',A,(sx,.431,z+.01),.004,.006)
                    text('ON',F,(sx,.46,z-.016),.006)
                else:
                    disc('Key',K,(sx,.453,z),.009,.023)
                    if i==2:disc('Cap',R,(sx,.44,z),.0055,.006)
        else:
            for i in range(2):
                z=.858+i*.046
                disc('Potentiometer',M,(sx,.449,z),.009,.031)
                disc('Dial',R if i==0 else W,(sx,.431,z),.009,.009)
                box('Witness line',W if i==0 else K,(sx,.426,z+.004),(.0016,.001,.008),0,(0,(-1)**j*.45,0))
            text('SUSP  '+str(j+1),F,(sx,.46,.873),.008)
    if side==1:
        text('BRAKE PRELOAD',F,(x,.46,.923),.010)
        disc('Lock',B,(x-.03,.452,.943),.007,.022)
        text('LOCK',F,(x-.008,.46,.943),.008)
        for j,label in enumerate(['ALT','FUEL','M BEAM']):
            sx=x+(j-1)*.031
            text(label,F,(sx,.46,.828),.007)
            disc('Annunciator',K,(sx,.457,.813),.009,.01)
            disc('Lens',J if j<2 else Y,(sx,.451,.813),.006,.005)
group('Display',(dx,.559,.899))
def label(s,x,z,size=.005,m=ink):text(s,m,(dx+x,.557,z+.899),size)
for i in range(32):
    v=i/31;top=-.021+.057*(1-(1-v)**2)**.67
    box('Tach segment',ink,(dx-.064+i*.00247,.558,.899+top-.011),(.0023,.0008,.022))
    if i%6==0:label(str(3+i//6),-.064+i*.00247,top-.028,.008)
for i in range(5):box('Shift light',ink,(dx-.016+i*.007,.558,.943),(.0065,.0008,.006))
label('118',.043,.026,.023);label('prodrive',.043,.044,.007);label('RPM',-.021,-.012,.006)
for i in range(4):
    x=dx+.02+.012*i
    sheet('Auxiliary channel',ink,[(x,.558,.86),(x+.011,.558,.89),(x,.558,.89)],.0004)
    box('Threshold',green,(x+.005,.558,.894),(.011,.0008,.004))
    label(['WATER','OIL P','OIL T','OIL P'][i],x-dx+.005,-.045,.003)
box('Warning bar',R,(dx+.043,.558,.908),(.046,.0008,.003))
sheet('Throttle',green,[(dx-.032,.558,.874),(dx+.011,.558,.874),(dx+.011,.558,.885)],.0004)
label('THROTTLE  0%',-.012,-.029,.004);label('LOCK STATUS',-.046,-.045,.004)
group('Console')
box('Centre stack',graphite,(0,.538,.697),(.263,.175,.479),.029)
for s in sides:
    vent(s*.054,.859,.103,.119,.458)
    box('Vertical rail',weave,(s*.117,.454,.698),(.009,.013,.399),.004)
for x in [-.081,0,.081]:
    ring('Instrument lip',M,(x,.439,.759),.03,.003)
    disc('Recess',K,(x,.446,.759),.029,.018)
    if x==0:
        for i in range(-5,6):
            w=(.027**2-(i*.0047)**2)**.5
            beam('Speaker screen',D,(-w,.436,.759+i*.0047),(w,.436,.759+i*.0047),.0008)
    elif x<0:
        disc('Fire switch',R,(x,.426,.759),.023,.037)
        disc('Enamel',W,(x,.406,.759),.017,.003)
        text('E',K,(x,.403,.759),.028)
    else:
        beam('Pull',A,(x,.44,.759),(x,.392,.759),.006)
        disc('Pull handle',B,(x,.386,.759),.025,.014)
box('Breaker board',B,(0,.442,.645),(.236,.027,.14),.011)
for s in sides:
    for j in sides:screw(.107*s,.427,.645+j*.061)
for j,row in enumerate([['H/L','LIGHTS','SPOT LTS','DRIVE LTS','FOG LTS','FAN','BLOW','WIPER','AUX'],['IGN','PUMP 1','PUMP 2','FAN 1','FAN 2','ANTI LAG','CHARGE','WATER','HORN']]):
    for i,caption in enumerate(row):
        x=(i-4)*.023;z=.612+j*.054
        text(caption,F,(x,.427,z+.016),.0058)
        disc('Breaker nut',A,(x,.423,z),.009,.012,U,6)
        disc('Breaker shank',T,(x,.411,z),.0075,.018)
        disc('Breaker button',H if i==0 and j else R if j or i>3 else T,(x,.4,z),.006,.009)
        if i<4 and not j:text('30',F,(x,.395,z),.005)
box('Radio chassis',A,(0,.432,.535),(.186,.079,.049),.005)
box('Radio face',K,(0,.391,.535),(.174,.012,.038),.005)
for i in range(16):box('Heat sink',M,((i-7.5)*.011,.427,.561),(.004,.061,.006),.001)
for i in range(6):disc('Preset',M,(.017*(i-2.5),.381,.528),.005,.009)
for s in sides:disc('Volume',M,(s*.07,.38,.536),.011,.016)
disc('Master switch',R,(0,.42,.471),.028,.069)
box('Isolator',W,(0,.377,.471),(.018,.029,.048),.005,(0,-.43,0))
group('Gearshift')
box('Transmission cover',blue,(0,.21,.401),(.269,.413,.059),.025)
for i in range(5):box('Gaiter pleat',trim,(0,.173,.438+i*.015),(.154-.019*i,.17-.02*i,.019),.008)
disc('Lever',M,(0,.173,.56),.012,.133,Z)
disc('Collar',A,(0,.173,.602),.017,.013,Z,8)
profile=[(.01,.628),(.019,.634),(.027,.646),(.031,.655),(.032,.664),(.03,.673),(.026,.681),(.02,.686),(.014,.689),(0,.689)]
knob=band('Spherical knob',B,[[(r*cos(i*pi/18),.173+r*sin(i*pi/18),z) for r,z in profile] for i in range(37)])
for f in knob.data.polygons:f.use_smooth=True
disc('Inlay',aqua,(0,.173,.69),.014,.003,Z)
beam('Handbrake',B,(.064,-.19,.413),(.064,.037,.522),.014)
beam('Handbrake grip',T,(.064,-.055,.477),(.064,.037,.522),.02)
group('Column')
hub=V((dx,.365,.874))
axis=V((0,1,-.28)).normalized();rise=V((0,.28,1)).normalized()
def wp(x,z,d=0):return hub+X*x+rise*z+axis*d
disc('Column shroud',graphite,wp(0,-.013,.16),.041,.185,axis)
disc('Quick release',M,wp(0,0,.045),.034,.061,axis)
for s in sides:
    beam('Stalk',K,wp(0,-.002,.097),wp(s*.186,.013,.095),.009)
    beam('Grip',B,wp(s*.128,.009,.095),wp(s*.191,.014,.095),.014)
    for i in range(4):ring('Detent',M,wp(s*(.154+i*.009),.011,.095),.014,.0008,X)
group('Steering',hub)
ring('Suede rim',suede,hub,.164,.015,axis,96,16)
for s in sides:
    beam('Thumb swell',suede,wp(.14*s,.016),wp(.157*s,.035),.017)
    beam('Rim join',T,wp(.114*s,.012),wp(.158*s,.016),.014)
beam('Lower grip',suede,wp(0,-.101),wp(0,-.161),.018)
profile=[(-.148,.036),(-.081,.039),(0,.041),(.081,.039),(.148,.036),(.148,.001),(.099,-.003),(.062,-.023),(.028,-.071),(.019,-.132),(-.019,-.132),(-.028,-.071),(-.062,-.023),(-.099,-.003),(-.148,.001)]
sheet('Momo three-spoke plate',B,[wp(x,z,-.008) for x,z in reversed(profile)],.006)
disc('Recess',K,wp(0,0,-.013),.032,.006,axis)
disc('Shaft nut',brass,wp(0,0,-.022),.013,.015,axis,6)
disc('Shaft',A,wp(0,0,-.03),.008,.003,axis,18)
for i in range(6):
    a=pi*i/3+pi/6
    p=wp(.037*sin(a),.037*cos(a),-.013)
    disc('Boss screw',M,p,.0045,.005,axis,12)
    disc('Hex socket',K,p-axis*.0026,.0023,.001,axis,6)
text('momo',Y,wp(0,-.055,-.012),.019,tilt=-math.atan(.28))
finish('impreza',dx)
