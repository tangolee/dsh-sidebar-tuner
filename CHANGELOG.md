# Changelog

## 0.5.16 — 2027-01-01

`0.5.16` 是结构治理版本：源码从逐 part 拼接迁移为真实 ESM + esbuild，宿主侧契约收敛到单一登记表，并新增 ESLint 与 TypeScript checkJs 门禁。运行时行为、界面与「新岁星火」限时彩蛋保持兼容；本版不包含 Lucide 升级。

### 模块边界：真实 ESM + esbuild 打包

- **真实 ES modules**：`src/*.js` 改为静态 `import` / `export`；`plugin.js` 是唯一入口并导出 `inject` / `apply`。从 `rail.js` / `plugin.js` 拆出 `rail-shared.js`、`settings-opener.js`、`workspace-requests.js`、`meta.js`、`dev-hooks.js`、`element.js`；`h` 统一从 `element.js` 导入，`rail.js` / `settings.js` 中重复的 `var h` 已删除；slots 与宿主上下文改为显式 getter/setter（`dshstGetSlots` / `dshstSetSlots`、`dshstSetHostCtx`）；DEV 调试/热重载入口通过 `dshstDevHooks` 注册表注入，生产代码不再引用未声明的 dev 全局。原 `store↔plugin`、`rail↔rail-host`、`rail↔rail-overlays`、`rail↔surface-view`、`rail↔timeline`、`settings↔plugin` 等依赖环由真实模块图消除。
- **esbuild 打包**：`build.mjs` 改用 esbuild 0.28.2：从 `plugin.js`（或 DEV 虚拟入口，副作用导入 `dev.js`）打包为可读 IIFE（`globalName: __dshstEntry`），再包进 `window.__ModuleLoader__.load` 的 `factory(require)`，工厂提供 `React` / `ReactDOM` / 内联 `DSHST_CSS`。source map 逐行映射回全部 `src/*.js` 模块（已按包装前缀调整行偏移），并保留原子写入与 `--watch` / `--dev`。旧的 `scripts/parts-manifest.mjs`、`scripts/module-graph.mjs` 作用域校验与逐 part IIFE 拼接退役；依赖由静态 import / export 与 esbuild 保证，缺失导出或不存在的本地导入会直接构建失败。`scripts/source-parts.mjs` 只保留文件清单供宿主契约审计与门禁核对（`check.mjs` 校验其与 `src/*.js` 一致）。
- **单测与覆盖率迁移**：新增 `tests/helpers/vm-modules.mjs`，用 Node `vm.SourceTextModule` 在沙箱中加载真实 ESM（可按 specifier 注入 SyntheticModule 依赖 stub，store / rainbow 用例保持隔离），模块 identifier 仍为 `src/<file>.js`。`npm test` 与 `npm run coverage` 带 `--experimental-vm-modules --no-warnings`；覆盖率脚本跳过 import / re-export 行，仍使用 inspector 精确范围。退役 7 项 module-graph 旧测试后共 **70** 项单测。

### 宿主契约单点化

- **单一宿主契约 `src/host-contract.js`**：集中登记槽名（`sidebar.panellist` / `shell.overlay` / `settings.section` / `settings.section.icon` / `contextMenu.icon`）、可选服务（`layout` / `locale` / `contextMenus`，仅 `slots` 必需）、插件注册 id 与顺序、设置入口与旧账号菜单回退、DOM 选择器（侧栏槽、设置对话框与触发按钮、菜单、工作区行、`data-sidebar-drawer`、`centerCol`）、workspace 树行键与文件夹类正则、本地 CSS-module 类名映射、旧宿主 0.4 冲突标记、CSS 侧 22 个宿主 data 属性 / 7 个 ARIA 钩子 / 28 个宿主 CSS 变量 / 2 个类钩子、宿主版本矩阵（0.3.x 与 0.4.x 的已验证探针及设置入口/呈现回退链）与内核基线（Electron 44.11.5；`:has()` 需 Chromium 105、`color-mix()` 需 111，基线 111）。
- **全部消费方改用契约**：`bridge.js`、`i18n.js`、`rail.js`、`rail-host.js`、`rail-shared.js`、`rail-actions.js`、`settings-opener.js`、`plugin.js` 读取 `DSHST_HOST` 字段，不再各自复制宿主字面量；`dshstOpenSettings` 的 R-4 文本回退（精确 `sidebar-tuner` 后 `/sidebar-tuner/i`）作为 `section-name-fallback` 策略登记进契约，适用 0.3.x / 0.4.x 并保留在精确 id 匹配之后。
- **宿主契约审计 `scripts/host-contract-audit.mjs`**：校验契约深度冻结、`engineRange` 与 `package.json engines.dsh` 一致、回退 id 可解析、Chromium 下限覆盖全部 CSS 特性；扫描生产 CSS，拒绝未登记的宿主 data / ARIA / 变量 / 类钩子，并要求登记的每一项都真实被使用（双向无漂移）；按 ESM 语法扫描全部 JS 源文件字符串字面量，拒绝重复的宿主选择器、槽名、服务名、插件 id、旧宿主标记与 `data-slot` / `data-row-key` 等字面量。`scripts/check.mjs` 第 28 条断言调用该审计；新增 4 项宿主契约 / 审计失败模式单测。
- **文档**：双语 README 与 `docs/HANDOFF.md` 更新为 ESM / esbuild / SourceTextModule 说明；`docs/HANDOFF-NEXT-20270101.md` 清理残留的本机路径（改为占位符）。

### 工程化：ESLint 与 TypeScript checkJs 门禁

- **ESLint 10 flat config**：新增 `eslint.config.js`（`@eslint/js` recommended + `globals`；`src` 使用浏览器 globals 并声明工厂注入的 `React` / `ReactDOM` / `DSHST_CSS`；scripts / tests / build / index 使用 Node globals；`tests/browser` 与 `tests/host` 同时启用 Node + 浏览器 globals 以覆盖 `page.evaluate` 回调；空 `catch` 通过 `allowEmptyCatch` 放行）。首轮清理 26 项问题：移除未使用变量 / 绑定（`import-lucide.mjs` 的 `consumed`、`rail-overlays-view.js` 未用 `item`、测试未用 `contract` / `basename` 导入）、无意义初始化赋值（`newyear` 的 `color`、`plugin` 的 `service`、`store` 的 `hadStoredState` 改为无初值声明）、正则双空格改写为 `{2}`、删除失效的 eslint-disable 注释。`npm run lint` 0 错误。
- **TypeScript 7 `allowJs` + `checkJs`**：新增 `tsconfig.json`（`noEmit`、`skipLibCheck`、ES2022 + DOM、Bundler 解析、非 strict）与 `types/dsh-globals.d.ts`（用 `@types/react` / `@types/react-dom` 声明注入的 `React` / `ReactDOM`，声明 `DSHST_CSS: string` 与 `window.__dshstDevPanelState`）。构建工厂注入的样式常量由 `CSS` 改名为 `DSHST_CSS`，避免与 DOM 的 `CSS` 全局冲突。等价类型修复：`dshstLog(...args)` 用剩余参数替代 `arguments`；store 与 picker 订阅返回的 cleanup 从 `() => Set.delete(...)`（返回 boolean）改为块体返回 void，满足 React effect 清理类型；`DSHST_STATE_FIELDS` 增加 JSDoc 记录类型（可选 `clone` / `custom`）；6 处 input 事件 `event.target` 用 JSDoc 收窄为 `HTMLInputElement`。`npm run typecheck` 0 错误。
- **门禁接入**：`package.json` 增加 `lint` / `typecheck` 脚本；`.github/workflows/ci.yml` 与 `release.yml` 在 Static invariants 之后分别执行 `npm run lint`、`npm run typecheck`。开发依赖新增 `eslint@^10.17.0`、`@eslint/js@^10.0.1`、`globals`、`typescript@^7.1.2`、`@types/react@^18.3.33`、`@types/react-dom@^18.3.7`。
- **文档**：双语 README 与 `docs/HANDOFF.md` 补充工具链、配置与文件清单；HANDOFF 的检查命令与结果数字更新。

### 验证（2027-01-01）

- `npm run lint` **0 错误**、`npm run typecheck` **0 错误**、静态门禁 **28/28**、单测 **70/70**、VM 源码覆盖率 **86.4%（2335/2704）** 全部阈值通过（`src/host-contract.js` 163/163=100%，阈值 100%；`src/newyear.js` 100%、`src/picker-controls.js` 100%、`src/i18n.js` 98.1%、`src/store.js` 95.7%、`src/bridge.js` 81.0%、`src/rail-geometry.js` 50.6%、`src/rail.js` 35.9%；总阈值 80%）。
- timeline / sidebar 两套真实 Chrome smoke 通过：设置主对话框触发 + R-4 大小写不敏感 section 回退、旧账号菜单回退、reveal 定时器清零、新岁星火自动播放 / 年度去重 / 重播 / 减弱动态 / 清理等断言全部保留；真实 DSH 0.4.0-rc.2 四图基线按 `0.5.16` 重新录制并通过逐图 identical 验证；`--dev` 构建通过。
- 生产 `client.js` **517375 bytes**、`client.js.map` **538505 bytes**；`--dev` 构建 **539717 bytes**。源码、构建产物、`package.json`、`package-lock.json`、`DSHST_VERSION`、README 双语引用与 CHANGELOG 统一为 `0.5.16`；新岁星火彩蛋、样式、文案与回归完整保留。

## 0.5.15 — 2027-01-01

### 审计整改正式版：状态正确性、生命周期与工程门禁

`0.5.15` 汇聚 0.5.15-alpha.1 至 alpha.12 的审计整改，重点是消除可复现的状态/生命周期缺陷，把验证从人工约定升级为可重复门禁。它是 0.5.14 的稳定性补丁，除一个限时可重播的新年彩蛋外不新增外观主题或常驻交互功能。

- **状态与安全边界**：`dshstSetState` 的 mutator 抛异常时原子回滚，不再提交半改草稿或通知监听者（A-06）；`dshstGetState()` 返回深层冻结只读快照，所有正常写入统一走 `dshstSetState`（A-07）；`icons` / `workspaceIcons` 统一过滤 `__proto__` / `constructor` / `prototype` 等危险键并使用无原型映射（A-11）。
- **发布与清理对称**：body 的 18 个插件属性与 10 个 CSS 变量由 `DSHST_BODY_ATTRS` / `DSHST_BODY_VARS` 冻结登记表同源写入和清理，补齐 `depth` / `card-depth`，旧宿主冲突清理不再漏项（A-05）；bridge 冗余三元清理（A-13）。
- **设置入口与卸载生命周期**：设置入口改为当前宿主固定设置对话框 + 旧账号菜单结构化定位首个 menuitem，移除多语言可见文案正则（A-02）；opener 的 interval / timeout / MutationObserver 在成功、超时、重复打开与卸载时统一取消（A-17、复审 R-2）。旧宿主延迟冲突提示改为可关闭、非阻塞的 `role="alert"` 提示条，不再调用 `window.alert`（A-15）；i18n 预留辅助补语义标注（A-14）。
- **覆盖率成为真实门禁**：新增 `scripts/coverage.mjs`，以 V8 inspector 精确覆盖同进程 VM 单测源码并设分文件/合计阈值；新增 `scripts/coverage-policy.mjs` 明确开发工具要求 Node ≥22.8（运行时 `engines.node >=20` 不变，CI 使用 Node 24），阈值源未采集必须失败（复审 R-1/R-3）。当前口径是 Node 单测实际加载的 7 个 VM 源码文件，合计 **81.8%（2169/2652）**，其中新岁星火策略/hook 116/116=100%，不冒充 React/CSS 全覆盖。
- **真实宿主与打包回归**：新增 DSH Desktop `0.4.0-rc.2` 隔离专用 profile 基线；真实宿主 smoke 兼容 npm 12 `npm pack --json` 的对象形状。当前 rc.2 四图在最终正式版本重新录制并通过，旧宿主/旧版本基线保留为历史。CI 与 Release 工作流加入覆盖率门禁，alpha/beta/rc tag 跳过正式发布 job，正式发布走稳定 tag 与 OIDC Trusted Publisher。
- **限时彩蛋：新岁星火（彩色图标列的一年一次庆祝）**：本机时间 12 月 31 日 20:00 至 1 月 3 日 23:59 的跨年窗口内首次挂载 rail 自动播放一次；彩色图标从上到下依次轻抬、提亮，并从每个彩色图标与金色齿轮位置迸出少量圆点/星形纸屑，旁边出现约两秒的本地化「新年快乐 · 年份」纸签。效果全部是 `pointer-events:none` 的装饰层：无声音、无全屏遮罩、不抢焦点、不阻塞输入、不改会话或偏好；独立键 `dsh-sidebar-tuner:newyear-seen` 按年去重，关闭总开关不播放，`prefers-reduced-motion` 只保留静态纸签。跨年窗口内 rail 右键菜单提供「重看新年星火」重播；星火节点与 timeout 在结束或卸载时清理，全量 8 语言覆盖祝福与重播文案。
- **正式化与文档**：版本/锁/构建/plugin 统一为 `0.5.15`；生产 `client.js` **503575 bytes**。README 双语更新当前版本、Release/npm 安装引用，截图使用 `assets/screenshots/0.5.14/...` 绝对 raw URL，不再携带相对路径旧截图引用（A-16 由新 npm README 快照验证）。复审报告 v1.0 Markdown 与 DOCX 归档到 `docs/audits/`，换机 handoff 私有机器路径改为占位符。
- **验证**：静态门禁 **26/26**、单测 **65/65**、覆盖率全部过阈值（81.8%）、可复现构建、11 文件发布白名单、timeline/sidebar 两套真实 Chrome smoke、真实 DSH 0.4.0-rc.2 四图像素回归全部通过；GitHub Actions 覆盖安装、构建一致、门禁、覆盖率与浏览器 smoke。A-01/A-03/A-04/A-08/A-10 的完整架构/工具链/内核基线与 Lucide 升级不在本补丁，按后续独立阶段推进。

## 0.5.15-alpha.12 — 2026-12-31

### 复审整改：闭合 R-1 / R-2 / R-3

- **R-1 覆盖率开发工具 Node 口径**：新增 `scripts/coverage-policy.mjs`，覆盖率入口在启动 inspector / `node:test isolation:'none'` 前检查 Node 版本；Node < 22.8（含 20.x、21.x、22.0–22.7）直接给出 `coverage requires Node >= 22.8.0` 并以 1 退出，不再静默跑成 0 覆盖率。运行时 `engines.node` 保留 `>=20`，覆盖率仅是开发/CI 工具；新增纯策略单测覆盖 20/21/22.7/22.8/24/26 与非法版本。
- **R-2 设置 opener 卸载清理**：`src/plugin.js` 的 effect cleanup 现在调用 `dshstSettingsOpenCleanup()`，取消仍 pending 的 reveal interval / legacy menu timeout / MutationObserver。浏览器 smoke 用受控 `setInterval` / `setTimeout` / `MutationObserver` 探针验证：先确认 pending opener 占用 1 个 Observer 与 1 个 1000ms 定时器，调用卸载后立即清零，插件 rail 与 style 被移除，等待超过原定时器时间后也无残留回调触发。mounted 日志断言同时区分 `mounted` 与 `unmounted`，并断言测试 teardown 恰好卸载一次。
- **R-3 覆盖率阈值源完备性**：`missingCoverageSources()` 校验 `MIN_LINE_COVERAGE` 的每个 `src/*.js` 都实际出现在 V8 采集结果；任一缺失会点名并置失败，避免测试漏加载/文件名漂移导致该文件阈值被跳过。支持 Map/Set/数组输入并有单测；真实覆盖口径仍只统计 Node 单测实际加载的 VM 源码，不宣称 React/CSS 全覆盖。
- **门禁与验证**：`client.js` **488497 bytes**；静态门禁增至 **25/25**（新增 Node 口径、覆盖率源完备性、卸载 cancel 静态约束）；单测 **60/60**；覆盖率 60 项全过，**2037/2516 = 81.0%**，各文件阈值不回退；timeline / sidebar 两套真实浏览器 smoke 通过。真实 Electron Desktop `0.4.0-rc.2` 四图正常 verify 全部 identical，按本机 DPR 1.5 新增 `tests/host/baselines/win32-x64-dsh-0.4.0-rc.2-dsf-1.5/`（旧机 DSF1 基线保留为历史）。npm 冷却期内使用 `node build.mjs`、`node scripts/check.mjs`、`node --test tests/*.test.mjs`、`node scripts/coverage.mjs`、直接运行浏览器与宿主 smoke，未调用 npm；正式发布与 Trusted Publisher 仍待 2027-01-01 20:00 后处理。

## 0.5.15-alpha.11 — 2026-12-31

`0.5.15-alpha.11` 完成当前真实宿主的基线覆盖（A-18）：在 DSH Desktop / dsh `0.4.0-rc.2` 上初始化并使用专用隔离 profile，新增 `win32-x64-dsh-0.4.0-rc.2-dsf-1` 基线，同时修复真实宿主 smoke 在 npm 12 下解析 `npm pack --json` 的兼容问题。

### 测试基础：DSH 0.4.0-rc.2 真实宿主基线（A-18）

- 专用隔离测试 profile：`E:/AI/cache/dsh-sidebar-tuner-host-profile`（仅测试使用，不读取/不写入用户 desktop profile）。本机真实宿主：`DeepSeek Harness.exe` / `@deepseek-ai/dsh` / `@deepseek-ai/dsh-desktop` 均为 `0.4.0-rc.2`（build `327753d5…`）；视口实测 `1280×820 CSS @1x`，语言 `zh-CN`。
- 首次真实宿主初始化后通过 `npm run test:host:update` 重录当前宿主四张 golden 并生成 `tests/host/baselines/win32-x64-dsh-0.4.0-rc.2-dsf-1/manifest.json`（`pluginVersion: 0.5.15-alpha.11`）：
  - `01-native-light.png` 320×660，RGBA SHA-256 `8f497f0b18602ddc…`
  - `02-settings-light.png` 575×706（含 alpha.11 版本副标题），`c65269b97da70f1d…`
  - `03-floating-light.png` 320×660，`fdefd572d3d69f19…`
  - `04-floating-dark.png` 320×660，`c7b1e189a77e8bb8…`
- 修复 `tests/host/real-host-smoke.mjs` 的 `packPlugin()`：npm 12 的 `npm pack --json` 返回按包名索引的对象而非旧版数组；现在兼容两种形状，并在存在前置日志时从首个 JSON 位置解析，避免误切 `"files":[` 导致 JSON 解析失败。
- 真实宿主 `npm run test:host` 通过（不更新基线）：挂载/设置入口/悬浮条持久化/明暗 token/悬浮条无 backdrop-filter/原生折叠锚点/真实指针下拖与上拖夹紧/减弱动态均通过；四张 baseline 逐像素 identical。首次全新 profile 的 warm 轮曾出现一次折叠态拖拽 preview 未移动，随后 measure 与独立验证轮均通过；已在 DEBUG 探针保留拖拽命中/几何诊断，后续若复现需继续排查该初始化时序。
- 统计：4 张旧基线（plugin 0.5.11 / 0.5.12，宿主最高 0.4.0-rc.1）保留为历史记录，不再视为当前版本通过证据；当前版本改为引用 rc.2 基线。
- 验证：静态门禁 24/24、单测 58/58、`npm run coverage` 全部过阈值（合计 81.0%）、build 产物一致、timeline + sidebar fixture smoke 通过、真实宿主 `test:host` 四图 identical。

## 0.5.15-alpha.10 — 2026-12-31

`0.5.15-alpha.10` 新增真实可复现的 VM 源码覆盖率度量（A-09），不再使用 Node 内置模块覆盖率对 VM 源码的无效/不可复现结论。

### 测试基础：V8 inspector 覆盖率与真实阈值（A-09）

- 新增 `scripts/coverage.mjs` 与 `npm run coverage`：在同进程 `node:test`（`isolation: 'none'`）运行全部单测，使用 `inspector.Session.Profiler.startPreciseCoverage` 捕获带 `filename` 的 `vm.runInContext` 脚本覆盖率，再按原始源码行映射统计真实行覆盖（忽略追加的测试导出代码、空行与注释）。
- 现有 VM 单测（bridge / i18n / picker-controls / rail-geometry / rainbow / store）为 `vm.runInContext` 补 `{ filename: 'src/<file>.js' }`；rainbow 测试先把 `picker-controls.js` 与 `rail.js` 分两次加载，便于分别归属与统计。
- 实测基线（58 个单测通过）：`bridge.js` 77.8%、`i18n.js` 97.6%、`picker-controls.js` 100%、`rail-geometry.js` 50.0%、`rail.js` 26.3%、`store.js` 95.7%，合计 **81.0%**（2037/2516 行）。原审计所称“纯逻辑模块 98.3%–100%”不准确；`rail-geometry.js` 仅纯函数部分被单测，React Hook 与部分分支未覆盖（需要后续补测，而不是虚报）。
- 设置最低阈值防止回退：store 95%、i18n 97%、bridge 77%、picker-controls 100%、rail-geometry 50%、rail 26%、合计 80%；低于阈值或单测失败 `npm run coverage` 退出码为 1。
- 说明：该指标只覆盖 Node 单测实际加载的 VM 源码，不等于全部 18 个源文件、React 组件或 CSS 覆盖率；这些仍由浏览器 smoke / 后续 ESM 化补充。
- 验证：静态门禁 24/24、单测 58/58、`npm run coverage` 58/58 且全部文件/合计过阈值、build 产物一致、timeline + sidebar 浏览器 smoke 通过。

## 0.5.15-alpha.9 — 2026-12-31

`0.5.15-alpha.9` 将旧宿主延迟冲突提示从阻塞式 `window.alert` 改为插件内非阻塞提示条（A-15）。

### 修复：旧宿主冲突提示非阻塞化（A-15）

- `src/plugin.js` 新增 `dshstShowConflictNotice()`：在 `document.body` 插入自包含内联样式的提示条（`id="dshst-conflict-notice"`、`role="alert"`、`aria-live="assertive"`），文案走 `dshstT('ui', 'legacy.alert')`，关闭按钮无障碍标签复用 `picker.close`，不依赖已被移除的插件样式表，也不阻塞宿主/用户操作。
- 延迟 1500ms 检测到旧版标记后改为 `dshstShowConflictNotice(); cleanup();`，移除 `window.alert`；冲突日志继续保留。重复触发会替换旧提示，点击关闭按钮可移除。
- `scripts/check.mjs` 新增第 24 条：生产包不含 `window.alert/confirm`，存在 `role="alert"` 的自包含冲突提示与 i18n 文案。
- `sidebar-smoke` 在末尾注入旧版 `data-dst-ui` 标记触发真实延迟冲突：断言只出现一个 `role="alert"` 提示、文案/关闭标签非空、关闭有效，且样式表、`data-dshst-ui`、`data-dshst-depth`、`data-dshst-card-depth` 均被清理。
- 验证：静态门禁 **24/24**、单测 58/58、build 产物一致、timeline + sidebar 浏览器 smoke 通过。

## 0.5.15-alpha.8 — 2026-12-31

`0.5.15-alpha.8` 重写设置入口的宿主定位与生命周期（A-02、A-17）：不再匹配多语言可见菜单文案，旧账号菜单改为结构化定位第一个 `menuitem`，并为轮询/观察器/超时提供取消与统一清理。

### 修复：设置入口稳定定位与定时器清理（A-02 / A-17）

- 核对 DSH `0.3.0-rc.5` 与当前 `0.4.0-rc.2` 的 `AccountMenu` 源码：`settings` 始终是账号菜单第一项；旧回退改为在可见的非 context-menu、非 model-menu 的 `[role="menu"]` 中点击第一个 `button[role="menuitem"]`，删除 rail.js 中的 8 语言菜单文案正则，旧宿主不再依赖可见文案。
- 保留当前直连设置对话框路径：`[role="dialog"][aria-modal="true"][data-shortcut-modal="settings"]` + 插件自己注册的固定 section 标签 `sidebar-tuner`；若对话框已开但目标项尚未渲染，也会短暂轮询而不是一次失败。
- `dshstOpenSettings()` 现在返回取消函数并维护单一 pending cleanup：重复打开会取消前一次；`setInterval`、旧菜单的 `setTimeout` 与 `MutationObserver` 在成功、超时或卸载/取消时统一 `clearInterval/clearTimeout/disconnect`。
- 浏览器 smoke 新增账号菜单形态测试：菜单项故意使用任意本地化文本，验证插件点击第一项（不是联系项）并最终命中 `sidebar-tuner` section，且轮询 interval 集合清零。
- `scripts/check.mjs` 新增第 23 条：生产非词典源文件（排除 dev 面板）不得出现硬编码 CJK；设置入口的取消句柄存在。
- 说明：当前 rc.2 的 `settings.launcher` / `settings.notice` 单例槽由账号插件占用，直接抢占会覆盖账号菜单/通知，因此本版使用结构性 DOM 路径而不占用这些槽位。
- 验证：静态门禁 **23/23**、单测 58/58、build 产物一致、timeline + sidebar 浏览器 smoke 通过。

## 0.5.15-alpha.7 — 2026-12-31

`0.5.15-alpha.7` 为测试/预留 i18n 辅助补文档标注（A-14），不改变任何翻译、格式化或公开行为。

### 文档：预留 i18n 辅助标注（A-14）

- `src/i18n.js`：`dshstIsZh` 标注 `@internal`（生产界面应使用 `dshstLocaleBase()` 或翻译 key）；`dshstPlural` 标注为 README 已说明的预留公开 helper；`dshstFmtDate` 标注为未来日期标签预留。
- 保留三个函数及现有 i18n 单测，避免破坏未来使用与测试覆盖；本项只补语义标注与 CHANGELOG。
- 验证：静态门禁 22/22、单测 58/58、build 产物一致、timeline + sidebar 浏览器 smoke 通过。

## 0.5.15-alpha.6 — 2026-12-31

`0.5.15-alpha.6` 清理仓库忽略规则与实际跟踪状态的矛盾（A-12）。

### 清理：`.gitignore` 与文档策略（A-12）

- 从 `.gitignore` 移除 `CHANGELOG.md`：该文件是版本化发布记录且已被 git 跟踪，旧忽略规则对已跟踪文件无效但会误导新贡献者与自动生成流程。
- `docs/AUDIT-*.md` 继续作为本地审计草稿忽略，并补注释说明：正式审计/ADR 应放入未被忽略的 `docs/audits/` 入库，不再出现“正式审计被忽略”的歧义。
- `scripts/check.mjs` 新增第 22 条静态不变量：解析 `.gitignore` 有效规则，断言不忽略 `CHANGELOG.md`、保留本地草稿规则、不误忽略 `docs/audits/`。
- 验证：静态门禁 **22/22**、单测 58/58、build 产物一致、timeline + sidebar 浏览器 smoke 通过。

## 0.5.15-alpha.5 — 2026-12-31

`0.5.15-alpha.5` 把 `dshstGetState()` 的只读契约落实为深层冻结快照（A-07），内部所有写回仍通过 `dshstSetState` 的可变草稿完成。

### 加固：状态缓存只读契约（A-07）

- 新增 `dshstDeepFreeze()`，对 sanitize 后的顶层状态、数组（`order` / `hidden` / `fontFeatures`）与嵌套映射（`icons` / `workspaceIcons` / `workspaceColors` / `railColors`）递归 `Object.freeze`。
- `dshstGetState()` 首次加载缓存后冻结，`dshstSetState()` 每次生成新缓存后冻结；JSDoc 明确返回只读快照、写操作必须走 `dshstSetState`。`dshstSetState` 的 mutator 仍拿到可变 `draft`，正常写回不受影响。
- 新增单测：断言顶层与嵌套数组/映射均已冻结，严格模式下直接改顶层字段、push 数组、写 `icons` / `workspaceColors` 均抛 `TypeError`；再次 `dshstSetState` 后新快照仍冻结且值已更新。
- 验证：静态门禁 21/21、单测 58/58、build 产物一致、timeline + sidebar 浏览器 smoke 通过。

## 0.5.15-alpha.4 — 2026-12-31

`0.5.15-alpha.4` 收紧 body 发布/清理的对称性（A-05）：旧宿主冲突手工清理不再漏掉 `data-dshst-depth` 与 `data-dshst-card-depth`。

### 修复：body 发布与清理统一登记（A-05）

- 在 `src/bridge.js` 增加 `DSHST_BODY_ATTRS`（18 个 `data-dshst-*` 属性）与 `DSHST_BODY_VARS`（10 个 `--dshst-*` 变量）两张冻结登记表；`DSHST_SKIN` 改为登记表引用。
- 新增 `dshstClearBodyPublications()`：一次性移除表内全部属性与 CSS 变量，只清理插件自有项（不触碰其它属性）。
- `src/rail-host.js` 与 `src/timeline.js` 的所有 body 写入/移除/样式变量操作改用登记表键；`src/plugin.js` 的手工冲突清理改为调用统一清理函数，补上 `depth` / `card-depth` 两项。
- 新增 bridge 单测：验证登记表数量为 18 属性 + 10 变量、键唯一、包含 `depth/card-depth`，全量写入后调用清理会全部移除且不误删外部属性/变量。
- `scripts/check.mjs` 新增第 21 条静态不变量：登记表计数正确、`plugin.js` 使用统一清理函数、`rail-host.js` / `timeline.js` 不再残留裸 `data-dshst-*` / `--dshst-*` 写入字面量；原时间线清理断言同步改为登记表口径。
- 验证：静态门禁 **21/21**、单测 **57/57**、build 产物一致、timeline + sidebar 浏览器 smoke 通过。

## 0.5.15-alpha.3 — 2026-12-31

`0.5.15-alpha.3` 为图标映射补齐危险键防护（A-11），仅影响被状态清洗器接受的键集合与结果对象原型。

### 加固：两个图标映射统一安全键与无原型结果（A-11）

- `dshstIconMap` 与 `dshstWorkspaceIconMap` 现在都先用 `dshstSafeColorKey(id)` 过滤 `__proto__` / `constructor` / `prototype` 等危险键，再用 `Object.create(null)` 构造结果映射；同时只接受普通记录（数组/非对象回退默认空映射）。
- 保留库白名单校验：`icons` 仍只接受库内 key 或 `'native'`，`workspaceIcons` 仍只接受库内 key。
- 新增单测：对两个字段同时输入带 `__proto__` / `constructor` / `prototype` / 正常键 / `native` 的 JSON 对象，断言危险键全部丢弃、正常键保留、结果映射原型为 `null`，且数组输入回退默认 `{}`。
- 验证：静态门禁 20/20、单测 56/56、build 产物一致、timeline + sidebar 浏览器 smoke 通过。

## 0.5.15-alpha.2 — 2026-12-31

`0.5.15-alpha.2` 清理 `dshstInstallParts` 中无意义的条件分支（A-13），不改变观察器或标记行为。

### 清理：移除冗余三元（A-13）

- `src/bridge.js` 的 `walk(root)` 原先把 `root.matches(SLOT) ? root : root` 赋给 `scope`，两个分支都是 `root`；直接改为 `const scope = root;`，保留 `slot` 命中与 `walk(inner)` 递归逻辑不变。
- 验证：静态门禁 20/20、单测 55/55、build 产物一致、timeline + sidebar 浏览器 smoke 通过。

## 0.5.15-alpha.1 — 2026-12-31

`0.5.15-alpha.1` 启动审计整改 alpha 线。本项修复状态写回的原子性（A-06），并让浏览器 smoke 的挂载版本断言跟随 `package.json`，后续每个 alpha 无需手改测试里的版本字串。

### 修复：mutator 抛异常时原子回滚（A-06）

- `dshstSetState(mutator)` 的 `catch` 不再把改了一半的 `draft` 提交为 `next`；现在记录 `state mutation failed` 日志后直接返回 `prev`，不更新 `dshstStateCache`、不写 `localStorage`、不通知 state listener。
- 新增 `setState: mutator throw rolls back atomically without persist or listeners` 单测：mutator 修改 `listScale` / `order` / `icons` 后抛出，断言返回引用与缓存保持 `prev`，`dsh-sidebar-tuner:state` 持久化内容、`dst-foot-folded` 镜像和 listener 调用次数均不变，且日志已记录。
- 验证：静态门禁 20/20、单测 55/55、build 产物一致、timeline + sidebar 浏览器 smoke 通过。生产 `client.js` 与 `client.js.map` 已同步重建。

## 0.5.14 — 2026-12-29

`0.5.14` 新增两组独立的互动质感三档设置（按钮与会话槽、悬浮卡片），补上拟物会话槽抬头微动效，精简设置页全部说明文案，并整理图标间距、正文与终端、彩虹文件夹跟随开关等设置项逻辑。

### 新增：互动质感三档

- 设置页「互动质感」拆成两个独立三档：**按钮与会话槽**（`surfaceDepth`）和**悬浮卡片**（`cardDepth`），取值均为 `'flat' | 'restrained' | 'tactile'`，默认 **克制**（`restrained`）。旧 alpha 记录若只有 `surfaceDepth`，读取时把该值作为 `cardDepth` 初始值一次；之后两组互不影响。
- `surfaceDepth` 作用范围：主会话区输入按钮（加号/权限/模型/发送）与对话标签、会话树头部按钮、新建会话按钮和工作区/会话行；`cardDepth` 作用范围：主会话区与右侧边栏的悬浮卡片；悬浮条、菜单、弹窗、正文和运行中呼吸/扫光动画不受影响。
- **扁平**：只保留底色、描边和文字颜色变化；所有投影、内高光、位移、缩放与旋转归零，发送键为纯色强调填充。
- **克制**：轻微纸面边缘 + 单层柔影；悬停最多轻抬 1px，不旋转/缩放图标；会话行只做背景 + 1px 内描边 + 极浅阴影，不抬升；暗色保持平铺，不重新引入暗色卡片轮廓。
- **拟物**：保留完整纸键触感——多层高光/内暗边/阴影、悬停上浮与缩放旋转；会话槽增加「抬头」微动效：悬停上浮到 `-2px`（选中态 `-2.5px`），前导文件夹/会话图标同步 `translateY(-1px) scale(1.1) rotate(-6deg)`；暗色拟物槽保留抬头位移但继续不绘制投影/卡片轮廓。
- **悬浮卡片三档（独立设置）**：主会话列与右侧边栏卡片——扁平取消悬浮边距、圆角和投影（恢复贴边直角，原生折叠仍保留 48px 图标列避让）；克制保留 10px/18px 卡片几何，只留 1px 浅边与单层柔影；拟物保留完整多层纸面 elevation。改动卡片档位不会改变按钮/会话槽，反之亦然。
- **设置项逻辑整理**：图标间距从「会话树」移回「图标列」；正文分组更名为「正文与终端」（终端连字归属一致）；彩虹文件夹关闭时「活动会话跟随」开关自动禁用并降权提示；互动质感分成两行独立控件，底部范围说明同步精简。
- **设置页说明文案精简**：8 种语言同步把长段落压成一句“做什么 / 边界”，移除重复的实时保存、实现细节与冗长枚举；页面底部统一保留一句「修改实时生效并自动保存」。
- 宿主按 `body[data-dshst-depth="flat|restrained|tactile"]` 发布，主开关关闭时移除属性；新增独立 `src/styles/depth.css` 加载在 `composer.css` 之后，无 `!important`、无新增动画/滤镜/布局过渡；`prefers-reduced-motion` 保留静态质感但关闭位移/缩放/旋转。
- 验证：静态门禁 **20/20**、单测 **54/54**（新增三档校验/默认/重置边界用例）、timeline + sidebar 浏览器 smoke 通过（三档按钮/卡片/会话槽 computed-style、拟物抬头位移、dark 无投影抬头、减弱动态、设置项归组与依赖禁用回归）。

## 0.5.13 — 2026-12-28

`0.5.13` 为正式版：全仓术语统一为「悬浮条 / floating」，旧持久化字段自动迁移；设置页所有数值滑杆支持双击恢复该项默认值。不新增依赖，DSH 兼容范围保持不变。

### 术语统一：悬浮条

- 用户可见文案、文档、源码注释、CSS 类名/变量与测试统一使用「悬浮条 / floating」；中文设置项由「悬浮风格」改为「悬浮条」。
- 持久化 schema 升到 v3：规范字段为 `railStyle: 'floating'` 与 `floatingOffset`。读取旧版记录时自动识别并迁移旧样式值与偏移字段，规范化后只写新键，用户无需手动重置偏好。
### 设置滑杆双击恢复默认值

- 设置页所有数值滑杆支持**双击恢复该项默认值**：缩放/字距/字重等回到字段初始值，行高回 32px，图标间距回「默认 / 自动」（`railGap: null`），正文行高回原生（`contentLineHeight: 0`）；滑杆补充本地化 `title` / `aria-description` 提示，浏览器 smoke 覆盖普通数值与 Auto/null 特例。

### 验证

- 静态门禁 19/19、单测 53/53（新增旧记录迁移用例）、timeline/sidebar 两套浏览器 smoke 通过。

## 0.5.12 — 2026-12-27

### 适配 DSH 0.4.0-rc.1：真实桌面与官方 web 宿主双验证

`0.5.12` 将 DSH `0.4.0-rc.1` 的兼容性验证正式化，并修复真实桌面实测中发现的悬浮条折叠态几何问题。`0.5.11` 的基础行为已经通过 RC1 双宿主回归；本版新增该实测修复，同时更新兼容声明、真实宿主回归网与文档，不新增依赖。

- **适配版本范围**：`engines.dsh`、`dsh.engines.dsh` 与 `dsh.compatibility.dsh` 均为 **`>=0.3.0-rc.1 <0.4.0 || >=0.4.0-alpha.1 <0.5.0-0`**；`engines.node` 为 **`>=20`**。范围覆盖 0.3.0-rc.1 起的 0.3 预发布/正式线，以及 0.4.0-alpha.1 起的 0.4 alpha、RC、正式与后续 0.4.x；不包含 0.5 的任何预发布版本。该范围本就接受 RC1，无需版本豁免或放宽边界。
- **RC1 桌面实测修复：折叠悬浮条贴边与上拖越界**：真实 RC1 收起侧栏时，宿主先把滚动区缩成零宽；几何 Hook 通过桥接的 `data-dshst-part` 判断折叠，而该属性在下一动画帧才刷新，于是收缩瞬间的 `{left:0, top:52, maxHeight:770}` 覆盖了展开时的锚点。悬浮条折叠后因此贴到最左/最上，并把拖动上界误设为接近窗口顶部。现在 `rail-geometry.js` 直接同步读取宿主原生 class 的本地名 `collapsed`（兼容哈希前缀），折叠动画一开始就冻结展开锚点，不再让过渡矩形污染几何。RC1 真实桌面验证折叠后保持左侧留白与展开锚点，向下拖动正常，从下方拖回顶部时严格夹回展开锚点且预览不提前落盘；展开后恢复原位置。该修复增加 1 项几何单测与真实桌面指针拖动回归，不依赖持久状态迁移。
- **真实桌面宿主**：本机 DSH Desktop 已为 `0.4.0-rc.1`（build `ffc697be…`）。真实 exe + desktop profile + 实际渲染器验收通过：rail ready、Slots/原生设置、悬浮条持久化、native light/dark、hover 与 reduced-motion；新增 RC1 桌面基线 `tests/host/baselines/win32-x64-dsh-0.4.0-rc.1-dsf-1.5/`。原生 light、floating light、floating dark 的 RGBA 哈希与在 Electron `0.3.0-rc.5` 上一致，仅设置页显示新版本字串，升级 RC1 未造成已测桌面视觉回归。
- **官方 npm runtime web 宿主**：隔离安装官方 `@deepseek-ai/dsh@0.4.0-rc.1`，用专用 RC1 web profile 安装当前包并启动真实 `dsh web`。`tests/host/dsh040-web-smoke.mjs` 默认改为 RC1 runtime/期望版本/home，仍可通过 `DSH_040_CLI/EXPECT/HOME` 回归 `0.4.0-alpha.1`；直接运行脚本也补齐了 npm CLI 查找。RC1 下真实 Chrome 验收通过：稳定侧栏桥接节点、layout 面板切换、原生工作区右键两项贡献与共享图标选择器、rail 菜单键盘、原生设置宿主、悬浮条、明暗 token、减弱动态、Quiet Instrument real composer computed 与 300px 模型菜单。四张 RC1 web 基线与 `0.4.0-alpha.1` 的 RGBA 哈希完全相同。
- **RC1 变化核对**：官方包升级指南列到 alpha.3，无独立 rc.1 指南。已核对 alpha.1→rc.1 的客户端变化：Sidebar 滚动管理收进 scrollHandoff（插件不使用已移除的 quietBars）；Workspace 搜索结果拆组件，工作区/会话行结构不变；InputBar 用 `display:contents` 包裹附件/模型槽并增加 `data-composer-session`；TurnNavigator DOM 不变，仅增加槽宽度变量重置；CodeBlock 增加引用注册但保留 `md-code-block`；Menu 仅修焦点返回。未发现与插件选择器、槽或服务冲突，无生产 CSS/JS 修复项。
- **验证**：生产 `client.js` **468430 bytes**。静态门禁 **19/19**、单测 **52/52**、timeline/sidebar 两套 fixture smoke 通过；真实 Electron Desktop RC1（含原生折叠/悬浮条真实指针拖动锚点断言）、官方 npm runtime RC1 web、alpha.1 兼容回归全部逐像素通过。RC1 桌面四图 RGBA 前缀：native `31ac10f4…`、settings `e0d327cc…`、floating light `bf4c23c6…`、floating dark `e9ee4625…`；RC1 web 四图：native `554f788e…`、settings `b06515a4…`、floating light `208d591d…`、floating dark `4a923b4f…`。

## 0.5.12-alpha.0 — 2026-12-27

### 适配 DSH 0.4.0-rc.1：真实桌面与官方 web 宿主双验证

`0.5.12-alpha.0` 是 DSH `0.4.0-rc.1` 的兼容性适配候选，仅进入本机候选版本，尚未发布 npm 或 GitHub Release。`0.5.11` 的正式产物已经通过下述 RC1 验证；本轮没有为兼容性修改生产行为 CSS/JS、新增依赖或扩大版本范围。

- **依赖声明已覆盖 RC1**：npm `@deepseek-ai/dsh` 当前 `next` 指向 `0.4.0-rc.1`。插件现有的 `>=0.3.0-rc.1 <0.4.0 || >=0.4.0-alpha.1 <0.5.0-0` 经 semver 实测接受 `0.4.0-rc.1`，三处清单字段保持一致，无需版本豁免。`engines.node >=20` 未改。
- **真实 Electron Desktop 通过**：本机安装的 DSH Desktop 已为 `0.4.0-rc.1`（build `ffc697be…`）。`npm run test:host` 启动真实桌面 exe，确认 rail ready、Slots/设置页、悬浮条持久化、native light/dark、hover/reduced-motion 全部通过；新基线目录 `tests/host/baselines/win32-x64-dsh-0.4.0-rc.1-dsf-1.5/` 已生成。原生 light/floating light/floating dark 的 RGBA 哈希与本插件在 Electron 0.3.0-rc.5 上的最终基线一致，仅设置页显示新版本字串，说明桌面宿主升级未造成插件区域视觉回归。
- **官方 npm runtime web 宿主通过**：隔离安装官方 `@deepseek-ai/dsh@0.4.0-rc.1`，使用独立 RC1 web profile 安装当前打包插件并启动真实 `dsh web`。`tests/host/dsh040-web-smoke.mjs` 现在默认使用 RC1 runtime、期望版本和专用 home；仍可用 `DSH_040_CLI/EXPECT/HOME` 回归 alpha.1。完整真实 Chrome 验收通过：侧栏桥接节点、layout 面板切换、原生工作区右键两项贡献与共享图标选择器、rail 菜单键盘、原生设置宿主、悬浮条、明暗 token、减弱动态、Quiet Instrument real composer computed 与 300px 模型菜单。四张 RC1 web 基线与 alpha.1 的 RGBA 哈希完全一致（native `554f788e…`、settings `92e65eb8…`、floating light `208d591d…`、floating dark `4a923b4f…`）。
- **RC1 变化核对**：官方 RC1 包内升级指南列到 alpha.3，无独立 rc.1 指南；涉及客户端的主要变化是 SidebarRoot 滚动管理收进 scrollHandoff（插件不依赖已移除的 quietBars）、Workspace 搜索结果拆组件而工作区/会话行不变、InputBar 用 `display:contents` 包裹模型槽并增加 `data-composer-session`、TurnNavigator DOM 未变仅添加槽宽度变量重置、CodeBlock 仅增加引用注册、Menu 仅修正焦点回退。以上或由真实宿主 computed/交互断言覆盖，或明确不属于插件使用面，未发现需要修改生产样式的冲突。
- **实验起点**：`0.5.12-alpha.0` 先作为本机适配候选完成默认测试切换、RC1 桌面/web 基线生成与文档核对，随后正式化为 **0.5.12**；本段保留 alpha 验证记录，安装请使用上方正式版。

## 0.5.11 — 2026-12-26

### 深色模式：侧栏列表行去卡片化

响应社区反馈 [#3 系统调深色模式后，样式太难看了，期望调整下](https://github.com/tangolee/dsh-sidebar-tuner/issues/3)：深色模式下，侧栏工作区行与选中会话行不再带插件绘制的亮边和投影，恢复为干净的平铺列表。`0.5.11-alpha.0` 经本机实装手测确认后正式发布。

- **问题背景**：issue #3 的截图里，近黑背景上每个工作区/选中会话行都有明显的圆角浅边和投影，列表看起来像一张张分立的卡片。该反馈早于 Quiet Instrument，不是对话底部控件的问题。
- **原因**：`0.5.5` 引入的行静止/悬停 elevation 对明暗主题共用同一套近黑投影 + 白色 `inset` 顶边。亮色下这是轻微纸面层次；暗底上黑色投影几乎消失，白色内高光反而沿圆角显形，形成抢眼的轮廓。
- **深色专用调整**：在 `rail.css` 以 `body[data-ds-dark-theme]` 作用域覆盖。深色下工作区行、选中会话行，以及工作区/普通会话/选中会话的 hover 状态不再应用插件绘制的 `box-shadow` 和 `translate`；保留宿主自己的底色、选中背景、间距与 hover wash。深色列表回到平面层次，不再逐行描边。
- **保留不变**：亮色主题的全部 elevation 与微位移保持原样；悬浮条仅沿用同一套更干净的深色列表行，悬浮 rail 本身不改；键盘焦点、拖拽插入指示、运行中会话的呼吸光晕与羽毛扫光、暗色彩虹色板、新建会话按钮与 Quiet Instrument 均未改动。无需新增设置或迁移数据。
- **验证**：生产 `client.js` **467663 bytes**，无新增运行时依赖。静态门禁 **19/19**、单测 **51/51**、两套浏览器 fixture smoke 通过；新增回归覆盖亮色投影保留、暗色工作区/选中会话/三类 hover 均为 `box-shadow:none`、`translate:none`，以及移除深色标记后恢复亮色样式。真实 Electron 0.3.0-rc.5 与官方 DSH 0.4.0-alpha.1 web 四图回归：两套的 native light、floating light RGBA 保持不变，设置页只更新版本字串，floating dark 按预期变为无阴影列表行。候选版本已经用户本机实测确认。

## 0.5.11-alpha.0 — 2026-12-26

### 深色模式：侧栏列表行去卡片化实测

- **反馈来源**：GitHub issue #3（`jeromekai`，2026-12-25）反馈系统切深色后侧栏样式难看，附图为近黑背景上每个工作区/选中会话带明显圆角浅边和投影。帖子早于 Quiet Instrument，不是对话底部控件问题。
- **根因判断**：`0.5.5` 引入的行静止/悬停 elevation 对亮暗主题共用一套近黑投影 + 白色 `inset` 顶边。暗底上黑色投影几乎消失，白色内高光沿圆角显形，形成一格格卡片轮廓；这只是对截图与样式的判断，仍等实测确认具体配置。
- **改动范围（仅深色）**：`rail.css` 新增 `body[data-ds-dark-theme]` 作用域覆盖。深色下工作区行、选中会话行以及工作区/普通会话/选中会话的 hover 状态取消插件绘制的 `box-shadow` 和 `translate`，保留宿主底色、选中背景、间距、键盘焦点、拖拽插入指示与运行中会话的呼吸/扫光层。亮色主题完全保持原样；悬浮条仅沿用同一套无阴影列表行，不修改其悬浮 rail 外观；暗色彩虹色板、Quiet Instrument 与新建会话按钮本版不改。
- **自查**：生产 `client.js` **467687 bytes**；静态门禁 **19/19**、单测 **51/51**、两套 fixture smoke 通过。sidebar smoke 新增亮色 elevation 仍存在、暗色工作区/选中行静止与三类 hover 的 `shadow:none`/`translate:none`、撤销暗色标记后恢复亮色规则。真实 Electron 0.3.0-rc.5 与官方 DSH 0.4.0-alpha.1 web 四图重录：两套的 native light、floating light RGBA 哈希保持，仅设置页版本字串与 floating dark 行外观改变。
- **实验起点**：`0.5.11-alpha.0` 作为本机实测候选完成暗色行去卡片化，用户实装确认后正式化为 **0.5.11**；本段保留 alpha 验证记录，安装请使用上方正式版。

## 0.5.10 — 2026-12-25

### Quiet Instrument：对话底部控件正式版

0.5.10 将 `0.5.10-alpha.0` 的 **Quiet Instrument** 对话底部控件视觉正式发布。它是一层只读样式：不新增脚本、观察器、设置项或运行时依赖，不接管 React 行为，权限/模型/推理/发送仍由 DSH 原生组件负责。启用侧栏管理总开关时自动生效；关闭总开关会一并恢复原生外观。

- **权限与命令成为同一套工具家族**：权限触发器保留宿主语义图标与文字，和加号命令按钮统一为 30px 中性纸面控件——半透明纸底、顶部柔光、11% 细描边、内高光与 1px 轻阴影，图标使用同一柔和主题墨色。hover 染浅主题色并轻抬，按下回弹切浅内凹，键盘焦点共用主题环。权限文案保持次级色，不再与加号割裂。
- **模型与推理更克制**：模型触发器是唯一带主题浅染的胶囊，上 9% / 下 4% 微染、18% 细蓝描边、内高光与单层极浅投影，不使用强外光晕。模型名保持 500 字重、12.5px/20px 行高和 4px 紧凑间距；推理强度作为柔和伴随文字（500 字重、84% 透明度）用圆点分隔，不改推理选项。触发器 `flex:none`，避免窄容器压扁、横向截断或 `High` 的 `g` 下伸部被裁；宿主的窄屏文字/图标显隐规则继续有效。hover 或展开时星标轻转 14° 并微放大、chevron 旋转。
- **正式化时按真实 DSH 0.4.0-alpha.1 修正模型子节点选择器**：实际触发器的首个子节点是含 SVG 的图标包裹 span，模型文字在第二个 span，之后才是可选团队图标与 `triggerCaption` 推理文字，星标也不是按钮的直接子 SVG；alpha 夹具原先假设文字在前、星标为直接子节点。正式版用结构选择器区分两种形状，只给真实模型标签主墨色与中等字重，只把真正的推理文字做成小号柔和伴随文字并加圆点，同时让嵌套星标着色/转动；不依赖哈希类名。快速夹具新增一套真实 0.4 形状（含团队图标与推理文字），真实宿主网直接断言 0.4 页面里的模型标签、图标、权限/加号与菜单 computed style。
- **模型 / 推理菜单改为纯色纸面**：基于稳定 `data-model-menu`、菜单项 ARIA、`aria-checked` 与 `data-highlighted` 钩子，根浮层接近不透明、16px 圆角并放宽到 300px，避免长模型名截断；内部去掉割裂渐变，根菜单的模型/推理/团队协作行、选中与悬停态、搜索框、分组标题及三级 `agent-team` 开关统一为纸面体系。推理等级用主题色圆点标识选中，开关为 38×22；原生条目、焦点、键盘导航与勾选语义不变。
- **发送按钮轻量化**：使用 `[data-composer-card] button[aria-busy]:not([aria-haspopup]):not([data-slot^="conversation.input."] *)` 精确选中发送按钮，做成 32px 强调色轻拟态圆钮：近乎扁平的强调色填充、极浅上下渐变、1px 顶部内高光/底部内暗边与单层小阴影，去掉径向高光和大浮雕。hover 轻抬 1px 并放大 1.035、active 回弹 0.96；禁用态切低饱和渐变而不靠 `opacity` 抹平轮廓；focus-visible 使用主题环。
- **样式边界与性能**：新增独立领域 `src/styles/composer.css`，生产构建顺序为 `conversation.css → composer.css`，DEV 才追加 `dev.css`；全部受 `body[data-dshst-ui]:not([data-dshst-off])` 与作用域门控。无 `backdrop-filter`、滤镜、`@keyframes`、`!important` 或布局属性过渡；`prefers-reduced-motion` 下关闭位移与过渡。权限弹层由共享 `Menu` portal 渲染，没有独立稳定根节点，本轮不全局改共享菜单；权限风险语义色保留宿主图标，不按文案选择颜色。
- **回归与正式化**：静态门禁扩为 **19/19**（`composer.css` 纳入无强制声明/无模糊/无布局过渡护栏，并新增稳定钩子与只读静态检查）；`npm test` **51/51**；两套浏览器 fixture smoke 覆盖旧/新两种触发器形状的 computed-style（胶囊高度/圆角、模型/推理文字分工、团队图标不误伤、300px 菜单、选中态/推理点、搜索框、发送圆钮渐变/阴影/位移与 reduced-motion），并把团队滑块 150ms 过渡等完再取最终矩阵，消除取样竞态。真实 Electron 0.3.0-rc.5 与官方 DSH 0.4.0-alpha.1 四图均逐像素通过；0.4 网新增真实 composer/菜单断言。生产 `client.js` **466108 bytes**，无新增运行时依赖。版本由 `0.5.10-alpha.0` 正式化为 `0.5.10`；双语 README 与真实宿主基线同步。原定 0.5.10 的性能优化顺延，本版不宣称性能改动。

## 0.5.10-alpha.0 — 2026-12-25

### Quiet Instrument：对话底部权限 / 模型 / 推理控件视觉 alpha

- **实验起点**：`0.5.10-alpha.0` 从 `0.5.9` 切出分支 `feat/0.5.10-alpha.0-composer-controls` 完成视觉实验，随后正式化为 **0.5.10**；本段保留 alpha 里程碑的技术记录，安装请使用上方正式版。
- **新增纯 CSS 领域** `src/styles/composer.css`，构建顺序在 `conversation.css` 之后、`dev.css` 之前；不新增 JS、观察器、事件、DOM 写入或 React 行为接管。
- **权限触发器**：使用 `[data-slot="conversation.input.permission"]` 的宿主按钮，做成半透明纸面胶囊：30px 高、全圆角、顶部内高光、轻接触阴影、hover 抬 1px、按下回弹、focus-visible 主题环；权限语义图标仍由宿主渲染并跟随当前状态。
- **模型触发器**：使用 `[data-slot="conversation.input.model"] button[aria-haspopup="menu"]`，作为唯一主控件加柔和纸面胶囊：上 9% 下 4% 的低对比主题微染、18% 浅蓝细描边、柔和内高光与极浅单层投影（不再用强蓝描边/外光晕）；模型名保持 500 字重、12.5px、20px 行高与 4px 紧凑 gap，避免覆盖宿主测量后造成横向截断或 `High` 的 `g` 下伸部被裁；推理强度作为伴随文字用小号柔和主题色（500 字重、84% 透明度）+ 圆点分隔；hover/展开时星标图标轻转 14°、chevron 旋转；保留宿主窄屏隐藏文字/显示图标的变量逻辑。
- **模型 / 推理菜单**：使用稳定 `[data-model-menu]`、`role="menuitem"` / `"menuitemradio"`、`aria-checked`、`data-highlighted` 等钩子；菜单表面为接近不透明的 16px 圆角纸面板 + 静态阴影，宽度放宽到 300px（宿主默认 240px）避免长模型名截断，选中行主题色微染，推理等级选项（无 `[data-model-id]`）用主题色小圆点指示选中，不改变键盘/焦点逻辑。
- **二级 / 三级菜单细化**：菜单内部去掉割裂的渐变，全部改为纯色纸面 + 轻描边 + 内高光。根菜单的模型/推理/智能体团队协作行统一为 36px 圆角行、右侧状态弱化、chevron hover 轻移 2px；模型与推理选项加选中内描边、搜索框聚焦浅染、分组标题更克制；第三级 `agent-team` 面板的 `role="switch"` 行做成 11px 圆角纸卡、38×22 扁平开关与 16px 滑块，说明段落弱化到 11px/17px。
- **加号与权限按钮重设计**：两枚左侧控件统一成同一套 30px 中性纸面工具家族——`[aria-haspopup="listbox"]` 为 30px 圆键，权限触发器为同高胶囊；共享同一底色/顶部柔光/11% 细边/内高光/1px 轻阴影，加号与权限图标使用同一柔和主题墨色，hover 同样浅主题染 + 主题色图标 + 轻抬 1px，active 同样下沉回弹并切浅内凹，focus-visible 共用主题环。权限文字保持中性次级色，不再和加号割裂。
- **发送按钮**：使用 `[data-composer-card] button[aria-busy]:not([aria-haspopup]):not([data-slot^="conversation.input."] *)`（真实 DSH 整个应用都在 `[data-slot="root"]` 里，不能按任意 slot 祖先排除；模型触发器有 `aria-haspopup="menu"`，其它输入区插件控件在 `conversation.input.*` 槽内，均排除），做成 32px 扁平轻拟态强调圆钮：近乎扁平的强调色填充 + 极浅上下渐变（94/6、96/4）+ 1px 顶部内高光/底部内暗边 + 单层小阴影，不再有径向高光或大浮雕；hover 上浮 1px 放大 1.035、active 下沉 1px 回弹 0.96 切浅内凹、focus-visible 主题环；**disabled 不用 opacity 抹掉边缘感**，而是切低饱和渐变并保留极浅内高光/小阴影；只过渡 transform / box-shadow / background-color / opacity。共享触发器同时 `flex:none`，避免窄容器把胶囊压成小方块。
- **性能约束**：无 `backdrop-filter`、无 `filter`、无 `@keyframes`、无 `!important`、无布局属性过渡；只过渡颜色、边框、transform、box-shadow（小型控件），`prefers-reduced-motion` 下关闭全部过渡/位移。
- **回归**：`scripts/check.mjs` 19/19；`npm test` 51/51；浏览器 smoke 两套通过；sidebar fixture 新增 mock composer 控件与 computed-style 断言（胶囊圆角/高度、模型渐变与 500 字重/紧凑间距、菜单 300px 宽、推理强调色、选中态、推理点、搜索框、发送圆钮渐变/阴影/hover 位移、reduced-motion）。
- **边界**：权限弹层由 DSH 共享 `Menu` portal 渲染，没有独立稳定根节点；本轮不全局改写共享菜单，避免误伤其它菜单。权限各风险状态的颜色也没有独立稳定 DOM 属性，保留宿主语义图标，不做基于文案的选择器。

## 0.5.9 — 2026-12-24

### 适配 DSH 0.4.0-alpha.1

- **真实新宿主适配**：插件清单的 `engines.dsh`、`dsh.engines.dsh` 与 `dsh.compatibility.dsh` 统一为 `>=0.3.0-rc.1 <0.4.0 || >=0.4.0-alpha.1 <0.5.0-0`。显式双分支是因为 SemVer 的预发布规则不会让普通的 `<0.5.0` 范围自动接受 `0.4.0-alpha.1`；0.3 稳定/候选线继续保留，0.4 从 alpha.1 起按实际验证放行，`engines.node` 保持 `>=20`。
- **实测兼容面**：在隔离目录安装 npm 官方 `@deepseek-ai/dsh@0.4.0-alpha.1`，通过 `dsh plugin --profile web add` 安装本包并启动真实 `dsh web`。新宿主下桥接仍能识别侧栏本地类（`sidebar-root`、`panel-list`、`region-area`、`workspace-list`、`scroll-fade`、`foot-area` 等），延迟 `layout` 服务可驱动原生面板，`contextMenus` 原生工作区右键仍显示「更改文件夹图标」「更改文件夹颜色」并打开共享图标选择器，自绘 rail 菜单/原生设置页/悬浮条持久化/明暗 token/减弱动态均实际通过。既有 0.3.x Electron 路径未回退。
- **新增真实宿主网**：`tests/host/dsh040-web-smoke.mjs`（`npm run test:host:web` / `:update`）把当前打包产物装进专用 0.4 web profile，由官方 runtime 启动真实 web 宿主，以真实 Chrome 走带 token 的本地回环入口；自动关闭访客首次预览/登录提示但不提供凭据。除上述交互断言外，保存 4 张只含插件 rail/设置页区域的像素基线到 `tests/host/baselines/win32-x64-dsh-0.4.0-alpha.1-web-chrome159-dsf-1/`，原生 light 320×680、settings light 580×744、floating light 320×680、floating dark 320×680。旧 Electron 0.3 的四张基线仅同步设置页可见版本字串。
- **版本号**：请求中的四段式 `0.5.8.1` 不是合法 SemVer，不能作为 npm 版本或正式标签；按确认改用下一个有效的稳定版本 **0.5.9**。原定 0.5.9 的性能基线顺延到后续版本，本次不宣称性能优化。
- **验证**：生产 `client.js` **438680 bytes**；包入口/兼容范围一致性纳入既有静态门禁（18/18）；`npm test` **51/51**；两套 fixture smoke、真实 Electron 0.3.0-rc.5 四图与真实 DSH 0.4.0-alpha.1 四图均逐像素通过。无新增运行时依赖，无既有交互/外观行为改动。

## 0.5.8 — 2026-12-23

**修屎山代码**

0.5.8 是 0.5.7 之后的稳定维护版：外观与既有正式版保持一致，重点清理 CSS 层叠债、把真实桌面宿主验收做成可重复的像素回归网，并补齐侧栏选择器的键盘/焦点交互。真实会话数据场景与性能基线仍分别由用户手测和后续 0.5.9 承担。

### CSS 层叠整理：清除样式域中的强制声明

- **目标与结果**：把生产样式及 DEV 样式中的 `!important` 从 **136 处降为 0**（`rail.css` 34、`timeline.css` 95、`conversation.css` 5、`dev.css` 2、`settings.css` 原本 0）。外层门控 `body[data-dshst-ui]` 继续作为插件所有权与隔离边界，不靠临时的强制声明压过宿主。
- **时间线**：DSH 原生 `TurnNavigator.module.css` 本身没有强制声明；清透星轨/左右位置的规则仅靠作用域属性、原生稳定的 `data-index` / ARIA 钩子与更高特异性覆盖。原生刻度、实验皮肤、镜像右侧、焦点、预览与减弱动态行为均由时间线 smoke 覆盖。
- **轻纸浮光**：用户气泡、代码纸片、顶栏分隔、输入焦点环及 reduced-motion 规则都不再带强制声明；既有高特异性门控和后序的减弱动态规则足以稳定覆盖，颜色、间距、交互动效不变。
- **侧栏**：面板列表/折叠隐藏、行高、彩虹图标/文字/底色、内边距、字形替换、正文排版、终端连字与主开关隐藏等 20 处宿主覆盖改由明确的属性作用域取胜；其余 14 处减弱动态规则改为匹配被中和动画的同等特异性（含 `:hover` 及 `::before` / `::after` 状态），依靠更晚的来源顺序生效，不保留强制声明。
- **回归网**：`scripts/check.mjs` 新增第 18 条架构不变量：所有样式域（含 DEV）的声明不得出现强制标记。通用侧栏 smoke 新增真实 computed-style 断言：原生面板列表与滚动渐隐隐藏、工作区底部内边距清零、自定义字形显示/原生 SVG 隐藏、行背景裁切、运行态呼吸与扫光的正常动画名、行高设置、彩虹 surfaces 图标/名称着色与底色、正文行高/字距/字重/OpenType、终端连字、关闭总开关隐藏自定义字形；并在 `prefers-reduced-motion: reduce` 下确认侧栏 SVG 停止缩放旋转、新会话按钮及行悬停不再位移、运行态呼吸静止且扫光隐藏。
- **验证**：在版本仍为 `0.5.7` 的每一批重构后，9 张 smoke 截图（时间线 3 + 侧栏 6）均与 0.5.7 基线逐像素一致；正式升到 `0.5.8-alpha.0` 后设置页可见的版本字串随之更新，其余差异仅为已有预览/微动画的取样帧。`node scripts/check.mjs` **18/18**、`npm test` **44/44**（随后加入真实宿主 PNG 自测后为47/47）、`npm run test:e2e` 两套 smoke 全部通过。生产 `client.js` 436609 bytes（强制声明减少约 1.5 KB，但补充的层叠说明与更精确的减弱动态选择器带来约 0.2 KB 净增）；源码可读性、可预测性和回归覆盖优先于这点体积差。

### 真实宿主自动验收与插件区域像素回归

- **新增 `npm run test:host`**：`tests/host/real-host-smoke.mjs` 启动已安装的真实 `DeepSeek Harness.exe`（Electron + desktop-host + 真实热壳），通过 loopback DevTools 调试端口驱动实际渲染器，不再只测浏览器 fixture。`npm run test:host:update` 仅用于有意识地重录该宿主环境的基线。
- **专用宿主 profile 跨轮保留**：在 E 盘缓存建立独立于用户 desktop profile 的测试目录（可用 `DSH_HOST_PROFILE_DIR` 覆盖）。首次只做一次初始化/引导；以后每轮只替换其中的插件包并清掉 `dsh-sidebar-tuner:state`、重载渲染器，登录态、Electron user-data 与宿主数据保留，不需要每次重新登录。每轮通常只启动一次该专用实例。
- **不测到旧构建**：每轮 `npm pack` 当前 `client.js`，在专用 profile 中先移除旧插件再安装新 tgz，并比对安装后的 `client.js` SHA-256 与仓库产物。这样同版本号下改源码重建也能被实际加载。
- **真实集成断言**：Electron 页面 `dsh-app://app`、1280×822 CSS @1.5x；实际 rail ready、40px 宽、在视口内、真实 slot 条目替换、settings gear；点击齿轮打开 DSH 原生设置宿主里的 sidebar-tuner 页并核对版本字串；真实点击「悬浮条」后 localStorage 持久为 `floating`、rail elevation shadow 生效且 `backdrop-filter: none`；通过真实宿主 token 层切到 `data-ds-dark-theme` 再切回；真实鼠标悬停时齿轮 SVG 有 transform，`prefers-reduced-motion: reduce` 后 transform/transition/animation 清零。
- **四张像素基线**（`tests/host/baselines/win32-x64-dsh-0.3.0-rc.5-dsf-1.5/`）：原生 light（480×993）、原生设置页 light（864×1062）、悬浮 light（480×993）、悬浮 dark（480×993）+ `manifest.json`（宿主版本/构建号、插件版本、DSF、视口、区域、RGBA SHA-256）。只保存插件自有 rail/设置页面区域，刻意裁掉原生账号/底部身份区，避免把个人账号或登录相关原生界面写进公开基线；四张合计约170 KB。
- **无新增运行依赖**：`tests/host/png.mjs` 用 `node:zlib` 实现 Chromium RGBA PNG 解码、差分渲染与编码；`tests/png.test.mjs` 3 项自测覆盖往返、单像素差异、维度不等、diff 热图和阈值。加入真实宿主 PNG 自测后为 **47/47**，P2 交互收口后最终 **51/51**。
- **可重复 + 会失败**：连续多轮真实宿主验证 4/4 像素 identical；曾临时把 rail accent 改红作为故障注入，宿主网以非零退出并报告四张分别差 2866 / 3069 / 1666 / 1666 像素，同时在保留的临时目录写 `*-actual.png` / `*-diff.png`（diff 用红色标出活动图标区域）。源码恢复重建后再次 4/4 全绿，说明不仅会打印通过，也能抓出真实回归。测试期曾发现并修正：新实例每次丢 profile 麻烦、同版本 pnpm `--force` 仍可能复用旧 tgz、原生设置打开时 Playwright 截图等待字体/动画卡住（改为 CDP `Page.captureScreenshot` 直接取真实合成帧）。
- **仍未覆盖的真实宿主内容**：真实宿主自动网目前覆盖初始新会话壳、真实设置宿主、主题切换、减弱动态；真实多轮会话的 TurnNavigator 星轨/预览/滚动、长历史、流式生成、拖拽手感、计费卡片高度与屏幕阅读器仍需真实数据场景，现有 fixture smoke 继续承担这部分行为回归，不能把本网当成全量真实会话验收。

### 侧栏 P2 交互小债收口

- **统一请求总线**：新增纯函数模块 `src/picker-controls.js`，原来 `rail.js` 里两套几乎复制的 workspace icon / workspace color pending 队列与两个订阅 effect 收敛为一个 `dshstCreatePickerRequestBus()`、一个订阅入口 `dshstSubscribeWorkspaceRequests`。总线按 kind 保存未送达请求、只向当前监听者广播；新订阅者挂载时只接管自己尚未处理的请求，不会重复通知先前已拒收的监听者。`dshstRequestWorkspacePicker` / `dshstRequestWorkspaceColorPicker` 调用名保留，原生工作区右键入口不变。
- **IconPicker footer 精简**：顶部已有完整的「原生图标（默认）」选项，底部不再放两个都执行 native reset 的按钮，只保留一个「恢复默认」动作；移除八套语言里已无调用的 `picker.useNative`，保留 `picker.restore` 及其余全部翻译。菜单 → 图标/颜色选择器 → 关闭的焦点归还统一到 overlay hook：打开子选择器时不由菜单提前抢回焦点，全部关闭后才把焦点还给原 rail 触发按钮。
- **ColorPicker 真正可键盘操作**：24 个色卡采用 roving tabindex，对话框打开时聚焦当前已选预设（自定义或未选时聚焦第一枚）；整组色卡在 Tab 顺序里只有一个停靠点。左右键按阅读顺序移动、上下键移动一整行（8列，不存在的下一行保持不动）、Home/End 到首尾；Enter/Space 用原生按钮语义应用颜色，Esc 取消。方向键只移动焦点、不提前提交，应用或取消后焦点回到原 rail 按钮。规则抽为纯函数 `dshstColorGridTargetIndex`。
- **pointercancel 顺带修出真实缺陷**：补写此前缺失的 悬浮条握把取消手势回归时，发现 `rail-surface-view.js` 中 grip 的 `onPointerCancel` 被后展开的 `tipBind()` 同名处理器覆盖，只剩隐藏 tooltip，导致真实触摸取消后存储虽未提交但浮轨停在被丢弃的预览位置。现在先展开 tooltip 绑定再覆盖握把自身事件，取消时同时 `hideTip()` 与 `onGripEnd(event, false)`；用 CDP 真实触摸输入触发浏览器 `pointercancel` 后确认 `floatingOffset` 仍为0且浮轨回到已提交锚点。原有鼠标拖拽预览/提交/越界夹紧路径继续通过。
- **回归与体积**：新增 `tests/picker-controls.test.mjs` 4 项（总线按 kind 排队/单次接管/拒收或抛错容错、24色卡全方向与边界、非法键/索引）；`tests/i18n.test.mjs` 同步删除已废弃键的精确清单；sidebar smoke 增加菜单 ArrowUp/ArrowDown 回绕、End/Home、Tab 关闭，单一 footer 恢复并还焦点，ColorPicker 初始/方向/边界/Enter提交/Esc取消/焦点归还，真实触摸 pointercancel 回滚。单测 **51/51**、静态不变量18/18、两套 fixture smoke 全过；正式版生产 `client.js` 438680 bytes（较 alpha 阶段少16 bytes，来自更短的正式版本字串；较 0.5.7 正式版 +2327 bytes，无运行依赖增加）。

## 0.5.7 — 2026-12-23

**正式版。** 本版汇总运行中会话双层羽毛扫光、可选的「清透星轨」主会话轮次时间线、主会话「轻纸浮光」细节，以及状态表、侧栏模块与测试基础设施的还债；所有实验开关保持原有默认值，主会话时间线默认原生样式、右侧位置。

### 主会话「轻纸浮光」与合并重构

- 将本机 12 月 21 日的 alpha 视觉迭代按新工程规范并入远端 `feat/0.5.7-alpha.1-timeline` 重构线（基线 `a83c14a`）：保留轻纸浮光与远端清透星轨/扫光/状态字段表/模块拆分，版本冲突按规范重编号为 `0.5.7-alpha.2`。
- **独立领域样式**：主会话全部轻纸浮光规则迁出历史 `rail.css`，成为新的 `src/styles/conversation.css`，由构建脚本在生产包内联；不新增 JS、观察器或事件接管。远端 `rail.css`、`timeline.css`、`settings.css`、`dev.css`、`store.js`、`settings.js`、`rail-host.js` 与时间线逻辑保持原样。
- **主卡片内沿柔光**：主会话悬浮卡片的外层 float 规则仍由 `rail.css` 管理；`conversation.css` 只补相对定位与不拦截事件的 `::after` 覆盖层，静态上缘柔亮、下缘极浅压暗，深色主题改用低透明冷白。不改圆角、留白和外投影，不使用模糊滤镜。
- **用户气泡精修**：只命中宿主 `[data-message-bubble]`，在原有底色上追加极淡的主题蓝斜向光晕、顶部细内光和轻接触影；保留宿主宽度、内边距、圆角与文字排版。
- **冷调代码纸片**：通过 `.md-code-block` 的 `--dsl-code-block-*` 变量调整代码块与顶栏的冷调填充，12px 圆角、1px 冷蓝描边与轻外影；同步调整正文内行内代码底色。语法高亮、换行、复制与字体不改。
- **顶栏与标签**：`header[data-window-drag]` 底部实线改为两端渐淡的静态细线；`[data-conversation-tabs]` 内激活标签增加淡主题色圆角底、顶部内光与缩短的渐变下划线，未激活项悬停淡入浅底。右侧由插件槽位提供的工具保持原生交互。
- **输入卡片与主按钮**：`[data-composer-card]` 增加顶部内光、柔和接触影和静态 `:focus-within` 主题色环；主发送/停止按钮仅在可用时 hover `scale(1.035)`、press `scale(0.97)`，120ms；命令添加按钮只做背景淡变。其余槽位控件保留各自动效。卡片阴影无过渡，`prefers-reduced-motion` 关闭缩放与过渡。
- **会话串线取消**：昨天试验的 `threadRail` 状态、`data-dshst-thread` 属性、关闭/左侧/右侧设置项、八语言 `thread.*` 文案、串线 CSS、相关测试与计划文档均不进入合并结果；最终代码不包含这条功能。远端清透星轨时间线保留并按原设计默认关闭、右侧。
- **验证网**：主仓库既有两套 Playwright smoke 保留；新增合并后的浏览器行为断言，读取真实生产 `client.js` 内联样式核对主会话伪层内光、气泡、代码块、顶栏标签、输入焦点/按钮态、深色令牌、总开关还原与 reduced-motion，并核对取消的串线不存在。测试仅在 devDependencies，不进生产包。
- **结构还债 · rail 动作接线**：新增 `src/rail-actions.js`（`useDshstRailActions`），把 `SidebarRail` 剩余的导航委托、显隐切换、图标/颜色写入、折叠/展开与提示事件绑定原样迁出；`rail.js` 566 → 495 行，`SidebarRail` 约 149 → 77 行，仅保留展示值派生和视图 props 组装。无版本、DOM、ARIA、事件顺序或文案变化；通用侧栏 smoke 补真实右键显隐来回切换与「恢复默认」rail-only 清理断言，两套 smoke 继续通过。

### 清透星轨 · 主会话右侧轮次时间线（纯样式覆盖）

- **右侧默认、可切左右**：通过 body 属性把 DSH 原生 `TurnNavigator` 的槽位移到主会话区右侧留白；右栏展开时仍位于主会话区右缘、右栏左侧，不覆盖正文或右栏。设置页新增「对话时间线 → 时间线位置：右侧 / 左侧」，默认右侧；`左侧` 沿用原生方向。
- **清透星轨 A（实验性，默认关闭）**：设置选项明确标注「清透星轨（实验性）」，`timelineStyle` 默认 `native`（原生刻度），只有用户主动选择才启用新皮肤。未加载历史 = 主题色空心小圆点；已加载历史 = 主题色实心小圆点；当前轮次 = 12px 主题色短胶囊 + 轻量同色柔光。悬停只让圆点略微放大并带小范围光晕，**不出现悬浮胶囊底板、不画竖向阅读方向线**。默认原生 + 右侧保留右侧位置但使用 DSH 原生刻度；要完全恢复原生左侧可再切「左侧」。
- **行为完全沿用原生**：不接管点击、历史分页、虚拟滚动、悬停/聚焦预览、焦点、Tab/键盘或忙碌态；仅由样式覆盖外观，原生 `aria-current` / `aria-busy` / `aria-describedby` / `markUnloaded` 类后缀作为视觉状态钩子，宿主逻辑升级时自然回退。
- **预览卡只镜像位置与轻量皮肤**：右侧模式下预览卡改为向左展开，右缘小三角指向时间线；保留原生 300px 宽内容、行截断、hover/focus 展示与 140ms 跟随；左移模式保留原生向右展开方向并添加左侧指针。`prefers-reduced-motion` 下关闭过渡与忙碌呼吸。
- **边界与顺滑度修正**：主会话 `.scroller` 的 `overflow-y:auto` 会同时裁切横向溢出，因此把刻度锚点从轨道外缘内收 8px（左右模式对称），并收紧悬停/当前光晕半径，确保焦点环、当前胶囊柔光与悬停圆点都落在容器内；圆点从 6px 收到 5px、悬停放大从 8px 改为 `scale(1.3)`（6.5px），在保留原生 10px 步距/虚拟滚动定位的前提下把视觉净距由 4px 增到 5px；悬停动画从 `width/height` 布局过渡改为 `transform/opacity/color` 合成友好过渡，预览卡阴影缩小重绘范围，右侧预览与轨道间距收到 4px。
- **位置与样式解耦修正**：`原生` 只撤销清透星轨刻度皮肤，不再吞掉左右位置偏好。`原生 + 右侧` 会镜像 DSH 原始刻度（保持原尺寸/scaleX 状态/焦点环），并把原生预览卡镜像到左侧展开；`原生 + 左侧` 即完全保持宿主原始布局。位置属性现在只在插件总开关关闭时移除。
- **新模块边界**：时间线外观与设置独立到 `src/timeline.js` 和 `src/styles/timeline.css`，由构建脚本一并内联；不再继续往 `SidebarRail` 和 `rail.css` 堆叠。Store 的 schema version 升到 2（读取旧记录时补 `timelineStyle: 'native'`、`timelinePosition: 'right'`，不破坏旧数据；旧记录若已显式保存 `studio` 则保留用户实验选择）；设置页八个语言新增对应文案，「全部恢复默认」把实验皮肤关回原生。
- **开发测试 / 还债**：状态字段统一到 `DSHST_STATE_FIELDS` 声明式表（默认、清洗、clone、重置、自定义检测单一来源）；`rail-geometry.js` 抽离 rail 测量/折叠框/悬浮条偏移 边界/拖拽落点排序/placement 纯函数与 `useDshstRailGeometry` hook，`rail-drag.js` 抽离条目拖拽状态机 `useDshstRailDrag`（4px 阈值、预览排序、边缘自动滚动、ghost/click suppression），`rail-grip.js` 抽离 悬浮条握把移动状态机 `useDshstRailGripMove`（指针预览/提交/取消恢复已保存值、越界 offset 归一化、键盘微调），`rail-overlays.js` 抽离 `useDshstRailOverlays`（菜单/picker/取色状态、焦点进入与回收、方向键/Home/End/Tab、四路 Esc、scrim 关闭、workspace 请求订阅、互斥打开 transition），`rail-overlays-view.js` 收纳 `IconPicker` / `ColorPicker` / `RailContextMenu` 纯渲染（193行，DOM/aria/文案不变）；`rail.js` 1344→837 行，`SidebarRail` 约 420 行；`npm run test:e2e` 串联两套 Playwright smoke：时间线（默认关闭/实验皮肤/左右位置/预览/hover/持久化/恢复默认）与通用侧栏（原生/悬浮条/折叠、overlay 焦点/Esc/scrim、真实鼠标拖拽排序与点击抑制、悬浮条握把 真实指针拖动预览与边界归零、图标菜单/取色/恢复 native、工作区自定义色与彩虹、底部折叠、reload 持久化、总开关与偏好保留）；静态门禁 `check.mjs` 从 75 条超长源码子串收敛为 14 条发布/架构不变量。测试依赖仅在 devDependencies，不随 npm 包发布。

- **CSS 领域拆分（还债）**：`rail.css` 中的设置页控件样式拆入 `settings.css`（生产加载），调试按钮样式拆入 `dev.css`（仅 DEV 构建包含，不进入生产 `client.js`）；保留原选择器/声明、switch 与 railTip 的 reduced-motion 归属。`rail.css` 1484→1240 行，生产 CSS payload 减少 1,079 bytes；静态门禁新增第 15 条覆盖 CSS 领域与 dev-only 隔离，浏览器 smoke 新增设置控件 computed-style 断言。
- **SidebarRail 渲染面抽离（还债）**：新增 `rail-surface-view.js` 纯视图 `RailSurfaceView`，原样迁出 nav / 悬浮条握把 / home 与条目按钮 / gear / fold / picker/menu/color portal / ghost / retract handle；`rail.js` 837→708 行，`SidebarRail` 约 420→291 行，hooks 与回调接线保留，DOM/ARIA/事件顺序不变。
- **SidebarRail host 协调抽离（还债）**：新增 `rail-host.js`，收拢 `useDshstRailStore`、`useDshstRailEntries`、`useDshstRailBodyPublishers`、`useDshstNativeCollapsedFlag`（store/官方槽订阅与全部 body 属性/CSS 变量发布 effects）；`rail.js` 708→566 行，`SidebarRail` 约 291→149 行且组件自身无 state/effect（仅 navRef）；浏览器 smoke 新增 rail 宽度发布与动态槽条目刷新断言。

### 运行中会话的双层羽毛扫光

- **解耦呼吸与扫光节奏**：3.2s 的着色呼吸光晕保持不变，扫光改为独立的 5.6s 周期；前 54% 静息，约 80% 时完成穿行，随后在 87% 前收束，其余时间完全透明。扫光不再每 3.2s 紧跟呼吸重复一次，更像偶发掠过的一抹玻璃反光。
- **双层渐变材质**：把原来单层高光带拆成两层，共用 112° 倾斜方向——底层是范围更宽、低透明度的 `--dshst-running-tint` 着色柔光，随工作区彩虹色或主题强调色变化；上层是一条窄而亮的白色亮芯（中心峰值 `rgba(255,255,255,0.92)`），让高光有“柔光尾 + 细亮芯”的层次，而不是整块泛白。
- **两端羽化**：`::after` 增加水平 `mask-image`（左右各 11% 渐隐），光带进入和离开会话槽边缘时柔和收束，不出现硬切亮条；透明度峰值从 0.82 降到 0.64，浅色主题不刺眼、深色主题仍可见。
- **仍保持轻量**：仍然只使用同一个 `::after` 伪元素，不新增 DOM、`filter` 或 `backdrop-filter`；继续排除拖拽中的 `dropBefore/dropAfter` 伪元素，`prefers-reduced-motion: reduce` 下关闭扫光并保留静态着色光环。静态回归断言更新为双层渐变、两端 mask、5.6s 关键帧与减弱动态兜底。

## 0.5.6 — 2026-12-21

### 新视觉：右侧栏展开时也成为悬浮卡片

- 普通（`push`）模式右栏展开时，从贴着窗口右缘的平面白栏变成与主会话区成对的悬浮卡片：顶部 / 右侧 / 底部各留 10px 呼吸边距，18px 圆角，1px 主题前景混色描边，两层柔和投影。与主会话卡片的间距由主卡片右侧 10px 留白自然形成，不额外插入布局占位。
- 完全复用主会话悬浮卡片的 `--dshst-float-*` 变量（间距、圆角、描边宽度 / 浓度、投影 Y / 模糊 / 扩散 / 浓度），Dev Lab 里的悬浮参数会同时调节两张卡片。没有新增模糊滤镜、observer 或网络请求。
- **动画同步修正**：卡片外观直接施加在 Dockkit 原生平移的 docked 单元 / 空宿主上，不再给静止的 `.panel` 外层做第二套几何或阴影过渡，也不覆盖宿主在该元素上的 `transform` / `visibility` 过渡。圆角、底色、描边、投影和内容是同一个移动整体，开合时不会在原地留下底板或与主会话卡压盖重影；关合仍沿宿主的滑动缓动，静止后不残留。
- 保留宿主 `overflow: clip`，仅在展开态增加 `overflow-clip-margin: 64px`，让移动中的卡片投影可以落进两卡之间的窄缝，同时不把侧栏变成滚动容器。dockkit 首列自身的左侧发丝线在右栏内让位给整张卡片的描边；窗口全屏和窄窗自动全屏保持宿主原样。
- 静态回归新增右栏悬浮样式块范围检查：造型作用在 docked 单元、复用同一组变量、不得在该块声明 `transition` / `animation`，并排除验证期的时长探针代码。中英文 README 同步补充右栏悬浮卡片说明，安装版本与示例更新为 `0.5.6`。

## 0.5.5 — 2026-12-21

### 新视觉：侧栏与主会话区之间增加悬浮卡片效果

- **连接处悬浮分层**：主会话区变成一张悬浮卡片，与侧栏之间默认 0px 间隙（去掉留白条，直接从侧栏边缘开始），顶部/右侧/底部保留 10px 呼吸边距，四角 18px 圆角、1px 清晰描边（主题 `label-primary` 9% 混色）加两层柔和投影。悬浮感来自圆角、边缘和投影层次而不是间隙；不使用 blur 滤镜。
- **CSS 变量驱动**：悬浮卡片的间隙（左/顶/底/右）、圆角、描边宽度/强度、投影 Y/模糊/扩散/浓度全部改为 `--dshst-float-*` 自定义属性，带原默认值，便于实时调参与回归。
- **展开/折叠左间隙分开设置**：展开态 `--dshst-float-gap-start` 默认 `0px`（紧贴侧栏无留白）；折叠态单独使用 `--dshst-float-gap-collapsed` 默认 `10px`，避免展开间隙为 0 时主会话区折叠后贴死视口左缘。悬浮条折叠时卡片从 10px 处开始、图标列叠在左缘上方；紧凑原生折叠时左边距为 `calc(48px + var(--dshst-float-gap-collapsed, 10px))`（默认 58px = 48px rail + 10px 间隙），仍不遮挡标题与标签页。窄窗 drawer 模式保持宿主原生布局。
- **主题与性能**：描边随主题前景色自动适配明暗；投影为静态 box-shadow，无新增 observer、动画或网络请求。
- **开发调试面板（仅 dev）**：`src/dev.js` 新增可拖动/折叠的「sidebar-tuner · Dev Lab」浮层，仅在 `node build.mjs --dev` / `--watch` 构建中内联，生产包不包含。提供 12 项悬浮卡片变量实时滑块+数值输入（含独立的展开左间隙/折叠左间隙）、重置外观、复制当前变量 CSS、自由自定义 CSS 即时预览、`localStorage` 记住上次调参；`plugin.js` 仅在函数存在时挂载并在卸载时清理。
- **设置页「开启调试面板」按钮（仅 dev）**：dev 构建在原生设置页 `sidebar-tuner` 标题区右上（红框位置）显示按钮；默认面板隐藏，点击后变为「关闭调试面板」并即时显示 Dev Lab。面板标题栏新增 `×` 关闭按钮，与设置页按钮状态双向同步；开关状态随调参值一起存入 `localStorage['dshst:dev-lab:v1']`。按钮文案按设置页 8 语言字典 key `devPanel.open` / `devPanel.close` 本地化；生产构建不渲染按钮也不包含面板代码。
- **回归断言**：`scripts/check.mjs` 覆盖展开左间隙 0px、折叠左间隙 10px 的独立规则、顶/右/底 10px、18px 圆角、变量化描边/投影、原生折叠 `calc(48px + collapsed gap)` 让位、drawer 例外以及调试面板存在/生产包排除。

### 新交互：侧栏按钮与会话树悬浮微动效

- **稳定 DOM 标记**：`bridge.js` 增加 `newSession → new-session-button`、`sectionHeader → section-header`、`searchButton → section-search-button`、`iconButton → section-icon-button`，仍只映射 sidebar 槽内已观察到的 CSS Module 局部名，不写哈希类名。
- **工作区标题栏三按钮（搜索 / 筛选 / 添加工作区）**：获得与图标列一致的 `--dshst-hover` 悬停底色；悬停时按钮轻抬 `translateY(-1px)`，内部 SVG 以 180ms 弹性曲线 `scale(1.1) rotate(-6deg)` 抬头；按下回落 `translateY(0) scale(0.96)`。
- **新会话按钮**：常驻 `0 1px 2px / 0 3px 8px -5px` 轻投影；悬停上浮 `translateY(-1.5px)`、描边略清晰、投影加深到 `0 8px 18px -7px` 并带内侧顶部高光，图标伴随 `translateY(-0.5px) scale(1.06)`；按下回落 `scale(0.985)`。
- **会话槽**：所有会话行悬停上浮 `1px` 并叠加柔和投影；活动会话（`aria-selected="true"`）常驻 `-0.5px` 轻微悬浮与轻投影，悬停加深到 `-1.5px`；工作区文件夹行常驻 `-0.5px` 与轻投影，悬停上浮 `1px`。与 0.5.3 彩虹背景/自定义色并存，仅过渡 `translate`、`box-shadow`、`background-color`，不动宽高。
- **可达性**：全部微动效只在 `(hover: hover) and (pointer: fine)` 生效；`prefers-reduced-motion: reduce` 下关闭 transform/translate/transition，仅保留静态底色与阴影。新增静态回归断言覆盖四个 DOM 标记、三组动效数值与减弱动态规则。
- **修复会话行左右白边**：宿主行自带 `border-inline: 3px solid transparent` 且 `background-clip: padding-box`，阴影会从透明边框透出形成一圈突兀的浅色边缘。会话树行启用 `background-clip: border-box !important`，让行底色铺满整个圆角边界、颜色与投影直接相接，不再出现脱色描边；悬浮抬升、投影强度、彩虹底色与减弱动态规则保持不变。
- **运行中会话槽：呼吸光晕 + 斜向高光扫过（方案二）**：通过 `:has([data-state="ongoing"])` 精确命中运行中的会话行，使用当前工作区彩虹色/主题强调色作为 `--dshst-running-tint`。`::before` 提供 3.2s 呼吸光晕（仅动画 `opacity` 与 `scale`，`isolation:isolate` 让它位于行内容下方、行底色上方）；`::after` 提供 115° 渐变高光带，用 `background-position` 从左向右每 3.2s 扫过一次（仅一个行内小渐变层，不用霓虹滤镜或旋转 conic 描边，开销更低）。拖拽时宿主使用的 `dropBefore/dropAfter` 伪元素已用桥接标记排除；`prefers-reduced-motion: reduce` 下关闭扫光、呼吸改为静态着色光环。

## 0.5.4 — 2026-12-20

### 新交互：图标列悬停高亮与轻动效

- **悬浮条不再只有气泡**：未选中的图标悬停时浮出约 8% 的柔和墨色浅底，与胶囊本身清透的材质一致；紧凑原生与紧凑折叠态保留各自原有的中性/原生悬停反馈。
- **自定义颜色会呼应**：为图标单独选过颜色的，悬停底色改用该图标自己的颜色调和出约 10% 的浅底，不再是无关的灰色；选中态仍使用原有 14% / 18% 的高亮层。
- **图标轻轻“抬头”**：真实鼠标悬停未选中的图标时，只有 SVG 图标本身平滑放大到 1.10 倍并轻转 -6°，按钮热区保持不动，不推挤气泡、邻居或点击位置。进入使用约 180ms 的轻弹性曲线，移开约 160ms 平滑归位。
- **选中即恢复**：点击选中后 `.is-active` 立刻取消变换，只保留主题色或自定义色的选中高亮；拖拽中的图标和整条图标列拖动过程也不做缩放旋转，避免与排序幽灵打架。
- 仅在 `(hover: hover) and (pointer: fine)` 的真实悬停指针环境启用动效，触屏不会点一下黏住；`prefers-reduced-motion: reduce` 下彻底关闭图标位移与过渡。
- 新增静态回归断言，覆盖悬浮条非透明悬停、自定义色悬念浅底、选中/拖拽排除、进入与复位时序及减弱动态兜底。

## 0.5.3 — 2026-12-20

### 新功能

- **工作区彩虹文件夹**：按工作区在会话树里的顺序循环使用六种彩虹色（红、橙、黄、绿、蓝、紫），浅色与深色主题各有独立明度。设置页新增四档：关闭（默认）、仅图标、图标 + 名称、再加底色；最后两档依次给名称与整行叠加同色底色，全部实时生效并自动保存。
- **活动会话跟随与独立开关**：活动会话的标题在所有彩虹档位下跟随所属工作区的颜色，再加底色档同时叠加 8% 常态 / 10% 悬停的同色底色；工作区使用自定义色时会话也同步使用。设置项下方新增独立开关「活动会话跟随工作区配色」（默认开启），关闭只撤销会话行着色，工作区、自定义色与图标列不受影响。
- **右键自定义颜色**：工作区右键菜单新增「更改文件夹颜色…」，图标列每个图标及内置首页的管理菜单新增「更改图标颜色…」。色卡提供自动（工作区为彩虹六色、图标列跟随主题强调色）、24 个预设色块、原生取色器、十六进制输入与应用按钮；颜色即选即存，可单独选回「自动」撤销。工作区在彩虹档位关闭时选择自定义色会自动切到仅图标档。
- 图标自定义色覆盖紧凑原生、悬浮条与紧凑折叠态，以及普通、悬停、按下和选中高亮状态；右键恢复默认、恢复自定义与全部恢复默认会清理对应自定义颜色。

### 多语言与文档

- 设置页、色卡、右键菜单、恢复说明与活动会话独立开关覆盖全部 8 种内置语言，彩虹文件夹说明统一为精简口径。
- 中英文 README 补充工作区彩虹文件夹、活动会话跟随与自定义颜色说明，并加入实机色卡截图。

### 修复与安全

- 修正悬浮条与紧凑折叠态下图标列自定义颜色不生效的问题：此前自定义色规则写在两段较晚的变体规则之前，被同特异性规则覆盖；现在所有按钮状态都正确使用自定义色。
- 宿主端旧配置迁移与开发 revision 两条可选只读 HTTP 路由移除显式匿名设置，改为沿用 DSH 默认的登录鉴权与路由准入；路由仍只在对应文件存在时注册，正常发布包不注册开发路由。

## 0.5.2 — 2026-12-18

### 完整 I18N：设置页之外的界面也随 DSH 语言切换

- i18n 新增 `ui` 命名空间（8 种语言 × 25 个 key），覆盖图标列/图标库/右键菜单/工作区换图标/底部折叠条/旧版警告：欢迎提示 `home`、导航标签、握把提示、设置按钮、收起/展开、`picker.*`、`menu.*`、`workspace.*`、`footer.expand/collapse`、`legacy.alert`。
- `rail.js` 全部 `zh ? … : …` 硬编码改为 `dshstUI(key, params)`；图标选择器标题使用 `{name}` 占位符（`picker.title`）而不是拼接；`plugin.js` 旧版警告与工作区右键项「更改文件夹图标…」也走 `ui.*`。
- 底部折叠条的 `aria-label/title` 跟随宿主语言：组件挂载时取一次当前语言，同时订阅 locale 服务并登记到语言等待队列，语言切换即时刷新。
- 握把原先同时有原生 `title` 和自定义 tooltip，悬停会出现两个提示；移除重复的 `title`，只保留统一主题化的 `.dshst-railTip`。
- 图标库名称：简体中文继续显示精选中文名；其余语言用 Lucide 官方英文图标 id 生成可读名（如 `Map Pin`），搜索仍同时匹配 key、英文名、中文名、别名与关键词。
- 打开设置时的旧构建账户菜单兜底匹配扩展到 8 种语言的「设置/偏好」词；`tests/i18n.test.mjs` 新增 `ui` 全语言覆盖/非空、占位符一致与动态切换断言（19/19 通过）。

### README 素材高清重拍（实机，虚拟头像 Ada）

- 全部截图在本机 DSH + 最终 0.5.2 构建上实拍，账户头像与昵称替换为合成的紫蓝渐变字母头像与化名 **Ada**；其余为真实界面。
- 更新 `hero-1280x640.png`、`sidebar.png`（四态：原生插件关闭 / 紧凑原生 / 悬浮条/ 折叠态）、`settings.png`（840×2628 完整长页，含总开关、底部操作区/账号入口缩放）。
- 新增独立素材：`native-off.png`、`compact-native.png`、`floating-bar.png`、`collapsed.png`、`rail-menu.png`、`workspace-icon-menu.png`、`icon-library.png`、`rail-drag.png`、`rail-reorder.png`。
- 中英文 README 顶部重写：视觉画廊、素材说明、侧栏管理总开关、底部操作区与账号入口、I18N 范围、0.5.2 安装/升级/FAQ/边界同步更新。

### 新功能：设置页「侧栏管理」总开关

- 设置页最上方新增「侧栏管理」分组与一枚 `role="switch"` 滑动开关「启用侧栏管理」，右侧显示「已启用 / 已停用」；状态存为 `enabled`，默认 `true`，旧存储记录缺字段按启用处理，全部恢复默认会重新启用。
- 关闭后回到 DSH 原生侧栏：React 不再渲染自绘图标列、提示、管理菜单、图标选择器、拖动幽灵与收起恢复把手；命令式注入的折叠条和自定义工作区字形立刻隐藏并移除属性；右键工作区菜单里的「更改文件夹图标…」不再出现。
- 所有侧栏改造的 body 属性/变量停止发布并清理：会话树缩放与行高、正文与终端排版、底部操作区与账号入口缩放、底部折叠态、原生折叠占位。原生 `panelList`、`regionArea` 左缩进、`scrollFade` 与会话列表 `padding-bottom:16px` 的规则也都加了 `:not([data-dshst-off])` 门控，因此原生布局、渐隐和留白一并还原。
- `data-dshst-ui` 在停用时仍保留，仅用于本插件自己的设置页样式；停用状态用独立属性 `data-dshst-off` 表示。因此设置页始终能打开并重新启用，已保存的样式、缩放、折叠状态、自定义图标与工作区图标不会被清掉，重新开启即恢复。
- 卸载清理会移除 `data-dshst-off`；`tests/store.test.mjs` 新增总开关默认值/布尔清洗用例，`scripts/check.mjs` 增加开关 UI、停用门控与恢复路径断言。

### 图标列右键菜单

- 显隐标记从 `✓` 文本改成 Lucide `pin` 图钉图标（`dshstGlyph('pin', 14)`）：显示中的条目右侧是一枚强调蓝图钉，隐藏的条目留空；`.dshst-menuCheck` 改为固定 16×18 的居中网格。
- 用户可见文案统一使用「悬浮条」/ 各语言的 floating bar 说法：菜单最后一项为「恢复默认（顺序 / 显隐 / 图标 / 悬浮条位置）」，英文为 “Reset to defaults (order / visibility / icons / floating bar position)”。
- 设置页底部说明同步改写：八种语言统一使用各自的浮动条说法，中文为「悬浮条是圆角胶囊状的浮动图标列。」；折叠条提示改为通用的「展开 / 收起底部操作区」。

### 新功能：底部操作区与账号入口独立缩放

- 新设置分组「底部操作区与账号」，两行滑杆，范围 0.70×–1.60×、步进 0.01、100% 为原生，拖动实时预览并自动保存；`dshstSanitizeState` 负责截断/两位小数取整，旧 `localStorage` 记录缺字段时回落为 1。
- `footerScale`：只对 `[data-dshst-part~="footer-actions"]`（原生 `SidebarRoot` 的 `footerActions` → `sidebar.footer.action` 列表槽）和插件注入的 `.dshst-footToggle` 折叠条应用 `zoom`。
- `accountScale`：只对 `[data-dshst-part~="settings-area"]`（原生 `settingsArea` → `sidebar.settings`，账号/设置入口）应用 `zoom`。
- 两个缩放都不选中 `region-area`（会话树）或 `.dshst-rail`（图标列）。原生 `footerActions` / `settingsArea` 本身是 `width:100%`，CSS zoom 下视觉宽度仍等于侧栏列宽，只有高度按比例变化并参与正常文档流。
- 命名不再绑定计费插件：`dsh-cost-meter` 只是往 `sidebar.footer.action` 里渲染计费卡；没装这类插件时该槽为空，调 `footerScale` 不会产生可见变化（只影响折叠条），也不会报错。存储字段为 `footerScale` / `accountScale`，CSS 变量为 `--dshst-footer-scale` / `--dshst-account-scale`。
- 卸载清理列表、`resetAll`、静态检查与 `tests/store.test.mjs` 的默认值/截断/取整断言同步更新。

### 收紧底部留白（上一轮确认的第 1 条）

- bridge 新增两个部件标记：`scrollFade → scroll-fade`、`list → workspace-list`。
- 隐藏原生 `.scrollFade`（底部 24px 渐变），并把会话树列表 `.list` 的 `padding-bottom:16px` 归零（它原本只为垫开这层渐变）。
- 只改会话树列表自身的底部内边距；`footArea` 仍是 `flex:none` 的正常流，计费卡/其他底部操作插件多一行信息或调大 `footerScale` 时，只会让 `footArea` 变高、`scrollRegion`（`flex:1`）可用高度变小，不会裁掉或挤压计费卡本身，也不会盖住折叠条。极端情况下底部总高超过侧栏时由侧栏自身裁剪，需要调小缩放。

## 0.5.1 — 2026-12-18

### 修：重启 DSH 后图标列迟迟不出现、要交互一下才出来

根因在宿主部件标记（bridge）的启动时序，不在 `inject`：

- `dshstInstallParts()` 只在 `apply` 当时查一次 `[data-slot="sidebar"]` 并遍历打标；查不到就交给 `dshstWatchSidebar` 每 500 ms 重试。
- 重试到槽后只做 `observer.observe(slot)` —— MutationObserver 只报告之后的变更，不报告槽里**已经存在**的子树。于是已经渲染好的 `_scrollRegion` 等节点一直没有被打上 `data-dshst-part`。
- `SidebarRail` 要测量到 `[data-dshst-part~="scroll-region"]` 才有 `geom`；而 `.dshst-rail` 只在带 `data-dshst-ready` 时才显示（否则 `display:none`），于是图标列一直藏着。
- 之后只有某个落在「scrollRegion 的祖先」上的 class/属性变化（通常来自一次点击、开合或切换等交互）才会让 `walk` 覆盖到 scrollRegion，图标列才“忽然加载好”。
- `inject` 缩到 `['slots']` 后 `apply` 更早，更容易碰上「槽尚未挂载」，现象因此更容易出现。

修法：

- `dshstWatchSidebar` 在 attach（槽首次找到或重挂）后同步回调 `callback([], slot)`，让 owner 做首轮遍历；
- bridge 的回调接住 `attachedSlot`：立刻 `walk(attachedSlot)` + `attachCenters()`，不等后续 DOM 变化；
- 重试间隔 500 ms → 200 ms（只在槽未挂载时短暂轮询，找到即停）；
- rail 的 watcher 首次回调会 `schedule()` 一次测量，滚动区被标记后下一帧即可拿到 `geom` 并打开 `data-dshst-ready`；
- 新增 `tests/bridge.test.mjs` 三条用例（槽晚到 / 槽已在 / 槽晚到后已存在子树立即打标），`scripts/check.mjs` 加对应断言，`npm test` 16/16 通过。

实测（DSH 0.3.0-rc.3 桌面版，带埋点的同源构建）：

- 热刷新：`apply-start` 在 t≈0.47 s，`sidebar=false scoped=0`（确认槽尚未挂载）；`rail-render-first` t≈2.24 s；修复路径让 `rail-geom-ready` 在 t≈2.38 s 到达，早于第二次 `apply`（≈2.41 s）与首次焦点事件（≈2.83 s）。A/B 注释掉 attach 首轮回调后，首轮拿不到几何，只能等第二次 `apply` 后（t≈2.34 s）才 ready。
- 冷启动：用户连续两次完全退出并启动 DSH，均直接点开就加载，无需任何交互（unlag 日志记录到两次启动与界面重建）。

### 启动提速：`inject` 只等必需服务 `slots`

- 原 `inject: ['slots','layout','contextMenus','locale']` 要四项全就绪才执行 `apply`；提供 `layout` 的 `dsh-client-ui-layout` 与提供 `contextMenus` 的 `dsh-client-ui-context-menu` 没有 `immediately`，属于后一批加载，插件脚本第一批到达却一直空等它们。
- `inject` 缩为 `['slots']`；`apply` 在 slots 就绪时立即执行、注入样式并注册 `shell.overlay` / `settings.section`。
- `layout`：点击时经 `ctx.get('layout')` 现取（`dshstGetLayout()`），不再在启动时缓存。
- `locale`：先用 `ctx.get('locale')` 取一次，取不到则界面回退到 `navigator.language`；另开子注入 `ctx.inject(['locale'], …)`，服务到达时 `dshstBindLocaleService()` 绑定并唤醒已挂载的订阅组件（`dshstLocaleEpoch` + waiters），语言切换保持实时。
- `contextMenus`：改为子注入 `ctx.inject(['contextMenus'], …)`，服务一到就注册「更改文件夹图标…」菜单项，不再阻塞挂载。
- 实测 `client.js` 编译 + factory 求值约 3 ms（275 KB 未压缩）；热刷新中 `apply-start` 时 `layout` / `locale` 仍为 `false`，确认不再等待它们。
- 冒烟验证（无 layout / locale / contextMenus 的桩环境）：仅给 `slots` 即可 `apply` 成功，四个槽注册齐全，两个子注入登记为 `locale`、`contextMenus`，服务到达后菜单项正常注册。

### 安装方式

正式版由 npm 安装（`dsh-sidebar-tuner@0.5.1`）；开发或测试新功能期间临时用 `link:`，每次发版后切回 npm 安装。
## 0.5.0 — 2026-12-18

### 正式版

- 0.5 纯客户端插件重写版正式发布：紧凑原生与悬浮条图标列、图标库与工作区文件夹换图标、折叠收起与拖动、会话树缩放/行高/图标间距、正文排版、终端连字、计费卡折叠、原生设置页与恢复默认。
- 正式版版本号 `0.5.0`，支持在 DSH 插件管理页按包名 `dsh-sidebar-tuner@0.5.0` 安装；后续正式版由原生插件管理页显示更新。

### 设置页 I18N

- 设置页全部用户可见文案迁出 UI 代码，按命名空间 `settings.*`（共享单位 `common.*`）组织为 key；版本号使用 `{version}` 占位符插值。
- 绑定 DSH 宿主 `ctx.locale` 服务并订阅语言快照，随 DSH 语言切换实时重渲染，不再依赖浏览器语言。
- 补全 DSH 全部 8 种内置语言：简体中文、English、日本語、Español、Français、Deutsch、Русский、Português；未知语言回退 English。
- 数值与单位改走 `Intl.NumberFormat`，日期走 `Intl.DateTimeFormat`，复数辅助走 `Intl.PluralRules`。
- 设置页控件改为弹性换行布局，使用 `text-align:start/end`、`padding-inline` 等逻辑属性与 `dir="auto"`，长文案（德语/俄语等）不挤压控件。
- 新增 `tests/i18n.test.mjs`：8 语言 key 覆盖、占位符一致性、UI 无硬编码文案、locale 切换与 Intl 格式化测试。

### 文档与截图

- 中英文 README 改写为面向用户的正式版文档：npm 包名安装、GitHub Release、多语言支持说明、升级与已知边界；移除本地 `link:` 安装方式。
- 截图重制：`sidebar.png` 改为「无插件原始状态 / 紧凑原生 / 悬浮条」三栏并排对照；`hero-1280x640.png` 使用 HarmonyOS Sans SC 重新渲染；`settings.png` 为 0.5.0 完整设置页单图（图标列/会话树/正文排版/终端连字/恢复默认），替代旧的 `panel.png` 与 `settings-typography.png` 两张分段截图。
- 截图只替换底部账户头像与昵称为中性占位 `demo-user`，其余为真实界面。

## 0.5.0-alpha.10

### 文档与截图更新（0.5 重写版）

- `README.md` 与 `README.en.md` 全面重写为 `0.5.0-alpha.10` 客户端插件版：当前 alpha 状态、两种图标列风格/三档宽度×三档图标大小、图标间距、主题色选中高亮、紧凑原生折叠 48px 让位、悬浮折叠收起把手、悬浮条拖动上下限、Lucide 1.94.0 + 搜索型选择器、工作区文件夹右键换图标、计费卡折叠、会话树缩放/行高、正文排版（行高/字距/字重/OpenType）、终端连字、设置页全部恢复默认/仅恢复自定义、localStorage 状态与旧 override.json 迁移、npm 原生更新来源与 link 副本限制、开发热重载与已知边界。移除旧 0.4.x 的字体/五页面板/`override.json` 写入/`live.css` 等过时说明。
- 截图全部替换为当前 alpha.10 实机画面：`hero-1280x640.png`（基于真实侧栏与正文排版设置截图重新排版的 hero）、`panel.png`（原生设置页上半：图标列/会话树/正文排版开头）、新增 `settings-typography.png`（正文排版全块/终端连字/恢复默认/自定义）、`sidebar.png`（悬浮 rail + 工作区自定义图标 + 计费卡实机侧栏）。`screenshots.json` 同步列出 4 张截图。
- `examples/cordis.patch.example.yml` 从旧 config 字段改为 0.5 本地 bundle 安装说明；明确所有设置存 `localStorage['dsh-sidebar-tuner:state']`、旧 override.json 仅一次性只读迁移。

### 热修复：紧凑原生折叠态 rail 重叠会话标题/标签

- **根因**：宿主紧凑折叠时会把原生侧栏列收为 0，主内容列从 x=0 开始；自绘原生折叠 rail 仍按几何固定在 left=8、宽 40（x=8..48），于是压住会话标题与标签页。悬浮条的折叠重叠此前用“收起把手”规避，紧凑原生方案没有让位。
- **修复**：`SidebarRail` 在 `nativeCollapsed = collapsed && !floatingStyle` 为真时给 body 加 `data-dshst-native-collapsed`（退出折叠/卸载清理）；CSS 对非 drawer 的中心列 `[data-dshst-part~="center-col"]` 加 `margin-left: 48px`，由宿主 frame 的侧栏底色填出这个折叠栏，rail 留在栏内，会话标题/标签/正文整体右移不再被覆盖。悬浮条、展开态、drawer 原生布局均不受此规则影响。
- 实机（当前紧凑原生 + 侧栏折叠）：重载后 rail 在 x≈10–48；会话标题与标签页从约 x=68 起显示，完整可见、不与任何图标重叠；rail 按钮仍可点击，右上文件面板布局正常。

### 热修复：悬浮条下「图标间距」无效

- **根因**：基础规则已改成 `gap: var(--dshst-user-gap, var(--dshst-gap))`，但悬浮条选择器 `body[data-dshst-ui] .dshst-rail.dshst-rail--floating[data-dshst-ready]` 的优先级更高，仍写着固定 `gap: 4px`，把内联 `--dshst-user-gap` 覆盖掉；紧凑原生样式不受影响。
- **修复**：该规则改为 `gap: var(--dshst-user-gap, 4px)`——未设置时仍为悬浮默认 4px，设置后 0–12px 立即生效。静态检查新增 悬浮条分支必须使用该变量的断言。
- 实机重载后：默认状态 `railGap=null`、`--dshst-user-gap` 为空、计算 `gap: 4px`（与原来一致）；临时写入 `railGap=10` 重载可见 rail 行间距明显变松；验证后已恢复原始 `railGap=null` 状态并关闭 DevTools。

### P0：会话树 rowHeight 与图标间距

- `store.rowHeight` 24–40px（默认 32，步长 1），设置页「会话树」新增滑块「会话树行高」；仅覆盖展开态 `region-area` 内 `[data-row-key^="workspace:"]`、`[data-row-key^="session:"]` 的行高，搜索卡片/底部计费卡不受影响。body `--dshst-row-height` + `data-dshst-row-height` 门控；实机把 32px 调到约 29px 后工作区/会话行明显变紧，再恢复 32px。
- `store.railGap` 0–12px（整数）或 `null`=跟随样式（紧凑原生 2px / 悬浮条4px）；rail 内联 `--dshst-user-gap`，CSS `gap: var(--dshst-user-gap, var(--dshst-gap))`；设置页「图标间距」滑块 + 值显示 +「默认」按钮，拖动保存显式值、点默认回到 null；全部恢复默认同步复位行高 32 / 间距 null。

### NFR-3/4：观察器收敛到侧栏槽与中心列壳

- bridge 新增 `dshstSidebarSlot()` / `dshstWatchSidebar(callback, options)`：只 observe `[data-slot="sidebar"]`，未挂载时 500ms 重试一次并立即 clearInterval；slot 被替换时自动重挂。bridge part tagging、中心列 token（只观察 center 父壳 childList 与自身 class）、`dshstInstallFootToggle`、`dshstInstallWorkspaceIcons`、`SidebarRail` 几何测量全部由整页 `document.body childList+subtree` 改为侧栏作用域；流式输出修改对话 DOM 不再触发这些 observer。rail 几何 effect 依赖 `store.footFolded` 重新测量 footerTop（不再通过观察 body 属性获知折叠）。
- 静态检查新增观察器作用域断言（确认旧 body observe 串已消失）。尚未做 NFR-5 原生拖拽/空闲 CPU 实测。

### FR-7：旧 override.json 迁移 + 旧宿主互斥

- 宿主 `index.js`：仅当插件目录存在 `override.json` 时注册只读 `GET /sidebar-tuner-legacy/config`（白名单字段，不写文件），dev revision 路由仍只在 `.dev-hot` 时存在。
- 客户端 `dshstMapLegacyOverride`：仅当 localStorage 无 `dsh-sidebar-tuner:state`（真正从旧版升级）时异步读取一次；映射 `listScale`、`railWidth→紧凑/舒适/宽`、`foldedGap→railGap`、`terminalLigatures`，以及现已恢复的正文排版字段；旧图标 `rowHeight 24–36` 不映射到新会话树行高，其余退役字段丢弃；已有 alpha 状态不覆盖。实机当前旧 override 含 `listScale 0.95 / railWidth 46 / foldedGap 0 / terminalLigatures true / fontFeatures ['tnum']`，可作为后续真实升级验证夹具（本次未清空现有新状态触发实机迁移，由单测覆盖）。
- `dshstApply` 入口与挂载 1.5s 后检测旧 0.4 标记（`data-dst-*`、`#dst-rail-entry`、旧 `tuner.css` link）：发现后不挂载或清理自身、console + alert 提示卸载旧插件。旧插件若晚于 1.5s 才挂载仍是边界。

### P1：终端连字、拖动边缘自动滚动、键盘增强

- `store.terminalLigatures` 默认 false；`body[data-dshst-terminal-ligatures]` 时 `.xterm { font-feature-settings: "calt" 1, "liga" 1 !important; }`；设置页「正文排版」下方新增「终端连字」关闭/开启分档；不改终端字体/字号/字距。
- rail 图标条目拖动：指针距 rail 顶/底 28px 内启动 rAF 自动滚动（越靠边越快，每帧最多 8px，滚到边界自动停）；每帧用最新指针坐标重算落点；pointerup/pointercancel/卸载停止 rAF；新增 `reorderAtY` 共享换位逻辑。
- 右键管理菜单：打开聚焦首个可用按钮、关闭恢复原焦点；↑/↓ 循环、Home/End 跳首尾、Tab 关闭；配合既有 Esc/点外关闭。
- 图标选择器：`onPickerKey` 在原生选项与图标格子之间上下左右/Home/End 聚焦（搜索框内左右/Home/End 保留光标语义，↓ 进入网格）；底部新增「使用原生图标」「恢复默认」两个按钮；保留搜索、Esc、点击即选。分类/最近/悬停预览/显式确认仍未做。
- 版本升 `0.5.0-alpha.10`，设置页副标题同步。新增 `npm test`（`node --test tests/*.test.mjs`）6 项 store 单测通过：默认值、上下界夹紧、非法值回落、旧字段映射/不误映射、legacy 边界、排序稳定。

## 0.5.0-alpha.9

### 工作区右键菜单项补图标

- 「更改文件夹图标…」动作增加 `icon: { key: 'sidebar-tuner.workspaceIcon' }`；通过 `ctx.slots.inject('contextMenu.icon')` 注册同名 React 字形组件，渲染内置 Lucide `palette`（16px、currentColor），与图标列右键「更改图标…」的调色板图标一致，在原生菜单中随主题着色/对齐。

### 文案调整：设置页统一称呼「悬浮条」

- 样式分段按钮统一为 **悬浮条**（英文 `Floating bar`）；悬浮条启用时的说明开头统一为 `悬浮条：…`。
- 设置页底部小字统一为 **「悬浮条是圆角胶囊状的浮动图标列。」**；英文同步说明 floating bar 是圆角胶囊图标列。
- 内部 `railStyle='floating'` 键、CSS 类名与既有用户设置保持兼容。

### 热修复：会话树缩放时右侧被裁剪

- **现象**：`listScale` 调到 95%（任何 ≠100% 都会发生）时，工作区标题右侧的搜索/筛选/新建文件夹按钮被侧栏右缘裁掉。实机测量（sidebar 宽 308、scrollRegion 宽 292、rail 36、zoom 0.95）：`region-area` 视觉宽 271.4、right=315.4，超过 `scrollArea` 裁剪边 306 约 9.4px。
- **根因**：CSS `zoom` 下百分比宽度按「网格轨道宽 ÷ zoom」解析；原式 `width: calc((100% − railW) × inv)` 等于 `G/s² − W/s`，把缩放系数多除了一次，`s<1` 时视觉宽度 `G/s − W` 超出可用轨道，`s>1` 则留空。`margin-left: W×inv` 本身正确。
- **修复**：改为 `width: calc(100% − railW × inv)`（`inv = 1/s`）。换算后 pre-zoom 宽度 `G/s − W/s`，视觉宽度 `= G − W`，与缩放倍数无关；留位视觉恒为 `W`。
- **实机复测（用户当前 95% 状态）**：`regionArea` rect `[left 44, width 265, right 309]`，与 `scrollRegion` 右缘 309 精确对齐，≤ `scrollArea` 裁剪边 315；放大截图确认「工作区」右侧的搜索、筛选、新建三个按钮及会话行右侧「¥0 5分钟」完整显示、无裁剪。静态检查新增该正确公式并禁止旧式。

### 恢复「会话树缩放」

- `store.listScale` 0.70–1.60（步长 0.01，默认 1.00，百分比显示 70%–160%）；设置页新增「会话树」分组与滑块，实时生效并自动保存。
- 仅作用于展开态、非 drawer 的 `[data-dshst-part~="region-area"]`（工作区/会话树）。body 写入 `--dshst-list-scale`、`--dshst-list-scale-inv = 1/scale` 与 `data-dshst-tree-scaled`；CSS `zoom` 缩放内容，宽度与 rail 留位 `margin-left` 乘以倒数补偿，视觉仍精确占满原轨道（不溢出、不挤压悬浮 rail / 正文 / 计费卡）。折叠态区域本身隐藏，不受影响；drawer 保持原生。
- 实机：设置页将滑块从 100% 调到约 130% 后，仅工作区/会话树文字、行高与图标同步放大且限制在侧栏列内（长标题自动省略），悬浮 rail、对话正文与底部计费卡保持原尺寸；点击滑轨恢复 100% 后布局还原。

### 恢复「正文排版」

- 设置页新增「正文排版」分组：
  - **正文行高** `contentLineHeight`：默认 0 = 跟随原生；切到自定义设 1.50×，滑块 1.10–2.40（步长 0.05）。只作用于 `center-col` 内 `p/li/blockquote/dd/dt/td/th`。
  - **字距** `letterSpacing`：-0.05–0.08em（步长 0.005，0=原生），显示带符号三位小数 em。
  - **字重** `fontWeight`：0=跟随原生；滑块 50–900（步长 50）。
  - **OpenType 特性** `fontFeatures`：`calt` / `case` / `tnum` / `ss01` / `cv11` 独立多选，主题色高亮激活态。
- 字距/字重/OpenType 作用于 `center-col` 内正文文字块（段落、列表、引用、表格与标题）；**不接管代码块、终端、字体族与字号**。全部通过 body 变量 + `data-dshst-body-*` 属性门控，设置 0/空即恢复原生；卸载插件清理全部属性与变量。
- bridge 新增 `centerCol → center-col` token（含 body 外部观察与 remount 重打标），CSS 不出现哈希子类选择器。
- 实机：重载 alpha.9 后设置页正确渲染「会话树缩放 100%」「正文行高 跟随原生/自定义」「字距 / 字重滑块」「OpenType 特性 chips」；点击 `tnum` 进入主题色激活态并写入状态，再次点击取消，退出后无残留。

### 工作区文件夹图标右键自定义

- `plugin.js` 注入 `contextMenus` 服务并注册原生工作区菜单贡献 `sidebar-tuner.workspaceIcon`（target `workspace`, order 180）：右键会话树中工作区行/文件夹图标或该行省略号菜单，在「重命名」之后出现「更改文件夹图标…」。`run` 通过 `dshstRequestWorkspacePicker` 通知 overlay 的 `SidebarRail` 打开同一个 `IconPicker`，带独立文案与「原生文件夹图标（默认）」选项。
- `store.workspaceIcons = { workspaceId: iconKey }`，只接受图标库已知 key；选择即写入 localStorage，原生选项删除该条。`dshstInstallWorkspaceIcons()` 观察 body `childList` 与 store：在 `[data-row-key^="workspace:"]` 的原生 folder slot 设置 `data-dshst-ws-icon`（CSS 隐藏原生 svg），追加 `.dshst-wsGlyphNode`（`dshstGlyphMarkup(key,16)` 序列化的库 SVG）；不替换 React 子节点，折叠/展开/重挂载后自动补回，颜色继承原生 active/tertiary，hover 换 chevron 逻辑照常。卸载清理全部属性与注入节点。
- 实机：右键 `gitrepository` 文件夹图标，原生菜单显示「重命名 / 更改文件夹图标… / 在文件夹显示 …」；点击后弹出「更改图标 · gitrepository」选择器；选调色板图标后会话树该工作区文件夹立即变为该图标（当前工作区高亮主题蓝）；再从同一菜单选择「原生文件夹图标（默认）」成功还原。

### 设置页「恢复默认」

- 新增独立「恢复默认」分组：
  - **全部恢复默认**：一键重置 railStyle/default、railWidth/comfortable、iconSize/medium、floatingOffset/0、footFolded/railFolded=false、listScale/1、contentLineHeight/letterSpacing/fontWeight=0、fontFeatures=[]、workspaceIcons/icons={}、order/hidden=[]；随后自动重新计算并保存所有变量/CSS 状态。
  - 原「自定义」区保留，改名「仅恢复自定义默认」：只清 order/hidden/icons/workspaceIcons/floatingOffset/railFolded，不动外观与缩放/排版；`customized` 现在也计入 workspaceIcons 与 railFolded。
- 实机：设置模态滚动可见 OpenType 五个 chips、「全部恢复默认」按钮与说明、以及「仅恢复自定义默认」按钮。

## 0.5.0-alpha.8

**选中的图标使用 DSH 主题色高亮**

- 新增 `--dshst-accent: var(--dsw-alias-state-business-primary, #4176e6)`（宿主主题业务主色，亮/暗主题自动切换）。
- 活动面板的 rail 图标：颜色改为主题色，底为 14% 主题色透明叠层；hover 仍保持 18% 主题色叠层与主题色图标。覆盖默认紧凑展开、原生外观折叠、悬浮条玻璃胶囊展开/折叠四种外观（各样式专属的灰色/墨色 active 规则均已改为主题色分支）。
- `activePanelId === null`（对话/首页）时主页按钮也带 `is-active` 与 `aria-current="page"`，同样以主题色高亮；切换到其它面板时高亮转移到对应条目。
- 图标选择器：当前生效的图标卡片 / 格子用主题色着色 + 13% 主题色底 + 主题色内描边；`✓` 检查标保持主题色。
- 实机：重载 alpha.8 后当前对话首页图标（house）以 DeepSeek 蓝 + 浅蓝圆底高亮显示，其余图标仍为墨色/65% 淡墨；静态检查新增主题色高亮断言全部通过。

## 0.5.0-alpha.7

### 悬浮条拖动上下限

- 悬浮条悬浮 rail 的纵向可拖动范围收紧为：**上限 = 默认锚点 `geom.top`**（不能再向上盖住品牌/新会话区）；**下限 = 计费卡区域 `foot-area` 顶部 − 8px − rail 实际高度**（整条 rail 始终停在计费卡上方）。握把拖动、方向键 ↑/↓ 使用同一 `gripBounds()`。
- `railHeight` 由 ResizeObserver 跟踪；`footerTop` 在每次测量（resize / MutationObserver，含 `data-dshst-foot-folded` 变化）时从可见的 `footArea` 更新，折叠 sidebar 后保留上次值。窗口缩放、计费卡折叠/展开、条目数量变化导致越界时，渲染用 `effectiveOffset` 夹紧并通过归一化 effect 把 `store.floatingOffset` 回写为夹紧后的值；拖动过程中不回写。旧版无限制拖出的过大偏移在加载后自动收进新范围。

### 计费卡区域折叠按钮（FR-5）

- `dshstInstallFootToggle()` 在原生 `footArea` 顶部（`footerActions` 之前）注入 `.dshst-footToggle`：18px 高的通栏细条，居中 14px Lucide `chevron-down`；展开时箭头朝下，折叠时 `rotate(180deg)` 朝上，过渡仅 `background-color/color .12s` 与 `transform .18s`，reduced-motion 关闭。
- 折叠只隐藏 `[data-dshst-part~="footer-actions"]`（计费/配额卡），`settingsArea` 头像完整保留。状态存在 `store.footFolded`，挂在 `body[data-dshst-foot-folded]` 上驱动 CSS；同时写旧键 `localStorage['dst-foot-folded']` 并兼容读取旧插件留下的值（本机旧值 '1' 首次加载自动迁移为折叠态）。恢复默认会清除自定义（含位置/收起），但折叠按钮是独立状态；插件卸载时移除注入节点、属性与监听。
- 注入器同时监听 `childList`（React 重建 footer 时补插）与 `data-dshst-part` 属性变化（冷启动时 bridge 后打标签也能插入）；卸载清理 observer/rAF/按钮。
- 实机：首次重载因本机旧 `dst-foot-folded=1` 自动进入折叠态——计费卡全部隐藏、头像保留、左缘细条显示朝上箭头；点击细条后计费卡全部展开、箭头翻为朝下；再次收起/展开正常。

### 折叠态 悬浮条可收起（避免遮挡会话时间线）

- 折叠态 悬浮条 底部（齿轮下方）新增 `chevron-left` 按钮「收起图标列」；点击后 `store.railFolded=true`，整条胶囊隐藏，只在窗口左缘（x=0..14）留下一个 14×44px 的玻璃恢复把手 `.dshst-railUnfold`（右半圆角、`chevron-right`，hover/focus 提亮）；点击把手 `railFolded=false` 完整 rail 立即恢复。把手尽量贴左缘，不再遮住时间线圆点/引导线。
- `railFolded` 只在「悬浮条样式 + sidebar 折叠态」生效；展开 sidebar 时自动显示完整 rail（偏好保留，下次折叠仍收起，直到点把手或恢复默认）；原生紧凑折叠方案不渲染该按钮与把手。
- 实机：折叠态 悬浮条 底部出现 `<` 按钮；点击后 rail 消失、左缘仅剩 14px 玻璃恢复把手、时间线完整可见；点击把手完整 rail 恢复；全程无右键菜单/换图标能力丢失（展开 rail 时）。

## 0.5.0-alpha.6

### 热修复：冷启动后原生样式图标列与会话树重叠 / 折叠按钮恢复原始状态

- **根因**：冷启动时宿主 `regionArea` 从侧栏自身内边距起排（约 x=8，行内文字 x≈20），并不自带给自绘 rail 的左侧留位；此前误以为宿主已缩进而删掉了让位规则，导致展开态原生样式 rail（或 悬浮条默认锚点）压在「工作区」标题与会话树上。只有旧会话中某些临时布局看起来正常。
- **修复**：SidebarRail 在 `store.railWidth` 变化时把选定宽度写入 `document.body.style['--dshst-rail-w']`；CSS 在展开态、非 drawer 时给 `[data-dshst-part~="region-area"]` 加 `margin-left: var(--dshst-rail-w, 40px)`。rail 占 `left=rect.left` 到 `left+W`，会话区从 `rect.left+W` 起、叠加宿主行内边距后文字约 `W+20px`，与 rail 右缘保留约 12px 间隙；紧凑 36 / 舒适 40 / 宽松 48 三档都会让位，原生与 悬浮条样式共用。折叠态原生方案隐藏 regionArea、悬浮条方案悬浮覆盖左侧条，均不需要额外偏移；窄窗 drawer 不加此 margin。
- **左上角折叠按钮恢复原始状态**：删除之前为对齐菜单文字而加的 `html[data-windows-titlebar] body[data-dshst-ui] [data-sidebar-toggle] > svg { translate: 0 2px; }`，不再对原生折叠按钮或其图标注入任何位移/样式，按钮完全由宿主绘制（此前 alpha.4 记录的「对齐 2px」已回退）。
- 实机：冷启动重启 DSH（窗口 1920×1032，悬浮条状态保留了用户拖动的纵向偏移）→ Ctrl+R 重新加载新生产包（窗口 1282×821）→ 「工作区」及会话列表相对 rail 明显右移，文字从约 x=20 变为约 x=61，rail 位于 x≈10–52，不再重叠；三个宽度档共用同一变量。静态检查改为断言「不注入 data-sidebar-toggle 样式」与「region-area 显式 margin-left + 运行时写入 --dshst-rail-w」。

**悬浮条纵向定位图标列支持上下拖动定位（并记住位置）**

- 悬浮条样式下胶囊顶部新增握把 `.dshst-railGrip`（三点 `ellipsis` 图标，`cursor: ns-resize`，仅 悬浮条渲染；原生样式/原生折叠方案不显示）。
- 拖动握把：pointer capture 实时预览 `top`（8px 粒度），范围夹在标题栏下方（`titlebarHeight + 8`）到视口底部上方 8px；`pointerup` 把相对锚点的偏移 `floatingOffset` 写入 `dsh-sidebar-tuner:state`；`pointercancel` 回滚到拖动前值。松开后不触发条目点击或排序。
- 键盘：握把可聚焦（`role="button" tabIndex=0`），`ArrowUp / ArrowDown` 每次移动 8px 并立即持久化；悬停/聚焦显示提示「上下拖动调整图标列位置（方向键微调）」。
- 持久化与重置：state 新增 `floatingOffset: 0`（px，清洗为非有限值以外的 ±4000 夹紧）；「恢复默认」（右键菜单与设置页）同时把 悬浮条位置复位为 0；悬浮条位置非零时设置页「恢复默认」按钮视为可用。
- 与折叠解耦：悬浮条折叠方案继承同一偏移，悬浮 rail 折叠前后仍停在用户设定的位置；原生方案忽略该偏移。
- 实机：热重载到 alpha.6 后 悬浮条胶囊顶部出现三点握把；DevTools 派发真实 PointerEvent 序列（pointerdown → 10×pointermove → pointerup，偏移 +160px）→ rail 整体下移到新位置并写入 state（CUA 的 window-message drag 不产生真实 pointer 事件，故用页面内 PointerEvent 验证同一处理链）；随后在握把上派发 20 次 ArrowUp → 偏移逐次 −8px 回到 0，rail 回到默认锚点，证明键盘路径与持久化复位正常。静态检查新增 alpha.6 断言全部通过。

> 注：本机 DSH 的 CUA 窗口级 `drag` 只发送鼠标消息，不会触发 React `onPointerDown`，因此条目拖拽排序与握把拖动均需真实鼠标或页面内 PointerEvent 才能驱动；真实鼠标会产生 pointer 事件。此前「拖拽排序已验证」的结论应以此更正：排序代码路径与此处握把一样仅由 PointerEvent 验证，尚未用真实硬件鼠标完整实测。

## 0.5.0-alpha.5

折叠态由自绘 rail 接管并直接继承展开态样式；消除 悬浮条悬浮 rail 在折叠动画中的额外负担；完成折叠卡顿与帧间隔实测。

### 折叠态接管、继承展开态样式、折叠卡顿治理与帧间隔实测

**折叠态不再交还原生 panelList**

- 展开与折叠两态都由自绘 rail 接管；原生 `panel-list` 仅在 `body[data-dshst-ui]:not(:has([data-sidebar-drawer]))` 下隐藏，窄窗 drawer 打开时恢复原生列表并隐藏自绘 rail（修正此前 drawer 下原生面板列表也被隐藏的问题）。
- 折叠态右键菜单、逐个换图标、图标选择器、拖拽排序、悬停提示全部可用（实机折叠态右键「插件/自动化任务」等条目，菜单正常列出管理项）。

**折叠态直接继承展开态样式（一个 `railStyle` 驱动两态，无独立折叠样式设置）**

- `railStyle=default`（紧凑原生）→ **原生图标列折叠方案**：折叠时 rail 回到侧栏顶部原生折叠位置；几何取原生折叠值（40px 列、36px 圆角按钮 `--dsw-radius-md`、2px 间距、主文字色、透明底），首图标字形中心 y≈64、中心 x≈28，与原生折叠 rail 像素位置一致；仍是自绘 rail，所以右键/换图标照常可用。
- `railStyle=floating`（悬浮）→ **悬浮方案**：rail 与折叠动画彻底解耦，折叠全程停在展开时位置（left=8, top≈136/实测 scrollRegion.top）完全不动，外观延续 80% 半透明玻璃胶囊 + 内描边/柔影；折叠只收起会话区，主内容区由宿主向左扩展。实测折叠前后 rail 坐标不变（对齐截图像素：首图标中心仍在 y≈155）。
- 移除了试验中的 `collapsedStyle` 字段与设置项；旧存储里即使带有也被忽略。最终状态字段：`railWidth / iconSize / railStyle / order / hidden / icons`。

**折叠卡顿的原因与处理**

1. `backdrop-filter: blur(12px)` 去掉：rail 下方是纯色侧栏底，模糊没有可见细节收益，却在折叠动画的每一帧对背后变化的栅格做一次模糊重算。改为 80% 半透明填充 + 内描边 + 柔和投影，外观仍是玻璃胶囊。
2. rail 在折叠时不再隐藏/重绘、不再跟随到新坐标（悬浮方案坐标恒定）；原生 `rail-in` 与自绘 rail 的切换竞争消失。
3. 折叠态原生 `scroll-region` 的布局盒宽度会收缩到 0（视觉上的 48px 左条由 frame 绘制），因此无法再用它的 rect 宽度居中。现在测量函数在折叠态只读取 `r.top/r.height` 作为原生折叠方案的定位参考，保持展开态最后一次测量作为悬浮锚点；首次冷启动即折叠时用 `标题栏高 + 96` 兜底。监听 `MutationObserver`（class/data 属性 + 子树）与 `ResizeObserver` 重定位，但悬浮方案下不改 geom；折叠切换只触发一次 `collapsedState` 更新，不会在动画帧里反复 setState。

**rAF 帧间隔对比（DSH 0.3.0-rc.3，本机 1505×917，单会话，每阶段约 1.2s）**

测试方法：DevTools Console 注入 rAF 采样，点击原生 `[data-sidebar-toggle]`，统计点击后的帧间隔（ms）。`rail-active` = 当前 悬浮条悬浮 rail 生效；`native` = 临时移除 `body[data-dshst-ui]` 恢复原生 panelList/rail（rail 的 React 子树仍挂载但不可见）。

| 阶段 | frames | avg | p95 | max | >33ms | >50ms |
|---|---|---|---|---|---|---|
| 自绘 rail · 折叠 | 154 | 9.7 | 13.9 | 131.9 | 6 | 3 |
| 原生 rail · 折叠 | 143 | 10.5 | 13.8 | 131.9 | 5 | 5 |
| 自绘 rail · 展开 | 135 | 11.1 | 21.0 | 187.4 | 6 | 5 |
| 原生 rail · 展开 | 134 | 11.2 | 26.8 | 222.3 | 6 | 5 |

解读（单轮、有噪声，不能当精确 A/B）：去掉 blur、固定悬浮坐标后，自绘 rail 的折叠帧表现与原生持平（avg 9.7 vs 10.5，p95 几乎相同，max 相同）；展开 p95/max 甚至略好。**两边都有 5–6 帧 >33ms、最大尖峰 132–222ms**，说明折叠/展开的主要掉帧来自宿主侧栏栅格轨道重算 + 会话树/内容区整体 reflow，而不是自绘 rail。把图标列剥离能避免 rail 自身成为额外负担（以及原生 rail 的淡入/滑入竞争），但不会自动消掉宿主那几帧尖峰；要显著降低会话列/内容区负担还需要后续在宿主 grid/会话树层面处理（如冻结轨道、减少会话树节点或 content-visibility 等），这留作后续研究，不在本次改动内。

实机：折叠态两种方案均截图验证；原生方案图标列停靠侧栏顶部；悬浮条方案折叠前后胶囊位置不变、内容区向左铺开；折叠态右键菜单正常；恢复展开态后状态为 `railStyle:'floating', railWidth:'comfortable'(40px), iconSize:'medium'(16px)`；设置页只剩「样式 / 图标列宽度 / 图标大小 / 自定义」，无折叠态单独设置。


## 0.5.0-alpha.4（首个切片：悬浮条样式图标列）

### 调研：外部悬浮条参考实现的 sidebar dock
从 `D:/Develop/<外部悬浮条参考实现>/resources/app.asar` 解包读取（`tmp/floating-files.json` 索引；`Dw6vfA-_.js` 组件代码；`onboardingImportDetectionService-YzcmV9ZH.css` 主题/动画规则）：
- **尺寸**：宽度可拖 36–48px（原实现的 `sidebarDockWidth` 持久化键，默认 36，`Math.min(48, Math.max(36, w))`）；dock 表面类 `sidebar-navigation-dock-surface flex w-9 flex-col items-center gap-1 squircle-full p-1` → 36px 宽、4px 内边距、4px 间距、全圆角 squircle；按钮 `sidebar-navigation-dock-button … size-7 shrink-0 justify-center squircle-full` → **28px 圆形**；图标 16px 级，随 `currentColor`。 - **颜色**：`--qcb1a8a` 为 dock ink（浅色/深色取反色）；按钮常态 `color-mix(in srgb, ink 65%, transparent)`，hover / focus-visible / `aria-pressed=true` / `aria-current=page` 时全色；激活指示 `sidebar-navigation-dock-indicator` 是同尺寸 28px `squircle-full` 的 `color-mix(in srgb, ink 14%, transparent)`；分隔线 `sidebar-navigation-dock-divider` ink 15%；普通按钮无 hover 背景，仅变色。 - **材质**：表面 `background: color-mix(in srgb, surface 75%, transparent)` + `backdrop-filter: blur(12px)`，box-shadow 令牌叠加细内描边 + 柔和投影；`prefers-reduced-motion` 之外过渡只做 `color .15s, background-color .15s`。 - **交互逻辑（悬浮条原生）**：点击按钮有 Web Animations 的 440ms 弹性缩放（`scale 1→1.04→1`）；激活指示器由 JS 插到当前按钮内并用弹簧跟随（`[data-sidebar-dock-indicator]`）；autoHide 时可收成 12px 小胶囊，只显示 4px 圆点列（代表各入口 + 当前项 + 更新提示），hover/focus 展开；另有 glass / liquid-glass / frosted 多种材质分支与拖拽调宽把手。这些属于悬浮条的导航模型，我们的宿主已有原生折叠态和布局，先只移植视觉与几何。

### 实现（可选档，默认不变）
- state 新增 `railStyle: 'default' | 'floating'`（默认 `default`，清洗只认这两个值）；`resetRail` 不重置样式偏好 - `.dshst-rail--floating`：胶囊 dock 宽度 = 36/40 档（映射 悬浮条宽度范围），`padding:4px; gap:4px; border-radius:999px; corner-shape:squircle`，表面 75% 背景色 + `backdrop-filter: blur(12px) saturate(1.15)`（含 `-webkit-`；不支持时回退 94% 不透明填充）+ 内描边/柔和投影，`prefers-reduced-motion` 由既有规则关闭过渡 - 悬浮条档按钮 28×28 圆形；常态 ink 65%，hover 全色且无底色，active 14% 同色圆底 + 全色，按压缩放不做（避免引入原生外的动画）；focus-visible 内描边 ink 70%；分隔线 16px 宽、ink 15% - 默认紧凑样式所有规则保持不变；齿轮/右键菜单/图标选择器/拖拽在两种样式下通用 - 同时修正：`--dshst-rail-w` 之前只定义在 body，切到 40px 时内联 `--dshst-btn` 不会重算继承值 → 现在随 `--dshst-btn` 一并内联，40px 时默认档列宽正确为 44px - 原生设置页「图标列 → 样式」新增分段控件：**紧凑原生 / 悬浮条**，并随选项更新说明文案；按钮尺寸在 悬浮条档解释为胶囊宽度（36/40px，按钮固定 28px） - 版本 0.5.0-alpha.4；静态检查新增 悬浮条可选档断言

### 实机验证（DSH 0.3.0-rc.3）
- 热重载到 alpha.4，默认仍为紧凑原生；设置页出现「样式 紧凑原生 | 悬浮条」 - 选 悬浮条→ 图标列立即变为带细边与柔影的玻璃胶囊 dock（36px 宽），图标为 28px 圆形按钮、常态变淡；放大截图确认胶囊圆角、内描边与原生图标都正常，会话列位置不变 - 悬浮条档下把尺寸切到 40px → 胶囊可见变宽，按钮保持 28px 居中；再切回 36px → 胶囊收窄 - 验证中途窗口曾被最小化，按规则暂停 UI 操作；重新打开后已改为新的三档设置，最终本机状态：`railStyle:'floating', railWidth:'comfortable'(40), iconSize:'medium'(16)`（悬浮条档为当时界面已选项，保留；默认安装/清空存储为紧凑原生 + 舒适 + 中） - 未移植：点击弹性缩放、指示器弹簧跟随、autoHide 圆点胶囊、拖拽调宽把手、liquid/frosted 材质分支；未在深色主题下实机查看 悬浮条档（颜色全部走 DSH token + `color-mix`，理论上随主题）

### 追加：标题栏对齐 / 设置拆分为宽度×图标大小 / Lucide 图标库
- **Windows 标题栏折叠图标对齐**：实测字形暗像素范围——折叠图标 y12..24（中心 18），「应用 / 编辑」y14..26（中心 20），高出 2px。新增 CSS `html[data-windows-titlebar] body[data-dshst-ui] [data-sidebar-toggle] > svg { translate: 0 2px; }`：只下移 16px 图标字形，按钮 28px 框 / hover 底 / 点击区保持原生；展开与折叠态都生效，其它平台不受影响。复测：图标 y14..26（中心 20），文字中心 20.5，肉眼同轴。 - **设置拆分**：移除旧的「按钮尺寸 36/40」单旋钮，改为两个独立三维选项：
- 图标列宽度：紧凑 36px / 舒适 40px（默认）/ 宽松 48px（`DSHST_RAIL_WIDTHS`）
- 图标大小：小 14px / 中 16px（默认）/ 大 20px（`DSHST_ICON_SIZES`）
- 默认紧凑样式：按钮区 = 列宽 − 4px（32/36/44），图标居中；悬浮条样式：胶囊宽度取列宽，内部圆形按钮固定 28px 居中。两者都通过内联 `--dshst-rail-w` / `--dshst-btn` / `--dshst-icon` 驱动，图标尺寸同时作用于原生图标组件（`size` prop）、Lucide 字形、home/gear 与拖拽 ghost。
- 旧 `buttonSize` 记录读取时自动迁移：悬浮条档 36→compact、40→comfortable（保持原像素宽度）；默认档 36→comfortable（原 40px 列宽）、40→wide。本机旧 `floating+40` 迁移为 `floating+comfortable+medium`，实测与迁移前像素宽度一致。 - **图标库改为 Lucide（开源现代）**：`lucide-static@1.94.0`（ISC，官方 npm 包），生成脚本 `scripts/import-lucide.mjs` 从官方 SVG 抽取几何并内联；共 **326 个图标**（109 个旧 key 全部映射到对应 Lucide 源图标，已存的自定义图标不失效；另新增 217 个），覆盖导航/布局、文件、开发数据、通信、成员、时间、状态自然、媒体创作、商业办公生活、安全电力、AI 等类别，每个带中文名 + 中英文搜索关键词。渲染遵循 Lucide 官方规格：24 网格、`fill:none`、`currentColor`、`stroke-width:2`、round cap/join；数据内联无网络请求；完整 ISC + Feather MIT 许可与版权登记在 `THIRD_PARTY_NOTICES.md`。`dshstGlyph` 支持 path/circle/rect/line/polyline/polygon/ellipse 描述节点。 - 实机：设置页出现「图标列宽度 紧凑/舒适/宽松」与「图标大小 小/中/大」两组分段控件；切「宽松 + 大」后胶囊明显变宽、图标字形变大；恢复「舒适 + 中」后选中态与尺寸一致。右键「自动化任务」→ 更改图标 → 选择器显示 Lucide 线框图标（首页/对话/文件夹/…/筛选等），布局与名称正常，全部由新描述节点渲染；Esc 关闭、页面无异常。 - 静态检查：图标数 ≥300 且校验 Lucide 版本与许可文件；新增宽度/图标尺寸常量与旧字段迁移断言。
## 0.5.0-alpha.3

图标列从「能渲染」进入「可管理」：悬停提示、36/40 两档、右键管理、逐个换图标、拖拽排序、本地持久化、原生设置页。

### 新增

- **悬停提示**：portal 到 body 的 `.dshst-railTip`，跟原生 Tooltip 观感一致（tooltip 背景/前景 token、13px/20px、6px 圆角、150ms 淡入、`pre-line`、max-width `min(50vw, 100vw-24px)`、无指针事件、无延迟逐项切换；首次悬停 340ms；滚动/缩放跟随，按钮失联或指针离开/按下即隐藏；`prefers-reduced-motion` 关闭动画）
- **按钮尺寸 36 / 40**：原生设置页分段控件实时切换，`--dshst-btn` 内联到 rail，rail 宽度 = 按钮 + 4px；不再使用写死的 body 级 rail 宽度
- **右键管理菜单**：右键任意图标 → 「更改图标…」+ 全部条目复选列表（显示/隐藏，带原生小图标、勾选态、隐藏项弱化）+「恢复默认（顺序 / 显隐 / 图标）」；右键 rail 空白也可打开；Esc / 点外部关闭；portal + fixed 定位并夹在视口内
- **图标库 + 逐个更换**：内置 49 个 24 网格 / 1.5 描边线框图标（中英文名称 + 关键词可搜索）；选择器显示「原生图标（默认）」及当前生效图标；**默认仍然全部渲染条目原组件，只有用户自己选过的条目才替换**；可随时切回原生
- **拖拽排序**：pointer capture，4px 阈值区分点击与拖动；仅跨过半行高时变更插入位置（每次移动至多一次 state 更新）；拖动时 other icons 让位预览 + transform 半透明 ghost；pointerup 提交，pointercancel 放弃；拖后抑制误点击
- **本地持久化**：`dsh-sidebar-tuner:state`（`version:1, buttonSize, order, hidden, icons`），读取时清洗非法值/未知图标，图标库不认识的 key 自动回退原生；`storage` 损坏安全回退默认
- **原生设置页**：通过 `settings.section` / `settings.section.icon` 注册「sidebar-tuner」独立设置页（与 islands-ui 相同方式），带原生左侧导航图标；齿轮点击打开 DSH 设置并自动定位到本页（直接触发 → 账户菜单回退两条路径）。页面：按钮尺寸 36/40、自定义状态说明、恢复默认（无自定义时禁用）；不做侧栏弹层
- 构建顺序：`bridge → icons → store → rail → settings → plugin`（dev 构建再附加 `dev.js`）

### 实机验证（DSH 0.3.0-rc.3）

- 热重载到 alpha.3 后图标列仍为原生图标（插件、插件市场、技能、自动化任务、上下文洞察、代码评审、Purge + 主页 + 齿轮）
- 右键「技能」→ 菜单显示「更改图标…」与 7 个条目复选 + 恢复默认；进入选择器（标题「更改图标 · 技能」、搜索框、原生图标卡片、图标网格）
- 点选一个库图标 → 该位置的图标立即换成所选图标且其它条目保持原生；dev 自动重载后仍保留（localStorage 生效）
- 齿轮 → 原生设置弹窗打开并自动定位 sidebar-tuner 页；切到 40px 后 rail 变宽；切回 36px 并「恢复默认」→ 自定义图标/顺序清除、按钮变禁用
- 拖拽一次后设置页「恢复默认」变为可用（顺序已写入 state）；随后再次恢复默认清理测试数据
- 静态检查全部通过（新增：默认原组件、原生设置页注册、右键/选择器/指针捕获/存储、无旧 ZOOM/DRAG 合成脚本）

### 尚未在实机验证

- 悬停 tooltip 文本：CUA 的 window-message 鼠标移动未触发真实 pointerenter，代码路径已构建通过但未亲眼验证；需要真实鼠标悬停一次确认
- 隐藏条目切换、图标搜索过滤、拖拽自动滚动（P1，未实现）

## 0.5.0-alpha.2

开发期热重载改为**插件自带、零第三方依赖**（不再需要 dsh-unlag）。

- 宿主 `index.js`：仅当插件目录存在 `.dev-hot` 标志文件时，注册只读接口
  `GET /sidebar-tuner-dev/revision`（auth anonymous，只回 `.dev-rev` 字符串）；正式包无 `.dev-hot` → 不注册任何路由，宿主保持空转
- `src/dev.js`（只在 `--dev` / `--watch` 构建中内联）：`ctx.effect` 里每 600ms 轮询 revision，
  首次记基线，变化即 `location.reload()`；卸载清定时器
- `build.mjs`：`--watch --dev` 原子重建 `client.js` 后写 `.dev-rev`（tmp+rename）；`npm run build` 产物不含 dev.js，`scripts/check.mjs` 断言正式 `client.js` 无 dev 轮询
- `.gitignore` 增加 `.dev-hot` / `.dev-rev`；`docs/REQUIREMENTS.md` FR-9 改为自有通道
- 实机验证（DSH 0.3.0-rc.3，本机）：先确认新客户端插件形态可被界面重建换新（unlag 仅作一次性踏板）；
  加载 dev 构建后把 `--dshst-btn` 从 36px 改成 44px → watch 重建并递增 `.dev-rev`（`mxsecnu9-7zeo`）
  → 页面在 unlag 日志无新增记录的情况下自动重载、图标列按钮变大 → 改回 36px 再次自动重载恢复
- 证据：unlag-reload.log 最后一条仍为 02:56:09（仅激活 dev 通道那一次），两次自动重载均由插件自身轮询触发

### 修复：品牌行 / 折叠按钮消失与图标列错位

- 不再隐藏原生 `logo-row`：deepseek HARNESS 品牌 logo 与 Windows 标题栏的侧栏折叠按钮随原生行一起保留
- 原生展开态 `panel-list` 是「图标+文字」整列（在 `regionArea` 上方），不是左侧留白列；
  现在只隐藏它，并给原生 `regionArea` 加 `margin-left: rail 宽 + 2px` 留出 rail 列
- 自绘 rail 不再固定 top/left：按原生 `scroll-region` 的 `getBoundingClientRect()` 定位
  （`left=rect.left+4, top=rect.top, maxHeight=rect.height`），`ResizeObserver` + window resize 重测（rAF 合并）；
  未量到几何前不显示（`data-dshst-ready`），不再压在会话列表上
- bridge 新增 `regionArea → region-area` 映射；CSS 隐藏原生列表与缩进都只在展开态生效，折叠态与窄窗 drawer 仍归原生
- 实机：dev 自动重载后品牌 logo 回归、原生折叠按钮在、rail 位于品牌/新会话行下方并与工作区列表左缘对齐，不再重叠

### 修复：图标列收紧 + 默认渲染原生图标

- 图标列宽度 `--dshst-rail-w = 按钮 + 4px`（36px 档 → 40px，原为 48px）；内边距 2px、图标间距 2px（原 6px / 4px）
- rail 左缘贴原生滚动区左缘（不再 +4px）；**去掉**给 `regionArea` 的额外 `margin-left`——原生该列本就已从 rail 右侧起排，之前叠了 40px 造成大留白；现在会话树文字回到 x≈60，与 0.4.x 旧紧凑布局一致
- 图标默认直接渲染 `sidebar.panellist` 条目的**原组件**（`entry.component`，props `{size:16, active}`），彻底不再用占位图标库替换默认图标；原生 9 个图标全部回归；占位 glyph 仅在条目没有组件时兜底
- 需求同步：FR-6 改为 **DSH 原生设置页**（与 islands-ui 同样的独立设置页，不做侧栏弹层）；FR-8 明确默认原生图标、右键逐个更换、不替用户改默认值

## 0.5.0-alpha.1

重构为纯 DSH 客户端插件的第一块骨架（只本地提交，未发版）。

- 插件形态：`dsh.client` + `client.js` 走 `__ModuleLoader__.load`；宿主 `index.js` 只剩空 `apply()`，
  不再有 `webserver/index-inject`、内联脚本、自定义路由、`live.css` 轮询
- 自绘常驻图标列 `SidebarRail`：注册到 `shell.overlay`，面板条目取自
  `ctx.slots.entriesOfSlot('sidebar.panellist')`（含 `subscribe` 热插拔），激活态读
  `usePanelInfo(info => info.activePanelId)`，点击走 `ctx.layout.selectPanel(id)`；
  工作区首页按钮不占常驻选中态；无 `main` 键面板补发 `dsh-panel-activate`
- Host bridge（最小版）：`localClassName` 剥哈希 + `DSHST_LOCAL_PARTS` 映射写
  `data-dshst-part`；CSS 只匹配自己的令牌，不出现哈希类名；展开态隐藏原生 `logo-row` 与
  `panel-list`，原生折叠态与窄窗 drawer 不受影响（`:has` 隐藏自绘 rail）
- 视觉：36px 按钮（`--dshst-btn`，后续 36/40 可选）、8px 圆角、4px 间距、16px/1.5 线宽图标；
  只用 DSH token；仅 hover/active 颜色过渡，120ms；`prefers-reduced-motion` 关闭过渡
- 内置占位图标（12 个 24 网格线框），按 id/label 关键词分配；完整图标库 + 换图标选择器留到 alpha.3
- 构建：`node build.mjs` 把 `src/bridge.js + icons.js + rail.js + plugin.js + styles/rail.css`
  合成单文件 `client.js`（原子写 + 行级 sourcemap，语法门禁）；`node build.mjs --watch` 监听 `src/**`
  增量重建（热重载通道：重建后按 dsh-unlag 刷新按钮，**待实机验证**）
- 校验：`node scripts/check.mjs` 21 项静态断言全过；新增 `docs/REQUIREMENTS.md` 锁定全套需求
- 移除：旧 `css.js` 与旧宿主校验脚本（check-plugin / check-listing / verify-entry / verify-host）

## 0.4.11

### 图标列悬停提示恢复

`TIP_SCRIPT` 一直用 `data-dst-rail` 判断「当前是否折叠」，但它是「折叠时保留图标栏」
这个**功能开关**——默认就开着，于是并排布局里的自绘气泡永远不弹，鼠标停在图标上
看不到名称。改为看宿主真正的折叠标记 `[data-sidebar-collapsed]`（只在折叠时存在）。

气泡样式改为直接对齐原生 Tooltip（`dsh-client-ui-primitives/Tooltip.module.css`）：
`padding:3px 7px`、`--dsw-radius-sm`、`--dsw-alias-tooltip-bg` / `-label`、
`13px/20px`、`max-width:min(50vw, 100vw - 24px)`、150ms 淡入；去掉自带的边框、
阴影和字体覆盖，和 DSH 自己的提示是同一层皮。

### 计费卡一键折叠

侧栏底部计费卡（`sidebar.footer.action` 插槽里的 `_footerActions`）上方新增一个小箭头：

- 展开时箭头朝下，点击收起；收起后翻转 180° 朝上，再点展开
- 只隐藏 `_footerActions`（计费/配额这类 footer 插件），头像与设置入口
  （`_settingsArea`）保留，会话列表自动占满腾出的高度
- 状态记在 `localStorage['dst-foot-folded']`，挂在 `<html data-dst-foot-folded>`，
  刷新后保持
- `MutationObserver` + 1.5s 兜底补挂，宿主重渲染不会把箭头丢掉；没有
  `footer.action` 插件时不显示

### 勾选保护不再要求写 CSS 选择器

「高级」里新增 **侧栏容器** 勾选列表：每次打开面板扫一遍
`[class*="_sidebarCol"] [data-slot]`，标签取元素文字前 18 字 + slot 值。勾出来的
选择器一定是合法的 `[data-slot="…"]`，不会再出现 `.footArea` 这种被浏览器整条丢弃
的裸类名。「其它区域」保留，作为不在 `data-slot` 里的容器的逃生口。

验证：`check-plugin` / `verify-host` / `verify-entry` 全通过；折叠箭头在运行中的
DSH 窗口实测（收起只剩头像、箭头朝上，再点恢复）。

## 0.4.11-beta.0

### 「勾选保护」不再要求用户写 CSS 选择器

原来的「其它区域」输入框要求用户自己开 DevTools 找 `data-slot`、手写选择器。失败模式
还是静默的：写成 `.footArea` 这种带哈希前缀的裸类名时，浏览器会直接丢弃整条 `:not()`
链，表现成「保护没生效」，并且归因不到原因。

现在「高级」里多一段 **侧栏容器**：

- 每次打开面板扫一遍 `[class*="_sidebarCol"] [data-slot]`，把容器列成勾选项
- 标签取该元素的文字前 18 字 + slot 值，例如「配额 2% · quota-bar.root」，
  用户认得出是哪一块，不需要理解 `data-slot` 是什么
- 与两个预设重复的容器（`sidebar.footer.action`）不重复列出
- 最多 16 项，超出滚动

勾出来的选择器一定是合法的 `[data-slot="…"]`，填错这个分支直接消失。
「其它区域」保留在最下面，作为不在 `data-slot` 里的容器的逃生口。

实现细节：

- `collect()` 把三部分合并进 `fontExclude`：预设勾选 → 容器勾选 → 手动输入（去重）
- `fill()` 反向拆分：命中选择器的归勾选框，形如 `[data-slot="…"]` 且扫到过的归容器，
  其余留在输入框
- 面板打开时先 `scanSlots()` 再 `fill()`，否则已保存的容器项会落进手动输入框
- 重扫时把上一批胶囊开关的 sync 从 `PILL_SYNCS` 摘掉——否则反复开关面板会让它
  无限增长，`fill()` 每次都要遍历整条历史

`css.js` 未改动，纯 UI 层。

验证：新增一次性脚本 `tmp/verify-slots.mjs`（用 mini-dom 实跑面板脚本）确认扫描列出
`quota-bar.root` / `cost-meter.card`、预设项不重复、勾选后 `fontExclude` 只含被勾的那项。

## 0.4.10

侧栏像素规格与缩放架构的一次正式收敛。六轮 beta 的明细见下方各节，要点如下。

### 像素对齐

- 入口图标 `stroke-width` 1.8 → **1.5**：24 网格渲染到 16px 时视觉线宽
  `1.5 × 16/24 = 1.00px`，首次落在整数像素上（dpr=1 的屏幕边缘不再发灰）。
- 新增按 viewBox 分派的线宽统一：`0 0 24 24` 取 1.5、`0 0 16 16` 取 1.0，
  两者视觉线宽都是 1.0px。1024 网格的填充型图标不受影响。

### 密度：用行盒与间距，不用整体缩放

- `rowHeight`（默认 28px）：宿主默认 36px 时 16px 图标只占 44%，28px 时升到 57%，
  10 行少占约 84px。
- `foldedGap`（默认 2px）：只压折叠栏的图标间隙，不碰图标尺寸。
- `foldedScale`（默认关）：折叠态是否跟随 `panelScale`。默认关闭——折叠栏保持
  `railWidth` 原宽，密度只用 `foldedGap` 调。

### 缩放拆成两档

- `fontScale` 退役，换成 `panelScale`（图标列）与 `listScale`（会话列，
  连带底部计费卡与头像入口），值域 0.7–1.6，步长 0.01。
- 全程只写一层 zoom（`_sidebarCol > *`），图标列在会话列的 zoom 域内按
  `panelScale ÷ listScale` 抵消，栏宽同步按比值反算，两档互不影响。
- 折叠栏是 `position:fixed` 却站在 zoom 上下文里，补 `zoom: 1 ÷ listScale`
  抵消——否则 `top`/`width` 会被会话列系数放大、整条栏错位。

### 勾选保护

- `fontExclude` 默认值改为空：底部计费卡与头像入口默认跟随会话列缩放。
- 勾上仍走 `:not()` 链 + `1 ÷ listScale` 倒数，行为与 0.4.9 一致。
- 嵌套保护项（底部卡片在底部区域里）只让最外层抵消，否则会叠成
  `1 ÷ listScale²` 反向缩小。

### 面板

新增四个配置项：`panelScale`、`listScale`（排版页）、`rowHeight`、`foldedGap`、
`foldedScale`（布局页）。数值项统一走滑块 + 数值徽标，缩放步长 0.01。

---

## 0.4.10-beta.6

### 折叠态默认不缩放，密度只靠间距

新增开关 `foldedScale`（布局 → 折叠态跟随图标列缩放），**默认关闭**。

关掉时（默认）：

- 折叠栏宽度 = `railWidth` 原值，图标 16px 原尺寸，`panelScale` 不作用于折叠态
- 密度只由 `foldedGap` 控制，值是绝对值（`gap:4px`），所见即所得
- 推挤量 = `railWidth` 原值

打开时：`panelScale` 同时作用于折叠栏（栏宽 `railWidth × panelScale`、栏内行按
`panelScale` 缩、间距 `calc(Npx × panelScale)`、推挤量同步），即 beta.4 的完整行为。

两种模式下都会给折叠栏补一条 `zoom: 1 ÷ listScale`——那一条不是"缩放功能"，
而是修复：折叠栏是 `position:fixed` 却在 `_scrollArea` 的 zoom 上下文里，
不抵消的话 `top/width` 会被会话列系数放大、整条栏错位。

顺带修掉 `fill()` 的一个隐患：没有对应 `<html data-dst-*>` 标记的布尔项
（`foldedScale` 就是第一个）会调用 `__dstSetFlag(undefined, on)`，
在 `<html>` 上写出一个 `data-dst-undefined` 属性。

`check-plugin.mjs` 新增 4 条断言（默认不缩栏宽、默认不缩行、默认推挤按原宽、
未缩放时间距取绝对值），原 3 条折叠缩放断言改为在 `foldedScale: true` 下验证。

## 0.4.10-beta.5

### 折叠态图标间距单独可调

新增 `foldedGap`（布局 → 折叠图标间距，0–16px，默认 2）。

它和 `panelScale` 是两条独立的路径：

| | 改变什么 | 是否碰 zoom |
|---|---|---|
| `panelScale` | 图标、行盒、栏宽一起缩 | 要（已处理 fixed 坐标） |
| `foldedGap` | **只压缩图标之间的空隙**，图标仍是 16px | 不碰 |

因为不碰 zoom，折叠栏始终在 1X 上下文里，`top/bottom/width` 都是原生语义，
`foldedGap` 的值所见即所得——这也是它比缩放轻的原因。

`panelScale ≠ 1` 时间距按同一比例缩（`gap: calc(4px * 0.9)`），
否则图标变小而空隙不变，相对会更松。`panelScale = 1` 时就是纯像素值。

`check-plugin.mjs` 新增 2 条断言：间距可设为 0、超限夹到 16。

## 0.4.10-beta.4

### 折叠态真正支持图标列缩放

beta.3 的做法是「抵消回 1X」——不错位，但折叠态等于放弃缩放。原因在于缩放加错了层：
`_sidebarCol > *` 把折叠栏的祖先也缩了，而折叠栏是 `position:fixed`，
`left/top/bottom/width` 全被会话列系数乘过一遍。

现在把缩放拆到三层，各归各位：

```css
/* 1) 栏本身抵消回 1X：坐标、高度、宽度回到原生语义，top 仍是标题栏高度 */
…[data-sidebar-collapsed] [class*="_panelList"]{zoom:0.8333 !important}   /* 1 ÷ listScale */
/* 2) 栏宽写成视觉值：1X 上下文里像素即所见 */
…[data-sidebar-collapsed] [class*="_panelList"]{width:50.40px !important} /* rail × panelScale */
/* 3) 栏内的行按 panelScale 缩：图标、行盒一起变小 */
…[data-sidebar-collapsed] [class*="_panelList"] > *{zoom:0.9 !important}
```

推挤量（`push` 的 `margin-left`）也改成 `railWidth × panelScale`，否则折叠后内容列
会让位过头或让位不足。

顺带修掉上一版的一个顺序 bug：这三条补丁原本写在折叠态主规则**之前**，
主规则的 `width: ${rail}px` 在后面把补丁盖回去了，`panelScale` 对折叠态实际无效。
现在补丁排在主规则之后，并加了 `indexOf` 顺序断言防回归。

限制：`_panelList` 的 `padding` 与 `gap` 仍按 1X 走（它们在栏自身的 zoom 上下文里），
`panelScale < 1` 时图标格四周的相对留白会略微变大，视觉上可忽略。

## 0.4.10-beta.3

### 自查修掉的 4 个 bug（beta.2 引入或长期潜伏）

- **折叠态图标栏错位**（beta.2 引入）
  `_sidebarCol > *` 的 zoom 同样罩住了折叠态的 `_panelList`。它是 `position:fixed`，
  但仍在 `_scrollArea` 的 zoom 上下文里，于是 `left/top/width` 一起被会话列系数放大
  ——整条栏向下偏、变宽。现在折叠态补一条 `zoom: 1/listScale` 抵消回 1X。
  代价：折叠态不参与缩放（`top` 取的是标题栏高度变量，没法按系数反算）。

- **入口宽度写死 40px 与 railWidth 耦合**（长期潜伏）
  `_panelEntry` 宽度是 `railWidth - 16`（从配置算），入口却是硬编码 40px，
  两者相等纯属 `56 - 16 = 40` 的巧合。把 `railWidth` 改成 48 时入口会比邻居宽 8px。
  现在走 `--dst-entry-w` 变量，两个值同源。

- **入口宽度被 `!important` 压死**（beta.3 修复过程中引入并当场修掉）
  初版把 `width` 写进入口主规则，`!important` 连非并排布局时 JS 设的 `100%` 也一起
  覆盖了，入口从「图标 + 中文名」的整行条目缩成一小块。宽度规则移入并排布局段。

- **嵌套保护区重复抵消**（长期潜伏）
  同时勾「侧栏底部卡片」和「整个侧栏底部」时，内层元素会乘两次 `1/listScale`，
  变成 `1/listScale²` —— 保护区反向缩小到 0.69。现在每个保护区都带
  `:not(其它保护区 *)` 排除，只让最外层抵消。

### 已知限制（不修，写在这里免得再查一遍）

- **放大时垂直溢出**：`_scrollArea` 的 `height:100%` 会被 zoom 乘，`listScale > 1`
  时内容总高超过侧栏，底部被推出。`fontScale` 时代就有，缩小方向不受影响。
- **折叠态不跟 `panelScale`**：见上，抵消回 1X 是唯一能让 fixed 定位不错位的做法。
- **`panelScale` 只在并排布局生效**：面板 hint 已注明。

`check-plugin.mjs` 新增 6 条断言：折叠态抵消、缩放为 1 时不写抵消、入口宽度跟
railWidth、入口主规则不写死宽度、嵌套保护区只抵消最外层、单保护区照常抵消。

## 0.4.10-beta.2

### 整列缩放拆成两档：图标列 / 会话列

`fontScale` 退役，换成两个独立系数，面板里是两条滑块（值域 0.7–1.6，**步长 0.01**）：

- **`panelScale`（图标列缩放）** 只作用于左侧图标列。栏宽按 `railWidth × panelScale` 走
  （`grid-template-columns` 在 `_scrollArea` 上按 `panelScale ÷ listScale` 反算），
  行盒、圆角、图标一起按比例缩，不留空轨道。

- **`listScale`（会话列缩放）** 作用于会话列，**连同底部计费卡与头像设置入口**。
  实现上沿用了原来的单层 zoom（`_sidebarCol > *`），所以轨道换算与分隔条拖拽那套
  （`ZOOM_SCRIPT` / `DRAG_SCRIPT`）继续有效，`__dstZoom` 现在取 `listScale`。

- **两档只写一层 zoom。** 图标列在会话列的 zoom 域内按 `panelScale ÷ listScale` 抵消，
  最终视觉系数正好是 `panelScale`；避免嵌套 zoom 累乘导致的尺寸漂移。
  抵消只加在展开态——折叠态是 `fixed` 图标栏，推挤量与栏宽都按 `railWidth` 算，
  再叠一层比值会让定位与 `push` 的 `margin-left` 对不上。

### 勾选保护（`fontExclude`）语义保持

- 默认值从 `['[data-slot="sidebar.footer.action"]']` 改为 `[]`：
  底部计费卡与头像入口默认跟随会话列缩放（这是本次的需求）。
- 勾选保护仍然照旧：勾上的选择器会进 `:not()` 链（不吃字体/行高/字距），
  同时在缩放域内补 `1 ÷ listScale` 的倒数把它抵回原尺寸。
  想固定底部就勾「侧栏底部卡片」或「整个侧栏底部」，行为与 0.4.9 一致。

- `check-plugin.mjs` 新增 5 条断言：会话列只写一层 zoom、图标列按比值抵消、
  栏宽按比值换算、只缩图标列时不碰会话列、默认不再保护底部动作槽；
  `fontScale` 进「已移除键」列表。

## 0.4.10-beta.1

### 行盒高度与图标线宽改为配置项

beta.0 里这两项是写死的常量，只能靠 DevTools 改变量试。现在进面板：

- **`rowHeight`（布局 → 图标行高）** 24–36，默认 28。
  宿主默认 36（16px 图标只占 44%），28 时占比升到 57%，10 行少占约 84px。
  设 36 即完全回到原生行高。入口按钮高度跟随它，不再单独配——两者不同高时，
  入口会成为图标列里唯一「凸出来」的那一行。

- **`iconStroke`（排版 → 图标线宽）** 0.75–2.5，默认 1.5。
  给的是 24 网格的 `stroke-width` 原值；16px 渲染下 `1.5 → 视觉 1.0px`、
  `1.8 → 1.2px`。面板只暴露一个数，16 网格的图标按同一视觉线宽自动换算
  （× 16/24），不用管侧栏里有几套网格。

- `fill()` 的兜底值改成按字段的 `off` 取值。原来只特判了 `fontScale`，
  新增的两个数值项在旧 override.json 里没有键时，会错误地落到滑块最小值
  （24px / 0.75）而不是默认值。

- 生成物仍带 CSS 变量（`--dst-row-h` / `--dst-entry-h` / `--dst-stroke-24` /
  `--dst-stroke-16`），DevTools 里临时覆盖依然有效。

- `check-plugin.mjs` 新增 6 条断言：行盒上下限夹紧、入口高度跟随行盒、
  24 网格取配置值、16 网格按 16/24 换算、1.8 时换算出 1.2。

## 0.4.10-beta.0

### 视觉规格：像素对齐（beta，待本机 1080P + dpr=1 实测）

依据本机实测（`devicePixelRatio: 1`、侧栏 384px、图标列 56px、宿主行盒 36px、侧栏内图标
来自 viewBox 24 / 16 / 1024 / 无 viewBox 四套网格）：

- **入口图标线宽 1.8 → 1.5**
  24 网格渲染到 16px 时，视觉线宽 = `stroke-width × 16/24`。1.8 得到 1.2px，
  落在亚像素上，dpr=1 的屏幕边缘必然发灰；1.5 精确得到 **1.00px**，是这档尺寸里
  唯一能落在整数像素的取值。

- **图标列行盒 36px → 28px**
  宿主默认 36px 行盒里，16px 图标只占 44%，视觉上「漂在空轨道里」。压到 28px 后
  图标占比升到 57%，10 行高度从 396px 降到约 312px。分隔线与「更多」锚点不参与。

- **入口按钮跟随行盒：高 32 → 28，上间距 4 → 0**
  原来入口比邻居高、且多出 4px 间隔，是图标列里视觉上唯一「凸出来」的一行。

- **新增全列线宽统一（5.6 段）**
  `viewBox="0 0 24 24"` 的描边图标取 `stroke-width: 1.5`、`0 0 16 16` 的取 `1`，
  两者在 16px 渲染下视觉线宽都是 1.0px。可用 `--dst-stroke-24` / `--dst-stroke-16`
  覆盖。1024 网格的填充型图标不受影响。

- 新增 CSS 变量：`--dst-row-h`（行盒高度）、`--dst-entry-h`（入口高度）。

## 0.4.6

### 修复

- **自检回执不再误报 `hasNav:false`**
  `rail-report` 原来固定 `setTimeout(3000)` 后只查一次 DOM。侧栏是懒挂载的，启动慢一点就查不到 `_panelList`，于是把「还没渲染」记成了「找不到侧栏」。实测 probe.jsonl 里 123 次回执有 122 次是 `hasNav:false`，看起来像选择器失效，实际只有一次是侧栏恰好在那 3 秒内生成了。
  现在改成：先在挂载点找一次，找到就立刻回执；没找到就每 250ms 轮询，直到侧栏出现（最多等 15 秒）。回执里新增 `waitedMs`，能直接看出侧栏花了多久才挂上来；15 秒仍没有才记为真阴性。

## 0.4.5

- 修复折叠后左侧一大片空白的问题。

## 0.4.4

- 缩放拖拽跟手；拖拽期间不读布局。

## 0.4.3

- 缩放改为就地换算内联值（照 Nwflower 主题的 page-scale-columns 模型）。

## 0.4.2

- 缩放后分隔条位置跟着缩放后的列宽。

## 0.4.1

- 整体缩放连原生列宽一起放大（内容与轨道按同一比例）。

## 0.4.0

- 正式版：五页面板（字体 / 排版 / 布局 / 对话与终端 / 高级）。
- 字体族与字号交回 DSH 原生设置，插件不再重复一份。
- 去掉「打开 DSH 设置」跳转按钮。
