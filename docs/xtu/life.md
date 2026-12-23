# 湘潭大学动态校园 · 第十二阶段

解压后使用 Chrome 或 Edge 双击 output/xtu-life/index.html。选择“跟随校园巴士”进入追车视角，拖动画面或点击“停止跟随”恢复自由观察。点击“街景”观察行人及自行车，选择“倒影”查看琴湖水纹。可随时切换夜景、步行或暂停动态。系统开启减少动态效果时默认暂停，点击“播放动态”即可启动。地形分析模式隐藏动态角色。

部署时复制整个 web 文件夹，首次打开可追加 #bus、#lane、#walk、#mirror 或 #lake-night。动态功能在网页中运行，独立静态 GLB 无法播放这些程序动画。

## 范围

- 194 名行人在 64 段步道和栈桥路段往返。24 名骑行者沿教学区外侧车道骑行，3 辆校园巴士沿约 1.27 公里的模型环线行驶。每圈设置 6 次减速停靠，每次 5 秒。
- 角色按镜头距离显示，位置由道路与桥面高度决定。路线避开网格内的固定障碍，未模拟动态碰撞、行车避让、乘客上下车或真实班次。数量和路线为演示设定。
- 乔木树冠按高度和位置摆动。水纹随时间变化，近景为最近一处水面渲染平面反射。暂停动态保持当前画面，仍可移动视角和使用导航。

## 重建

使用 Node.js 和 Python。在解压根目录执行以下命令，沿用第十一阶段网格。

```sh
npm ci
node scripts/xtu-life-check.mjs
npm run xtu:life
python scripts/xtu-life-package.py
```

前期模型依据和署名见 docs/xtu 目录。地图数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
