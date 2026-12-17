"""Build the clinic physician in Blender 4.5. X right, Y up, Z toward the viewer."""
from pathlib import Path
import bpy, math, sys
from math import cos, sin, pi, tau, radians as rad
from mathutils import Vector, Matrix, Quaternion

src = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.render.fps = 30
scene.unit_settings.system = 'NONE'
basis = Matrix(((1,0,0),(0,0,-1),(0,1,0)))
def to_bl(p):
    return basis @ Vector(p)

# The same rest joints drive the game mesh and the editable armature.
bones = {}
def joint(name, parent, head, tail):
    bones[name] = (parent, head, tail)

joint('hips',None,(0,.884,0),(0,1.065,0))
joint('spine','hips',(0,1.065,0),(0,1.43,.012))
joint('neck','spine',(0,1.43,.012),(0,1.563,.036))
joint('head','neck',(0,1.563,.036),(0,1.982,.038))
for s, side in [(-1,'R'),(1,'L')]:
    joint('thigh.'+side,'hips',(s*.117,.884,0),(s*.124,.499,.016))
    joint('shin.'+side,'thigh.'+side,(s*.124,.499,.016),(s*.124,.118,0))
    joint('foot.'+side,'shin.'+side,(s*.124,.118,0),(s*.13,.05,.204))
    joint('upper.'+side,'spine',(s*.248,1.408,0),(s*.303,1.134,0))
    joint('fore.'+side,'upper.'+side,(s*.303,1.134,0),(s*.313,.867,.026))
    joint('hand.'+side,'fore.'+side,(s*.313,.867,.026),(s*.313,.732,.04))

rig = bpy.data.objects.new('Physician',bpy.data.armatures.new('Physician'))
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for name,(parent,h,t) in bones.items():
    b=rig.data.edit_bones.new(name)
    b.head,b.tail=to_bl(h),to_bl(t)
    if parent:
        b.parent=rig.data.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
rig.data.display_type='STICK'
rig.show_in_front=False

def rgb(c):
    return [b/255 for b in bytes.fromhex(c)]
def mix(a,b,v):
    return tuple(x*(1-v)+y*v for x,y in zip(rgb(a),rgb(b)))
def limit(x):
    return max(0,min(1,x))
def blend(a,b,v):
    t=limit(v)
    return {a:1-t,b:t}
def piece(title,bind):
    global verts,faces,colors,weights,name,attach
    verts,faces,colors,weights=[],[],[],[]
    name,attach=title,bind

mat=bpy.data.materials.new('Herbal silk')
mat.use_nodes=True
nodes=mat.node_tree.nodes
dye=nodes.new('ShaderNodeVertexColor')
dye.layer_name='Dye'
shader=nodes.get('Principled BSDF')
mat.node_tree.links.new(dye.outputs['Color'],shader.inputs['Base Color'])
shader.inputs['Roughness'].default_value=.82
def finish():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    mesh.materials.append(mat)
    attr=mesh.color_attributes.new('Dye','FLOAT_COLOR','POINT')
    for i,c in enumerate(colors):
        attr.data[i].color_srgb=(*c,1)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.parent=rig
    groups={}
    for i,row in enumerate(weights):
        for joint_name,weight in row.items():
            if weight < .00001: continue
            if joint_name not in groups:
                groups[joint_name]=obj.vertex_groups.new(name=joint_name)
            groups[joint_name].add([i],weight,'REPLACE')
    obj.modifiers.new('Soft joints','ARMATURE').object=rig
    for face in mesh.polygons: face.use_smooth=True

def vertex(p,color):
    verts.append(to_bl(p))
    colors.append(rgb(color) if isinstance(color,str) else color)
    weights.append({attach:1} if isinstance(attach,str) else attach(*p))
    return len(verts)-1

def rings(grids,closed=True,caps=True):
    for lo,hi in zip(grids,grids[1:]):
        for j in range(len(lo) if closed else len(lo)-1):
            k=(j+1)%len(lo)
            faces.append((lo[j],lo[k],hi[k],hi[j]))
    if caps:
        faces.extend([tuple(reversed(grids[0])),tuple(grids[-1])])

# Elliptic garment sections specified from hem to shoulder, with optional drape.
def loft(c,rows,n=20,shape=None):
    grids=[]
    for j,row in enumerate(rows):
        y,w,d,x,z=(*row,0,0)[:5]
        ring=[]
        for i in range(n):
            a=tau*i/n
            p=(x+sin(a)*w,y,z+cos(a)*d)
            if shape: p=shape(*p,a,j)
            ring.append(vertex(p,c(*p,a,j) if callable(c) else c))
        grids.append(ring)
    rings(grids)

def oval(c,x,y,z,w,h,d,n=12,m=8):
    loft(c,[(y+h*sin(a),w*max(.015,cos(a)),d*max(.015,cos(a)),x,z)
            for a in [pi*(i/m-.5) for i in range(m+1)]],n)
def line(c,pts,r,n=8,flat=1):
    # Tapered curved lock, piping, cord or embroidery.
    grids=[]
    pts=[Vector(p) for p in pts]
    hint=Vector((0,0,1))
    for i,p in enumerate(pts):
        v=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        if abs(v.dot(hint))>.98: hint=Vector((1,0,0))
        u=v.cross(hint).normalized()
        hint=u.cross(v).normalized()
        size=r[i] if isinstance(r,list) else r
        grids.append([vertex(tuple(p+size*(sin(a)*u+cos(a)*hint*flat)),c)
                      for a in [tau*j/n for j in range(n)]])
    rings(grids)

white='fff1ce'
ink='24373d'
jade='157863'
deep='10494b'
trim='143b40'
gold='dda24b'
light='ffdb85'
skin='f5b481'
hair='d2d6ce'
silk='65b79d'
def body_weight(x,y,z):
    if y>1.48: return blend('spine','neck',(y-1.48)/.08)
    if y>.9: return blend('hips','spine',(y-.94)/.31)
    # More of each side panel follows the corresponding thigh near the hem.
    return blend('hips','thigh.'+('L' if x>0 else 'R'),(.906-y)*3.38*limit(abs(x)*6+.17))

piece('01 • Jade robe',body_weight)
def drape(x,y,z,a,j):
    f=1+.023*cos(10*a)*limit((.96-y)/.21)
    fullness=limit((.86-y)/.23)**2
    return x*f,y+(.035*abs(sin(a))**6+.016*sin(a+.4))*limit((.95-y)/.2),z*f*(1+.13*fullness)
def cloth(x,y,z,a,j):
    return mix('16645c','209579',.2+.69*limit((y-.61)/.76)+.08*cos(10*a))
loft(cloth,[(.618,.286,.202),(.646,.285,.201),(.742,.259,.19),(.889,.231,.162),
    (1.009,.194,.141),(1.104,.192,.139),(1.258,.216,.149),(1.361,.248,.143),
    (1.414,.256,.131),(1.452,.204,.123),(1.496,.107,.102)],32,drape)
loft(trim,[(.602,.287,.205),(.627,.29,.207),(.651,.288,.205)],32,drape)
loft('d3bd70',[(.627,.291,.208),(.635,.291,.208)],32,drape)
loft('da915f',[(1.427,.089,.08,0,.011),(1.54,.079,.072,0,.033),(1.663,.081,.078,0,.04)],16)
loft(white,[(1.429,.153,.124,0,.008),(1.502,.115,.103,0,.018),(1.536,.091,.09,0,.024)])
# Overlapping cross-collar follows the chest. Offset the outside lapel above the inner one.
def facing(path,width,color,offset):
    grids=[]
    for i,(x,y,z) in enumerate(path):
        a,b=path[max(0,i-1)],path[min(len(path)-1,i+1)]
        v=Vector((a[1]-b[1],b[0]-a[0])).normalized()
        grids.append([vertex((x+v.x*w,y+v.y*w,z+offset),color) for w in [-width,width]])
    rings(grids,False,False)
for s in (-1,1):
    path=[(s*.115,1.504,-.05),(s*.124,1.504,.054),(s*.109,1.474,.111),
          (s*.081,1.419,.132),(s*.035,1.343,.157),(0,1.285,.161)]
    if s==1:path.extend([(-.067,1.209,.143),(-.136,1.135,.103),(-.167,1.075,.074),(-.17,1.042,.044)])
    off=.008 if s==1 else 0
    facing(path,.042,deep,off)
    facing(path,.026,white,off+.002)
    facing([(x-s*.017,y-.009,z) for x,y,z in path],.01,'d3b172',off+.004)
for y,x,z in [(1.196,-.123,.13),(1.135,-.164,.1)]:
    line(gold,[(x-.022,y,z-.013),(x+.028,y,z+.012)],.008)
    oval(light,x+.026,y,z+.012,.013,.013,.013,8,5)
# Soft leather sash, brass clasp and small jade pendant.
loft('723731',[(.961,.206,.157),(.972,.215,.157),(1.05,.204,.153),(1.075,.196,.148)],24)
for y,w in [(.964,.216),(1.052,.206)]:
    loft(gold,[(y,w,.159),(y+.011,w-.001,.158)],24)
oval('66301f',0,1.015,.161,.069,.052,.017)
oval(gold,0,1.019,.177,.062,.045,.016)
oval('1d584f',0,1.019,.194,.034,.029,.011)
oval(silk,0,1.026,.2,.02,.017,.008)
line('823832',[(.08,1.025,.156),(.1,.881,.169),(.102,.793,.202)],.009)
oval('a5debb',.101,.878,.178,.034,.042,.019)
loft('bc4e32',[(.737,.023,.013,.105,.221),(.787,.01,.01,.101,.206),(.828,.006,.006,.099,.195)],10)
oval(light,.103,.811,.2,.016,.015,.015,8,5)
# Branch and three leaves embroidered on the lower left front.
line('86c89c',[(-.166,.687,.183),(-.126,.759,.176),(-.111,.799,.167),(-.057,.846,.162)],.005,6)
for x,y,z,dx,dy in [(-.136,.744,.182,.058,.008),(-.125,.77,.173,-.035,.069),(-.101,.808,.171,.067,.009)]:
    line('a0d39d',[(x,y,z),(x+dx*.45,y+dy*.53,z+.003),(x+dx,y+dy,z+.009)],[.002,.014,.001],6,.41)
finish()

piece('02 • Apothecary pouch','hips')
loft('90402a',[(.814,.064,.042,-.19,.12),(.834,.096,.056,-.19,.12),(.958,.087,.05,-.181,.115),(.991,.074,.046,-.179,.106)],12)
loft('bc6635',[(.886,.081,.064,-.19,.116),(.941,.096,.061,-.19,.119),(.969,.093,.054,-.184,.117),(.989,.074,.047,-.179,.107)],12)
oval(gold,-.19,.898,.181,.019,.019,.009,10,6)
for x in [-.213,-.164]:
    line('6e3322',[(x,1.04,.071),(x,.98,.139),(x,.934,.169)],.012)
finish()

for s,side in [(-1,'R'),(1,'L')]:
    def leg(x,y,z):
        return blend('thigh.'+side,'shin.'+side,(.575-y)/.15)
    piece('03 • Linen '+side,leg)
    x=.124*s
    loft('344054',[(.155,.063,.066,x),(.225,.079,.077,x),(.263,.069,.072,x),
        (.289,.09,.094,x),(.34,.087,.088,x),(.433,.089,.098,x,.009),
        (.502,.092,.102,x,.018),(.565,.094,.098,x,.01),(.67,.084,.082,.111*s),
        (.748,.068,.066,.099*s)],16)
    loft('ebdaba',[(.112,.064,.068,x),(.168,.072,.073,x),(.207,.073,.074,x),(.231,.078,.078,x)],16)
    loft('bb9a78',[(.183,.075,.076,x),(.192,.076,.077,x)],16)
    finish()
    piece('04 • Cloth shoe '+side,'foot.'+side)
    loft('392d2e',[(.007,.08,.131,x,.057),(.018,.089,.151,x,.064),(.039,.091,.153,x,.064)],18)
    loft('d9b672',[(.036,.091,.153,x,.064),(.052,.091,.154,x,.065)],18)
    loft('23373e',[(.05,.09,.152,x,.065),(.094,.087,.151,x,.065),(.116,.081,.128,x,.051),
        (.138,.078,.092,x,.008),(.163,.072,.073,x,-.001)],18)
    loft('165657',[(.128,.083,.105,x,.027),(.146,.078,.083,x,.01),(.164,.074,.076,x)],18)
    finish()
    def sleeve(x,y,z):
        if y>1.34: return blend('upper.'+side,'spine',limit((y-1.36)*5)*limit((.315-abs(x))*10))
        return blend('upper.'+side,'fore.'+side,(1.218-y)/.166)
    piece('05 • Sleeve '+side,sleeve)
    x=.312*s
    loft(lambda x,y,z,a,j:mix('16695e','24977b',limit((y-.84)*1.63)+.04*cos(5*a)),
        [(.878,.091,.107,x,.018),(.952,.1,.109,x,.011),(1.055,.095,.102,.31*s,-.004),
         (1.12,.091,.097,.301*s,-.007),(1.188,.086,.093,.292*s,-.009),(1.299,.09,.095,.266*s,-.005),
         (1.368,.1,.105,.247*s,0),(1.419,.094,.093,.231*s,0),(1.458,.065,.067,.21*s,0),
         (1.469,.037,.046,.198*s,0)],16)
    for y,h,w,d,c in [(.845,.044,.074,.078,white),(.865,.074,.098,.113,deep),
                      (.875,.012,.099,.115,gold),(.917,.009,.102,.115,silk)]:
        loft(c,[(y,w,d,x,.019),(y+h,w+.001,d,x,.017)],16)
    finish()
    piece('06 • Hand '+side,'hand.'+side)
    loft(skin,[(.73,.027,.038,x,.032),(.766,.046,.058,x,.035),(.827,.043,.059,x,.029),
               (.871,.039,.045,x,.024),(.917,.04,.04,x,.014)],12)
    line(skin,[(x-.015*s,.837,.053),(x-.047*s,.812,.075),(x-.05*s,.776,.068)],[.026,.026,.019])
    for j in range(3):
        oval(skin,x-.014*s,.743+j*.004,.001+j*.03,.031,.025,.018,8,5)
    finish()

piece('07 • Portrait','head')
# Chin, cheekbones, temples and brows have separate widths.
loft(lambda x,y,z,a,j:mix('dc8760','ffca92',.47+.37*cos(a)-.3*limit((1.68-y)*9)),
    [(1.551,.062,.074,0,.078),(1.574,.112,.116,0,.061),(1.607,.147,.147,0,.048),
     (1.672,.179,.17,0,.038),(1.73,.186,.172,0,.033),(1.795,.184,.173,0,.032),
     (1.857,.176,.171,0,.028),(1.927,.135,.131,0,.027),(1.971,.06,.069,0,.025)],28)
for s in [-1,1]:
    oval('f2aa77',.179*s,1.671,.022,.041,.058,.04)
    oval('c87b58',.2*s,1.665,.047,.015,.032,.015)
    oval('fbb581',.188*s,1.64,.046,.02,.021,.014)
    # Thin closed lower lid and dark upper arc stay readable in the game camera.
    oval('fff1d2',s*.076,1.709,.191,.037,.025,.008,16)
    oval('4a271e',s*.073,1.708,.198,.021,.026,.011,14)
    oval('281d1a',s*.073,1.713,.205,.016,.019,.007)
    oval('fffce2',s*.073-.006,1.719,.211,.006,.007,.004,8,5)
    line('452c26',[(s*.035,1.715,.205),(s*.056,1.733,.201),(s*.082,1.736,.195),
         (s*.106,1.726,.184),(s*.125,1.721,.169)],[.003,.007,.008,.007,.002])
    line('bb7650',[(s*.096,1.681,.181),(s*.121,1.681,.163),(s*.14,1.693,.146)],[.002,.004,.001])
    brow=[(s*.024,1.76,.209),(s*.058,1.778,.202),(s*.091,1.779,.19),(s*.126,1.762,.169),(s*.154,1.758,.141)]
    line('997058',[(x,y-.009,z-.003) for x,y,z in brow],[.003,.019,.019,.009,.002])
    line('f1ead5',brow,[.007,.02,.019,.013,.002])
loft('f1a36d',[(1.65,.02,.019,0,.208),(1.665,.037,.029,0,.222),
    (1.683,.03,.023,0,.222),(1.745,.012,.017,0,.193)],12)
oval('ffd098',0,1.678,.244,.016,.008,.004)
finish()

piece('08 • Silver beard','head')
loft(lambda x,y,z,a,j:mix('9ba9aa','f1eddd',.6+.28*cos(a)+.08*cos(7*a)),
    [(1.468,.008,.01,0,.227),(1.501,.054,.036,0,.208),(1.556,.096,.046,0,.187),
     (1.6,.111,.037,0,.171),(1.624,.071,.034,0,.171)],20)
line('864838',[(-.049,1.615,.216),(-.023,1.605,.222),(0,1.601,.225),(.023,1.605,.222),(.049,1.615,.216)],[.003,.009,.009,.009,.003])
for s in [-1,1]:
    line('faf4df',[(s*.004,1.646,.211),(s*.032,1.643,.218),(s*.067,1.628,.211),
        (s*.094,1.599,.193),(s*.128,1.587,.184)],[.013,.024,.023,.017,.002],10)
    line('c1cac6',[(s*.15,1.681,.105),(s*.142,1.623,.115),(s*.093,1.573,.16),(s*.053,1.533,.183)],
        [.012,.019,.025,.009],9)
    line('f4efda',[(s*.051,1.579,.22),(s*.046,1.544,.23),(s*.017,1.495,.24),(s*.01,1.477,.239)],[.006,.014,.01,.001])
finish()

piece('09 • Swept hair','head')
# A receding curved hairline sweeps behind the ears into a low crown knot.
def scalp(a,u):
    rim=1.72+.127*cos(a)+.017*sin(4*a)
    b=math.asin(max(-1,min(1,(rim-1.774)/.218)))
    theta=b+(pi/2-b)*u
    r=max(.008,cos(theta))*(1+.013*cos(15*a+3*u))
    return .207*sin(a)*r,1.774+.218*sin(theta),.012+.218*cos(a)*r
grids=[]
for t in [0,.045,.18,.35,.55,.73,.91,.997]:
    row=[]
    for a in [tau*i/40 for i in range(40)]:
        x,y,z=scalp(a,t)
        row.append(vertex((x,y,z),mix('929fa4','f5f1df',.26+.61*t+.105*cos(12*a+2*t))))
    grids.append(row)
rings(grids)
for s in [-1,1]:
    for j in range(3):
        path=[(.009*s,1.866+j*.026,.202-j*.014),(.092*s,1.858+j*.023,.184-j*.014),
            (.158*s,1.814+j*.036,.132-j*.019),(.189*s,1.78+j*.047,.064-j*.025),
            (.199*s,1.759+j*.057,-.008-j*.038),(.157*s,1.784+j*.045,-.114)]
        line(['ebe8dc','f4f1e3','dee2dc'][j],path,[.009,.025,.027,.026,.019,.001],10)
    line('d4d8cf',[(s*.167,1.819,.094),(s*.188,1.775,.071),(s*.177,1.715,.069),
        (s*.163,1.667,.091),(s*.164,1.632,.092)],[.022,.029,.024,.018,.002],10)
    for j in range(4):
        a=.2+j*.346
        path=[scalp(s*(a+u*.563),u) for u in [.055,.23,.39,.51,.71,.85]]
        line('edf0e1',path,[.002,.007,.009,.009,.006,.001],7)
oval('d9ddd4',0,1.988,-.116,.112,.091,.104,18,12)
loft(deep,[(1.941,.101,.098,0,-.114),(1.966,.108,.106,0,-.114),(1.987,.113,.105,0,-.114)],20)
loft(gold,[(1.977,.114,.107,0,-.114),(1.989,.114,.107,0,-.114)],20)
line('8a4c2b',[(-.179,1.958,-.121),(.138,2.018,-.105),(.163,2.023,-.105)],[.003,.013,.014])
oval(gold,.148,2.02,-.106,.019,.022,.02)
oval('45b092',.179,2.026,-.104,.03,.028,.028)
oval('deefb9',.184,2.036,-.08,.01,.009,.005)
finish()

def rot(x=0,y=0,z=0):
    return Quaternion((0,1,0),rad(y)) @ Quaternion((0,0,1),rad(z)) @ Quaternion((1,0,0),rad(x))
def footpath(u):
    # Foot travels back at constant speed throughout stance, then rolls off its toe.
    keys=[(0,.372,.003,0),(.375,-.352,.002,0),(.45,-.447,.085,26),(.56,-.439,.181,49),
          (.69,-.16,.131,30),(.81,.165,.09,-3),(.91,.349,.062,-11),(.957,.393,.032,-7),(1,.372,.003,0)]
    for (t,a,b,c),(v,d,e,f) in zip(keys,keys[1:]):
        if u<=v:
            k=(u-t)/(v-t)
            return a+(d-a)*k,b+(e-b)*k,c+(f-c)*k

def pose(action,t):
    walk,carry,write=action=='Stride',action=='Carry',action=='Script'
    beat=sin(t*tau)
    breath=.5-.5*cos(t*tau)
    run=cos(t*tau+.15) if walk else 0
    height=-.014+.009*breath
    sway=.007*beat
    if walk:
        height=-.072-.034*cos(2*tau*(t-.009))
        sway=-.024*sin(tau*t+.22)
    if write: height=-.042+.003*beat
    q={'hips':rot(0,run*6,sway*85),
       'spine':rot(30 if write else 3.5-breath*.9+6*walk,-12*run+beat*1.6+6*write,-sway*125),
       'neck':rot(4.5+9*write+2*walk),
       'head':rot(-12-4*walk+21*write+beat*1.1,run*4+3.2*beat,1.4*beat)}
    for s,side in [(-1,'R'),(1,'L')]:
        u=(t+(.5 if s>0 else 0))%1
        # Solve the thigh and knee angle for each contact and passing pose.
        z,h,pitch=footpath(u) if walk else (.036*s,.0,0)
        down=.766+height-h
        knee=2*math.acos(limit(math.hypot(down,z)/.767))
        thigh=-math.atan2(z,down)-knee*.5
        q['thigh.'+side]=q['hips'].inverted() @ rot(math.degrees(thigh)+2.35,0,math.degrees(math.atan2(-sway,down)))
        q['shin.'+side]=rot(math.degrees(knee)-4.75)
        q['foot.'+side]=rot(pitch-math.degrees(thigh+knee)+2.4,5*s)
        fwd=cos(tau*u+.289) if walk else 0
        upper=rot(2+fwd*30+1.8*beat,0,s)
        fore=rot(-13+1.7*beat-30*walk+8*fwd,-s*5)
        hand=rot(-2)
        if carry:
            upper=rot(-18,s*-5,s*1)
            fore=rot(-78,-s*18)
            hand=rot(8,-s*13)
        if write:
            if s<0:
                upper=rot(-85+1.3*beat,21+5*beat,-2)
                fore=rot(-21+1.4*sin(t*tau*2),16,-2)
                hand=rot(13+8*beat,9*cos(t*tau*2))
            else:
                upper=rot(-71,-16,1)
                fore=rot(-22,-12)
                hand=rot(-4)
        q['upper.'+side]=upper
        q['fore.'+side]=fore
        q['hand.'+side]=hand
    return q,Vector((sway,height,0))

rig.animation_data_create()
clips={}
for key,length,delta in [('Rest',90,9),('Stride',16,1),('Carry',90,9),('Script',24,2)]:
    clip=bpy.data.actions.new(key)
    clip.use_fake_user=True
    clips[key]=clip
    rig.animation_data.action=clip
    for frame in range(0,length+1,delta):
        qs,offset=pose(key,frame/length)
        for name,quat in qs.items():
            pb=rig.pose.bones[name]
            local=pb.bone.matrix_local.to_3x3().transposed() @ basis
            pb.rotation_mode='QUATERNION'
            pb.rotation_quaternion=(local @ quat.to_matrix() @ local.transposed()).to_quaternion()
            pb.keyframe_insert(data_path='rotation_quaternion',frame=frame+1,group=name)
            if name=='hips':
                pb.location=local @ offset
                pb.keyframe_insert(data_path='location',frame=frame+1,group=name)

rig.animation_data.action=clips['Rest']
scene.frame_start=1
scene.frame_end=90
scene.frame_set(1)
scene.view_settings.view_transform='Standard'
scene.render.engine='CYCLES'
scene.cycles.samples=8
scene.render.film_transparent=True
scene.render.resolution_x=720
scene.render.resolution_y=980
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new("Warm sky")
scene.world.color=(.52,.52,.53)
def aimed(obj,pos,target=(0,1,0)):
    obj.location=to_bl(pos)
    obj.rotation_euler=(to_bl(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def light(name,pos,energy,size,color):
    lamp=bpy.data.lights.new(name,'AREA')
    obj=bpy.data.objects.new(name,lamp)
    scene.collection.objects.link(obj)
    lamp.energy=energy
    lamp.shape='DISK'
    lamp.size=size
    lamp.color=color
    aimed(obj,pos)
    obj.hide_set(True)
light('Sun',(3,5.4,3),175,3.6,(1,.87,.7))
light('Sky',(-3,2.5,3),93,4,(.8,.92,1))
light('Rim',(-2,4,-3),199,2.5,(1,.9,.72))
camera=bpy.data.objects.new("Portrait",bpy.data.cameras.new("Portrait"))
scene.collection.objects.link(camera)
camera.data.type='ORTHO'
camera.data.ortho_scale=2.45
aimed(camera,(2,2.4,5))
camera.hide_set(True)
scene.camera=camera
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type!='VIEW_3D':continue
        space=area.spaces.active
        space.shading.color_type='VERTEX'
        space.shading.light='STUDIO'
        space.overlay.show_overlays=False
        space.region_3d.view_location=(0,0,1.04)
        space.region_3d.view_distance=3.35
        space.region_3d.view_perspective='ORTHO'
        space.region_3d.view_rotation=Vector((-1,4,-.9)).to_track_quat('-Z','Y')
rig.select_set(False)
bpy.ops.wm.save_as_mainfile(filepath=str(src/'Physician.blend'),compress=True)
exec(compile((src/'export_physician.py').read_text('utf8'),'export_physician.py','exec'),{'__file__':str(src/'export_physician.py')})
