"""Lancer CP9A. Works layout follows Tamiya 24220 p6, with the CP9A fascia
profile from FIA A-5585 p18. Switch legends and decal colours approximate."""
from cabin import *
dx=-.384
shell(dx,W)
flock=material('Graphite flock','363638',.93)
panel=material('Brushed faces','47484b',.52,.47)
slate=material('Switchboard','292a2b',.53,.28)
suede=material('Charcoal suede','323132',.95)
ink=material('Screen print','eae9d9',.62,0,1,.28)
led=material('Red segments','ff2515',.41,0,1,1.9)
glass=material('Smoked red filter','2a0909',.18)
lcd=material('Trip LCD','a9b79b',.56,0,1,.22)
group('Moulded fascia')
# Cross sections over the cowl, instrument arch, central switchboard and navigator shelf.
sections=[(-.776,.90),(-.643,.923),(-.612,.967),(-.577,.995),(-.50,1.014),(-.39,1.024),(-.282,1.017),(-.212,1.004),(-.166,.977),(-.144,.95),(-.06,.943),(.052,.93),(.122,.914),(.182,.878),(.28,.858),(.51,.852),(.615,.852),(.711,.869),(.77,.871)]
rows=[]
for x,z in sections:
    front=.533+.087*abs(x)**3
    rows.append([(x,front+.036,.679),(x,front,.697),(x,front-.002,z-.07),(x,front-.035,z-.033),(x,front-.038,z-.016),(x,front-.016,z),(x,.65,z+.005),(x,.852,.91),(x,.975,.884),(x,.976,.68)])
a=band('Sculpted dashboard',flock,rows)
a.data.flip_normals()
for f in a.data.polygons:f.use_smooth=True
for k in (0,-1):sheet('End return',D,rows[k],.006)
box('Knee shield',D,(-.397,.616,.688),(.642,.19,.104),.037)
box('Right shelf',B,(.426,.641,.675),(.57,.216,.072),.03)
for s in sides:
    box('Outer vent',B,(s*.688,.539,.798),(.087,.054,.143),.012)
    box('Grille recess',K,(s*.688,.51,.798),(.067,.009,.12),.004)
    for i in range(-4,5):box('Adjustable fin',M,(s*.688,.502,.798+i*.012),(.064,.013,.004),.001,(-.28,0,0))
    box('Vent tab',B,(s*.688,.493,.79),(.021,.01,.011),.002)
    box('Demister duct',K,(s*.395,.804,.946 if s<0 else .899),(.34,.053,.013),.006,(0 if s>0 else -.40,0,0))
def plate(n,m,out,y,depth=.014,bevel=.004):
    verts=[(x,y+d,z) for d in (0,depth) for x,z in out]
    k=len(out)
    faces=[tuple(range(k)),tuple(reversed(range(k,2*k)))]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)]
    return mesh(n,m,verts,faces,bevel=bevel)
def bolt(x,y,z):
    disc('Counterbore',K,(x,y,z),.005,.003,U,12)
    disc('M5 socket',A,(x,y-.002,z),.0037,.003,U,8)
    disc('Hex',D,(x,y-.004,z),.0018,.001,U,6)
def lamp(x,y,z,m):
    disc('Lamp collar',K,(x,y,z),.009,.008)
    disc('Lens',m,(x,y-.005,z),.006,.005)
group('Driver instruments')
plate('Recessed binnacle',K,[(-.591,.748),(-.179,.748),(-.171,.924),(-.206,.966),(-.318,.985),(-.465,.985),(-.568,.969),(-.602,.925)],.506,.04,.011)
plate('Instrument plate',slate,[(-.581,.761),(-.19,.761),(-.184,.921),(-.213,.956),(-.325,.974),(-.46,.974),(-.565,.957),(-.588,.922)],.501,.011)
for x in [-.566,-.206]:
    for z in [.778,.928]:bolt(x,.50,z)
for i,m in enumerate([J,H,C]):
    lamp(-.548,.499,.895-i*.042,m)
    text(['OIL','TEMP','FUEL'][i],ink,(-.517,.497,.894-i*.042),.012)
center=V((dx,.477,.893))
disc('Tachometer case',K,center+U*.015,.076,.027,U,80)
ring('Crimped bezel',M,center+U*.0005,.072,.004,U,96)
disc('Dial',B,center,.068,.005,U,80)
for i in range(51):
    a=rad(-130+i*5.2)
    def pt(r):return center+V((sin(a)*r,-.0035,cos(a)*r))
    box('Graduation',ink if i<38 else N,pt(.059 if i%5==0 else .062),(.0023 if i%5==0 else .001,.001,.012 if i%5==0 else .006),0,(0,a,0))
    if i%5==0:text(str(i//5),ink if i<40 else N,pt(.046),.017)
text('x 1000',ink,(dx,.472,.874),.009)
text('RALLIART',ink,(dx,.472,.852),.011,slant=.12)
for i in range(5):box('Speed stripes',R if i<3 else H,(dx-.008+i*.004,.472,.843),(.0028,.001,.005))
group('Needle',center-U*.008)
plate('Counterweighted pointer',N,[(dx-.003,.878),(dx+.003,.878),(dx+.001,.956),(dx-.001,.956)],.468,.002,.0004)
disc('Boss',K,(dx,.466,.893),.01,.009)
disc('Centre pin',M,(dx,.46,.893),.004,.003)
group('Gear housing')
box('Gear repeater',K,(-.273,.488,.88),(.06,.029,.083),.006)
box('Display lens',glass,(-.273,.472,.88),(.044,.005,.066),.002)
text('GEAR',ink,(-.273,.499,.935),.011)
group('Display',(-.273,.469,.88))
for s in sides:box('LED segment',led,(-.261,.468,.88+s*.012),(.004,.001,.021),.0004)
group('Main switchboard')
plate('Control surround',B,[(-.15,.674),(.136,.674),(.139,.845),(.102,.883),(.038,.896),(-.127,.918),(-.15,.889)],.491,.058,.013)
plate('Relay panel',panel,[(-.14,.685),(.125,.685),(.126,.843),(.092,.872),(.036,.885),(-.12,.905),(-.138,.886)],.486,.01)
for x in [-.127,.113]:
    for z in [.7,.842]:bolt(x,.485,z)
def toggle(x,z,name,up=True):
    disc('Toggle foot',K,(x,.482,z),.01,.01,U,16)
    disc('Locknut',A,(x,.476,z),.008,.006,U,6)
    p=(x,.45,z+(.012 if up else -.012))
    beam('Toggle',A,(x,.473,z),p,.003)
    disc('Toggle grip',T,p,.004,.012,V((0,1,-.5 if up else .5)).normalized())
    text(name,ink,(x,.484,z+.024),.011)
for i,name in enumerate(['IGN','PUMP','FAN','LIGHT','AUX']):
    x=-.099+i*.043
    toggle(x,.81,name,i<2)
    toggle(x,.737,['DIFF','MAP','MIST','HEAT','WIPE'][i],False)
    lamp(x,.482,.78,[J,C,H,J,H][i])
box('Master breaker seat',K,(-.101,.471,.87),(.055,.032,.035),.004)
box('Isolator',R,(-.101,.442,.87),(.044,.026,.015),.004,(0,-.31,0))
text('MAIN',ink,(-.055,.482,.87),.013)
for i in range(3):lamp(-.023+i*.031,.483,.856,[C,H,J][i])
box('Lower stack',D,(-.008,.522,.589),(.252,.138,.19),.021)
box('Fuse tray',K,(-.008,.446,.589),(.228,.022,.172),.007)
for j in range(6):
    for i in range(7):
        x=-.032+i*.018;z=.533+j*.018
        disc('Thermal breaker',M,(x,.432,z),.007,.012,U,8)
        disc('Reset',T,(x,.424,z),.004,.009,U,10)
for j in range(2):
    z=.555+j*.068
    disc('Dial bezel',A,(-.081,.433,z),.023,.01)
    disc('Rotary switch',B,(-.081,.42,z),.019,.024)
    box('Index',W,(-.081,.407,z+.011),(.003,.002,.011))
for i in range(6):box('Fuse', [H,R,W,C,H,R][i],(-.086+i*.032,.431,.659),(.019,.011,.01),.002)
group('Codriver')
plate('Navigator face',slate,[(.168,.689),(.62,.689),(.621,.802),(.587,.83),(.225,.831),(.18,.815)],.502,.056,.008)
for x in [.189,.602]:
    for z in [.708,.796]:bolt(x,.50,z)
box('Trip computer',K,(.391,.48,.768),(.238,.052,.107),.009)
box('Trip recess',M,(.391,.451,.769),(.202,.012,.074),.005)
for i,n in enumerate(['017.68','06.34']):
    x=.342+i*.099
    box('Counter window',lcd,(x,.443,.777),(.091,.009,.035),.002)
    text(n,K,(x,.437,.777),.023)
    text(['TOTAL','INTERVAL'][i],ink,(x,.442,.752),.009)
for i in range(3):
    for x in [.227,.552]:lamp(x,.499,.795-i*.034,[H,J,C][i])
box('Navigator slot',K,(.39,.487,.699),(.218,.017,.016),.004)
group('Shift tower')
box('Alloy bracket',M,(-.039,.176,.436),(.125,.169,.069),.01)
for i in sides:
    for j in sides:bolt(-.039+.046*i,.091,.436+.02*j)
disc('Collar',K,(-.039,.176,.473),.045,.017,Z)
beam('Shift lever',A,(-.039,.176,.476),(-.079,.208,.737),.011)
for i in range(5):disc('Gaiter',T,(-.039-i*.0019,.176+i*.0016,.486+i*.013),.04-i*.004,.015,Z)
disc('Shift knob',W,(-.079,.208,.743),.023,.067,V((-.14,.12,1)).normalized())
disc('End cap',W,(-.084,.212,.779),.019,.008,Z)
beam('Handbrake',M,(.077,-.128,.424),(.081,.116,.552),.013)
beam('Foam grip',T,(.081,.027,.504),(.081,.146,.57),.019)
group('Column')
hub=V((dx,.301,.878))
axis=V((0,1,-.28)).normalized()
rise=V((0,.28,1)).normalized()
def wp(x,z,d=0):return hub+X*x+rise*z+axis*d
disc('Shroud',B,wp(0,0,.209),.037,.142,axis)
for i in range(6):disc('Accordion boot',T,wp(0,0,.08+i*.011),.034+i*.001,.008,axis)
for s in sides:
    beam('Stalk',K,wp(s*.03,0,.144),wp(s*.152,.02,.105),.008)
    beam('Switch',B,wp(s*.134,.018,.112),wp(s*.173,.024,.103),.014)
disc('Coupling',M,wp(0,0,.044),.037,.076,axis)
group('Steering',hub)
ring('Suede grip',suede,hub,.165,.0165,axis,96,16)
ring('Stitching',T,wp(0,0,-.006),.15,.0012,axis,96)
for a in [rad(99),rad(-99),pi]:
    def spoke(x,r,d):return wp(x*cos(a)+r*sin(a),r*cos(a)-x*sin(a),d)
    outline=[(-.031,.028),(-.019,.074),(-.018,.126),(-.03,.161),(.03,.161),(.018,.126),(.019,.074),(.031,.028)]
    vs=[spoke(x,r,d+r*.16) for d in (-.028,-.02) for x,r in outline]
    mesh('Dished spoke',B,vs,[tuple(range(8)),tuple(reversed(range(8,16)))]+[(i,i+8,(i+1)%8+8,(i+1)%8) for i in range(8)],bevel=.002)
    for i in range(2):
        r=.084+i*.025
        disc('Spoke recess',K,spoke(0,r,-.029+r*.16),.007,.003,axis,18)
disc('Mounting plate',B,wp(0,0,-.02),.047,.015,axis,64)
for i in range(6):
    a=pi*i/3
    disc('Hub fastener',A,wp(.035*sin(a),.035*cos(a),-.029),.0045,.005,axis,6)
    disc('Socket',K,wp(.035*sin(a),.035*cos(a),-.032),.002,.002,axis,6)
disc('Centre button',M,wp(0,0,-.032),.025,.012,axis)
disc('Emblem insert',K,wp(0,0,-.039),.021,.003,axis)
for a in [0,2*pi/3,-2*pi/3]:
    sheet('Three diamonds',R,[wp(x*cos(a)+r*sin(a),r*cos(a)-x*sin(a),-.041) for x,r in [(0,0),(.005,.009),(0,.018),(-.005,.009)]],.0006)
text('momo',Y,wp(0,-.057,-.021),.012,slant=.14,tilt=-.273)
finish('evo',dx)
