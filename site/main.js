// 站点入口:为每个模型卡片创建一个 Three.js 渲染器,实时构建模型
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildApple } from '../src/models/apple.js';
import { buildTiananmen } from '../src/models/tiananmen.js';
import { buildMaodieCat } from '../src/models/maodie_cat.js';
import { buildIronCross } from '../src/models/iron_cross.js';
import { buildMedalOfRepublic } from '../src/models/medal_of_republic.js';
import { fitCamera } from '../src/models/shared.js';

const MODELS = [
  {
    id: 'tiananmen',
    name: '天安门城楼',
    desc: '中国标志性建筑,重檐歇山顶设计,包含城墙、城楼、华表、金水桥等元素。',
    tags: ['建筑', '中国风', '硬表面'],
    build: buildTiananmen,
  },
  {
    id: 'maodie_cat',
    name: '圆头耄耋(橘猫)',
    desc: '网络热梗角色,精细化模型包含圆头脸颊、飞机耳、哈气露齿、竖瞳、虎斑纹等细节。',
    tags: ['角色', '动物', '网络热梗'],
    build: buildMaodieCat,
  },
  {
    id: 'apple',
    name: '红苹果',
    desc: '亮红色苹果水果,蜡质光泽果皮,包含果洼凹陷、高光斑、果点、微弯果柄与叶片等细节。',
    tags: ['水果', '自然', '道具', '程序化'],
    build: buildApple,
  },
  {
    id: 'iron_cross',
    name: '铁十字勋章',
    desc: '铁十字勋章,含历史细节:十字主体、中心圆盘、日期与橡叶装饰。',
    tags: ['勋章', '历史', '硬表面'],
    build: buildIronCross,
  },
  {
    id: 'medal_of_republic',
    name: '共和国勋章',
    desc: '共和国勋章,五星轮廓、中心浮雕与环绕麦穗装饰。',
    tags: ['勋章', '国徽', '浮雕'],
    build: buildMedalOfRepublic,
  },
];

function createCard(model) {
  const card = document.createElement('div');
  card.className = 'model-card';
  card.innerHTML = `
    <canvas class="model-viewer" id="view-${model.id}"></canvas>
    <div class="model-info">
      <h2>${model.name}</h2>
      <p>${model.desc}</p>
      <div class="tags">${model.tags.map((t) => `<span class="tag">${t}</span>`).join('')}</div>
    </div>
  `;
  document.getElementById('models').appendChild(card);
  return card.querySelector('canvas');
}

function mountViewer(canvas, build) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0xf0f0f0, 1);

  const scene = new THREE.Scene();

  const group = build();
  scene.add(group);

  // 自动取景
  const fit = fitCamera(group);
  const camera = new THREE.PerspectiveCamera(40, canvas.clientWidth / canvas.clientHeight, 0.1, fit.distance * 4 + 100);
  camera.position.copy(fit.center).add(new THREE.Vector3(fit.distance, fit.distance * 0.5, fit.distance));
  camera.lookAt(fit.center);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(fit.center);
  controls.enableDamping = true;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.2;

  // 灯光:主光 + 补光 + 环境反射(RoomEnvironment 让金属材质有正确高光)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(8, 12, 10);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xfff4e0, 0.7);
  fill.position.set(-6, 4, -4);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  function animate() {
    resize();
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();
  return renderer;
}

for (const model of MODELS) {
  const canvas = createCard(model);
  try {
    mountViewer(canvas, model.build);
  } catch (err) {
    canvas.style.background = '#fdeaea';
    const parent = canvas.closest('.model-card');
    const info = parent.querySelector('.model-info');
    const warn = document.createElement('p');
    warn.style.color = '#b91c1c';
    warn.textContent = `模型构建失败:${err.message}`;
    info.appendChild(warn);
    console.error(`[${model.id}]`, err);
  }
}
