# 湘潭大学校园材质与分级渲染 · 第十四阶段

解压后使用 Chrome 或 Edge 打开 output/xtu-real/index.html。点击“林下近景”查看树皮、叶簇、立面和步道，点击“收起面板”扩大视野。切换“环境光遮蔽”对比墙角、台阶和家具接触处。近景建议使用精细画质，手机默认均衡画质。流畅画质保留原有简化树模，关闭新增表面细节与屏幕空间遮蔽。

部署时复制包内 output/xtu-real/web 整个文件夹。首次打开可在地址后追加 #grove、#lib、#mirror、#lake-night、#walk、#bus 或 #inside-teach1。单文件版嵌入了纹理和各区模型，可直接离线使用。

## 画质与范围

- 建筑沿用 139 栋楼的既有模型。近景按校园分区加载精细立面，远景使用简化楼体和示意窗格。三栋重点建筑的两层室内示意布局保留。
- 2,930 个景观树位与 62 个从旧版建筑和广场中分离的树位共用 7 种树形。采用锥形枝干、带透明通道的叶簇及风动。精细档按相机距离约 67 和 215 个模型单位划分近、中、远景，均衡档约 36 和 142。远景切换距离按树位小幅错开。每个单位约 1.66 米。
- 原创 2048 × 2048 程序纹理用于墙面、木纹、沥青、草地和树叶。网页在地面叠加 2048 × 2304 接触遮蔽贴图，在校园近景使用 16 次深度采样计算屏幕空间环境光遮蔽。高空全景和地形分析模式停用此后处理，屏幕外物体不会参与。遮蔽可能在轮廓附近形成轻微暗边。
- 树种、纹理、楼体细节和交通为展示估算。未进行逐株扫描、现场材质采样或实景摄影测量。设备实际帧率由显卡和屏幕分辨率决定。

## 编辑资产

- buildings.glb 包含 139 栋建筑及三个示意室内，按楼栋和材质分组。嵌入饰面、砖墙、木纹和两张法线贴图。
- forest.glb 包含全校高细节静态树木，共享枝干与叶簇网格，内嵌透明叶片纹理。两份 GLB 共用校园坐标，导入同一场景时保留原始变换。它们分别只含建筑层和乔木层。地形、动态交通、风动、导航、阴影和画质切换在完整网页中查看。
- surfaces.jpg 的红、绿、蓝通道分别存储矿物表面、沥青骨料和木纹细节。grass.jpg 是草地明暗图，branches.webp 是叶簇图集，contact.png 为校园遮蔽图。其余 JPG 用于 GLB。

## 重新生成

使用 Node.js、Python、NumPy、Pillow、SciPy 与 Shapely。在解压根目录执行下列命令。若保留压缩包中的贴图，可跳过第一条 Python 命令。

```sh
npm ci
python scripts/xtu-materials.py
npm run xtu:real
python scripts/xtu-real-package.py
```

资料与精度说明见 docs/xtu 目录。地图数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
