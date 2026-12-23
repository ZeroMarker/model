"""Phase 7. Generate a terrain-conforming, seeded landscape in XTU drawing units."""
from pathlib import Path
import csv, json, math, random
from collections import Counter, defaultdict
import numpy as np
import shapely as sh
from scipy.spatial import ConvexHull

src=Path('output/xtu-terrain')
out=Path('output/xtu-landscape')
out.mkdir(exist_ok=True)
def read(name):
    return json.loads((src/name).read_text('utf8'))
data=read('surface.json')
sites=read('sites.json')
rng=random.Random(19580910)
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

lakes={}
roads=[]
blocked=[sh.MultiPoint(v).convex_hull for v in sites['pads'].values()]
for n,k,v in sites['shapes']:
    p=sh.Polygon(v).buffer(0)
    if k=='Park':domain=p
    elif k=='Lake':lakes[n]=p
    elif k=='Road':roads.append(p)
    else:blocked.append(p)
# Front-door approaches and the previously planted south plaza.
blocked.extend([sh.Polygon([(-21,12),(21,14),(29,-157),(-13,-158)]),
                sh.box(-25,10,23,90),sh.box(-25,217,0,246),
                sh.box(31,138,49,170),sh.box(-210,231,-191,266),
                sh.box(-104,505,-84,543),sh.box(42,76,62,104)])
for name,v in sites['pads'].items():
    if name in ['第一教学楼','第二教学楼','第三教学楼','综合办公楼','图书馆']:continue
    p=sh.MultiPoint(v).convex_hull
    x=p.centroid.x
    y=p.bounds[1]
    blocked.append(sh.box(x-3,y-6,x+3,y+1))
road=union(roads)
hard=union(blocked)
lake=union(lakes.values())
clear=domain.difference(union([hard,road,lake]))
# OSM way 1210782711, moved to intersect the two modelled banks.
crossing=lakes['琴湖'].intersection(sh.LineString([(235,209),(319,315)]))
start,end=map(np.array,crossing.coords)
axis=(end-start)/crossing.length
normal=np.array([-axis[1],axis[0]])
origin=start-5*axis
span=crossing.length+10
deck=sh.LineString([origin,origin+axis*span])
path=lakes['琴湖'].buffer(5).difference(lakes['琴湖'].buffer(3.35))
path=path.intersection(clear).difference(hard.buffer(.7))
# Thin strips are cut against each exact terrain triangle, including at bends.
beds=lake.buffer(2.55).difference(lake.buffer(.95)).intersection(clear)
bank=lake.buffer(.95).difference(lake).intersection(clear)
shallow=lake.difference(lake.buffer(-3.4))
rim=lake.difference(lake.buffer(-.85))
usable=clear.difference(union([path,deck.buffer(3)]))
mats={
 'wet':'#549899','foam':'#8ac2b4','sand':'#c7b894','sedge':'#91a956','walk':'#dfcda7',
 'wood':'#846042','bark':'#664731','rail':'#69402a','stone':'#a69983','cap':'#e4d4b0',
 'leaf':'#347743','lime':'#83a944','deep':'#235943','pine':'#24604b','new':'#589143',
 'light':'#afc563','pink':'#e79baf','petal':'#ffdedc','ivory':'#fff3df','rust':'#ba703c',
 'lotus':'#62994e','bud':'#e96f98','willow':'#93b842','water':'#38868c','reed':'#a2aa55'
}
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
    d=model(name,'shore')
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

cover('滨岸浅水',shallow.difference(rim),'wet',.032)
cover('水际线',rim,'foam',.036)
cover('砾石缓岸',bank,'sand',.048)
cover('岸带草甸',beds,'sedge',.045)
cover('琴湖游道',path,'walk',.065)

def beam(d,x,y,z,l,w,h,mat):
    pts=[(x+l*u/2,y+w*v/2,z+t) for t in (0,h) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    append(d,pts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)

water_z=data['offsets']['琴湖']
bridge=model('琴湖栈桥','bridge')
# A shallow arched profile meets the footpath at each end.
left=sample(*origin)[0]-water_z+.07
right=sample(*(origin+axis*span))[0]-water_z+.07
def deck_z(x):
    u=x/span
    arch=.65+1.04*math.sin(u*math.pi)
    if x<5:return left+(arch-left)*x/5
    if span-x<5:return right+(arch-right)*(span-x)/5
    return arch
def strip(x,y,w,z,h,offset,mat):
    pts=[(s,y+v*w/2,deck_z(s)+z+t) for t in (0,h)
         for s,v in [(x,-1),(x+offset,-1),(x+offset,1),(x,1)]]
    append(bridge,pts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)
for x in np.linspace(0,span,33):
    if x<span:
        strip(x,0,3.6,-.35,.35,span/32,'wood')
        for s in [-1,1]:
            strip(x,s*1.7,.12,.72,.12,span/32,'rail')
            strip(x,s*1.7,.08,.35,.08,span/32,'cap')
    for s in [-1,1]:
        beam(bridge,x,s*1.7,deck_z(x)-.1,.19,.19,1.02,'stone')
        beam(bridge,x,s*1.7,deck_z(x)+.92,.27,.27,.12,'cap')
for x in np.linspace(8,span-8,12):
    beam(bridge,x,0,-.18,.75,3.2,deck_z(x)+.02,'stone')
# Audit the actual piecewise linear deck, including both outer rails.
min_clearance=100
xs=np.linspace(0,span,33)
for x in np.linspace(0,span,310):
    for lateral in (-1.8,0,1.8):
        q=origin+x*axis+normal*lateral
        level=water_z+np.interp(x,xs,[deck_z(t) for t in xs])
        if lakes['琴湖'].covers(sh.Point(q)):
            min_clearance=min(min_clearance,level-water_z)
assert min_clearance>.36,min_clearance
add('琴湖栈桥',*origin,water_z,1,math.atan2(axis[1],axis[0]))

# Low-poly irregular crowns with darker undersides and reusable silhouettes.
phi=(1+math.sqrt(5))/2
ico=np.array([(0,a,b*phi) for a in [-1,1] for b in [-1,1]])
ico=np.vstack([ico,np.roll(ico,1,axis=1),np.roll(ico,2,axis=1)])/math.sqrt(1+phi*phi)
hull=ConvexHull(ico)
facets=[]
for face in hull.simplices:
    a,b,c=ico[face]
    facets.append(face if np.dot(a,np.cross(b-a,c-a))>0 else face[::-1])

def crown(d,at,dim,color):
    v=np.array(at)+ico*np.array(dim)*np.array([rng.uniform(.84,1.13) for _ in ico])[:,None]
    append(d,v,facets,color)
def cone(d,x,y,z,rad,h,mat,n=6,upper=0):
    ring=[(x+rad*math.cos(i*math.tau/n),y+rad*math.sin(i*math.tau/n),z) for i in range(n)]
    if upper:
        ring+=[(x+upper*math.cos(i*math.tau/n),y+upper*math.sin(i*math.tau/n),z+h) for i in range(n)]
        faces=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    else:
        ring.append((x,y,z+h))
        faces=[(i,(i+1)%n,n) for i in range(n)]+[tuple(reversed(range(n)))]
    append(d,ring,faces,mat)
for k,(dark,bright) in enumerate([('deep','leaf'),('leaf','new'),('new','lime'),('pine','deep'),('pink','petal'),('petal','ivory')]):
    d=model('乔木'+str(k),'trees')
    cone(d,0,0,-.08,.044,.71,'bark',5,.018)
    crown(d,(0,0,.64),(.38,.36,.31),dark)
    crown(d,(.115,0,.81),(.265,.285,.25),bright)
    crown(d,(-.18,.07,.695),(.25,.245,.24),bright if k!=3 else 'leaf')
    if k>=4:
        # Anchor individual open flowers on actual crown faces.
        for j,face in enumerate(d['faces'][5::2]):
            a,b,c=[np.array(d['v'][idx]) for idx in face[1:]]
            root=(a+b+c)/3
            if root[2]<.59:continue
            for petal in range(5):
                t=petal*math.tau/5+j
                axis_p=np.array([math.cos(t),math.sin(t),0])
                tip=root+.047*axis_p+[0,0,.048+.01*(petal%2)]
                side=np.array([-math.sin(t),math.cos(t),0])*.022
                mid=root+.046*axis_p+[0,0,.022]
                append(d,[root,mid-side,tip,mid+side],[(0,1,2,3)],'pink' if petal%3==0 else 'ivory')
d=model('杉树','trees')
cone(d,0,0,-.075,.037,.8,'bark',5,.02)
for i in range(3):cone(d,0,0,.22+.21*i,.255-.045*i,.46,['deep','pine','leaf'][i],7)
d=model('垂柳','trees')
cone(d,0,0,-.06,.05,.67,'bark',6,.026)
crown(d,(0,0,.71),(.43,.4,.24),'lime')
for i in range(7):
    a=i*math.tau/7
    cone(d,.3*math.cos(a),.3*math.sin(a),.18+.11*(i%3),.024,.44,'willow',4,.108)
for i,mat in enumerate(['leaf','lime','reed','stone']):
    d=model('矮丛'+str(i),'rocks' if i==3 else 'shrubs')
    crown(d,(0,0,.24),(.57,.46,.39),mat)
d=model('芦苇','reeds')
for i in range(9):
    ang=rng.uniform(0,math.tau)
    x,y=.19*math.cos(ang),.19*math.sin(ang)
    append(d,[(x,y,-.09),(x+.09,y+.043,-.09),(x*2,y*2,rng.uniform(.44,1.2))],[(0,1,2)],'reed' if i%2 else 'lime')
d=model('荷叶','lotus')
cone(d,0,0,.035,.44,.04,'lotus',8)
d=model('荷花','lotus')
cone(d,0,0,.025,.029,.35,'leaf',4,.021)
for i in range(6):
    ang=i*math.pi/3
    x,y=.19*math.cos(ang),.19*math.sin(ang)
    append(d,[(0,0,.29),(x+y*.45,y-x*.45,.4),(x*1.25,y*1.25,.56),(x-y*.45,y+x*.45,.4)],
           [(0,1,2,3)],'bud' if i%2 else 'petal')
cone(d,0,0,.33,.1,.17,'light',6)

# All vegetation is seated on the exact rendered triangle, not a second raster.
grid=defaultdict(list)
counts=Counter()
regions=Counter()
safe={}
for margin in [.28,.56,1.1,2.,2.8,3.7,4.9]:
    safe[margin]=usable.buffer(-margin)
    sh.prepare(safe[margin])
def room(x,y,r):
    cell=(int(x//9),int(y//9))
    for i in range(cell[0]-1,cell[0]+2):
        for j in range(cell[1]-1,cell[1]+2):
            if any((a-x)**2+(b-y)**2<(s+r)**2 for a,b,s in grid[i,j]):return False
    return cell

def plant(name,x,y,scale,region):
    group=models[name]['group']
    radius=scale*(.32 if name=='杉树' else .5 if group=='trees' else .72)
    margin=next((m for m in safe if m>=radius),None)
    if not margin or not sh.contains_xy(safe[margin],x,y):return
    if group in ("trees","shrubs") and bank.contains(sh.Point(x,y)):return
    space=radius*(.76 if region=='山林' else .95)
    cell=room(x,y,space)
    if not cell:return
    hit=sample(x,y)
    if not hit or hit[1]>(.46 if group=='trees' else .65):return
    grid[cell].append((x,y,space))
    add(name,x,y,hit[0],scale,rng.uniform(0,math.tau))
    counts[group]+=1
    regions[region]+=1
    return True

# Magnolia pockets at Lecture Hall 1. Leave the central approach open.
for x in [6,14,23,56,65,74]:
    plant(rng.choice(['乔木4','乔木5']),x,162.9,5.1,'一教玉兰')
# Walkway shade, willow clumps and a broken reed fringe on each bank.
for n,p in lakes.items():
    rimline=p.exterior
    for s in np.arange(0,rimline.length,1.15):
        pt=rimline.interpolate(s)
        ahead=rimline.interpolate((s+.1)%rimline.length)
        dx,dy=(ahead.x-pt.x)*10,(ahead.y-pt.y)*10
        ux,uy=dy,-dx
        if p.contains(sh.Point(pt.x+ux*.1,pt.y+uy*.1)):ux,uy=-ux,-uy
        if rng.random()<.25:
            d=rng.uniform(6.9,10.1)
            plant(rng.choice(['垂柳','乔木1','杉树','乔木2']),pt.x+ux*d,pt.y+uy*d,rng.uniform(4.7,7.1),'湖畔')
        if math.sin(.18*s)+math.cos(.34*s)>-.25:
            d=rng.uniform(1.38,2.15)
            plant(rng.choice(['芦苇','芦苇','矮丛1','矮丛2']),pt.x+ux*d,pt.y+uy*d,rng.uniform(.75,1.5),'湿岸')
        if rng.random()<.36:
            d=rng.uniform(.45,.74)
            plant('矮丛3',pt.x+ux*d,pt.y+uy*d,rng.uniform(.38,.74),'石岸')
# Lotus leaves and flowers form small rafts at the margins of Huamei Pond.
p=lakes['画眉潭']
lotus=p.buffer(-1.2).difference(p.buffer(-10))
for _ in range(19):
    center=sh.Point(rng.uniform(-140,-91),rng.uniform(126,223))
    if not lotus.contains(center):continue
    for j in range(32):
        x,y=rng.gauss(center.x,2.7),rng.gauss(center.y,2.7)
        if lotus.contains(sh.Point(x,y)):
            add('荷叶',x,y,data['offsets']['画眉潭'],rng.uniform(.72,1.43),rng.random()*6)
            if j%5==0:add('荷花',x,y,data['offsets']['画眉潭'],rng.uniform(.81,1.25),rng.random()*6)
# Long sides of the road network yield continuous rows without blocking crossings.
for p in roads:
    if p.length<50:continue
    pts=list(p.exterior.coords)
    for v,w in zip(pts,pts[1:]):
        line=sh.LineString([v,w])
        if line.length<28: continue
        nx,ny=(w[1]-v[1])/line.length,(v[0]-w[0])/line.length
        if not p.exterior.is_ccw:nx,ny=-nx,-ny
        for s in np.arange(6,line.length-5,10.5):
            pt=line.interpolate(s)
            x,y=pt.x+nx*4.2,pt.y+ny*4.2
            if rng.random()<.88:plant(rng.choice(['乔木0','乔木1','乔木2']),x,y,rng.uniform(5.1,7.25),'行道树')
# Elliptic density masks follow the named hill and preserved woodland sites.
forests=[(142,527,140,73),(0,372,73,81),(409,161,62,103),(-385,116,35,110),
         (-26,-66,50,58),(205,271,56,49),(-123,189,47,81)]
for _ in range(12500):
    cx,cy,w,h=rng.choice(forests)
    dx,dy=rng.uniform(-1,1),rng.uniform(-1,1)
    if dx**2+dy**2>rng.uniform(.68,1.17):continue
    x,y=cx+w*dx,cy+h*dy
    species=rng.choice(['乔木0','乔木0','乔木1','乔木3','乔木2','杉树'])
    plant(species,x,y,rng.uniform(5.4,9.3),'山林')
for _ in range(4500):
    x,y=rng.uniform(-490,477),rng.uniform(-290,812)
    if math.sin(x*.052)+math.sin((y+.42*x)*.047)<.87:continue
    plant(rng.choice(['乔木0','乔木1','乔木2','杉树']),x,y,rng.uniform(4.4,7.2),'散植')
for x,y,scale in [r for v in list(grid.values()) for r in v][::4]:
    for _ in range(3):
        a=rng.random()*math.tau
        d=scale+rng.uniform(.9,2.6)
        plant(rng.choice(['矮丛0','矮丛1']),x+d*math.cos(a),y+d*math.sin(a),rng.uniform(1.1,2.2),'林下')

def tri_count(m):return sum(len(f)-3 for f in m['faces'])
total=sum(tri_count(models[r[0]]) for r in items)
summary={'seed':19580910,'counts':dict(Counter(models[r[0]]['group'] for r in items)),
         'regions':dict(regions),'triangles':total,'models':len(models),'instances':len(items),
         'min_deck_clearance_units':float(min_clearance),'length_units':span,'water':list(lakes),'bridge_endpoints':[origin.tolist(),(origin+axis*span).tolist()]}
print(summary)
with (out/'planting.csv').open('w',encoding='utf-8-sig',newline='') as f:
    writer=csv.writer(f)
    writer.writerow(['source','group','x','y','z','scale','yaw_rad'])
    for name,*v in items:writer.writerow([name,models[name]['group'],*v])
for name,d in models.items():
    assert len(d['faces'])>0 and np.isfinite(np.array(d['v'])).all(),name
# Independent centre and crown-envelope checks after rounding for export.
for name,x,y,z,s,a in items:
    g=models[name]['group']
    if g in ['trees','shrubs','reeds','rocks']:
        assert usable.contains(sh.Point(x,y)) and abs(z-sample(x,y)[0])<.001,(name,x,y)
    if g=='lotus':assert lakes['画眉潭'].contains(sh.Point(x,y))
for name,d in models.items():
    if d['group']!='trees':continue
    limit=max(math.hypot(v[0],v[1]) for v in d['v'])
    for key,x,y,z,s,a in items:
        if name==key:assert usable.covers(sh.Point(x,y).buffer(limit*s)),(key,x,y,limit)
(out/'stats.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),'utf8')
(out/'landscape.json').write_text(json.dumps(dict(materials=mats,models=models,items=items),ensure_ascii=False,separators=(',',':')),'utf8')
