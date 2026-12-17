section('06  Orthographic rig')
scene.render.engine='CYCLES'
scene.cycles.samples=samples
scene.render.use_persistent_data=True
# Evaluate the fixed portrait surfaces once for all cameras.
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
for o in list(scene.objects):
    if o.type=='MESH' and len(o.modifiers):
        newme=bpy.data.meshes.new_from_object(o.evaluated_get(deps),depsgraph=deps,preserve_all_data_layers=True)
        o.modifiers.clear()
        o.data=newme
scene.cycles.use_denoising=True
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.035
scene.cycles.max_bounces=3
scene.cycles.diffuse_bounces=2
scene.cycles.glossy_bounces=1
scene.render.film_transparent=True
scene.render.resolution_x=height*3//4
scene.render.resolution_y=height
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='Khronos PBR Neutral'
scene.view_settings.exposure=-.15
scene.world=bpy.data.worlds.new('Ambient')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.91,.94,1,1)
bg.inputs[1].default_value=.438
def area(name,pos,energy,size,h):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=energy
    data.shape='DISK'
    data.size=size
    data.color=linear(h)
    o=bpy.data.objects.new(name,data)
    group.objects.link(o)
    o.location=pos
    o.rotation_euler=(V((0,0,1.14))-o.location).to_track_quat('-Z','Y').to_euler()
    return o
lights=[area('Silk window',(-2.55,-3.3,4.6),292,3,'ffefdd'),area('Fill',(2.9,-2,2),83,3.3,'e5f6ff'),area('Rim',(1,2.6,4.2),228,2.5,'fff7df'),area('Softbox',(-.2,-3.4,1.7),40,2.5,'fff7ed')]
coords=[o.location.copy() for o in lights]
cam=bpy.data.cameras.new('Orthographic')
cam.type='ORTHO'
ob=bpy.data.objects.new('Orthographic',cam)
group.objects.link(ob)
scene.camera=ob
def camera(turn,tilt,z,scale):
    R=Matrix.Rotation(radians(turn),3,'Z')
    target=V((0,0,z))
    ob.location=target+R@V((0,-6*cos(radians(tilt)),6*sin(radians(tilt))))
    ob.rotation_euler=(target-ob.location).to_track_quat('-Z','Y').to_euler()
    cam.ortho_scale=scale
    for co,lamp in zip(coords,lights):
        lamp.location=R@co
        lamp.rotation_euler=(V((0,0,1.14))-lamp.location).to_track_quat('-Z','Y').to_euler()
for key in args[2:]:
    turn={'front':0,'left':90,'right':-90,'back':180,'detail':26,'angle':35,'hair':135,'hall':27,'face':0,'profile':90}[key]
    tilt={'detail':6,'hall':32,'hair':12,'angle':4}.get(key,0)
    close=key in ['detail','hair','face','profile']
    scene.render.resolution_y=min(1440,height) if close else height
    scene.render.resolution_x=min(1440,height) if close else height*3//4
    camera(turn,tilt,1.485 if close else 1,1.12 if close else 2.24)
    scene.render.filepath=str(out/(key+'.png'))
    bpy.ops.render.render(write_still=True)
if height>=2000 and 'front' in args:
    camera(0,0,1,2.24)
    scene.render.filepath='//renders/front.png'
    scene.render.resolution_y=height
    scene.render.resolution_x=height*3//4
    for a in bpy.context.screen.areas:
        if a.type=='VIEW_3D':
            sp=a.spaces.active
            sp.shading.color_type='MATERIAL'
            sp.overlay.show_overlays=False
            sp.region_3d.view_location=(0,0,1.)
            sp.region_3d.view_distance=3.1
            sp.region_3d.view_perspective='CAMERA'
    bpy.ops.wm.save_as_mainfile(filepath=str(here/'Physician.blend'),compress=True)

