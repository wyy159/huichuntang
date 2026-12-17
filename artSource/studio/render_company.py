"""Render a labeled seven-character modeling sheet from Company.blend."""
from pathlib import Path
import sys
import bpy
from mathutils import Vector

src=Path(__file__).resolve().parent
argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
pose=argv[0] if argv else 'Rest'
pose_frame={'Rest':1,'Stride':5,'Sit':12}.get(pose,1)
out=src/'views'/('customer-cast.png' if pose=='Rest' else f'customer-cast-{pose.lower()}.png')
scene=bpy.context.scene
for rig in (obj for obj in scene.objects if obj.type=='ARMATURE'):
    clip=next((action for action in bpy.data.actions if action.name.endswith(' · '+pose)
               and action.name.startswith(rig.name.split('·',1)[-1].strip()+' · ')),None)
    if clip and rig.animation_data:
        rig.animation_data.action=clip
scene.frame_set(pose_frame)
scene.view_layers.update()
scene.render.engine='BLENDER_EEVEE_NEXT'
scene.render.resolution_x=1800
scene.render.resolution_y=760
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.render.film_transparent=False
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=0
scene.view_settings.gamma=1

world=bpy.data.worlds.new('Warm studio')
world.use_nodes=True
background=next(n for n in world.node_tree.nodes if n.type=='BACKGROUND')
background.inputs['Color'].default_value=(.22,.29,.31,1)
background.inputs['Strength'].default_value=.35
scene.world=world

def point(obj,location,target):
    obj.location=location
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def area(name,location,energy,size,color,target):
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.energy=energy
    lamp.shape='DISK'
    lamp.size=size
    lamp.color=color
    obj=bpy.data.objects.new(name,lamp)
    scene.collection.objects.link(obj)
    point(obj,location,target)

area('Softbox left',(-4,-4,7),350,5,(1,.78,.59),(0,0,1))
area('Sky fill',(3,-2,5),220,4,(.62,.80,1),(0,0,1))
area('Warm rim',(0,3,5),350,3,(1,.83,.58),(0,0,1))

groundmat=bpy.data.materials.new('Warm paper backdrop')
groundmat.diffuse_color=(.55,.47,.35,1)
groundmat.use_nodes=True
groundmat.node_tree.nodes.clear()
groundout=groundmat.node_tree.nodes.new('ShaderNodeOutputMaterial')
groundshader=groundmat.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
groundshader.inputs['Base Color'].default_value=(.55,.47,.35,1)
groundshader.inputs['Roughness'].default_value=1
groundmat.node_tree.links.new(groundshader.outputs['BSDF'],groundout.inputs['Surface'])
bpy.ops.mesh.primitive_plane_add(size=40,location=(0,0,-.045))
floor=bpy.context.object
floor.name='Preview ground'
floor.data.materials.append(groundmat)

fontpath=Path('C:/Windows/Fonts/msyh.ttc')
font=bpy.data.fonts.load(str(fontpath)) if fontpath.exists() else bpy.data.fonts.get('Bfont')
labels=['老郎中','小学徒','中年男子','年轻女子','老年患者','小掌柜','普通百姓']
for i,label in enumerate(labels):
    text=bpy.data.curves.new(label,'FONT')
    text.body=label
    text.font=font
    text.size=.15
    text.align_x='CENTER'
    text.extrude=.0008
    obj=bpy.data.objects.new(label,text)
    scene.collection.objects.link(obj)
    facing=Vector((0,-11,3.1)).to_track_quat('Z','Y')
    obj.location=Vector(((i-3)*1.23,-.31,.04))+facing @ Vector((0,.10,0))
    obj.rotation_euler=facing.to_euler()
    textmat=bpy.data.materials.new(label+' ink')
    textmat.diffuse_color=(.12,.09,.07,1)
    textmat.use_nodes=True
    textmat.node_tree.nodes.clear()
    textout=textmat.node_tree.nodes.new('ShaderNodeOutputMaterial')
    textshader=textmat.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
    textshader.inputs['Base Color'].default_value=(.12,.09,.07,1)
    textshader.inputs['Roughness'].default_value=1
    textmat.node_tree.links.new(textshader.outputs['BSDF'],textout.inputs['Surface'])
    text.materials.append(textmat)

camera_data=bpy.data.cameras.new('Character sheet camera')
camera=bpy.data.objects.new('Character sheet camera',camera_data)
scene.collection.objects.link(camera)
camera_data.type='ORTHO'
camera_data.ortho_scale=9.95
point(camera,(0,-11,4.1),(0,0,1.0))
scene.camera=camera

scene.camera.data.lens=50
scene.render.filepath=str(out)
scene.render.image_settings.color_depth='8'
scene.render.resolution_percentage=100
bpy.ops.render.render(write_still=True)
print('Rendered',out)
