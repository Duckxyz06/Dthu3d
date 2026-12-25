"""Blender 4.3+ - run with blender -b --factory-startup --python tools/build_h3.py
The source GLB stays intact. Export only the close-range profile meshes,
sharing the original H3 local axes and the same pivot at ground level.
"""
import bpy, bmesh, json, struct, math
from pathlib import Path
from mathutils import Vector
from collections import defaultdict
base=Path(__file__).resolve().parents[1]
glb=base/'models'/'h3.glb'
source=base/'source'
source.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.import_scene.gltf(filepath=str(glb),merge_vertices=False)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
for obj in list(scene.objects):
    if obj.name in {'H3_LOD1','H3_LOD2'}:
        obj.hide_set(True)
        obj.hide_render=True
bpy.ops.object.select_all(action='DESELECT')
# Read the indexed panes from the original atlas rather than rounding pitches.
raw=glb.read_bytes()
n=struct.unpack_from('<I',raw,12)[0]
g=json.loads(raw[20:20+n])
def read(i):
    a=g['accessors'][i]
    view=g['bufferViews'][a['bufferView']]
    pos=28+n+view.get('byteOffset',0)+a.get('byteOffset',0)
    fmt='<'+{'VEC3':'3','SCALAR':'1'}[a['type']]+{5126:'f',5123:'H',5125:'I'}[a['componentType']]
    return [struct.unpack_from(fmt,raw,pos+i*view.get('byteStride',struct.calcsize(fmt))) for i in range(a['count'])]
node=next(v for v in g['nodes'] if v['name']=='H3_LOD0')
p=next(p for p in g['meshes'][node['mesh']]['primitives'] if g['materials'][p['material']]['name']=='H3_Windows')
verts=read(p['attributes']['POSITION'])
idx=[k[0] for k in read(p['indices'])]
parts=defaultdict(list)
for i in range(0,len(idx),6):
    quad=[Vector(verts[j]) for j in set(idx[i:i+6])]
    assert len(quad)==4
    center=sum(quad,Vector())*.25
    x,h,z=center
    low=min(q.y for q in quad)
    if abs(x+17.922)<.003:side='Wing';normal=Vector((-1,0,0))
    elif abs(x-17.992)<.003:side='East';normal=Vector((1,0,0))
    elif abs(z+12.972)<.003:side='Rear';normal=Vector((0,0,-1))
    elif abs(z-12.372)<.003:side='Front';normal=Vector((0,0,1))
    else:raise ValueError('Changed window plane')
    tangent=Vector((normal.z,0,-normal.x))
    half=max((q-center).dot(tangent) for q in quad)
    center.y=low
    parts[side].append((center,normal,tangent,half))
# A sloped cap folds down outside the existing 18.5 cm projecting sill.
# No replacement walls, second pane or new opening.
coat=bpy.data.materials.new('H3_PowderCoat')
coat.use_nodes=True
shader=coat.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value=(.61,.65,.652,1)
shader.inputs['Metallic'].default_value=.26
shader.inputs['Roughness'].default_value=.46
profile=[(.136,.022),(.318,.009),(.330,.001),(.330,-.054),(.322,-.062),(.315,-.055),(.315,.003),(.136,.012)]
for side,records in parts.items():
    v=[]; f=[]
    for center,normal,tangent,half in records:
        start=len(v); loop=len(profile)
        for sign in [-1,1]:
            for depth,rise in profile:
                point=center+tangent*(half+.044)*sign+normal*depth+Vector((0,rise,0))
                v.append((point.x,-point.z,point.y))
        for j in range(loop):
            a=start+j;b=start+(j+1)%loop
            f.append((a,b,b+loop,a+loop))
        for j in [start,start+loop]:
            f.append(tuple(range(j,j+loop)))
    mesh=bpy.data.meshes.new('Sill_'+side);mesh.from_pydata(v,[],f);mesh.update()
    bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges)
    bm.to_mesh(mesh);bm.free()
    obj=bpy.data.objects.new('H3_Drip_'+side,mesh);scene.collection.objects.link(obj)
    obj.data.materials.append(coat)
    uv=mesh.uv_layers.new(name='UV_Metre')
    for face in mesh.polygons:
        axis=max(range(3),key=lambda j:abs(face.normal[j]))
        for j in face.loop_indices:
            co=mesh.vertices[mesh.loops[j].vertex_index].co
            uv.data[j].uv=(co[(axis+1)%3],co[(axis+2)%3])
        face.use_smooth=True
    bevel=obj.modifiers.new('Edge 1.6 mm','BEVEL')
    bevel.width=.0016;bevel.segments=1;bevel.limit_method='ANGLE';bevel.angle_limit=.6;bevel.harden_normals=True
    weighted=obj.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    weighted.keep_sharp=True
    obj.select_set(True);bpy.context.view_layer.objects.active=obj
    print('PROFILE',side,len(records))
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(source/'KhatVong.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(base/'models'/'h3-detail.glb'),export_format='GLB',
    use_selection=True,export_apply=True,export_yup=True,export_texcoords=True,export_normals=True)
