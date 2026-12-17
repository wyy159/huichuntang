"""blender -b --factory-startup --python artSource/doctor.py
Build the Five Leaves physician. Dimensions in (right, forward, up) in the design helpers.
"""
import bpy, json, math
from math import sin, cos, pi, radians
from pathlib import Path
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree
here=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
pivots={'body':[0,0,0],'leftArm':[-.228,.777,0],'rightArm':[.228,.777,0],'leftLeg':[-.116,.377,0],'rightLeg':[.116,.377,0]}
colors=dict(skin='ffbe88',ear='ef855d',rose='fa8667',nose='fe9c63',ink='382338',mouth='8d3e36',shine='fffef0',hair='f9f4e6',silver='d3d5d3',cream='fff2c4',teal='2bbb9e',jade='0c836f',dark='155963',pine='123d4d',silk='87ebca',gold='ffbe47',amber='cb682d',leather='9c4730',red='e64d35',leaf='a9df62')
mat={}; rgb={}
for key,h in colors.items():
    m=mat[key]=bpy.data.materials.new(key)
    rgb[m.name]=tuple(c/255 for c in bytes.fromhex(h))
    m.diffuse_color=tuple(((c+.055)/1.055)**2.4 for c in rgb[key])+(1,)
    m.roughness=.29 if key in ('ink','gold','jade') else .54
roots={}
for key,(x,z,f) in pivots.items():
    r=roots[key]=bpy.data.objects.new(key,None); scene.collection.objects.link(r)
    r.location=(x,-f,z); r.empty_display_size=.045
root=roots['body']
def point(p): return V((p[0],-p[1],p[2]))
def add(o,name,c,p=(0,0,0),rot=(0,0,0)):
    if not o.users_collection: scene.collection.objects.link(o)
    o.name=name; o.data.name=o.name; o.data.materials.append(mat[c]); o.parent=root
    o.location=point(p)-root.location; o.rotation_euler=tuple(map(radians,rot))
    if o.type=='MESH':
        for face in o.data.polygons: face.use_smooth=True
    return o
def egg(name,c,p,s,rot=(0,0,0),n=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=n//2,radius=1)
    o=add(bpy.context.object,name,c,p,rot); o.scale=s; return o
def stroke(name,c,ps,width):
    b=bpy.data.curves.new(name,'CURVE'); b.dimensions='3D'; b.resolution_u=4; b.bevel_depth=width; b.bevel_resolution=1; b.use_fill_caps=True
    line=b.splines.new('BEZIER');line.bezier_points.add(len(ps)-1)
    for v,p in zip(line.bezier_points,ps):
        v.co=point(p); v.handle_left_type=v.handle_right_type='AUTO';v.radius=p[3] if len(p)>3 else 1
    return add(bpy.data.objects.new(name,b),name,c)
def turn(name,c,rows,n=24):
    # Each row gives height, radii and optional moving centre, from bottom to top.
    pts=[]; faces=[]
    for j,row in enumerate(rows):
        z,w,d,x,f=(tuple(row)+(0,0))[:5]
        for i in range(n):
            a=i*2*pi/n;pts.append(point((x+w*cos(a),f-d*sin(a),z)))
            if j:
                u=(j-1)*n+i; v=(j-1)*n+(i+1)%n
                faces.append((u,v,v+n,u+n))
    faces.extend([tuple(reversed(range(n))),tuple(range(len(pts)-n,len(pts)))])
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(pts,[],faces);mesh.update()
    return add(bpy.data.objects.new(name,mesh),name,c)
turn('Herbalist coat','teal',[(.263,.258,.197),(.277,.288,.221),(.31,.29,.22),(.46,.26,.195),(.55,.239,.183),(.64,.249,.19),(.72,.262,.195),(.806,.248,.18),(.854,.203,.145),(.89,.126,.113)])
turn('Bound hem','dark',[(.254,.258,.2),(.264,.287,.222),(.288,.294,.225),(.3,.291,.223)])
turn('Hem embroidery','silk',[(.304,.293,.223),(.318,.291,.222)])
turn('Sash','dark',[(.486,.257,.2),(.498,.268,.209),(.574,.255,.202),(.586,.247,.191)])
turn('Braided belt cord','gold',[(.524,.267,.209),(.537,.266,.209)])
for s in (-1,1):
    stroke('Folded lapel','cream',[(s*.132,.06,.87),(s*.094,.161,.799),(0,.193,.69),(-s*.123,.168,.57)],.03)
    stroke('Lapel piping','jade',[(s*.158,.062,.86),(s*.12,.158,.78),(s*.025,.205,.68),(-s*.084,.196,.58)],.011)
egg('Sash setting','gold',(0,.213,.531),(.073,.028,.065));egg('Imperial jade','jade',(0,.235,.531),(.054,.021,.049));egg('Jade glint','silk',(-.014,.255,.546),(.014,.006,.009),n=10)
stroke('Cinnabar cord','red',[(0,.224,.5),(-.01,.23,.451),(.01,.234,.419)],.009)
egg('Tassel knot','gold',(.01,.234,.423),(.021,.02,.021),n=12)
turn('Tassel','red',[(.32,.031,.019,.025,.234),(.335,.032,.021,.025,.234),(.41,.014,.013,.01,.234)],12)
egg('Herb pouch','leather',(.176,.169,.432),(.103,.072,.109),(0,-13,25))
egg('Pouch flap','amber',(.19,.202,.47),(.106,.054,.068),(0,-13,25))
egg('Brass stud','gold',(.204,.253,.45),(.023,.014,.024),n=12)
for s,side in [(-1,'left'),(1,'right')]:
    root=roots[side+'Leg'];x=.116*s
    egg('Trousers','dark',(x,0,.254),(.105,.108,.151))
    egg('Sock','cream',(x,0,.143),(.083,.088,.076))
    egg('Cloth shoe','pine',(x,.032,.088),(.112,.159,.078))
    turn('Shoe sole','leather',[(0,.093,.138,x,.033),(.016,.113,.157,x,.033),(.037,.114,.159,x,.033),(.047,.109,.154,x,.033)],16)
    stroke('Shoe seam','gold',[(x-.085,.084,.109),(x,.095,.157),(x+.085,.084,.109)],.008)
    root=roots[side+'Arm']
    def sleeve(name,c,rows):
        turn(name,c,[(z,r,r*1.06,s*(.235+(.79-z)*.245),(.79-z)*.28) for z,r in rows],18)
    sleeve('Bell sleeve','teal',[(.415,.126),(.434,.134),(.53,.128),(.717,.114),(.785,.098),(.832,.064),(.843,.025)])
    sleeve('Wide cuff','dark',[(.389,.126),(.4,.14),(.455,.139),(.467,.134)])
    sleeve('Cuff braid','gold',[(.443,.142),(.457,.141)])
    sleeve('Inner sleeve','cream',[(.366,.098),(.378,.114),(.399,.118)])
    egg('Mitten','skin',(.335*s,.14,.329),(.093,.098,.099));egg('Thumb','skin',(.276*s,.202,.347),(.046,.049,.053),n=12)
root=roots['body']
# Rotate face and hair together toward the elevated hall camera.
face=bpy.data.objects.new('Portrait tilt',None);scene.collection.objects.link(face);face.parent=root;face.empty_display_size=.04
root=face
egg('Cheeks','skin',(0,.032,0),(.425,.398,.388),n=32)
egg('Cloud hair','silver',(0,-.088,.025),(.45,.388,.421),n=32)
egg('Crown','hair',(0,-.072,.148),(.445,.378,.329),n=28)
for s in [-1,1]:
    def mirror(ps):return [(s*x,*rest) for x,*rest in ps]
    egg('Ear','skin',(s*.409,.078,-.041),(.076,.055,.091))
    egg('Inner ear','ear',(s*.431,.122,-.042),(.035,.018,.053),n=12)
    egg('Temple','hair',(s*.378,.14,.087),(.071,.094,.19),(13,s*-12,0))
    stroke('Windswept fringe','hair',mirror([(.002,.231,.368,.39),(.122,.25,.356,1),(.272,.23,.287,1.19),(.378,.175,.153,.29)]),.079)
    stroke('Hair ribbon','silver',mirror([(.021,.294,.375,.1),(.15,.315,.371,.9),(.284,.3,.295,.9),(.354,.263,.209,.1)]),.014)
    egg('Glossy eye','ink',(s*.158,.398,.022),(.047,.028,.068),(0,0,s*21),20)
    egg('Eye star','shine',(s*.158-.009,.424,.047),(.014,.009,.017),n=12)
    egg('Peach blush','rose',(s*.256,.342,-.048),(.059,.015,.032),(7,0,s*38))
    stroke('Snow brow','hair',mirror([(.067,.408,.136,.44),(.131,.391,.164,1),(.20,.368,.162,.86),(.245,.347,.14,.14)]),.032)
    stroke('Silken moustache','hair',mirror([(0,.438,-.085,.65),(.049,.444,-.095,1),(.115,.418,-.133,.82),(.18,.383,-.123,.1)]),.039)
egg('Button nose','nose',(0,.432,-.044),(.061,.051,.049),n=20)
egg('Beard backing','silver',(0,.306,-.251),(.211,.101,.18))
turn('Cloud beard','hair',[(-.456,.018,.013,.033,.345),(-.424,.081,.035,.012,.354),(-.363,.139,.063,0,.359),(-.269,.191,.08,0,.355),(-.187,.195,.068,0,.367),(-.142,.138,.039,0,.381)],22)
stroke('Smile','mouth',[(-.072,.432,-.156,.38),(0,.443,-.185),(.072,.432,-.156,.38)],.015)
face.location=(0,0,1.229);face.rotation_euler.x=radians(-23)
root=roots['body']
egg('Topknot','hair',(0,-.139,1.767),(.194,.163,.146),n=24)
turn('Knot wrap','jade',[(1.638,.131,.136,0,-.137),(1.652,.159,.148,0,-.137),(1.707,.174,.157,0,-.137),(1.717,.153,.139,0,-.137)])
turn('Gold wrap','gold',[(1.684,.174,.159,0,-.137),(1.698,.176,.161,0,-.137)])
stroke('Hairpin','amber',[(-.285,-.125,1.699,.3),(0,-.124,1.759),(.248,-.124,1.812)],.018)
egg('Hairpin pearl','gold',(.231,-.124,1.81),(.036,.036,.036))
egg('Jade berry','jade',(.278,-.124,1.819),(.053,.052,.053))
for i in range(2):egg('Sprout','leaf' if i else 'teal',(.299+i*.033,-.125,1.868-i*.036),(.031,.022,.06),(0,22+i*49,0),12)
# Bake soft contact shading in rest pose from actual mesh geometry.
bpy.context.view_layer.update();graph=bpy.context.evaluated_depsgraph_get()
parts={k:dict(positions=[],colors=[],indices=[],pivot=p) for k,p in pivots.items()}
points=[];tris=[];samples=[]
for obj in scene.objects:
    if obj.type not in {'MESH','CURVE'}:continue
    key=(obj.parent if obj.parent!=face else face.parent).name
    part=parts[key];offset=len(part['positions'])//3;start=len(points)
    ev=obj.evaluated_get(graph);mesh=ev.to_mesh();mesh.calc_loop_triangles();M=ev.matrix_world;N=M.to_3x3().inverted().transposed()
    for v in mesh.vertices:
        p=M@v.co;points.append(p);samples.append((part,(N@v.normal).normalized(),obj.active_material.name))
        part['positions'].extend(round(a-b,5) for a,b in zip((p.x,p.z,-p.y),part['pivot']))
    for tri in mesh.loop_triangles:
        tris.append(tuple(start+i for i in tri.vertices));part['indices'].extend(offset+i for i in tri.vertices)
    ev.to_mesh_clear()
tree=BVHTree.FromPolygons(points,tris,all_triangles=True)
sun=V((-.45,-.58,.79)).normalized();half=V((-.23,-.84,.85)).normalized()
rays=[V((cos(i*2.4)*math.sqrt(1-z*z),sin(i*2.4)*math.sqrt(1-z*z),z)) for i in range(24) for z in [(i-11.5)/12]]
for p,(part,n,key) in zip(points,samples):
    occ=0;origin=p+n*.002
    for ray in rays:
        w=ray.dot(n)
        if w<=0:continue
        d=tree.ray_cast(origin,ray,.135)[3]
        if d!=None:occ+=w*(1-d/.135)/6
    lit=(.838+.115*n.z+.158*n.dot(sun))*(1-.29*occ)
    shine=max(0,n.dot(half))**18*(.26 if key in ('jade','gold','ink') else .055)
    part['colors'].extend([round(min(1,c*lit+shine),4) for c in rgb[key]]+[1])
for k,d in parts.items():
    n=len(d['positions'])//3;print(k,n,'verts',len(d['indices'])//3,'triangles')
    assert 0<n<60000 and len(d['colors'])==4*n and min(d['indices'])>=0 and max(d['indices'])<n and len(d['indices'])%3==0
h=[p.z for p in points];print('Height range',min(h),max(h));assert abs(min(h))<.001 and 1.87<max(h)<1.96
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active;space.shading.color_type='MATERIAL';space.overlay.show_overlays=False
        view=space.region_3d;view.view_location=(0,0,.955);view.view_distance=3.25;view.view_perspective='ORTHO';view.view_rotation=V((-4,24,-17)).to_track_quat('-Z','Y')
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(here/'Doctor.blend'),compress=True)
(here.parent/'assets/resources/hall/doctor.json').write_text(json.dumps(parts,allow_nan=False,separators=(',',':')),encoding='utf8')
