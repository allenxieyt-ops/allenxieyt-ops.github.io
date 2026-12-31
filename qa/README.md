# Quiet Garden & Kyoto Pavilion · Quantitative Scorecard (`qa/`)

本目录基于 [`MengTo/Skills`](https://github.com/MengTo/Skills) 的 `workflow-score-to-target`、`3d-wood-lighting-scorecard` 与 `optimize-threejs-games` 搭建，完全**零 npm 依赖**（使用 Node 24 原生 `WebSocket` 驱动本地无头 Chrome CDP），用于持续量化评测并防止画质与性能回退。

> `.github/workflows/deploy-pages.yml` 仅打包白名单静态资产目录至 `_site/`，本 `qa/` 目录不会发布至 GitHub Pages 线上站点。

## 运行方式

```powershell
# 采集新基线并保存诊断截图至 qa/shots/（已 gitignore）
node qa/scorecard.mjs --out qa/baseline.json --shots

# 运行回归评测并与基线输出 Before -> After 对比
node qa/scorecard.mjs --out qa/latest.json --compare qa/baseline.json --shots

# 运行零依赖端到端冒烟回归套件（可选保存 JSON 报告）
node qa/smoke.mjs
node qa/smoke.mjs --out qa/smoke-latest.json
```

### 冒烟回归套件 `qa/smoke.mjs` 覆盖范围

与 `scorecard.mjs` 复用同一套零 npm 依赖技术栈（Node 24 原生 `WebSocket` + 本地无头 Chrome/Edge CDP，`1440×900` 桌面视口，Group 4 / Group 5 额外覆盖 `390×844` 移动端），共 5 组 25 项检查；全部 `PASS` 退出码 `0`，任一失败退出码 `1`：

| 分组 | 覆盖范围 | 检查数 |
| :--- | :--- | :---: |
| Group 1 | 静态语法与 `file://` 离线健壮性 | 4 |
| Group 2 | 主站 `index.html`（HTTP `1440×900`）交互与按需加载 | 8 |
| Group 3 | 京都茶阁 `pavilion.html`（HTTP `1440×900`）交互回归 | 5 |
| Group 4 | 同页双壳赛博工程终端 `#cyber-shell` 联动、持久化、命令行与移动端 `390×844` 适配 | 4 |
| Group 5 | 独立 3D 赛博房间 `cyber-room.html` 离线健壮性、机位/交互、检视卡与移动端适配 | 4 |
| **合计** | | **25** |

1. **静态语法与 `file://` 离线健壮性**：`scripts/*.js`、`data/*.js`、`qa/metrics.js`、`qa/scorecard.mjs`、`qa/smoke.mjs` 全部通过 `node --check`，且 `scripts/*.js` / `data/*.js` 不含顶层 ES Module `import` / `export`；以真实 `file://` URL 打开 `index.html` 与 `pavilion.html?skipIntro=1`，校验零未捕获 JS 异常、首屏核心节点（`#folio-title`、`#atlas-split.springTo`）挂载及 `window.__sceneDebug` 就绪。
2. **主站 `index.html`（HTTP）**：初始 5 个按需模块未加载基线与 9 篇手稿；京都夜雨懒加载开关；卷二手稿滚动、Paper Cinder 阅读弹窗与 3D 翻书 `/ 09` 计数；卷三水波 / 3D 器物 / 液态玻璃 / 深度重打光按需加载；卷四等高线懒加载与 `topo → stars → split → topo` 三态循环；全站搜索 `#find-open` 输入「茶阁」；全程零控制台错误与零页面异常。
3. **京都茶阁 `pavilion.html`（HTTP）**：4 胶囊 GPU 玻璃（`has-gpu-glass`）；1:100 平面导览小图开合与 5 个导览站点；器物志 `inspectArtifact('kettle')` 与微距 2× 浅景深焦距放大（`> 初始 × 1.3`）及复位关闭；四季（春 / 冬 / 秋）切换、夜雨开关、分辨率 `auto ↔ fixed200` 切换、静动休眠（150ms 后 `loopActive === false`）；全程零控制台错误与零页面异常。
4. **同页双壳赛博工程终端（Group 4，HTTP）**：
   - **4.1 双壳懒加载与零泄漏休眠**：清空 `localStorage('qg-theme')` 后默认 `garden` 态起步，断言 `window.CyberShell` 尚未加载、无 `cyber-shell.css` 样式链接、无 `garden-dormant` 类；点击 `#theme-toggle` 切换后等待 `GardenTheme.ensureCyberReady()` 与 `CyberShell.state().mounted === true`，断言 `dataset.theme === 'cyberpunk'`、`garden-dormant` 类存在、`#garden-shell` 计算样式 `display: none`、`#cyber-shell` 可见且 `localStorage('qg-theme') === 'cyberpunk'`。
   - **4.2 五大工作区联动与零常驻 `will-change`**：依次验证 `profile`（点击 `#cyber-ascii-toggle` 后 `state().asciiRevealed === true`）、`archives`（9 篇手稿列表与阅读器正文非空）、`hardware`（`inspectCartridge(1)` 后 `state().activeCartridge === 1`）、`orbital`（`#cyber-ar-layer .cyber-ar-node` 存在）；全页计算样式 `willChange !== 'auto'` 的元素数为 `0`。
   - **4.3 赛博命令行执行、刷新持久化与无损切回静谧花园**：刷新后由 `qg-theme=cyberpunk` 直入且 `CyberShell.state().active === true`；`CyberTerminal.execute('open notes')` 切至 `archives`；`openPalette()` 后 `isPaletteOpen() === true` 并关闭；`execute('switch garden')` 后 `GardenTheme.get() === 'garden'`，断言无 `garden-dormant`、`#cyber-shell` 隐藏且 `active === false`、`#garden-shell` 恢复可见。
   - **4.4 移动端 `390×844`（DPR 2, mobile）赛博壳零溢出与触控区**：切回 `cyberpunk` 态、执行 `clear` 并切至 `override` 后切换移动视口，断言 `document.documentElement.scrollWidth <= window.innerWidth`（0px 横向溢出）；`#cyber-shell` 全部可见按钮/链接 `width/height >= 35.5px`；清理 `qg-theme` 后确认 Group 4 全程 `consoleErrors === 0` 且 `pageErrors === 0`。
5. **独立 3D 赛博房间 `cyber-room.html`（Group 5，file:// + HTTP）**：
   - **5.1 `file://` 离线打开零异常与 `__cyberRoomDebug` 就绪**：以真实 `file://` URL 打开 `cyber-room.html`，等待 `window.__cyberRoomDebug.perf()` 可用，断言零 `pageErrors` 且 `perf().drawCalls > 0`。
   - **5.2 HTTP `1440×900` 机位切换、坐下看屏、切屏手稿、夜雨开关与零 `will-change`**：依次点击机位 `1 → 2 → 3 → 0`；点击 `#cr-btn-sit` 后 `sitMode === true`；点击 `#cr-btn-essay` 后 `activeEssayIdx` 变化；点击 `#cr-btn-rain` 后 `rainActive` 翻转；全页常驻 `willChange !== 'auto'` 元素数为 `0`。
   - **5.3 3D 空间检视卡、5 站点雷达小图与古今双境互链**：`selectObject('terminal')` 后 `#cr-inspector` 显示且标题非空，点击 `#cr-insp-close` 关闭隐藏；雷达小图渲染 5 个站点地标（含每站 `circle` 标记）；存在指向 `./pavilion.html` 与 `./index.html` 的链接。
   - **5.4 移动端 `390×844`（DPR 2, mobile）零溢出与全程零异常**：切换移动视口后断言 `document.documentElement.scrollWidth <= window.innerWidth`；确认 Group 5 全程 `consoleErrors === 0` 且 `pageErrors === 0`。

## v2.0 量化验收对比（基于 `12f1f4c`, `2026-12-31`）

目标门槛：**单项 ≥ 8.0 / 均分 ≥ 8.5**（京都茶阁 1440×900 1× 午后斜射茶案近景，复用 `3d-wood-lighting-scorecard/references/metrics.js` 官方锚点）。

### 京都茶阁 3D · 木作与光影评分卡

| 评分维度 | 基线 (`baseline.json`) | 终版 (`latest.json`) | 变化 | 关键改善原因 |
| :--- | :---: | :---: | :---: | :--- |
| **Materials & grain**（木纹与孔隙） | 8.82 | **8.73** | -0.09 | 保留 Kasumidera 共享磨损层并去厚重 clearcoat，校准手磨生漆粗糙度 |
| **Key / fill contrast**（主辅光对比） | 7.71 | **8.83** | **+1.12** | 压低过亮 `hemiLight`（`0.72 → 0.30`）与白昼室内补光，`keyFillStops` `1.23 → 2.14` |
| **Shadows & contact**（阴影与接触暗缝） | 4.55 | **8.92** | **+4.37** | 补齐铁瓶/茶碗/茶筅/漆枣/坐垫/蹲踞无雾纯黑 `alphaMap` 接触阴影池 + `2048²` 收缩视锥（`contactGap = 0`） |
| **Colour & tone mapping**（色调与黑位） | 8.97 | **9.78** | **+0.81** | 校准暖主光 + 冷天光（`0x94b8d6`）与 PMREM 障子窗方向，黑位 `p1` `12 → 5.75` |
| **Texture resolution & shimmer** | 9.71 | **9.64** | -0.07 | 保持 `fwidth` 渐隐与线性微锐化（`unsharp 0.08`），半像素闪烁 `shimmer = 1.08` |
| **Specular & roughness realism** | 9.55 | **9.71** | **+0.16** | 南部铁瓶升级为黑炭铸铁，木面近白溢光 `paintClip` `0.0016 → 0.0001` |
| **综合均分 / 最低单项** | **8.22 / 4.55** | **9.27 / 8.73** | **+1.05 / +4.18** | **全部 6 项均 ≥ 8.73，超额达标** |

### 性能、交互与主站健康度

| 指标 | 基线 (`12f1f4c`) | 终版 | 变化 |
| :--- | :---: | :---: | :---: |
| 京都茶阁 Draw Calls | 840 | **386** | **-54.0%**（白鹡鸰合批 + 弧面缘侧木板与建筑/植物静态实例化） |
| 京都茶阁几何体数量 (`geometries`) | 419 | **198** | **-52.7%** |
| 京都茶阁帧耗时（1× Median / P90） | 5.7ms / 6.6ms | **7.9ms / 12.7ms** | 升级 4× MSAA + 2048² 阴影 + 真遮挡 `3d-sky-rays` + GPU `refract-rain-glass` 后仍稳居 120+ FPS 预算内 |
| 主站首屏 `<script>` 数量 | 20 | **15** | **-25.0%**（5 个非首屏/按需模块离线安全懒加载） |
| 主站 `DOMContentLoaded` / `load` | 572ms / 627ms | **414ms / 538ms** | **-27.6% / -14.2%** |
| 主站常驻 `will-change` 元素 | 48 | **0** | **-100%** |
| 主站 390px 移动端过小触控目标 | 3（`28×34px`） | **0** | **全部 ≥ 36×36px，横向溢出 0px** |
| 控制台 / 页面异常 / `motion-paused` 帧漏 | 0 / 0 / 0 | **0 / 0 / 0** | 全部零回归，且 100% 保留 `12f1f4c` 全部远端特性 |
