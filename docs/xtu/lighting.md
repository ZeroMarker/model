# 湘潭大学光影校园 · 第十阶段

解压后用 Chrome 或 Edge 打开 output/xtu-lighting/index.html。点击左上角“切换夜景”或“切换白昼”，在“街景”查看灯下铺装，选“倒影”查看琴湖。进入地形分析模式时暂时停用光照切换，返回“校园”恢复选择。网页部署请复制整个 web 文件夹。首次打开可追加 #night、#street、#mirror 或 #lake-night，分别定位到图书馆路口夜景、路口白昼、琴湖白昼和琴湖夜景。

## 版本与表现

- 网页在近景分区加载后显示建筑窗光。路灯沿用第九阶段 662 处坐标，使用灯头光晕与地面光照贴图。“设施”可关闭路灯和铺装。白天开启太阳阴影。五处水面按各自高程计算，近景只为最近一处启用镜面反射，远景保留水色。
- campus.blend 默认第 2 帧夜景，第 1 帧为白昼。时间轴控制太阳、天空、灯光和窗材质。路灯共享一组光源参数，采用 Cycles 渲染。切到“湖上倒影”相机可复现琴湖视角。
- day.glb 和 night.glb 为独立材质快照，夜版保存窗面和灯头自发光。查看器决定环境照明，网页光斑、平面反射以及 Blender 灯光、程序天空和水纹未嵌入 GLB。PNG 为 Blender 渲染。
- 太阳方向、天空颜色和开灯分布采用展示预设，未按实测日期、照度或居民活动校准。不同渲染器的亮窗分布可能不同。

## 重新生成

从解压目录使用 Blender 5.3、Node.js 和 Python 运行以下命令。第九阶段场景作为输入。

```sh
npm ci
blender -b output/xtu-streets/campus.blend --python-exit-code 1 -P blender/xtu_lighting.py
npm run xtu:lighting
python scripts/xtu-lighting-package.py
```

模型依据和署名见 docs/xtu 目录。地图数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
