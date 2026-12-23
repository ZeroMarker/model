# 第十八阶段 · 湘潭大学建筑实景参考版

## 查看

解压后双击 output/xtu-detail/review.html，按名称、编号或影像等级筛选。点建筑名称打开对应模型。单独打开同目录 index.html 也能离线漫游，面板左右箭头切换这批 107 个对象。拖动旋转，滚轮缩放，“正射”检查屋顶和轮廓。校方网页和地图链接需要联网。

- campus.glb 包含全校静态建筑、道路、水面、植被、地形和已有室内。detail107.glb 仅含本批 107 个独立网格，保留校园坐标。两者不要叠加。shells.glb 为建筑外壳层，forest.glb 为单独树木层。
- review.csv 列出各对象的旧版与本版层数、模型高度、材质、屋面、门窗数量、地图及参考来源。records.json 保存模型参数、影像像素样本数、屋顶色调、入口边、网格统计等。placement.json 中 survey 类型采用世界坐标顶点，变换为单位矩阵。
- 浏览器包含 66 处按地图名称代排的入口标识、动画、夜间窗光、自动导航。未获取的字体和标牌原图没有嵌入。GLB 为静态几何，不含网页动态效果、交互导航和这些文字标识。

## 证据与模型选择

第十七阶段已适配 214 个地块。本版按剩余地图编号建模 107 个对象，包含 105 个带门窗的围护结构和 2 个开放式顶棚，共计 321 个地图对象。对象数量不能用来统计实际楼栋。没有新增室内，原图书馆、一教和综合办公楼仍可进入。

逐栋用第十六阶段相同的 WGS84 变换投影地图轮廓，查看卫星截图，内缩边界取样并剔除明显植被和暗影。屋面色调按样本和目视判读估算。A 级 19 个屋顶较清晰，B 级 63 个局部可辨，C 级 25 个受分辨率、遮挡或影像时相影响明显。该分级只适用于屋顶判读，不能证明层数或立面。西侧局部高倍率影像不可用，沿用第 17 级影像。屋顶与楼体基底可能有投影差，保留第十六阶段的地面轮廓与第十七阶段的碰撞边界。

- [校方餐饮服务](https://www.xtu.edu.cn/info/1107/18868.htm)提供琴湖餐厅和乐园餐厅外景。琴湖餐厅由原先估算的五层修正为两层，增加弧形檐口、横向窗带与屋面设备。乐园餐厅的粉色饰面和入口参考校方照片。千喜鹤餐厅位于南苑师生餐厅地下，地图独立对象与实际地下空间的对应关系仍需复核，本版未把地下平面推断为可进入空间。
- [学生活动中心外景和介绍](https://cxcy.xtu.edu.cn/info/1108/1073.htm)提及一至四层与地下区域，本版按四个地上展示层处理，加入红砖框架、内退连廊、柱、栏杆及椭圆采光构件，未测绘地下部分。
- [校方校园相册](https://www.xtu.edu.cn/xysh/xyfg/Dxy.htm)中的工科楼群用于参考红褐色墙垛和灰白墙面，未确认每个单体。[校方航拍](https://www.xtu.edu.cn/info/1611/19140.htm)用于参考体育馆及附属屋面。[校医院简介](https://www.xtu.edu.cn/xysh/ggfw/xyy1.htm)表明院区有多栋建筑，单一地图轮廓只作示意。商学院内院、大礼堂分段屋面和图书馆报告厅扇形蓝顶依据俯视影像近似制作。
- 地图中 651483478、651483549 和 1283344805 有五层与平屋顶记录。除这三项、琴湖餐厅和学生活动中心外，102 个对象的展示层数按用途与形体估算。53 个对象的层数参数与旧版不同，包括顶棚。所有单层层高、窗间距、侧背面、阳台、机房和具体材料均为建模估值。没有为每栋建筑取得独立立面照片或实测高度，不宜用于施工、测量或通行决策。
- 仍采用原先的校园尺度与地理误差范围。屋面内院、退台、外挑装饰及开放顶棚未增加步行通道，碰撞按原地块保守处理。门窗和阳台数量是模型生成量。

## 数据与复现

[Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) 第 17 级全校拼图与部分第 19 级局部俯视图用于本地核对。影像拍摄时间未确认。参考照片与卫星图未打包，公开分发前需复核相关使用条件。地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，衍生地图数据沿用 ODbL 1.0。

在原工程运行 npm run xtu:detail。Python 端需要 NumPy、Pillow、Shapely 2.1+、output/geo/osm.xml 和 output/geo/xtu17.png。保留了匹配原始地图顺序的判读记录。更换输入时需重新核对编号与判读。压缩包内附已生成的 survey.json 和第十七阶段 layout.json，安装 npm 依赖后可直接执行 node scripts/xtu-fusion.mjs --detail，再执行 python scripts/xtu-detail-index.py，无需原始影像。导航检查用 node scripts/xtu-fusion-check.mjs --detail。npm run build 后可运行 npx playwright test xtu-detail。python scripts/xtu-detail-package.py 构建和校验交付包。

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
