import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import config from "../models/apple.json";

const tag = `apple-${config.version}`;
const assetBase = `${import.meta.env.BASE_URL}models/`;
const canvas = document.querySelector("#viewer");
const panel = document.querySelector("#viewer-panel");
const loading = document.querySelector("#loading");
const loadingText = document.querySelector("#loading-text");
const rotate = document.querySelector("#rotate");
const reset = document.querySelector("#reset");
const fullscreen = document.querySelector("#fullscreen");
const poster = document.querySelector("#poster");
poster.src = `${assetBase}${tag}.png`;
document.querySelector("#version").textContent = `v${config.version}`;
// Version and year are derived from the config so a version bump cannot leave
// stale text in the page chrome.
document
  .querySelector('meta[name="description"]')
  ?.setAttribute("content", `在 Blender 中制作，在浏览器中探索。红苹果 ${config.version}：可下载的开源 3D 资产。`);
document.querySelector("#year").textContent = String(new Date().getFullYear());
document.querySelector("#download").href = `${assetBase}${tag}.glb`;
document.querySelector("#download").download = `${tag}.glb`;
document.querySelector("#release").href =
  `https://github.com/ZeroMarker/model/releases/tag/${tag}`;

function showError(error) {
  panel.classList.add("failed");
  poster.hidden = false;
  loading.hidden = false;
  loadingText.textContent =
    "交互模型暂时无法加载。你仍可查看预览或下载模型，刷新页面后重试。";
  for (const button of [rotate, reset, fullscreen]) button.disabled = true;
  console.error("Apple viewer:", error);
}

async function mount() {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0xe9e7dd, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.01, 100);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minPolarAngle = 0.2;
  controls.maxPolarAngle = Math.PI * 0.53;
  controls.autoRotate = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.autoRotateSpeed = 0.65;
  const updateRotateLabel = () => {
    rotate.textContent = controls.autoRotate ? "暂停旋转" : "自动旋转";
    rotate.setAttribute("aria-pressed", String(controls.autoRotate));
  };
  updateRotateLabel();
  const environmentScene = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(environmentScene, 0.04);
  scene.environment = environment.texture;
  environmentScene.dispose();
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffecd6, 3.1);
  key.position.set(-3, 6, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.blurSamples = 8;
  Object.assign(key.shadow.camera, {
    left: -3,
    right: 3,
    top: 3,
    bottom: -3,
    near: 0.1,
    far: 20,
  });
  // WebGLShadowMap only refreshes this on the first frame it allocates a map,
  // so update it explicitly. Changing these bounds later would otherwise be ignored.
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.018;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xe6eeff, 1.4);
  fill.position.set(4, 2, -1);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(0xfff8e7, 0xd6cbb5, 1.0));
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.ShadowMaterial({ opacity: 0.14 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  ground.receiveShadow = true;
  scene.add(ground);

  let visible = true;
  let ready = false;
  let needsRender = true;
  controls.addEventListener("change", () => {
    needsRender = true;
  });
  let disposed = false;
  let model;
  const center = new THREE.Vector3();
  let radius = 1;
  let modelBounds;
  const render = () => {
    if (disposed || !visible || document.hidden || !ready) return;
    controls.update();
    if (needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
  };
  // Resizing must not discard the angle the user orbited to: keep the current
  // view direction and only re-solve the framing distance for the new aspect.
  let fitted = false;
  const fit = () => {
    const vertical = THREE.MathUtils.degToRad(camera.fov / 2);
    const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
    const offset = camera.position.clone().sub(controls.target);
    const direction =
      fitted && offset.lengthSq() > 1e-9
        ? offset.normalize()
        : new THREE.Vector3(2.7, 1.5, 5.5).normalize();
    const right = new THREE.Vector3()
      .crossVectors(camera.up, direction)
      .normalize();
    const up = new THREE.Vector3().crossVectors(direction, right).normalize();
    let distance = 0;
    for (const x of [modelBounds.min.x, modelBounds.max.x]) {
      for (const y of [modelBounds.min.y, modelBounds.max.y]) {
        for (const z of [modelBounds.min.z, modelBounds.max.z]) {
          const corner = new THREE.Vector3(x, y, z).sub(center);
          distance = Math.max(
            distance,
            corner.dot(direction) +
              Math.max(
                Math.abs(corner.dot(right)) / Math.tan(horizontal),
                Math.abs(corner.dot(up)) / Math.tan(vertical),
              ),
          );
        }
      }
    }
    distance *= 1.12;
    camera.position.copy(center).addScaledVector(direction, distance);
    camera.near = Math.max(0.01, radius / 100);
    camera.far = distance + radius * 20;
    camera.updateProjectionMatrix();
    controls.target.copy(center);
    controls.minDistance = radius * 1.5;
    controls.maxDistance = distance * 2.5;
    controls.update();
    // The reset baseline is the initial framing. Re-saving it on every resize
    // would make "reset view" drift toward whatever angle the user last orbited.
    if (!fitted) {
      fitted = true;
      controls.saveState();
    }
  };
  let previousWidth = 0;
  let previousHeight = 0;
  const resizeObserver = new ResizeObserver(() => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (
      !width ||
      !height ||
      (width === previousWidth && height === previousHeight)
    )
      return;
    needsRender = true;
    previousWidth = width;
    previousHeight = height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (ready) fit();
  });
  resizeObserver.observe(panel);
  const synchronizeLoop = () =>
    renderer.setAnimationLoop(
      visible && !document.hidden && ready && !disposed ? render : null,
    );
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    synchronizeLoop();
  });
  observer.observe(panel);
  document.addEventListener("visibilitychange", synchronizeLoop);
  const textures = new Set();
  const disposeObject = (object) =>
    object.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry.dispose();
      for (const material of Array.isArray(child.material)
        ? child.material
        : [child.material]) {
        for (const value of Object.values(material))
          if (value?.isTexture) textures.add(value);
        material.dispose();
      }
    });
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    renderer.setAnimationLoop(null);
    resizeObserver.disconnect();
    observer.disconnect();
    document.removeEventListener("visibilitychange", synchronizeLoop);
    controls.dispose();
    disposeObject(scene);
    for (const texture of textures) texture.dispose();
    environment.dispose();
    key.shadow.dispose();
    renderer.dispose();
  };
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) dispose();
  });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    dispose();
    showError(new Error("WebGL context lost"));
  });
  try {
    const response = await fetch(`${assetBase}apple.json`).then((response) => {
      if (!response.ok)
        throw new Error(`Model manifest HTTP ${response.status}`);
      return response.json();
    });
    if (response.tag !== tag)
      throw new Error("Model manifest version mismatch");
    if (disposed) return;
    const gltf = await new GLTFLoader().loadAsync(
      `${assetBase}${tag}.glb`,
      (event) => {
        if (event.total)
          loadingText.textContent = `正在加载模型 ${Math.round((event.loaded / event.total) * 100)}%`;
      },
    );
    model = gltf.scene;
    if (disposed) {
      disposeObject(model);
      for (const texture of textures) texture.dispose();
      return;
    }
    model.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    scene.add(model);
    const bounds = new THREE.Box3().setFromObject(model);
    modelBounds = bounds;
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    center.copy(sphere.center);
    radius = sphere.radius;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    fit();
    const number = new Intl.NumberFormat("zh-CN");
    document.querySelector("#triangles").textContent = number.format(
      response.triangles,
    );
    document.querySelector("#materials").textContent =
      `${response.materials} 种 PBR`;
    document.querySelector("#file-size").textContent =
      `${(response.bytes / 1024 / 1024).toFixed(2)} MB`;
    ready = true;
    canvas.classList.add("ready");
    loading.hidden = true;
    for (const button of [rotate, reset, fullscreen]) button.disabled = false;
    if (!panel.requestFullscreen) fullscreen.hidden = true;
    synchronizeLoop();
    render();
  } catch (error) {
    dispose();
    throw error;
  }
  rotate.addEventListener("click", () => {
    controls.autoRotate = !controls.autoRotate;
    updateRotateLabel();
  });
  controls.addEventListener("start", () => {
    controls.autoRotate = false;
    updateRotateLabel();
  });
  reset.addEventListener("click", () => {
    controls.reset();
  });
  fullscreen.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await panel.requestFullscreen();
    } catch (error) {
      console.warn("Fullscreen unavailable:", error);
    }
  });
}
mount().catch(showError);
