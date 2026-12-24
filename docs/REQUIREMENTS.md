# sidebar-tuner 0.5.0 重构需求（已锁定）

> 状态：2026-12-18 定稿发布 `0.5.0` 正式版；设置页 I18N 已补全 8 种 DSH 语言、key 化与 Intl 格式化。
> 本文件是本轮重构的唯一需求基线；与旧版 README/CHANGELOG 冲突处以本文件为准。

## 0. 定位与原则

一个只做侧栏的 DSH **客户端插件**：图标列是模型驱动的导航部件（可管理、可换图标、可交互），
侧栏内容更紧凑可读（可缩放、可调密度），且不进入原生拖拽/重排热路径。

1. **模型驱动**：面板来自 `ctx.slots.entriesOfSlot('sidebar.panellist')`，切换走 `ctx.layout.selectPanel`，激活态读 `usePanelInfo` —— 不读隐藏 DOM 文本、不模拟点击。
2. **哈希免疫**：Host bridge 剥掉 CSS-module 哈希后写成自己的 `data-dshst-part` 令牌，CSS 只匹配令牌与宿主承诺的 `data-*`/slot/role；改名时安静失效，不误伤。
3. **性能红线**：不拦原生指针、不合成事件、不逐帧写轨道；原生拖侧栏/滚动/流式输出期间插件零 JS。

优先级：P0 必须 / P1 应该 / P2 可选 / ✕ 取消或退役。

## 1. 范围取舍（相对 0.4.x）

| 旧功能 | 处置 |
|---|---|
| 并排布局、`_panelTitle` 隐藏 + 读文本的自绘气泡 | ✕ 退役，改自绘常驻图标列 FR-1 |
| `collapsedRail` / `railWidth` / `foldedGap` | P0 重构为图标列尺寸参数 |
| `panelScale` / `listScale` | P0 合成单一 `scale`（0.75–1.60） |
| `ZOOM_SCRIPT`（逐帧改宿主 grid 轨道） | ✕ 退役，FR-3.3 新路线 |
| `DRAG_SCRIPT`（拦 pointermove 再合成事件） | ✕ 永久退役 |
| `override.json`、`/sidebar-tuner/*` 路由、`webserver/index-inject`、`<script>` 内联、`live.css` 轮询 | ✕ 退役，改客户端插件 + `localStorage` |
| `fontExclude` 勾选保护 + slot 扫描 + `:not()` 链 | ✕ 整个取消，后续按反馈再议 |
| 侧栏字体族 | ✕ 取消：原生「正文字体」(`--dsh-font-family-text → --dsw-font-family`) 已被验证覆盖侧栏 |
| `letterSpacing` / `fontWeight` / `fontFeatures` / `contentLineHeight` / `lineHeight` | ✕ 暂缓/取消 |
| 终端字体族/字号/字距/排版 | ✕ 不碰，归原生 |
| `terminalLigatures` | P1 保留（终端唯一选项） |
| `iconStroke` | 固定 1.5（16px 视觉 1.0px），不做旋钮 |
| `rowHeight`（默认 32，24–40） | P0 保留（会话树密度核心） |
| 设置面板 / 计费卡折叠 | 保留，按新版重写 |

## 2. 功能需求

### FR-1 图标列（核心）

- FR-1.1 常驻：展开态也有独立图标列，不随工作区折叠消失；侧栏原生折叠态交给原生。
- FR-1.2 来源：`ctx.slots.entriesOfSlot('sidebar.panellist')` + `subscribe`，热插拔实时显隐；按 `id` 去重。
- FR-1.3 条目：默认用条目自带原生图标组件渲染；用户可在右键菜单换成本地 Lucide 图标库图标（FR-8）；顺序/显隐按 id 记忆，条目暂时消失不丢配置。
- FR-1.4 激活与切换：`usePanelInfo(info => info.activePanelId)`；点击 → `ctx.layout.selectPanel(id)`；无 `main` 键面板补发 `dsh-panel-activate`；窄窗 drawer 走 `layoutService.toggleSidebar()`。
- FR-1.5 工作区/首页按钮：独立于面板模型，不占常驻选中态；桌面回对话。
- FR-1.6 ✅ alpha.10 拖动排序：仅自家按钮 pointer 事件 + `setPointerCapture`；≥4px 才进入拖动；幽灵 `transform` 跟随；**上下边缘 28px 内自动滚动（rAF 自停，拖动结束/取消/卸载即停）**；松手提交顺序；拖完抑制 click。**P1**
- FR-1.7 ✅ alpha.10 右键管理菜单：显示/隐藏复选 + 重置默认；Esc/点外关闭；**打开聚焦首项、关闭恢复原焦点，↑/↓/Home/End 在按钮间循环，Tab 关闭**。**P1**
- FR-1.8 悬停名称：**原生 Tooltip 观感**（`3px 7px`、`--dsw-radius-sm`、`--dsw-alias-tooltip-bg/-label`、13px/20px、150ms 淡入、`pointer-events:none`），portal 到 body，延迟 ~300–340ms，已有气泡时直接切换，滚动/resize 跟随。**P1**
- FR-1.9 设置入口：图标列底部本插件齿轮，点击打开 DSH **原生设置页里的「sidebar-tuner」专页**（与 islands-ui 相同的设置页方式，不是自绘弹层/浮窗）。
- FR-1.10 无障碍：`aria-label`、`aria-current`、`aria-expanded`、`focus-visible` 焦点环。
- FR-1.11 持久化：`dsh-sidebar-tuner:rail`（`{order, hidden}`，带版本号，非法回落）。

### FR-2 侧栏形态与外观

- FR-2.1 展开态：常驻图标列 + 会话列表并排；支持只折叠工作区列表、保留图标列（`Ctrl+B` 可改绑）。**P1**
- FR-2.2 折叠触发/缓动/栅格轨动画/窄窗 drawer/Windows 原生标题栏与折叠按钮全部沿用宿主。展开与折叠两态的图标列均由自绘 rail 接管（可右键、可换图标）；窄窗 drawer 保留宿主原生 panelList。
- FR-2.3 视觉（秀气）：**图标列宽度三档** 紧凑 36px / 舒适 40px（默认）/ 宽松 48px；**图标大小三档** 小 14px / 中 16px（默认）/ 大 20px；两者独立设置。默认样式按钮区 = 列宽 − 4px、圆角 8px、间距 2px；原生图标沿用插件自己的绘制，可选图标库用 Lucide 官方 24 网格 / 线宽 2；只用 DSH token；默认样式无投影/毛玻璃/粗描边；会话树默认行高 32。
- FR-2.4 动效（灵动）：只允许 `transform`/`opacity`/颜色过渡，120–180ms 统一缓动；不做 width/height/grid 过渡；无循环动画、无常驻 rAF/定时器；`prefers-reduced-motion` 全部 0ms；首屏无闪烁无双 rail。
- FR-2.5 图标列样式变体（alpha.4，✅ 已实现 Qoder 样式）：默认「紧凑原生」之外增加 **Qoder 样式**，在原生设置页「样式」中由用户选择，默认不变、不改原生折叠态。实现依据本机 Qoder CN `sidebarDock`（`Dw6vfA-_.js` + `onboardingImportDetectionService-YzcmV9ZH.css`）：dock 表面 `w-9`(36px)/`p-1`/`gap-1`/`squircle-full` + 75% 色混合 + `backdrop-filter: blur(12px)`；按钮 `size-7`(28px) `squircle-full`，常态 ink 65%、悬停/激活全色，过渡 `.15s`；激活指示为同色 14% 圆形底；分隔线 ink 15%；胶囊宽度使用「图标列宽度」三档（36/40/48，对应 Qoder 原本 36–48 可拖宽并持久化在 `qoder.workbench.sidebarDockWidth`），内部圆形按钮固定 28px；图标大小三档同时作用于原生图标与图标库字形。调研素材：`tmp/qoder-dock-rules.txt`、`tmp/qoder-slices.out.txt`。 实现说明：出于折叠动画性能，未使用 Qoder 的 `backdrop-filter: blur(12px)`，改为 80% 半透明底 + 内描边 + 柔和投影（rail 下为纯色侧栏底，模糊无视觉收益但会在折叠每帧强制模糊重算）。
- FR-2.7 Qoder 悬浮模式纵向定位（alpha.6 实现，alpha.7 加限）：胶囊顶部握把可上下拖动；**上限 = 默认锚点（不能再向上越过品牌/新会话区），下限 = 计费卡区域（footArea）顶部 − 8px − rail 高度**，整条 rail 始终停在计费卡上方；方向键 ↑/↓ 每次 8px 同样受限；偏移持久化在 state.qoderOffset，「恢复默认」复位 0；越界旧值渲染时夹紧并回写；Qoder 折叠方案继承该偏移，原生方案忽略。`n- FR-2.6 折叠态继承展开态样式（不单独设置折叠样式）：`railStyle=default`（紧凑原生）→ 原生折叠方案，折叠时图标列回到侧栏顶部原生折叠位置，40px 列 / 36px 圆角按钮 / 2px 间距 / 主文字色透明底；`railStyle=qoder`（悬浮）→ 悬浮方案，折叠时图标列停在展开时位置完全不动，保持玻璃胶囊，只收起会话区、主内容区由宿主向左扩展。两种方案均为自绘 rail，右键菜单/换图标/拖拽照常可用。

### FR-3 缩放（保留；4K 与大屏也需要放大）

- FR-3.1 ✅ alpha.9 恢复旧「会话列缩放」：`listScale` **0.70–1.60**，步长 0.01，默认 1.00；只作用于展开态非 drawer 的 `region-area`（工作区/会话树），不改悬浮 rail / 正文 / 底部计费卡。实现：body 变量 `--dshst-list-scale` + `data-dshst-tree-scaled`；CSS `zoom` 配合 `--dshst-list-scale-inv = 1/scale`：`margin-left: railW×inv`、`width: calc(100% − railW×inv)`。CSS zoom 下百分比按 G/s 解析，故视觉宽恒为 `G − railW`、右缘精确对齐 scrollRegion（95% 实测 rect `[44, 150, 265, …]` right=309 无裁剪；旧式 `(100% − railW)×inv` 会把 s 多除一次导致 s<1 溢出右侧、s>1 留空，已废弃并由静态检查禁止）。旧 FR-3.1 的整侧栏 `scale`（含拖拽宽度交还）仍未做，归 alpha.10+。
- FR-3.2 图标、按钮占位、行高、内边距、列宽同步收放，视觉上真的省/占地方。
- FR-3.3 **性能红线**：禁止在拖拽热路径改宿主 `grid-template-columns`/`handle.style.left`；禁止拦截/合成 pointer 事件；优先把换算后的宽度交还原生宽度状态，让宿主成为轨道唯一写入者；没有接口时只允许非拖拽期一次性、rAF 合并写入，拖拽开始立即停手、松手按原生值重算。
- FR-3.4 任意 scale 下原生拖拽 1:1 跟手、松手落值正确、双击复位、<1024 自动折叠、264–420 clamp 全由原生计算。
- FR-3.5 fixed/portal 元素（rail、气泡、菜单、幽灵、弹层）不落入 `zoom` 上下文。
- FR-3.6 即时预览、可一键回 100%、重启保持。
- FR-3.7 分档 `railScale` 仅 P2。

### FR-4 排版与密度

- ✅ alpha.10 P0：`rowHeight`（会话树工作区/会话行高，默认 32，24–40，步长 1）与 `railGap`（图标列按钮/分隔线间距 0–12px；`null`=跟随样式：紧凑原生 2px / 悬浮风格 4px，自动保存自定义值）；设置页滑块实时生效、持久化，全部恢复默认复位。
- ✅ alpha.10 P1：`terminalLigatures` 终端连字开关（`calt`+`liga`，只作用于 `.xterm`，其余归原生）；设置页「正文排版」下关闭/开启分档。
- ✅ alpha.9 恢复「正文排版」：`contentLineHeight`（0=跟随原生；自定义 1.10–2.40，步长 0.05）、`letterSpacing`（-0.05–0.08em，步长 0.005）、`fontWeight`（0=跟随原生；50–900，步长 50）、`fontFeatures`（calt/case/tnum/ss01/cv11 多选）。只作用于对话正文文字块（`[data-dshst-part~="center-col"]` 的 p/li/blockquote/dd/dt/td/th 等；代码块、终端、标题字体与字号归原生）。bridge 新增稳定 token `center-col`，不依赖 CSS-module 哈希。
- 仍未恢复/不做：侧栏字体族与字号（原生已覆盖）、整侧栏行高倍数/行距/字重等排版、终端字距与连字、`fontExclude` 区域保护。

### FR-5 底部计费卡折叠（P1）

✅ alpha.7 已实现：在 `[data-dshst-part~="foot-area"]` 顶部（`footerActions` 之前）注入 `.dshst-footToggle` 细条箭头；展开朝下、收起 **180° 朝上**；只隐藏 `[data-dshst-part~="footer-actions"]`，保留 `settingsArea` 头像/设置入口；状态 `store.footFolded` 并镜像旧 `localStorage['dst-foot-folded']`（兼容读取旧值）；插件卸载移除注入节点。P2：拖动改高未做。

- FR-2.9 选中图标高亮（alpha.8）：当前激活的图标（活动面板；`activePanelId=null` 时为主页/对话）使用 DSH 主题色 `--dsw-alias-state-business-primary`（亮/暗主题自动切换）着色，并叠加 14–15% 主题色透明底；原生紧凑、原生折叠、Qoder 展开/折叠四种外观统一；图标选择器中当前生效的图标同样以主题色着色 + 13% 主题色底 + 主题色描边。
- FR-2.8 折叠态 Qoder 悬浮条可收起（alpha.7）：折叠态 Qoder rail 底部「收起图标列」按钮 → 隐藏整条胶囊，仅保留窗口左缘 14×44px 玻璃恢复把手；点击恢复；展开 sidebar 自动显示完整 rail；偏好 `store.railFolded` 持久化；原生折叠方案不提供此按钮。

### FR-6 设置页（P1）

- 不在侧栏里弹浮层/模态；采用与 islands-ui 相同的 **DSH 原生设置页**方式：在设置注册表里登记「sidebar-tuner」独立设置页，从图标列齿轮或 DSH 设置导航进入；页面风格跟随 DSH 设置页（左侧导航/分组/行式控件）。
- 分组精简：外观 / 图标列 / 导航 / 排版；改动即生效；恢复默认；配置在 `dsh-sidebar-tuner:*`。P2：导出/导入。

### FR-7 迁移（P0）

- ✅ alpha.10 迁移：宿主 `index.js` 仅在插件目录存在旧 `override.json` 时注册只读 `GET /sidebar-tuner-legacy/config`（仅吐出可映射字段，不写文件）；客户端首次无 `dsh-sidebar-tuner:state` 时异步读取并映射：`listScale`（0.70–1.60，含旧 0.95）、`railWidth`（≤38→compact / ≤44→comfortable / 其余→wide）、`foldedGap→railGap`（clamp 0–12）、`terminalLigatures`、以及现已恢复的 `contentLineHeight / letterSpacing / fontWeight / fontFeatures`；旧图标 `rowHeight` 不映射到新会话树行高（保持 32），`panelScale / rowGap / 终端字距 / fontExclude / 字体等` 丢弃。已有 alpha 状态不覆盖。
- ✅ alpha.10 互斥：`dshstApply` 入口及挂载 1.5s 后检测旧宿主标记（`html[data-dst-active|data-dst-rail|data-dst-ui]`、`#dst-rail-entry`、`/sidebar-tuner/tuner.css`）→ 不挂载或立即清理自身并 `alert`/console 提示卸载旧版；绝不双写侧栏。旧 0.4.x 若在 1.5s 后更晚挂载仍无法完全拦截，属边界风险。

### FR-8 图标库（统一第三方图标风格）

- FR-8.1 P0：随 bundle 内置开源现代化的 **Lucide** 图标库（`lucide-static@1.94.0`，ISC；无 CDN/无网络请求）。326 个精选图标：24 网格、`fill:none`、`currentColor`、官方线宽 2、round cap/join；每个带中文名与中英文检索关键词；生成脚本 `scripts/import-lucide.mjs`，许可登记在 `THIRD_PARTY_NOTICES.md`。渲染尺寸由设置里的「图标大小」三档（14/16/20px）决定。
- FR-8.2 P0：默认映射按面板 id；**所有条目默认渲染原生图标（条目的原组件）**；只有用户自己逐个右键选择后才换成本地图标库的图标，绝不自动替换默认值。优先级：用户为该 id 所选图标 > 原生图标 > 兜底占位。
- FR-8.3 P0：**默认全部使用原生图标，不替用户替换任何默认值**；右键单个条目 →「更改图标…」→ 搜索型选择器（portal、搜索、点击即选、Esc 取消）；alpha.10 已补底部「使用原生图标」「恢复默认」双按钮与方向键/Home/End 聚焦移动。仍缺：分类、最近使用、悬停预览、显式确认，全键盘（Tab 可遍历）基本可用但非完整 combobox 语义。
- FR-8.4 P0：`localStorage['dsh-sidebar-tuner:icons'] = { [panelId]: iconKey | 'original' }`，带版本；面板消失不丢映射；重装沿用。
- FR-8.5 P0：静态组件打包；选择器关闭零渲染；换一个图标只重渲染一个按钮。
- FR-8.6 P2：自定义 SVG 上传（净化：禁脚本/外链/事件属性）。

### FR-9 开发期热重载（P0；**不依赖 dsh-unlag 等第三方插件**）

- FR-9.1 热重载能力由 sidebar-tuner 自己提供，用户/开发者不需要安装 unlag 或任何其它刷新插件；不重启 DSH 进程、不中断运行中会话/任务。
- FR-9.2 `npm run dev` watch `src/**` → 原子重建单文件 `client.js`（带 sourcemap）+ 递增 `.dev-rev` revision 标记；目标 ≤2s；构建失败保留上一份可用产物、终端报错、不触发刷新。
- FR-9.3 机制（自有 dev 通道，只存在于 dev 构建/开发期）：
  - 宿主 `index.js` 仅当插件目录存在 `.dev-hot` 标志文件时，注册只读接口 `GET /sidebar-tuner-dev/revision`（匿名、只回 revision 字符串，不暴露文件内容）；正式包无 `.dev-hot` → 不注册任何路由。
  - dev 版 `client.js` 在 `ctx.effect` 里每 ~600ms 轻量轮询 revision；首次记基线，检测到变化即 `location.reload()` 拿到新 bundle（等价于整页刷新，不依赖宿主重启）。卸载时清定时器。
  - 轮询只在 dev 构建里存在：`npm run build` 的正式产物不含 dev 轮询代码、不含 dev 路由引用。
- FR-9.4 热重载保留 `localStorage` 配置（顺序/显隐/图标映射/缩放/密度）；开发期提供重置钩子清配置。
- FR-9.5 dev 不进生产：正式 `client.js` 无 HMR 轮询/调试路由/浮层；宿主对正式包是空壳。
- FR-9.6 开发期 console 输出加载/版本/挂载/卸载日志；检测到 revision 变化时打印 `dev reload …`，方便确认“这一刷换上了新版”。
- FR-9.7 验证：本机 Spike 已确认客户端插件形态可被界面重建换新（unlag 仅作为当初的测速踏板，非依赖）；alpha.2 起用自有 dev 通道实测“改一行 CSS → 自动重载 → 新样式生效”。

## 3. 非功能需求

- NFR-1 正式 DSH 客户端插件：`package.json dsh.client` + `window.__ModuleLoader__.load`，`require('react')`/`react-dom`/primitives；宿主 `index.js` 为空壳；无 index-inject/内联脚本/自定义路由。
- NFR-2 Host bridge 令牌化（见原则 2）；CSS 不出现哈希类名。
- NFR-3 原生热路径零侵入：拖拽/resize/滚动期间插件零 JS；不监听 window pointermove（自家手势除外、pointer capture 限定）；循环里不读布局。**alpha.10：`dshstWatchSidebar` 把 bridge/计费条/工作区图标/rail 几何观察器限定到 `[data-slot="sidebar"]`（中心列只观察其父壳 childList 与自身 class）；流式正文不再唤醒插件 observer；`dshstOpenSettings` 仅在用户点齿轮期间短暂观察对话框；原生拖拽热路径的 JS 实测仍待补。**
- NFR-4 观察器/计时器最小化、rAF 合并、幂等；无 1s/1.5s 轮询；空闲无 rAF/定时器。**alpha.10：侧栏尚未挂载时才用 500ms 重试，找到即 clearInterval；拖动自动滚动 rAF 在拖动结束/取消/卸载停止；空闲无循环；仍保留少量事件作用域 observer（侧栏、中心列壳）而非全页。**
- NFR-5 实测预算（同会话同窗口开关 A/B）：原生侧栏拖拽帧分布 p50/p95 差 ≤5%、长帧不增加；空闲 renderer CPU 增量 ≤1%、无 long task；常驻 DOM 增量 ≤~50；自有交互 60fps 手感。**仍未完成正式测量**（仅 alpha.5 折叠动画 rAF 数据）。
- NFR-6 生命周期：`ctx.effect` 登记全部监听/观察器；关闭/卸载 1 帧内恢复原生外观，无残留。
- NFR-7 兼容：主测 DSH 0.3.x，并从 0.5.9 起适配 DSH 0.4.0-alpha.1；关键服务缺失 → 自动停用并可手动"仍然启用"，不半残。
- NFR-8 可测：源码模块化 + 单文件产物；静态校验 + 单测 + 真窗口验收。alpha.10 新增 `tests/store.test.mjs`（`npm test`，6 项：默认值/上下界/非法值/迁移映射/顺序稳定），其余仍以 `scripts/check.mjs` 静态断言为主。
- NFR-9 中英文。

## 4. 上线后不做的（Out of scope）

会话正文/输入框/模型选择器换肤、置顶聚合、工作区图标、暗色主题、平滑光标、强调色、替官方修拖动卡顿、终端字体/排版、`fontExclude`。

## 5. 版本与发版纪律

- 重构测试期：**只本地 commit**；不 `git push`、不打 tag、不 `gh release`、不 `npm publish`；远端保持 `v0.4.12`。
- 版本 `0.5.0-alpha.1` 起逐里程碑递增；每次提交同步 `package.json.version`；本地 `CHANGELOG.md` 记一条。
- 每个 alpha 门槛：热重载可起页面 + `npm run check` 通过 + 自测不回归。
- 定稿：验收清单全过 → 版本 `0.5.0` → `chore(release): 0.5.0` → annotated tag `v0.5.0` → push → GitHub Release（含 `dsh-sidebar-tuner.tgz`）；npm 仍由用户在另一台机器发布。

## 6. 里程碑

| 版本 | 内容 |
|---|---|
| 0.5.0-alpha.1 | 客户端插件骨架 + 热重载构建 + Host bridge 令牌 + 自绘 rail 渲染/点击/激活态 |
| 0.5.0-alpha.2 | 悬停名称（原生观感）、36/40 档、设置面板、状态持久化、开关/卸载清理 |
| 0.5.0-alpha.3 | ✅ 悬停提示、36/40、右键显隐、图标库 + 逐个右键换图标（默认原生，不做自动统一替换）、拖拽排序、本地持久化、原生设置页 |
| 0.5.0-alpha.4 | ✅ Qoder 风格玻璃胶囊图标列（参考本机 Qoder 实现）、Windows 标题栏折叠图标对齐、图标列宽度三档 × 图标大小三档、Lucide 1.94.0 图标库（326 枚） |
| 0.5.0-alpha.5 | ✅ 折叠态由自绘 rail 接管并继承展开态样式（原生停靠折叠方案 / Qoder 悬浮不动方案）、折叠态右键/换图标、去掉 backdrop-filter、折叠 rAF 帧间隔实测 |
| 0.5.0-alpha.6 | ✅ Qoder 模式图标列可上下拖动调整纵向位置并持久化（顶部握把 / 方向键微调） |
| 0.5.0-alpha.7 | ✅ 悬浮条拖动上下限（默认锚点 ↔ 计费卡上方 8px）；计费卡区域折叠按钮（footArea 顶部箭头，展开↓/折叠↑ 180°，只隐藏 footer-actions 保留头像，状态持久化并兼容旧 dst-foot-folded） |
| 0.5.0-alpha.8 | ✅ 选中的图标以主题色高亮（活动面板/对话首页、原生与 Qoder 两样式、图标选择器选中项） |
| 0.5.0-alpha.9 | ✅ 恢复会话树缩放（listScale 0.70–1.60）与正文排版（行高/字距/字重/OpenType）；会话树工作区文件夹图标右键菜单「更改文件夹图标…」+ 共享图标选择器 + 自绘替换注入；设置页新增「全部恢复默认」并保留「仅恢复自定义默认」 |
| 0.5.0-alpha.10 | ✅ rowHeight + railGap（图标间距）；NFR-3/4 观察器限定侧栏/中心列；旧 override.json 只读迁移 + 旧宿主冲突检测；terminalLigatures；拖动排序边缘自动滚动；右键菜单与图标选择器键盘增强/底部双按钮；store 单测 6 项 |
| 0.5.0-alpha.11+ | 整侧栏 scale 与原生宽度交还（仍待决策/实现）、工作区独立折叠 + Ctrl+B、图标选择器分类/最近/悬停预览/显式确认、NFR-5 完整性能测量、NFR-7 服务缺失降级入口、导入导出等 P2 |
| 0.5.0 | 定稿发版 |
