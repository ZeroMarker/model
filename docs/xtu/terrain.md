# 湘潭大学校园地形 · 0.6.0

## 查看

解压后用 Chrome 或 Edge 打开 output/xtu-terrain/index.html。网页可离线使用。选择“整平地形”，隐藏建筑并把垂直夸张调到 4× 可突出坡向。以 #terrain 结尾的网页链接会直接进入此模式。选择“校园”和 1× 可查看通常比例。原始地表模式自动隐藏建筑，避免重复显示屋顶。点选地面可读当前三角网内的插值高度，读数会消除显示倍率。双指缩放、单指旋转。若只有高程图看不到楼栋，请切回校园。

| 成果 | 用途 |
|---|---|
| campus.blend | Blender 5.3.1 可编辑场景，含相机、原有地标和连续地形 |
| campus.glb / surface.glb | 无夸张的全校模型和独立整平地形，坐标约定沿用原校园 |
| GLO30-XTU.tif | 未经整平的地表数据，171 列 × 151 行，Float32，WGS84 经纬度，像元中心为采样点，EGM2008 高程，单位米 |
| registration.csv / georef.json | 控制点、独立复核、相似变换系数与数据摘要 |
| elevations.csv | 各对象中心处的原始地表采样、整平标高和相对偏移。质心不一定是入口 |
| terrain.json / surface.json | 统计、三角形分类、顶点和各对象偏移 |
| web/ | HTTP 版，全部文件需放在同一静态目录 |

## 高程和误差

校园模型范围内，原始 DSM 在网格顶点处约 46.6–108.4 米。整平展示面约 46.8–103.1 米，高差约 56.2 米。北部高，西侧和南部较低。示例平台包括第三教学楼 95.4 米、图书馆 77.3 米、办公楼 70.0 米、南门广场 64.4 米。这些值用于三维展示，不能作为设计或测量依据。GeoTIFF 包含校园外缓冲区，整张裁片的极值会不同。

以 8 个分散的楼体及场地中心拟合二维相似变换。另用体训馆、画眉潭、网络与信息中心、机械楼、校医院和三拱门独立复核。6 点平面均方根误差 32.46 米，最大 60.95 米，落在三拱门。未达到早期方案的 5 米目标。旧版广场以推定端点计算的 0.724 米/像素与本次校园尺度不一致。没有强行满足 58 米局部距离，原有建筑高度与比例仍是估算。若需提高精度，优先补测南门、湖岸和分散路口的坐标及标高。

水平每图面单位约 1.66437 米，图面相对东向旋转约 −0.116°。Blender 采用 Z 向上，GLB 采用 Y 向上。为保持旧版楼群及导览兼容，GLB 沿用图面单位，导入按米工作的软件时统一乘 georef.json 的 scale。展示面高程约为模型竖坐标 × scale + 64.44549 米。学校平面图的范围线只是建模边界。

## 地形处理

用 Copernicus GLO-30 主数据和 Skadi 同范围 1 角秒样本对照。裁片相关系数约 0.986，仅表明宏观趋势相似，不等于独立的精度认证。原始地表包括树冠和建筑。网页的原始模式使用源栅格的双线性重采样值，之后由三角形插值。精确的原始像元见 GeoTIFF。

整平版先进行 3 × 3 邻域第 35 百分位和高斯平滑，再将旧楼址、广场、田径场、各湖面等划为水平区域。按几何边界与细分网格构建共边三角网，固定平台并平滑相邻高差，按图最短路上下包络限制过陡的网格边。道路三角形边坡度设计上限为 11.5%，不代表实测道路纵坡，也不是整张坡面的坡度上限。道路、水面与绿地直接共享边界。共 23,132 个顶面三角形，另有边缘剖面。五处湖面各自等高，未取得水深、岸线实测值和真实挡土墙资料。5 米等高线由展示面或地表插值得出，不能提高原始水平分辨率。

## 复现

在项目根目录使用 Blender 5.3.1、Node.js、Python 3，安装 numpy、scipy、shapely 2.1 以上、tifffile 和 Pillow。使用 npm ci 安装前端依赖。已打包的 sites.json、elevation.npz 和 georef.json 可直接用于生成整平面，重新拟合才需原始下载。恢复第四阶段模型时使用原校园脚本和可用中文字体。

```sh
blender -b --factory-startup --python-exit-code 1 -P blender/xtu.py
blender -b output/xtu-buildings/campus.blend --python-exit-code 1 -P blender/xtu_terrain.py -- --extract
python scripts/xtu-surface.py
blender -b output/xtu-buildings/campus.blend --python-exit-code 1 -P blender/xtu_terrain.py
npm run xtu:terrain
```

## 数据来源和署名

如需从头拟合，将下列源文件保存至 output/geo，运行 python scripts/xtu-georef.py。地图随时间更新，当前版本坐标见 registration.csv。

- dem.tif 来自 [Copernicus DEM GLO-30 N27 E112](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N27_00_E112_00_DEM/Copernicus_DSM_COG_10_N27_00_E112_00_DEM.tif)。[产品说明](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)。
- n27.hgt.gz 来自 [Mapzen Terrain Tiles / Skadi](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N27/N27E112.hgt.gz)，[数据来源说明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)，仅用于交叉检查。
- osm.xml 来自 [OpenStreetMap 校园范围](https://api.openstreetmap.org/api/0.6/map?bbox=112.847,27.872,112.872,27.901)。配准点数据 © OpenStreetMap contributors，遵循 [ODbL](https://www.openstreetmap.org/copyright)。校方平面图参考见 [建模记录](README.md)。

Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
