# 第十五阶段 · 湘潭大学地标实景参考版

解压后直接打开 output/xtu-match/index.html。在底栏切换拱门、图书馆、一教和办公楼。网页服务也可以直接托管 output/xtu-match/web，支持 #gate、#lib、#teach1、#office。完整场景含地形、植被、漫游与室内。buildings.glb 仅含建筑，广场和三道拱门在 web/manifest.json 的 tiles.plaza 对应文件中。lib.glb、teach1.glb 和 office.glb 可单独查看。

## 参考与推定范围

对照[校方校园实景相册](https://www.xtu.edu.cn/xysh/xyfg/Dxy.htm)第 1、4、5、6 张和 [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) 影像。采用 Web Mercator 第 18 级，列 213251–213253，行 109912–109916，中心约东经 112.8575°、北纬 27.885°。影像仅用于目视比对，拍摄日期未核实。未随包分发参考图片。

| 位置 | 照片与俯视图可辨特征 | 模型处理 |
|---|---|---|
| 三道拱门 | 三孔折角、顶缝、广场轴线 | 沿原斜柱补边和分缝，增加草坪边植与花带，保留代排校名及轮廓铜像 |
| 图书馆 | 深门廊、横向分层、屋顶双塔与前庭圆岛 | 增设廊柱饰面、窗扇、玻璃桥分格、楼梯扶手与绿岛 |
| 一教 | 暖色墙面、重复竖格、挑檐、外机、南侧步道 | 补充窗间板、百叶、檐口和步道绿篱 |
| 综合办公楼 | 高低翼、玻璃厅及南侧弧形轮廓 | 用 16 段近似弧面，更新碰撞网格并移出冲突树木。新增弧翼仅设外壳 |

保留原图坐标、室内示意布局与道路。参考旧配准表，图书馆、一教、办公楼和校门控制点偏差约 7、20、26、61 米，校门控制点与折拱未必同址。新增构件为局部目视拟合，窗数、弧度、植栽、色彩和背立面均为估算。不能用于量距或施工。

## 复现与测试

在原工程安装依赖并准备阶段十四纹理后运行 npm run xtu:match。脚本优先使用 output/xtu-match 已有纹理，缺失时读取 output/xtu-real。运行 node scripts/xtu-indoor-check.mjs --match 校验门洞与路线。运行 npm run build 后使用 npx playwright test xtu-match 验证桌面及手机离线版。运行 python scripts/xtu-match-package.py 校验并打包。
