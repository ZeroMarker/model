# 湘潭大学室内外漫游 · 第十三阶段

解压后使用 Chrome 或 Edge 打开 output/xtu-indoor/index.html。点击“进入图书馆”“进入一教”或“进入办公楼”，从选中建筑的室外入口开始，沿台阶经过门洞到达大厅。部署时复制整个 web 文件夹。首次打开追加 #inside-lib、#inside-teach1 或 #inside-office 可直接启动相应的进楼路线。

## 漫游

- 在底部目的地列表选择一层大厅、二层走廊、具体房间或室外入口，点“出发”。楼内和楼外可以直接互选，路线会经过门洞和楼梯。入楼演示默认 8 倍，可改为 1 倍或 3 倍。
- 自由探索时用 WASD、左右方向键或屏幕方向键，拖动画面转向。手动移动会暂停导航。朝大厅中央楼梯走可上楼，二层转身可下楼。沿横向走廊左右各有一间典型房间。小地图按楼层显示，可见橙色楼梯与路线。
- 要步行出楼，请选择当前楼的“室外入口”或其他楼宇。按 Esc 或点击顶部“退出”会结束第一人称漫游，回到外部导览。
- 左上角可切换日夜、暂停动态。移动端可在控制面板内上下滚动。

## 模型范围

| 建筑 | 一层 | 二层 |
|---|---|---|
| 图书馆 | 开放阅览室、人文书库 | 研修室、数字阅览室 |
| 第一教学楼 | 普通教室、多媒体教室 | 研讨室、自习教室 |
| 综合办公楼 | 综合服务厅、会议室 | 行政办公室、洽谈室 |

三栋楼都沿用前期模型外立面与入口位置，中央区域各建两层，楼梯各 28 级。图书馆入口大台阶顶部计为本次漫游的首层。项目未提供核实过的室内图纸，楼层、格局、功能、导向标识及家具均为示意，不代表真实部门位置或消防通道。其他楼层、侧翼和室外建筑沿用原先外观。步行碰撞按简化边界处理，小件装饰可能穿插。

## 文件与重建

output/xtu-indoor 内的 lib.glb、teach1.glb 和 office.glb 可单独导入 Blender，保留校园世界坐标，每栋按外立面、首层与楼梯、二层、顶板分组。可隐藏外立面和上层查看内部。每个模型单位约 1.66 米。plans.json 包含房间、构件、标识和碰撞数据。中文字牌、室内补光、地图、交互和导航在网页中生成。

在解压根目录使用 Node.js 与 Python 执行以下命令。

```sh
npm ci
npm run xtu:indoor
node scripts/xtu-indoor-check.mjs
python scripts/xtu-indoor-package.py
```

前期校园数据依据及处理记录见 docs/xtu 目录。地图数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
