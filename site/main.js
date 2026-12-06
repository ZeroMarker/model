import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import registry from "../models/index.json";

const assetBase = `${import.meta.env.BASE_URL}models/`;
const canvas = document.querySelector("#viewer");
const panel = document.querySelector("#viewer-panel");
const loading = document.querySelector("#loading");
const loadingText = document.querySelector("#loading-text");
const rotate = document.querySelector("#rotate");
const reset = document.querySelector("#reset");
const fullscreen = document.querySelector("#fullscreen");
const poster = document.querySelector("#poster");
const switcher = document.querySelector("#model-switcher");

document.querySelector("#year").textContent = String(new Date().getFullYear());

function formatSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function applyMetadata(meta) {
  const tag = meta.tag || `${meta.id}-${meta.version}`;
  const index = meta.index || "001";
  const category = meta.category || "开源资产";
  document.title = `${meta.name} — Model / ${index}`;
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute(
      "content",
      `在 Blender 中制作，在浏览器中探索。${meta.name} ${meta.version}：可下载的开源 3D 资产。`,
    );
  document.querySelector("#edition").textContent = `${index} / ${category}`;
  const titleEl = document.querySelector("#title");
  titleEl.textContent = "";
  titleEl.append(document.createTextNode(meta.headlinePrefix || ""));
  const accent = document.createElement("span");
  accent.textContent = meta.headlineAccent || `${meta.name}。`;
  titleEl.append(accent);

  const introCopy = document.querySelector("#intro-copy");
  if (meta.introCopy) {
    introCopy.textContent = "";
    const lines = meta.introCopy.split("\n");
    lines.forEach((line, i) => {
      introCopy.append(document.createTextNode(line));
      if (i < lines.length - 1) introCopy.append(document.createElement("br"));
    });
  }

  document.querySelector("#viewer-index").textContent =
    `${String(meta.id).toUpperCase()} / ${index}`;
  document.querySelector("#version").textContent = `v${meta.version}`;
  document.querySelector("#model-name").textContent = meta.name;
  document.querySelector("#model-latin").textContent = meta.latin || "";
  document.querySelector("#model-description").textContent =
    meta.description || "";
  canvas.setAttribute(
    "aria-label",
    `${meta.name}三维模型，可拖动旋转、滚轮缩放，聚焦后支持方向键旋转、空格暂停、R 重置、F 全屏`,
  );

  poster.alt = `Blender 渲染的${meta.name}预览`;
  poster.src = `${assetBase}${tag}.png`;
  poster.hidden = false;

  const download = document.querySelector("#download");
  download.href = `${assetBase}${tag}.glb`;
  download.download = `${tag}.glb`;
  document.querySelector("#release").href =
    `https://github.com/ZeroMarker/model/releases/tag/${tag}`;

  const number = new Intl.NumberFormat("zh-CN");
  document.querySelector("#triangles").textContent =
    meta.triangles != null ? number.format(meta.triangles) : "—";
  document.querySelector("#materials").textContent =
    meta.materials != null ? `${meta.materials} 种 PBR` : "—";
  document.querySelector("#file-size").textContent =
    meta.bytes != null ? formatSize(meta.bytes) : "—";

  if (Array.isArray(meta.highlights) && meta.highlights.length) {
    const details = document.querySelector("#details");
    details.textContent = "";
    for (const item of meta.highlights) {
      const article = document.createElement("article");
      const num = document.createElement("span");
      num.className = "detail-number";
      num.textContent = item.number;
      const h3 = document.createElement("h3");
      h3.textContent = item.title;
      const p = document.createElement("p");
      p.textContent = item.copy;
      article.append(num, h3, p);
      details.append(article);
    }
  }
}

function showError(error) {
  panel.classList.remove("ready");
  panel.classList.add("failed");
  poster.hidden = false;
  loading.hidden = false;
  loadingText.textContent =
    "交互模型暂时无法加载。你仍可查看预览或下载模型，刷新页面后重试。";
  for (const button of [rotate, reset, fullscreen]) button.disabled = true;
  console.error("Model viewer:", error);
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

async function mount() {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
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
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.autoRotate = !reducedMotion;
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

  const loader = new GLTFLoader();
  let visible = true;
  let ready = false;
  let needsRender = true;
  let disposed = false;
  let currentModel = null;
  let loadGeneration = 0;
  const center = new THREE.Vector3();
  let radius = 1;
  let modelBounds = null;
  let fitted = false;

  controls.addEventListener("change", () => {
    needsRender = true;
  });

  const render = () => {
    if (disposed || !visible || document.hidden || !ready) return;
    controls.update();
    if (needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
  };

  const fitShadowCamera = () => {
    const extent = Math.max(radius * 2.2, 1.5);
    Object.assign(key.shadow.camera, {
      left: -extent,
      right: extent,
      top: extent,
      bottom: -extent,
      near: 0.1,
      far: extent * 8 + 10,
    });
    key.target.position.copy(center);
    scene.add(key.target);
    key.shadow.camera.updateProjectionMatrix();
  };

  // Resizing must not discard the angle the user orbited to: keep the current
  // view direction and only re-solve the framing distance for the new aspect.
  const fit = () => {
    if (!modelBounds) return;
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

  const disposeObject = (object) => {
    const textures = new Set();
    object.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry.dispose();
      for (const material of Array.isArray(child.material)
        ? child.material
        : [child.material]) {
        for (const value of Object.values(material)) {
          if (value?.isTexture) textures.add(value);
        }
        material.dispose();
      }
    });
    for (const texture of textures) texture.dispose();
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    renderer.setAnimationLoop(null);
    resizeObserver.disconnect();
    observer.disconnect();
    document.removeEventListener("visibilitychange", synchronizeLoop);
    controls.dispose();
    disposeObject(scene);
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

  const loadModel = async (modelId) => {
    const generation = ++loadGeneration;
    ready = false;
    fitted = false;
    panel.classList.remove("failed", "ready");
    canvas.classList.remove("ready");
    loading.hidden = false;
    loadingText.textContent = "正在加载模型元数据…";
    for (const button of [rotate, reset, fullscreen]) button.disabled = true;

    const manifest = await fetchJson(`${assetBase}${modelId}.json`);
    if (disposed || generation !== loadGeneration) return;
    applyMetadata(manifest);

    const tag = manifest.tag || `${manifest.id}-${manifest.version}`;
    const gltf = await loader.loadAsync(`${assetBase}${tag}.glb`, (event) => {
      if (generation !== loadGeneration) return;
      if (event.total) {
        loadingText.textContent = `正在加载模型 ${Math.round((event.loaded / event.total) * 100)}%`;
      }
    });

    const nextModel = gltf.scene;
    if (disposed || generation !== loadGeneration) {
      disposeObject(nextModel);
      return;
    }

    if (currentModel) {
      scene.remove(currentModel);
      disposeObject(currentModel);
    }

    nextModel.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    currentModel = nextModel;
    scene.add(currentModel);

    modelBounds = new THREE.Box3().setFromObject(currentModel);
    const sphere = modelBounds.getBoundingSphere(new THREE.Sphere());
    center.copy(sphere.center);
    radius = sphere.radius;
    ground.position.y = modelBounds.min.y - 0.01;
    fitShadowCamera();

    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    fit();

    ready = true;
    needsRender = true;
    panel.classList.add("ready");
    canvas.classList.add("ready");
    loading.hidden = true;
    for (const button of [rotate, reset, fullscreen]) button.disabled = false;
    if (!panel.requestFullscreen) fullscreen.hidden = true;
    synchronizeLoop();
    render();
  };

  const renderSwitcher = (catalog, activeId) => {
    if (!catalog.models || catalog.models.length <= 1) {
      switcher.hidden = true;
      return;
    }
    switcher.hidden = false;
    switcher.textContent = "";
    for (const item of catalog.models) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "model-tab";
      button.textContent = `${item.index} · ${item.name}`;
      button.setAttribute("aria-current", String(item.id === activeId));
      button.addEventListener("click", () => {
        if (item.id === activeId) return;
        const url = new URL(window.location.href);
        url.searchParams.set("model", item.id);
        window.history.replaceState({}, "", url);
        renderSwitcher(catalog, item.id);
        loadModel(item.id).catch(showError);
      });
      switcher.append(button);
    }
  };

  try {
    let catalog;
    try {
      catalog = await fetchJson(`${assetBase}catalog.json`);
    } catch {
      catalog = {
        defaultModel: registry.defaultModel,
        models: registry.models.map((entry) => ({
          id: entry.id,
          index: "001",
          name: entry.id,
        })),
      };
    }

    const requested = new URLSearchParams(window.location.search).get("model");
    const validIds = new Set(catalog.models.map((entry) => entry.id));
    const activeId =
      requested && validIds.has(requested)
        ? requested
        : catalog.defaultModel || registry.defaultModel;

    renderSwitcher(catalog, activeId);
    await loadModel(activeId);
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
    needsRender = true;
  });

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await panel.requestFullscreen();
    } catch (error) {
      console.warn("Fullscreen unavailable:", error);
    }
  };
  fullscreen.addEventListener("click", toggleFullscreen);
  document.addEventListener("fullscreenchange", () => {
    const active = document.fullscreenElement === panel;
    fullscreen.setAttribute("aria-pressed", String(active));
    fullscreen.setAttribute(
      "aria-label",
      active ? "退出全屏" : "全屏查看模型",
    );
  });

  // Keyboard accessibility when canvas is focused.
  canvas.addEventListener("keydown", (event) => {
    if (!ready) return;
    if (event.code === "Space") {
      event.preventDefault();
      controls.autoRotate = !controls.autoRotate;
      updateRotateLabel();
    } else if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      controls.reset();
      needsRender = true;
    } else if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      toggleFullscreen();
    } else if (event.key.startsWith("Arrow")) {
      event.preventDefault();
      controls.autoRotate = false;
      updateRotateLabel();
      const offset = camera.position.clone().sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      const step = 0.12;
      if (event.key === "ArrowLeft") spherical.theta -= step;
      if (event.key === "ArrowRight") spherical.theta += step;
      if (event.key === "ArrowUp")
        spherical.phi = Math.max(controls.minPolarAngle, spherical.phi - step);
      if (event.key === "ArrowDown")
        spherical.phi = Math.min(controls.maxPolarAngle, spherical.phi + step);
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      needsRender = true;
    }
  });
}

mount().catch(showError);
