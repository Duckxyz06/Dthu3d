"""Read-only consistency check for the delivered evidence."""
from pathlib import Path
import json,math,itertools
root=Path(__file__).resolve().parents[1]
load=lambda k:json.loads((root/'logs'/(k+'.json')).read_text(encoding='utf8'))
for k,v in load('cameras').items():
    for field in ('pos','target','hour','pr','fov'):
        a,b=v['before'][field],v['after'][field]
        assert a==b or isinstance(a,list) and math.dist(a,b)<1e-5,(k,field)
    for s in ('before','after'):
        p=root/s/(k+'.jpg')
        assert p.read_bytes()[:2]==bytes.fromhex('ffd8') and p.stat().st_size>10000,k
for part in ['after','mob4']:
    d=load(part)
    assert not d['failures'] and not d['errors'] and all(d['fonts'])
    assert len(d['routes'])==9 and all('Đã tới' in r['status'] and r['tries']==0 for r in d['routes'])
    assert d['routes'][0]['end'][2]>85.53 and any(r['id']=='Căn tin Chị Cương' for r in d['routes'])
    t=d['bench']['times']
    assert len(t)==16 and abs(d['bench']['fps']-16000/sum(t))<.001
geo=load('geometry')
assert not geo['tests']['hits'] and geo['tests']['hinge'] and geo['tests']['motor']
for k in ['clearance','plants']:
    group=geo[k]
    if k=='plants':
        for i in group:i['spread']=i['s']*dict(urn=.6,tree=2.4,pot=.77,bonsai=1.3)[i['type']]
    smallest=min(math.hypot(a['x']-b['x'],a['z']-b['z'])-a['spread']-b['spread'] for a,b in itertools.combinations(group,2))
    assert smallest>.05
    print(k,len(group),round(smallest,3))
print('OK',len(load('cameras')),'pairs')
