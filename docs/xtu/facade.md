# 湘潭大学校园建筑立面 · 第八阶段

解压后双击 output/xtu-facade/index.html，在底栏点图书馆、办公楼、一教、二教或三教，选“门厅近景”查看门扇、窗框、拉手和檐下构件。选“查看全楼”返回。网页服务请部署整个 web 目录，地址后加 #lib 可直达图书馆。全校远景使用简化楼体，拉近后按区加载精细模型。

## 文件与范围

- campus.blend 是可编辑全校工程，保留第七阶段植被与地形。默认相机为图书馆，另存有门厅及四栋楼的立面相机。
- campus.glb 包含完整校园。buildings.glb 单独包含 139 栋建筑，二者无需叠加。inventory.json 每行记录楼名、原模型独立窗面数、更新后的多边形数。
- 共细化 22,512 个窗面。重点建筑采用立体边框、墙面分缝、压顶、排水管及入口五金。图书馆增加连续扶手，一教细化空调百叶。普通楼群采用轻量窗格和入口构件。网页按顶点颜色合批，金属与玻璃的反光效果以 Blender 和完整 GLB 为准。
- 楼体沿用前期模型。资料依据见 docs/xtu/README.md、terrain.md 与 landscape.md。二教、普通楼群及未见立面的细节为推定。窗数、分缝、五金、色彩和尺寸均为展示设计，未经现场测量。三道拱门与广场沿用上一版。

## 重建

在项目根目录安装 Node 依赖，使用 Blender 5.3 运行以下命令。第七阶段工程作为只读输入保留。

```sh
npm ci
blender -b output/xtu-landscape/campus.blend --python-exit-code 1 -P blender/xtu_facade.py
npm run xtu:facade
python scripts/xtu-facade-package.py
```

地图数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
