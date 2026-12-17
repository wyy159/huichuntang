"""Run blender -b --factory-startup -P artSource/desk.py. Measurements in metres.
To re-export after editing: blender -b artSource/Desk.blend -P artSource/desk.py -- export
"""
import bpy, bmesh, json, sys
from pathlib import Path
from math import tau, cos, sin, pi, exp
from mathutils import Vector
from mathutils.bvhtree import BVHTree
root=Path(__file__).resolve().parent
scene=bpy.context.scene
mats={}
wood='B65936'; dark='703636'; honey='DA8448'; red='C54132'; gold='F5BD60'; pale='FFE3A1'
jade='2B837A'; mint='75CFAC'; paper='FFF0C9'; ink='383040'; blue='375878'

def group(name):
    global col
    col=bpy.data.collections.new(name); scene.collection.children.link(col)

def obj(name,x,d,h,c,v,f,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update()
    for p in me.polygons: p.use_smooth=smooth
    o=bpy.data.objects.new(name,me); col.objects.link(o); o.location=(x,-d,h)
    if c not in mats:
        mat=bpy.data.materials.new('釉色 '+c)
        mat.diffuse_color=(*[(k/255)**2.2 for k in bytes.fromhex(c)],1); mats[c]=mat
    me.materials.append(mats[c]); return o

def box(name,x,d,h,w,l,t,c,r=.01,n=3):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=(w,l,t),verts=bm.verts[:])
    if r: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(r,.48*min(w,l,t)),segments=n,affect='EDGES')
    bm.verts.index_update()
    o=obj(name,x,d,h,c,[v.co[:] for v in bm.verts],[[v.index for v in p.verts] for p in bm.faces],bool(r))
    bm.free()
    if r: o.modifiers.new('保留平面','WEIGHTED_NORMAL').weight=80
    return o

def turn(name,x,d,h,c,profile,ratio=1,angle=0,N=24):
    v=[(r*cos(tau*j/N),ratio*r*sin(tau*j/N),z) for z,r in profile for j in range(N)]
    end=len(v)-N
    f=[(i+j,i+(j+1)%N,i+(j+1)%N+N,i+j+N) for i in range(0,end,N) for j in range(N)]
    f.extend([tuple(reversed(range(N))),tuple(range(end,end+N))]); o=obj(name,x,d,h,c,v,f)
    for p in o.data.polygons[-2:]: p.use_smooth=False
    o.rotation_euler.x=angle; return o

def ring(name,x,d,h,c,R,r,front=False):
    N=24; K=8
    v=[((R+r*cos(b))*cos(a),(R+r*cos(b))*sin(a),r*sin(b)) for a in [tau*i/N for i in range(N)] for b in [tau*j/K for j in range(K)]]
    def idx(i,j): return (i%N)*K+j%K
    o=obj(name,x,d,h,c,v,[(idx(i,j),idx(i+1,j),idx(i+1,j+1),idx(i,j+1)) for i in range(N) for j in range(K)])
    if front: o.rotation_euler.x=pi/2

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global scene
    scene=bpy.context.scene
    group('01 · 榫卯与如意足')
    for s in (-1,1):
        x=s*1.07
        for d in (-.39,.39):
            box('立柱',x,d,.37,.148,.148,.66,wood,.032)
            for h,w,t,c in [(.046,.184,.092,dark),(.105,.161,.039,gold),(.148,.158,.053,red),(.477,.164,.049,gold),(.518,.18,.05,dark)]:
                box('束腰',x,d,h,w,w,t,c,.018)
            box('牙头',x-s*.088,d,.54,.21,.126,.136,red,.048)
            box('回纹',x-s*.137,d,.572,.208,.117,.09,red,.04)
            turn('铜钉',x-s*.14,d+.062,.541,gold,[(0,.029),(.012,.026),(.019,.013)],angle=pi/2,N=16)
        box('侧枨',x,0,.236,.093,.77,.092,dark,.023)
        box('侧枨金线',x+s*.045,0,.24,.01,.68,.016,honey,.004)
    box('后枨',0,-.39,.232,2.1,.078,.095,wood,.018)
    group('02 · 漆面与铜环抽屉')
    box('牙板',0,0,.654,2.278,.865,.19,dark,.035)
    for i in (-1,0,1):
        x=.727*i
        box('抽屉',x,.43,.656,.708,.057,.164,red,.026)
        box('海棠边',x,.46,.656,.63,.01,.113,honey,.005)
        box('屉心',x,.465,.656,.607,.011,.093,wood,.005)
        for s in (-1,1): box('菱花',x+s*.25,.472,.656,.042,.012,.042,gold,.005).rotation_euler.y=pi/4
        turn('锁片',x,.47,.672,gold,[(0,.046),(.007,.045),(.011,.034)],angle=pi/2)
        turn('铜扣',x,.479,.672,dark,[(0,.022),(.012,.016)],angle=pi/2)
        ring('铜环',x,.488,.635,gold,.038,.009,True)
    box('金边',0,0,.751,2.36,.96,.04,gold,.019)
    box('圆角案沿',0,0,.8035,2.4,1,.092,wood,.044,5)
    # Inset top, subdivided for smooth penumbrae under the accessories.
    nx,ny=94,36
    v=[((i/nx-.5)*2.272,(j/ny-.5)*.872,0) for j in range(ny+1) for i in range(nx+1)]
    obj('樱桃木面',0,0,.85,'D6844C',v,[(k,k+1,k+nx+2,k+nx+1) for k in range(ny*(nx+1)) if k%(nx+1)<nx])
    group('03 · 展卷与朱印')
    box('展开的医卷',0,0,.858,.718,.584,.014,paper,.006)
    for s in (-1,1):
        x=s*.356
        turn('卷轴',x,0,.902,dark,[(-.344,.024),(-.334,.03),(.334,.03),(.344,.024)],angle=pi/2)
        turn('绢纸',x,0,.902,paper,[(-.292,.043),(-.288,.052),(.288,.052),(.292,.043)],angle=pi/2)
        for j in (-1,1): turn('织锦',x,.258*j,.902,jade,[(-.013,.0525),(.013,.0525)],angle=pi/2)
    for i in range(7):
        x=.254-.086*i
        for j in range(4+(i%3)):
            d=-.205+j*.077
            box('墨迹',x,d,.8665,.044,.012,.003,ink,0)
            box('墨迹',x+.007*(1-2*(j%2)),d+.021,.8666,.011,.031,.003,ink,0)
            if (i+j)%2: box('墨迹',x,d+.029,.8665,.038,.009,.003,ink,0)
    box('朱印',.232,.195,.868,.081,.08,.005,red,.002)
    box('留白',.232,.195,.871,.043,.044,.002,paper,0)
    box('印文',.232,.195,.873,.015,.05,.002,red,0)
    group('04 · 线装本')
    for i,c in enumerate([jade,blue]):
        x=.735+.044*i; h=.851+.079*i
        for z in (.007,.072): box('书封',x,-.223,h+z,.534,.315,.014,c,.006)
        box('书芯',x,-.223,h+.039,.518,.301,.054,paper,.009)
        box('书脊',x-.241,-.223,h+.04,.055,.316,.077,c,.018)
        for j in range(4): box('棉线',x-.238,-.333+.074*j,h+.04,.069,.011,.085,pale,.005,2)
        box('题签',x+.161,-.244,h+.082,.092,.209,.006,paper,.003)
        for j in range(3): box('题字',x+.161,-.308+.062*j,h+.087,.035,.032,.004,ink,.002,2)
    group('05 · 织锦脉枕')
    box('枕底',.76,.202,.874,.648,.31,.046,dark,.022)
    box('软枕',.76,.202,.951,.626,.302,.16,jade,.079,6)
    for s in (-1,1):
        box('绣带',.76+s*.209,.202,.951,.061,.307,.166,gold,.03).modifiers.clear()
    group('06 · 笔砚')
    turn('歙砚',-.943,.207,.851,'535067',[(0,.151),(.016,.177),(.056,.177),(.073,.16),(.074,.134),(.056,.119)],.74)
    turn('松烟墨',-.943,.207,.907,'252134',[(0,.118),(.005,.123)],.74)
    turn('竹管',-.589,.098,.873,gold,[(-.17,.013),(-.16,.022),(.193,.02)],angle=pi/2)
    turn('笔箍',-.589,.275,.873,red,[(-.029,.022),(.027,.022)],angle=pi/2)
    turn('狼毫',-.589,.3,.873,ink,[(0,.019),(.033,.023),(.068,.014),(.105,.002)],angle=pi/2)
    group('07 · 青瓷盖茶与药罐')
    x=-.94; d=-.196
    turn('茶托',x,d,.851,jade,[(0,.095),(.015,.147),(.027,.156),(.032,.152),(.023,.097)])
    turn('茶盏',x,d,.874,paper,[(0,.069),(.028,.076),(.068,.112),(.135,.128),(.149,.129),(.151,.116),(.109,.103)])
    ring('描金口',x,d,1.023,gold,.124,.007)
    turn('茶汤',x,d,.982,'AD5626',[(0,.102),(.018,.113)])
    ring('茶光',x,d,1.001,honey,.098,.003)
    x=-.612; d=-.222
    turn('药罐',x,d,.851,jade,[(0,.073),(.023,.099),(.066,.114),(.142,.11),(.18,.082),(.203,.078)])
    turn('罐盖',x,d,1.048,red,[(0,.085),(.014,.099),(.043,.097),(.054,.061)])
    turn('盖钮',x,d,1.1,gold,[(0,.023),(.024,.031),(.037,.016)])
    ring('罐肩',x,d,1.048,gold,.086,.007)
    box('方胜',x,d+.111,.949,.097,.01,.097,pale,.005).rotation_euler.y=pi/4
    box('朱砂',x,d+.117,.949,.052,.01,.052,red,.004).rotation_euler.y=pi/4

def export():
    graph=bpy.context.evaluated_depsgraph_get()
    verts=[]; tris=[]; corners=[]
    for src in scene.objects:
        if src.type!='MESH' or src.hide_render: continue
        o=src.evaluated_get(graph); m=o.data; mat=o.matrix_world; normal=mat.to_3x3().inverted().transposed()
        rgb=tuple(c**(1/2.2) for c in o.active_material.diffuse_color[:3]); base=len(verts)
        verts.extend(mat@v.co for v in m.vertices)
        m.calc_loop_triangles(); normals=m.corner_normals
        for t in m.loop_triangles:
            tris.append(tuple(base+i for i in t.vertices))
            for i,l in zip(tris[-1],t.loops):
                n=(normal@normals[l].vector).normalized()
                corners.append((i,tuple(round(x,4) for x in n),rgb))
    tree=BVHTree.FromPolygons(verts,tris,all_triangles=True)
    sun=Vector((-.48,-.37,.79)).normalized(); rays=[(sun+Vector((.32*cos(j*tau/8),.32*sin(j*tau/8),0))).normalized() for j in range(8)]
    pos=[]; idx=[]; rgba=[]; lookup={}
    for key in corners:
        if key not in lookup:
            i,n,rgb=key; p=verts[i]; n=Vector(n); a=p+.00025*n
            light=max(0,n.dot(sun)); vis=1
            if light>0: vis=sum(tree.ray_cast(a,r,.65)[0] is None for r in rays)/8
            f=(.73+.32*light*(.15+.85*vis)+.05*n.z)*(.86+.14*min(1,p.z*2.5))
            if abs(p.z-.85)<.00001:
                f*=1+.022*sin(129*p.y+1.7*sin(4*p.x)+sin(23*p.y))
            lookup[key]=len(pos)//3; pos.extend(round(x,5) for x in (p.x-3,p.z,-p.y))
            rgba.extend(round(min(1,c*f*k+b*max(0,1-f)),4) for c,k,b in zip(rgb,(1.01,1,.98),(.03,.047,.082))); rgba.append(1)
        idx.append(lookup[key])
    count=len(pos)//3
    print('Objects:',len(scene.objects),'Vertices:',count,'Triangles:',len(idx)//3,'Bounds:',[(min(pos[i::3]),max(pos[i::3])) for i in range(3)])
    assert 0<count<60000 and len(rgba)==4*count and all(0<=c<=1 for c in rgba)
    assert min(idx)==0 and max(idx)==count-1 and len(idx)%3==0
    xyz=[Vector(pos[k:k+3]) for k in range(0,len(pos),3)]
    for k in range(0,len(idx),3):
        a,b,c=(xyz[i] for i in idx[k:k+3]); assert (b-a).cross(c-a).length>1e-10,(a,b,c)
    (root.parent/'assets/resources/hall/desk.json').write_text(json.dumps(dict(positions=pos,indices=idx,colors=rgba),separators=(',',':'),allow_nan=False),encoding='utf8')

if sys.argv[-1]!='export':
    build()
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active; space.shading.color_type='MATERIAL'; space.overlay.show_overlays=False
            view=space.region_3d; view.view_distance=3.45; view.view_location=(0,0,.52)
            view.view_rotation=Vector((-.23,1,-.72)).to_track_quat('-Z','Y'); view.view_perspective='ORTHO'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'Desk.blend'),compress=True)
export()
