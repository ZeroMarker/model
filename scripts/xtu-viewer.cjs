const fs = require('node:fs')
const path = require('node:path')
const base = fs.existsSync('output/xtu-tools/node_modules/three') ? 'output/xtu-tools' : '.'
const req = require('node:module').createRequire(path.resolve(base,'package.json'))
const read = name => fs.readFileSync('output/xtu-buildings/'+name)
const app = req('esbuild').buildSync({
  stdin:{resolveDir:path.resolve(base),contents:`
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const s=new T.Scene(), c=new T.PerspectiveCamera(49,1,.1,5000)
s.background=new T.Color(0xbcdbee)
const r=new T.WebGLRenderer({antialias:true})
document.body.append(r.domElement)
const ctrl=new OrbitControls(c,r.domElement)
ctrl.maxPolarAngle=Math.PI/2-.01
ctrl.minDistance=2
ctrl.maxDistance=3200
const sun=new T.DirectionalLight(0xfff4e0,2.4)
sun.position.set(35,54,30)
s.add(sun,new T.HemisphereLight(0xf3faff,0xffe4cd,1.65))
const draw=()=>r.render(s,c)
ctrl.addEventListener('change',draw)
const buttons=[...document.querySelectorAll('button')]
const poses=[[[20,29,-180],[-13,13,-269]],[[82,31,-29],[51,12,-115]],\n [[50,46,-114],[40,9,-180]],[[-241,41,-199],[-200,9,-277]],\n [[-69,38,-447],[-94,11,-553]],[[9,3,42],[0,8,0]],[[-12,6,-6],[4,4,78]],
 [[86,140,193],[3,0,68]],[[460,1250,860],[-7,0,-258]]]
function select(i){
 buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)))
 const [eye,aim]=poses[i]
 document.querySelector("b").textContent="湘潭大学 · "+buttons[i].textContent\n ctrl.target.fromArray(aim)
 c.position.fromArray(eye).sub(ctrl.target).multiplyScalar(Math.max(1,1/c.aspect)).add(ctrl.target)
 if(c.aspect<1 && i<5) c.position.y+=40\n ctrl.update()
 draw()
}
buttons.forEach((b,i)=>b.onclick=()=>select(i))
function resize(){
 r.setPixelRatio(Math.min(2,devicePixelRatio))
 r.setSize(innerWidth,innerHeight)
 c.aspect=innerWidth/innerHeight
 c.updateProjectionMatrix()
 draw()
}
window.addEventListener('resize',resize)
resize()
const bytes=Uint8Array.from(atob(document.querySelector('#model').textContent),v=>v.charCodeAt(0))
new GLTFLoader().parse(bytes.buffer,'',g=>{
 s.add(g.scene)
 select(0)
 document.body.dataset.ready='yes'
},()=>document.querySelector('header').textContent='模型加载失败')
`},bundle:true,minify:true,write:false,format:'iife'
}).outputFiles[0].text
const license=fs.readFileSync(path.resolve(base,'node_modules/three/LICENSE'),'utf8')
fs.writeFileSync('output/xtu-buildings/index.html',`<!doctype html><html lang="zh"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>湘潭大学 · 校园导览</title>
<style>
body{margin:0;background:#dae8ed;font:14px system-ui;color:#133832}
header,nav{position:fixed;left:4%;background:#fffffff0;border-radius:16px;padding:14px 18px}
header{top:4%;pointer-events:none}b{display:block;font-size:20px;margin-bottom:5px}
nav{bottom:5%;display:flex;max-width:89vw;flex-wrap:wrap;padding:6px;gap:2px}
button{border:none;color:inherit;font:inherit;padding:10px;border-radius:11px;background:none;cursor:pointer}
button[aria-pressed=true]{background:#17544a;color:white}
canvas{display:block}
</style><header><b>湘潭大学 · 校园导览</b>比例草模 · 二教立面、铜像与题字为示意</header>
<nav><button>图书馆</button><button>办公楼</button><button>一教</button><button>二教</button><button>三教</button><button>拱门</button><button>回望</button><button>广场</button><button>全校</button></nav>
<script id="model" type="application/octet-stream">${read('campus.glb').toString('base64')}</script>
<!-- ${license} -->
<script>${app}</script></html>`)
