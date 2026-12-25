import struct,json,hashlib,re,sys,pathlib,subprocess
from PIL import Image
root=pathlib.Path(sys.argv[1])
report={}
for f in sorted(root.rglob('*')):
 if not f.is_file():continue
 data=f.read_bytes();name=str(f.relative_to(root)); x=report[name]={'bytes':len(data),'hash':hashlib.sha256(data).hexdigest()}
 if f.suffix=='.glb':
  _,v,size,l,_=struct.unpack('<5I',data[:20]);g=json.loads(data[20:20+l]);assert size==len(data) and v==2
  x.update(nodes=len(g['nodes']),names=[n.get('name','') for n in g['nodes']],materials=[m.get('name','') for m in g.get('materials',[])],meshes=len(g['meshes']),tris=sum(g['accessors'][p.get('indices',p['attributes']['POSITION'])]['count']//3 for m in g['meshes'] for p in m['primitives']),images=len(g.get('images',[])))
  print(name,x['nodes'],x['meshes'],x['tris'],len(x['materials']),x['images'])
  if 'h3.' in name: print(x['names'][:38],x['materials'])
 elif f.suffix in ['.jpg','.webp','.png']:
  im=Image.open(f);im.load();x['resolution']=im.size
 elif f.suffix in ['.js','.html','.css','.md','.txt']:
  s=data.decode('utf8');x.update(lines=len(s.splitlines()),imports=re.findall(r'(?:from|import)\s*["\x27](.*?)["\x27]',s),exports=re.findall(r'export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)',s),functions=re.findall(r'\bfunction\s+(\w+)\s*\(',s),assets=list(set(re.findall(r'\b(?:textures|models|audio|media|anh|fonts)/[\w/.-]+',s))))
  if f.suffix=='.js':
   subprocess.run(['node','--check','--input-type=module'],input=data,check=True)
   print(f.stem,x['lines'],len(x['functions']),','.join(x['exports']))
pathlib.Path(str(root)+'-inventory.json').write_text(json.dumps(report,indent=1,ensure_ascii=False))
