# 第十六阶段 · 湘潭大学校园地理配准

解压后双击 output/xtu-register/index.html。用“正射”切换俯视，“偏移”显示旧参考点到地图点的方向与位移。选楼可查看外接矩形尺寸及朝向，底栏坐标表示视图焦点或步行位置。步行采用 WASD 或屏幕方向键，拖动转向，Esc 或再次点步行退出。建筑和水面阻挡步行，地图中的桥面可跨水。坐标小数位数不代表精度。

本版重建校园尺度的室外地理模型。旧版 139 个模型对象与地图 321 个建筑轮廓存在合并、拆分与缺失情况。地理版使用简化立面、估算层高和示意树木。选“第十五阶段 · 细节漫游”可打开原有室内、动态与精细立面版本。原版保持旧坐标，两个场景没有同步相机和导航，不能混用坐标。

## 位置与数据

- 以 [OpenStreetMap 校园边界](https://www.openstreetmap.org/way/195864362) 选取质心在校界内的闭合建筑、水体和运动场，按边界裁剪道路中心线。道路统计包含步道、台阶、服务道和分离的人行道，不能视为机动车道里程。缺少宽度的路段按类型估算。地图快照哈希见 stats.json。
- 影像参考 [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer)。Web Mercator 第 17 级从列 106622、行 54952 起各 8 瓦片，每片 256 像素，西北起算，像素中心取 0.5 偏移。地面像素约 1.05 米，拍摄日期未核实。对照影像添加南门广场示意铺装、修订西湖北端和画眉潭东北角。没有附带原始影像。
- campus.geojson 为 WGS84 经度、纬度，建筑表列出多边形质心、最小面积外接矩形长宽与长轴方位角，正北起顺时针 0–180°。复杂建筑的外接矩形不等同于主楼尺寸，方位不表示正门朝向。轮廓不等同于在用楼栋数量。高度与门窗未测量。
- campus.glb 以米计，X 向东、Y 向上、Z 向南。经度约为 112.857 + X / 98464.284，纬度约为 27.887 − Z / 110817.63。Y 加 45 为平滑后的近似展示高程。地面来自第六阶段 Copernicus GLO-30 地表数据，做了平滑和水体、运动场整平，未重测地形。

## 如何判断精度

1. checks.csv 的 shift_m 是旧图相似变换结果到地图质心或校门节点的距离。14 个对应点由第六阶段配准表提供。它们的位移不能直接当作精度。
2. 对校门、三个田径场、体育馆、体训馆在影像上手工选中心点，与旧位置及新地图位置分别计算二维欧氏距离。六点未用于本版拟合。均方根误差由 26.90 米降至 7.12 米。体育馆从 13.23 米增至 16.17 米，体训馆从 2.37 米增至 2.80 米。屋顶和场地中心定义、影像时相及地图偏移都可能产生差异。原第六阶段 32.46 米使用另一组地图检查点，不能直接比较。
3. line-checks.csv 中的距离为影像样点至对应折线的最短距离。9 个未参与修形的湖岸点、5 个桥面中心线点和 3 个拟合区点分别列出。拟合区点不参与独立检查。岸线会随水位和植被变化。桥面结果不代表所有道路精度。
4. 地图和影像可能存在共同数据来源。所有检查均为图像一致性复核，不能代替地面控制测量。尚未验证全校 5 米以内精度，不宜用于施工、确权或通行导航。

## 构建与来源

在原工程用 npm run xtu:register 构建。Python 依赖 numpy、scipy 和 shapely 2.1 以上。需原工程 output/geo/osm.xml 及 output/xtu-terrain 的 georef.json、registration.csv、elevation.npz。运行 node scripts/xtu-register.mjs 可从已打包 scene.json 单独再生成 GLB 与网页。桌面与离线移动视口测试见 tests/browser/xtu-register.spec.js。打包用 python scripts/xtu-register-package.py。

地图数据库 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供地图衍生数据。影像参考仅用于本地分析，公开分发前需复核影像及衍生成果的使用条件。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
