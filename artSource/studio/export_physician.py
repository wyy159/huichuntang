"""Export editable Physician.blend geometry, two weights and local animation keys to Cocos."""
import bpy,json
from mathutils import Matrix
from pathlib import Path

src=Path(bpy.data.filepath).parent
scene=bpy.context.scene
rig=bpy.data.objects['Physician']
joints=list(rig.data.bones)
ids={b.name:i for i,b in enumerate(joints)}
assert len(ids)==16
xyz=Matrix(((1,0,0),(0,0,1),(0,-1,0)))
def vec(values,scale=10000):
    return [round(x*scale) for x in values]
data={'joints':[[b.name,ids[b.parent.name] if b.parent else -1,*vec(xyz @ b.head_local)] for b in joints],
      'p':[],'c':[],'i':[],'n':[],'w':[],'clips':{}}
for obj in rig.children:
    if obj.type!='MESH':continue
    mesh=obj.data
    mesh.calc_loop_triangles()
    colors=mesh.color_attributes['Dye'].data
    base=len(data['p'])//3
    for v in mesh.vertices:
        data['p']+=vec(xyz @ (obj.matrix_local @ v.co))
        data['n']+=vec(xyz @ (obj.matrix_local.to_3x3().inverted().transposed() @ v.normal).normalized(),127)
        data['c']+=vec(colors[v.index].color_srgb[:3],255)
        w=sorted([(g.weight,ids[obj.vertex_groups[g.group].name]) for g in v.groups if g.weight>.00001],reverse=True)
        assert 1<=len(w)<=2 and abs(sum(x for x,_ in w)-1)<.001
        data['w']+=[w[0][1],w[-1][1],round(255*w[0][0])]
    for tri in mesh.loop_triangles:
        data['i'].extend(base+i for i in tri.vertices)
assert max(data['i'])<len(data['p'])//3<65536
old=rig.animation_data.action
current=scene.frame_current
for name,step in [('Rest',3),('Stride',1),('Carry',3),('Script',1)]:
    clip=bpy.data.actions[name]
    rig.animation_data.action=clip
    frames=[]
    for f in range(1,int(clip.frame_range[1]),step):
        scene.frame_set(f)
        anim=vec(xyz @ (rig.pose.bones['hips'].head-rig.data.bones['hips'].head_local))
        for b in joints:
            orient=xyz @ b.matrix_local.to_3x3()
            q=(orient @ rig.pose.bones[b.name].matrix_basis.to_3x3() @ orient.transposed()).to_quaternion()
            anim+=vec((q.x,q.y,q.z,q.w))
        frames.append(anim)
    data['clips'][name]=frames
rig.animation_data.action=old
scene.frame_set(current)
target=src.parents[1]/'assets/resources/hall/physician.json'
target.write_text(json.dumps(data,separators=(',',':')),'utf8')
print('Physician:',len(data['p'])//3,'vertices',len(data['i'])//3,'faces',[(k,len(v)) for k,v in data['clips'].items()])
