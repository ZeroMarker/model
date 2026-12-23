"""Phase 9. Generate roads and amenities in XTU drawing units."""
from pathlib import Path
import json, math
from collections import Counter
import numpy as np
import shapely as sh


src=Path('output/xtu-terrain')
out=Path('output/xtu-streets')
out.mkdir(exist_ok=True)
def read(name):
    return json.loads((src/name).read_text('utf8'))
data=read('surface.json')
sites=read('sites.json')

V=np.array(data['vertices'])
tri=V[np.vstack(list(data['layers'].values()))]
poly=sh.polygons(tri[:,:,:2])
tree=sh.STRtree(poly)
norm=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
assert np.all(norm[:,2]>0)
grad=-norm[:,:2]/norm[:,2,None]

def sample(x,y):
    ids=tree.query(sh.Point(x,y),predicate='intersects')
    if not len(ids): return None
    i=ids[0]
    a,b,c=tri[i,0]
    u,v=grad[i]
    return float(c+(x-a)*u+(y-b)*v),math.hypot(u,v)

def union(parts):
    return sh.union_all(list(parts))

models={}
items=[]
def model(name,group):
    d={'group':group,'v':[],'faces':[]}
    models[name]=d
    return d

def append(d,verts,faces,mat):
    i=len(d['v'])
    d['v'].extend([[round(float(c),5) for c in v] for v in verts])
    d['faces'].extend([[mat]+[i+int(j) for j in f] for f in faces])

def add(name,x,y,z,size=1,yaw=0):
    items.append([name,*[round(float(t),5) for t in [x,y,z,size,yaw]]])

def cover(name,patch,material,raise_by):
    d=model(name,'paving')
    ids=tree.query(patch,predicate='intersects')
    for i in ids:
        piece=sh.intersection(patch,poly[i])
        if piece.area<.001:continue
        for t in sh.get_parts(sh.constrained_delaunay_triangles(piece)):
            if t.area<.0001:continue
            pts=np.asarray(sh.orient_polygons(t).exterior.coords)[:3]
            h=tri[i,0,2]+(pts-tri[i,0,:2])@grad[i]+raise_by
            append(d,np.column_stack([pts,h]),[[0,1,2]],material)
    add(name,0,0,0)

def beam(d,x,y,z,l,w,h,mat):
    pts=[(x+l*u/2,y+w*v/2,z+t) for t in (0,h) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    append(d,pts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)

mats=dict(paver='#d6c5ad',kerb='#eee6d5',asphalt='#555d65',paint='#fff9de',gold='#f3b945',
          dark='#263944',steel='#547073',led='#fff2b9',oak='#a55e33',blue='#236699',
          green='#146760',glass='#354e5c',silver='#bdc7cd',red='#b34433')
def surface(key):
    return union(sh.polygons(V[np.array(data['layers'][key])][:,:,:2]))
road=surface('Road')
park=surface('Park')
buildings=union(sh.MultiPoint(v).convex_hull for v in sites['pads'].values())
reserve=union([buildings.buffer(.38),surface('Lake').buffer(5.4),sh.box(-24,-159,25,12)])
available=park.difference(reserve)
road=road.difference(reserve)
walk=road.buffer(1.85,quad_segs=3).intersection(available)
# Segment coordinates in local road tangent and left normal.
segments=[]
for name,k,v in sites['shapes']:
    if k!='Road' or len(v)!=4:continue
    a,b,c,d=np.array(v)
    start,end=(a+d)/2,(b+c)/2
    length=np.linalg.norm(end-start)
    u=(end-start)/length
    segments.append((name,start,u,np.array([-u[1],u[0]]),length,np.linalg.norm(a-d)/2))
def rect(x,y,l,w):
    return sh.Polygon([o+(x+i*l/2)*u+(y+j*w/2)*n for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]])
def location(x,y):
    return o+x*u+y*n
def place(key,p,yaw=0,lift=.075):
    add(key,*p,sample(*p)[0]+lift,1,yaw)
def box(d,*args):beam(d,*args)
lamp=model('庭院路灯','lamp')
for z,w,h,m in [(-.15,.29,.45,'dark'),(.3,.129,4.6,'steel'),(4.88,.21,.16,'dark')]:
    box(lamp,0,0,z,w,w,h,m)
box(lamp,0,-.51,4.91,.132,1.13,.097,'dark')
box(lamp,0,-1,4.81,.37,.7,.135,'steel')
box(lamp,0,-1,4.775,.32,.62,.045,'led')
bench=model('木条座椅','bench')
for s in (-1,1):
    box(bench,s*.44,0,-.12,.082,.37,.395,'dark')
    box(bench,s*.44,.166,.26,.065,.065,.36,'dark')
for j in range(4):box(bench,0,-.147+j*.091,.263,1.19,.079,.043,'oak')
for j in range(3):box(bench,0,.12,.366+j*.098,1.19,.051,.08,'oak')
for parking in (False,True):
    sign=model('停车指示' if parking else '步行导向','sign')
    box(sign,0,0,-.12,.086,.086,2.36,'steel')
    if parking:
        box(sign,0,0,1.53,.81,.11,.81,'blue')
        for x,z,w,h in [(-.15,1.92,.084,.55),(.03,2.16,.32,.08),(.03,1.94,.32,.08),(.17,2.05,.08,.25)]:
            box(sign,x,0,z-h/2,w,.126,h,'paint')
    else:
        for j in (-1,1):
            z=1.81+j*.235
            box(sign,0,0,z-.194,1.54,.106,.39,'green')
            box(sign,0,0,z-.03,1.01,.122,.06,'paint')
            for f in (-1,1):
                append(sign,[(j*x,f*.067,z+t) for x,t in [(.44,-.135),(.664,0),(.44,.135)]],[[0,1,2]] if f*j>0 else [[2,1,0]],'paint')
for k,col in enumerate(['silver','red','blue']):
    car=model('小车'+str(k),'car')
    for z,w,l,h,m in [(.12,1.05,2.56,.41,col),(.53,.95,1.59,.36,'glass'),(.89,.96,1.54,.057,col)]:
        box(car,0,0,z,w,l,h,m)
    for s in (-1,1):
        box(car,s*.35,-1.29,.32,.255,.034,.119,'led')
        box(car,s*.35,1.29,.32,.255,.034,.119,'red')
        for t in (-1,1):
            box(car,s*.48,t*.82,-.015,.16,.4,.35,'dark')
            box(car,s*.461,t*.747,.53,.058,.06,.36,col)
lots=[];paint=[];gold=[];cuts=[];cross=[];spots=[];parking_views=[]
for name,o,u,n,L,r in segments:
    if r<3.5 or L<46:continue
    yaw=math.atan2(u[1],u[0])
    for x in np.arange(15,L-13,21):
        if len(lots)>=7 or any(np.linalg.norm(location(x,0)-p)<96 for p in spots):continue
        for s in (1,-1):
            lot=rect(x,s*(r+2.16),13.6,4.4)
            if not available.buffer(.12).covers(lot) or road.intersection(lot).area>1.3:continue
            if max(sample(*q)[1] for q in lot.exterior.coords)>.108:continue
            lots.append(lot)
            spots.append(location(x,0))
            cuts.append(lot.buffer(.17))
            paint.append(rect(x,s*(r+3.6),13,.07))
            for i in range(9):paint.append(rect(x+(i-4)*1.62,s*(r+1.95),.06,3.33))
            for i in [0,2,3,6]:
                place('小车'+str((i+len(lots))%3),location(x+(i-3.5)*1.62,s*(r+1.97)),yaw+(math.pi if s<0 else 0),.048)
            place('停车指示',location(x-6.36,s*(r+3.94)),yaw,.04)
            parking_views.append([location(x+11,s*(r-16)).tolist(),location(x,s*(r+2)).tolist()])
            break
assert lots
parking=union(lots)
walk=union([walk,parking.buffer(1.55,quad_segs=2).intersection(available)]).difference(parking)
for name,o,u,n,L,r in segments:
    if L<24:continue
    yaw=math.atan2(u[1],u[0])
    for x in ([52,106] if name=='Road02.003' else np.arange(11,L-9,79)):
        library=name=='Road02.003' and x==52
        apron=rect(x,0,3.4,2*r+3.2)
        if apron.difference(road).area<7 or not road.buffer(.12).covers(rect(x,0,2.65,2*r-.4)):continue
        if any(np.linalg.norm(location(x,0)-q)<33 for q in cross) or apron.intersects(parking):continue
        if not library and not all(walk.covers(sh.Point(location(x,s*(r+.7)))) for s in (-1,1)):continue
        cross.append(location(x,0))
        cuts.append(apron)
        for y in np.arange(-r+.46,r-.2,.62):paint.append(rect(x,y,2.42,.304))
        for s in (-1,1):paint.append(rect(x+s*2,-s*r*.5,.155,r-.55))
        place('步行导向',location(x+1.8,r+1.29),yaw)
        if library:print('Library crossing',location(x,0))
    if r>3:
        for x in np.arange(9,L-7,5):
            if not road.covers(rect(x,0,2.55,.1)):continue
            if any(np.linalg.norm(location(x,0)-q)<4 for q in cross):continue
            if any(road.covers(sh.Point(location(x,s*(r+.45)))) for s in [-1,1]):continue
            gold.append(rect(x,0,2.5,.112))
kerb=walk.intersection(road.buffer(.22,quad_segs=3)).difference(union(cuts))
occupied=[sh.Point(x,y) for key,x,y,*_ in items if models[key]['group']=='sign']
plants=json.loads(Path('output/xtu-landscape/landscape.json').read_text('utf8'))
remove=[]
trees=[]
impact=union([walk,parking,road]).buffer(.24)
sh.prepare(impact)
for i,(key,x,y,z,s,angle) in enumerate(plants['items']):
    group=plants['models'][key]['group']
    if group not in ('trees','shrubs'):continue
    pt=sh.Point(x,y)
    if impact.contains(pt):remove.append(i)
    elif group=='trees':trees.append(pt)
woods=sh.STRtree(trees)
for name,o,u,n,L,r in segments:
    yaw=math.atan2(u[1],u[0])
    for i,x in enumerate(np.arange(7,L-5,18)):
        for s in (1,-1):
            for seat in (False,True):
                if seat and (i%3 or s<0):continue
                t=x+3 if seat else x
                p=location(t,s*(r+1.47))
                pt=sh.Point(p)
                if not walk.covers(rect(t,s*(r+1.47),1.25 if seat else .39,.48)):continue
                if any(pt.distance(q)<(2 if seat else 6) for q in occupied):continue
                if len(woods.query(pt,predicate='dwithin',distance=1.1 if seat else 1.65)):continue
                if sample(*p)[1]>.14:continue
                occupied.append(pt)
                place('木条座椅' if seat else '庭院路灯',p,yaw+(math.pi if s<0 else 0),.092)
cover('车道',road,'asphalt',.018)
cover('步道',walk,'paver',.094)
cover('缘石',kerb,'kerb',.124)
cover('泊位铺装',parking,'steel',.041)
cover('白线',union(paint).intersection(union([road,parking])),'paint',.052)
cover('中心线',union(gold),'gold',.044)
# Close the vertical edges along the outside of each triangulated overlay.
for key,depth in [('缘石',.112),('步道',.096),('泊位铺装',.046)]:
    part=models[key]
    edges={}
    for mat,*face in part['faces']:
        for a,b in zip(face,face[1:]+face[:1]):
            aa,bb=tuple(part['v'][a]),tuple(part['v'][b])
            if (bb,aa) in edges:del edges[bb,aa]
            else:edges[aa,bb]=mat
    for (a,b),mat in edges.items():
        if math.dist(a,b)>.002:
            append(part,[a,(*a[:2],a[2]-depth),(*b[:2],b[2]-depth),b],[[0,1,2,3]],mat)
stats=dict(counts=dict(Counter(x[0] for x in items)),bays=8*len(lots),crossings=len(cross),lots=len(lots),removed=len(remove))
views={}
for key,eye,aim,h,t in [('street',[-38,223],[-19,241],8,1.4),('parking',*parking_views[0],9,0),('lane',[-33,236],[-18,241],1.7,1.7)]:
    views[key]=[[*eye,sample(*eye)[0]+h],[*aim,sample(*aim)[0]+t]]
print(stats,views)
(out/'streets.json').write_text(json.dumps(dict(models=models,items=items,materials=mats,remove=remove,views=views),ensure_ascii=False,separators=(',',':')),'utf8')
(out/'stats.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2),'utf8')
