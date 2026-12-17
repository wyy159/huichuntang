# Run this script on Spring.blend after editing the geometry.
import bpy, json
from pathlib import Path
here=Path(bpy.data.filepath).parent
def coords(v):return [round(f,5) for f in (v.x,v.z,-v.y)]
data=[]
deps=bpy.context.evaluated_depsgraph_get()
for o in bpy.context.scene.objects:
    if o.type not in ('MESH','CURVE') or o.hide_render:continue
    ev=o.evaluated_get(deps)
    M=ev.matrix_world
    me=ev.to_mesh();me.calc_loop_triangles()
    c=o.active_material.name if o.active_material else 'ae603aw'
    xyz=[k for v in me.vertices for k in coords(M@v.co)]
    idx=[i for tri in me.loop_triangles for i in tri.vertices]
    data.append([c,xyz,idx,o.get('lettering','')])
    ev.to_mesh_clear()
(here/'workmesh.json').write_text(json.dumps(data,separators=(',',':')),encoding='utf8')
print(len(data),'objects,',sum(len(d[2])//3 for d in data),'triangles')
