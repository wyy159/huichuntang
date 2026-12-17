"""Rebuild the jointed company from the original portrait meshes. Blender 4.5 background script."""
from pathlib import Path
import bpy,json,math
from math import sin,cos,tau,pi
from mathutils import Vector, Matrix
src=Path(__file__).resolve().parent
res=src.parents[1]/'assets/resources/hall'
cast=json.loads((res/'cast.json').read_text('utf8'))
cast['doctor']=json.loads((res/'doctor.json').read_text('utf8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
# robe, facing, belt
palette={'doctor':('369884','1d5051','8b392c'),'guest0':('ca793e','763929','4d5560'),
'guest1':('de817e','8b4054','794559'),'guest2':('718eb3','3c526b','784732'),
'guest3':('9b71a8','4b3559','b54e62'),'guest4':('748f54','345446','a14b32'),'helper':('e7a73e','305950','b75334')}
profiles={
    'guest0':dict(title='中年男子',height=.99,width=1.055,shoulders=1.13,waist=1.06,depth=1.045,belly=.012,hunch=0,head=1.015,gait=.96),
    'guest1':dict(title='年轻女子',height=1.035,width=.94,shoulders=.89,waist=.91,depth=.94,belly=0,hunch=0,head=1.015,gait=1.10),
    'guest2':dict(title='老年患者',height=.925,width=.99,shoulders=.98,waist=1.04,depth=.99,belly=.01,hunch=.048,head=1.0,gait=.76),
    'guest3':dict(title='小掌柜',height=.96,width=1.045,shoulders=1.04,waist=1.12,depth=1.075,belly=.047,hunch=-.008,head=1.0,gait=.88),
    'guest4':dict(title='普通百姓',height=1.0,width=1.0,shoulders=1.0,waist=1.0,depth=1.0,belly=0,hunch=0,head=1.0,gait=1.0),
    'doctor':dict(title='老郎中',height=1.025,width=1.0,shoulders=1.0,waist=1.0,depth=1.0,belly=0,hunch=.012,head=1.0,gait=.9),
    'helper':dict(title='小学徒',height=.94,width=.95,shoulders=.94,waist=.94,depth=.96,belly=0,hunch=0,head=1.0,gait=1.08),
}
profile={}

def shape_point(x,y,z,key):
    p=profile
    width=p['width']
    if key=='body':
        shoulder=max(0,min(1,(y-.66)/.48))
        waist=max(0,1-abs(y-.78)/.23)
        width*=1+(p['shoulders']-1)*shoulder
        width*=1+(p['waist']-1)*waist
        z+=p['belly']*max(0,min(1,(z+.01)/.19))*max(0,1-abs(y-.79)/.19)
    elif key in ('leftArm','rightArm'):
        width*=1+(p['shoulders']-1)*max(0,min(1,(y-.61)/.49))
    elif key=='head':
        width*=p['head']
    x*=width
    z*=p['depth']
    old_y=y
    y*=p['height']
    if key in ('body','head','leftArm','rightArm'):
        z+=p['hunch']*max(0,min(1,(old_y-.66)/.8))
    return x,y,z

def game_to_blender(p):
    return Vector((p[0],-p[2],p[1]))

cloth=bpy.data.materials.new('Customer cloth · vertex dye')
cloth.diffuse_color=(.72,.44,.23,1)
cloth.use_nodes=True
cn=cloth.node_tree.nodes
cn.get('Principled BSDF').inputs['Roughness'].default_value=.82
attr=cn.new('ShaderNodeVertexColor');attr.layer_name='Dye'
cloth.node_tree.links.new(attr.outputs['Color'],cn.get('Principled BSDF').inputs['Base Color'])
def rgb(c):return [i/255 for i in bytes.fromhex(c)]
def joint(key,x,y,z):
    global mesh,pivot,part
    part=key
    p=shape_point(x,y,z,key)
    pivot=[round(k*f,4) for k in p]
    result[part]=mesh=dict(positions=[],colors=[],indices=[],pivot=pivot)
def vert(c,x,y,z,n=(0,.4,1)):
    normal=Vector(n).normalized()
    t=(.815+.15*normal.y+.18*normal.dot(Vector((.42,.8,.39))))*(1-.133*max(0,1-abs(y-1.128)*6))
    return point([x,y,z],[min(1,k*t) for k in rgb(c)])
def point(p,colors):
    p=shape_point(*p,part)
    index=len(mesh['positions'])//3
    mesh['positions']+=[round(q*f-v,4) for q,v in zip(p,pivot)]
    mesh['colors']+=[round(c,4) for c in colors]+[1]
    return index
def connect(row,prev):
    for i,u in enumerate(row):
        v=(i+1)%len(row)
        mesh['indices'] += [prev[i],prev[v],row[v],prev[i],row[v],u]
def loft(c,rows,n=12,crease=0):
    prev=None
    for j,row in enumerate(rows):
        y,r,d,x,z=(tuple(row)+(0,0))[:5]
        ring=[]
        for i in range(n):
            a=tau*i/n;w=1+crease*cos(6*a)*(1-j/len(rows))
            ring.append(vert(c,x+r*sin(a)*w,y,z+d*cos(a)*w,(sin(a),.36 if j==len(rows)-1 else -.31 if not j else 0,cos(a))))
        if prev:connect(ring,prev)
        if j in [0,len(rows)-1]:
            cap=ring if j else ring[::-1]
            for i in range(2,n):mesh['indices']+=[cap[0],cap[i-1],cap[i]]
        prev=ring
def bean(c,x,y,z,r,h,d):
    loft(c,[(y+sin(a)*h,r*max(.04,cos(a)),d*max(.04,cos(a)),x,z) for a in [i*pi/6 for i in range(-3,4)]],9)
def band(c,pts,w):
    for i,(x,y,z) in enumerate(pts):
        a=vert(c,x-w,y,z);b=vert(c,x+w,y,z)
        if i:mesh['indices']+=[a-2,a-1,b,a-2,b,a]
def head(m):
    # Connected portrait islands are kept intact, including the physician's facial hair.
    p=m['positions'];idx=m['indices'];colors=m['colors']
    roots=list(range(len(p)//3))
    def find(i):
        while roots[i]!=i:
            roots[i]=roots[roots[i]];i=roots[i]
        return i
    for i in range(0,len(idx),3):
        a,b,c=idx[i:i+3];roots[find(a)]=find(c);roots[find(b)]=find(c)
    top={}
    for i in range(len(roots)):top[find(i)]=max(top.get(find(i),0),p[i*3+1]/f)
    ids={}
    k=.745 if doc else .755
    for i in range(len(roots)):
        if top[find(i)]<.915:continue
        x,y,z=[v/f for v in p[i*3:i*3+3]]
        if doc and top[find(i)]<1.19 and z<.13:continue
        col=colors[i*4:i*4+3]
        shade=sum(col)/3
        ids[i]=point([x*k,1.493+(y-1.247)*k,.011+z*k],[min(1,.927*c+.051*shade+.014) for c in col])
    mesh['indices'] += [ids[i] for i in idx if i in ids]
def blender_part(name,m):
    p=m['positions'];idx=m['indices'];v=[(x,-z,y) for x,y,z in zip(p[::3],p[1::3],p[2::3])]
    geo=bpy.data.meshes.new(name);geo.from_pydata(v,[],list(zip(idx[::3],idx[1::3],idx[2::3])));geo.update()
    col=geo.color_attributes.new('Dye','FLOAT_COLOR','POINT')
    for i in range(len(v)):col.data[i].color_srgb=m['colors'][i*4:i*4+4]
    geo.materials.append(cloth)
    o=bpy.data.objects.new(name,geo);group.objects.link(o)
    parent=nodes.get(name.replace('Shin','Leg')) if name.endswith('Shin') else master
    o.parent=parent
    x,y,z=m['pivot'];o.location=(x,-z,y)
    nodes[name]=o

def build_skeleton(master,nodes,actor,id):
    rigdata=bpy.data.armatures.new('骨骼 · '+profile['title'])
    rig=bpy.data.objects.new('骨架 · '+profile['title'],rigdata)
    scene.collection.objects.link(rig)
    rig.parent=master
    rig.location=(0,0,0)
    rig.show_in_front=False
    rigdata.display_type='STICK'
    master['角色类型']=profile['title']
    master['移动节奏']=profile['gait']
    specs={
        'hips':(None,(0,.59,0),(0,.76,0)),
        'spine':('hips',(0,.65,0),(0,1.02,.01)),
        'neck':('spine',(0,1.12,.015),(0,1.28,.02)),
        'head':('neck',(0,1.21,.02),(0,1.62,.02)),
    }
    for s,side in [(-1,'R'),(1,'L')]:
        specs['thigh.'+side]=('hips',(s*.116,.59,0),(s*.122,.30,.012))
        specs['shin.'+side]=('thigh.'+side,(s*.122,.30,.012),(s*.122,.09,0))
        specs['foot.'+side]=('shin.'+side,(s*.122,.09,0),(s*.13,.045,.19))
        specs['upper.'+side]=('spine',(s*.221,1.042,0),(s*.304,.76,.045))
        specs['fore.'+side]=('upper.'+side,(s*.304,.76,.045),(s*.305,.57,.10))
        specs['hand.'+side]=('fore.'+side,(s*.305,.57,.10),(s*.305,.51,.17))
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    edit={}
    for name,(parent,a,b) in specs.items():
        bone=rig.data.edit_bones.new(name)
        bone.head=game_to_blender(shape_point(*a,'body' if name in ('hips','spine','neck') else name.split('.')[0]))
        bone.tail=game_to_blender(shape_point(*b,'body' if name in ('hips','spine','neck') else name.split('.')[0]))
        edit[name]=bone
        if parent:bone.parent=edit[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.select_set(False)
    rig['角色类型']=profile['title']
    armature_space=rig.matrix_world.inverted()

    def smooth(value,lo,hi):
        u=max(0,min(1,(value-lo)/(hi-lo)))
        return u*u*(3-2*u)
    for name,obj in nodes.items():
        world=obj.matrix_world.copy()
        obj.parent=rig
        obj.matrix_parent_inverse=armature_space
        obj.matrix_world=world
        groups={}
        def weight(bone,index,amount):
            if amount>.001:
                groups.setdefault(bone,[]).append((index,amount))
        for v in obj.data.vertices:
            q=master.matrix_world.inverted() @ (obj.matrix_world @ v.co)
            x,y,z=q.x,q.z,-q.y
            i=v.index
            if name=='body':
                spine=smooth(y,.63,.99)
                weight('hips',i,1-spine);weight('spine',i,spine)
            elif name=='head':
                head=smooth(y,1.30,1.48)
                weight('neck',i,1-head);weight('head',i,head)
            elif name in ('leftLeg','rightLeg'):
                side='L' if name.startswith('left') else 'R'
                thigh=smooth(y,.31,.47)
                weight('hips',i,1-thigh);weight('thigh.'+side,i,thigh)
            elif name in ('leftShin','rightShin'):
                side='L' if name.startswith('left') else 'R'
                foot=smooth(y,.045,.16)*smooth(z,.02,.13)
                weight('shin.'+side,i,1-foot);weight('foot.'+side,i,foot)
            elif name in ('leftArm','rightArm'):
                side='L' if name.startswith('left') else 'R'
                hand=1-smooth(y,.53,.65)
                fore=(1-hand)*smooth(.76-y,0,.25)
                upper=1-hand-fore
                weight('upper.'+side,i,upper);weight('fore.'+side,i,fore);weight('hand.'+side,i,hand)
        for bone,entries in groups.items():
            vg=obj.vertex_groups.new(name=bone)
            for i,w in entries:vg.add([i],w,'REPLACE')
        obj.modifiers.new('Customer skin','ARMATURE').object=rig
        for poly in obj.data.polygons:poly.use_smooth=True

    rig.animation_data_create()
    def key_pose(action_name,frames,pose):
        action=bpy.data.actions.new(profile['title']+' · '+action_name)
        action.use_fake_user=True
        rig.animation_data.action=action
        for frame in frames:
            phase=(frame-1)/max(1,frames[-1]-1)
            values=pose(phase)
            for bone_name,angles in values.items():
                pb=rig.pose.bones[bone_name]
                pb.rotation_mode='XYZ'
                pb.rotation_euler=tuple(math.radians(v) for v in angles)
                pb.keyframe_insert(data_path='rotation_euler',frame=frame,group=bone_name)
        if action_name=='Stride':
            for fc in action.fcurves:
                fc.modifiers.new('CYCLES')
        return action
    def rest(t):
        pulse=math.sin(t*math.tau)
        return {'spine':(1.1+pulse*.65,0,0),'neck':(-1.3-pulse*.55,0,0),
                'head':(1.8+pulse*1.5,0,0),'upper.L':(0,0,-2),'upper.R':(0,0,2)}
    def stride(t):
        wave=math.sin(t*math.tau)
        return {'hips':(0,0,wave*profile['gait']*2.2),'spine':(1.5,0,-wave*1.5),
                'thigh.L':(wave*25,0,0),'thigh.R':(-wave*25,0,0),
                'shin.L':(max(0,-wave)*19,0,0),'shin.R':(max(0,wave)*19,0,0),
                'upper.L':(-wave*18,0,-3),'upper.R':(wave*18,0,3),
                'fore.L':(-8,0,0),'fore.R':(-8,0,0)}
    def sit(t):
        return {'spine':(8 if id=='guest2' else 2,0,0),'neck':(-4,0,0),
                'head':(5 if id=='guest2' else 1,0,0),
                'thigh.L':(76,0,0),'thigh.R':(76,0,0),
                'shin.L':(-83,0,0),'shin.R':(-83,0,0),
                'upper.L':(-32,0,-7),'upper.R':(-32,0,7),
                'fore.L':(-6,0,0),'fore.R':(-6,0,0)}
    rig.animation_data.action=key_pose('Rest',list(range(1,91,15))+[90],rest)
    key_pose('Stride',[1,5,9,13,17],stride)
    key_pose('Sit',[1,12],sit)
    rig.animation_data.action=bpy.data.actions.get(profile['title']+' · Rest')
    scene.frame_set(1)
output={}
output['profiles']={key:{'height':row['height'],'gait':row['gait'],'hunch':row['hunch']}
                   for key,row in profiles.items()}
for j,(id,model) in enumerate(cast.items()):
    profile=profiles[id]
    doc=id=='doctor';f=1.048 if doc else model['rightArm']['pivot'][1]/.777
    result=output[id]={}
    group=bpy.data.collections.new(id+' · '+profile['title']);scene.collection.children.link(group)
    master=bpy.data.objects.new(id+' · '+profile['title'],None);group.objects.link(master);master.location.x=(j-3)*1.23
    nodes={}
    silk='fbe7bd';gold='daaa55';pants='364152';skin='fac193' if id not in ('guest0','guest4') else 'e4a670'
    robe,trim,sash=palette[id]
    joint('head',0,1.21,0);head(model['body'])
    joint('body',0,.658,0)
    loft(skin,[(1.077,.114,.099),(1.266,.107,.099)])
    loft(robe,[(.411,.266,.19),(.494,.261,.183),(.763,.19,.144),(.899,.212,.158),(1.051,.244,.165),(1.138,.161,.11),(1.163,.104,.095)],18,.057)
    loft(trim,[(.405,.265,.191),(.424,.274,.196),(.452,.271,.193)],18,.048)
    for s in [-1,1]:
        pts=[(s*.124,1.149,.071),(s*.093,1.065,.159),(s*.038,.983,.177),(0,.936,.177)]
        if s>0:pts+=[(-.044,.866,.17),(-.105,.786,.14)]
        band(trim,pts,.048);band(silk,[(x,y,z+.008) for x,y,z in pts],.024)
    loft(sash,[(.711,.216,.159),(.733,.22,.164),(.794,.212,.159),(.812,.203,.151)])
    loft(gold,[(.743,.223,.165),(.759,.222,.165)])
    bean(gold,0,.752,.17,.048,.042,.019)
    bean(trim,0,.753,.189,.027,.026,.009)
    if doc or id=='helper':
        bean('8e4934',.151,.636,.139,.099,.104,.074)
        bean('c37c42',.144,.677,.175,.087,.054,.051)
        bean(gold,.147,.642,.225,.022,.021,.013)
    for s,side in [(-1,'left'),(1,'right')]:
        x=s*.116
        joint(side+'Leg',x,.591,0)
        loft(pants,[(.268,.087,.101,x),(.474,.109,.128,x),(.618,.106,.101,x)])
        joint(side+'Shin',x,.302,0)
        loft(pants,[(.092,.068,.077,x),(.244,.091,.099,x),(.341,.086,.093,x)])
        loft(silk,[(.086,.075,.081,x),(.155,.086,.087,x)])
        loft('573331',[(0,.089,.143,x,.044),(.024,.103,.155,x,.046),(.037,.101,.151,x,.046)])
        loft('dfb480',[(.036,.102,.154,x,.046),(.05,.101,.151,x,.046)])
        loft(trim,[(.048,.099,.153,x,.046),(.086,.099,.147,x,.044),(.122,.079,.086,x,.018),(.144,.072,.074,x)])
        # Shins inherit hip transform and rotate around the knee.
        mesh['pivot']=[0,round(-.289*f,4),0]
        joint(side+'Arm',s*.221,1.042,0)
        loft(robe,[(.636,.122,.123,s*.304,.079),(.736,.119,.123,s*.289,.056),(.974,.102,.114,s*.25,.012),(1.063,.088,.089,s*.222,0),(1.108,.045,.065,s*.209,0)])
        for y,h,c,w in [(.576,.104,trim,.131),(.652,.022,gold,.132),(.558,.045,silk,.111)]:
            loft(c,[(y,w,w,s*.304,.096),(y+h,w*.979,w*.994,s*.303,.096-h*.26)])
        bean(skin,s*.305,.534,.131,.077,.094,.077)
        bean(skin,s*.254,.542,.186,.036,.048,.04)
    for name,m in result.items():
        assert len(m['indices'])%3==0 and max(m['indices'])<len(m['positions'])//3
        blender_part(name,m)
    build_skeleton(master,nodes,result,id)
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        sp=a.spaces.active;sp.shading.color_type='VERTEX';sp.overlay.show_overlays=False
        r=sp.region_3d;r.view_location=(0,0,1);r.view_distance=6.9;r.view_perspective='ORTHO';r.view_rotation=Vector((-1,12,-5)).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(src/'Company.blend'),compress=True)
(res/'company.json').write_text(json.dumps(output,separators=(',',':'),allow_nan=False),encoding='utf8')
