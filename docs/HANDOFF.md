# sidebar-tuner 开发规范与交接文档

> 适用版本：`0.5.12` 正式版（DSH 0.4.0-rc.1 适配 + 悬浮条折叠锚点/拖动上限修复；延续 0.5.11 深色行去卡片化、0.5.10 Quiet Instrument）
> 基线仓库：`D:\Develop\gitrepository\dsh-sidebar-tuner`
> 远端：`https://github.com/tangolee/dsh-sidebar-tuner.git`
> 最后核验：2026-12-27，真实 Electron Desktop RC1（含折叠态拖动）、官方 npm runtime RC1 web、alpha.1 回归通过；发布记录见 §24

---

## 1. 交接速览

### 当前目标与版本路线

| 版本 | 目标 | 状态 |
|---|---|---|
| `0.5.7-alpha.0` | 运行中会话双层羽毛扫光 | 已提交 `15c62dd`，已推送分支 `feat/0.5.7-alpha.0-sheen` |
| `0.5.7-alpha.1` | 主会话右侧「清透星轨」轮次时间线 + 原生/位置开关 | 已并入 0.5.7 正式版，见 §15 |
| `0.5.7` | 汇总扫光/清透星轨/轻纸浮光与结构还债，正式发布 | **已发布 npm latest / GitHub Release v0.5.7，见 §15** |
| `0.5.8` | CSS 层叠整理 + 真实 Electron 宿主 smoke + 侧栏 P2 交互收口（统一请求总线、单一恢复动作、ColorPicker roving keyboard、握把 pointercancel 回滚） | **稳定版：用户手测完成，正式发布 npm / GitHub Release v0.5.8，见 §20** |
| `0.5.8` 原计划的主会话整体美化 | 不包含在本次维护版 | 后续视觉迭代另行安排；本次先清债并保住既有外观 |
| `0.5.9` | 适配 DSH 0.4.0-alpha.1：双分支 engines 范围、官方 runtime 真实 web 宿主网与四张像素基线 | **稳定版已发布 npm / GitHub Release，见 §21** |
| `0.5.10-alpha.0` | Quiet Instrument：对话底部权限 / 模型 / 推理控件视觉实验 | 已完成并并入 0.5.10 正式版，见 §22 |
| `0.5.10` | Quiet Instrument 对话底部控件正式发布（原定性能优化顺延） | **正式版：见 §22** |
| `0.5.11-alpha.0` | 深色模式列表行去卡片化实测（来自社区 issue #3；仅暗色行 elevation） | 用户实装确认，并入 0.5.11 正式版 |
| `0.5.11` | 响应社区 issue #3：深色模式侧栏行去卡片化正式发布 | **正式版，见 §23** |
| `0.5.12-alpha.0` | DSH 0.4.0-rc.1 适配起点：默认测试切RC1、兼容文档与双宿主基线 | 已并入0.5.12正式版，见 §24 |
| `0.5.12` | DSH 0.4.0-rc.1 正式适配 + 真实桌面悬浮条折叠锚点/拖动上限修复 | **正式版，见 §24** |
| `0.5.13` | 性能优化及其他后续改善（继续顺延，范围待定） | 规划 |
| `0.6.0` | 结构整理正式版：拆组件、schema、CSS、测试升级 | 规划；行为与性能基线后的版本一致 |

### 0.5.10 正式版状态（Quiet Instrument）

- **来源与版本**：`0.5.10-alpha.0` 先在 `feat/0.5.10-alpha.0-composer-controls` 完成视觉实验并推送，本机拉取后由正式化提交改为 `0.5.10` 并快进并入 `main`。alpha 阶段“本地、不推送”的描述已过时；alpha 仅保留为 CHANGELOG 里程碑，不是本次 npm 发布目标。
- **产品范围**：新增 `src/styles/composer.css`（构建顺序 `conversation.css → composer.css`，DEV 才追加 `dev.css`），生产 `client.js` **466108 bytes**。Quiet Instrument 只读样式覆盖权限/加号同一中性纸面工具家族、模型低对比胶囊与柔和推理伴随文字、300px 纯色纸面模型/推理菜单（含三级 agent-team 开关与搜索）、32px 轻拟态发送圆钮；正式化实测发现 alpha 选择器误把 DSH 0.4 真实触发器的图标/文字结构当成旧夹具形状，已改为兼容两种结构并增加真实 0.4 computed-style 回归：跟随明暗主题与减弱动态，随侧栏管理总开关停用。无 JS/DOM 接管、无新设置项、无新运行时依赖。
- **明确边界**：权限弹层是共享 `Menu` portal，无独立稳定根节点，本轮不全局改共享菜单；权限风险语义色无独立稳定钩子，保留宿主语义图标，不按文字猜色；没有 Quiet Instrument 独立开关，统一由总开关启停。原定性能优化顺延到 0.5.11，本版不宣称性能改动。
- **验证**：静态门禁扩为 **19/19**，新增 composer 只读/稳定钩子/无 blur 无关键帧约束并把 composer.css 纳入无强制声明和无布局过渡护栏；单测 **51/51**；两套浏览器 fixture smoke 通过，sidebar 新增旧/新两种模型触发器形状、团队图标排除、推理点/字号/透明度和减弱动态断言，并在读取最终 computed matrix 前等完 150ms 滑块过渡（消除 alpha 首轮偶发读到 14.9818px 的竞态）。真实 Electron 0.3.0-rc.5 四图逐像素通过：因版本字串/重录设置的页更新；与0.5.9旧基线比 native RGBA不变，floating light/dark仅分别差1/2像素（最大通道差1，设备像素420,6–8处），重录后多次逐像素一致。官方 DSH 0.4.0-alpha.1 web 四图逐像素通过，native/floating 三张 RGBA哈希与0.5.9相同，仅设置页随版本字串更新；真实0.4 composer 已验证权限/加号 ink 与纸底、模型标签主墨/500字重/20px行高、嵌套星标强调色、32px发送圆钮、模型菜单300px/16px圆角/纯色/6px内距。发布前还须 `git diff --check`、文档禁词检查、npm 包清单核对。
- **回退/升级**：源码可 `git switch main`；本机 desktop profile 发布后切回 npm 在线正式版 `dsh-sidebar-tuner@0.5.10`，上一版0.5.9备份保留在 E 临时目录直到新版验证完成。

### 0.5.11 正式版状态（深色列表行去卡片化）

- **来源**：社区反馈 GitHub issue #3「系统调深色模式后，样式太难看了，期望调整下」；`0.5.11-alpha.0` 在 `feat/0.5.11-alpha.0-dark-sidebar` 从0.5.10切出实现并链接到本机desktop profile，用户手测回复“可以了，发布一下新版，然后changelog引用一下issue”。正式化把版本改为 `0.5.11`，README/CHANGELOG引用 issue 并记录最终效果。alpha仅作历史里程碑，不是发布目标。
- **产品范围**：只改 `src/styles/rail.css`，新增 `body[data-ds-dark-theme]` 深色行去 elevation 覆盖：工作区行、选中会话行以及工作区/普通会话/选中会话的 hover 状态取消插件绘制 `box-shadow` 和 `translate`，用宿主表面/底色/间距承担层次；不新增脚本、观察器、设置或运行时依赖。生产 `client.js` **467663 bytes**。
- **明确保留**：亮色全部 elevation/微位移与动画；暗色宿主 hover/选中底色、键盘焦点、拖拽插入指示；运行中会话伪元素呼吸/扫光；悬浮条 外观、新建会话按钮、暗色彩虹色板、Quiet Instrument 均未改。该版只验证并修复列表行卡片轮廓，不宣称暗色全部视觉问题已做完。
- **验证**：check **19/19**、unit **51/51**、timeline/sidebar两套 fixture smoke通过；sidebar smoke新增亮色投影保留、暗色工作区/选中/运行中静止与 hover `shadow:none`/`translate:none`、移除深色标记恢复亮色规则。真实 Electron0.3.0-rc.5四图与官方DSH0.4.0-alpha.1 web四图正常verify全部identical。与0.5.10基线比，两套 native light/floating light RGBA哈希保持（oldHost31ac…/bf4c…，web554f…/208d…），仅设置页版本字串及floating dark变；最终dark哈希 oldHost e9ee4625…、web4a923b4f…。两套基线manifest pluginVersion均已0.5.11。
- **实测与升级**：desktop profile在实测阶段是 `link:D:/Develop/Repository/dsh-sidebar-tuner`，发布npm可读后切回 `dsh-sidebar-tuner@0.5.11` 在线精确版并核对产物哈希。原在线0.5.10备份 `E:\AI\cache\temp\online-0.5.10-to-link-0.5.11-alpha.0-20261226-174832`；本轮发布前不自动重启用户DSH。CHANGELOG正式条目含 issue #3 链接及反馈/原因/调整/范围/验证。

### 0.5.12 正式版状态（DSH 0.4.0-rc.1 适配 + 悬浮条折叠几何修复）

- **背景**：用户先要求“检查适配”，实测确认0.5.11基础面通过；随后要求正式适配，最后要求“仔细过代码→测试→提交GitHub Release/npm，changelog写明适配版本范围”。分支 `feat/0.5.12-alpha.0-dsh-0.4.0-rc.1` 从main@4e45da4切出，alpha.0走过默认测试切换与兼容文档，正式化时纳入真实RC1报告修复后改为 `0.5.12`。
- **适配版本范围**：`engines.dsh`、`dsh.engines.dsh`、`dsh.compatibility.dsh` = `>=0.3.0-rc.1 <0.4.0 || >=0.4.0-alpha.1 <0.5.0-0`；`engines.node >=20`。前者覆盖0.3.0-rc.1起0.3线；后者覆盖0.4.0-alpha.1起所有0.4预发布/RC/稳定与后续0.4.x；不接受0.5预发布。范围未修改（原本接受RC1），CHANGELOG正式首条明确写出该范围及实测宿主。
- **RC1真实桌面修复（关键，不可回退）**：用户实测截图反馈折叠态悬浮条直接贴左缘，上拖无限位。实际探针：展开 rail `{x:8,y:140,w:40,h:166}`、root280宽、scroll `{x:8,y:140,w:264,h:606}`、foot top746；原生收起后RC1 root/scroll瞬间变0宽，rail变 `{x:0,y:52,w:40,h:207}` inline left0/top52，floatingOffset仍0。根因：`useDshstRailGeometry` 用桥接 `data-dshst-part~="sidebar-collapsed"`，桥接tag在rAF晚一帧；几何更新却先读到过渡零宽矩形并当展开态写入geom，污染anchor left/top与上界。修复：`rail-geometry.js` 新增纯 `dshstRailHasLocalClass(classes,'collapsed')`，同步读取root.classList的哈希本地名，OR保留原part检测；折叠开始即走冻结展开geom/记录collapsedBox分支，绝不让过渡矩形覆盖anchor。无需改持久schema；旧越界offset仍由effectiveOffset钳制归一。
- **修复后行为**：折叠悬浮条保持展开左锚点8px（实际原生几何）与上锚点140，不再贴0；下拖范围由anchor到footer上8px减rail高，实测+72px预览/持久化正常；再从下方向窗口顶部拖，预览严格夹回anchor140，且期间stored offset仍为上次值不提前落盘，松手提交0并恢复x8/y140；展开恢复原位置。Native compact/悬浮条其他行为不改。
- **其他适配**：实际本机DSH Desktop已为0.4.0-rc.1（build ffc697be…）；官方runtime隔离装到 `E:\AI\cache\dsh-runtimes\dsh-0.4.0-rc.1`；`tests/host/dsh040-web-smoke.mjs` 默认RC1（alpha.1可env回退），`packPlugin` 在无npm_execpath时找 bundled npm-cli，直接node执行也可用；`real-host-smoke.mjs`同样补fallback。RC1 UI变更静态核对过InputBar display:contents模型/附件包裹、Sidebar去quietBars、Workspace仅搜索拆组件、TurnNavigator CSS槽变量、CodeBlock引用注册、Menu焦点返回，不触碰插件稳定钩子。无其他生产CSS/JS改动、无新依赖/设置。
- **验证终值**：生产 `client.js` **468430 bytes**；check **19/19**、unit **52/52**（新增collapsed class检测用例）；timeline/sidebar fixture smoke 通过，sidebar新增折叠悬浮条保持x/y锚点断言；真实Electron RC1四图identical并新增真实native折叠按钮+悬浮条指针拖动上界回归；官方runtime RC1 web四图identical；alpha.1兼容回归identical。RC1 Electron四图RGBA：native31ac10f4…/settingsa6d51c9d…/floating lightbf4c23c6…/darke9ee4625…；RC1 web四图：native554f788e…/settings097a2f17…/floating light208d591d…/dark4a923b4f…；alpha.1 web与RC1同四hash（设置页也同版本字串）。旧Electron0.3基线保留pluginVersion0.5.11原样，新RC1 desktop/web基线及alpha.1字串同步0.5.12。
- **发布动作**：正式提交推功能分支、main快进、annotated tag `v0.5.12`；GitHub Release notes取正式CHANGELOG含适配范围与修复；npm public发布后轮询核对latest/integrity；本机desktop profile切回npm在线精确0.5.12并核对installed client哈希。实测desktop运行RC1并能加载0.5.12。

**原则：** 0.5.7 起每个 alpha 顺手还一小块结构债，不要把所有维护工作留到 0.6.0。

### 另一台机器接手时先做

```powershell
cd D:\Develop\gitrepository\dsh-sidebar-tuner   # 按实际盘符调整
git status
git branch --show-current
git log --oneline -5
```

- 若拿到的是本机工作区：当前分支 `feat/0.5.7-alpha.1-timeline`（从已推送的 `alpha.0` 基线新建），`0.5.7-alpha.1` 改动在工作区、尚未 commit/push；先审阅、提交、再推送。
- 若只拿到已推送远端：`0.5.7-alpha.1` 尚未提交，需要本机 git bundle / 补丁或等待推送；`alpha.0` 在远端 `feat/0.5.7-alpha.0-sheen`。
- 不要在未审阅前 `git reset --hard`、`git push --force` 或覆盖本机 profile。
- 不要提交临时 `tmp/`、`*.tgz`、`override.json`、`live.css`、`.dev-rev`、`dsh-sidebar-tuner.tgz`。

---

## 2. 目录与构建地图

```text
src/
  host-contract.js  [0.5.16] 宿主契约单一登记：槽/服务/选择器/本地类名/workspace 行键/旧宿主标记/CSS 钩子清单/宿主版本矩阵/内核基线
  element.js        [0.5.16] 共享 h = React.createElement
  meta.js           [0.5.16] 版本号与日志
  dev-hooks.js      [0.5.16] 仅 DEV 构建填充的可选 hook 注册表（生产为 null）
  bridge.js       宿主 DOM 局部类名 → data-dshst-part 标记；sidebar/centre 观察器
  i18n.js         8 语言 × ui/settings/common 文案；Intl 格式与 locale 绑定
  icons.js        Lucide 1.94.0 图标库 + SVG 序列化（生成数据，不要手改）
  store.js        本地状态 schema、清洗、迁移、订阅（当前 STATE_VERSION = 2）
  rail-geometry.js rail 测量/折叠框/悬浮条边界/拖拽排序/placement 纯函数 + useDshstRailGeometry
  rail-drag.js    条目拖拽状态机 useDshstRailDrag（阈值/预览/自动滚动/ghost/click suppression）
  rail-grip.js    悬浮条握把移动状态机 useDshstRailGripMove
  rail-overlays.js overlay 状态/焦点/四路 Esc/scrim/请求订阅 useDshstRailOverlays
  rail-overlays-view.js IconPicker / ColorPicker / RailContextMenu 纯渲染
  rail-surface-view.js rail nav/grip/按钮/ghost/retract 等纯渲染组合
  rail-host.js    store/entries 订阅 + 全部 body 属性/CSS 变量发布 effects + native-collapsed 标志
  rail-actions.js  [0.5.7-alpha.2 新增] useDshstRailActions：导航/显隐/图标/颜色/折叠/提示接线（纯搬移）
  rail-shared.js   [0.5.16] 从 rail.js 拆出的共享 helper（UI 文案/色板/颜色属性/条目读取与标签/glyph）；slots 显式 getter/setter
  settings-opener.js [0.5.16] 设置对话框打开/取消（含旧账号菜单结构化回退与 R-4 文本回退）
  workspace-requests.js [0.5.16] 工作区菜单请求总线
  newyear.js       [0.5.15] 新岁星火限时彩蛋（跨年窗口、年度去重、粒子与礼签、减弱动态）
  rail.js         左侧图标列主组件：只组合 hooks、派生展示值和视图 props
  timeline.js     [0.5.7-alpha.1 新增] 对话时间线外观设置 section + body 属性发布（纯外观）
  settings.js     DSH 原生设置页（主体）；时间线分组由 timeline.js 提供
  plugin.js       apply：样式标签、body 皮肤、slot 注册、可选服务、旧版冲突检测
  styles/
    rail.css      侧栏/滚动/悬浮卡片/overlay 等核心样式
    settings.css  [0.5.7 还债新增] 设置页控件样式（生产包含）
    dev.css       [0.5.7 还债新增] 仅 DEV 构建包含的调试按钮样式（生产不含）
    timeline.css  [0.5.7-alpha.1 新增] 原生 TurnNavigator 的样式与位置覆盖
    conversation.css [0.5.7-alpha.2 新增] 主会话「轻纸浮光」领域样式；纯 CSS、生产加载、不含时间线/串线
client.js         build.mjs 产物，不要手改
client.js.map     行级 source map 产物
build.mjs         esbuild 从 plugin.js 入口打包真实 ES modules 为可读 IIFE，再包进 DSH 的 __ModuleLoader__ 工厂；DEV 虚拟入口副作用导入 dev.js；CSS = rail.css + settings.css + timeline.css + newyear.css（DEV 再加 dev.css）；原子写入
eslint.config.js  ESLint flat config（recommended + 浏览器/Node globals；src 声明 React / ReactDOM / DSHST_CSS；browser/host smoke 双环境 globals）
tsconfig.json     TypeScript allowJs + checkJs（noEmit、ES2022 + DOM、types/dsh-globals.d.ts）
types/dsh-globals.d.ts  声明工厂注入的 React / ReactDOM / DSHST_CSS 与 window.__dshstDevPanelState
scripts/
  check.mjs       28 条发布/架构/领域不变量（行为由单元与浏览器 smoke 覆盖）
  source-parts.mjs    生产/DEV 源码文件清单（仅审计与门禁核对，构建按真实 import 图）
  host-contract-audit.mjs  宿主契约审计：JS 宿主字面量、CSS 钩子登记/多余条目、版本矩阵与引擎基线
  import-lucide.mjs 图标数据生成
tests/
  store / bridge / rainbow / i18n / rail-geometry / host-contract / newyear 等单元测试（helpers/vm-modules.mjs 用 SourceTextModule 加载真实 ESM）+ browser/ 两套 Playwright smoke
docs/
  REQUIREMENTS.md 打包发布的需求文档
  HANDOFF.md      本文件（不发布到 npm）
```

构建与模块边界（0.5.16 起）：

- `src/*.js` 是真实 ES modules：每个模块用静态 `import` / `export` 声明依赖与导出；`plugin.js` 是唯一入口并导出 `inject` / `apply`。模块之间不再共享函数作用域，依赖环由 ESM 模块图自然消除；重复 `var h` 已删除，`h` 从 `element.js` 导入。
- `build.mjs` 用 esbuild 打包（`format: iife`、`globalName: __dshstEntry`、保留可读输出与 source map）：产物再包进 `window.__ModuleLoader__.load` 的 `factory(require)`，工厂提供 `React` / `ReactDOM` / `DSHST_CSS`（内联样式文本；原名 `CSS` 与 DOM 的 `CSS` 全局重名，类型门禁后改名）。`--dev` 通过虚拟入口 `import './dev.js'` 注册 DEV hook 后导出入口；不存在的导入或缺失导出由 esbuild 直接报错。旧的 parts-manifest / module-graph 作用域校验与手写拼接已退役。
- 单测用 `tests/helpers/vm-modules.mjs` 的 `vm.SourceTextModule` 加载真实 ESM（`--experimental-vm-modules --no-warnings`，已写入 npm scripts）；`tests/helpers` 支持按 specifier 注入 SyntheticModule 依赖 stub（store/rainbow 用例保持隔离）。`scripts/coverage.mjs` 仍以 `src/<file>.js` 为模块 identifier 读取 inspector 精确范围，只跳过 import / re-export 行。
- 工具链门禁：`npm run lint`（ESLint 10 flat config，0 错误）与 `npm run typecheck`（TypeScript 7 `allowJs` + `checkJs`，0 错误）；类型修复采用等价 JSDoc/代码收敛：`dshstLog(...args)`、store/picker 订阅的 cleanup 返回 void、字段表 JSDoc 可选 `clone`/`custom`、input 事件 `target` 收窄为 `HTMLInputElement`、全局声明补齐 `DSHST_CSS` 与 `window.__dshstDevPanelState`。CI/Release 在静态不变量之后运行这两步。
- `src/host-contract.js` 是宿主侧唯一登记处：槽名与服务、设置入口/旧账号菜单回退、DOM 选择器、本地 CSS-module 类名、workspace 行键、插件 id、CSS 侧的 data/ARIA/变量/类钩子清单、宿主版本矩阵（0.3.x / 0.4.x 已验证探针与回退链）与内核基线（Electron 44.11.5，`:has()`/`color-mix()` 要求 Chromium ≥ 111）。`scripts/host-contract-audit.mjs` 拒绝 JS 中重复的宿主字面量、CSS 未登记或过期的钩子、版本矩阵与 `package.json` engines 不一致。
- 新增源码文件时更新 `scripts/source-parts.mjs`（`check.mjs` 会核对 `src/*.js` 与清单一致）；不要手改 `client.js`。

- 生产构建：`node build.mjs`（无 dev reload / dev panel）。
- 开发构建：`node build.mjs --dev` 或 `npm run dev`（watch + `.dev-rev`；dev 面板不等于生产包）。
- 构建写前 `new Function` 语法门禁、tmp + rename 原子替换；不要绕过构建直接改 `client.js`。

---

## 3. 安装、测试与实机验收

### 3.1 本机 npm ↔ link 切换

正式版用 npm 在线安装；本地开发/alpha 用 `link:`。命令均走 DSH 官方插件入口：

```powershell
# 当前开发态（本机已是这个状态）
dsh plugin --profile desktop add 'dsh-sidebar-tuner@link:D:/Develop/gitrepository/dsh-sidebar-tuner' --save-exact

# 验证
Get-Content C:\Users\Lenovo\.dsh\profiles\desktop\package.json -Raw | ConvertFrom-Json |
  ForEach-Object { $_.dependencies.'dsh-sidebar-tuner' }
```

切回 npm 正式版时用（当前最新正式版需查 npm；截至 0.5.6 已发布）：

```powershell
dsh plugin --profile desktop add dsh-sidebar-tuner@0.5.6 --save-exact
```

> 注意：不要手动删除 profile `node_modules/dsh-sidebar-tuner` 的 junction，历史上曾因此造成 `.git` 损坏；统一用 `dsh plugin`/pnpm 操作。改 profile 前备份 `package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml` 到 `%TEMP%`。

### 3.2 必经检查

```powershell
cd D:\Develop\gitrepository\dsh-sidebar-tuner
node build.mjs               # 更新 client.js（生产）
node --check client.js
node scripts/check.mjs       # 静态门禁
npm run lint                 # ESLint
npm run typecheck            # TypeScript checkJs
npm test                     # 70 项单测（store / bridge / i18n / rainbow / rail-geometry / host-contract / newyear 等）
npm run test:e2e             # 两套 Playwright smoke：时间线 + 通用侧栏（真实 client.js/设置/交互，本地 Chrome）
npm run test:e2e:timeline    # 仅时间线 smoke
npm run test:e2e:sidebar     # 仅通用侧栏 smoke
```

当前结果（2027-01-01）：构建成功；`check.mjs` 28/28；`npm test` 70/70；`coverage` 86.4%；`lint` 与 `typecheck` 0 错误；`npm run test:e2e` 两套 smoke 均通过。

### 3.3 实机验收（桌面窗口）

1. 构建后，在 DSH 窗口按 `Ctrl+R` 加载新 bundle。
2. 打开「sidebar-tuner 设置」，确认副标题是 `侧栏图标列 · 0.5.7-alpha.1`。
3. 向下到「对话时间线」分组：
   - 时间线样式：原生 / 清透星轨（实验性）——实验皮肤默认关闭
   - 时间线位置：右侧 / 左侧
4. 开箱默认（原生 + 右侧）应见到：
   - 主会话区右侧留白里是 DSH 原生浅灰刻度（不是蓝点），活动线是原生黑色长线
   - 原生预览镜像向左展开；位置默认仍是右侧
5. 主动开启「清透星轨（实验性）」+ 右侧后应见到：
   - 主会话区最右侧留白里一条蓝色圆点刻度
   - 未加载历史 = 蓝色空心小圆点
   - 已加载历史 = 蓝色实心小圆点
   - 当前轮次 = 很短的蓝色胶囊（12×4）+ 柔和蓝色光晕
   - 无竖向阅读线、无悬浮轨道底板
   - 原生悬停/点击/键盘/预览逻辑仍工作
6. 切回「原生」（保持右侧）：圆点皮肤消失，但 DSH 原生浅灰刻度保留在**右侧**（刻度锚点/生长方向、焦点环与预览方向镜像，原尺寸/状态变化不改）。
7. 保持「原生」切到「左侧」：恢复 DSH 原生左侧刻度与原位置。
8. 切「清透星轨（实验性）」+「左侧」：新点/短胶囊样式出现在原生左侧位置。
9. 最后恢复新默认「原生 + 右侧」，关闭设置面板。

> 0.5.7-alpha.1 实测踩坑：主会话时间线槽位在 `data-conversation-scroll` 下是 `position: sticky`。**不要改成 absolute**，否则槽位随 5 万像素会话顶部跑出视口、刻度全部不可见。正确做法：保留 sticky，设置 `left:auto; right:0; margin-left:auto; align-self:flex-end`（ChatView frame 是 flex column）；正常路径由 12px 右 inset 镜像 nav。

### 3.4 实机未完全覆盖（下次补）

- 当前机器 CUA 系统鼠标不可移动，悬停预览的真实鼠标路径未自动截图验证；用真实鼠标验证「右侧预览向左展开 + 右箭头」和左侧模式左箭头。
- 右栏展开时的真实布局需用 DSH 顶栏右栏开关人工确认一次（原型与 CSS 逻辑已覆盖：slot 在 ChatView 内，ChatView 本身已排除右栏宽度）。
- 深色主题、减弱动态、窄窗 gutter < 74px 隐藏回归，目前为静态断言 + 样式逻辑验证。

---

## 4. 0.5.7-alpha.1 设计定稿（不可随意偏离）

用户已最终确认 **方案 A「清透星轨」为可选实验皮肤**：

- **默认**：`timelineStyle: 'native'`（实验皮肤关闭）+ `timelinePosition: 'right'`；用户主动选「清透星轨（实验性）」才启用新皮肤。「Native + Right」依然按位置开关镜像原生刻度。
- **必须保留两个切换**：
  1. 样式：原生 ↔ 清透星轨（实验性）；选项文案必须保留「实验性 / Experimental」标记，Store 默认与「全部恢复默认」都回到 `native`
  2. 位置：右侧 ↔ 左侧
- **刻度视觉**：
  - 未加载历史：空心小圆点（主题色环，不是实心灰条）
  - 已加载历史：主题色实心小圆点
  - 当前轮次：**短**主题色胶囊（12×4px，不要长条）+ 克制的同色柔光
  - 悬停：仅圆点略微放大 + 小范围光晕；**不要出现大悬浮胶囊底板**
  - **尺寸/净距定稿**：圆点直径 5px；原生纵向步距 10px 不变，因此净距 5px；悬停只做 `translateY(-50%) scale(1.3)`（6.5px），不跑 `width/height`
  - **防裁切内收**：锚点距轨道外缘 8px（左右对称）；不要回退为 right:0 / left:0。原生 `.scroller` 的 `overflow-y:auto` 会顺带裁掉横向溢出，贴边会导致圆点光晕/当前胶囊柔光/焦点环被切
  - 当前光晕：`0 0 0 2.5px` 低透明主题色环 + `0 0 5px` 柔光（深色 5px/24%）
  - 悬停动画只动 `transform/opacity/background-color/box-shadow`（170ms 轻弹性 `cubic-bezier(.34,1.35,.64,1)`）；禁止 width/height 过渡；预览卡用较轻阴影（14px blur/30px 层），右侧与轨道间距 4px
  - **不要**竖向阅读方向线
  - 原生虚线感/骨架感不再保留
- **位置**：
  - 默认主会话区右侧留白，向右缘对齐（刻度从右向左生长）
  - 右栏展开/收起均有效；右栏展开时位于主会话区右缘、右栏左侧
  - 左侧模式保留原生方向（从左向右生长）
  - **样式与位置解耦**：`原生 + 右侧` = 仅把 DSH 原始刻度与原生预览镜像到右侧（不套用清透星轨皮肤）；`原生 + 左侧` = 完整原生布局；`清透星轨 + 右侧/左侧` = 新皮肤在对应侧
- **行为**：完全沿用原生 `TurnNavigator`——点击跳转、未加载历史的加载再跳转、悬停/键盘预览、虚拟滚动、焦点与 aria、忙碌态均不改写。只做外观与位置。

### CSS 钩子（稳定，不依赖 hashed class 前缀）

- slot：`div:has(> nav > div > div > button[data-index])`
- nav/frame：`nav:has(> div > div > button[data-index])`
- marks：`button[data-index]`；未加载用 class 后缀 `[class*="markUnloaded"]`
- states：`aria-current="true"`、`aria-busy="true"`、`aria-describedby`（native preview/focus）
- preview：`nav > div[role="tooltip"]`（native 300px 卡；目前只改位置/轻边框/阴影/指针）

> 设计决定：为了保持「行为逻辑和原生一样」，alpha.1 **没有** JS 观察器、没有接管事件、没有注入按钮、没有重实现键盘或虚拟列表；`timeline.js` 只负责两个 body 属性与设置控件。`scripts/check.mjs` 有一条检查禁止 timeline.js 出现 querySelector/MutationObserver/addEventListener/timer 等，防止后续偏离。

### 已知 alpha.1 风险 / 待人工确认

- DSH 升级若改 `TurnNavigator` DOM（`data-index`、nav 结构、aria 属性、`markUnloaded` 后缀），样式会自然退让为原生；需在 `scripts/check.mjs` 之外补真实 DOM smoke 探测并更新选择器。
- 右侧位置依赖 ChatView `.frame` 为 flex column 且 slot 为 sticky；若未来宿主改布局，先检查本机效果再改。
- 原生步距固定 10px（`TURN_SPACING_PX`）且由虚拟滚动器直接写子项位移；不要用 CSS 缩放 marks/scroller 来“加密/放宽”实际步距，会错位 preview center、活动项居中与内部滚动。放宽观感只能缩圆点直径/光晕，保留几何定标。
- 预览卡箭头在右侧模式使用 `overflow: visible`，原生 `-webkit-line-clamp` 仍负责截断；长内容/窄屏需要人工检查。
- 左侧自定义模式仍保留宿主预览向右展开；右侧模式镜像为向左展开。

---

## 5. 状态（store.js）规范

当前 `DSHST_STATE_VERSION = 2`（alpha.1 起，新增字段带默认，旧版记录无需迁移）。

新增字段：

```js
timelineStyle: 'native' | 'studio'      // 默认 native；studio 为「清透星轨（实验性）」，需用户主动开启
timelinePosition: 'right' | 'left'      // 默认 right
```

`studio 清透星轨` 的 body 属性（仅当 master switch 开启时）：

```html
<body data-dshst-ui data-dshst-timeline="studio" data-dshst-timeline-pos="right">
```

- 原生：只移除 `data-dshst-timeline`（皮肤）；`data-dshst-timeline-pos` 继续保留并驱动左右位置。
- **修正后的属性发布（样式与位置解耦）**：只要 master switch 开启，就始终写 `data-dshst-timeline-pos="right|left"`；`data-dshst-timeline="studio"` 只在样式为 `studio` 时写，`native` 时单独移除前者、保留位置属性。只有总开关关闭才同时移除两者。CSS 位置规则（slot/nav 位移、原生右镜像、预览镜像）只看 pos 属性；清透星轨圆点皮肤规则才看 studio 属性。
- off / 插件卸载：plugin.js 的清理列表负责移除两个属性；`useDshstTimelineAppearance` 的 effect cleanup 也会移除。
- 选择「清透星轨（实验性）」且位置为「左侧」时仍有 `data-dshst-timeline="studio"` 与 `pos="left"`（CSS 使用左锚点变量）；只选「原生」时没有 studio 属性，但仍保留 pos 以驱动左右镜像/停靠。

### 状态字段表（本次还债已落地，2026-12-23）

`src/store.js` 的 `DSHST_STATE_FIELDS` 是字段默认值/清洗/复制的**单一来源**：

```js
someField: {
  initial: defaultValueOrFactory,   // 对象/数组必须用工厂，避免共享引用
  sanitize(value, raw) { ... },     // 返回合法值；返回 undefined 表示回退默认值
  clone(value) { ... },             // 仅可变字段需要（数组/对象）
  custom: true,                     // 是否纳入“自定义检测 / 仅恢复自定义默认”
}
```

由同一张表自动生成：

- `dshstDefaultState()`（每次新对象/新数组）
- `dshstSanitizeState(raw)`（按字段表清洗）
- `dshstCloneState(state)`（setState 的草稿复制）
- `dshstResetCustomState(state)`（只重置 `custom: true` 字段）
- `dshstHasCustomState(state)`（设置页 `customized`）
- `settings.js` 的 `resetAll` 直接回归 `dshstDefaultState()`

**新增字段现在只需要：** 在 `DSHST_STATE_FIELDS` 加一条描述；需要随“仅恢复自定义默认”清理则加 `custom: true`；需要新常量/枚举放表上方；涉及外观则更新 body 属性/effect/cleanup、CSS、8 语言 i18n、`tests/store.test.mjs`、`tests/i18n.test.mjs`、`scripts/check.mjs`、CHANGELOG/HANDOFF。绝不再手写 setState 逐字段拷贝或 resetAll 大清单。

测试保护：默认值新引用、clone 不共享可变字段、只重置自定义子集、自定义检测排除样式/排版/时间线、`dshstSetState` 经表清洗并持久化。

---

## 6. 工程规范（从现在开始执行）

### 6.1 代码边界

- **新功能先建新模块**：如 `timeline.js` + `timeline.css`、`rail-geometry.js`、`rail-drag.js`、`rail-grip.js`、`rail-overlays.js`、`rail-host.js`（订阅/body publishers）、`rail-overlays-view.js`、`rail-surface-view.js`；`SidebarRail` 已降至约 149 行 actions/props 组装，仍保持小而可测；`rail.css` 仍有历史层叠。
- 主会话区后续美化使用独立 `conversation` 模块/样式；侧栏设置页把新分组作为独立 React 组件，挂到 `settings.section` 所在页面。
- 样式与行为分离：优先纯 CSS + body 属性门控；必须接管 DOM 时才写最小、可清理、按 rAF 合并的观察器/监听器。
- 任何监听器/定时器/观察器都必须成对 cleanup，并在 plugin.js 的 cleanup/effect cleanup 覆盖；异常用带意图的 try/catch 兜住，但不能吞掉测量错误而悄悄坏掉。
- 不引用宿主 hashed class 前缀（`[class*="hash_"]` 或 `.<hash>`）；用局部后缀、data 属性或语义结构。新选择器必须写进 `docs/HANDOFF.md` 的契约表。
- 不改宿主行为逻辑（例如 TurnNavigator 的点击/keyboard/scroll）；如果一定要改，先发 ADR/交接文档说明理由、单测和回退方案。

### 6.2 状态与属性

- 所有状态存在单个 `localStorage` key `dsh-sidebar-tuner:state`，不新增 storage key（旧兼容键除外）。
- 写状态统一走 `dshstSetState(mutator)`，禁止直接改 cache/JSON。
- 数值 clamp + 字符串枚举白名单；颜色只收 `#rrggbb`（lowercase）。
- 新增行为默认值与旧版兼容；不静默丢用户已有偏好。
- body 上的属性/变量必须可逆、集中 cleanup、默认关闭时还原原生。

### 6.3 CSS 约定

- 根门控：`body[data-dshst-ui]`；停用时加 `data-dshst-off` 抑制所有改造；只控制界面的规则必须带 `:not([data-dshst-off])`。
- 不使用全局 `filter`/`backdrop-filter` 作用于滚动列表或几十个节点；必要时只给单个预览卡/模态。
- 动效只动画 `transform`/`opacity`（少量 hover 过渡可动颜色/阴影）；不要给宽/高/grid 做布局动画。
- 统一支持 `@media (prefers-reduced-motion: reduce)`；动画关闭后保留清晰静态状态。
- 右侧时间线不得出现轨道底板/阅读方向线（用户明确否决）；不要把之前原型 B/C 的样式误带回生产。
- `!important` 仅用于覆盖宿主必须优先的声明；每条加中文/英文原因注释，避免无意识新增。

### 6.4 i18n

- 所有用户可见文案必须在 `i18n.js`，不得在组件硬编码 CJK/English；`ui` / `settings` / `common` 三个命名空间分开。
- 新增 key 必须同步 8 语言（en/zh/ja/de/es/fr/ru/pt）；参数占位符与英文一致。
- 测试会核对 key 完整性与占位符；不完整会导致 i18n.test 失败。

### 6.5 构建、测试与提交

- 修改 `src/**` 后必须重新 `node build.mjs`；`client.js` / `client.js.map` 为生成产物，不要手改。
- 提交前四连：`node build.mjs` → `node --check client.js` → `node scripts/check.mjs` → `npm test`。
- 提交信息沿用：`feat(0.5.7-alpha.1): …`、`fix(…): …`、`release: 0.5.x 正式版（…）`。
- 一台机器负责提交/push；另一台先 `git fetch` + rebase；不要 force push main；版本号冲突时后合并者重编号 alpha.N。
- 不提交临时文件/产物包；不把 npm token、profile `.env`、凭据写进仓库/文档。

### 6.6 测试策略（0.5.7 还债后）

- `scripts/check.mjs` 已从 **75 条 / 50,526 bytes / 超长子串断言** 收敛为 **14 条 / 5,841 bytes 的发布与架构不变量**；历史快照断言可从 git 历史追溯，不再作为日常门禁。
- 规则：
  - 新功能必须至少加行为级单测（Node test / VM fake DOM）或 Playwright smoke；静态检查只保留关键不变量（版本、产物、无 dev 泄漏、关键选择器/属性门控）。
  - 不删除既有检查来“让测试变绿”；若为去脆性移除历史实现断言，必须在记录中说明未自动化的风险与替代验证计划。
  - 行为覆盖优先顺序：时间线浏览器 smoke 已落地；通用侧栏浏览器 smoke 也已落地（原生/悬浮条/折叠/菜单/图标/颜色/拖拽/彩虹/底栏/总开关）。拆 `rail.js`/`rail.css` 前必须保持两套 smoke 常绿；像素级视觉基线尚未固化。
- 运行中会话扫光（alpha.0）已有无头 fixture 验证；alpha.1 时间线有浏览器 smoke + 实机核验。

---

## 7. 当前技术债与优先级（0.6.0 前逐步消化）

| 优先级 | 位置 | 债务 | 处理方向 |
|---|---|---|---|
| ✅ 已完成 | `store.js`（还债 `bee7ee0`） | 字段默认/清洗/克隆/重置/自定义检测手工重复 | 已改为 `DSHST_STATE_FIELDS` 声明式字段表 + 生成 helpers；`settings.js` 只保留一行接入；store 单测 14 项，全套 44 项覆盖 |
| ✅ 已完成 | `scripts/check.mjs`（还债 `27b42fe`） | 75 条超长源码子串断言脆弱、重构易误报 | 已收敛至14条发布/架构不变量（5.8KB）；行为由 44 项单测 + 两套浏览器 smoke 承担。历史 rail 视觉细节暂无逐项像素自动化 |
| ✅ 已完成 | 通用侧栏浏览器行为网（本次还债） | 静态门禁收敛后，老侧栏交互缺少行为覆盖 | 新增 `sidebar-smoke`：真实构建 client.js 在 fixture 中跑原生/悬浮条/折叠/菜单/图标取色/自定义色/鼠标拖拽/彩虹/底栏折叠/reload 持久化/总开关。见第 12 节 |
| ✅ 动作接线已完成（§14） | `rail.js` + 8 个 rail-* 模块 | `rail.js` 495 行，`SidebarRail` 77 行；组件仅保留展示值派生与 `RailSurfaceView` props 组装，动作/提示事件已进 `rail-actions.js`；状态/effect 仍在各职责 hook | 八刀完成（geometry/drag/grip/overlays state/overlays view/surface view/rail-host/actions）+ CSS 领域拆分；两套 smoke 通过，新补显隐切换与 rail-only 重置断言。下一优先：真实宿主/像素基线或性能量化（0.5.9），不再为拆而拆 |
| ✅ 强制声明已清零（§16） | `rail.css` / `timeline.css` / `conversation.css` / `dev.css` | 历史层叠依赖 136 处强制声明确保覆盖；`body[data-dshst-ui]` 前缀仍多，但承担插件所有权/隔离与特异性，不能机械删除 | 全部样式域强制声明降为 0；宿主覆盖由属性作用域，减弱动态由匹配同等特异性+后序来源承担；第18条静态不变量 + sidebar smoke computed 断言保护。剩余：重复门控/token 属有意隔离，后续仅在有像素基线时做可读性整理，不靠删前缀冒险 |
| ✅ 真实宿主网已建立（§17） | `tests/host/real-host-smoke.mjs` + `png.mjs` + `tests/host/baselines/` | 过去只有 fixture 浏览器 smoke，真实 Electron 整壳、设置宿主、深色/减弱动态只能靠人工 CUA；普通截图无基线且每次全新 profile 要重新登录 | `npm run test:host` 复用专用已引导 profile，只替换当前打包插件并清插件偏好；驱动真实 Electron 渲染器，断言挂载/设置/主题/减弱动态并逐像素核对4张插件区域 golden；`--update` 显式重录。剩余：真实多轮会话星轨/长历史/流式/拖拽/真实计费卡片等数据场景仍需后续专用 fixture（不能把新网当全量会话验收） |
| P1 | 新功能/appearance | 时间线目前为纯 CSS 选择器方案；若 DSH 升级改 DOM/aria 结构需升级适配 | 在 `check.mjs` 增稳定钩子契约；真机升级后先验证；必要时加 `bridge` 标记（但保持行为不改） |
| ✅ 已完成 | CSS 混合（本次还债） | settings 页面样式仍在 rail.css 里；dev 按钮样式也混在生产 CSS | 已拆 `settings.css`（223 行/7,785 bytes，生产加载）与 `dev.css`（42 行/1,937 bytes，仅 DEV 加载）；rail.css 1484→1240 行，原规则/选择器/文案/样式未改；静态门禁改 15 条 |
| ✅ 已完成（§18） | `picker-controls.js` + `rail-overlays*.js` + `rail-surface-view.js` | 两组 workspace picker/color 队列几乎复制；IconPicker footer 两个按钮都走 native；ColorPicker 键盘导航弱；握把取消手势缺回归 | 已统一请求总线、单 footer「恢复默认」、24色卡 roving tabindex/全方向/Home/End/Enter/Esc/焦点归还；补可信 pointercancel 回归时发现并修复 tipBind 覆盖 onPointerCancel 的真实回滚缺陷。单测51/51、两类 smoke/真实宿主网均通过；剩余性能债按用户要求0.5.9做，真实会话数据场景用户自做 |
| ✅ 已完成 | 包内容（alpha.1 提交前顺手还债） | `scripts/` 等不可运行脚本进 npm；内部 docs 随包出货 | `package.json files` 已精确为公开文件（含 `docs/REQUIREMENTS.md`），不再包含 `scripts/`/`docs/`/HANDOFF；`npm pack --dry-run` 验证 11 个公开文件 |
| P2 | 仓库卫生 | `tmp/` 曾 2561 个忽略文件；根目录旧 `.tgz`、`live.css`、`override.json`、`.dev-rev` 残留；`CHANGELOG.md` 被 ignore 却已跟踪 | ignore 里备注强制跟踪；清理旧产物；文档明确不要提交缓存；补 CI（build+check+test） |

### 下一步建议（按顺序）

1. 远端已推送 `origin/feat/0.5.7-alpha.1-timeline` 至 `09ba815`：`089ee60` alpha.1 功能 → `bee7ee0` schema → `609cf15` 时间线 smoke → `27b42fe` 门禁收敛 → `7a26601` 通用侧栏 smoke → `09ba815` rail 几何抽离。`main` 仍 `a15b055`；本次 drag hook 提交在其后待推。
2. ✅ State schema 重构第一步已完成（字段表生成 default/sanitize/clone/reset/hasCustom）。
3. ✅ 时间线浏览器 smoke 已落地（真实构建 client.js/设置/Store/CSS；宿主 DOM/服务为 fixture，不等同真实 DSH 页面；真实宿主仍靠 CUA 实机）。
4. ✅ `scripts/check.mjs` 已收敛至 14 条；后续新约束一律优先进行为测试或浏览器 smoke。
5. ✅ **通用侧栏浏览器 smoke 已落地**（本次）：原生/悬浮条/原生折叠/悬浮条折叠收起/展开、grip 键盘偏移、图标选择/恢复 native、rail/workspace 自定义色、原生 workspace 菜单贡献、真实鼠标拖拽排序、底部折叠、reload 持久化、总开关与偏好保留。仍是 fixture 非真实 DSH 整页；像素基线未固化。
6. 🟡 `SidebarRail` 前七刀已完成：几何、条目拖拽、悬浮条握把、overlays 状态、overlays 组件、渲染面 `RailSurfaceView`、宿主状态/发布 `rail-host.js`（store/entries 订阅 + body attrs/vars + native collapse flag）。CSS 已拆 settings/dev。下一步优先补真实宿主/像素 smoke 或收口剩余约 149 行 actions/props；行为不变，两套 smoke 常绿。
7. ✅ CSS 拆 settings/dev 已完成（本次）；后续收口 rail.css 剩余 !important/body 前缀并整理 token，每次动样式跑截图对比，逐步补像素基线。
8. 0.5.9 性能基线：启动挂载、idle CPU/内存、流式响应时帧率、hover/drag/scroll latency、多个 running 会话动画、bundle size；先 profile 再改。

---

## 8. 发布与回退

### 回退 alpha.1 时间线

- 用户层面：开箱默认已是「原生 + 右侧」；要回到完整原始布局，把「时间线位置」切到「左侧」。要开启实验皮肤，主动选择「清透星轨（实验性）」。
- 卸载/关 master：plugin.js 移除 `data-dshst-timeline`、`data-dshst-timeline-pos`；样式规则全部要求 studio 属性，位置规则要求 pos 属性，所以立即还原。
- 代码层面：alpha.1 涉及新文件 `src/timeline.js`、`src/styles/timeline.css` 及 build/store/settings/plugin/check/tests/CHANGELOG/package；可整文件回退或仅把 `timelineStyle` 设 `native` 验证基线。

### 分支/提交

- `0.5.7-alpha.0`（扫光）：commit `15c62dd`，远端 `origin/feat/0.5.7-alpha.0-sheen`，与远端 SHA 一致。
- `0.5.7-alpha.1`：当前分支 `feat/0.5.7-alpha.1-timeline` 的工作区修改，尚未 commit/push。
- 不要修改/推送 `main`（当前 `a15b055` = 0.5.6 正式版）除非明确发版指令；不要创建 tag/Release/npm publish 除非明确要求。

### 版本发布流程（沿用现约定）

1. 确认 profile 安装方式（开发 link / 发布 npm）。
2. `node build.mjs` → 四连检查全部通过；实机 reload + 设置页核验版本。
3. 更新 `package.json`、`src/plugin.js`、`scripts/check.mjs` 版本、`CHANGELOG.md`、README 版本示例（发布正式版时）。
4. 提交/合并、推送 `main` 与 tag、创建 GitHub Release、npm 发布（需用户明确指令；npm token 只在临时环境/配置，用完清理，不进仓库）。
5. 发布后本机切回 npm 在线版，清理临时 link/node_modules 之外的文件并核对 profile package.json。

---

## 9. 原型与设计留档

- 原型目录：`D:\Develop\sidebar-tuner-demo\timeline-prototype\`（不在插件仓库内，不参与构建/npm 发布）
  - `index.html`：交互原型（右栏收起/展开、A/B/C 风格、悬停预览）
  - `00-variants-contact-sheet.png`、`01…06*.png`：评审截图
  - `README.md`：原型说明
- 用户最终决策：只保留 **A「清透星轨」** 作为**实验性可选皮肤，默认关闭**；B/C 不进入生产。A 的最终修订以本文件第 4 节和 `src/styles/timeline.css` 为准（与原型截图中的早期大阴影胶囊/方向线不同）。
- 原型中的右侧栏展开/收起为 HTML 示意，真实 DSH 右栏行为以宿主为准；实现用纯 CSS 复用原生位置与右栏布局，不重造右栏。

---

## 10. 交接检查清单（Do / Don't）

**Do**
- [ ] 读本文件第 4、5、6 节再改代码
- [ ] 先跑四连检查并记录基线
- [ ] 新逻辑进独立模块/文件，行为改变写清回退
- [ ] 新增状态字段按第 5 节 11 处全部检查
- [ ] 8 语言文案 + 测试
- [ ] 实机 reload + 设置页版号 + 三态验收
- [ ] 修改后清理临时文件，保持工作区只剩预期改动

**Don't**
- [ ] 不手改 `client.js`、`client.js.map`、`src/icons.js` 数据
- [ ] 不引用 hashed class 前缀
- [ ] 不把 timeline 移动改成 absolute（会丢滚动容器里的 sticky 定位）
- [ ] 不重新实现 TurnNavigator 行为/计时/列表；不改原生事件
- [ ] 不加回悬浮胶囊底板、阅读方向线；不把当前胶囊拉长成粗长条
- [ ] 不把 B/C 风格或原型 HTML 混进生产代码
- [ ] 不默认 `npm publish` / push main / 改 profile 之外的用户数据；除非用户明确要求
- [ ] 不把 token、凭据、`.env`、临时 tgz、tmp 日志写入文档或提交

---

## 11. 本次变更文件清单（alpha.1）

新增：
- `src/timeline.js`
- `src/styles/timeline.css`
- `docs/HANDOFF.md`（本文件，不发布 npm）

修改：
- `build.mjs`（PARTS 增 timeline.js；CSS_FILES = rail.css + timeline.css；注释更新）
- `package.json`（版本 alpha.1；files 精确为公开文件，去掉整目录 docs/scripts，内部 HANDOFF 不发布）
- `src/plugin.js`（版本；cleanup 列表加两个 body 属性）
- `src/store.js`（STATE_VERSION 2；timelineStyle / timelinePosition 默认、清洗、clone）
- `src/rail.js`（SidebarRail 调用 `useDshstTimelineAppearance(store)`，一行接入）
- `src/settings.js`（挂载 `DshstTimelineSettingsSection`；resetAll 重置两字段）
- `src/i18n.js`（8 语言新增 11 个 settings key）
- `tests/store.test.mjs`（version 2、timeline 默认/白名单/旧数据）
- `tests/i18n.test.mjs`（timeline keys 八语言）
- `scripts/check.mjs`（版本号、新模块/纯外观/样式选择器门禁）
- `CHANGELOG.md`（alpha.1 条目）
- `client.js`（重新构建的生产产物，412,766 bytes 左右；LF）

> 如果接手机器上 `git status` 与此不一致，先以 `git diff --stat` 为准，不要盲目覆盖。

---

## 12. 还债记录（alpha.1 提交之后）

### 2026-12-23 · State schema 声明式字段表

修改文件：

- `src/store.js`：新增 `DSHST_STATE_FIELDS`（27 个字段的 initial/sanitize/clone/custom）、`dshstCloneState`、`dshstResetCustomState`、`dshstHasCustomState`；删除 `dshstSetState` 的手工 draft、`resetAll`/`resetCustom` 手工清单；默认值/清洗逻辑行为保持兼容。
- `src/settings.js`：`resetAll` → `dshstDefaultState()`；`resetCustom` → `dshstResetCustomState(s)`；`customized` → `dshstHasCustomState(state)`（净减 22 行）。
- `tests/store.test.mjs`：新增 3 项测试（默认新引用+clone 隔离、custom 子集重置/检测、setState 清洗+持久化+default reset），共 34 项。
- `scripts/check.mjs`：17 条因重构暴露的旧手写语法断言更新为字段描述符/行为断言；不再绑定 `enabled: true, railWidth`、`rainbowFolders: prev...` 等内部写法。
- `client.js` / `client.js.map`：重新构建产物。

剩余：schema v3 时可加入正式版本迁移函数与更严格的字段清理策略；`DSHST_STATE_FIELDS` 表较长但为单一来源，勿再拆回手工副本。

> 状态：此项已完成并提交为 `bee7ee0 refactor(0.5.7-alpha.1): 状态 schema 收口为声明式字段表`（未推送）。

### 2026-12-23 · 时间线 Playwright 浏览器 smoke

新增：

- `tests/browser/timeline-smoke.mjs`：Playwright-core 启动本机 headless Chrome，本地临时 HTTP 服务只提供 fixture、真实 `client.js`、测试用 React18 UMD；不开真实 profile、不读取认证 token、不改运行中 DSH。
- `tests/browser/timeline-fixture.html`：最小宿主桩，提供 `shell.overlay` / `settings.section` 注册、locale、真实原生风格 TurnNavigator DOM（slot/nav/button[data-index]/preview）与原生刻度基线 CSS；挂载并渲染构建产物里的真实 `SidebarRail` 与 `SidebarTunerSettingsPage`。
- `package.json`：`test:e2e` 脚本；devDependencies 精确固定 `playwright-core 1.66.1`、`react 18.3.1`、`react-dom 18.3.1`（仅测试，不进生产包；生产仍零运行时依赖）。
- `package-lock.json`：锁定 dev 依赖。

smoke 断言（真实浏览器执行，不用 jsdom/字符串模拟行为）：

1. 初始设置分组真实按钮顺序为 `原生 / 清透星轨（实验性）`、`右侧 / 左侧`；默认原生选中、实验皮肤关闭说明存在；本地无存储时默认 native/right。
2. `原生 + 右侧`：body 无 studio 属性但 pos=right；slot 贴主会话区右缘、nav right=12px；原生刻度宽20×2、右锚点/右 origin，preview 镜像右侧且不被清透星轨重绘；实验开关点击后 localStorage 持久化 studio/right。
3. `清透星轨 + 右侧/左侧`：圆点真渲染5×5，右8px/左8px锚点，当前短胶囊12×4带光晕；右侧 preview 距轨道4px/圆角14px，左侧 preview 保留原生右展方向。
4. hover 实际鼠标移动：伪元素静态布局框保持5px，transform 矩阵到 scale 1.3，transitionProperty 含 transform 且不含 width/height。
5. reload 后 studio+left 从 localStorage 恢复并重新发布 body 属性；原生+左撤销 studio；原生+右仍镜像原生刻度。
6. reduced-motion 下原生/实验过渡与预览动画关闭；设置页「恢复默认」回 native/right；browser pageerror/console.error 为 0，插件正常 mounted 两次（首载+刷新）。

运行：先 `npm ci`，再 `npm run test:e2e`。本机 Chrome 默认已探测常见路径，特殊安装可设 `CHROME_PATH`。可选 `SMOKE_SCREENSHOT_DIR=<目录>` 输出三张证据截图（默认不写仓库）。

**这不是真实 DSH 整页 E2E**：不启动 Electron/真实 profile，不验证真实 DSH 的 CSS-module/布局/会话加载；它是可重复的浏览器回归网，用来先挡住设置、Store、时间线样式与几何回归。真实 DSH 的 alpha.1 实机验收仍看第 3.3 节；未来若要 CI 直连真实 DSH Web GUI，需要另行提供测试 profile/授权路径。

> 状态：已提交为 `609cf15 test(0.5.7-alpha.1): 增加时间线浏览器 smoke 回归网（还债）`（未推送）。

### 2026-12-23 · 静态门禁收敛

- `scripts/check.mjs`：**75 条 → 14 条**，50,526 → 5,841 bytes；由不可读的单行超长断言改为按「发布边界 / 产物与宿主契约 / 样式与时间线边界」分组的短不变量。
- 保留 14 条：版本一致、包入口、npm files 精确白名单且零运行时依赖、宿主只读路由与默认鉴权、单 insert patch、构建产物可解析/ModuleLoader/内联CSS、仅必需注入与可选服务按需解析、官方槽+宿主导航、无 dev/旧注入/合成指针、桥接 local class、默认关闭+ui门控+不碰原生折叠按钮、无 backdrop-filter 且 transition 不动尺寸、timeline 模块纯声明无 CJK、timeline 属性成对清理 + reduced-motion。
- 移除 61 条历史功能实现快照（alpha.3–0.5.6 的具体源码片段/CSS 变量/文案长串）：这些不是行为测试，保留 git 历史可追溯。已有行为覆盖：bridge 3、i18n 12、rainbow 5、store 14、时间线浏览器 smoke。
- **明确未自动化风险**：老侧栏视觉/交互（悬浮条拖拽、底部折叠、右键色卡、彩虹渲染、悬停微动效、扫光等）移除静态断言后没有逐项浏览器测试。因此下一步不是直接大拆 rail，而是先补通用侧栏浏览器 smoke/截图基线；在安全网建立前避免大面积改 rail/CSS。
- 生产代码与构建产物本次不改；不改版本；单测仍 34/34，时间线 smoke 仍通过，npm 发布清单仍 11 文件。

> 状态：已提交为 `27b42fe refactor(0.5.7-alpha.1): 静态门禁收敛为发布与架构不变量`（未推送）。

### 2026-12-23 · 通用侧栏 Playwright smoke（工作区未提交）

新增：

- `tests/browser/sidebar-fixture.html`：真实 `client.js` + React18 测试渲染器；提供三个官方 `sidebar.panellist` 假条目（各有独立 native component 便于识别替换）、真实 tag 的侧栏 DOM（root/panelList/scrollRegion/regionArea/list/footArea/footerActions/settingsArea、workspace/session 行）、模拟 layout.selectPanel/toggleSidebar 与 contextMenus.register 服务，以及真实 `settings.section` 设置页。
- `tests/browser/sidebar-smoke.mjs`：headless Chrome 实际鼠标键盘交互；可选 `SMOKE_SCREENSHOT_DIR` 输出六张状态截图，默认不写仓库。
- `package.json`：`test:e2e` 串联 timeline + sidebar 两套；另设 `test:e2e:timeline` / `test:e2e:sidebar` 单跑。

行为断言：

1. 初始原生展开：rail `data-dshst-ready=1`，三个官方条目按注册顺序渲染，初始图标是各自 native component，home 为活动态，无 悬浮条/折叠类；foot toggle 已注入且 aria-expanded=true。
2. 宿主委托：点自动化条目与 home 只写入模拟 layout.selectPanel（`automation`, `null`），不调用 toggleSidebar；无自定义导航逻辑被触发。
3. 右键菜单与图标：role=menu 打开，3 个 menuitemcheckbox；选「更改图标…」→ 326+ Lucide 选项；选第 38 个后 localStorage icons.files=解析出的 key，条目 native component 被替换为 SVG；菜单/取色器关闭。
4. 图标列自定义色：右键颜色 → Hex `#12AB34` 应用 → store 规范化 `#12ab34`，只给 files 按钮加 data-dshst-color/--dshst-rail-color，过渡后 computed color=rgb(18,171,52)。
5. 工作区原生命令：contextMenus 注册的 `sidebar-tuner.workspaceIcon` resolve 返回 `changeFolderIcon/changeFolderColor`；run 打开共享 picker 并写 workspaceIcons.w1，宿主 workspace:w1 行文件夹 span 获得 data-dshst-ws-icon 与库 SVG；颜色 run 写 workspaceColors.w1=#abc123、自动把 rainbowFolders 从 off 切到 icons，body/工作区/直属会话行获得 tone0，第二工作区 tone1。
6. 拖拽排序：真实 Playwright mouse down/move/up 把 notes 拖到 files 上方 → order=['notes','files','automation'] 持久化，按钮 DOM 顺序一致。
7. 底栏折叠：注入的 `.dshst-footToggle` 点击 → body data-dshst-foot-folded、store.footFolded=true、aria-expanded=false、原生 footer-actions computed display:none、settingsArea 仍显示；再点展开恢复。
8. reload：重新 boot 真实 client 后恢复顺序/图标/两处自定义色/workspace glyph/rainbow icons/tone/pinned footer 折叠状态；展开 footer 恢复且 store.footFolded=false；右键改图标→「原生图标」恢复该条目的 native component 并清 icons.files，再重新选一枚库图标用于后面的总开关保留检查。
9. 悬浮条：真实设置页 radio 切「悬浮条」→ rail--floating + grip 出现、backdropFilter=none、store.railStyle=floating。grip ArrowDown → store floatingOffset>0 且 rail boundingBox.y 真下移；ArrowUp 归 0。
10. 折叠分支：宿主 root 加 `abc123_collapsed` → bridge 重新标记；悬浮条折叠保留浮动 rail 且不设 native-collapsed 标志，显示 fold 按钮；点 fold → rail DOM 消失、只剩 `.dshst-railUnfold`、store.railFolded=true；点展开恢复 rail、railFolded=false。切回紧凑原生仍折叠 → rail--collapsed-native、body native-collapsed、computed left=8px；展开撤销。
11. 总开关：真实设置 switch 关 → store.enabled=false、body data-dshst-off、rail/retract handle 消失、时间线属性移除、foot toggle computed display:none、设置页仍可见；原图标/颜色/顺序保留。重开 → rail 回来、off 属性移除、timeline pos=right 恢复、自定义色与顺序保留。
12. pageerror/console.error 为 0，插件首载+刷新 mounted 各一次。

**边界**：仍是 fixture 不是真实 DSH Electron 整页；没有验证真实宿主会话数据、右栏展开几何、屏幕阅读器、像素级截图差异、悬浮条握把 的指针拖拽（只测键盘 nudge）、底栏在真实计费插件卡片高度下的表现。下一步可先做 `SidebarRail` 小范围纯函数/hook 提取并保持这两套 smoke 常绿；真实宿主或视觉基线需要 CI/授权环境另补。

> 状态：已提交为 `7a26601 test(0.5.7-alpha.1): 增加通用侧栏浏览器行为 smoke（还债）`（未推送）。

### 2026-12-23 · SidebarRail 第一刀：几何/拖拽纯计算与几何 hook（工作区未提交）

新增：

- `src/rail-geometry.js`（172 行）：独立纯函数 + `useDshstRailGeometry`，构建顺序在 `rail.js` 前。
  - 测量：`dshstRailGeometryFromRect`、`dshstRailCollapsedBoxFromRect`、`dshstRailFallbackCollapsedGeometry`、`dshstSameGeometry`（round/折叠 top-7/标题栏高度/最低 240/展开有效性）。
  - 悬浮条：`dshst悬浮条TopBounds`（上界 anchor、下界 footer 上方 8px 整高）、`dshst悬浮条EffectiveOffset`（保存/预览 offset 夹紧）、`dshst悬浮条NudgeOffset`（方向键 8px、到界不再写入）。
  - 拖拽：`dshstRailDropIndex`（首个中点指针下方，保留缺失元素跳过与最后默认）、`dshstRailMoveId`（保留原数组移出后再按旧 target 插入的既有语义）、`dshstRailCommitOrder`（可见顺序 + 隐藏项追加）。
  - 渲染放置：`dshstComputeRailPlacement`（native 展开/折叠、悬浮条浮动、geom=null 的 left/top/maxHeight/effectiveOffset）。
  - `useDshstRailGeometry(navRef, footFolded)`：移出 rail 高度 ResizeObserver 与 scroll-region/foot-area 几何测量两个 effect；保留原有观察范围（只观察侧栏槽，不监听正文流）、折叠时 fallback geom 与 collapsed box、展开尺寸有效性阈值。
- `tests/rail-geometry.test.mjs`：9 项测试覆盖上述纯函数边界/夹紧/既有排序语义/各类 placement/hook 导出；全套单测 **43/43**。
- `src/rail.js`：删除本地 geom/collapsed/collapsedBox/footerTop/railHeight state 与两个测量 effect，接 `useDshstRailGeometry`；拖拽/方向键/placement 调用纯函数。**1344 → 1242 行**；`SidebarRail` 约 686 行（原约 786），当前 9 useState/14 useRef/17 useEffect。
- `build.mjs`：PARTS 增加 `rail-geometry.js`（rail 前）；`client.js`/map 重新构建 **417,169 bytes**。

行为保持证据：

- `npm test` 43/43；`check.mjs` 14/14；`npm run test:e2e:sidebar` 真鼠标拖拽排序、悬浮条键盘偏移、折叠/retract/reload、底栏、自定义色、总开关全部通过；`test:e2e:timeline` 通过。
- 无 DOM 结构/事件/文案/CSS 改动，无新功能；未改版本。

下一刀：抽 drag 交互状态机（begin/move/end、auto-scroll、ghost/ref 协作）或 overlays（menu/picker/portal）前先评估 hook 参数面，仍须 small step + 两套 smoke 常绿；像素基线仍未固化。

> 状态：已提交并推送（upstream `origin/feat/0.5.7-alpha.1-timeline` @ `09ba815`）。

### 2026-12-23 · SidebarRail 第二刀：条目拖拽状态机 `useDshstRailDrag`

- 新增 `src/rail-drag.js`（134 行）：从 `SidebarRail` 抽出条目拖拽状态/ref/effect/handler：
  - 状态：`previewOrder`、`dragId`。
  - refs：`dragRef`、`ghostRef`、`suppressClickRef`、`autoScrollRef`、`itemRefs`，以及最新 `ordered/visible/preview` refs。
  - 行为：左键 pointer down + 当前无 menu/picker 时捕获；移动超过 4px 才进入 dragging，隐藏 tip、建立可见预览顺序、设置 drag id；ghost 随指针定位（ref 驱动与 dragId effect 同原逻辑）；按落点更新 preview；距 nav 边缘 28px 内 rAF 自动滚动并重排；pointerup 提交 `visible + hidden` 顺序，pointercancel 不提交；结束后 160ms 内吞掉拖拽触发的那一次 click。
  - 返回 `{ previewOrder, dragId, dragRef, ghostRef, itemRefs, visible, beginDrag, onDragMove, endDrag, consumeDragClick }`。
  - 复用 `rail-geometry.js` 的 `dshstRailDropIndex` / `dshstRailMoveId` / `dshstRailCommitOrder`，不复制排序算法。
- `src/rail.js`：删除本地条目 drag state/refs/函数及两个 effect，接入 `useDshstRailDrag({ navRef, ordered, visibleAll, hideTip, blocked, commitOrder })`；渲染仍由 SidebarRail 负责（按钮事件、ghost portal、悬浮条握把 均未改）。
  - **1242 → 1146 行**；`SidebarRail` 约 **686 → 589 行**；当前组件 7 useState / 6 useRef / 15 useEffect。
- `build.mjs`：PARTS 在 `rail-geometry.js` 后加 `rail-drag.js`（rail 前）；client.js/map 重建为 **418,649 bytes**。
- `tests/browser/sidebar-smoke.mjs`：真实鼠标拖拽后新增断言——合成 click 被吞掉，`layout.selectedPanels` 仍只有先前的 `['automation', null]`，证明 click suppression 行为保持。
- 验证：构建、`check.mjs` 14/14、`npm test` 43/43、两套 Playwright smoke 全通过；无样式/文案/版本变化。

本刀未新增 Node 单测（hook 有 React 渲染状态）；行为由真实浏览器鼠标拖拽 + click suppression smoke 覆盖。后续如抽 auto-scroll 数值计算，应再补纯函数测试。

> 状态：已提交并推送为 `f62d9b5 refactor(0.5.7-alpha.1): 抽离 rail 条目拖拽状态机 hook`（upstream `origin/feat/0.5.7-alpha.1-timeline`）。

### 2026-12-23 · SidebarRail 第三刀：悬浮条握把移动状态机 `useDshstRailGripMove`

- 新增 `src/rail-grip.js`（102 行）：抽出 悬浮条顶部握把的移动预览状态/refs/effect/handler：
  - 状态：`moveOffset`（指针移动中的 live offset，null=用 saved）。
  - refs：`moveRef`（pointerId/startY/startTop/min/max/startOffset/node）、`moveOffsetRef`、`displayOffsetRef`。
  - 行为：pointerdown 左键/有 nav 时 preventDefault+stopPropagation、隐藏 tip、读取 rail rect 与 grip bounds、捕获指针；move 用原公式按像素 delta 预览偏移并夹紧；pointerup 持久化 `floatingOffset` 并清 live；pointercancel 不持久化只清 live；ArrowUp/Down 继续调用几何 nudge helper（8px/边界不写），并隐藏 tip。
  - 归一化 effect 移入 hook：enabled、悬浮条展开、geom 可用、非拖动时把越界 saved offset 写回 effective；依赖保持原 `[floatingStyle, geom, moveOffset, storedOffset, effectiveOffset, railHeight, footerTop]`。
  - hook 内调用 `dshstComputeRailPlacement` 并返回 placement；SidebarRail 只负责把 `railLeftPx/railTopPx/railMaxHeightPx` 写进 inline style。
- `src/rail-geometry.js`：新增纯函数 `dshst悬浮条DragOffset(startOffset, startTop, startY, clientY, minTop, maxTop)`，保留原 clamp + `Math.round(startOffset + (top - startTop))` 公式。
- `tests/rail-geometry.test.mjs`：新增第 10 项测试，覆盖像素 delta/rounding、向上夹到 anchor 归零、向下夹到 maxTop 对应 offset；全套单测 **44/44**。
- `src/rail.js`：删除本地 `moveOffset` state、3 个 move/display refs、`gripBounds`/onGripDown/Move/End/Key 及归一化 effect；接入 `useDshstRailGripMove({ navRef, geom, collapsedBox, nativeCollapsed, floatingStyle, enabled, storedOffset, footerTop, railHeight, hideTip })`。
  - **1146 → 1069 行**；`SidebarRail` 约 **589 → 513 行**；当前组件 6 useState / 3 useRef / 14 useEffect。
- `tests/browser/sidebar-smoke.mjs`：补原先明确缺失的 **悬浮条握把 真实指针拖动**：mouse down → 向下 24px steps → pointerup 前 rail 已实际下移（预览）→ 持久化 offset 16..32；再从握把向上拖超过当前 offset+8 → clamp 回 anchor 且 persisted offset=0。键盘 8px 微调仍保留。
- `build.mjs`：PARTS 在 `rail-drag.js` 后加 `rail-grip.js`；重新构建 `client.js`（**419,896 bytes**）/ map。

验证：构建、`check.mjs` 14/14、`npm test` 44/44、两套浏览器 smoke 全通过；无样式/文案/版本变化。悬浮条握把指针拖动这一 smoke 缺口已关闭；pointercancel 恢复路径由代码等价抽离与键盘/指针主路径保护，尚未单独写浏览器 pointercancel 断言。

> 状态：已提交并推送为 `bff2c7f refactor(0.5.7-alpha.1): 抽离 悬浮条握把移动状态机 hook`（upstream `origin/feat/0.5.7-alpha.1-timeline`）。

### 2026-12-23 · SidebarRail 第四刀：overlays 状态/生命周期 `useDshstRailOverlays`

- 新增 `src/rail-overlays.js`（106 行）：从 SidebarRail 抽出四种 overlay 的 state/ref/effect/handler，不改渲染：
  - 状态：`menu`、`picker`、`wsPicker`、`colorPicker`；refs：`menuRef`、`menuReturnFocusRef`。
  - 订阅：`dshstSubscribeWorkspacePicker(setWsPicker)`；workspace 颜色请求到来时原顺序 `tip.hide()` → 清 menu/picker/wsPicker → 打开 `{kind:'workspace',id,label}` colorPicker。
  - 全局 Esc：只在任一 overlay 打开时挂 document capture keydown；关闭四项（顺序同原代码）。
  - 菜单焦点：打开后 rAF 聚焦首个 enabled 按钮（`menuRef`）；关闭时若原触发元素仍 connected 则 `.focus()` 回收；Tab 只关菜单，方向键循环，Home/End 跳转保持原 `onMenuKey`。
  - transitions：`openMenuAt`（tip.hide、viewport clamp 280/420、清其它 picker）、`openIconPicker`（仅 menu→picker，原 setState 顺序）、`openRailColorPicker`（tip.hide + 清其它 + kind rail）、`closeMenu/closePicker/closeWsPicker/closeColorPicker/closeAll`。
  - 返回 `anyOpen` 供拖拽 hook 作 blocked 条件，替代原四个 `!== null` 或表达式。
- `src/rail.js`：删四项 state、两个 ref、三个订阅/全局 Esc/菜单焦点 effect、`onMenuKey`、`openMenuAt`；接入 `useDshstRailOverlays(tip)`。所有写入/关闭回调改为调用 hook 的语义方法；菜单、IconPicker、ColorPicker、portal JSX 与文案原样保留。
  - **1069 → 1007 行**；`SidebarRail` 约 **513 → 451 行**；当前组件 2 useState（entries/store）/1 useRef（navRef）/10 useEffect。
- `build.mjs`：PARTS 在 `rail-grip.js` 后加 `rail-overlays.js`（rail 前）；client.js/map 重建为 **421,614 bytes**。
- `tests/browser/sidebar-smoke.mjs`：新增 overlay 生命周期真浏览器断言：
  - 触发按钮获得焦点后右键打开菜单 → 首项自动获得焦点（更改图标…）；
  - ArrowDown 移到第二动作（更改图标颜色…），Home 回第一动作；
  - Escape 关闭菜单并把焦点还给原 files 触发按钮；
  - 重开菜单后点击 scrim（左上角空白）也关闭菜单；
  - 既有流程继续验证菜单动作→图标选择/颜色卡、workspace 请求订阅打开 picker、picker pick/close 与 reload 后行为。
- 验证：构建、`check.mjs` 14/14、`npm test` 44/44（本刀无新增纯函数，单测数不变）、两套浏览器 smoke 全通过；无样式/文案/版本变化。

边界：portal 渲染（菜单 rows、IconPicker、ColorPicker、ghost、retract handle）仍在 SidebarRail 内；overlays hook 的 React 状态生命周期未做 Node 单测，由真实浏览器焦点/Esc/scrim/picker smoke 覆盖；首项聚焦、ArrowDown、Home、Esc 关闭并还原触发元素焦点、scrim 关闭已断言；ArrowUp/End 循环与 Tab 单独关闭未逐项断言。下一刀可继续抽渲染组件，或转向 `rail.css` 拆 settings/dev。

> 状态：已提交并推送为 `6bfacdd refactor(0.5.7-alpha.1): 抽离 rail overlays 状态与生命周期 hook`（upstream `origin/feat/0.5.7-alpha.1-timeline`）。

### 2026-12-23 · SidebarRail 第五刀：overlays 渲染视图 `rail-overlays-view.js`

- 新增 `src/rail-overlays-view.js`（193 行），纯渲染、无 store 写入、无新的事件策略：
  - `IconPicker`（约81行，原样搬移）：搜索过滤/键盘 loop/Escape 监听/库网格/native 与 footer 按钮/portal，保持原 `onPick/onClose/nativeLabel/note` 接口。
  - `ColorPicker`（约55行，原样搬移）：自动色、预设网格、自定义 color well/hex 草稿/Apply、aria-modal portal 不变。
  - `RailContextMenu`（约48行，从 SidebarRail 内联 JSX 抽出）：菜单标题、针对选中条目的改图标/改色动作、显隐 menuitemcheckbox 行、reset、scrim、role=menu/onKeyDown、style left/top 和 menuRef 全部保持；回调通过 props 注入 `openIconPicker/openRailColorPicker/toggleHidden/resetState/closeMenu`，颜色动作不再重复 `tip.hide()`（由 hook 的 `openRailColorPicker` 内部执行，保持一次调用）。
- `src/rail.js`：
  - 删除本地 IconPicker/ColorPicker 定义与约40行菜单 rows/portal 构造，改为 `h(RailContextMenu, props)`；picker/color portal 继续调用导出的 `IconPicker/ColorPicker`。
  - **1007 → 837 行**；`SidebarRail` 约 **451 → 420 行**（两个 picker 原本在组件外，故组件净减约31行；总文件净减170行）。当前组件仍为 2 useState / 1 useRef / 10 useEffect。
- `build.mjs`：PARTS 在 `rail.js` 后、`timeline.js` 前加 `rail-overlays-view.js`（函数声明 hoist，运行时 rail 初始化 `h` 与协作者后才渲染）；client.js/map 重建 **423,863 bytes**。
- 浏览器行为回归：未改 smoke 逻辑但全部重新执行；菜单焦点进入→ArrowDown→Home→Escape焦点还原→scrim关闭、图标选择/原生恢复、rail/workspace 取色、workspace 订阅、reload、floating、master 全部通过。单测 44/44 与静态 14/14 不变（纯搬移无新纯函数）。

仍在 `rail.js`：rail 按钮/图标渲染、ghost portal、retract handle、store 写入操作与事件接线。下一步可转 CSS（拆 settings.css/dev.css），或继续抽 rail 本体的纯视图；像素基线/真实 DSH 整页 smoke 仍是未完成项。

> 状态：已提交并推送为 `9b52bcc refactor(0.5.7-alpha.1): 抽离 rail overlays 渲染视图`（upstream `origin/feat/0.5.7-alpha.1-timeline`）。

### 2026-12-23 · CSS 领域拆分：`settings.css` 与 dev-only `dev.css`

- `src/styles/rail.css`：**1484 → 1240 行 / 64,716 → 55,852 bytes**。仅移出设置页控件样式和 dev-only 按钮样式；侧栏/overlay/卡片/彩虹/扫光等规则原位不动。
- 新增 `src/styles/settings.css`（223 行 / 7,785 bytes，生产包含）：
  - 顶部共享 focus 组中的 `.dshst-segBtn:focus-visible` / `.dshst-setBtn:focus-visible` 拆出，声明不变（outline 2px、offset -2px）。
  - 设置页主体：`.dshst-set*`、`.dshst-switch*`、`.dshst-seg*`、`.dshst-setBtn`、`.dshst-chip*`、`.dshst-slider*`、`.dshst-miniBtn*`、`.dshst-setFoot` 等。
  - 原 switch reduced-motion 规则随设置域保留；railTip 的 reduced-motion 规则继续留在 rail.css。
- 新增 `src/styles/dev.css`（42 行 / 1,937 bytes，**仅 DEV 构建包含**）：
  - `.dshst-devOpenBtn` 完整规则（基础/hover/active/is-open/focus-visible）与 reduced-motion 禁用规则。
  - 生产 `client.js` 不再携带该 CSS；dev 构建仍保留调试按钮样式。
- `build.mjs`：`CSS_FILES = ['rail.css','settings.css','timeline.css', ...(DEV ? ['dev.css'] : [])]`；PARTS 不变。生产 CSS 总 payload 由 76,849 → **75,770 bytes**（-1,079）；生产 `client.js` 由 423,863 → **421,735 bytes**（-2,128）。
- `scripts/check.mjs`：**14 → 15 条**；新增“设置样式进生产、dev.css 只进 DEV”不变量，性能护栏同时检查 settings.css；静态通过。
- `tests/browser/sidebar-smoke.mjs`：新增 computed-style 断言验证真实设置页加载 settings.css 后几何不变：
  - `.dshst-set` → `display:flex; flex-direction:column`
  - `.dshst-seg` → 计算后 `display:flex`（Chrome 对 inline-flex 的 normalised 值）
  - `.dshst-switch` → 宽 40px；`.dshst-chip` → 高 26px；`.dshst-miniBtn` → 高 24px。
- 验证：prod build、`check.mjs` 15/15、`npm test` 44/44、时间线 + 通用侧栏两套 smoke 全通过；另执行过 `node build.mjs --dev` 确认 dev `client.js` 含 `.dshst-devOpenBtn` 与 `.dshst-setRow--rainbowFollow`，随后重建生产产物确认不含 dev 按钮规则。

边界：仅拆文件与构建条件，不改任何选择器语义、文案、DOM、事件或版本号；像素级视觉基线尚未固化。剩余 CSS 债务是 rail.css 内的 !important/body 前缀/历史覆盖顺序。

> 状态：已提交并推送为 `799ecf5 refactor(0.5.7-alpha.1): 拆分设置与 dev-only 样式表`（upstream `origin/feat/0.5.7-alpha.1-timeline`）。

### 2026-12-23 · SidebarRail 第六刀：整块渲染面 `RailSurfaceView`

- 新增 `src/rail-surface-view.js`（161 行）：把 SidebarRail 中 `const children = []` 起始到最终 `return` 的完整渲染组合原样迁出为纯视图组件 `RailSurfaceView(props)`：
  - 图标列 nav：悬浮条握把、home、可见条目按钮（含 data/dnd/拖拽/点击抑制/右键/ref）、settings gear、悬浮条collapsed fold 按钮；原 DOM 顺序、className、ARIA、key、style 变量、事件绑定不变。
  - 保留 portal 组合顺序与互斥：RailContextMenu、IconPicker（entry/workspace）、ColorPicker、drag ghost；折叠 retract handle 提前返回 Fragment(handle, tipNode) 的语义保持。
  - 仅接收 props：几何/布局值、store/visible/ordered/hiddenSet、drag/grip/overlays hooks、tipBind/hideTip 与业务回调；**无 state、无 effect、无 store 写入**。
- `src/rail.js`：
  - 删除 130 行渲染构造，`enabled === false` 后直接 `return h(RailSurfaceView, props)`；父组件只保留 hooks/状态订阅/回调接线。
  - **837 → 708 行**；`SidebarRail` 约 **420 → 291 行**；当前组件仍为 2 useState（entries/store）/1 useRef（navRef）/10 useEffect。
- `build.mjs`：PARTS 在 `rail.js` 后加 `rail-surface-view.js`（在 rail-overlays-view.js 前）；函数声明 hoist，运行期 h/常量/组件均已初始化。client.js/map 重建 **423,414 bytes**。
- 验证：构建、`check.mjs` 15/15、`npm test` 44/44、两套浏览器 smoke 全通过；无文案/样式/行为/版本变化。纯渲染搬移未新增单测，由现有真实浏览器界面交互覆盖。

当前 `SidebarRail` 剩余职责：订阅 store/workspace 请求、body 属性发布 effects、选中/拖拽/折叠/取色写入与回调接线。进一步拆可分为状态/写入 orchestrator 与视图 props；CSS 层叠清理仍需先有稳定像素/真实宿主基线。

> 状态：已提交并推送为 `894e61e refactor(0.5.7-alpha.1): 抽离 rail 渲染面 RailSurfaceView`（upstream `origin/feat/0.5.7-alpha.1-timeline`）。

### 2026-12-23 · SidebarRail 第七刀：host 订阅与 body 发布 `rail-host.js`

- 新增 `src/rail-host.js`（164 行）：
  - `useDshstRailStore()`：`useState(() => dshstGetState())` + `dshstSubscribeState(setStore)`，返回 store。
  - `useDshstRailEntries()`：官方 `sidebar.panellist` 的初始读取与 `dshstSlots.subscribe` effect 从 rail.js 整体移出，含 cleanup/disposable 兼容。
  - `useDshstRailBodyPublishers(store)`：保持原顺序/选择器/依赖/cleanup 的全部发布 effects：
    - `data-dshst-off` 主开关；
    - `--dshst-rail-w` 轨道宽度；
    - tree scale + inverse、正文行高、字距、字重、OpenType features、terminal ligatures 与对应清理；
    - `--dshst-row-height` + `data-dshst-row-height`；
    - `data-dshst-rainbow`；
    - footer/account scale 与对应 attrs；
    - `data-dshst-foot-folded`。
  - `useDshstNativeCollapsedFlag(enabled, nativeCollapsed)`：native compact collapsed 下发布/清理 `data-dshst-native-collapsed`，参数名替换为 enabled，逻辑与依赖 `[nativeCollapsed, enabled]` 不变。
- `src/rail.js`：
  - 顶部状态改为 `store = useDshstRailStore()` / `entries = useDshstRailEntries()`，调用 `useDshstRailBodyPublishers(store)` 与 `useDshstNativeCollapsedFlag(...)`；删除原生 effect 块。
  - **708 → 566 行**；`SidebarRail` 约 **291 → 149 行**；组件自身现在 **0 useState / 1 useRef（navRef）/0 useEffect**（状态与生命周期全部在职责 hooks 中，仍通过自定义 hooks 调用）。
- `build.mjs`：PARTS 在 `rail.js` 后加 `rail-host.js`（`rail-surface-view.js` 前）；生产 `client.js` 重建 **424,351 bytes**。
- `tests/browser/sidebar-fixture.html`：官方槽的 fake `subscribe` 真正维护 listener，并暴露 `addEntry()`；新增挂载后动态条目的回归能力。
- `tests/browser/sidebar-smoke.mjs` 新增断言：
  - 初始 `body.style --dshst-rail-w = 40px`；通过真实设置页 radio 切「宽松」→ store.railWidth=wide 且 body 变量=48px；切回「舒适」→40px；
  - 运行后通过 fake 官方槽 `addEntry` 添加 inbox 条目 → rail 实时出现 `[data-dshst-id="inbox"]` 且渲染其 native 图标（验证 entries 订阅迁移）。
- 验证：构建、`check.mjs` 15/15、`npm test` 44/44、时间线 + 通用侧栏两套浏览器 smoke 全通过；DSH 桌面端重载正常。

边界：Rail 发布的其余外观变量（字号/行高/字重/features/rowHeight/footer scales/rainbow 等）由原样代码搬移与现有 rainbow/master/footfold smoke 保护；本轮新增强断言覆盖 railWidth 与动态 entries；尚未为每个 publisher 单独写浏览器数值断言，也未完成像素级基线。

## 13. 2026-12-23 晚 · PROTON 合并：轻纸浮光进入重构线，会话串线取消

### 分支与版本

- 远端基线：`origin/feat/0.5.7-alpha.1-timeline` @ `a83c14a`（已包含 `origin/feat/0.5.7-alpha.0-sheen` @ `15c62dd` 及整套还债）；`origin/main` 仍 `a15b055`（0.5.6）不改。
- 本机旧 `main` 的 `1f5e654`（轻纸浮光）与 `5fa1411`（会话串线）保留在本地备份分支 `backup/proton-0.5.7-pre-merge-20261223` @ `5fa1411`。旧 `main` 未强推，工作分支从远程重构线建立后用 `-s ours` 双亲合并并按新规范重做集成，旧实验内容不直接覆盖新架构。
- 版本冲突按规范重编号为 **`0.5.7-alpha.2`**：`package.json`、`package-lock.json`、`src/plugin.js`、`scripts/check.mjs` 与两套浏览器 smoke 的 mounted 版本断言同步。`CHANGELOG.md` 新增 alpha.2，不改远端 alpha.1 的星轨设计。

### 新领域：`src/styles/conversation.css`

- 约 179 行、10.6 KB，纯 CSS；`build.mjs` 的 `CSS_FILES` 为 `rail.css → settings.css → timeline.css → conversation.css →（DEV）dev.css`，生产构建内联，不带额外 JS、依赖或 npm 文件。
- `rail.css`、`timeline.css`、`settings.css`、`dev.css`、`store.js`、`settings.js`、`i18n.js`、`rail-host.js`、`timeline.js` 均未混入轻纸浮光或串线状态；不新增 store 字段、设置项、observer、timer 或事件处理。

### 主会话稳定选择器契约（均限定在 `body[data-dshst-ui]:not([data-dshst-off])` 与 `[data-dshst-part~="center-col"]`）

| 目标宿主节点 | 稳定钩子 | 只做什么 |
|---|---|---|
| 主会话悬浮卡片 | 既有 `center-col` 标记 + `::after` | 补 `position: relative` 上下文；`pointer-events:none`、`z-index:auto` 覆盖层画静态上亮下暗内光，不改 rail 外层 float 几何/阴影 |
| 用户消息气泡 | `[data-message-bubble]` | 淡主题蓝斜向底光、顶部细内光、轻接触影 |
| 代码块 / 内联代码 | 全局 `.md-code-block`、`--dsl-code-block-*`；正文列 `--dsw-alias-markdown-inline-code` | 冷调填充、12px 圆角、1px 淡蓝边、轻外影；不改 Shiki/字体/换行/复制 |
| 顶栏与标签 | `header[data-window-drag]`、`[data-conversation-tabs] [role="tab"][aria-selected]` | 底部渐变细线、激活淡色底/内光/短渐变下划线、未激活 hover 浅底；其余头部槽位按钮保留原生 |
| 输入卡片与按钮 | `[data-composer-card]`、`:focus-within`、`button[aria-busy]`、`button[aria-haspopup="listbox"]` | 内光/柔影/静态焦点环；主发送/停止仅可用时 hover `scale(1.035)`、press `scale(0.97)`（120ms）；命令添加按钮仅背景淡变；reduced-motion 全关 |

### 取消项

- 会话串线 `threadRail`、`data-dshst-thread`、设置分段、八语言 `thread.*`、`thread.*` 视觉规则与旧计划文档不进入 `alpha.2`。`check.mjs` 有专门不变量阻止它们重新混入；时间线 smoke 另断言设置页不存在该分组/文案。

### 验证结果（PROTON）

- `node build.mjs`：生产 `client.js` **435238 bytes**（含 `conversation.css`，无 dev）；`node --check client.js` 通过。
- `node scripts/check.mjs`：**17/17** 通过（新增 conversation 领域/纯静态与串线取消不变量，保留原 15 条）；`npm test`：**44/44** 通过。
- `npm run test:e2e:timeline`：通过；真实构建 `client.js` + React 设置页 + 原生导航 fixture，另验证轻纸浮光 computed style：伪层内光、气泡渐变/内光、冷调代码变量/圆角/边线、顶栏渐变、激活/hover 标签、输入焦点环、主按钮 hover/press 矩阵与布局宽高不变、深色调、总开关撤销、reduced-motion；并断言取消的串线设置不存在。
- `npm run test:e2e:sidebar`：通过；远端通用侧栏行为网（菜单/图标/拖拽/悬浮条/折叠/总开关等）无回退。
- 本段为自动化与 fixture 验证；真实 DSH 窗口的 alpha.2 版本号、深色/长会话视觉与人工手感尚未由本机确认。未创建 tag/Release/npm publish，未改 `main`。

## 14. 2026-12-23 晚 · SidebarRail 第八刀：动作接线 `rail-actions.js`

- 版本仍为 **`0.5.7-alpha.2`**，这是合并后的第一笔纯结构还债，无新功能/新 store 字段/文案/CSS/版本变化。
- 新增 `src/rail-actions.js`（105 行）：`useDshstRailActions({ tip, overlays, dragRef })` 原样承接 `SidebarRail` 剩余动作回调：
  - `select`：保留 `React.useCallback([])`、`tip.hide()`、drawer 的 `toggleSidebar` 分支、`layout.selectPanel`、home 的 `dsh-panel-activate` 事件与 try/catch。
  - `toggleHidden`、`resetState`：保留 `dshstSetState` 的隐藏数组切换与 rail-local 重置字段（order/hidden/icons/railColors/floatingOffset/railFolded），不扩大到 workspace 自定义或其它设置。
  - `pickIcon`、`pickWorkspaceIcon`、`pickColor`：保留 native 时删除键、颜色 lower-case 规范化/非法早退、工作区选色时 `rainbowFolders==='off'` 自动切 `icons`、结束关闭对应 picker。颜色读取改由 `overlays.colorPicker` 取同一状态。
  - `foldRail`、`unfoldRail`：保留提示隐藏、overlays 关闭与 railFolded 写入。
  - `tipBind(label)`：保留 touch/drag 排除、Enter/Leave/Cancel、focus-visible 的立即显示、Blur 隐藏；`dragRef.current` 仍是原 drag hook 的同一对象。
- `src/rail.js`：删除上述内联实现，接 `useDshstRailActions`；**566 → 495 行**，`SidebarRail` **约 149 → 77 行**，组件自身仍 0 useState / 1 useRef / 0 useEffect，只做展示值派生与 `RailSurfaceView` props 组装。所有 state/测量/effect 仍留在原来的各职责 hook。
- `build.mjs`：PARTS 在 `rail-overlays.js` 后、`rail.js` 前加 `rail-actions.js`；生产 `client.js`/map 重建为 **436369 bytes**（纯搬移增加模块说明与文件边界开销 +1131 bytes，无 runtime 依赖增加）。
- `tests/browser/sidebar-smoke.mjs`：在现有真实右键菜单流程后补行为断言：
  - 右键「笔记」→ menu 中该 `menuitemcheckbox` 的 `aria-checked` 从 true 点击为 false，store.hidden 含 notes 且 rail 中该按钮消失；再次点击恢复 true、按钮重新出现，Escape 关闭菜单。
  - 右键 →「恢复默认」→ store.order/hidden/icons/railColors 全空、floatingOffset=0、railFolded=false，files 恢复原生图标并移除 rail 自定义色属性；workspace 自定义与其它字段未被清掉。
- 验证：`node build.mjs`、`node --check client.js`、`node scripts/check.mjs` **17/17**、`npm test` **44/44**、`npm run test:e2e` **两套全通过**。本轮仍为 fixture/无头浏览器验证，真实 DSH 人工观感/手感与像素基线保持为后续任务。

## 15. 2026-12-23 · 0.5.7 正式版发布

- 用户明确指示将整合后的功能分支推入主分支、构建 **`0.5.7` 正式版** 并发布 GitHub Release 与 npm；剩余的像素/真实宿主基线、后续结构或样式还债留到 **0.5.8**，本轮不扩大功能范围。
- 版本正式化：`package.json` / `package-lock.json` / `src/plugin.js` / `scripts/check.mjs` / 两套 smoke mounted 断言统一 `0.5.7`；`CHANGELOG.md` 将 alpha.0/alpha.1/alpha.2 合并归档到单个 `## 0.5.7 — 2026-12-23` 正式版（各视觉与还债作为三级小节），不改历史版本记录。
- 中英文 README：当前版本与安装示例升级 `0.5.7`，更高版本示例改 `0.5.8`；新增「清透星轨」时间线、轻纸浮光与 5.6s 双层羽毛扫光说明，设置分组/恢复默认同步写清时间线默认原生样式、右侧位置。包描述同步正式功能集合。
- 发布前验证（PROTON）：生产 `client.js` **436353 bytes**；`node --check client.js` 通过；`check.mjs` **17/17**；`npm test` **44/44**；两套 Playwright smoke 全通过；`git diff --check` 干净；新增文档行无禁用硬词。`npm pack --dry-run` 为 **11 个公开文件**，packed **196075 bytes** / unpacked **653346 bytes**，不含 tests/scripts/HANDOFF/锁文件/临时产物。
- 发布动作：release 提交从功能分支 fast-forward 到 `main`，推送 `main` 与附注 tag `v0.5.7`；GitHub Release 附正式 `dsh-sidebar-tuner-0.5.7.tgz`，npm 公共源发布 `dsh-sidebar-tuner@0.5.7` 并核验 `latest`、tarball integrity、Release 资产哈希与下载；发布后将本机 desktop profile 从 link 切回 npm 在线 `0.5.7` 并核对 installed client 哈希。临时 npmrc/tgz/截图清理，不写仓库或文档。

## 16. 2026-12-23 晚 · 0.5.8-alpha.0：CSS 层叠债清理

- 用户指示今晚先处理 CSS 层叠债，剩余技术债继续留到 0.5.8 后续。新建本地分支 `refactor/0.5.8-css-cascade`，从 `0.5.7` 正式版 `f44ffc0` 出发；`main`/tag/npm 不改，版本升 `0.5.8-alpha.0`（package、lock、plugin、check、两套 smoke mounted 断言）。本机 desktop profile 保持 npm 在线 `0.5.7`，alpha 仅通过构建与浏览器 fixture 验证。
- **先建基线**：用 0.5.7 真实构建的既有 smoke 在 `E:\AI\cache\temp\dshst-css-baseline-20261223` 采 9 张截图（时间线3 + 侧栏6）；PNG SHA 可能因元信息不同，但 Pillow 转 RGBA 后两次像素差为 0，作为重构对照。
- **结果：136 → 0 处强制声明**，各 CSS 文件原文与去注释后均无 `!important`：
  - `timeline.css` 95→0：远端基线原生 `TurnNavigator.module.css` 0 处强制声明；插件已有 `body[data-dshst-*]` + 原生 `data-index`/ARIA 的更高特异性，删去全部仅靠层叠即可继续覆盖。
  - `conversation.css` 5→0：气泡/代码/顶栏/减弱动态均由稳定属性作用域与后序规则覆盖。
  - `rail.css` 34→0：20 处静态宿主覆盖（隐藏/行高/彩虹/字形/内边距/正文变量等）由既有显式作用域取胜；14 处减弱动态原与悬停/运行态高特异性规则竞争，改为匹配同等特异性并置于来源之后（如 reduced 下 hover SVG、行 `:hover`、ongoing `::before/::after` 均带完整状态），不保留强制标记。
  - `dev.css` 2→0：hover/active 与常态规则本已同特异性，后序 reduced 规则即可覆盖；`settings.css` 原本 0。
- **新增保护**：`scripts/check.mjs` 第 18 条不变量要求全部样式域（含 DEV）无强制声明；`tests/browser/sidebar-smoke.mjs` 在现有真实右键/恢复默认流程后加 CSS cascade probe，断言正常态的宿主覆盖 computed 值、运行态动画名、彩虹 surfaces 实际着色与行高/正文/终端字体特性，再切 `prefers-reduced-motion: reduce` 验证侧栏图标 hover、新会话按钮、活动/普通行、运行态呼吸与扫光全部静止或隐藏。
- **回归结果**：临时保留 `0.5.7` 版本号完成每批 CSS 时，timeline 3张、sidebar 6张均与基线逐像素一致；版本号正式升 alpha 后设置页显示的版本字串自然改变，预览入场与微动画取样帧有少量非布局差异。最终 `node build.mjs` 生产 `client.js` 436609 bytes；`node --check client.js`、`check.mjs` **18/18**、`npm test` **44/44**、两套 Playwright smoke 全过；`git diff --check` 干净。
- **边界/保留**：`body[data-dshst-ui]` 等重复门控仍多。它们同时承担无属性即恢复原生、插件自有节点命名空间和覆盖优先级，不等于无效层叠；本轮不为了字节数做全量嵌套改写或强降特异性。源文件略增（注释/更精确 reduced 选择器），生产 CSS 强制声明减少约1.5KB但净字节略增；收益是可预测性、无障碍的显式回归与后续改样式不再叠加 `!important`。真实 DSH 人工像素基线仍属后续。

## 17. 2026-12-23 晚 · 0.5.8-alpha.0：真实宿主自动验收与插件区域像素回归

- **用户要求**：把“真实宿主验收与像素回归还没形成自动网”做起来；开发中用户指出每次启动全新 DSH 重新登录太费劲，因此方案改为**一套 E 盘固定保留的专用测试 profile**，不再每轮建全新 home 丢弃登录态。
- **入口**：`npm run test:host` = `node build.mjs && node tests/host/real-host-smoke.mjs`；`npm run test:host:update` 显式重录当前宿主环境 golden。二者不并入普通 `npm test`/`test:e2e`，因为需要本机安装的真实桌面宿主。普通单测新增 `tests/png.test.mjs` 3项，最终47/47。
- **专用宿主**：默认 `E:/AI/cache/dsh-sidebar-tuner-host-profile`（`DSH_HOST_PROFILE_DIR` 可覆盖），内含 `harness-home`（DSH_HOME）、`electron-userdata`（登录态/Chromium会话）、`pnpm-store`、稳定 staging `plugin-under-test.tgz`、`smoke-first-run-complete.json`。本轮已创建并引导完成；之后的回归只重启这一套，保留登录/user-data，只清 `localStorage['dsh-sidebar-tuner:state']`。绝不读写用户的 desktop profile。每轮真正启动通常仅一次（首轮引导成功后再启动测量一次）；临时 pack/日志/失败工件在 `E:\AI\cache\temp\dshst-realhost-*`，成功即删、失败保留。
- **真实启动**：用已安装的 `D:\Develop\DSH\DeepSeek Harness.exe`，传自有 `--user-data-dir` 与 loopback `--remote-debugging-port`；必须删除继承的 `ELECTRON_RUN_AS_NODE`，否则 Electron 会被当 Node 报 bad option。Playwright `connectOverCDP` 连接到真实 `dsh-app://app` renderer；实际是 Electron + desktop-host + webserver + profile 插件，不是静态 HTML fixture。
- **防测旧包**：旧尝试 pnpm `add tgz --force` 在同版本号重建时仍可能复用旧内容；最终每轮先 `pnpm remove dsh-sidebar-tuner` 再 `add` 新的 staging tgz，并断言安装后的 `client.js` SHA-256 等于仓库当前构建。一次红色故障注入也因此先被安装哈希断言发现，修复重装后才进入像素比较。
- **真实断言**：`electron-userdata` 复用后视口稳定1280×822 CSS @1.5x；真实 rail `data-dshst-ready=1`、40px宽、位于视口内、body带skin/timeline位置、slot条目与齿轮来自插件；实际点击齿轮进入 DSH 原生设置壳内的 sidebar-tuner 页（标题/0.5.8-alpha.0副标题）；实际点「悬浮条」radio 后持久化 `railStyle=floating`，`backdrop-filter:none`且有elevation shadow；`page.emulateMedia({colorScheme:'dark'})` 会驱动真实宿主 `data-ds-dark-theme` 和rail token变化；真实鼠标悬停齿轮SVG有transform，模拟 reduced-motion 后 transform/时长/animation均清零。插件相关 pageerror/console error 断言为空；观测到2条非插件host console error仅提示计数不用于失败。
- **截图**：原生设置打开时 Playwright screenshot wrapper 等字体/动画会卡住；改用真实页面的 CDP `Page.captureScreenshot`（`fromSurface:true`）直接取合成帧，截图前鼠标移到中性点。像素自研工具 `tests/host/png.mjs` 无新增依赖：zlib解码Chromium RGBA PNG、逐像素RGBA差分、红色热图diff+重编码。
- **四张 golden** 在 `tests/host/baselines/win32-x64-dsh-0.3.0-rc.5-dsf-1.5/`：`01-native-light.png` 480×993、`02-settings-light.png` 864×1062（真实原生设置壳内的 sidebar-tuner 页面区域）、`03-floating-light.png` 480×993、`04-floating-dark.png` 480×993；加 `manifest.json`（hostVersion/build、插件版本、DSF、视口、每图region/RGBA SHA-256）。仅保存插件 rail/设置页面区域，裁掉原生账号/底部身份条，避免个人账号、模型选项等登录相关画面进入公开基线；四PNG合计约170KB。基线按 platform/arch/DSH版本/DSF 分键，其它宿主需在本机显式 `test:host:update` 重录并复核，不跨机混用。
- **证据**：最终正常 `npm run test:host` 多次连续通过，4张逐像素 identical；故障注入把 `--dshst-accent` 暂时改为红色，网以 exit1 报四张差异 2866 / 3069 / 1666 / 1666 px 并于保留临时目录输出 `*-actual.png`/`*-diff.png`（红色标出活动图标）。恢复源码重建后再次全绿，现专用profile装回正常产物、偏好已清除；自建探测目录和故障工件已清理，仅保留固定profile/基线。
- **边界**：真机自动网覆盖初始新会话壳、真实设置宿主、真实本地持久化、light/dark token、悬停/减弱动态；未覆盖也不冒充：真实多轮会话的“清透星轨”TurnNavigator预览/滚动/焦点、长历史/流式输出、真实拖拽手感、真实计费卡片高度、屏幕阅读器。时间线/主会话/拖拽等继续由 `tests/browser/*` fixture smoke 做行为回归；真实登录账号内容不做截图基线，后续若要覆盖上述真实数据场景应另建专用会话fixture并保持同样的隐私裁剪。

## 18. 2026-12-23 深夜 · 0.5.8-alpha.0：侧栏 P2 交互小债收口

- **用户分工**：真实会话数据场景由用户自己做；性能基线0.5.9做；本轮做侧栏剩余P2交互小债，完成后把alpha装回本机 desktop profile供用户手动测试。生产版本仍0.5.8-alpha.0（未发布）；此范围不改设置页显示版本，真实宿主四golden应保持逐像素一致。
- **统一请求总线**：`src/picker-controls.js` 新增 `dshstCreatePickerRequestBus()`（构建PARTS在rail-overlays前）。内部一个 `pending Map(kind→request)` + 一个 `listeners Set`；request向现有监听者广播，任何非false返回即清掉该kind pending；若全拒收/抛错/未挂载则按kind排队。subscribe时只把pending交给新订阅者，不重放给已拒收的旧监听者。`rail.js` 删除两套 `dshstPendingWorkspace*` / listener sets，保留 `dshstRequestWorkspacePicker` / `dshstRequestWorkspaceColorPicker` 包装，新增 `dshstSubscribeWorkspaceRequests(listener(kind,request))`；`rail-overlays.js` 一个 effect订阅，icon→setWsPicker，color→tip.hide/menu/picker/wsPicker清理→setColorPicker。`plugin.js` 两个原生工作区菜单调用名不变。
- **IconPicker / 焦点**：footer只保留一个 `.dshst-pickerFootBtn` 文案 `picker.restore`（恢复默认），点它仍 `onPick('native')` 清该条目的自定义图标；删除8个语言里的 `picker.useNative`（不再有调用）；顶部原生预览按钮保留。`useDshstRailOverlays` 的菜单焦点效果只负责进入菜单；新增 `anyOpen` 变false时归还触发按钮的effect，因此 menu→picker 期间不抢焦点，picker提交/取消后回到原 rail 按钮。菜单Tab关闭仍保留。
- **ColorPicker**：`dshstColorGridTargetIndex(key,at,length,columns)` 纯函数；Left/Right阅读顺序且末尾不环回，Up/Down±8行且缺行原地，Home首/End尾，其余键null。24枚 `.dshst-swatch` roving tabindex：打开时当前预设聚焦、否则第一枚；全grid单Tab停靠点；onKeyDown只移动焦点并preventDefault，不提前提交；Enter/Space原生click应用，Esc取消；关闭后焦点回rail触发。draft颜色输入、色卡选中/aria-selected与自定义hex行为不变。
- **实际缺陷：pointercancel被覆盖**：原 `rail-surface-view.js` 写 `Object.assign({握把事件}, tipBind(label))`，而 `tipBind` 含 `onPointerCancel:()=>tip.hide()`，后写覆盖了grip的取消→`onGripEnd(event,false)`。真实触摸取消会清pointer capture但预览state留在最后pointermove位置；存储floatingOffset虽不提交，浮轨却停在被丢弃的预览。修复为先 `Object.assign({}, tipBind(label), {握把自身事件})`，grip的 `onPointerCancel:(event)=>{hideTip();grip.onGripEnd(event,false);}` 同时保留tooltip隐藏和回滚。测试中曾先误用 untrusted synthetic dispatch/直接调内部props绕过，最终用CDP `Emulation.setTouchEmulationEnabled`+`Input.dispatchTouchEvent(touchStart/touchMove/touchCancel)`经真实pointer管线复现；修复后取消前后存储均0且浮轨回锚点，mouse拖拽预览/提交/夹紧仍通过，测试结束后关闭touch emulation。
- **测试**：新增 `tests/picker-controls.test.mjs` 4项：总线按kind排队、单次接管不重复通知、拒收/抛错容错、未订阅后重新排队；色卡Right/Left上下行边界/Home/End/部分尾行；非法键/非法索引。`tests/rainbow.test.mjs` VM加载rail.js时先注入picker-controls纯源；`tests/i18n.test.mjs`精确键清单去 `picker.useNative`。`tests/browser/sidebar-smoke.mjs`新增：菜单ArrowDown/ArrowUp上回绕/下回绕/End/Home/Tab关闭；IconPicker footer count=1、文本「恢复默认」、点击native还原并焦点归还；ColorPicker打开首枚焦点、全24项仅1 tabindex0/23个-1、Right/Down/Left/Up/End/Right边界/Home/Left边界、Esc取消焦点归还、重开ArrowRight到橙+Enter提交持久`#f97316`并还焦、重开聚焦当前已选橙、再hex覆盖#12ab34并还焦；悬浮条握把真实触摸preview→pointercancel→不落盘回锚。原测试选择器/行为语义保持。
- **结果**：单测51/51、check18/18、timeline/sidebar fixture smoke全过；最终真实host smoke另跑核对4golden不变。生产client.js **438696 bytes**（本次净增2087，无新依赖）。已备份desktop profile并安装/核对alpha见§19。

## 19. 2026-12-23 本机 alpha 安装（供用户手测）

- 用户在 P2 收口完成后要求把 alpha 装回本机 desktop profile，由用户手动测试。
- 安装前桌面 profile 为 npm 在线 `0.5.7`。先备份 `package.json`、`pnpm-lock.yaml`、`pnpm-workspace.yaml`、`.npmrc`、`node_modules\.modules.yaml` 到 `E:\AI\cache\temp\online-0.5.7-to-link-alpha-0.5.8-20261223-232023`。
- 因 `dsh plugin --profile desktop` 拒绝 Electron 托管 profile，继续使用其底层同一 pnpm：`pnpm --dir C:\Users\Proton\.dsh\profiles\desktop add 'dsh-sidebar-tuner@link:D:/Develop/Repository/dsh-sidebar-tuner' --save-exact --config.minimum-release-age=0`（exit0）。
- 核对：profile dependency = `link:D:/Develop/Repository/dsh-sidebar-tuner`；`node_modules\dsh-sidebar-tuner` 为符号链接指向仓库；installedVersion `0.5.8-alpha.0`，bundle patch `./cordis.patch.yml`，client platform `web`；安装后的 `client.js` **438696 bytes**，SHA-256 `a1ebed7f94000b442798b8e0de59102b8261ef29b04e37f8912a2e4f0842be57` 与仓库当前构建一致。desktop manifest 的原插件 bundle 列表保留完整。
- **未自动重启用户正在使用的 DSH**。运行中的 Electron 仍持有已加载的旧0.5.7前端；用户手测前需完全退出（含托盘）再启动。当前 alpha 只在未发布的 `refactor/0.5.8-css-cascade` 分支，main/npm/Release仍0.5.7。回退可用 npm 已发布的0.5.7或按上述备份恢复。

## 20. 2026-12-23 · 0.5.8 正式版发布

- **用户指令**：手测完成，提交并发布 `0.5.8` 正式版 GitHub Release 与 npm；另明确要求推送 GitHub 时的 changelog 开头写加粗的「修屎山代码」。`CHANGELOG.md` 的 `## 0.5.8 — 2026-12-23` 下与 Release notes 首行均为 `**修屎山代码**`（Release notes 只出现一次）。
- **范围**：0.5.8 是 0.5.7 之后的稳定维护版，外观与正式版0.5.7一致。包含三组工作：① CSS 层叠还债，全部样式域强制声明136→0，补减弱动态/宿主覆盖 computed 回归（§16）；② 真实 Electron 宿主自动验收与4张插件区域像素基线，复用固定专用profile、不碰用户登录态（§17）；③ 侧栏 P2 交互收口，统一请求总线、单「恢复默认」footer、ColorPicker roving tabindex/全键盘/焦点归还，并在补回滚回归时修复 tipBind 覆盖握把 `onPointerCancel` 的真实缺陷（§18）。性能基线仍由用户安排到0.5.9；真实多轮会话数据由用户自测，不进本机自动网。
- **正式化**：`package.json` / `package-lock.json` / `src/plugin.js` / `scripts/check.mjs` / 两套 browser smoke mounted 断言统一 `0.5.8`；`CHANGELOG.md` 的 alpha.0 标题改为 `## 0.5.8 — 2026-12-23`，加正式版汇总与用户指定加粗首句；中英文 README 当前版本、v0.5.8 附件直链、Release页、npm包名、离线包名、旧版升级示例统一0.5.8，更高版本示例改0.5.9；用户可见功能文案同步 ColorPicker 键盘、单 footer、菜单键盘回绕/Tab、握把触摸取消回滚；清理已知限制中“底部双按钮”过时文案。
- **基线重录**：`npm run test:host:update` 在真实专用profile安装正式0.5.8 tgz并重录四图，`manifest.json` pluginVersion `0.5.8`。原生light/floating light/floating dark三图RGBA SHA-256与0.5.7时完全相同（视觉无漂移）；设置页图因可见副标题 `0.5.8` 替换 alpha 字串而更新。随后 `npm run test:host` 正常核验4/4 identical；实际打包验证哈希一致。
- **终检**：生产 `client.js` **438680 bytes**；`node --check client.js`、静态不变量 **18/18**、`npm test` **51/51**、timeline/sidebar 两套 fixture smoke、真实宿主 smoke四图 identical 全部通过；`git diff --check` 干净、新增文档无禁用硬词；`npm pack --dry-run` 11个公开文件（不含 tests/scripts/HANDOFF/凭据）。
- **正式发布产物**：`dsh-sidebar-tuner-0.5.8.tgz`，11个公开文件，packed **201941 bytes** / unpacked **666339 bytes**；SHA-256 `364c5c5ed5cbcd3adb486e92d348a4ca51dfecee39b1968d320b992d08fb4add`；npm shasum `6faf90a4323bbd530c28b2a2aae7a07726be5dce`；integrity `sha512-vO7H5iR2F9QtV4x6wyY5Q5pl25fYVJkZ1AZuCUXooMVYTX5v2nJ7ikApOfiDb277O8V1n3UkRELkbLehDmUyWA==`。
- **发布动作**：release提交从 `refactor/0.5.8-css-cascade` fast-forward 到 `main`，推送 `main` 与附注 tag `v0.5.8`，不改写既有v0.5.7历史；GitHub Release `v0.5.8` 附上述tgz、正式非预发布；npm公共源发布 `dsh-sidebar-tuner@0.5.8` 并核验 latest、integrity、Release资产摘要/URL；发布后本机 desktop profile 由alpha link切回npm在线精确0.5.8并核对安装产物。临时npmrc/tgz/notes目录清理，不提交凭据。

## 21. 2026-12-24 · 0.5.9 正式版：适配 DSH 0.4.0-alpha.1

- **用户要求**：让 sidebar-tuner 适配 DSH 0.4.0-alpha.1，并发布正式版，CHANGELOG 明确写适配 0.4.0 alpha.1。用户最初写“0.5.8.1”，但四段号不是合法 SemVer、不能发布 npm；用户确认改用下一个有效稳定版本 **0.5.9**。原计划 0.5.9 的性能基线顺延到后续版本，本轮不做性能宣称。
- **真实适配结论**：新版 0.4.0-alpha.1 的客户端侧栏/工作区/对话仍保留现有稳定钩子：`sidebar-root`、`panel-list`、`region-area`、`workspace-list`、`scroll-fade`、`foot-area`、`footer-actions`、`settings-area`，`data-row-key=workspace:/session:`、`data-message-bubble`、`data-composer-card`、`md-code-block`、`data-dshst-*` 挂载结果等；模块入口 `exports["./client"]`、`dsh.client.platform=web`、bundle patch 仍有效。真正阻止加载的是旧清单只允许 `<0.4.0-0`。0.4 的侧栏根/工作区行/输入卡片等源码按真实 npm 包逐项对照，未用猜测式重写。
- **清单修复**：`engines.dsh`、`dsh.engines.dsh`、`dsh.compatibility.dsh` 三处一致改为 `>=0.3.0-rc.1 <0.4.0 || >=0.4.0-alpha.1 <0.5.0-0`。SemVer 预发布规则下普通 `<0.5.0-0` 不会接受 `0.4.0-alpha.1`，因此显式双分支；`>=0.4.0-alpha.1` 能覆盖 0.4 alpha/beta/稳定线，但 0.5 预发布仍被拒绝。`engines.node >=20` 不变。`scripts/check.mjs` 原有“包入口声明完整”同时断言三处相等和该精确范围（仍18条）。
- **正式化**：package/lock/plugin/check/两套 browser smoke mounted 断言升 `0.5.9`；生产 `client.js` **438680 bytes**；README 双语当前版本/v0.5.9附件直链/Release/npm示例/离线包名/升级示例同步，更高示例改0.5.10；README 环境要求从“只0.3.x，0.4未验证”改为真实兼容 `0.3.x 与 0.4.0-alpha.1` 并贴出新范围；`docs/REQUIREMENTS.md` NFR-7 记载从0.5.9适配0.4.0-alpha.1。行为/样式/设置无改动，沿用0.5.8交互闭环。
- **官方新宿主验证环境**：从 npm 官方 registry 获取 `@deepseek-ai/dsh@0.4.0-alpha.1`（Node CLI，包目录隔离安装到 E 盘，后移到 `E:\AI\cache\dsh-runtimes\dsh-0.4.0-alpha.1`，`lib/bin.js --version` 返回0.4.0-alpha.1）。本机实际桌面 Electron 仍是0.3.0-rc.5，未替换用户桌面安装；新宿主用官方 web profile 实际运行验证。专用 web home `E:\AI\cache\dsh-sidebar-tuner-web-host-profile-0.4.0-alpha.1` 只归测试，CLI 安装当前 tgz 接受范围；初次搬移 home 导致 pnpm virtual-store 绝对路径不匹配，清掉该专用 home 重新初始化解决，不涉及用户profile/凭据。
- **新增真实宿主网**：`tests/host/dsh040-web-smoke.mjs`，npm scripts `test:host:web`（build+verify）与 `test:host:web:update`（显式重录）。默认读上述官方 bin；`DSH_040_CLI`、`DSH_040_HOME`、`DSH_040_CHROME`、`DSH_040_TMP` 可覆盖。每轮 pack 当前包，先官方 CLI `plugin --profile web remove` 再 `add staged --save-exact`（防旧包），断言 manifest bundle、版本、exports["./client"]、安装 client SHA256 == repo。启动 `node bin web --no-open --host 127.0.0.1 --port free` 真实服务器和desktop-host web profile，用真实 Chrome159/Playwright打开 stdout 打印的带token本地回环URL（不输出token）；不借用或写入用户浏览器profile。访客首次“预览版说明/开始使用”原生提示自动关闭，不提供登录/API key；必须等待提示挂载后再关，避免过早 count=0 竞态让 app inert。
- **新宿主自动断言**：rail ready、宽40、视口内；bridge parts/info log mounted `0.5.9 slots=true`；真实点击自绘 rail 的“插件”后原生侧栏切到插件页，再点“对话”回首页（延迟layout服务可用）；0.4 原生工作区右键真实出现插件贡献“更改文件夹图标/更改文件夹颜色”，点击图标项打开≥300项共享选择器；rail右键菜单与方向键可用；齿轮打开原生设置页内标题/版本副标题；点击悬浮条radio后localStorage持久并无backdrop-filter且有真实elevation；真实host dark token切换；真实hover glyph transform非none、reduced后transform none/duration0s/animation none。插件相关 pageerror/console.error为空，宿主自身初始404/信息日志单独计数。
- **0.4像素基线**：`tests/host/baselines/win32-x64-dsh-0.4.0-alpha.1-web-chrome159-dsf-1/`，4张 + manifest(key/hostVersion/Chrome版本/pluginVersion0.5.9/viewport1280x822@1x/zh-CN/RGBA哈希)：`01-native-light.png`320×680、`02-settings-light.png`580×744、`03-floating-light.png`320×680、`04-floating-dark.png`320×680。沿用插件区域裁剪，排除原生账号/底部身份区；`DSH_040_UPDATE`/`--update` 仅在确认后重录。Chrome major纳入baseline key/manifest。
- **旧宿主保护**：本机 Electron0.3.0-rc.5仍用 `npm run test:host` 专用profile回归；四张基线仅设置页显示版本0.5.8→0.5.9导致settings图更新，其余native/floating light/dark的RGBA哈希保持，四图逐像素通过。真机旧桌面很快需关闭重开才能看到npm新版。
- **终检**：`node --check client.js`、check **18/18**、单测 **51/51**、timeline/sidebar两套fixture smoke、Electron0.3四图、DSH0.4.0-alpha.1 web四图全部通过；生产client438680bytes；还须发布前 `git diff --check`/文档禁词检查。官方新宿主网与旧宿主网均无新增npm运行依赖（测试用 playwright-core 原 devDependency）。
- **正式发布产物**：`dsh-sidebar-tuner-0.5.9.tgz`，11公开文件，packed **202967 bytes** / unpacked **669141 bytes**；SHA-256 `c2daaa992e20bce0e54b04d3ad639c554f2fa538471ff79ac082617a08b732c8`；npm shasum `6904f39c39d50ec2385dfbeea8dd24603ae25ca9`；integrity `sha512-3Rd7XcZhPum391tMsro+kv93lo4aYreh9WIHGcJ8AXqsX4hknzWREaZxPngfxfMzy9uJQk4smm/MP88F3D3pzA==`。临时发布目录 `E:\AI\cache\temp\npm-publish-0.5.9-20261224-222206` 含凭据，发布后整目录删除。
- **发布动作**：release提交从 `fix/0.5.8.1-dsh-0.4.0-alpha.1` 快进并入 main，推送分支/main、创建并推送附注标签 `v0.5.9`；GitHub Release v0.5.9 附tgz、正文来自CHANGELOG顶部并明确适配 DSH 0.4.0-alpha.1；npm公共源发布 `dsh-sidebar-tuner@0.5.9`、核验 latest/integrity/资产摘要；发布后把本机 desktop profile 从link切回 npm 在线精确0.5.9并核对 installed client 哈希。main/tag之前0.5.8保持历史。

## 22. 2026-12-25 · 0.5.10 正式版：Quiet Instrument 对话底部控件

- **输入来源与目标**：另一工作时段在 `feat/0.5.10-alpha.0-composer-controls` 推送了 alpha.0 的两个提交（`d0ab5a3` 新增 Quiet Instrument、`204b789` 统一左侧命令与权限工具）；本机先拉取并切到该跟踪分支，随后用户要求发布 0.5.10 正式版 release + npm。正式化仍在该分支提交，再快进并入 main、推 main/tag。未把 alpha.0 发布到 npm。
- **正式化改动**：package/lock/plugin/check/两套 mounted 断言从 `0.5.10-alpha.0` 升 `0.5.10`；CHANGELOG 新增0.5.10正式条目，alpha条目保留为实验里程碑；README双语补全 Quiet Instrument 功能/边界、总开关停用说明、当前版本/直链/npm示例并改更高版本示例0.5.11；package description 加入 Quiet Instrument；HANDOFF 路线图把正式0.5.10标为视觉版、性能优化顺延0.5.11。
- **关键真实修复（不可回退）**：alpha.0 在浏览器 mock 上通过，但真实 DSH 0.4.0-alpha.1 的模型按钮是 `> span.triggerIcon(> svg) + span.triggerLabel + 可选团队图标(span含svg) + span.triggerCaption + 直接 chevron svg`；alpha 选择器把首 span 当模型名、第二个 span 当推理文字，导致真实页面把模型标签染成小号强调色并当作推理伴随文字，嵌套星标也没命中 hover。正式版 `composer.css` 用 `:first-of-type:has(> svg)` 区分真实结构，同时保留旧夹具 `label包装span + effort span +直接星标` 形状：主标签只施加主墨色/500字重；只有真实第三层以后且不含 svg 的可选文本 caption 和旧夹具第二 span 受小号柔和强调色/圆点/6px内距；团队图标 svg 包裹被排除；真实嵌套星标和旧直接星标都着色/可旋转。不依赖哈希类名。
- **测试增强**：`tests/browser/sidebar-fixture.html` 增加离屏的 DSH0.4形状 mock（icon wrapper、label wrapper、team icon、effort caption、chevron），不参与拥挤的固定宽度工具条布局；`sidebar-smoke.mjs` 断言现代标签主墨/字重/无推理点、嵌套星标 accent、团队图标不被 padding/opacity/dot 误伤、caption 10.5px/500/0.84/6px/dot；保留旧形状断言。team switch thumb 在首次样式后会滑150ms，正式 smoke 先 `waitForFunction` 等最终 matrix16px 再采样，修复alpha偶发失败（曾读到14.9818px）；不是放宽产品动效。真实宿主网 `dsh040-web-smoke.mjs` 增加真实 composer computed断言（权限/加号同墨同纸底、模型标签主墨/500/20px、嵌套星标 accent/transition、按钮4px gap/flex:none、32px发送、300px菜单16px圆角纯色6px内距）并输出 composer 验收行。
- **验证终值**：生产 `client.js` **466108 bytes**；check **19/19**、unit **51/51**、timeline/sidebar两套 fixture smoke通过；实际 Electron0.3.0-rc.5四图identical（native RGBA与0.5.9相同；settings随版本字串更新；与旧基线比floating light/dark仅1/2像素、最大delta1，重录后多次稳定）；官方DSH0.4.0-alpha.1 web真实Chrome159四图identical（native/floating三图hash与0.5.9相同，settings随版本字串），真实0.4 composer实测通过。无新增运行时依赖；测试仍devDependencies playwright-core/react。
- **正式产物**：`dsh-sidebar-tuner-0.5.10.tgz`，11公开文件，packed **211630 bytes** / unpacked **710999 bytes**；SHA-256 `0b789377899bbc3945dec0fdfbfbcdf6735efff64796094c6cf9b5e9e3f5b627`；npm shasum `ff9938276794e2fec23e70401f57795f819f7f8a`；integrity `sha512-iGvcyyyXKsodWvKMWtk46yEywCBvtdUhqjLaHm4CWjAD7PrQ/g6pN9NJQ9pfOaxQfWM4lYItSuLbjzi+5pEcxA==`。临时发布目录 `E:\AI\cache\temp\npm-publish-0.5.10-20261225-201141` 含临时npmrc，发布后整目录删除；不输出token。
- **发布动作**：release提交 → 推 `feat/0.5.10-alpha.0-composer-controls` → main fast-forward → push main → annotated tag `v0.5.10` → GitHub Release latest正式非预发布、notes取自CHANGELOG顶部、附tgz且摘要核验 → npm public publish tag latest，待可读后核验integrity/shasum/fileCount/unpackedSize → 本机 desktop profile备份后 `pnpm add dsh-sidebar-tuner@0.5.10 --save-exact --config.minimum-release-age=0`，核对installed版本、精确依赖、client SHA256==仓库。npm PUT 202后同步可能需几分钟，轮询属正常。

## 23. 2026-12-26 · 0.5.11 正式版：响应社区 issue #3，深色列表行去卡片化

- **社区调查**：用户要求查社区反馈后，公开检索显示有机讨论稀少：GitHub repo5 stars（含作者）、0 forks、Discussions关闭；npm近30日5375下载/近7日2252/download包括自动流量；第三方页面多为目录镜像或自荐收录（awesome-dsh-plugin PR15930由作者提交、已合并无独立review；多个目录版本陈旧）。唯一明确真实用户反馈是 `jeromekai` 在2026-12-25 11:14+08提交的 [issue #3](https://github.com/tangolee/dsh-sidebar-tuner/issues/3)「系统调深色模式后，样式太难看了，期望调整下」，正文截图、无版本/设置说明、open。截图时间早于0.5.10-alpha首提交，不是Quiet Instrument引起；图中近黑侧栏的工作区/选中会话行呈明显圆角亮边与阴影块。PR#1是外部误提交后自行关闭，不是未解决缺陷。
- **设计判断**：`0.5.5` 的行静止/悬停 elevation 对明暗共用近黑投影+白色inset高光；暗底上投影像素几乎消失，白色顶缘显著，造成逐行卡片轮廓。建议优先只做暗色去行卡片化，不一次改彩虹色板/悬浮条/全局opacity以免干扰实测。用户问建议后要求“做一版我实测一下”，因此走本地alpha候选而非直接发版。
- **alpha实测**：新建 `feat/0.5.11-alpha.0-dark-sidebar`，版本 `0.5.11-alpha.0`；只在 `rail.css` 行elevation后加 `body[data-ds-dark-theme]` 深色规则清除workspace/selected session静止及三种hover的 box-shadow/translate；亮色/悬浮条外观/新建会话钮/暗色彩虹/呼吸扫光/Quiet Instrument保持。构建467687bytes，全套测试通过，真实旧/新宿主dark goldens随之改变且light三图hash保持。备份在线0.5.10后pnpm链接desktop profile到本repo，用户实机测试后明确回复“可以了，发布一下新版，然后changelog引用一下issue”。
- **正式化**：版本/锁/plugin/rail.css注释/check/两套mounted断言→`0.5.11`；生产 `client.js` **467663 bytes**（短版本字串在bundle内联多次）。package description和README双语补深色平铺行功能/保留范围/版本/直链/npm示例；CHANGELOG正式条目开头引用issue #3、叙述反馈/原因/深色专用调整/保留/验证，alpha条目改为历史里程碑。HANDOFF路线图0.5.11正式、后续0.5.12性能及其他规划。
- **验证终值**：check19/19、unit51/51、timeline/sidebar fixture smoke通过（sidebar新增dark rows computed回归）；Electron0.3.0-rc.5与官方DSH0.4.0-alpha.1 web两真实宿主四图全部identical。与0.5.10比两套native light/floating light RGBA保持；仅settings版本图与floating dark正常更新，最终RGBA哈希：Electron native31ac10f4…/settings15b077e4…/floating light bf4c23c6…/dark e9ee4625…；web native554f788e…/settings92e65eb8…/floating light208d591d…/dark4a923b4f…。manifest pluginVersion均0.5.11。文档禁词检查新增0、git diff --check通过。
- **正式产物**：`dsh-sidebar-tuner-0.5.11.tgz`，11公开文件，packed **213854 bytes** / unpacked **718370 bytes**；SHA256 `e273a02a8dc589473f47948d7ee82d0cff1c4c5d2b30854bb44fda47956b9ddf`；npm shasum `7e94558331601bd16a66f06f0300da983d9b6d96`；integrity `sha512-BhOzIwcqwgwUUopF3gGsRwWa7A3DH4demGC73qWWc5H2+ZchwfFk7QIv3a1phBw2doMALEKOsKbQ8BnGLtbzhA==`。临时发布目录 `E:\AI\cache\temp\npm-publish-0.5.11-20261226-175856` 含临时npmrc，发布后整目录删除。
- **发布动作**：本地候选提交到新分支`feat/0.5.11-alpha.0-dark-sidebar`并推送，切main fast-forward、push main、annotated tag `v0.5.11`并推送；GitHub Release v0.5.11 latest正式非预发布、notes来自CHANGELOG顶部含issue链接、附tgz摘要核验；npm publish public latest，轮询可读后核对integrity/shasum/fileCount/unpackedSize；desktop profile从link切回npm在线精确0.5.11并核对哈希。issue #3交作者验证前不擅自关闭；发布说明已引用它。

## 24. 2026-12-27 · 0.5.12 正式版：适配 DSH 0.4.0-rc.1 + 悬浮条折叠锚点/拖动上限修复

- **需求链**：用户先要求检查 RC1 适配，实测基础面全通过；随后要求正式适配、仔细过代码并测试、提交 GitHub Release/npm，且在 CHANGELOG 写明适配版本范围。实现期间用户发来实机截图反馈折叠态悬浮条贴边且上拖无限位，立即暂停发布先修该RC1真实缺陷，再完整回归发布。
- **范围结论**：三处 `engines.dsh` / `dsh.engines.dsh` / `dsh.compatibility.dsh` 仍为 `>=0.3.0-rc.1 <0.4.0 || >=0.4.0-alpha.1 <0.5.0-0`，`engines.node >=20`。该范围已包含 0.4.0-rc.1 及后续0.4预发布/稳定，不改边界、不申请豁免。正式CHANGELOG在首条明确写出范围与实测宿主；README双语更新当前0.5.12、RC1已实测说明、直链/npm示例，保留0.5.11功能沿革文字。
- **RC1 bug完全根因与修复**：真实 Electron RC1探针显示展开悬浮条 {x8,y140,w40,h166}, root280宽, scroll {x8,y140,w264,h606}, foot top746；点击原生“收起侧边栏”后 root/scroll立即变0宽，rail被置 {x0,y52,w40,h207}, inline left0/top52，floatingOffset0，虽还能下拖到y531却上界变成52而非140。原因：geometry通过bridge异步rAF更新的 `data-dshst-part=sidebar-collapsed` 判折叠，在RC1收起动画首拍读到过渡零宽矩形且part尚未刷新，误走展开测量分支，用0/52/770覆盖expanded geom。修复 `src/rail-geometry.js`：新增纯 `dshstRailHasLocalClass(classes,name)` 识别哈希class最后一段；geometry同步检查 `root.classList` 中 `collapsed`，保留旧part OR兼容。折叠开始即冻结expanded geom与anchor，不写回过渡矩形。无数据迁移；之前保存越界offset仍由effectiveOffset夹回。修复后真实桌面实测折叠保留左8/上140锚点，+72px下拖预览/提交正常，再拖向窗口顶部预览夹回140且不提前落盘，松手提交floatingOffset0并回锚点，展开正常。
- **其他适配审查**：RC1实际桌面已由自动升级为0.4.0-rc.1，build ffc697be…；真实Electron smoke按实际版本生成新目录 `tests/host/baselines/win32-x64-dsh-0.4.0-rc.1-dsf-1.5/`，旧0.3基线保留原样。官方runtime隔离装 `E:\AI\cache\dsh-runtimes\dsh-0.4.0-rc.1`；web smoke默认runtime/EXPECTED/HOME切RC1（alpha.1可env回放）。审计alpha.1→rc.1：Sidebar滚动移交/quietBars移除不影响；InputBar `.model`/`.attachments`是display:contents，Quiet Instrument real computed通过；Workspace仅搜索抽组件，project/session不变；TurnNavigator TSX不变CSS仅重置槽宽度变量；CodeBlock保留md-code-block；Menu仅焦点返回。无其他生产改动。
- **测试网完善**：`rail-geometry.test.mjs`新增同步class检测用例，unit由51→52；`sidebar-smoke`新增折叠悬浮条x>0且x/y保持展开锚点；`real-host-smoke`新增真实原生RC1折叠按钮→悬浮条实际指针下拖→上拖到顶夹回anchor→预览不提前持久化→松手归零→原生展开恢复的整链断言；两个host smoke的 packPlugin 都加bundled npm-cli回退，直接node运行无需npm_execpath。宿主日志仍有非插件informational console记录，插件相关error为空。
- **终检**：生产 `client.js` **468430 bytes**（在无生产改动候选467663基础上新增折叠修复与断言相关bundle）。check19/19、unit52/52、timeline/sidebar fixture smoke通过；真实Electron Desktop RC1四图identical且折叠拖动断言通过；官方runtime RC1 web四图identical；alpha.1 web兼容回归四图identical（direct node执行也通过）。与升级前视觉比仅settings版本字串变化；dark row等0.5.11功能保持。
- **正式产物**：`dsh-sidebar-tuner-0.5.12.tgz`，11公开文件，packed **216482 bytes** / unpacked **726451 bytes**；SHA256 `3e534b95651f0b91f29d9f0a1369eaf2245466985b8f48a98950486ae8cca8e2`；npm shasum `3515409aaa150904630c232fc3cd132427b2c6eb`；integrity `sha512-17yj/+2WivtNjnTa52nj66v/yq/0Zfg2BUvjMD5NxNKHpE453kmRCbL/0uAoGvwHWzLnLXN486AB5IUyEqfTeA==`。临时发布目录 `E:\AI\cache\temp\npm-publish-0.5.12-20261227-114506`含临时npmrc，发布后删除。
- **发布动作**：分支 `feat/0.5.12-alpha.0-dsh-0.4.0-rc.1` 提交并推送→main快进推送→附注tag `v0.5.12`→GitHub Release v0.5.12 latest正式，notes来自正式CHANGELOG含适配范围/RC1修复，附件摘要核验→npm public latest发布核验integrity/shasum/fileCount/unpacked→desktop profile备份后从link/当前版本切npm在线精确0.5.12并核对installed client哈希。本机桌面已是RC1，最终切换后可直接重开验证。
