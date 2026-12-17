"""Orthographic portrait study. Coordinates are (image right, forward, height)."""
import bpy, math, sys
from math import sin,cos,tan,atan2,sqrt,pi,tau,exp,radians
from mathutils import Vector as V, Matrix
from pathlib import Path
here=Path(__file__).resolve().parent
out=here/'renders'
out.mkdir(exist_ok=True)
args=sys.argv[sys.argv.index('--')+1:]
height,samples=int(args[0]),int(args[1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
def linear(h):
    return tuple(((x/255+.055)/1.055)**2.4 if x>10 else x/3294.6 for x in bytes.fromhex(h))
def blend(a,b,k):
    return tuple(x+(y-x)*min(max(k,0),1) for x,y in zip(a,b))
def mat(name,h,r=.64,metal=0,spec=.21,vc=False):
    m=bpy.data.materials.new(name)
    m.diffuse_color=linear(h)+(1,)
    m.use_nodes=True
    m.roughness=r
    nt=m.node_tree
    bs=nt.nodes.get('Principled BSDF')
    for k,v in [('Base Color',m.diffuse_color),('Roughness',r),('Specular IOR Level',spec),('Metallic',metal)]:bs.inputs[k].default_value=v
    if vc:
        col=nt.nodes.new('ShaderNodeVertexColor')
        col.layer_name='Color'
        col.location=(-400,280)
        nt.links.new(col.outputs[0],bs.inputs[0])
    return m
def section(n):
    global group
    group=bpy.data.collections.new(n)
    scene.collection.children.link(group)
def P(u):return V((u[0],-u[1],u[2]))
def geo(n,m,pts,fs,colors=None,smooth=True,sub=0):
    me=bpy.data.meshes.new(n)
    me.from_pydata([P(t) for t in pts],[],fs)
    me.update()
    ob=bpy.data.objects.new(n,me)
    group.objects.link(ob)
    me.materials.append(m)
    if colors is not None:
        c=me.color_attributes.new('Color','FLOAT_COLOR','POINT')
        c.data.foreach_set('color',[v for cc in colors for v in (*cc,1)])
    for f in me.polygons:f.use_smooth=smooth


    if sub:
        mo=ob.modifiers.new('Silhouette','SUBSURF')
        mo.levels=mo.render_levels=sub
    return ob
def rings(n,m,rows,cap=True,smooth=True,sub=0,colors=None,reverse=False,wrap=True):
    count=len(rows[0])
    vs=[u for row in rows for u in row]
    fs=[]
    for j in range(len(rows)-1):
        for i in range(count if wrap else count-1):
            a=count*j+i
            b=count*j+(i+1)%count
            fs.append((a,b,b+count,a+count))
    if cap:fs.extend([tuple(reversed(range(count))),tuple(range(len(vs)-count,len(vs)))])
    if reverse:fs=[tuple(reversed(f)) for f in fs]
    return geo(n,m,vs,fs,colors,smooth,sub)
def loft(n,m,prof,N=32,sub=1,fold=0,smooth=True):
    rows=[]
    for p in prof:
        z,w,d,x,f,q=(tuple(p)+(0,0,0))[:6]
        rows.append([(x+w*sin(a)*(1+fold*q*cos(8*a)),f+d*cos(a)*(1+fold*q*cos(8*a)),z) for a in [tau*i/N for i in range(N)]])
    return rings(n,m,rows,sub=sub,smooth=smooth)
def oval(n,m,pos,s,rot=(0,0,0),N=24,sub=1):
    R=Matrix.Rotation(radians(rot[2]),3,'Z') @ Matrix.Rotation(radians(rot[1]),3,'Y') @ Matrix.Rotation(radians(rot[0]),3,'X')
    u=[]
    for j in range(N//2+1):
        a=-pi*.5+.002+j*(pi-.004)/(N//2)
        u.append([V(pos)+R@V((s[0]*cos(a)*sin(t),s[1]*cos(a)*cos(t),s[2]*sin(a))) for t in [tau*i/N for i in range(N)]])
    return rings(n,m,u,sub=sub)
def path(n,m,points,r,N=12,sub=2,axis=(0,1,0),ratio=1):
    pp=[V(p[:3]) for p in points]
    rows=[]
    for i,p in enumerate(pp):
        tan=(pp[min(len(pp)-1,i+1)]-pp[max(i-1,0)]).normalized()
        right=V(axis).cross(tan).normalized()
        front=tan.cross(right).normalized()
        w=points[i][3] if len(points[i])>3 else 1
        d=points[i][4] if len(points[i])>4 else w*ratio
        rows.append([p+r*(w*sin(a)*right+d*cos(a)*front) for a in [j*tau/N for j in range(N)]])
    return rings(n,m,rows,sub=sub)
def line(n,m,pts,r,sub=2):
    return path(n,m,pts,r,8,sub)
def sym(s,pts):return [(s*x,*p) for x,*p in pts]
def interp(prof,z,i):
    for a,b in zip(prof,prof[1:]):
        if z<=b[0]:
            t=max(0,(z-a[0])/(b[0]-a[0]))
            return a[i]*(1-t)+b[i]*t
    return prof[-1][i]
skin=mat('Apricot','ffca94')
face=mat('Peach bloom','ffca94',vc=True)
flush=mat('Terra cotta','e68060')
nose=mat('Sunrise','ffb17b')
hair=mat('Rice silk','f6f5ee')
hair2=mat('Moon silk','e1e5e6')
hair3=mat('Warm silver','b9c6c9')
hair4=mat('Juniper shadow','b1bdbe')
brow=mat('Silver brow','fff9ee')
ink=mat('Warm ink','37232b',spec=.06)
lip=mat('Cinnamon smile','933f32')
ivory=mat('Warm ivory','fff4d3')
iris=mat('Chestnut','432127',r=.43,spec=.065,vc=True)
glint=mat('Star white','fffcf2',.28)
gold=mat('Old gold','f5b947',.36,.45,.34)
lightgold=mat('Pale gold','ffdb82',.41,.29)
brass=mat('Bronze','b96126',.48,.32)
jade=mat('Kingfisher','09a68b',.28,.08,.45)
mint=mat('Celadon','76d5a9',.36)
teal=mat('Verdigris','239a85')
deep=mat('Pine','114d50')
dark=mat('Deep pine','133940')
inner=mat('Lake','14716a')
stripe=mat('Reed','72c8a1')
silk=mat('Hemp','ffe8bc')
red=mat('Vermilion','b13822')
wine=mat('Lacquer','782421')
red2=mat('Poppy','e65330')
navy=mat('Ink navy','34425b')
leather=mat('Chestnut leather','97432a')
tanleather=mat('Saddle','c87637')
sole=mat('Wood sole','66332a')
section('01  Portrait')
profile=[(1.176,.008,.008,.066),(1.187,.099,.109,.060),(1.216,.194,.194,.052),(1.255,.251,.24,.044),(1.303,.299,.27,.039),(1.375,.327,.288,.033),(1.429,.333,.295,.03),(1.52,.335,.30,.027),(1.61,.328,.293,.018),(1.681,.303,.278,.008),(1.742,.252,.238,.006),(1.805,.149,.123,.002),(1.83,.005,.005,0)]
def skin_value(z,i):
    for k,(a,b) in enumerate(zip(profile,profile[1:])):
        if z<=b[0]:
            c=profile[max(0,k-1)]
            d=profile[min(len(profile)-1,k+2)]
            h=b[0]-a[0]
            u=(z-a[0])/h
            return a[i]*(1-u)**2*(1+2*u)+b[i]*u*u*(3-2*u)+h*u*(1-u)*((1-u)*(b[i]-c[i])/(b[0]-c[0])-u*(d[i]-a[i])/(d[0]-a[0]))
    return profile[-1][i]
def front(x,z):
    w,d,f=[skin_value(z,i) for i in range(1,4)]
    return f+d*sqrt(max(0,1-(x/w)**2))
rows=[]
cc=[]
for i in range(81):
    z=1.176+.654*i/80
    w,d,f=[skin_value(z,j) for j in range(1,4)]
    row=[]
    for j in range(160):
        a=j*tau/160
        x=w*sin(a)
        row.append((x,f+d*cos(a),z))
        blush=exp(-((abs(x)-.204)/.059)**2-((z-1.414)/.033)**2)*max(0,cos(a)*1.4)
        col=blend(linear('f8b478'),linear('ffcf9e'),max(0,cos(a))**.55)
        cc.append(blend(col,linear('fa785f'),.87*blush))
    rows.append(row)
rings('Porcelain cheeks',face,rows,colors=cc,sub=1)
oval('Neck',skin,(0,0,1.193),(.108,.105,.111))
for s in [-1,1]:
    oval('Ear',skin,(s*.336,.023,1.411),(.064,.045,.079),(0,s*13,0))
    oval('Concha',flush,(s*.353,.058,1.412),(.032,.012,.046),(0,s*15,0))
    path('Ear curl',skin,sym(s,[(.37,.069,1.432,.2),(.351,.071,1.442),(.338,.074,1.409),(.352,.073,1.392,.25)]),.009)
    def draw(n,m,pts,r,off=.003,ratio=.65):
        return path(n,m,[(s*x,front(x,z)+off,z,w) for x,z,w in pts],r,ratio=ratio)
    def lens(n,m,cx,cz,rx,rz,off,th=0,paint=False):
        rows=[]
        colors=[]
        for j in range(17):
            r=.0001+.9999*j/16
            row=[]
            for i in range(64):
                a=tau*i/64
                u=r*sin(a)
                v=r*cos(a)
                x=s*cx+u*rx
                z=cz+rz*v
                row.append((x,front(x,z)+off+th*(1-r*r),z))
                if paint:
                    base=blend(linear('321f2b'),linear('b75e29'),(-v+.06)*1.37)
                    base=blend(base,linear('301c29'),max(0,(r-.80)*5))
                    base=blend(base,linear('211623'),(1-sqrt((u/.61)**2+((v-.12)/.74)**2))*12)
                    colors.append(base)
            rows.append(row)
        rings(n,m,rows,False,colors=colors if paint else None,reverse=True)
    lens('Almond',ivory,.127,1.473,.061,.055,.0017)
    lens('Tea iris',iris,.123,1.475,.047,.059,.0034,.009,True)
    for dx,dz,r in [(-.013,.024,.012),(.014,-.018,.005)]:
        x=.123*s+dx
        z=1.475+dz
        oval('Catchlight',glint,(x,front(x,z)+.011,z),(r,.004,r*1.1),(0,0,-s*21),16)
    draw('Brush lid',ink,[(.067,1.48,.12),(.077,1.511,.64),(.101,1.533,1),(.141,1.537,1.19),(.173,1.519,1.03),(.187,1.494,.83),(.201,1.49,.02)],.007,.005)
    draw('Smile crease',leather,[(.194,1.482,.01),(.207,1.48,.86),(.22,1.482,.01)],.003)
    draw('Smile crease',leather,[(.193,1.47,.04),(.205,1.465,.72),(.213,1.464,.06)],.003)
    draw('Brow shadow',hair4,[(.05,1.562,.22),(.073,1.575,.97),(.129,1.60,.96),(.176,1.598,.7),(.212,1.571,.03)],.023,.008)
    draw('Master brow',brow,[(.049,1.571,.27),(.065,1.579,.9),(.105,1.6,1.06),(.161,1.609,.8),(.197,1.596,.44),(.217,1.569,.035)],.025,.014)
    draw('Brow tip',hair,[(.06,1.577,.03),(.064,1.594,.85),(.096,1.61,.01)],.009,.014)
    for x,z,r in [(.174,1.413,.006),(.197,1.416,.004)]:
        oval('Blush dab',silk,(s*x,front(x,z)+.002,z),(r,.0014,r*.56),(0,0,-s*37),14)
oval('Nose',nose,(0,.322,1.418),(.046,.038,.036))
path('Smile',lip,[(x,front(x,z)+.002,z,w) for x,z,w in [(-.071,1.348,.18),(-.048,1.329,.95),(0,1.32,1.11),(.048,1.329,.95),(.071,1.348,.18)]],.0085)
section('02  Silver beard')
for s in [-1,1]:
    path('Moustache',hair,sym(s,[(.001,.334,1.373,.38),(.029,.346,1.382,1.1),(.071,.339,1.365,1.06),(.114,.315,1.347,.78),(.139,.295,1.343,.42),(.161,.282,1.354,.025)]),.028,ratio=.78)
    path('Whisker',hair2,sym(s,[(.019,.335,1.372,.4),(.053,.34,1.358,1.36),(.096,.32,1.342,.85),(.12,.299,1.329,.03)]),.012)
    path('Nasolabial',leather,sym(s,[(.09,.315,1.402,.02),(.098,.313,1.389,.8),(.126,.301,1.373,.02)]),.0028)
loft('Cloud goatee',hair2,[(1.061,.006,.006,.012,.315),(1.096,.055,.03,.001,.307),(1.139,.093,.059,0,.302),(1.22,.124,.07,0,.288),(1.28,.124,.047,0,.279),(1.308,.072,.018,0,.289)],32,2)
path('Central lock',hair,[(0,.303,1.303,.18),(-.013,.33,1.277,.89),(-.013,.344,1.223,1.15),(0,.35,1.152,.82),(.014,.34,1.077,.65),(.003,.316,1.027,.027)],.057,ratio=.52)
for s in [-1,1]:
    path('Side lock',hair,sym(s,[(.107,.26,1.305,.04),(.097,.295,1.281,.66),(.093,.308,1.232,.85),(.079,.324,1.166,.74),(.044,.329,1.105,.56),(.01,.319,1.051,.035)]),.049,ratio=.6)
# Hair and costume
exec(compile((here/'hair.py').read_text('utf8'),'hair.py','exec'))
exec(compile((here/'robe.py').read_text('utf8'),'robe.py','exec'))
exec(compile((here/'light.py').read_text('utf8'),'light.py','exec'))

