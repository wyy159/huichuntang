"""Blender source for the spring clinic. Design coordinates are x, height and streetward z."""
import bpy, bmesh, json, random, math, sys
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi, tau
from random import uniform as rand, choice
here=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
random.seed(604)
materials={}
def group(name):
    global room
    room=bpy.data.collections.new(name)
    scene.collection.children.link(room)
def point(x,y,z): return Vector((x,-z,y))
def shape(name,c,p,v,f,smooth=False):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(v,[],f); mesh.update()
    if smooth:
        for poly in mesh.polygons: poly.use_smooth=True
    if c not in materials:
        mat=bpy.data.materials.new(c)
        mat.diffuse_color=tuple((k/255)**2.2 for k in bytes.fromhex(c[:6]))+(1,)
        materials[c]=mat
    mesh.materials.append(materials[c])
    o=bpy.data.objects.new(name,mesh); room.objects.link(o); o.location=point(*p)
    return o
def block(name,c,x,y,z,w,h,d,b=.012,angle=0):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts[:])
    if b: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(b,.42*min(w,h,d)),segments=2 if b>.039 else 1,affect='EDGES')
    bm.verts.index_update()
    o=shape(name,c,(x,y,z),[q.co[:] for q in bm.verts],[[q.index for q in t.verts] for t in bm.faces])
    bm.free();o.rotation_euler.z=angle
    return o
def turn(name,c,x,y,z,rows,n=16,aspect=1):
    v=[(r*cos(tau*i/n),aspect*r*sin(tau*i/n),h) for h,r in rows for i in range(n)]
    f=[(k+i,k+(i+1)%n,k+n+(i+1)%n,k+n+i) for k in range(0,len(v)-n,n) for i in range(n)]
    f.extend([tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))])
    o=shape(name,c,(x,y,z),v,f,True)
    for poly in o.data.polygons[-2:]:poly.use_smooth=False
    return o
def egg(name,c,x,y,z,w,h,d,n=10):
    return turn(name,c,x,y,z,[(h*sin(i*pi/6),max(.002,w*cos(i*pi/6))) for i in range(-3,4)],n,d/w)
def rod(name,c,a,b,r,r2=None,n=8):
    u=point(*a);v=point(*b);L=(v-u).length
    o=turn(name,c,*a,[(0,r),(L,r if r2==None else r2)],n)
    o.rotation_euler=(v-u).to_track_quat('Z','Y').to_euler()
    return o
def arc(name,c,pts,r,n=6):
    # Parallel bands on either side of the bend.
    v=[];f=[];ps=[point(*p) for p in pts]
    up=Vector((0,1,0))
    for j,p in enumerate(ps):
        tangent=(ps[min(len(ps)-1,j+1)]-ps[max(j-1,0)]).normalized()
        side=tangent.cross(up).normalized()
        if side.length<.001:side=Vector((1,0,0))
        up=side.cross(tangent).normalized()
        for i in range(n):
            v.append(p+r*(cos(tau*i/n)*side+sin(tau*i/n)*up))
            if j:
                k=j*n+i;t=j*n+(i+1)%n
                f.append((k-n,k,t,t-n))
    return shape(name,c,(0,0,0),v,f,True)
def label(txt,x,y,z,w,h,c='482f28'):
    # The brush lettering is painted into the UV map at export time.
    o=block('字 · '+txt,c,x,y,z,w,h,.002,0)
    o['lettering']=txt
    return o
wood='a66040w'; teak='bd7752w'; light='d69560w'; trim='743d2cw'; dark='4e2c2aw'; edge='613226w'
silk='f9edcf'; straw='e6bd7cw'; gold='dca456m'; ink='32333a'; clay='bd4830'; leaf='508674'
glaze='598f82m'; blue='435a71'; wall='f8e7c3'; green='315d52'; black='382b2b'
def pot(x,y,z,r,c=glaze,lid=True):
    turn('瓷罐',c,x,y,z,[(a*r,b*r) for a,b in [(0,.67),(.17,.74),(.32,.85),(.91,1),(1.32,.93),(1.54,.64),(1.79,.61),(1.86,.73)]])
    turn('罐口',trim,x,y+1.8*r,z,[(0,.7*r),(.09*r,.71*r)],14)
    if lid:
        turn('布封',clay if c!=clay else teal,x,y+1.8*r,z,[(0,.8*r),(.18*r,.88*r),(.33*r,.64*r),(.37*r,.21*r)],10)
        turn('扎绳',straw,x,y+2*r,z,[(0,.86*r),(.055*r,.83*r)],10)
        block('罐签',silk,x,y+r,z+r,.77*r,.92*r,.012,.003)
        label('药',x,y+r,z+r+.009,.58*r,.64*r,clay)
def tray(x,y,z,r):
    turn('竹匾',straw,x,y,z,[(0,.86*r),(.06,r),(.1,r),(.105,.93*r),(.04,.87*r)],16)
    for j in range(20):
        t=j*2.4;f=(j/23)**.5*r*.84
        egg('药材',choice(['8d4e32','c97d31','eaa442','b96535']),x+f*cos(t),y+.087-.04*f/r,z+f*sin(t),.057,.032,.035,6).rotation_euler.z=t
def books(x,y,z,w=.48,n=3):
    for j in range(n):
        u=x+.026*j;a=.09*sin(j*5)
        for h,t,c in [(.009,.018,ink),(.05,.072,'ffedc7'),(.091,.015,[blue,teal,blue][j%3])]:
            block('医书',c,u,y+h,z,w,t,w*.68,.009,a)
        block('书签',silk,u+w*.28,y+.101,z,.09,.006,w*.47,0,a)
        block('书脊',straw,u-w*.38,y+.102,z,.016,.006,w*.67,0,a)
        y+=.102
teal='316965'
def bloom(x,y,z,r,color):
    for i in range(5):
        t=i*tau/5
        egg('梅瓣',color,x+r*.65*sin(t),y+r*.67*cos(t),z+.51*r*cos(t),.45*r,.44*r,.37*r,6)
    egg('花蕊','ffcc6d',x,y+.008,z+.012,r*.39,r*.34,r*.38,6)
def plant(x,y,z,r,c=glaze):
    pot(x,y,z,r,c,False)
    h=y+1.8*r
    for i in range(16):
        a=i*2.4;d=(.8+.8*rand(0,1))*r;u=sin(a);v=cos(a);l=r*rand(1.3,2.9)
        pts=[(x,h,z),(x+.42*d*u,h+.74*l,z+.42*d*v),(x+d*u,h+l,z+d*v),(x+d*1.22*u,h+.89*l,z+d*1.22*v)]
        sides=[(pts[1][0]+s*v*r*.37,pts[1][1]-.2*r,pts[1][2]-s*u*r*.37) for s in [-1,1]]
        shape('兰叶',choice(['538751','8fa94b','4f885a','79aa56','35745b']),(0,0,0),[point(*p) for p in pts+sides],[(0,1,4),(0,5,1),(4,1,2),(5,2,1),(4,2,3),(5,3,2)])
    for i in range(3):
        u=x+r*rand(-1.12,1.12);v=z+r*rand(-.62,.62);b=h+r*rand(2.01,3.3)
        rod('花梗',green,(x,h,z),(u,b,v),r*.039)
        bloom(u,b,v,r*.39,choice(['ff9b74','fff0bd','ffb7a3']))
group('一 · 百子柜')
block('柜身',dark,-4,1.18,-3.65,3.31,2.19,.935,.041)
for y,w,h,c in [(.092,3.45,.184,trim),(.205,3.37,.064,teak),(2.24,3.39,.102,trim),(2.315,3.49,.072,teak),(2.385,3.55,.085,wood)]:
    block('柜边',c,-4,y,-3.597,w,h,1.11,.021)
for s in [-1,1]:
    block('柜柱',wood,-4+1.579*s,1.2,-3.14,.109,1.97,.19)
for j in range(5):
    for i in range(6):
        x=-4+(i-2.5)*.503;y=.432+.386*j
        open=(j,i) in [(3,1),(1,4)]
        z=-3.038+(.15 if open else 0)
        block('药屉',choice(['a96344w','a25c3ew','ab6846w','a96645w']),x,y,z-.14,.48,.36,.28,.017)
        block('纸签', 'f5d9a4',x,y+.058,z+.008,.281,.131,.013,.002)
        label(('白芍','苍术','茯苓','陈皮','黄芪','甘草','细辛','白术','生姜','当归','红枣','山药')[(i+5*j)%12],x,y+.058,z+.018,.228,.102)
        rod('铜扣',gold,(x,y-.063,z),(x,y-.063,z+.05),.032,n=9)
        arc('拉环','bd8642m',[(x+.055*cos(t*tau/9),y-.101+.05*sin(t*tau/9),z+.049) for t in range(10)],.012,5)
for j in range(4):block('横档',trim,-4,.625+j*.386,-3.061,3.06,.033,.107,.008)
for x,c,r in [(-5.32,glaze,.176),(-4.92,silk,.15),(-3.13,teal,.166),(-2.77,silk,.149)]:pot(x,2.43,-3.6,r,c)
books(-4.4,2.43,-3.64,.46,2)
tray(-3.78,2.43,-3.39,.255)
group('二 · 问诊')
for x in [-4.08,-1.92]:
    for z in [-.406,.406]:
        block('方腿',trim,x,.382,z,.127,.755,.127,.019)
        block('马蹄足',wood,x,.081,z,.171,.154,.171,.025)
        block('抱肩',wood,x,.516,z,.176,.107,.172)
    block('侧枨',wood,x,.214,0,.083,.063,.828)
block('牙板',edge,-3,.686,0,2.354,.241,.978)
block('木案',wood,-3,.832,0,2.557,.137,1.142,.032)
block('案面',teak,-3,.903,0,2.402,.019,1.004,.012)
for i in [-1,0,1]:
    x=-3+i*.735
    block('抽屉',wood,x,.675,.495,.707,.159,.053,.015)
    rod('拉手',gold,(x,.69,.514),(x,.69,.564),.039)
block('垫毡','32645e',-3,.923,0,1.133,.021,.785)
block('医方',silk,-3.04,.939,-.025,.715,.01,.534,0)
for j in range(6):
    for i in range(4+j%2):
        block('墨迹','725347',-3.29+j*.1,.945,-.21+i*.081,rand(.02,.05),.003,.046,0)
block('印',clay,-2.825,.948,.139,.075,.007,.073,0)
books(-2.2,.914,-.236,.555)
rod('笔杆',straw,(-3.498,.958,-.272),(-3.41,.961,.181),.021)
rod('笔锋',ink,(-3.41,.961,.181),(-3.38,.959,.29),.026,.002)
pot(-3.98,.914,-.285,.132,silk,False)
for i in range(5):
    rod('笔',choice([light,trim,ink]),(-3.98,1,-.285),(-3.98+rand(-.13,.127),rand(1.429,1.63),-.285+rand(-.094,.09)),.017)
turn('砚台',ink,-3.881,.917,.184,[(0,.173),(.048,.195),(.071,.151)],16,.72)
block('脉枕',teal,-2.165,.987,.237,.602,.159,.302,.066)
for s in [-1,1]:block('织带',straw,-2.165+.211*s,.99,.237,.035,.16,.31)
group('三 · 候诊')
def mat(x,z,w,d,c,border):
    block('地毯',c,x,.005,z,w,.009,d,.004)
    for s in [-1,1]:
        block('包边',border,x+s*(w/2-.079),.010,z,.028,.002,d-.14,0)
        block('包边',border,x,.010,z+s*(d/2-.08),w-.144,.002,.028,0)
        for t in [-1,1]:
            for k in [0,1]:
                block('织纹',border,x+s*(w/2-.155),.0105,z+t*(d/2-.156),.159,.002,.022,0,pi/2*k)
        for i in range(round(d*7)):
            block('流苏',border,x+s*(w/2+.042),.004,z-d/2+(i+.5)/round(d*7)*d,.089,.005,.046,0)
mat(3.19,1.485,5.035,1.884,'588980f','d4c797')
mat(-3,0,3.41,1.834,'af5541f','ebbb7c')
for x in [1.5,3.2,4.9]:
    for s in [-1,1]:
        u=x+.46*s
        for d in [1.217,1.805]:
            rod('椅脚',trim,(u+.031*s,.006,d),(u,.38,d),.047,.063)
            block('接榫',wood,u,.268,d,.137,.081,.126)
        block('脚撑',wood,u,.184,1.504,.059,.061,.635)
        rod('靠柱',wood,(u,.373,1.235),(u,1.06,1.149),.059)
        arc('扶手',wood,[(u,.699,1.194),(u,.682,1.567),(u,.624,1.746)],.041)
        rod('扶柱',trim,(u,.423,1.716),(u,.637,1.716),.029)
    block('托板',trim,x,.335,1.5,1.07,.113,.69)
    block('椅面',wood,x,.418,1.5,1.193,.095,.775,.032)
    block('藤编', 'f5d8a0f',x,.481,1.539,.914,.066,.546,.043)
    block('靠背板',teak,x,.76,1.173,.253,.55,.078,.038).rotation_euler.x=-.14
    arc('搭脑',wood,[(x+t*.574,1.028+.076*t*t,1.118+.137*t*t) for t in [i/6 for i in range(-6,7)]],.069,10)
for x in [2.35,4.05]:
    for i in [-1,1]:
        for j in [-1,1]:
            block('茶几腿',trim,x+.138*i,.29,1.45+j*.24,.043,.58,.043)
    block('茶几',wood,x,.611,1.451,.464,.069,.698)
    turn('托盘',edge,x,.649,1.433,[(0,.135),(.026,.165)],12)
    turn('茶碗',silk,x,.675,1.433,[(0,.059),(.053,.079),(.112,.11)],12)
    turn('茶水','986232',x,.788,1.433,[(0,.096),(.002,.095)],12)
group('四 · 煎药')
slate='627573'; rust='a74f37'; bronze='ad7945m'
for y,w,h,d,c in [(.075,1.73,.15,1.44,slate),(.418,1.568,.594,1.275,rust),(.75,1.701,.17,1.438,'8c8b79')]:
    block('炉座',c,3.8,y,-3.31,w,h,d,.049)
for j in [0,1,2]:
    block('炉砖','814434',3.8,.241+.17*j,-3.306,1.587,.018,1.285,0)
arcPoints=[(3.363,.157,-2.632)]+[(3.8-.437*cos(i*pi/16),.334+.3*sin(i*pi/16),-2.632) for i in range(17)]+[(4.237,.157,-2.632)]
shape('炉膛','432629',(0,0,0),[point(*p) for p in arcPoints],[tuple(range(len(arcPoints)))])
arc('炉门',edge,arcPoints,.055,8)
arc('铜边',bronze,[(x,y,z+.045) for x,y,z in arcPoints],.015)
for i in range(6):egg('炭火',choice(['bb4924','fb7725','f39b42']),3.45+i*.142,.213,-2.584,.093,rand(.06,.104),.067)
turn('炉圈',ink,3.8,.829,-3.3,[(0,.635),(.069,.597),(.092,.493)],24)
turn('药罐','356e69m',3.8,.899,-3.3,[(0,.405),(.085,.501),(.26,.582),(.384,.565),(.516,.47),(.558,.391),(.607,.481),(.659,.476)],32)
for h,r in [(1.233,.581),(1.499,.486)]:
    turn('釉口',straw,3.8,h,-3.3,[(0,r),(.033,r-.002)],32)
turn('盖碗','477e73m',3.8,1.557,-3.3,[(0,.471),(.04,.406),(.11,.242),(.141,.084)],24)
turn('盖钮',bronze,3.8,1.685,-3.3,[(0,.096),(.058,.062),(.093,.128),(.136,.079)],16)
for s in [-1,1]:
    arc('提耳',trim,[(3.8+s*u,h,-3.3) for u,h in [(.503,1.173),(.69,1.187),(.805,1.373),(.731,1.473),(.413,1.421)]],.051,8)
    rod('竹把',straw,(3.8+s*.716,1.471,-3.3),(3.8+s*.574,1.448,-3.3),.06)
for u in [2.55,4.97]:
    for i in [-1,1]:
        for j in [-1,1]:
            block('案脚',trim,u+.276*i,.32,-3.23+.256*j,.074,.681,.074)
    block('备药',wood,u,.642,-3.23,.771,.142,.719)
    block('案面',teak,u,.723,-3.23,.822,.05,.754)
tray(2.55,.752,-3.23,.335)
turn('茶托',dark,4.97,.749,-3.23,[(0,.249),(.004,.265)],24)
group('五 · 四时堂')
block('粉墙',wall,0,1.57,-4.451,14.357,3.14,.231)
block('裙板',wood,0,.336,-4.261,14.248,.746,.146)
for y in [.088,.758,2.811,3.038]:
    block('横梁',trim,0,y,-4.159,14.22,.123,.177)
for x in [-6.96,-2.035,1.91,6.968]:
    turn('石础','837972',x,0,-4.093,[(0,.248),(.17,.235),(.221,.192),(.293,.173)])
    turn('楹柱','974930w',x,.275,-4.093,[(0,.165),(2.683,.133),(2.839,.211)])
    for y in [.32,2.695]:turn('套环',gold,x,y,-4.093,[(0,.165),(.042,.164)])
for x in [-1.358,1.219,2.97,4.572,6.05]:
    w=1.286 if x<2 else 1.405
    block('窗框',trim,x,1.792,-4.209,w,1.868,.137)
    block('透光纸','ffe8afl',x,1.79,-4.13,w-.149,1.707,.038)
    block('窗台',wood,x,.884,-4.064,w+.074,.126,.296)
    for s in [-1,1]:
        for u in [.26,.35]:
            block('窗棂',wood,x+s*w*u,1.79,-4.077,.029,1.745,.044,0)
        for v in [.565,.681]:
            block('窗棂',wood,x,1.79+s*v,-4.071,w-.068,.033,.047,0)
        for t in [-1,1]:
            rod('菱格',wood,(x,1.79+s*.361,-4.074),(x+t*.26*w,1.79,-4.074),.02)
        block('花心',trim,x,1.79,-4.05,.105,.105,.039).rotation_euler.y=pi/4
for y in [.78,2.727]:
    rod('轴',edge,(-.71,y,-3.979),(.58,y,-3.979),.048)
block('中堂',green,-.07,1.746,-4.008,1.063,1.937,.093)
block('绫',silk,-.07,1.746,-3.95,.879,1.726,.027)
for i,c in enumerate('回春堂'):label(c,-.074,2.28-i*.525,-3.926,.526,.493,black)
block('落款',clay,.222,1.073,-3.923,.11,.151,.008)
for x in [-1.953,1.812,-6.788,6.69]:
    z=-3.649
    rod('吊绳',trim,(x,2.635,z),(x,3.019,z),.016)
    turn('宫灯','e84926l',x,2.211,z,[(-.398,.172),(-.339,.238),(-.153,.303),(.138,.303),(.327,.249),(.388,.171)],16)
    for y in [1.794,2.596]:
        turn('灯口',dark,x,y,z,[(0,.184),(.046,.169)])
        turn('灯缘',gold,x,y+.045,z,[(0,.173),(.024,.169)])
    for i in range(10):
        a=tau*i/10
        pts=[(x+r*cos(a),2.211+h,z+r*sin(a)) for h,r in [(-.39,.17),(-.335,.242),(-.15,.309),(.15,.309),(.327,.252),(.38,.175)]]
        arc('灯筋','f49047',pts,.009,4)
    turn('流苏',clay,x,1.409,z,[(0,.068),(.231,.027),(.289,.034),(.389,.017)],9)
    egg('结',gold,x,1.654,z,.052,.051,.044)
for x in [-6.182,5.985]:
    plant(x,.006,-3.438,.37,'668c88m')
for x in [-1.667,1.504]:
    plant(x,.943,-3.907,.116,glaze)
for s in [-1,1]:
    x=s*6.966
    block('栏板',trim,x,.172,0,.183,.336,8.646)
    block('栏头',wood,x,.616,0,.16,.092,8.64)
    for j in range(7):
        z=-3.862+j*1.35
        block('栏柱',wood,x,.421,z,.21,.847,.219)
        block('柱帽',trim,x,.862,z,.277,.098,.28)
        if j<6:
            for i in range(1,4):block('格栅',wood,x,.45,z+i*.336,.079,.353,.075)
# Gently curved eaves with alternating channels and half-round cover tiles.
for i in range(-23,24):
    x=i*.316;b=.415*(i/23)**8
    c=choice(['426b70','49767c','46757a','41666e'])
    path=[(3.026+b,-3.623),(3.061+b,-3.849),(3.162+b*.91,-4.264),(3.42+b*.75,-4.851),(3.715+b*.6,-5.269)]
    for j in range(len(path)-1):
        y,z=path[j];v,u=path[j+1]
        a=block('板瓦',c,x,(y+v)/2,(z+u)/2,.327,.117,math.hypot(v-y,u-z)+.041,.014)
        a.rotation_euler.x=math.atan2(v-y,z-u)
    for j,(y,z) in enumerate(path[:-1]):
        v,u=path[j+1]
        rod('筒瓦','355d65',(x-.153,y+.062,z+.048),(x-.153,v+.073,u),.082,.073,10)
    rod('瓦当','3a5558',(x-.153,3.083+b,-3.532),(x-.153,3.083+b,-3.667),.095,n=12)
    block('椽',dark,x,2.933+b,-3.964,.323,.169,.492)
group('六 · 木地与庭院')
block('地台','986647',0,-.149,0,14.1,.236,8.685)
for j in range(14):
    z=-4.3+(j+.5)*8.6/14
    left=-7
    for i in range(6):
        right=min(7,left+([2.24,3.92,1.03][j%3] if i==0 else rand(3.1,4.7)))
        if right>6.48:right=7
        block('榆木板',choice(['e2b77bp','e2b277p','e2b27ap','e4b880p','e3b57cp']),(left+right)/2,-.022,z,right-left-.011,.044,8.6/14-.011,0)
        if right==7:break
        left=right
block('街面','948878',0,-.095,6.67,31,.097,4.79)
for j in range(6):
    for i in range(-9,10):
        block('青砖',choice(['b5b7a7s','b5b7ads','c3c1acs','c1bca5s','bbc0b2s']),i*1.68+(j%2)*.84,-.056,4.696+j*.784,1.667,.107,.765,.026)
block('门槛',teak,0,.028,4.279,14.09,.056,.19,.012)
mat(0,4.491,2.267,1.778,'b64a33f','f7c681')
block('草地','83ac72g',0,-.44,0,64,.586,54)
def tree(x,z,h,pink):
    col=['e99288','e78e7e','ffb89a','fbb0a1','ffcdad'] if pink else ['588d59','679957','83ae5b','8eb65c','a8c76d']
    def p(u,v,w):return(x+h*u,h*v,z+h*w)
    arc('老干',edge,[p(0,-.066,0),p(.032,.217,0),p(-.055,.412,.01),p(.029,.739,0)],.054*h)
    for i in range(7):
        a=i*2.4;u=.256*cos(a);w=.263*sin(a);v=.526+i*.068
        rod('新枝',trim,p(0,v*.64,0),p(u*.87,v-.016,w*.889),.034*h,.013*h)
        for j in range(6):
            k=rand(.099,.219)*h
            egg('花冠',col[min(4,j//2+i//3)],*p(u*.8+rand(-.11,.11),v+rand(-.043,.052)+j*.019,w*.86+rand(-.105,.105)),k,k*.64,k*.923,9)
        for j in range(6):
            k=.044*h
            egg('春芽',col[4],*p(u*.85+rand(-.21,.21),v+.16,w+rand(-.18,.18)),k,k*.65,k,6)
for s in [-1,1]:
    for i in range(6):
        x=s*rand(8.32,9.89);z=-7.8+2.21*i
        tree(x,z,rand(2.2,3.74),i in [2,5] if s<0 else i in [0,3])
    tree(8.76*s,8.15,3.7,s==1)
    for i in range(53):
        x=s*rand(7.33,10.291);z=rand(-4.516,4.227);k=rand(.157,.553)
        egg('山石',choice(['8a9581s','728976s','a6af93s','5b9255','71984d','6c9755']),x,.071,z,k,k*rand(.59,1.23),k*.823,8)
    for z in [3.28,-1.74,6.23]:
        x=7.415*s
        turn('庭灯', '8b9481s',x,-.12,z,[(0,.301),(.23,.311),(.345,.151),(.783,.117),(.88,.295),(.96,.316)],8)
        block('灯芯','ffda78l',x,1.063,z,.359,.419,.367)
        for i in [-1,1]:
            for j in [-1,1]:block('灯棂',dark,x+.181*i,1.083,z+.187*j,.044,.465,.042)
        turn('灯盖','4c6964',x,1.27,z,[(0,.411),(.086,.434),(.164,.224),(.309,.089)],8)
        egg('宝珠',gold,x,1.602,z,.066,.092,.071)
    for i in range(78):
        x=rand(5.446,8.143)*s;z=rand(-3.729,6.825)
        egg('落花',choice(['ffc3a8','faebc0','f49886']),x,.006,z,.055,.007,.023,5).rotation_euler.z=rand(0,pi)
for s in [-1,1]:
    for i in range(5):tree((i-2)*4.311,-8.31+s*1.04,rand(2.72,4.392),i%3==0)
for s in [-1,1]:
    plant(6.36*s,0,3.927,.292,glaze)
    # Street-side dispensary sign, set beside the walkway.
    x=s*1.554
    for z in [4.57,4.97]:block('立柱',trim,x,.616,z,.086,1.231,.088)
    block('灯匣',edge,x,.811,4.757,.569,.768,.48)
    block('灯面','ffe09al',x,.812,5.009,.479,.649,.02)
    label('诊' if s<0 else '药',x,.824,5.022,.394,.456,clay)
    block('灯帽',green,x,1.242,4.761,.678,.12,.575)
    block('灯脚',wood,x,.084,4.761,.652,.172,.565)
group('七 · 取景')
def camera():
    data=bpy.data.cameras.new('正交');data.type='ORTHO';data.ortho_scale=18.73
    o=bpy.data.objects.new('春日',data);room.objects.link(o)
    o.location=point(10,19,22)
    o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
    scene.camera=o
    for a in bpy.context.screen.areas:
        if a.type=='VIEW_3D':
            sp=a.spaces.active;sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
            sp.region_3d.view_perspective='CAMERA'
camera()
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(here/'Spring.blend'),compress=True)
exec((here/'export.py').read_text(encoding='utf8'))
