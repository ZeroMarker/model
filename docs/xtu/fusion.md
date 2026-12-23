# 第十七阶段 · 湘潭大学融合校园

解压后用 Chrome 或 Edge 打开 output/xtu-fusion/index.html。该文件已内嵌模型、材质、导航网格和脚本，可脱机使用。无需打开旧版或另启服务。网址片段支持 #lib、#teach1、#office、#gate 和 #qin。

## 体验室内外漫游

1. 在底栏点“一教”，选择“二层 · 研讨室”，点“自动导航”。相机从楼前道路进入大厅，走楼梯上二楼，再穿过走廊进入房间。
2. 选择“第一教学楼 · 出口”并再次导航，可原路回到室外。也可以直接选择图书馆、办公楼的大厅或房间，以及三道拱门和琴湖岸边。
3. 按 WASD 或触控方向键接管步行，拖动改变视线。点“步行”或按 Esc 退出第一人称模式。点底栏地标会直接切换观察点。
4. 点“夜景”切换路灯和窗光。“播放动态”控制行人、自行车、校园巴士、风和水面。系统开启减弱动画时默认暂停。正射模式暂停交通动画。性能不足时可关掉光遮蔽。

## 交付内容

- index.html 提供完整交互。campus.glb 是静态三维模型，含配准地形、路网、湖面、建筑、三处室内、植被与路灯。外部查看器不会执行网页中的动画、室内指示牌、导航、灯光控制和碰撞。shells.glb 和 forest.glb 是单独的精细外壳与树木层，完整模型中已经包含它们。
- placement.json 记录地块编号、建筑原型、缩放、旋转弧度、基准高和旧模型原点。原型名称指资产来源，建筑身份沿用配准地图。第十六阶段的 campus.geojson、buildings.csv、checks.csv 与 line-checks.csv 随包保留作为平面参考。
- 本版以第十六阶段的 WGS84 局部平面为准，X 向东、Y 向上、Z 向南，以米为单位。经度约为 112.857 + X / 98464.284，纬度约为 27.887 − Z / 110817.63。Y 加 45 为近似展示高程。按地形整平重点楼前场地，室内与建筑外壳共用变换矩阵。行人与相机使用地面、道路、步道和桥面的三角形高度采样。
- 地图共 321 个建筑轮廓。图书馆、综合办公楼、一至三教五个地块配置重点模型，另有 209 个地块按外接矩形适配建筑原型，其余 107 个保留地图轮廓生成的立面。三道拱门和广场单独处理。旧版楼体与真实地块没有逐栋对应关系，普通建筑不代表实测外观。第三教学楼按原北区位置近似匹配到地图标注的文学与新闻学院地块，身份待校核。校名为代排、铜像为轮廓示意。
- 植被使用原有树型与风动效果，避开新楼体、路网和水域，补植到可用位置。2,992 株树、532 处路灯均为示意。车辆与行人的路线重建于注册路网，动态角色仅供展示。碰撞覆盖楼体、室内墙体和家具、校门、树干、灯杆及非桥面水域，不模拟人与车辆的物理碰撞。
- 导航采用 1 米室外网格和室内局部网格，步行逐段检查。图书馆、一教、综合办公楼各有两层可达空间、楼梯及四个房间。其余建筑仅供外观查看。布局、门洞与层高均未实测。第十六阶段几何配准误差仍然适用，未进行新增实地测量，本模型不用于真实通行引导。

## 构建与验证

在工程根目录安装 npm 依赖及 Python 的 NumPy、SciPy、Shapely 2.1+ 后执行 npm run xtu:fusion。输入为第十五阶段网页分块、材质及清单，第十六阶段 scene.json、旧建筑清单和第六阶段配准参数。构建产物还写至 site/public/xtu-fusion/ 和 output/xtu-release/web/fusion/。使用 node scripts/xtu-fusion-check.mjs 验证坐标往返、144 条室内外路线和两条交通轨迹。npm run build 后可执行 npx playwright test xtu-fusion 验证浏览器。使用 python scripts/xtu-fusion-package.py 打包。

地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，地图衍生数据依 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。影像参考及限制见 register.md 和 match.md。未打包卫星影像或校方照片。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
