"""Chassis, cockpit assembly and rally running gear. Coordinates in metres."""
from cabin import *

def cabin_module(name):
    with b.data.libraries.load(str(out/(name+'-cockpit.blend')),link=False) as (source,dest):
        dest.collections=[n for n in source.collections if n!='Studio']
    for collection in dest.collections:
        scene.collection.children.link(collection)
        groups[collection]=V((0,0,0))
        for control in list(collection.objects):
            # The standalone cockpit has proxy trim. The assembled car has its own A-posts and roof.
            if control.name.startswith(('Roof lining','A pillar trim')):
                b.data.objects.remove(control,do_unlink=True)
                continue
            if name=='impreza' and control.name.startswith(('Door card','Door fastener','Window seal','Door recess','Latch','Energy absorbing foam','Front leg','Upper rail')):
                control.location.x*=.945
                if control.name.startswith('Upper rail'):control.scale.z*=.945
                if control.name.startswith(('Energy absorbing foam','Upper rail')):control.location.z-=.022
            if control.type!='EMPTY':continue
            groups[collection]=control.location.copy()
            for o in list(control.children):
                o.parent=None
                o.matrix_parent_inverse=Matrix.Identity(4)
            b.data.objects.remove(control,do_unlink=True)

def seats(name,dx):
    group('Buckets')
    web=material('Competition harness','c51622' if name!='impreza' else '165092',.78)
    for s in sides:
        x=abs(dx)*s
        box('Composite seat back',B,(x,-.405,.735),(.452,.097,.793),.046,(.16,0,0))
        box('Head restraint',K,(x,-.469,1.078),(.298,.135,.29),.058,(.1,0,0))
        box('Seat base',T,(x,-.08,.354),(.448,.532,.132),.054)
        box('Back padding',D,(x,-.343,.70),(.35,.114,.59),.041,(.16,0,0))
        text('sparco' if name=='wrx' else 'RECARO',W,(x,-.54,1.121),.047,0,.13,.1)
        for t in sides:
            box('Bolster',K,(x+t*.203,-.231,.636),(.093,.263,.523),.041,(.21,0,0))
            box('Thigh support',B,(x+t*.19,.01,.439),(.073,.329,.135),.035)
            box('Shoulder shell',T,(x+t*.177,-.365,.938),(.17,.198,.157),.054)
            box('Harness slot',M,(x+t*.082,-.427,.982),(.092,.149,.046),.017)
            u=x+t*.081
            for a,c in [((u,-1.035,.83),(u,-.345,.98)),((u,-.345,.98),(u,-.233,.637)),((u,-.233,.637),(x+t*.041,-.081,.429))]:
                d=V(c)-V(a)
                box('Shoulder webbing',web,(V(a)+V(c))/2,(.053,.006,d.length),.002,(-math.atan2(d.y,d.z),0,0))
            box('Belt adjuster',A,(u,-.259,.738),(.064,.021,.051),.006,(.32,0,0))
        disc('Buckle',R,(x,-.094,.438),.034,.024,Z)
    group('Rear cell')
    cage=material('Rear cage enamel',{'impreza':'164fa2','wrx':'124592','evo':'eae8df'}[name],.39,.24)
    beam('Harness bar',cage,(-.664,-1.035,.83),(.664,-1.035,.83),.022)
    beam('Main hoop',cage,(-.55,-.62,1.354),(.55,-.62,1.354),.023)
    for s in sides:
        path('Main hoop',cage,[(.67*s,-.62,.26),(.64*s,-.62,1.22),(.55*s,-.62,1.354)],.023)
        beam('Rear stay',cage,(.55*s,-.62,1.354),(.628*s,-1.401,.591),.022)
        beam('Rear diagonal',cage,(.57*s,-.62,1.29),(-.58*s,-1.219,.55),.021)
    box('Parcel shelf',K,(0,-1.34,.795),(1.485,.425,.078),.026)
    box('Rear bulkhead',B,(0,-1.447,.548),(1.48,.06,.47),.02)

def running_gear(name,fy,ry,track,r,n):
    rubber=material('Competition tyre','18181b',.88)
    tread=material('Tread blocks','222224',.81)
    alloy=material('Cast alloy','f1eee6' if name=='evo' else 'd2a151',.31,.48)
    rotor=material('Iron rotor','707278',.45,.68)
    caliper=material('Caliper','94724e',.4,.51)
    lip=.213 if name=='impreza' else .239 if name=='wrx' else .221
    width=.106 if name=='impreza' else .114
    group('Undertray')
    box('Floor',K,(0,.02,.212),(1.37,3.83,.082),.03)
    for y in (fy,ry):
        beam('Axle',K,(-track,y,r),(track,y,r),.039)
        for s in sides:
            box('Brake caliper',caliper,(s*(track+.041),y-.132,r+.025),(.048,.062,.157),.018,(.17,0,0))
    for s in sides:
        for y in (fy,ry):
            p=V((s*track,y,r))
            group('Tire'+('F' if y>0 else 'R')+('L' if s<0 else 'R'),p)
            def ax(u):return p+s*u*X
            profile=[(-width+.018,lip-.012),(-width,lip+.007),(-width,r-.041),(-width+.009,r-.016),(-width+.021,r-.006),(width-.021,r-.006),(width-.009,r-.016),(width,r-.041),(width,lip+.007),(width-.018,lip-.012)]
            rows=[]
            for i in range(73):
                a=2*pi*i/72;v=V((0,cos(a),sin(a)))
                rows.append([p+u*X+q*v for u,q in profile])
            tyre=band('Rounded carcass',rubber,rows)
            tyre.data.flip_normals()
            for f in tyre.data.polygons:f.use_smooth=True
            ring('Shoulder moulding',tread,ax(width),r-.05,.0024,X,64,5)
            ring('Bead protector',rubber,ax(width),lip+.012,.006,X,64,6)
            # Four staggered courses of directional tread blocks, built as one mesh.
            vertices=[];faces=[]
            for j in range(56):
                for k in range(4):
                    a=2*pi*(j+.3*(k%2))/56
                    v=V((0,cos(a),sin(a)));w=X.cross(v)
                    center=p+v*(r-.004)+X*((k-1.5)*(width-.016)/2)
                    idx=len(vertices)
                    for h in [-.005,.004]:
                        for u,t in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                            vertices.append(center+v*h+X*(u*(width-.022)/4)+w*(t*.014+u*(.004 if k<2 else -.004)))
                    for face in [(7,6,5,4),(4,5,1,0),(5,6,2,1),(6,7,3,2),(7,4,0,3)]:
                        faces.append(tuple(idx+i for i in face))
            mesh('Directional tread',tread,vertices,faces)
            disc('Barrel',K,ax(-.035),lip,.095,X,56)
            disc('Brake disc',rotor,ax(.019),lip*.757,.026,X,56)
            for radius in [.105,.121,.136]:
                ring('Rotor machining',M,ax(.033),radius,.001,X,48,4)
            ring('Wheel well',alloy,ax(width-.032),lip-.013,.012,X,64,8)
            ring('Rim flange',alloy,ax(width-.004),lip-.005,.009,X,72,8)
            ring('Lip',alloy,ax(width+.003),lip,.003,X,72,6)
            disc('Hub',alloy,ax(.062),.08 if name=='impreza' else .067,.055,X,36)
            disc('Centre bore',K,ax(.092),.033,.009,X,28)
            disc('Axle nut',M,ax(.099),.019,.012,X,6)
            if name=='impreza':ring('Spoke brace',alloy,ax(.088),.15,.006,X,60,6)
            for j in range(n):
                a=j*2*pi/n
                v=V((0,cos(a),sin(a)));w=X.cross(v)
                span=.029 if n<=7 else .013 if n<=12 else .009
                verts=[]
                for depth in (-.023,.002):
                    for radius,t,offset in [(.05,-1,.081),(.127,-.78,.103),(lip,-.61,width-.008),(lip,.61,width-.008),(.127,.78,.103),(.05,1,.081)]:
                        verts.append(ax(offset+depth)+v*radius+w*(t*span))
                f=[tuple(reversed(range(6))),tuple(range(6,12))]+[(i,(i+1)%6,(i+1)%6+6,i+6) for i in range(6)]
                if s<0:f=[tuple(reversed(q)) for q in f]
                mesh('Tapered spoke',alloy,verts,f,bevel=.002)
            for j in range(5):
                a=j*2*pi/5;v=V((0,cos(a),sin(a)))
                disc('Lug recess',K,ax(.092)+v*.048,.013,.006,X,12)
                disc('Stud',A,ax(.098)+v*.048,.008,.012,X,6)
            for j in range(2):
                a=pi*j
                o=text('PIRELLI' if name!='evo' else 'MICHELIN',M,ax(width+.001)+Z*((r+lip)*.5*cos(a)),.023,s*pi/2)
                o.rotation_euler=(Matrix.Rotation(a,4,'X')@o.rotation_euler.to_matrix().to_4x4()).to_euler()

def complete(name,frontY,rearY,halfTrack,tireRadius,rimSpokes):
    dx={'impreza':-.37,'wrx':-.405,'evo':-.384}[name]
    # Set the glass tint once for all pane meshes, including quarter lights.
    G.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.38
    running_gear(name,frontY,rearY,halfTrack,tireRadius,rimSpokes)
    seats(name,dx)
    cabin_module(name)
    finish(name,dx,vehicle=True)
