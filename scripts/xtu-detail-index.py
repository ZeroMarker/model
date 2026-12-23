"""Check inventory completeness and export a local review catalogue."""
import csv,html,json,struct
from pathlib import Path
out=Path('output/xtu-detail')
read=lambda p:json.loads(p.read_text('utf8'))
records=read(out/'records.json')
scene=read(out/'scene.json')
prior=read(Path('output/xtu-fusion/layout.json'))
expected={b[0] for b in prior['blocks']}-{b['id'] for b in prior['fusion']['sites']}
assert set(map(int,records))==expected and len(records)==107
assert scene['fusion']['audit']==records
assert prior['fusion']['grid']==scene['fusion']['grid']
assert prior['fusion']['walls']==scene['fusion']['walls']
assert len({s['id'] for s in scene['fusion']['sites']})==321
with (out/'detail107.glb').open('rb') as stream:
 header=stream.read(20)
 assert header.startswith(b'glTF')
 glb=json.loads(stream.read(struct.unpack_from('<I',header,12)[0]))
assert {n['extras']['mapId'] for n in glb['nodes'] if 'mesh' in n}==expected
assert len(glb['meshes'])==107
refs={1:'https://www.xtu.edu.cn/xysh/ggfw/xyy1.htm',3:'https://www.xtu.edu.cn/xysh/xyfg/Dxy.htm',4:'https://cxcy.xtu.edu.cn/info/1108/1073.htm',101:'https://www.xtu.edu.cn/info/1611/19140.htm'}
for i in [10,60,67]:refs[i]='https://www.xtu.edu.cn/info/1107/18868.htm'
tones=dict(eye='椭圆采光顶',gray='灰色平顶',white='浅色平顶',red='陶红坡顶',blue='蓝色扇形顶',court='院落式屋面',patch='混色平顶',hall='分段高低顶',cover='金属顶棚',quay='弧形檐口')
grades={'A':'较清晰','B':'局部可辨','C':'辨识受限'}
body=[]
with (out/'review.csv').open('w',encoding='utf-8-sig',newline='') as f:
 writer=csv.writer(f)
 writer.writerow('编号 地图ID 名称 质心经度 质心纬度 原层数 本版层数或顶棚层数 层数依据 估算层高米 模型总高米 立面示意 屋面方案 影像判读 有效样本像素 模型窗组 入口 阳台 参考说明 校方链接 地图链接 本机查看'.split())
 for key,r in sorted(records.items(),key=lambda a:a[1]['index']):
  num=r['index'];name=r['name'];grade=r['quality'];ref=refs.get(num,'')
  osm='https://www.openstreetmap.org/way/'+key
  link='./index.html#'+key
  x,y=r['center']
  assert r['triangles']>0 and r['height']>0 and (r['profile']=='cover' or r['windows']>0 and r['doors']>0)
  note=r['reference'] or '地图轮廓与卫星影像，立面推定'
  writer.writerow([num,key,name,round(112.857+x/98464.284,7),round(27.887+y/110817.63,7),r['oldLevels'],r['levels'],r['basis'],r['pitch'],r['height'],r['finish'],tones[r['roof']],grades[grade],r['pixels'],r['windows'],r['doors'],r['balconies'],note,ref,osm,'http://127.0.0.1:8765/detail/#'+key])
  source=f'<a href="{ref}" target="_blank" rel="noopener">{note} ↗</a>' if ref else note
  body.append(f"""<tr data-q="{grade}"><td>{num:03}</td><td><a href="{link}" target="_blank" rel="noopener">{html.escape(name)} ↗</a><br><a class="sm" href="{osm}">{key}</a></td>
  <td>{r['oldLevels']} → {r['levels']}<br><small>{r['basis']}</small></td>
  <td>{r['pitch']} / {r['height']}</td><td>{r['finish']}<br><small>{tones[r['roof']]} · {grades[grade]}</small></td>
  <td>{r['windows']} / {r['balconies']}</td><td>{source}</td></tr>""")
page="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>湘潭大学 · 107 个建筑对象</title>
<style>
body{background:#f4f6f3;color:#1e3632;font:14px/1.6 system-ui;margin:4vw auto;max-width:1320px;padding:0 20px}
h1{font-size:clamp(22px,3vw,32px);margin-bottom:6px}small,.sm,p{color:#647c75}a{color:#00675a;text-decoration:none;font-weight:600}a:hover{text-decoration:underline}input,select{font:inherit;padding:9px;border:1px solid #c2cfc8;border-radius:6px;margin:4px 10px 10px 0}section{overflow:auto;background:white;border-radius:12px;max-height:70vh}table{border-collapse:collapse;width:100%;min-width:960px}td,th{text-align:left;padding:13px;border-bottom:1px solid #e4ede8}th{background:#154b43;color:white;position:sticky;top:0}td:last-child{max-width:200px}tr:hover{background:#ebf4ef}tr[data-q=C] td:nth-child(5) small{color:#a14c22}
</style><h1>湘潭大学 · 建筑复核清单</h1><p>点击名称进入模型，点击编号查看地图。层数按旧版 → 本版排列，层高与总高为模型估值，窗组和阳台为生成数量。影像等级仅描述屋顶可辨程度。</p>
<input id="search" placeholder="名称、地图编号、材质" aria-label="筛选楼栋"><select id="grade" aria-label="影像判读"><option value="">全部影像等级</option><option value="A">较清晰</option><option value="B">局部可辨</option><option value="C">辨识受限</option></select><strong id="total"></strong>
<section><table><thead><tr><th>编号</th><th>建筑与地图</th><th>层数与依据</th><th>层高 / 总高 (m)</th><th>立面与屋面方案</th><th>窗组 / 阳台</th><th>资料与限制</th></tr></thead><tbody>"""+''.join(body)+"""</tbody></table></section>
<p>© OpenStreetMap contributors · ODbL　/　影像参考 Esri World Imagery　/　校方资料链接需联网</p>
<script>
const q=document.querySelector('#search'),g=document.querySelector('#grade')
function update(){let count=0;for(const r of document.querySelectorAll('tbody tr')){
 r.hidden=!!((g.value&&r.dataset.q!==g.value)||!r.textContent.includes(q.value.trim()))
 if(!r.hidden)count++
}document.querySelector('#total').textContent=count+' / 107'}
q.oninput=g.onchange=update;update()
</script></html>"""
for p in [out,Path('output/xtu-release/web/detail'),Path('site/public/xtu-detail')]:
 p.mkdir(exist_ok=True,parents=True)
 (p/'review.html').write_text(page,'utf8')
print('107/107 verified, 321 unique placements, collision and navigation data preserved')
