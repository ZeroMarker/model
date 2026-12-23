# 湘潭大学第一人称校园漫游 · 第十一阶段

解压后双击 output/xtu-walk/index.html，选择“步行”。全景默认从图书馆路口开始。也可先搜索建筑并选中，再点“步行”从楼外开始。网络部署需复制 web 整个目录，首次打开追加 #walk 可直接进入步行模式。第十阶段的日夜切换和琴湖倒影保留。

## 操作

- W、S 前进后退，A、D 横移，Shift 快走，左右方向键或按住画面拖动转向。手机按住左下方向键行走，拖动画面改变视角。
- 右上角是北向小地图。绿色箭头表示朝向，橙色线表示路径。选择目的地后点“出发”，可以暂停、继续、结束，手动移动或拖动接管时自动暂停。导航距离为本段剩余路程。1× 对应约 1.55 米每秒，另提供 3× 和 8×。
- 按 Esc 或点击“退出”返回导览。步行采用校园模式、1× 地形和约 1.65 米视线高度。返回后可再选地形分析。
- 教学区漫游依次停靠图书馆、一教、综合办公楼、三道拱门。湖畔之旅经过画眉潭、图书馆、琴湖栈桥。中轴线经过三道拱门、综合办公楼、一教、图书馆。各站从当前位置规划，站间短暂停留。

## 建模范围

沿用前十阶段的地形和建筑。A* 搜索采用约 1.66 米间距的户外网格，优先人行道和道路，必要时经过可通行绿地。阻挡范围包括楼体基底、水域、主要树木与道路设施。栈桥保留通道。脚下标高由实际地形、道路铺装和桥面三角形插值。建筑按外轮廓保守避让，终点为楼外可达位置。小型物件可能出现局部穿插或过早阻挡，未开放室内或楼梯。路线与距离仅供模型体验，不能用于现场通行判断。

## 重建

安装 Python、Pillow、Shapely、NumPy、SciPy 和 Node.js，在解压根目录运行以下命令。

```sh
npm ci
python scripts/xtu-walk.py
npm run xtu:walk
node scripts/xtu-walk-check.mjs
python scripts/xtu-walk-package.py
```

本阶段功能在网页运行。模型来源和署名见 docs/xtu 目录。地图数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
