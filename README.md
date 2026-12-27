# χώρα · 培养皿

[English](README.en.md) · [在线体验](https://chora.brothforge.com/) · [许可与素材](NOTICE.md) · [更新记录](CHANGELOG.md) · [市集图文](https://chora.brothforge.com/market) · [双岸印](SABAOTH.md)

培养皿是骨汤造物所的一座三维城市。沿街行走能看到不同项目，沿轨道可以到达摆渡车和升降梯。镜头跟着人走，店铺根据人的位置亮起。乘客登车后，摆渡车自己驶向对岸，抵达时把行走控制权交还给玩家。

这里公开培养皿的自有程序，附带一个可本机运行的**轨道示例**。示例用简化几何体搭出两岸、轨道、摆渡车和升降梯，直接调用城市里的行走、登乘和行程控制模块。完整城市依赖未分发的美术、动画、声音及其他内容，请从在线入口体验。

在[培养皿](https://chora.brothforge.com/)按 M 或点小地图。选「树根站 · 升降梯」再点「传送」，可直达梯门前，向前走进轿厢就会上行。想体验摆渡车，可选「沿轨前往」。[玄枝图谱](https://arcanaarbor.brothforge.com/)也保留独立入口。

## 本机运行

需要 Node.js 24 或更新版本、npm 及支持 WebGL 2 和导入映射（import maps）的浏览器。首次安装从 npm 获取锁定的 Three.js。运行示例不需要密钥、云服务或额外素材。

```sh
npm ci --ignore-scripts
npm start
```

浏览器打开 [本机轨道示例](http://127.0.0.1:4177/)。端口已占用时可用 `npm start -- 4180` 换端口。

1. 按住前进、方向键 ↑ / → 或 W / D。踩上车后就可以松手。
2. 靠站后重新按前进走进升降梯。到顶按下行，再向左走上回程摆渡车。
3. 靠近车门或梯门时试试反向走。尚未踏入时可以直接离开。拖动画面能环顾，按 R 可复位。

手机浏览器可操作屏上的按钮。默认开发服务器只监听本机。要在自己的静态站点上试用，运行 `npm run build`，仅托管生成的 `dist/`，并保留其中的许可文件。请使用 HTTP 服务打开示例。

## 阅读代码

| 位置 | 用途 |
| --- | --- |
| [example/ride.mjs](example/ride.mjs) | 自由行走、登车、靠站、乘梯和回程的状态变化 |
| [preview/root-approach.mjs](preview/root-approach.mjs) | 实际车站的方向判定、制动与登乘边界 |
| [preview/route.mjs](preview/route.mjs) · [transit.mjs](preview/transit.mjs) | 行程时钟与车辆运动 |
| [preview/journey.mjs](preview/journey.mjs) | 完整网页的输入、相机、声音和场景调度 |
| [preview/arbor.mjs](preview/arbor.mjs) · [edge/portal.mjs](edge/portal.mjs) | 进入上层时锁定一份接驳清单并校验资源 |
| [edge/](edge/) | 资源分片、压缩协商和按请求去重的编号服务 |

运行 `npm test` 验证双向登乘、按键反向、资源读取、接驳协议和计数隔离。运行 `npm run check` 还会构建示例。Node 的 SQLite 和 VM Modules 可能显示实验性提示。

## 使用边界

`preview/` 保留城市客户端代码供阅读和复用。标有 `Asset boundary` 的接口代替了私有采样、显示层和素材。直接打开该目录的网页不能还原线上城市。玄枝图谱由独立站维护，本仓只提供培养皿一侧的接驳逻辑。

`edge/` 提供 [Worker 工厂](edge/worker.mjs)和本地测试。网站宿主须提供自己的资源清单、静态目录与数据库。预览环境只使用 `TRIAL` 和 `TRIAL_HOST`，正式环境只使用 `LIVE`。两套数据库分开初始化 [schema.sql](edge/schema.sql)。轨道示例完全独立，不需要部署这些服务。

仅培养皿自有代码适用 [MIT](LICENSE)。品牌、素材及第三方内容的适用范围见[中英文声明](NOTICE.md)。
