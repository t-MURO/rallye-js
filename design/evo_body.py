"""CP9A, Mäkinen / Mannisenmäki, Rally New Zealand 1999.
Body sections and event markings derived from Mitsubishi's 1999 WRC archive
and the orthographic views in Tamiya 24220 p10. +Y is the nose."""
from cabin import *
from exterior import complete
from math import sqrt,atan2
red=material('Passion red clearcoat','de101e',.224,.27)
snow=material('Competition vinyl','fffdf6',.318,.05)
amber=material('Amber corner lens','f38f19',.2,.35,1,.21)
chrome=material('Faceted reflector','ccd7d9',.19,.73,1,.17)
smoke=material('Smoked tail reflector','3e1821',.24,.33)
silver=material('Metallic stripes','bfc1c3',.25,.62)
navy=material('Michelin blue','0a2258')
rally=material('New Zealand green','166c58')
dark=material('Panel gap','370a10',.6)
belts=material('Rear demister','744e37',.55)
def seq(a,b_,steps):return [a+(b_-a)*i/steps for i in range(steps+1)]
def interp(t,points):
    for (lo,h),(hi,k) in zip(points,points[1:]):
        if t<hi:return h+(k-h)*max(0,(t-lo)/(hi-lo))
    return points[-1][1]
def strip(n,m,rows,flip=False):
    a=band(n,m,rows)
    if flip:a.data.flip_normals()
    for f in a.data.polygons:f.use_smooth=True
    return a
def solid(n,m,pts,delta,r=.003):
    count=len(pts)
    v=list(map(V,pts))
    a=mesh(n,m,v+[p+V(delta) for p in v],[tuple(range(count)),tuple(reversed(range(count,2*count)))]+[(i,i+count,(i+1)%count+count,(i+1)%count) for i in range(count)],bevel=r)
    bm=bmesh.new();bm.from_mesh(a.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(a.data);bm.free()
    return a
labels=[]
wrap=[]
def label(t,m,p,w,h,ang=0,tilt=0,italic=0):
    a=text(t,m,p,.1,ang,italic,tilt);labels.append((a,w,h));return a
def logo(p,sz,front=True):
    for a in (0,2*pi/3,-2*pi/3):
        v=[V(p)+sz*(X*(x*cos(a)+z*sin(a))+Z*(z*cos(a)-x*sin(a))) for x,z in [(0,0),(.29,.50),(0,1),(-.29,.50)]]
        solid('Three diamonds',red,v,(0,.004 if front else -.004,0),.0008)
fy,ry=1.255,-1.255
def shoulder(y):return interp(y,[(-2.154,.951),(-2.045,.988),(-1.75,1.001),(-1.57,1.002),(-.98,.988),(.13,.96),(.865,.941),(1.21,.933),(1.56,.874),(1.93,.808),(2.09,.748),(2.14,.706)])
def hip(y):return interp(y,[(-2.154,.731),(-2.085,.787),(-1.91,.811),(-1.5,.817),(-.92,.836),(.7,.837),(1.5,.812),(1.79,.799),(1.99,.754),(2.14,.697)])
def flare(y):return max(0,1-min(abs(y-fy),abs(y-ry))**2/.54**2)**.45
def edge(y):return .319+sqrt(max(0,.373**2-min(abs(y-fy),abs(y-ry))**2)) if min(abs(y-fy),abs(y-ry))<.373 else .176
def sw(y,z):
    return hip(y)+interp(z,[(.17,-.017),(.24,.006),(.355,.016),(.57,.022),(.596,.025),(.613,.018),(.82,.013),(.984,-.009)])+.058*flare(y)*max(0,min(1,(shoulder(y)-z)*6.7))
group('Body')
box('Floor pan',K,(0,-.018,.204),(1.457,3.98,.085),.02)
box('Rear bulkhead',D,(0,-1.57,.601),(1.53,.81,.62),.055)
box('Front bulkhead',K,(0,1.39,.465),(1.46,1.035,.488),.035)
ys=sorted(set(seq(-2.154,2.14,102)+[c+.373*cos(a) for c in [fy,ry] for a in seq(0,pi,37)]+[c+s*.3731 for s in sides for c in (fy,ry)]))
for s in sides:
    def side(y,z,d=0):return (s*(sw(y,z)+d),y,z)
    rows=[]
    for y in ys:
        h=shoulder(y);lo=edge(y)
        rows.append([side(y,min(h,max(lo,z))) for z in (lo,.23,.356,.568,.595,.605,.621,h-.073,h-.029,h-.011,h)]+[(s*(hip(y)-.039),y,h+.017)])
    strip('Pressed outer quarters',red,rows,s>0)
    for c in (fy,ry):
        arc=seq(-.012,pi+.012,48)
        rows=[]
        for a in arc:
            row=[]
            for r,d in [(.366,-.092),(.366,.008),(.372,.021),(.389,.021),(.406,.014),(.439,.001),(.452,-.009)]:
                y=c+r*cos(a);z=.318+r*sin(a)
                row.append(side(y,z,d))
            rows.append(row)
        strip('Rolled arch return',red,rows,s<0)
        strip('Wheelhouse liner',K,[[(s*x,c+.364*cos(a),.318+.364*sin(a)) for x in [.65,.882]] for a in arc],s>0)
        box('Mud flap',T,(s*.784,c-.365,.238),(.211,.018,.296),.006,(-.07,0,0))
        for q in range(3):disc('Rivet',M,(s*(.712+q*.067),c-.38,.34),.006,.007)
    strip('Skirt',red,[[(s*x,y,z) for x,z in [(.77,.274),(.842,.255),(.85,.221),(.878,.191),(.876,.16),(.777,.156)]] for y in [-.883,-.765,.733,.878]],s<0)
    for y in [-.17,.791,-1.132]:
        if y==-1.132:pts=[(-.38,.225),(-.808,.234),(-.881,.316),(-.895,.462),(-.938,.566),(-1.092,.711),(-1.138,.803),(-1.145,.959)]
        elif y<0:pts=[(-.148,.226),(-.168,.39),(-.183,.59),(-.199,.93)]
        else:pts=[(.76,.222),(.752,.411),(.746,.637),(.751,.827),(.788,.925)]
        path('Door shut',dark,[side(i,j,.0045) for i,j in pts],.004)
    path('Door crease',dark,[side(y,.228,.003) for y in seq(-.84,.77,24)],.003)
    for y in [-.927,.016]:
        box('Handle pocket',dark,side(y,.802,.007),(.022,.171,.051),.01)
        box('Pull handle',B,side(y,.812,.022),(.028,.145,.028),.012)
    disc('Key',A,side(.123,.802,.008),.011,.012,X)
# Crown of hood and boot
def crown(x,y):return shoulder(y)+.017+.017*(1-(x/(hip(y)-.039))**2)
def top(x,y,d=0):return (x,y,crown(x,y)+d)
for a1,a2 in [(.89,2.14),(-2.154,-1.617)]:
    strip('Bonnet' if a1>0 else 'Deck lid',red,[[top((hip(y)-.039)*q,y) for q in seq(-1,1,24)] for y in seq(a1,a2,38)])
for s in sides:
    path('Hood gap',dark,[top(s*(.55+.105*(1.9-y)),y,.003) for y in seq(.9,2.07,32)],.004)
    strip('Shoulder flash',snow,[[top(s*x,y,.003) for x in (.46-.29*(y-1.11),.47-.288*(y-1.11))] for y in seq(1.11,2.092,28)],s<0)
    for y in (1.11,1.886):
        x=s*(.57 if y<1.6 else .517)
        disc('Hood pin',M,top(x,y,.008),.029,.008,Z)
        ring('Quick release',A,top(x,y,.015),.013,.002,Z)
        beam('Latch',A,top(x-.02,y,.015),top(x+.02,y,.015),.003)
strip('White bonnet chevron',snow,[[top(x,y,.003) for x in seq(-w,w,28)] for y in seq(1.264,2.139,34) for w in [.218+.39*(y-1.264)]])
for s in sides:
    for m,sh in [(red,.006),(K,.014)]:
        strip('Heat extractor',m,[[top(s*x,y,sh) for x in seq(.025+sh,.244+(y-1.445)*.34-sh,12)] for y in seq(1.46+sh,1.8-sh,11)],s<0)
    for y in seq(1.515,1.76,6):
        beam('Cooling louvre',M,top(s*.046,y,.023),top(s*(.225+(y-1.445)*.34),y,.023),.007)
    for i in range(3):
        y=1.462+i*.061
        strip('Fender cooling slit',K,[[top(s*x,j,.006) for x in [.527,.67]] for j in [y,y+.027]],s<0)
label('TOMMI',K,(0,1.946,crown(0,1.946)+.017),.617,.142,pi,-pi/2+.24)
group('Greenhouse')
def roof(x,y):return (x,y,1.486-.036*x*x/.627**2-.045*((y+.4)/.735)**2)
strip('Double curvature roof',red,[[roof(x,y) for x in seq(-.63,.63,28)] for y in seq(-1.026,.255,32)])
def glass(u,t,front):
    if front:
        return (u*(.747-.132*t),(.928-.058*u*u)*(1-t)+(.255-.022*u*u)*t,.966+.485*t-.04*u*u)
    return (u*(.748-.132*t),(-1.637+.047*u*u)*(1-t)+(-1.026+.024*u*u)*t,1.03+.426*t-.04*u*u)
for front in (False,True):
    def pane(u,t):return glass(u,t,front)
    strip('Windscreen' if front else 'Heated screen',G,[[pane(u,t) for u in seq(-1,1,24)] for t in seq(0,1,14)],front)
    for t in [0,1]:
        path('Screen trim',B,[pane(u,t) for u in seq(-1,1,25)],.012)
    if front:
        strip('Sunstrip',red,[[V(pane(u,t))+U*.005 for u in seq(-1,1,24)] for t in [.825,1]],True)
        label('MITSUBISHI',snow,(0,.342,1.409),.739,.065,pi,-.966)
        for s in sides:
            for j in [0,1]:
                a=V(pane(.423*s,.029));p=V(pane(.423*s-.38,.086));q=V(pane(.423*s+.28,.068))
                if j:beam('Wiper blade',K,p,q,.009)
                else:beam('Arm',B,a,(q+p)/2,.007)
    else:
        for t in seq(.11,.88,11):strip('Rear heating wire',belts,[[V(pane(u,v))-U*.002 for v in [t-.0014,t+.0014]] for u in seq(-1,1,12)])
for s in sides:
    def win(y,z,d=0):return (s*(.798-.346*(z-.924)+d),y,z)
    def frame(n,m,points,dep,d=0):
        solid(n,m,[win(y,z,d) for y,z in points],(-s*dep,0,0),min(.008,dep*.28))
    frame('Front door glass',G,[(-.203,.947),(.78,.926),(.187,1.376),(.085,1.401),(-.273,1.408)],.003)
    frame('Rear door glass',G,[(-1.21,.97),(-.265,.949),(-.338,1.407),(-.835,1.398),(-1.032,1.322),(-1.185,1.17)],.003)
    frame('A post',red,[(.732,.911),(.888,.912),(.245,1.416),(.079,1.429),(.197,1.373)],.071,.009)
    frame('B post',B,[(-.273,.941),(-.192,.935),(-.264,1.419),(-.344,1.419)],.048,.008)
    frame('C post',red,[(-1.671,.988),(-1.209,.95),(-1.176,1.147),(-1.021,1.309),(-.792,1.415),(-1.01,1.431)],.088,.009)
    frame('Quarterlight divider',K,[(-.961,.947),(-.942,.947),(-.96,1.364),(-.983,1.364)],.017,.009)
    for front in (False,True):
        strip('Pillar return',red,[[glass(s,t,front),win(glass(s,t,front)[1],glass(s,t,front)[2],.013)] for t in seq(0,1,20)],(s<0)==front)
    path('Waist moulding',K,[win(y,.94-.017*y,.012) for y in seq(-1.22,.81,24)],.013)
    path('Window channel',B,[win(y,z,.012) for y,z in [(-1.204,.956),(-1.185,1.167),(-1.023,1.329),(-.844,1.401),(-.299,1.411),(.096,1.404),(.179,1.38),(.773,.929)]],.013)
    strip('Rain rail',red,[[V(roof(s*.613,y))+V((s*.024*cos(a),0,.017*sin(a))) for a in seq(0,2*pi,12)] for y in seq(-1.025,.254,24)],s>0)
    path('Drip moulding',K,[roof(s*.594,y) for y in seq(-1.025,.254,24)],.006)
    frame('Mirror mount',K,[(.542,.93),(.772,.929),(.553,1.103)],.029,.025)
    beam('Mirror arm',K,(s*.765,.645,.972),(s*.9,.602,1.005),.025)
    box('Aero mirror',red,(s*.917,.602,1.04),(.188,.12,.119),.051,(0,0,-s*.2))
    box('Mirror insert',K,(s*.917,.547,1.04),(.154,.021,.092),.01,(0,0,-s*.2))
    box('Mirror glass',Mirror,(s*.917,.537,1.04),(.144,.009,.078),.004,(0,0,-s*.2))
    for j,t in enumerate(['Mäkinen','Mannisenmäki']):
        z=1.277-j*.085
        label(t,snow,win(-.623,z,.017),.345 if j==0 else .474,.052,s*pi/2,-.33,.06)
        y=-.625+s*.29
        frame('Finland',snow,[(y-.045,z-.026),(y+.045,z-.026),(y+.045,z+.026),(y-.045,z+.026)],.004,.021)
        for tw,th in [(.008,.025),(.044,.007)]:
            frame('Cross',blue,[(y-tw,z-th),(y+tw,z-th),(y+tw,z+th),(y-tw,z+th)],.003,.024)
disc('Antenna foot',K,(0,-.478,1.488),.032,.024,Z)
beam('Whip',B,(0,-.478,1.5),(0,-.588,1.96),.004)
box('Roof vent',red,(0,.04,1.482),(.319,.386,.073),.033,(.084,0,0))
box('Air inlet',B,(0,.233,1.504),(.263,.015,.033),.007)
group('Nose')
def nose(x,z,d=0):return (x,2.185-.126*(abs(x)/.85)**3+d,z)
def noseband(n,m,profile):
    strip(n,m,[[(w*u,nose(w*u,z,d)[1],z) for w,z,d in profile] for u in seq(-1,1,52)])
noseband('Evo VI valance',red,[(.748,.144,-.091),(.836,.147,.058),(.87,.175,.064),(.867,.212,.04),(.841,.234,.006),(.844,.445,.012),(.85,.478,.029),(.847,.508,.024),(.806,.535,-.013),(.785,.701,-.057),(.722,.735,-.075)])
def mask(n,m,xzs,d=.04):
    solid(n,m,[nose(x,z,d) for x,z in xzs],(0,-.035,0),.005)
mask('Upper grille',K,[(-.292,.555),(.292,.555),(.365,.703),(-.365,.703)],-.013)
for x in seq(-.291,.291,26):beam('Grille fins',D,nose(x,.561,-.007),nose(x,.695,-.007),.0025)
logo((0,2.192,.624),.042)
mask('Intercooler mouth',K,[(-.335,.238),(.335,.238),(.349,.465),(-.349,.465)],.042)
for z in seq(.252,.451,17):beam('Intercooler core',M,nose(-.321,z,.047),nose(.321,z,.047),.0035)
for x in seq(-.317,.317,9):beam('Screen',B,nose(x,.245,.053),nose(x,.46,.053),.004)
for s in sides:
    def msk(n,m,pts,d):mask(n,m,[(s*x,z) for x,z in pts],d)
    msk('Headlamp gasket',K,[(.349,.545),(.752,.55),(.717,.697),(.39,.709)],-.003)
    msk('Headlight',chrome,[(.366,.558),(.659,.559),(.648,.689),(.402,.695)],.007)
    msk('Turn signal',amber,[(.662,.558),(.781,.558),(.762,.625),(.715,.687),(.648,.689)],.013)
    for j,x in enumerate([.462,.57]):
        p=V(nose(s*x,.625,.018))
        disc('Parabolic reflector',A,p,.05,.008)
        ring('Reflector bevel',L,p+U*.005,.047,.005)
        disc('Bulb',L,p+U*.011,.016,.009)
    for x in seq(.666,.746,8):beam('Fluting',H,nose(s*x,.566,.02),nose(s*x,.682-(x-.67)*.57,.02),.002)
    msk('Brake duct',K,[(.429,.236),(.635,.243),(.62,.445),(.415,.456)],.036)
    for x in seq(.44,.596,9):beam('Intake mesh',D,nose(s*x,.255,.039),nose(s*x,.433,.039),.002)
    p=V(nose(s*.712,.347,.028))
    disc('Fog cover',red,p,.112,.046)
    ring('Blanking seam',dark,p+U*.024,.094,.003)
    box('Ralliart plaque',K,p+U*.028,(.158,.009,.036),.003)
    label('RALLI ART',snow,p+U*.035,.138,.022,pi)
    msk('Splitter vent',K,[(.46,.17),(.787,.17),(.775,.207),(.49,.207)],.069)
box('Front registration',snow,(0,2.215,.523),(.243,.014,.046),.004)
label('S2 TMR',K,(0,2.225,.523),.213,.037,pi)
box('Chin decal',navy,(0,2.247,.214),(.405,.012,.048),.005)
label('MICHELIN',snow,(0,2.255,.214),.365,.036,pi,0,.18)
group('Tail')
box('Rear apron',snow,(0,-2.059,.417),(1.682,.278,.363),.064)
box('Rear undertray',B,(0,-2.056,.257),(1.587,.241,.043),.02)
box('Rear fascia',red,(0,-2.05,.761),(1.592,.226,.399),.054)
box('Tail garnish',smoke,(0,-2.164,.704),(1.533,.021,.131),.01)
box('Number recess',K,(0,-2.18,.783),(.667,.035,.177),.016)
box('Registration',Y,(0,-2.201,.785),(.47,.014,.108),.006)
label('S2 TMR',K,(0,-2.21,.785),.419,.082)
label('TOMMI',K,(0,-2.201,.436),.575,.127)
logo((0,-2.18,.913),.035,False)
for s in sides:
    def tail(n,m,points,d):
        solid(n,m,[(s*x,-2.176-d,z) for x,z in points],(0,.037,0),.006)
    tail('Lamp seal',K,[(.325,.636),(.769,.64),(.783,.784),(.74,.906),(.468,.91)],.006)
    tail('Stop light',J,[(.348,.647),(.751,.647),(.77,.777),(.729,.892),(.477,.894)],.018)
    tail('Indicator',amber,[(.596,.781),(.766,.781),(.727,.877),(.605,.877)],.023)
    tail('Reversing light',chrome,[(.435,.781),(.589,.781),(.592,.877),(.486,.877)],.023)
    for z in seq(.664,.751,6):
        beam('Prism rib',R,(s*.413,-2.199,z),(s*.748,-2.199,z),.0025)
    box('Corner reflector',J,(s*.705,-2.199,.507),(.138,.013,.047),.006)
    # Twin-plane wing with tall trapezoidal endplates and low deck brackets.
    solid('Wing pylon',red,[(s*.726,y,z) for y,z in [(-2.093,.965),(-2.167,1.187),(-2.163,1.246),(-2.006,1.239),(-1.773,1.021),(-1.799,.984)]],(-s*.041,0,0),.013)
    box('Wing foot',red,(s*.692,-1.956,1.002),(.122,.342,.052),.025)
    label('MITSUBISHI',snow,(s*.73,-2.056,1.116),.148,.035,s*pi/2)
    for z in [1.046,1.178]:disc('Adjustment bolt',A,(s*.729,-2.109,z),.009,.008,X)
for z,y in [(1.078,-2.039),(1.197,-2.072)]:
    solid('Airfoil',snow if z>1.1 else red,[(-.706,y+d,z+h) for d,h in [(-.146,.022),(-.132,-.004),(.106,-.012),(.136,.008),(.066,.022)]],(1.412,0,0),.009)
label('TOMMI',K,(0,-2.07,1.226),.608,.129,0,-pi/2)
disc('Exhaust tip',A,(.531,-2.129,.216),.062,.224)
disc('Tailpipe',K,(.531,-2.243,.216),.053,.009)
ring('Rolled rim',M,(.531,-2.247,.216),.057,.005)
group('New Zealand 1999')
for s in sides:
    ang=s*pi/2
    def side(y,z,d=0):return (s*(sw(y,z)+d),y,z)
    def decal(n,m,y0,y1,z0,z1,d):
        strip(n,m,[[side(y,z,d) for z in seq(z0,z1,7)] for y in seq(y0,y1,14 if y1-y0>.15 else 2)],s>0)
    def lettering(t,m,y,z,w,h,d=.014,it=0):
        wrap.append((label(t,m,side(y,z,d),w,h,ang,0,it),s,min(d,.021)))
    for m,dy,dh,d in [(snow,0,.032,.006),(K,0,.013,.009)]:
        strip('Belt line flash',m,[[side(y,.838-.035*y+z,d) for z in [-dh,dh]] for y in seq(-2.037,.893,60)],s>0)
    strip('Front spear',K,[[side(y,z,.009) for z in [lo,hi]] for y,lo,hi in [(.735,.791,.812),(.906,.788,.841),(1.19,.814,.912),(1.337,.865,.888)]],s>0)
    decal('Competition square',snow,.155,.676,.27,.831,.012)
    decal('Event header',rally,.159,.672,.708,.824,.017)
    lettering('RALLY',snow,.416,.788,.345,.051,.022,.13)
    lettering('NEW ZEALAND',snow,.416,.736,.477,.039,.022)
    lettering('1',K,.416,.487,.137,.359,.027)
    for j,t in enumerate(['OMP','ÖHLINS','O.Z','NGK']):lettering(t,snow,.812,.53-j*.07,.137,.047,.021)
    for j,t in enumerate(['Sabelt','ENKEI','PIAA']):lettering(t,snow,.037,.474-j*.073,.158,.044,.017,.14)
    decal('Ralliart board',K,-1.99,-1.344,.793,.942,.014)
    lettering('RALLI',snow,-1.667-s*.166,.871,.251,.106,.037,.134)
    lettering('ART',snow,-1.667+s*.196,.871,.18,.106,.037,.134)
    for i in range(8):
        y=-1.652+s*.016*i
        decal('Ralliart bars',R if i<4 else H,y,y+.009,.811,.927,.023)
    lettering('CARISMA',snow,-1.66,.743,.616,.065,.047)
    for y,w in [(-1.792,.127),(1.821,.162)]:
        decal('Michelin ground',navy,y-w,y+w,.486,.555,.012)
        lettering('MICHELIN',snow,y,.521,w*1.78,.042,.019,.12)
    strip('Bumper return',snow,[[side(y,z,d) for z,d in [(.173,-.006),(.196,.013),(.25,.023),(.442,.02),(.466,.016),(.48,.003)]] for y in seq(-2.127,-1.679,22)],s>0)
for m,y,z,w,h in [(snow,-.458,1.493,.49,.465),(K,-.812,1.486,.86,.166)]:
    strip('Roof decal',m,[[V(roof(u,t))+Z*.0035 for u in seq(-w/2,w/2,24)] for t in seq(y-h/2,y+h/2,16)])
label('1',K,(0,-.458,1.501),.143,.329,pi,-pi/2)
label('RALLI ART',snow,(0,-.812,1.492),.764,.121,pi,-pi/2,.12)
for a,_,_ in labels:
    if a.location.z>1.47 and a.location.y>-.95:wrap.append((a,0,.0055))
    if a.data.body=='TOMMI' and a.location.y>1:wrap.append((a,0,.007))

b.context.view_layer.update()
for a,w,h in labels:
    v=a.bound_box
    a.scale.x=w/max(.0001,max(p[0] for p in v)-min(p[0] for p in v))
    a.scale.y=h/max(.0001,max(p[1] for p in v)-min(p[1] for p in v))
# Drape typography onto curving panels before assembly.
b.context.view_layer.update()
for a,s,d in wrap:
    g=b.data.meshes.new_from_object(a.evaluated_get(b.context.evaluated_depsgraph_get()))
    g.transform(a.matrix_world)
    bm=bmesh.new();bm.from_mesh(g)
    for _ in range(3):
        lengths=[e for e in bm.edges if e.calc_length()>.054]
        if lengths:bmesh.ops.subdivide_edges(bm,edges=lengths,cuts=1,use_grid_fill=True)
    for v in bm.verts:
        x,y,z=v.co
        if s:v.co.x=s*(sw(y,z)+d)
        elif y>1:v.co.z=crown(x,y)+d
        else:v.co.z=roof(x,y)[2]+d
    bm.to_mesh(g);bm.free();g.update()
    o=b.data.objects.new(a.name+' vinyl',g)
    a.users_collection[0].objects.link(o)
    b.data.objects.remove(a,do_unlink=True)
complete('evo',fy,ry,.766,.326,6)
