# 湘潭大学校园道路与公共设施 · 第九阶段

解压后双击 output/xtu-streets/index.html。点击“路口”“街景”“停车区”定位。“设施”控制新铺装、路缘、标线、车辆和街道家具。地形模式自动隐藏该层。通过 HTTP 部署时完整复制 web 目录，可用 #street、#lane、#parking 直达。

校园模型沿用第八阶段建筑和第六阶段地形。道路、铺装与标线按地形三角面裁切。人行道在岸线、建筑、广场等限制区域会中断。第九阶段移除了 49 个与路面冲突的植被实例，原工程未改动。

模型包含 662 盏路灯、135 张长椅、96 处过街标线、96 个双向箭头牌、7 个停车标牌和 7 处停车区，共 56 个示意车位、28 辆示意车辆。设施按几何条件布置，未经逐点测绘。箭头不代表实际目的地，路灯仅展示外形。停车位及标线不代表校方交通管理规定。

campus.blend 为可编辑场景，campus.glb 为完整模型，streets.glb 只含本阶段新增物件。直接叠加在旧模型上会保留冲突的植被。stats.json 为数量清单，streets.json 保存构件、位置及移除的植被序号。

## 重建

项目根目录需具备 Blender 5.3、Python、NumPy、Shapely 2.1 和 Node.js。依次运行以下命令。

```sh
npm ci
python scripts/xtu-streets.py
blender -b output/xtu-facade/campus.blend --python-exit-code 1 -P blender/xtu_streets.py
npm run xtu:streets
python scripts/xtu-streets-package.py
```

地形、景观和建筑来源见 docs/xtu 下的 terrain.md、landscape.md 和 facade.md。地图数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
