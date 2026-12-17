"""Blender 4.5 • orthographic bake for the cabinet camera. Run via desk.py."""
import bpy as b
from math import cos,sin,pi,tau,exp,radians
from mathutils import Vector
from pathlib import Path
import random, json, os

here=Path(__file__).resolve().parent
out=here.parents[1]/'assets/resources/hall'
rng=random.Random(204)
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=int(os.getenv('PAPER_SAMPLES','12'))
sc.cycles.max_bounces=3
sc.cycles.use_denoising=True
sc.view_settings.view_transform='Khronos PBR Neutral'
sc.view_settings.exposure=.12
sc.world=b.data.worlds.new('Skylight')
sc.world.use_nodes=True
sky=sc.world.node_tree.nodes.get('Background')
sky.inputs[0].default_value=(.79,.84,.94,1)
sky.inputs[1].default_value=.64
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGBA'
sc.render.film_transparent=True
W,H=1024,384
sc.render.resolution_x=W*2
sc.render.resolution_y=H*2
sc.render.resolution_percentage=100
b.context.preferences.filepaths.save_version=0

def rgb(c):
    return [(int(c[j:j+2],16)/255)**2.2 for j in [0,2,4]]+[1]
def material(key):
    if key in b.data.materials:return b.data.materials[key]
    m=b.data.materials.new(key)
    m.use_nodes=True
    n=m.node_tree.nodes
    link=m.node_tree.links.new
    bs=n.get('Principled BSDF')
    bs.inputs['Specular IOR Level'].default_value=.24
    bs.inputs['Roughness'].default_value=.55
    if key.endswith('.png'):
        tex=n.new('ShaderNodeTexImage')
        tex.image=b.data.images.load(str(here/key))
        tex.image.pack()
        tex.extension='EXTEND'
        link(tex.outputs[0],bs.inputs[0])
        bs.inputs['Roughness'].default_value=.89
        bs.inputs['Specular IOR Level'].default_value=.07
        return m
    base=rgb(key)
    bs.inputs[0].default_value=m.diffuse_color=base
    if key.endswith('j'):
        bs.inputs['Coat Weight'].default_value=.62
        bs.inputs['Coat Roughness'].default_value=.12
        bs.inputs['Roughness'].default_value=.23
    if key.endswith('m'):
        bs.inputs['Metallic'].default_value=.77
        bs.inputs['Roughness'].default_value=.38
    if key.endswith(('w','v','m')):
        tex=n.new('ShaderNodeTexCoord')
        mult=n.new('ShaderNodeVectorMath');mult.operation='MULTIPLY'
        mult.inputs[1].default_value={'w':(.018,.27,.25),'v':(.27,.018,.25),'m':(.32,.32,.32)}[key[-1]]
        link(tex.outputs['Object'],mult.inputs[0])
        noise=n.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=1
        noise.inputs['Detail'].default_value=3
        noise.inputs['Distortion'].default_value=.3
        link(mult.outputs[0],noise.inputs['Vector'])
        ramp=n.new('ShaderNodeValToRGB')
        for e,pos,k in zip(ramp.color_ramp.elements,[.27,.74],[.66,1.24] if key[-1]!='m' else [.83,1.07]):
            e.position=pos;e.color=[v*k for v in base[:3]]+[1]
        link(noise.outputs[0],ramp.inputs[0])
        link(ramp.outputs[0],bs.inputs[0])
        bump=n.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.15
        bump.inputs['Distance'].default_value=.43
        link(noise.outputs[0],bump.inputs['Height'])
        link(bump.outputs[0],bs.inputs['Normal'])
    return m

# All dimensions are in cabinet layout units. Pack both props into one atlas.
centres=[(-172,0,0,-219),(336,0,466,88)]
parts=[]
def mesh(name,c,v,f,bevel=0,export=True):
    data=b.data.meshes.new(name)
    data.from_pydata(v,[],f)
    obj=b.data.objects.new(name,data)
    sc.collection.objects.link(obj)
    obj.location=(centres[idx][0],0,0)
    data.materials.append(material(c))
    if bevel:
        mod=obj.modifiers.new('Edge wear','BEVEL')
        mod.width=bevel;mod.segments=3
        obj.modifiers.new('Normals','WEIGHTED_NORMAL')
    if export:parts.append((idx,obj))
    return obj

def solid(name,c,path,z,h,r=0,export=True):
    count=len(path)
    if sum(x*path[(j+1)%count][1]-y*path[(j+1)%count][0] for j,(x,y) in enumerate(path))<0:
        path=list(reversed(path))
    v=[(x,y,k) for k in (z-h,z) for x,y in path]
    f=[tuple(range(count-1,-1,-1)),tuple(range(count,count*2))]
    f.extend((j,(j+1)%count,(j+1)%count+count,j+count) for j in range(count))
    return mesh(name,c,v,f,r,export)
def rect(x,y,w,h,k):
    a=w/2;g=h/2
    return [(x+u,y+v) for u,v in [(-a+k,-g),(a-k,-g),(a,-g+k),(a,g-k),(a-k,g),(-a+k,g),(-a,g-k),(-a,-g+k)]]
def slab(name,c,x,y,z,w,h,t,k=2,r=1,export=True):
    return solid(name,c,rect(x,y,w,h,k),z,t,r,export)
def rail(c,x,y,z,w,h,k,band,t,r):
    a=rect(x,y,w,h,k);b=rect(x,y,w-2*band,h-2*band,max(k-band*.5,1))
    v=[(u,v,p) for p in (z-t,z) for path in (a,b) for u,v in path]
    f=[]
    for j in range(8):
        i=(j+1)%8
        f.extend([(j,i,i+16,j+16),(i+8,j+8,j+24,i+24),(j+16,i+16,i+24,j+24),(i,j,j+8,i+8)])
    mesh('Raised rim',c,v,f,r)
def stud(x,y,z,r,c):
    n=12
    v=[(x+q*r*cos(t*tau/n),y+q*r*sin(t*tau/n),z+u*r) for q,u in [(1,-.1),(1,.24),(.7,.62),(.34,.76)] for t in range(n)]
    f=[(j*n+t,j*n+(t+1)%n,(j+1)*n+(t+1)%n,(j+1)*n+t) for j in range(3) for t in range(n)]
    f.append(tuple(range(n*3,n*4)))
    mesh('Hammered stud',c,v,f,export=False)
def jade(x,y,z,r):
    b.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=r,
        location=(centres[idx][0]+x,y,z))
    bead=b.context.object
    bead.scale.z=.74
    bead.data.materials.append(material('176456j'))
    for face in bead.data.polygons:face.use_smooth=True
def cord(name,c,coords,r):
    path=b.data.curves.new(name,'CURVE')
    path.dimensions='3D'
    path.resolution_u=6
    path.bevel_depth=r
    path.bevel_resolution=2
    spline=path.splines.new('BEZIER')
    spline.bezier_points.add(len(coords)-1)
    for p,point in zip(spline.bezier_points,coords):
        p.co=point
        p.handle_left_type=p.handle_right_type='AUTO'
    ob=b.data.objects.new(name,path)
    ob.location=(centres[idx][0],0,0)
    sc.collection.objects.link(ob)
    path.materials.append(material(c))
def sheet(c,w,h,z,theta=0,dx=0,dy=0,front=False):
    # Softly cockled mulberry stock; actual curved and lifted paper edges.
    nx,ny=(72,22) if not idx else (32,40)
    k=17 if idx else 30
    v=[];f=[];uv=[]
    for j in range(ny+1):
        for i in range(nx+1):
            u=i/nx;t=j/ny
            a=(u-.5)*w;g=(t-.5)*h
            rx=w/2-abs(a);ry=h/2-abs(g)
            if front:
                # Dog-ear is cut along a diagonal, not painted over the rectangle.
                dist=(w/2-a)+(h/2+(g if idx else -g))
                cut=max(0,k-dist)
                a-=cut*.5;g+=cut*(.5 if idx else -.5)
            a+=exp(-rx/7)*(.45*sin(g*.12)+rng.uniform(-.35,.35))
            g+=exp(-ry/7)*(.48*sin(a*.13)+rng.uniform(-.44,.44))
            lift=exp(-rx/10)*(2.5+1.2*sin(g*.07))+exp(-ry/9)*(1.8+1.3*sin(a*.065))
            if not front:lift*=.34
            if not idx and front:
                lift+=2.6*exp(-abs(abs(a)-148)/8)+1.1*exp(-abs(g-8)/5)
                lift+=3.8*exp(-rx/5)*(.7+.3*sin(g*.09))
            lift+=.31*sin(a*.13+g*.09)+.21*sin(g*.19+a*.02)
            v.append((a*cos(theta)-g*sin(theta)+dx,g*cos(theta)+a*sin(theta)+dy,z+lift))
            uv.append((u,t))
            if i*j:
                q=j*(nx+1)+i
                f.append((q-nx-2,q-nx-1,q,q-1))
    obj=mesh('Prescription' if idx else 'Wrapping sheet',c,v,f)
    for face in obj.data.polygons:face.use_smooth=True
    if front:
        layer=obj.data.uv_layers.new()
        for loop in obj.data.loops:layer.data[loop.index].uv=uv[loop.vertex_index]
    thickness=obj.modifiers.new('Paper edge','SOLIDIFY')
    thickness.thickness=.52
    if front:
        s=-1 if idx else 1
        a=w/2;g=h/2
        mesh('Turned corner','f2deae',[(a-k,s*g,z+3.7),(a,s*(g-k),z+(4 if idx else 8)),(a-k+2,s*(g-k+3),z+13)],[(0,1,2)] if idx else [(2,1,0)])


dark='4b1e18w';red='903f25w';teak='ac5a34w';brass='b17a35m';light='edb657m';bronze='784117m'
def corners(w,h,z,length):
    for a in [-1,1]:
        for s in [-1,1]:
            L=length
            outline=[(0,12),(12,0),(L,0),(L,8),(L-5,8),(L-8,12),(16,12),(12,16),(12,L-8),(8,L-5),(8,L),(0,L)]
            solid('Corner binding',brass,[(a*(w/2-x),s*(h/2-y)) for x,y in outline],z,3,.8)
            for x,y in [(11,11),(L-8,5),(5,L-8)]:
                stud(a*(w/2-x),s*(h/2-y),z,2.3,light)
# Mortised wrapping tray, front fascia, inset bed, bronze shoes, stack of paper.
idx=0
slab('Base',dark,0,-11,1,638,164,12,16,3)
slab('Apron',red,0,-6,4,646,164,8,15,2)
slab('Lip',brass,0,-4,5,646,162,2,14,.7)
slab('Bed','6b301cw',0,0,8,650,160,5,13,2)
rail(dark,0,0,10,650,160,13,8,6,1.5)
rail(teak,0,0,12,646,156,12,5,4,1.2)
rail(brass,0,0,12.5,641,151,10,1.4,1.5,.35)
for a in [-1,1]:
    slab('Rosewood end','913f26v',a*313,0,12,22,141,6,6,2)
    slab('Recess',dark,a*313,0,13,14,79,3,6,1.1)
    slab('Handle',brass,a*313,0,16,10,72,4,4,1.6)
    slab('Grip','542219v',a*313,0,17,6,55,2,2.8,.8)
    for h in (-31,31):stud(a*313,h,16,1.7,light)
corners(650,160,15,34)
for c,x,y,t,z in [('a97d48',0,-1,-.35,9.2),('dbb780',-2,-1,.37,10.5),('bb905b',1,-1,-.18,11.7),('ca9d64',0,-1,.16,13)]:
    sheet(c,591,133,z,radians(t),x,y)
sheet('wrapping.png',580,130,15,front=True)

# Handheld prescription board. The clamp, backing sheets, side cord and tassel are raised.
idx=1
slab('Backing',dark,0,-4,1,288,333,10,16,3)
slab('Frame',red,0,0,6,288,332,7,16,2.5)
rail(dark,0,0,8,285,330,15,7,4,1)
rail(brass,0,0,8.8,280,325,13,1.9,2,.5)
slab('Well','552317v',0,-1,8,265,307,4,8,1.5)
corners(285,330,11,34)
for c,z,ang,x,y in [('b78c56',10,.8,1,-2),('e9c992',11.5,-.62,-1,-2),('d5a969',13,.52,1,-1)]:
    sheet(c,252,295,z,radians(ang),x,y)
sheet('prescription.png',250,294,15,front=True)
# Ruyi silhouette with a jade centre rivet.
for scale,c,z in [(1,bronze,24),(.95,light,26),(.84,brass,27)]:
    half=[(0,171),(15,171),(21,165),(34,165),(38,160),(49,160),(54,155),(54,139),(49,134),(26,134),(21,131),(10,131),(6,127),(0,125)]
    path=half+[(-a,g) for a,g in half[-2:0:-1]]
    solid('Brass paper clip',c,[(x*scale,148+(y-148)*scale) for x,y in path],z,5,1.4)
for a in [-1,1]:
    stud(a*39,147,27,3.8,light)
    cord('Ruyi','734315m',[(a*x,g,27.2) for x,g in [(12,149),(19,156),(29,154),(31,148),(26,145),(23,148),(25,150)]],1.05)
    cord('Chasing',light,[(a*x,g,27.3) for x,g in [(12,145),(22,139),(33,141)]],.85)
stud(0,149,27,13,bronze)
stud(0,149,30,11,light)
jade(0,149,34,8.8)
# A red braided loop fastens the tassel to the brass pin.
for side in [-1,1]:
    cord('Braid','992519',[(132,128,14),(133+side*5,118,16),(133+side*4,105,17),(133,95,18)],1.7)
stud(132,128,15,4.3,light)
stud(133,93,17,6.6,light)
jade(133,87,20,6.9)
for i in range(34):
    t=i/33-.5
    cord('Silk fringe',rng.choice(['af2f1b','942316','bd3820','8b231c']),
         [(133+6*t,83,19),(133+10*t,72,19),(132+12*t,54,18),(131+15*t,40+rng.uniform(-2,2),17)],.8)
slab('Silk binding',brass,133,78,21,11,6,4,1,1,False)
# Projected UVs. Board relief stays in the world depth buffer. Small fixtures,
# paper thickness, curved strands and highlights are baked into the albedo.
cam=b.data.cameras.new('Cabinet camera')
cam.type='ORTHO';cam.ortho_scale=W;cam.clip_end=4000
eye=b.data.objects.new('Top',cam);sc.collection.objects.link(eye);sc.camera=eye;eye.location=(0,0,1200)
for pos,power,size,col in [((-380,525,785),870000,430,(1,.88,.72)),((540,20,560),195000,450,(1,.93,.83)),((180,-420,150),155000,290,(1,.71,.42))]:
    lamp=b.data.lights.new('Softbox',type='AREA')
    lamp.energy=power;lamp.size=size;lamp.color=col
    ob=b.data.objects.new('Softbox',lamp);sc.collection.objects.link(ob)
    ob.location=pos;ob.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
sc.render.filepath=str(out/'desk-paint.png')
b.ops.wm.save_as_mainfile(filepath=str(here/'PaperProps.blend'),compress=True)
part=dict(positions=[],indices=[],uvs=[])
for i,obj in parts:
    # The orthographic silhouette is unchanged by the tiny bevels.
    m=obj.data;m.calc_loop_triangles()
    ox,oy,cx,cy=centres[i]
    start=len(part['positions'])//3
    for vert in m.vertices:
        x,y,z=vert.co
        part['positions'].extend([round(x+cx,2),round(y+cy,2),round(z+95,2)])
        part['uvs'].extend([round(.5+(x+ox)/W,6),round(.5-(y+oy)/H,6)])
    for tri in m.loop_triangles:part['indices'].extend(j+start for j in tri.vertices)
assert len(part['positions'])<65535*3
(out/'desk.json').write_text(json.dumps({'paper':[part]},separators=(',',':')))
b.ops.render.render(write_still=True)

