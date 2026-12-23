"""Read the stage 16 satellite mosaic locally. Persist observations, not imagery."""
from pathlib import Path
import json,sys,xml.etree.ElementTree as ET
sys.path.extend(['output/xtu-tools/geo','output/xtu-tools/python'])
from PIL import Image
import numpy as np
import shapely as S
from shapely.geometry import Polygon,LineString,Point
D=Path('output/xtu-detail')
D.mkdir(exist_ok=True)
data=json.loads(Path('output/xtu-fusion/layout.json').read_text('utf8'))
existing={s['id'] for s in data['fusion']['sites']}
blocks=[b for b in data['blocks'] if b[0] not in existing]
assert len(blocks)==107
ways={int(w.get('id')):{t.get('k'):t.get('v') for t in w.findall('tag')} for w in ET.parse('output/geo/osm.xml').findall('way')}
im=np.asarray(Image.open('output/geo/xtu17.png').convert('RGB'),dtype=float)
assert im.shape[:2]==(2048,2048)
# Local review log, in the order of the archived map features. A = clear roof,
# B = partly obscured, C = insufficient resolution. Codes are visual estimates.
review="""
Bwhite Bgray Bgray Aeye Cgray Bgray Bgray
Bgray Bgray Bpatch Bgray Bgray Cgray Bgray
Bwhite Cgray Bgray Bpatch Bwhite Bgray Bgray
Bgray Ared Ared Bred Bgray Bgray Bgray
Bgray Bgray Bgray Bgray Bgray Bgray Bpatch
Bgray Bgray Bgray Bgray Bgray Bgray Bgray
Awhite Bgray Bgray Bgray Bgray Ahall Ared
Bred Bgray Bwhite Bwhite Bgray Bgray Bgray
Bgray Bgray Ared Aquay Acourt Agray Bgray
Awhite Bred Bpatch Awhite Cgray Cgray Cgray
Cgray Cgray Bwhite Cgray Cgray Ablue Bgray
Cgray Bpatch Bpatch Cgray Cgray Bgray Cgray
Cgray Cgray Cgray Cgray Cgray Cwhite Acourt
Acourt Cgray Bwhite Bwhite Cgray Bred Bred
Cgray Cgray Acover Cgray Bwhite Awhite Awhite
Awhite Bred
""".split()
assert len(review)==len(blocks)
# Profile, visible levels, nominal storey pitch (m), nominal window bay (m).
params={
 'clinic':(4,3.7,3.6),'lab':(5,3.85,3.85),'engineering':(4,3.95,4.2),
 'union':(4,4.35,3.65),'dorm':(6,3.15,3.45),'housing':(6,3.1,3.5),
 'hall':(2,6.6,5.2),'canteen':(2,4.55,4.2),'garden':(1,5.1,3.1),
 'school':(5,3.7,3.65),'shed':(1,3.45,3.1),'shop':(2,3.8,3.4),
 'hotel':(5,3.45,3.6),'cover':(1,5.5,5.2),'report':(1,8.1,3.7),
 'office':(4,3.6,3.7),'lecture':(5,3.75,3.75),'villa':(2,3.4,3.4),
 'bank':(2,4.1,3.9),'link':(2,3.45,3.4),'business':(5,3.85,4.1)}
ids={
 'clinic':[1],'lab':[2,5,6,50,77,91],'engineering':[3],'union':[4],
 'dorm':[8,9,11,12,13,15,17,18,19,20,42,44,45,59,62,79,80,96,104,105,106],
 'housing':[21,22,*range(27,42)],'hall':[48,49],'canteen':[57,60,64,67],
 'garden':[10],'hotel':[26,46],'report':[76],'business':[61],
 'school':[43,54,55,56,63],'office':[7,16,58,73,92],
 'shop':[65,107],'cover':[94,101],'bank':[66],
 'link':[68,69,70,71,72,83],'villa':[23,24,97,98,102,103]}
special={4:'学生活动中心校方外景及楼层介绍',3:'校方工科楼群照片，具体单体待核',10:'校方乐园餐厅照片',60:'校方琴湖餐厅照片及两层说明',67:'校方千喜鹤餐厅照片，地下楼层与地图对应待核',101:'校方体育馆航拍，附属顶棚范围推定',1:'校医院简介，院区不止一栋'}
roads=S.union_all([LineString(p) for p,_,_ in data['links']])
out={}
for i,((oid,name,ring,n,typ,L,W,az),tag) in enumerate(zip(blocks,review),1):
 p=Polygon(ring)
 assert p.is_valid
 x,y=p.centroid.coords[0]
 m=p.buffer(-min(W*.16,3))
 if m.is_empty:m=p
 a,b,c,d=m.bounds
 u,v=np.meshgrid(np.arange(int(1018.31+a/1.0564),int(1018.31+c/1.0564)+2),np.arange(int(1090.91-d/1.0502),int(1090.91-b/1.0502)+2))
 keep=S.contains_xy(m,(u-1018.31)*1.0564,(1090.91-v)*1.0502)
 samples=im[v[keep],u[keep]]
 if len(samples):
  valid=samples[(samples[:,1]<samples[:,0]*1.14)&(samples.mean(axis=1)>45)]
 else:valid=samples
 quality=tag[0] if len(valid)>=16 else 'C'
 rgb=np.median(valid,axis=0).round().astype(int).tolist() if len(valid) else [110,110,110]
 profile=next((k for k,s in ids.items() if i in s),'shed')
 levels,pitch,bay=params[profile]
 if i in [50,89]:levels=1
 if i==101:pitch=10
 if i==49:pitch=5.2
 meta=ways[oid]
 if 'building:levels' in meta:levels=int(meta['building:levels'])
 length=[]
 for j,(a,b) in enumerate(zip(ring,ring[1:])):
  g=LineString([a,b])
  length.append(min(g.length,28)-.38*min(45,g.centroid.distance(roads))+(3 if b[0]>a[0] else 0))
 front=int(np.argmax(length))
 if i==4:front=0
 if i==10:front=4
 if i==60:front=1
 if i==76:front=4
 basis='地图层数标签' if 'building:levels' in meta else '校方两层说明' if i==60 else '校方资料提及四楼' if i==4 else '用途及外观估算'
 out[oid]=dict(index=i,name=name or '建筑 '+str(oid),profile=profile,levels=levels,pitch=pitch,bay=bay,front=front,quality=quality,roof=tag[1:],rgb=rgb,pixels=len(valid),basis=basis,reference=special.get(i,''),oldLevels=n,center=[round(x,2),round(y,2)])
 safe=p
 if i==61:
  for a,b,c,d in [(-702,137,-666,156),(-698,183,-660,201)]:safe=safe.difference(S.box(a,b,c,d))
 anchor=S.maximum_inscribed_circle(safe,tolerance=.15)
 out[oid].update(service=list(anchor.coords[0]),clearance=anchor.length)
assert [i for i,r in out.items() if r['roof']=='eye']==[198118724]
assert out[659070801]['profile']=='canteen' and out[1274464601]['roof']=='blue'
(D/'survey.json').write_text(json.dumps(out,indent=1,ensure_ascii=False),'utf8')
from collections import Counter
print(Counter(v['quality'] for v in out.values()),Counter(v['basis'] for v in out.values()))
