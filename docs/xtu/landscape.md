# 湘潭大学校园景观 · 第七阶段

解压后用 Chrome 或 Edge 双击打开 `output/xtu-landscape/index.html`，无需联网。选择琴湖、画眉潭、荷花近景、一教玉兰或秀山定位。用“景观”对照植被与岸线。查看地形或原始地表时景观自动隐藏。部署时完整复制同目录的 web 文件夹，通过 HTTP 访问，可追加 `#qin` 直达琴湖。

## 模型与精度

优先打开同目录 campus.blend 或 campus.glb。landscape.glb 仅包含新增景观。整合版移除了第六阶段与地形重复的水面和运动场面片，直接在旧版上叠加可能遮住荷叶和桥面。planting.csv 记录布置，stats.json 记录数量和单位，landscape.json 保存可复用网格与实例。

沿用[第六阶段高程与坐标基准](terrain.md)，独立点平面配准均方根误差约 32 米。依地形三角面布置树木和岸带，避开建筑、道路与运动场。2,939 株树和 1,263 丛灌木是程序布置数量。西湖分片、岸线、桥型、树种和株位均为展示估算，不能用于工程放样。春季玉兰与夏季荷花同场展示。

## 依据

琴湖参考[学校航拍](https://www.xtu.edu.cn/info/1611/19140.htm)、[琴湖游道资料](https://jijianchu.xtu.edu.cn/info/1041/2475.htm)和[地图线位](https://www.openstreetmap.org/way/1210782711)。花木参考[湘大新闻网](https://news.xtu.edu.cn/info/1001/2607.htm)。地图数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。地形来源与处理详见 terrain.md，在压缩包内请查阅 docs/xtu/terrain.md。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

## 重新生成

在项目根目录安装 NumPy、SciPy、Shapely 2 和 Node 依赖，使用 Blender 5.3。保留第六阶段的输入，依次执行以下命令。

```sh
npm ci
python scripts/xtu-landscape.py
blender -b output/xtu-terrain/campus.blend --python-exit-code 1 -P blender/xtu_landscape.py
npm run xtu:landscape
python scripts/xtu-landscape-package.py
```
