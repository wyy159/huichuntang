"""blender -b --factory-startup -P artSource/cabinet/build.py -- cabinet|tray|herbs"""
import bpy as b, sys, math, json, random
from math import sin,cos,pi,radians,tau
from mathutils import Vector
from pathlib import Path
here=Path(__file__).resolve().parent
out=here.parent.parent/'assets/resources/hall'
mode=sys.argv[-1]
rng=random.Random(74)
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=7 if mode=='cabinet' else 12
sc.cycles.use_denoising=True
sc.cycles.max_bounces=3
sc.view_settings.exposure=.56
sc.render.film_transparent=True
sc.view_settings.view_transform='Khronos PBR Neutral'
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGBA'
sc.render.resolution_percentage=100
sc.world=b.data.worlds.new('天光')
sc.world.use_nodes=True
sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.68,.76,.86,1)
sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.62
group='架'
def rgb(c):
    return [pow(int(c[j:j+2],16)/255,2.2) for j in (0,2,4)]+[1]
def mat(c):
    if c in b.data.materials:return b.data.materials[c]
    m=b.data.materials.new(c);m.use_nodes=True
    n=m.node_tree.nodes;l=m.node_tree.links.new
    bs=n.get('Principled BSDF')
    m.diffuse_color=bs.inputs[0].default_value=rgb(c)
    metal=c.endswith('m')
    bs.inputs['Metallic'].default_value=.76 if metal else 0
    bs.inputs['Roughness'].default_value=.265 if metal or c.endswith('g') else .54
    if c.endswith('w') or c.endswith('v'):
        tex=n.new('ShaderNodeTexCoord')
        scale=n.new('ShaderNodeVectorMath');scale.operation='MULTIPLY'
        scale.inputs[1].default_value=(.016,.21,.32) if c.endswith('w') else (.21,.21,.016)
        l(tex.outputs['Object'],scale.inputs[0])
        noise=n.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=1
        noise.inputs['Detail'].default_value=3
        noise.inputs['Distortion'].default_value=.36
        l(scale.outputs[0],noise.inputs[0])
        ramp=n.new('ShaderNodeValToRGB')
        for e,p,k in zip(ramp.color_ramp.elements,[.25,.75],[.53,1.35]):
            e.position=p;e.color=[v*k for v in rgb(c)[:3]]+[1]
        l(noise.outputs[0],ramp.inputs[0]);l(ramp.outputs[0],bs.inputs[0])
        bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.16
        l(noise.outputs[0],bump.inputs['Height']);l(bump.outputs[0],bs.inputs['Normal'])
    return m
def obj(name,c,verts,faces,loc,bevel=0):
    me=b.data.meshes.new(name)
    me.from_pydata(verts,[],faces)
    ob=b.data.objects.new(name,me)
    sc.collection.objects.link(ob);ob.location=loc;ob['group']=group
    me.materials.append(mat(c))
    if bevel:
        mod=ob.modifiers.new('磨边','BEVEL');mod.width=bevel;mod.segments=3;mod.harden_normals=True
        ob.modifiers.new('法线','WEIGHTED_NORMAL')
    return ob
def box(c,x,y,z,w,d,h,r=0,n='榫木'):
    return obj(n,c,[(a*w/2,t*d/2,s*h/2) for s in (-1,1) for a,t in [(-1,-1),(1,-1),(1,1),(-1,1)]],
        [(0,3,2,1),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)],(x,y,z),r)
def turn(c,x,y,z,points,n=24,title='旋件',smooth=True):
    v=[(r*cos(t*tau/n),r*sin(t*tau/n),h) for h,r in points for t in range(n)]
    f=[tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))]
    f+=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(points)-1) for i in range(n)]
    ob=obj(title,c,v,f,(x,y,z))
    if smooth:
        for p in ob.data.polygons:p.use_smooth=p.index>=2
    return ob
def ring(c,x,y,z,r,t):
    ob=turn(c,x,y,z,[(t*sin(a*pi/5),r+t*cos(a*pi/5)) for a in range(11)],28,'铜环')
    ob.rotation_euler.x=pi/2
gold='eeb45am';bronze='ad672em';dark='57261cw';teak='99462cw';jade='155453g'
def drawer(x,z,wood):
    box(dark,x,6,z,117,12,85,2,'屉面')
    box(wood,x,.6,z,114,5,82,2,'漆面')
    box('7b361fw',x,-2,z,106,2,74,1)
    box(wood,x,-3,z,101,2.4,69,1)
    for a in [-1,1]:
        for t in [-1,1]:
            box(bronze,x+a*46,-4.4,z+t*30,8,1,1.6,.32)
            box(bronze,x+a*49,-4.4,z+t*27,1.6,1,7,.32)
    box('5a2716w',x,-5,z+14,86,3.5,36,1.5,'签框')
    box('e2a857m',x,-7,z+14,82,1.6,32,.75)
    box('ffe7af',x,-8,z+14,79,1,29,.44,'纸签')
    for a in [-36,36]:
        turn(bronze,x+a,-8.5,z+14,[(0,1.6),(1,1.4),(1.4,.6)],10).rotation_euler.x=pi/2
    turn(bronze,x,-4,z-13,[(0,12),(1,12),(2,10),(3,11),(4,8)],16,'背花').rotation_euler.x=pi/2
    turn(gold,x,-8,z-13,[(0,7),(1,8),(2,6),(5,4),(7,6),(10,5),(11,2)],20,'铜扣').rotation_euler.x=pi/2
    ring(gold,x,-13,z-22,10,2.15)
    for a in [-1,1]:box(bronze,x+a*54,-1,z,2,3,57,.7)
def jar(x,y,z,r,c):
    turn(c,x,y,z,[(h*r,w*r) for h,w in [(0,.72),(.1,.85),(.25,.97),(1.3,1),(1.5,.94),(1.71,.65),(1.8,.69)]],32,'釉罐')
    for h,w in [(.25,.97),(1.34,1),(1.77,.71)]:
        turn(gold,x,y,z+r*h,[(0,w*r),(1.6,w*r)])
    turn('a82f1eg',x,y,z+1.8*r,[(0,r*.77),(3,r*.82),(6,r*.72),(8,r*.51)],28,'朱盖')
    turn(gold,x,y,z+1.8*r+8,[(0,4),(4,6),(6,3)])
    box('ffdc9b',x,y-r,z+.85*r,.84*r,1,r,.45)
    box('af4430',x,y-r-1,z+.85*r,.49*r,1,.49*r).rotation_euler.y=.785
if mode=='cabinet':
    tilt=10;sw,sh=850,700;center=39;res=2
    box('2b1510',0,119,0,762,15,458,2)
    for i in range(7):box('6c2f21v',(i-3)*122,60,0,5,116,456,1)
    for i in range(6):box('71301ew',0,60,(i-2.5)*90,738,119,5,1)
    for a in [-1,1]:
        x=381*a
        box('813821v',x,60,0,29,122,468,3)
        box('aa5732v',x,-3,0,21,8,456,2)
        box('62291av',x,-8,0,12,4,387,1.5)
        for j in [-1,1]:
            box(bronze,x,-9,206*j,21,4,35,1)
            for k in [-10,10]:
                turn(gold,x,-11,206*j+k,[(0,3),(2,2)],12).rotation_euler.x=pi/2
            box(gold,x,-11,178*j,8,2,8,.5).rotation_euler.y=.785
        for z,w,h,c in [(229,799,11,dark),(236,807,4,gold),(243,817,11,teak),(251,826,7,dark)]:
            box(c,0,52,z*a,w,148,h,1.5)
        box(dark,355*a,60,-264,69,126,23,3)
        box(bronze,355*a,60,-274,72,126,5,1)
    for i in range(30):
        group=str(i)
        drawer((i%6-2.5)*122,(2-i//6)*90,rng.choice(['b15c39w','ad5332w','aa5538w','b9663fw']))
    group='架'
    for x,r,c in [(-267,28,jade),(-206,21,'ffebbbg'),(234,31,jade),(300,25,'e1dfb3g'),(351,18,jade)]:jar(x,47,255,r,c)
    for i in range(3):
        x=-112+i*4;z=260+i*11
        box('ffda95',x,46,z,97,80,10,1)
        for j in [-1,1]:box([jade,'613125','1e4548'][i],x,46,z+j*4.8,100,81,1.7,.6)
        for t in range(3):box('d1a65d',x-40+t*10,5,z,2,2,10)
    for x in [21,143]:
        turn('cc8841w',x,49,255,[(0,45),(8,52),(14,53),(14,48),(5,43)],32,'竹匾')
        for j in range(43):
            a=j*2.4;r=5.7*j**.5
            ob=turn('ac361e' if x==21 else 'f2c271',x+cos(a)*r,49+sin(a)*r,263+rng.random()*6,[(0,3),(3,7),(9,7),(12,4)],9)
            ob.rotation_euler.y=a
elif mode=='tray':
    tilt=46;sw,sh=150,170;center=38;res=4
    drawer(0,0,'b15c39w')
    box('99522bw',0,57,5,110,96,6,1)
    for i in [-1,1]:
        box('ab5930w',54*i,57,0,6,93,78,1.3)
        box('e79e5aw',54*i,57,39,6,93,2,.8)
    box('b56433w',0,105,0,114,6,79,1.25)
    box('ffdc99',0,58,14,101,88,3,1)
else:
    exec((here/'herbs.py').read_text(encoding='utf-8-sig'))
a=radians(tilt);cs=cos(a);sn=sin(a)
cam=b.data.cameras.new('正交');cam.type='ORTHO';cam.ortho_scale=max(sw,sh);cam.clip_end=5000
eye=b.data.objects.new('镜头',cam);sc.collection.objects.link(eye);sc.camera=eye
eye.location=(0,-1600*cs,center/cs+1600*sn)
eye.rotation_euler.x=pi/2-a
for p,power,size,color in [((-410,-540,810),970000,530,(1,.86,.69)),((480,-420,310),270000,460,(1,.91,.8)),((120,220,630),480000,310,(1,.82,.58))]:
    lamp=b.data.lights.new('柔光',type='AREA');lamp.energy=power;lamp.size=size;lamp.color=color
    ob=b.data.objects.new('柔光',lamp);sc.collection.objects.link(ob)
    ob.location=p;ob.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
sc.render.resolution_x=sw*res;sc.render.resolution_y=sh*res
sc.render.filepath=str(out/(mode+'-paint.png'))
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(here/(mode+'.blend')))
# Bake projected UVs. Preserve local XYZ for animated parts and the depth buffer.
deps=b.context.evaluated_depsgraph_get()
data={}
for ob in sc.objects:
    if ob.type!='MESH':continue
    g=ob['group']
    ev=ob.evaluated_get(deps);me=ev.to_mesh();me.calc_loop_triangles()
    arr=data.setdefault(g,[])
    if not arr or len(arr[-1]['positions'])>170000:arr.append(dict(positions=[],indices=[],uvs=[]))
    part=arr[-1];base=len(part['positions'])//3
    for v in me.vertices:
        x,y,z=ob.matrix_world@v.co
        u=sn*y+cs*z
        part['uvs'].extend([round(.5+x/sw,6),round(.5-(u-center)/sh,6)])
        if mode=='cabinet' and g!='架':
            x-=(int(g)%6-2.5)*122
            z-=(2-int(g)//6)*90
        if mode=='herbs':
            x-=offset[int(g)][0];y-=offset[int(g)][1]
        part['positions'].extend(round(f,3) for f in (x,z,-y))
    for t in me.loop_triangles:part['indices'].extend(base+i for i in t.vertices)
    ev.to_mesh_clear()
(out/(mode+'.json')).write_text(json.dumps(data,separators=(',',':')),encoding='utf8')
b.ops.render.render(write_still=True)
