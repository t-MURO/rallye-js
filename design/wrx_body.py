"""Prodrive S10 WT53 SRT, Swedish Rally 2005. Girardo image set, especially views 14–17, 30 and 33."""
from cabin import *
from exterior import complete
from math import sqrt,atan2,exp
paint=material('WR Blue Pearl','1148a5',.24,.34)
lacquer=material('Wing blue','0a3784',.28,.27)
carbon=material('Carbon composite','1a1b22',.37,.32)
seam=material('Panel joint','081738',.48)
vinyl=material('Dayglo yellow','ecff00',.37,0,1,.29)
white=material('White vinyl','ffffff',.38,0,1,.09)
sky=material('Uddeholm blue','0079b5',.38)
gold=material('Number plate','ffba07',.33)
orange=material('Window vinyl','ff6600',.38,0,1,.31)
clear=material('Polycarbonate','c7e9fd',.13,.14,.24)
chrome=material('Reflectors','eff3fe',.19,.67)
def interp(q,pts):
    for (a,v),(c,w) in zip(pts,pts[1:]):
        if q<=c:return v+(w-v)*max(0,(q-a)/(c-a))
    return pts[-1][1]
def seq(a,c,n):return [a+(c-a)*i/n for i in range(n+1)]
def skin(n,m,rows,t=0):
    o=band(n,m,rows)
    for p in o.data.polygons:p.use_smooth=True
    if t:
        mod=o.modifiers.new('Skin gauge','SOLIDIFY');mod.thickness=t;mod.offset=0
    return o
def patch(n,m,proj,outline,depth=0,step=.055):
    # Cut the flat vinyl on a regular grid before conforming it to the curved panel.
    obj=mesh(n,m,[(x,y,0) for x,y in outline],[tuple(range(len(outline)))])
    bm=bmesh.new();bm.from_mesh(obj.data)
    for i,axis in enumerate([X,U]):
        lo=min(p[i] for p in outline);hi=max(p[i] for p in outline)
        for t in seq(lo,hi,max(1,math.ceil((hi-lo)/step)))[1:-1]:
            bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=axis*t,plane_no=axis,dist=.00001)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    for p in bm.verts:p.co=proj(p.co.x,p.co.y,depth)
    for f in bm.faces:f.smooth=True
    bm.to_mesh(obj.data);bm.free()
    return obj
def sticker(n,m,proj,x,y,w,h,d=.004,slant=0):
    g=b.data.curves.new('Type','FONT');g.body=n;g.size=1;g.shear=slant;g.resolution_u=4
    if font:g.font=font
    o=add(n,g,m,(0,0,0))
    graph=b.context.evaluated_depsgraph_get();tmp=b.data.meshes.new_from_object(o.evaluated_get(graph))
    v=[p.co.copy() for p in tmp.vertices]
    ax,cx=min(p.x for p in v),max(p.x for p in v);az,cz=min(p.y for p in v),max(p.y for p in v)
    for p in tmp.vertices:p.co=proj(x+w*((p.co.x-ax)/(cx-ax)-.5),y+h*((p.co.y-az)/(cz-az)-.5),d)
    b.data.objects.remove(o,do_unlink=True);b.data.curves.remove(g)
    return add(n,tmp,m,(0,0,0))
def rect(x,y,w,h):return [(x+w*i*.5,y+h*j*.5) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
def oval(x,y,w,h):return [(x+w*cos(t),y+h*sin(t)) for t in seq(0,pi*2,36)[:-1]]
def rounded(points,n=2):
    while n:
        points=[(a[0]*(1-t)+c[0]*t,a[1]*(1-t)+c[1]*t) for a,c in zip(points,points[1:]+points[:1]) for t in [.175,.825]];n-=1
    return points
def trace(n,m,proj,pts,d=.005,r=.003,close=False):
    if close:pts=pts+[pts[0]]
    v=[proj(x,y,d) for x,y in pts]
    for a,c in zip(v,v[1:]):
        if (V(a)-V(c)).length>.0001:beam(n,m,a,c,r,7)
def star(proj,x,y,w,h,d,m=vinyl):
    patch('Pleiades',m,proj,[(x+w*cos(t*pi/4)*(1 if t%2==0 else .19),y+h*sin(t*pi/4)*(1 if t%2==0 else .19)) for t in range(8)],d)
def constellation(proj,x,y,w,h,d,m=vinyl):
    for u,v,r in [(-.29,.087,.215),(-.137,-.21,.098),(.008,-.064,.09),(.139,-.223,.092),(.175,.133,.097),(.323,-.052,.09)]:
        star(proj,x+w*u,y+h*v,w*r,h*r,d,m)
def badge(proj,x,z,r,d):
    patch('Enamel',lacquer,proj,oval(x,z,r,r*.49),d)
    trace('Chrome surround',chrome,proj,oval(x,z,r,r*.49),d+.002,.0035,True)
    constellation(proj,x,z,1.77*r,1.24*r,d+.005,white)
front=1.28;rear=-1.263
last=-2.025;first=1.916
def belt(y):return interp(y,[(-2.04,.924),(-1.88,.979),(-1.52,.984),(-1.15,.975),(-.55,.964),(.1,.944),(.85,.919),(1.2,.898),(1.51,.87),(1.755,.811),(1.916,.743)])
def base(y):return interp(y,[(-2.04,.279),(-1.94,.229),(-1.7,.207),(-.9,.188),(.88,.183),(1.7,.159),(1.93,.155)])
def gap(y):return min(abs(y-front),abs(y-rear))
def low(y):return .337+sqrt(max(0,.381**2-gap(y)**2)) if gap(y)<.381 else base(y)
def width(y,z):
    waist=belt(y)
    stock=interp(z,[(.152,.811),(.26,.837),(.42,.849),(.678,.858),(.741,.861),(.789,.855),(waist-.027,.824),(waist,.796)])
    f=interp(gap(y),[(0,1),(.37,1),(.46,.79),(.62,.27),(.743,0)])
    a=interp(z,[(.14,.043),(.32,.048),(.638,.04),(.702,.031),(.784,.021),(.902,0)])
    b=interp(y,[(-2.025,-.054),(-1.945,-.017),(-1.765,0),(1.715,0),(1.857,-.011),(1.916,-.037)])
    return stock+f*a+b
def crown(y,x):
    a=abs(x)/width(y,belt(y))
    return belt(y)+(.026*(1-a*a)+.011*exp(-((a-.755)/.105)**2))*(1 if y>.65 else .79)
def end(s,x,z,d=0):
    y=first if s>0 else last
    a=abs(x)/width(y,z)
    length=interp(z,[(.15,.253),(.31,.245),(.409,.237),(.47,.225),(.53,.185),(.73,.163),(.81,.106)]) if s>0 else interp(z,[(.22,.087),(.325,.16),(.54,.154),(.60,.105),(.838,.11),(.931,.057)])
    return (x,y+s*(length*(1-a**3.25)+d),z)
def nose(u,v,d=0):return end(1,-u,v,d)
def tail(u,v,d=0):return end(-1,u,v,d)
group('S10 bodyshell')
box('Undertray',K,(0,-.013,.191),(1.33,3.98,.074),.036)
box('Rear bulkhead',B,(0,-1.301,.562),(1.53,.357,.835),.076)
box('Front bulkhead',K,(0,1.321,.451),(1.48,.891,.455),.08)
ys=sorted(set(seq(last,first,98)+[c+.381*cos(t) for c in [front,rear] for t in seq(0,pi,36)]+[c+s*.3811 for c in [front,rear] for s in sides]))
for s in sides:
    def side(y,z,d=0):return (s*(width(y,z)+d),y,z)
    skin('Pressed quarter and doors',paint,[[side(y,z) for z in seq(low(y),belt(y),15)] for y in ys],.005)
    for c in [front,rear]:
        points=[(c-.381,base(c-.381)),(c-.381,.337)]+[(c-.381*cos(t),.337+.381*sin(t)) for t in seq(.055,pi-.055,42)]+[(c+.381,.337),(c+.381,base(c+.381))]
        skin('Rolled arch lip',paint,[[side(y,z,.002),side(y+.009*cos(atan2(z-.337,y-c)),z+.009*max(0,sin(atan2(z-.337,y-c))),.008),side(y+.024*cos(atan2(z-.337,y-c)),z+.024*max(0,sin(atan2(z-.337,y-c))),.002)] for y,z in points],.004)
        skin('Wheelhouse',T,[[side(y,z),(.595*s,y,z)] for y,z in points],.008)
        sheet('Wheelhouse liner',K,[(s*.633,y,z) for y,z in points],.006)
    box('Rocker panel',paint,(s*.831,.008,.214),(.097,1.749,.092),.022)
    box('Pinch weld',carbon,(s*.841,.008,.171),(.094,1.75,.026),.008)
for s in sides:
    y=first if s>0 else last
    rows=[]
    for a in seq(-1,1,44):
        zmax=crown(y,a*width(y,belt(y)))
        rows.append([end(s,width(y,z)*a,z) for z in seq(base(y),zmax,24)])
    skin('Apron' if s>0 else 'Rear valance',paint,rows,.004)
    rows=[]
    for a in seq(-1,1,40):
        x=a*width(y,belt(y));z=crown(y,x)
        rows.append([(x,yy,z) for yy in seq(y,end(s,x,z)[1],4)])
    skin('End return',paint,rows,.004)
for a,c in [(.685,first),(last,-1.295)]:
    skin('Bonnet' if a>0 else 'Boot lid',paint,[[(x,y,crown(y,x)) for x in seq(-width(y,belt(y)),width(y,belt(y)),40)] for y in seq(a,c,32)],.004)
group('Greenhouse')
def roofline(y):
    return interp(y,[(-1.59,.984),(-1.32,1.151),(-1.037,1.327),(-.895,1.39),(-.757,1.432),(-.53,1.454),(-.227,1.454),(.047,1.429),(.175,1.387),(.369,1.277),(.698,1.036),(.886,.919)])
def wx(y,z):return .796-.339*(z-belt(y))-.023*((y+.29)/1.19)**2
def roofproj(x,y,d=0):return (x,y,roofline(y)+.026*(1-(x/.64)**2)+d)
def win(s,x,t,d=0):
    ya,yb=(.886,.142) if s>0 else (-1.59,-.889)
    y=ya+t*(yb-ya);w=wx(y,roofline(y))
    return (x,y+s*(.078-.046*t)*(1-(x/w)**2)+s*d*.73,roofline(y)+.026*(1-(x/w)**2)+d*.74)
for s in sides:
    ya,yb=(.886,.142) if s>0 else (-1.59,-.889)
    def row(t,d=0):
        y=ya+(yb-ya)*t;w=wx(y,roofline(y))
        return [win(s,x,t,d) for x in seq(-w,w,24)]
    skin('Laminated screen',G,[row(t) for t in seq(0,1,16)])
    skin('Screen border',K,[row(t,.003) for t in seq(.793 if s>0 else .927,1,4)],.002)
    skin('Lower gasket',T,[row(t,.002) for t in [0,.047]],.004)
    skin('Header',paint,[row(1),[roofproj(x,yb) for x in seq(-wx(yb,roofline(yb)),wx(yb,roofline(yb)),24)]],.006)
    for k in sides:
        pts=[V(row(t)[0 if k<0 else -1]) for t in seq(0,1,20)]
        skin('A post edge' if s>0 else 'Quarter trim',paint,[[p+.022*(X*cos(a)+V((0,s*.64,.77))*sin(a)) for a in seq(0,2*pi,12)] for p in pts])
    if s>0:
        def banner(u,v,d=0):return win(1,-u,v,d)
        sticker('SUBARU',white,banner,.072,.894,.611,.084,.012)
        trace('Header stars',white,banner,oval(-.351,.896,.094,.045),.009,.003,True)
        constellation(banner,-.351,.897,.163,.125,.01,white)
        for k in sides:
            a=win(1,k*.339,.038,.017);c=win(1,k*.339+.305,.089,.014)
            beam('Wiper arm',K,a,c,.006)
            path('Wiper blade',B,[win(1,x,.089,.015) for x in seq(k*.339-.225,k*.339+.294,8)],.005)
skin('Crowned roof',paint,[[roofproj(x,y) for x in seq(-wx(y,roofline(y)),wx(y,roofline(y)),26)] for y in seq(-.889,.142,22)],.009)
for s in sides:
    def window(y,z,d=0):return (s*(wx(y,z)+d),y,z)
    def letter(u,z,d=0):return window(u*s,z,d)
    q=seq(-1.59,.886,60)
    skin('Side window',G,[[window(y,z) for z in seq(belt(y),roofline(y),6)] for y in q])
    skin('Cantrail',paint,[[window(y,roofline(y),.009),window(y,roofline(y)-.048,.01)] for y in q],.009)
    skin('Waist moulding',paint,[[side[0],side[1]] for side in [((s*width(y,belt(y)),y,belt(y)-.006),window(y,belt(y)+.013,.003)) for y in q]],.004)
    trace('Window rubbers',T,window,[(y,belt(y)+.012) for y in seq(-1.59,.886,25)],.013,.011)
    path('Upper seal',K,[window(y,roofline(y)-.046,.015) for y in seq(-1.33,.79,30)],.01)
    patch('B post',B,window,[(-.279,.953),(-.198,.952),(-.253,1.438),(-.324,1.438)],.014)
    patch('C post',paint,window,[(-1.595,.979),(-1.18,.976),(-1.139,1.176),(-.984,1.332),(-.897,1.396),(-1.142,1.262)],.016)
    trace('Rear quarter light gasket',T,window,[(-1.187,.985),(-1.156,1.134),(-1.103,1.217),(-.988,1.327),(-.865,1.372)],.021,.013)
    trace('Rear divider',K,window,[(-.911,.983),(-.821,1.372)],.014,.011)
    trace('Roof drip rail',T,window,[(y,roofline(y)-.005) for y in seq(-.93,.155,19)],.015,.007)
    sticker('5',orange,letter,-.627*s,1.249,.134,.206,.025)
    sticker('Solberg',white,letter,-.608*s-.033,1.074,.34,.089,.026)
    u=-.608*s+.229
    for m,w,h in [(R,.132,.092),(white,.132,.026),(white,.026,.092),(lacquer,.132,.014),(lacquer,.014,.092)]:patch('Norway flag',m,letter,rect(u-(.016 if w<.04 else 0),1.078,w,h),.025+(.002 if m==white else .003 if m==lacquer else 0))
    for j,n in enumerate(['BBS','STI','PIAA','DENSO','MOTUL','KENWOOD','prodrive']):
        sticker(n,vinyl,letter,s*(-1.075-j*.043),1.276-.043*j,.076+j*.016,.021,.024)
    beam('Mirror arm',carbon,(s*.748,.678,.977),(s*.9,.661,1.006),.021)
    box('Mirror housing',carbon,(s*.904,.658,1.04),(.142,.116,.147),.038,(0,-s*.21,s*.15))
    box('Mirror glass',Mirror,(s*.914,.597,1.04),(.119,.012,.124),.006,(0,-s*.21,s*.15))
patch('Roof competition panel',white,roofproj,rect(0,-.153,.609,.488),.007)
sticker('5',K,roofproj,0,-.148,.201,.341,.015)
disc('Antenna foot',B,(0,-.596,1.487),.029,.03,Z)
beam('Whip',K,(0,-.596,1.5),(0,-.985,1.614),.003)
group('Side graphics and door furniture')
for s in sides:
    def panel(y,z,d=0):return (s*(width(y,z)+d),y,z)
    def lab(u,z,d=0):return panel(s*u,z,d)
    # Coordinates traced in side elevation, transferred to the radiused flanks.
    outline=[(.802,.487),(.779,.429),(.701,.377),(.574,.316),(.428,.275),(.252,.249),(-.309,.249),(-.226,.267),(-.111,.31),(-.026,.374),(.026,.45),(.026,.524),(-.002,.582),(-.082,.644),(-.204,.704),(-.371,.765),(-.646,.832),(-.949,.873),(-1.319,.914),(-1.63,.93),(-1.192,.935),(-.784,.918),(-.426,.9),(-.187,.863),(-.053,.839),(-.014,.785),(.458,.646),(.635,.605),(.731,.558)]
    patch('Comet sweep',vinyl,panel,outline,.008,.063)
    patch('Comet streak',vinyl,panel,[(-.577,.706),(-.755,.679),(-.985,.756),(-1.324,.821),(-1.616,.867),(-1.203,.853),(-.914,.816)],.009)
    patch('Comet streak',vinyl,panel,[(-.912,.644),(-.99,.581),(-1.196,.696),(-1.408,.775),(-1.615,.802),(-1.311,.805),(-1.066,.752)],.009)
    constellation(panel,-.535,.525,-.788,.586,.012)
    sticker('SUBARU',vinyl,lab,-.588*s,.295,.496,.053,.015)
    patch('Door plaque',sky,panel,[(.731,.638),(.731,.811),(.035,.821),(.035,.652)],.016)
    patch('Start panel',K,panel,rect(.663,.724,.139,.174),.021)
    sticker('5',vinyl,lab,.663*s,.728,.078,.131,.026)
    sticker('UDDEHOLM',white,lab,.313*s,.732,.451,.067,.024)
    sticker('STI',white,lab,-1.728*s,.725,.173,.073,.018,.2)
    sticker('PERFORMANCE',white,lab,-1.727*s,.664,.195,.022,.018)
    sticker('MOTUL',vinyl,lab,-1.905*s,.535,.142,.037,.021)
    sticker('DENSO',vinyl,lab,1.723*s,.539,.125,.033,.019,.13)
    for n,z in [('PIAA',.403),('BBS',.293)]:sticker(n,vinyl,lab,1.81*s,z,.119,.037,.019)
    sticker('PIRELLI',vinyl,lab,.909*s,.687,.144,.03,.019)
    text('subaru        global.com',vinyl,(.882*s,0,.219),.073,s*pi/2)
    for y in [-.708,.13]:
        z=belt(y)-.075
        patch('Handle pocket',seam,panel,oval(y,z,.103,.034),.015)
        box('Body colour door release',paint,panel(y,z+.008,.026),(.024,.158,.028),.012)
    for pts in [[(.742,.926),(.787,.858),(.808,.718),(.84,.422),(.797,.263),(.743,.236),(-.753,.236),(-.808,.339),(-.856,.562),(-.951,.713),(-1.148,.822),(-1.18,.982)],[(-.246,.958),(-.206,.798),(-.192,.651),(-.178,.386),(-.171,.249)]]:
        trace('Door shut',seam,panel,[(a[0]*(1-t)+c[0]*t,a[1]*(1-t)+c[1]*t) for a,c in zip(pts,pts[1:]) for t in [0,.25,.5,.75,1]],.015,.003)
group('Intercooler and lighting')
def intake(pts,d=.011):
    pts=rounded(pts,2)
    patch('Recessed intake',K,nose,pts,d,.046)
    trace('Intake rim',seam,nose,pts,d+.003,.007,True)
intake([(-.399,.474),(.399,.474),(.35,.634),(-.35,.634)])
intake([(-.477,.245),(-.241,.233),(.241,.233),(.477,.245),(.477,.375),(-.477,.375)])
for i in range(10):
    z=.256+i*.011
    trace('Intercooler fin',M,nose,[(x,z) for x in seq(-.445,.445,12)],.018,.002)
for x in seq(-.416,.416,14):trace('Cooler lattice',B,nose,[(x,.248),(x,.369)],.021,.003)
for z in [.51,.534,.558,.582,.606]:trace('Grille slat',B,nose,[(x,z) for x in seq(-.343,.343,12)],.019,.005)
badge(nose,0,.554,.061,.031)
skin('Front splitter',carbon,[[nose(x,z,d) for z,d in [(.159,.002),(.161,.04),(.13,.04),(.128,-.068)]] for x in seq(-.85,.85,42)],.005)
for x in seq(-.79,.79,15):disc('Lip screw',A,nose(x,.151,.041),.004,.005)
for s in sides:
    pts=rounded([(s*u,v) for u,v in [(.431,.618),(.492,.666),(.71,.719),(.771,.686),(.792,.503),(.624,.502),(.544,.48),(.47,.493)]])
    patch('Headlamp gasket',K,nose,pts,.011)
    trace('Headlamp seal',K,nose,pts,.019,.009,True)
    patch('Silvered reflector',A,nose,pts,.022,.023)
    for x,z,r in [(.531,.563,.073),(.681,.599,.09)]:
        def circle(k):return oval(s*x,z,k*r,.956*k*r)
        patch('Reflector well',M,nose,circle(1),.027,.023)
        trace('Reflector bezel',chrome,nose,circle(.935),.03,.006,True)
        patch('Low beam',L,nose,circle(.79),.031,.02)
        trace('Fresnel lens',A,nose,circle(.535),.035,.004,True)
        patch('Filament',white,nose,circle(.275),.038)
        for t in seq(0,2*pi,16):
            trace('Reflector flute',chrome,nose,[(s*x+r*k*cos(t),z+r*k*sin(t)) for k in [.51,.895]],.04,.002)
    patch('Indicator',H,nose,[(s*.541,.648),(s*.644,.678),(s*.584,.618)],.043)
    patch('Clear headlamp cover',clear,nose,pts,.05,.024)
    sticker('STI',white,nose,s*.604,.295,.13,.051,.023,.24)
    sticker('PIRELLI',vinyl,nose,s*.72,.417,.146,.039,.028)
    sticker('MOTUL',vinyl,nose,s*.472,.424,.129,.031,.023)
    patch('Corner vent',K,nose,[(s*.764,.206),(s*.829,.201),(s*.836,.372),(s*.787,.368)],.022)
    for z in [.23,.278,.324]:trace('Canard',lacquer,nose,[(s*.76,z-.012),(s*.839,z)],.029,.008)
    def flank(y,z,d=0):return (s*(width(y,z)+d),y,z)
    patch('Lens return',A,flank,[(1.916,.691),(1.84,.679),(1.801,.629),(1.785,.51),(1.916,.506)],.009)
    skin('Lens corner',A,[[nose(-s*.751,z,.023),flank(1.916,z,.009)] for z in seq(.51,.682,10)],.002)
    trace('Corner seal',K,flank,[(1.916,.695),(1.84,.679),(1.801,.629),(1.785,.51),(1.916,.506)],.012,.004)
    for y in seq(1.813,1.906,9):trace('Light flute',L,flank,[(y,.522),(y,.621+(y-1.812)*.53)],.013,.002)
    trace('Bumper moulding',seam,flank,[(y,.49) for y in seq(1.662,1.916,9)],.009,.004)
sticker('STI Performance',white,nose,0,.417,.429,.032,.018,.23)
sticker('prodrive',white,nose,0,.194,.31,.033,.019)
def hood(x,y,d=0):return (-x,-y,crown(-y,x)+d)
sticker('SUBARU',vinyl,hood,0,-1.799,.569,.094,.015)
sticker('WORLD RALLY TEAM',vinyl,hood,0,-1.887,.566,.042,.016)
for s in sides:
    trace('Hood gap',seam,hood,[(s*interp(y,[(.828,.718),(1.47,.692),(1.905,.663)]),-y) for y in seq(.838,1.915,21)],.006,.003)
    x=s*.581
    for r,d,m in [(.037,.01,K),(.027,.013,chrome),(.013,.016,M)]:patch('Bonnet pin',m,hood,oval(x,-1.739,r,r),d)
    trace('R clip',A,hood,[(x,-1.739),(x+.063*s,-1.762)],.022,.003)
    sticker('STI',white,hood,s*.563,-1.099,.14,.069,.012,.16)
patch('Bonnet exhaust',K,hood,rounded([(-.417,-1.624),(.417,-1.624),(.354,-1.435),(-.354,-1.435)]),.012,.03)
for i in range(7):trace('Extractor fin',M,hood,[(x,-1.614+.025*i) for x in seq(-.358,.358,24)],.013,.002)
skin('Ram air scoop',paint,[[(x,y,crown(y,x)+h*interp(abs(x),[(0,1),(.26,.967),(.299,.858),(.326,.361),(.342,0)])) for x in seq(-.342,.342,28)] for y,h in [(.923,.004),(1.053,.047),(1.264,.098),(1.396,.101),(1.419,.087)]],.008)
patch('Scoop mouth',K,lambda x,z,d:(x,1.417,crown(1.417,x)+z),rounded([(-.31,.003),(.31,.003),(.285,.084),(-.285,.084)]),.003)
def rally(x,y,d):
    return (-x,-y,crown(-y,x)+interp(-y,[(.923,.004),(1.053,.047),(1.264,.098),(1.396,.101)])+d)
patch('Rally plate',sky,rally,rounded(rect(0,-1.276,.407,.15)),.009)
sticker('SWEDISH RALLY',vinyl,rally,0,-1.276,.354,.053,.019)
sticker('5',white,rally,0,-1.33,.034,.034,.021)
group('Tail lamps and boot')
for s in sides:
    pts=rounded([(s*x,z) for x,z in [(.43,.612),(.514,.816),(.763,.866),(.799,.823),(.804,.649),(.753,.61)]])
    patch('Tail lamp',J,tail,pts,.016,.027)
    trace('Tail lamp surround',seam,tail,pts,.019,.006,True)
    patch('Reverse lamp',L,tail,rounded([(s*x,z) for x,z in [(.514,.757),(.559,.798),(.753,.849),(.779,.764)]]),.024,.02)
    patch('Amber indicator',H,tail,oval(s*.707,.795,.039,.029),.031)
    for a in [.059,.048,.036]:trace('Tail lens prisms',R,tail,oval(s*.535,.68,a,a),.026,.004,True)
    def flank(y,z,d=0):return (s*(width(y,z)+d),y,z)
    patch('Tail lamp return',J,flank,rounded([(-2.024,.859),(-1.785,.843),(-1.845,.671),(-2.024,.615)]),.009)
    patch('Reverse lamp return',L,flank,[(-2.024,.827),(-1.891,.807),(-1.943,.726),(-2.024,.733)],.016)
    skin('Tail lens corner',J,[[tail(s*.772,z,.019),flank(-2.024,z,.009)] for z in seq(.646,.842,11)],.002)
    skin('Indicator corner',L,[[tail(s*.758,z,.024),flank(-2.024,z,.016)] for z in seq(.756,.826,5)],.002)
    trace('Rear panel gap',seam,flank,[(y,.594) for y in seq(-2.025,-1.555,14)],.009,.003)
    sticker('PIRELLI',vinyl,tail,s*.532,.456,.291,.064,.021)
    for r,m,d in [(.03,K,.011),(.024,A,.015),(.016,M,.018)]:patch('Boot latch',m,tail,oval(.388*s,.61,r,r),d)
    trace('Latch pin',A,tail,[(.333*s,.609),(.412*s,.61)],.021,.004)
patch('Plate surround',seam,tail,rounded(rect(0,.419,.611,.172)),.015)
patch('Registration plate',gold,tail,rounded(rect(0,.419,.555,.124)),.023)
sticker('WT53 SRT',K,tail,0,.419,.488,.077,.032)
sticker('www.subaru.se',vinyl,tail,0,.534,.34,.026,.016)
sticker('prodrive',white,tail,0,.325,.215,.022,.024)
trace('Boot shut',seam,tail,[(x,.584) for x in seq(-.431,.431,22)],.008,.004)
patch('Comet',vinyl,tail,[(-.014,.632),(-.179,.638),(-.282,.666),(-.328,.71),(-.312,.755),(-.22,.801),(-.104,.837),(.099,.873),(.327,.893),(.089,.861),(-.07,.821),(-.188,.768),(-.208,.723),(-.177,.681),(-.109,.653)],.011)
for j in range(2):patch('Trail',vinyl,tail,[(-.012+j*.112,.806-j*.04),(.049+j*.084,.785-j*.035),(.308,.873-j*.023),(.131+j*.06,.847-j*.026)],.013)
constellation(tail,.009,.731,.314,.215,.014)
sticker('SUBARU',vinyl,tail,.112,.649,.273,.031,.014)
disc('Exhaust tip',M,(.598,-2.14,.292),.061,.193)
disc('Exhaust bore',K,(.598,-2.239,.292),.049,.012)
ring('Rolled rim',A,(.598,-2.238,.292),.056,.004)
group('Five channel rear wing')
for z,y,w,m in [(1.025,-2.032,.707,carbon),(1.259,-2.139,.675,carbon)]:
    skin('Aerofoil',m,[[(x,y+dy,z+dz+.028*(x/w)**2) for dy,dz in [(.164,.006),(.149,.015),(.068,.022),(-.048,.024),(-.128,.036),(-.128,.018),(.064,-.004),(.16,.002)]] for x in seq(-w,w,28)],.005)
    skin('Trailing edge',paint,[[(x,y-.129,z+.028*(x/w)**2+v) for v in [-.003,.039]] for x in seq(-w,w,26)],.008)
for x in [-.699,-.423,-.141,.141,.423,.699]:
    h=.028*(x/.699)**2
    pts=[(-1.873,1.031),(-1.946,1.117),(-2.005,1.261),(-2.261,1.295),(-2.163,1.043)]
    sheet('Vertical fence',paint if abs(x)>.68 else carbon,[(x,y,z+h) for y,z in pts],.012)
for s in sides:
    box('Pylon',lacquer,(s*.562,-1.95,.993),(.106,.162,.116),.021)
    def endplate(u,z,d=0):return (s*(.709+d),u*s,z)
    patch('Tribute plate',K,endplate,rect(-2.08*s,1.191,.177,.097),.002)
    sticker('Till minne',white,endplate,-2.08*s,1.211,.123,.021,.005)
    sticker('om Remi',white,endplate,-2.08*s,1.177,.114,.021,.005)
sticker('STI Performance',white,lambda x,z,d:(x,-2.168,z),0,1.048,.437,.028,.004,.19)
complete('wrx',front,rear,.768,.337,15)
