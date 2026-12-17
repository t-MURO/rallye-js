"""1997 Impreza WRC, McRae/Grist, R19 WRC. Source: Girardo & Co WRC97-3, photos 2–8, 37."""
from cabin import *
from exterior import complete
import bisect
paint=material('Subaru 74F rally mica','11499d',.236,.44)
deep=material('Mica shadow','0c3277',.32,.42)
lemon=material('Fluorescent 555 yellow','ffee0b',.33,0,1,.21)
white=material('Vinyl white','fafaf5',.31,0,1,.12)
amber=material('Selective yellow','f6c355',.16,.33,1,.22)
chrome=material('Chrome','d6dbe0',.18,.74)
smoke=material('Lamp shadow','732321',.24,.32)
navy=material('Team blue','0b225a',.31)
shadow=material('Shut line','071226',.6)
pink=material('Cherry blossom','ef558f',.28)
cyan=material('Backing','35bfd6')
front=1.26;rear=-1.26;end=2.19;tail=-2.13
def curve(a,x):
    if x<=a[0][0]:return a[0][1]
    if x>=a[-1][0]:return a[-1][1]
    i=bisect.bisect_right(a,(x,10))
    l,u=a[i-1],a[i]
    return l[1]+(u[1]-l[1])*(x-l[0])/(u[0]-l[0])
def lin(a,c,n):return [a+(c-a)*i/n for i in range(n+1)]
def grid(name,mat,rows,normal=None):
    o=band(name,mat,rows)
    if normal is not None:
        o.data.update()
        if o.data.polygons[len(o.data.polygons)//2].normal.dot(normal)<0:o.data.flip_normals()
    for f in o.data.polygons:f.use_smooth=True
    return o
def trace(n,m,pts,r=.003):
    data=b.data.curves.new(n,'CURVE');data.dimensions='3D';data.resolution_u=1;data.bevel_depth=r;data.bevel_resolution=1
    sp=data.splines.new('POLY');sp.points.add(len(pts)-1)
    for pt,v in zip(sp.points,pts):pt.co=(*v,1)
    obj=add(n,data,m,(0,0,0));return obj
letters=[]
times='/System/Library/Fonts/Supplemental/Times New Roman Bold Italic.ttf'
serif=b.data.fonts.load(times) if os.path.exists(times) else font
def logo(mapper,word,x,y,w,h,mat=white,italic=0,face=None):
    obj=text(word,mat,(0,0,0),1,slant=italic)
    obj.rotation_euler=(0,0,0)
    if face:obj.data.font=face
    letters.append((obj,mapper,x,y,w,h))
def graphic(mp,n,m,x,y,w,h):
    grid(n,m,[[mp(u,v) for u in lin(x-w/2,x+w/2,12)] for v in lin(y-h/2,y+h/2,10)])
def swoosh(mp,x,y,w,h,sign=1):
    rows=[]
    for t in lin(0,1,29):
        z=y+(t-.5)*h
        a=(1-t)**3*.69+3*(1-t)**2*t*(-.46)+3*(1-t)*t*t*(-.99)+t**3*(-.18)
        c=(1-t)**3*.69+3*(1-t)**2*t*(-.15)+3*(1-t)*t*t*(-.18)+t**3*(-.18)
        rows.append([mp(x+sign*w*j,z) for j in lin(a,c,8)])
    grid('Comet',lemon,rows)
def top(y):
    return curve([(-2.13,.822),(-2.08,.923),(-1.95,.961),(-1.58,.976),(-1.14,.984),(-.49,.973),(.27,.961),(.81,.939),(1.2,.918),(1.56,.885),(1.87,.837),(2.03,.79),(2.13,.745),(2.19,.695)],y)
def width(y):
    return curve([(-2.13,.684),(-2.113,.738),(-2.066,.795),(-1.97,.843),(-1.77,.868),(-1.5,.882),(-1.26,.893),(-1.05,.888),(-.843,.87),(-.68,.846),(-.45,.838),(.54,.835),(.7,.848),(1.03,.885),(1.26,.895),(1.5,.889),(1.8,.872),(1.976,.86),(2.065,.824),(2.133,.758),(2.17,.679),(2.19,.586)],y)
def sideX(y,z):
    frac=(z-.192)/(top(y)-.192)
    taper=curve([(0,-.074),(.035,-.031),(.082,-.023),(.13,-.028),(.19,-.021),(.38,-.006),(.56,-.001),(.6,-.001),(.619,-.007),(.64,-.006),(.658,0),(.819,-.008),(.883,-.013),(.94,-.027),(.979,-.049),(1,-.078)],frac)
    return width(y)+taper
def side(s,y,z,d=0):return (s*(sideX(y,z)+d),y,z)
def upper(x,y):return top(y)+.026*(1-(x/(width(y)-.078))**2)
def floor(y):
    d=min(abs(y-front),abs(y-rear))
    if d>.414:return .192
    if d>.392:return .35-(d-.392)*7.181818
    return .35+(.392**2-d*d)**.5
def flank(y):
    h=top(y)
    return sorted(set([.192+(h-.192)*k for k in [0,.035,.082,.13,.19,.38,.56,.6,.619,.64,.658,.819,.883,.94,.979,1]]))
group('Body')
ys=sorted(set(lin(tail,end,120)+[w+s*d for w in [front,rear] for s in sides for d in [.414,.397,.392,.391,.388,.385,.38,.37,.36,.33,.31,.28,.25,.21,.17,.13,.09,.05]]))
for s in sides:
    grid('Widebody quarter and door',paint,[[side(s,y,max(floor(y),z)) for z in flank(y)] for y in ys],X*s)
    for w in [front,rear]:
        yy=sorted([y for y in ys if abs(y-w)<=.41401])
        grid('Return flange',deep,[[side(s,y,floor(y),d) for d in [-.19,-.02,.001]] for y in yy],-Z)
        grid('Fender flare',paint,[[side(s,y,floor(y)+z,d) for z,d in [(0,0),(.006,.009),(.02,.008),(.046,0)]] for y in yy],X*s)
        trace('Arch lip',deep,[side(s,y,floor(y),.001) for y in yy],.004)
        box('Mud flap',T,(s*.765,w-.419,.179),(.245,.014,.327),.005,(.081,0,0))
        for i in [-1,0,1]:disc('Flap hardware',M,(s*.761+i*.073,w-.43,.272),.008,.007)
    grid('Skirt',paint,[[side(s,y,z,d) for z,d in [(.178,-.051),(.19,.012),(.225,.029),(.257,.022),(.282,-.006)]] for y in lin(-.846,.846,30)],s*X)
    trace('Rocker seam',deep,[side(s,y,.275,.001) for y in lin(-.836,.836,25)])
for a,c in [(tail,-1.47),(.801,end)]:
    grid('Deck' if a<0 else 'Bonnet',paint,[[(x,y,upper(x,y)) for x in lin(.078-width(y),width(y)-.078,36)] for y in lin(a,c,49)],Z)
for y in [tail,end]:
    s=1 if y>0 else -1
    grid('Valance',paint,[[(x,y,z) for x in lin(-sideX(y,z),sideX(y,z),32)] for z in flank(y)],s*U)
    sheet('Crown',paint,[(x,y,upper(x,y)) for x in lin(.078-width(y),width(y)-.078,24)],.002)
box('Undertray',K,(0,0,.202),(1.245,4.145,.052),.026)
# Greenhouse profiles follow the coupe seals and the narrow roof channels.
group('Greenhouse')
def roof(y):return curve([(-1.54,.976),(-1.46,1.023),(-1.29,1.154),(-1.085,1.3),(-.971,1.375),(-.83,1.425),(-.69,1.446),(-.435,1.457),(-.211,1.454),(-.061,1.443),(.077,1.417),(.18,1.373),(.37,1.268),(.595,1.127),(.86,.95)],y)
def roofw(y):return curve([(-1.54,.68),(-1.24,.64),(-.98,.59),(-.86,.571),(-.58,.56),(-.16,.56),(.12,.575),(.53,.64),(.86,.712)],y)
def green(y,u):
    x=roofw(y)*u
    return (x,y+.035*(1-u*u)*max(-1,min(1,(y+.4)*2.1)),roof(y)-.032*u*u)
def shoulder(y):return width(y)-.078
def sash(s,y,t,d=0):
    return (s*(shoulder(y)*(1-t)+roofw(y)*t+.012*sin(pi*t)+d),y,top(y)*(1-t)+(roof(y)-.032)*t)
for a,c,m in [(-1.54,-1.405,paint),(-1.405,-.955,G),(-.955,.148,paint),(.148,.802,G),(.802,.86,B)]:
    grid('Glass' if m==G else 'Canopy',m,[[green(y,u) for u in lin(-1,1,30)] for y in lin(a,c,28)],Z)
for s in sides:
    for a,c,m in [(-1.54,-1.19,paint),(-1.19,-.405,G),(-.405,-.347,K),(-.347,.718,G),(.718,.86,paint)]:
        grid('Coupe side glass' if m==G else 'Pillar',m,[[sash(s,y,t) for t in lin(0,1,9)] for y in lin(a,c,26)],s*X)
    for m,t,r in [(paint,.97,.028),(K,.88,.009),(K,.026,.014),(paint,0,.016)]:
        trace('Window channel',m,[sash(s,y,t,.002) for y in lin(-1.48,.825,55)],r)
    for y in [-1.19,-.405,-.347,.718]:
        trace('Seal',K,[sash(s,y,t,.004) for t in lin(0,1,11)],.009)
    grid('Quarter panel',paint,[[sash(s,y,t,.004) for t in lin(curve([(-1.19,0),(-1.12,.41),(-.99,.74),(-.88,.89),(-.77,.96)],y),1,6)] for y in lin(-1.19,-.77,18)],s*X)
    for a,c in [(-1.405,-.955),(.148,.802)]:
        trace('Windshield seal',K,[green(y,s*.986) for y in lin(a,c,24)],.012)
for y in [-1.405,-.955,.148,.802]:trace('Window seal',B,[green(y,u) for u in lin(-1,1,36)],.012)
for s in sides:
    a=V((s*.73,.59,.961))
    beam('Mirror stalk',K,a,(s*.878,.555,1.044),.025)
    sheet('Sail panel',B,[sash(s,y,t,.01) for y,t in [(.491,0),(.72,0),(.72,.93),(.661,.86),(.597,.51)]],.016)
    box('Aero mirror',B,(s*.919,.542,1.072),(.164,.127,.106),.048,(0,-s*.29,s*.25))
    box('Silvered insert',Mirror,(s*.935,.484,1.073),(.132,.009,.071),.004,(0,-s*.29,s*.25))
    box('Roof vent',paint,(s*.195,-.078,1.476),(.205,.27,.024),.011,(.16,0,0))
    box('Intake mesh',K,(s*.195,.039,1.463),(.178,.019,.057),.008)
    for i in range(-4,5):box('Grid',M,(s*.195+i*.018,.049,1.464),(.003,.003,.043))
    a=V((s*.353,.817,.966));c=V((s*.353-.189,.728,1.018))
    beam('Wiper arm',K,a,c,.006);beam('Blade',B,c-X*.241,c+X*.241,.009)
for y,h in [(-.042,.403),(-.694,.277)]:
    disc('Aerial base',K,(0,y,1.465),.019,.034,Z)
    beam('Whip',B,(0,y,1.47),(0,y-.113,1.47+h),.0025)
group('Fascia')
def endY(x,z,s):
    a=1.856 if s>0 else 1.85;c=end if s>0 else -tail
    for _ in range(13):
        j=(a+c)/2
        if sideX(s*j,z)>abs(x):a=j
        else:c=j
    return s*c
def face(s,x,z,d=.002):return (x,endY(x,z,s)+s*d,z)
def inset(n,m,s,zs,d=.004):
    grid(n,m,[[face(s,x,z,d) for x in lin(lo,hi,40)] for z,lo,hi in zs],U*s)
def aperture(levels):
    inset('Intake rim',deep,1,levels,.005)
    inset('Duct',K,1,[(z,-r+.014,r-.014) for z,l,r in levels[1:-1]],.009)
    for i in range(-13,14):
        a,b=levels[1],levels[-2]
        beam('Grille mesh',D,face(1,i*.069*a[2],a[0],.011),face(1,i*.069*b[2],b[0],.011),.002)
    for z in lin(levels[1][0],levels[-2][0],9):
        r=curve([(v[0],v[2]) for v in levels],z)-.02
        beam('Grille mesh',D,face(1,-r,z,.011),face(1,r,z,.011),.002)
aperture([(.51,-.323,.323),(.524,-.34,.34),(.643,-.407,.407),(.663,-.415,.415)])
aperture([(.212,-.35,.35),(.233,-.37,.37),(.431,-.463,.463),(.446,-.481,.481)])
inset('Bumper strip',paint,1,[(.442,-.798,.798),(.46,-.819,.819),(.497,-.814,.814),(.506,-.792,.792)],.019)
for i in [-1,1]:
    def pair(lo,hi):return (lo,hi) if i>0 else (-hi,-lo)
    def lens(n,m,levels,d):inset(n,m,1,[(z,*pair(a,c)) for z,a,c in levels],d)
    lens('Headlamp gasket',K,[(.513,.364,.786),(.54,.363,.819),(.629,.395,.825),(.658,.42,.78)],.009)
    lens('Yellow beam',amber,[(.528,.378,.667),(.546,.38,.678),(.617,.403,.682),(.65,.44,.684)],.016)
    lens('Corner lamp',L,[(.528,.684,.781),(.542,.686,.805),(.612,.69,.809),(.645,.69,.787)],.018)
    trace('Lamp divider',chrome,[face(1,i*.682,z,.022) for z in lin(.528,.643,12)],.003)
    trace('Headlight eyebrow',chrome,[face(1,i*x,.638,.022) for x in lin(.435,.785,21)],.004)
    trace('Bumper highlight',paint,[face(1,i*x,.461,.024) for x in lin(.018,.821,29)],.011)
    trace('Lower chin',paint,[face(1,i*x,.212,.019) for x in lin(.018,.761,29)],.013)
    for x in lin(.43,.782,21):
        trace('Lens flute',L if x>.68 else Y,[face(1,i*x,z,.021) for z in lin(.537,.626,7)],.0016)
    lens('Brake cooling',K,[(.268,.658,.71),(.293,.659,.777),(.421,.634,.811)],.009)
    lens('Indicator',H,[(.367,.66,.774),(.413,.649,.809)],.018)
    disc('Fog recess seal',deep,(i*.553,2.184,.329),.105,.033)
    disc('Fog cap',paint,(i*.553,2.206,.329),.092,.023)
    logo(lambda x,z:(-x,2.219,z),'STi',i*.553,.33,.13,.048,white,.21)
    for y in lin(1.073,1.497,7):
        x=i*.49
        box('Bonnet louvre',deep,(x,y,upper(x,y)+.006),(.203,.051,.016),.005,(-.082,0,0))
        box('Louvre lip',paint,(x,y-.019,upper(x,y)+.013),(.206,.012,.014),.005)
    for x in [i*.614]:
        z=upper(x,1.933)
        disc('Bonnet latch',M,(x,1.933,z+.008),.034,.009,Z)
        ring('Pin',A,(x,1.933,z+.019),.025,.003,Z)
    trace('Bonnet gap',shadow,[(i*(width(y)-.159),y,upper(width(y)-.159,y)+.003) for y in lin(.84,2.17,42)],.003)
box('Front plate',white,(0,2.214,.403),(.278,.012,.077),.004)
logo(lambda x,z:(-x,2.222,z),'R19 WRC',0,.403,.238,.052,K)
disc('Emblem',navy,(0,2.21,.57),.048,.022)
ring('Oval surround',chrome,(0,2.222,.57),.048,.004).scale.x=1.37
for x,z in [(-.019,.58),(.015,.561),(-.003,.552),(.027,.583),(.004,.575),(-.018,.56)]:disc('Pleiades',W,(x,2.224,z),.008 if x==-.019 else .004,.004,U,5)
# Hood scoop has a ramped top, rolled inlet and two splitters.
grid('Intercooler duct',paint,[[(x,y,upper(x,y)+.004+.082*((y-.923)/.482)*curve([(0,1),(.226,.98),(.265,.87),(.291,.53),(.315,0)],abs(x))) for x in lin(-.315,.315,37)] for y in lin(.923,1.405,12)],Z)
box('Intake mouth',K,(0,1.405,.954),(.532,.021,.068),.01)
for x in [-.164,.164]:box('Vane',D,(x,1.418,.953),(.009,.014,.066))
group('Tail')
for s in sides:
    for mat,d,levels in [(shadow,.006,[(.594,.357,.757),(.627,.355,.813),(.701,.385,.829),(.756,.419,.791)]),(J,.014,[(.644,.367,.802),(.705,.384,.82),(.748,.415,.785)]),(L,.013,[(.603,.379,.757),(.637,.371,.801)]),(smoke,.019,[(.607,.384,.501),(.636,.379,.501)])]:
        inset('Rear lamp',mat,-1,[(z,s*l,s*r) for z,l,r in levels],d)
    for z in lin(.655,.727,5):trace('Lens prism',J,[face(-1,s*x,z,.018) for x in lin(.408,.795,24)],.002)
    trace('Boot seam',shadow,[face(-1,s*x,z,.007) for x,z in [(.727,.82),(.694,.771),(.446,.757),(.367,.722),(.338,.551),(0,.55)]])
    box('Latch plate',M,(s*.306,-2.14,.608),(.02,.012,.112),.004)
    ring('Tail pin',A,(s*.306,-2.155,.651),.016,.003)
    # Swept wing pedestals.
    sheet('Wing cheek',paint,[(s*.636,y,z) for y,z in [(-1.892,.976),(-1.611,.978),(-1.895,1.191),(-2.154,1.195),(-2.071,1.061)]],.039)
    box('Wing foot',paint,(s*.631,-1.778,.975),(.112,.362,.048),.018)
    for j,w in enumerate(['KENWOOD','BILSTEIN','NGK','PIAA','BREMBO']):
        logo(lambda y,z,s=s:(s*.659,y*s,z),w,s*(-1.864-j*.033),1.019+j*.036,.145,.023)
    for j in range(2):
        trace('Bumper crease',paint,[face(-1,s*x,.481+j*.044,.008) for x in lin(0,.82,35)],.011)
grid('Rear airfoil',paint,[[(x,y,z+.014*(x/.646)**2) for y,z in [(-1.908,1.146),(-2.14,1.155),(-2.155,1.171),(-2.148,1.195),(-1.96,1.173),(-1.902,1.158),(-1.908,1.146)]] for x in lin(-.646,.646,24)])
box('Plate recess',deep,(0,-2.138,.356),(.59,.024,.153),.011)
box('Registration',Y,(0,-2.156,.356),(.529,.012,.118),.005)
logo(lambda x,z:(x,-2.164,z),'R19 WRC',0,.356,.396,.083,K)
beam('Exhaust tip',A,(.243,-1.86,.164),(.344,-2.164,.184),.059,36)
disc('Tailpipe',K,(.344,-2.166,.184),.049,.005,V((.32,-1,.063)).normalized())
group('Portugal 1998')
for s in sides:
    def vinyl(u,z,s=s):return side(s,s*u,z,.008)
    def decal(u,z,s=s):return side(s,s*u,z,.014)
    def glass(u,z,s=s):
        y=s*u
        return sash(s,y,(z-top(y))/(roof(y)-.032-top(y)),.011)
    trace('Door gap',shadow,[side(s,y,z,.011) for y,z in [(-.384,.975),(-.389,.86),(-.422,.684),(-.41,.4),(-.371,.277),(.698,.277),(.74,.363),(.74,.639),(.713,.898),(.687,.943)]],.004)
    box('Door latch',deep,(s*.834,-.227,.814),(.029,.164,.049),.013)
    box('Handle',paint,(s*.85,-.227,.827),(.015,.149,.023),.006)
    def door(u,z,s=s):return (s*(.846-.11*(z-.637)**2),s*u,z)
    def number(u,z,s=s):return (s*(.85-.11*(z-.637)**2),s*u,z)
    graphic(door,'Number carrier',white,s*.298,.589,.527,.555)
    graphic(number,'Border',cyan,s*.298,.313,.526,.011)
    graphic(number,'Footer',K,s*.298,.351,.505,.046)
    logo(number,'3',s*.298,.576,.187,.307,K)
    logo(number,'RALLYE DE PORTUGAL',s*.279,.823,.289,.027,navy,.13)
    graphic(number,'Class badge',lemon,s*.501,.823,.083,.061)
    logo(lambda x,z,s=s:(s*(.852-.11*(z-.637)**2),s*x,z),'A',s*.501,.823,.037,.04,K)
    logo(lambda x,z,s=s:(s*(.852-.11*(z-.637)**2),s*x,z),'FIA',s*.125,.349,.075,.025,white,.16)
    swoosh(vinyl,-.337*s,.568,.57,.398,-s)
    for i,(y,z,w,h) in enumerate([(-.518,.679,.332,.321),(-.835,.759,.25,.198),(-1.071,.81,.169,.128)]):
        logo(decal,'5',s*y,z,w,h,lemon,-.02 if s<0 else -.02,serif)
    for j,(word,w,colr) in enumerate([('PIRELLI',.203,white),('STi',.103,pink),('Hella',.157,lemon),('NGK',.103,white)]):
        logo(decal,word,s*.853,.841-j*.052,w,.036,colr)
    for j,(word,w,h) in enumerate([('McRae',.218,.041),('Grist',.16,.041),('SUBARU',.451,.049)]):
        logo(glass,word,-s*.726,[1.246,1.173,1.044][j],w,h)
    for j in [0,1]:
        graphic(glass,'Flag',navy,-s*.891,1.248-j*.071,.068,.035)
        for k in sides:trace('Saltire',W,[glass(-s*.891+l*.032,1.248-j*.071+l*k*.016) for l in sides],.0025)
    for d,sign,z,h in [(.034,1,.482,.025),(.016,-1,.364,.051)]:
        logo(lambda x,z,d=d,sign=sign:face(sign,-sign*x,z,d),'PIRELLI',s*(.735 if sign>0 else .461),z,.154 if sign>0 else .266,h,lemon)
    logo(lambda x,z:face(1,-x,z,.026),'Hella',s*.733,.563,.085,.029,navy)
def hood(x,y):return (-x,-y,upper(x,-y)+.0045)
def boot(x,z):return face(-1,x,z,.014)
for mp,y,w,h in [(hood,-1.804,1.245,.491),(boot,.682,.59,.185)]:
    swoosh(mp,-.14*w,y,.714*w,.98*h)
    for i in range(3):logo(mp,'5',(-.037+.128*i)*w,y+(.11+.06*i)*h,(.157-.018*i)*w,(.817-.128*i)*h,lemon,-.12,serif)
    logo(mp,'SUBARU',.178*w,y-.386*h,.517*w,.187*h,lemon)
def banner(x,y):
    px,py,pz=green(.214-y,-x/.596)
    return (px,py+.004,pz+.005)
graphic(banner,'Screen strip',navy,0,0,1.155,.124)
logo(lambda x,y:V(banner(x,y))+V((0,.003,.003)),'SUBARU',0,0,.625,.076)
for s in sides:
    trace('Subaru oval',W,[V(banner(s*.455+.081*cos(a),.044*sin(a)))+V((0,.003,.003)) for a in lin(0,2*pi,40)],.004)
    for x,z in [(-.034,.008),(.025,.02),(.052,0),(.012,-.019),(-.009,0),(-.031,-.017)]:
        radius=.023 if x==-.034 else .01
        sheet('Star',W,[V(banner(s*.455+x+radius*cos(a)*(.34 if j%2 else 1),z+.76*radius*sin(a)*(.34 if j%2 else 1)))+V((0,.004,.004)) for j,a in enumerate(lin(0,2*pi,8)[:-1])])
# Convert and project the vinyl onto the actual curved panels.
b.ops.object.select_all(action='DESELECT')
for o in scene.objects:
    if o.type in ['FONT','CURVE']:o.select_set(True)
b.context.view_layer.objects.active=letters[0][0]
b.ops.object.convert(target='MESH')
for o,mp,x,y,w,h in letters:
    a,c=[min(v.co[k] for v in o.data.vertices) for k in [0,1]]
    b1,d=[max(v.co[k] for v in o.data.vertices) for k in [0,1]]
    if w>.126 and h>.076:
        bm=bmesh.new();bm.from_mesh(o.data)
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=3,use_grid_fill=True)
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        bm.to_mesh(o.data);bm.free()
    for v in o.data.vertices:v.co=mp(x+w*((v.co.x-a)/(b1-a)-.5),y+h*((v.co.y-c)/(d-c)-.5))
    o.data.update()
complete('impreza',front,rear,.758,.338,20)
