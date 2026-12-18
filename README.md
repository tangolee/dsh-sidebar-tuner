# dsh-sidebar-tuner

**简体中文 · [English](README.en.md)**

给 DSH 桌面端的侧栏和正文排版做细调的客户端插件：模型驱动的常驻图标列、紧凑原生与悬浮条两种风格、图标库、工作区文件夹换图标、会话树缩放与密度、正文排版、终端连字、底部操作区与账号入口独立缩放、底部折叠与侧栏管理总开关——全部实时生效、自动保存。

![dsh-sidebar-tuner：图标列、会话树、底部操作区与正文排版](https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/hero-1280x640.png)

**当前版本：`0.5.2` 正式版**

## 界面预览

### 四种侧栏状态

同一套 DSH 侧栏的四种状态，从左到右：**原生（插件关闭）**、**紧凑原生**、**悬浮条**、**折叠态**（侧栏收起，悬浮条留在原位并可收起为左缘把手）。

<img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/sidebar.png" width="960" alt="侧栏四态并排：原生（插件关闭）、紧凑原生、悬浮条、折叠态" />

> README 全部截图均在本机 DSH 实拍；账户头像与昵称已隐去，替换为虚拟头像 **Ada**（紫蓝渐变圆形字母头像与化名均为合成占位，不对应任何真实用户）。界面其余部分为真实运行画面；截图中的会话名、工作区与消费数值仅作演示。

### 各状态独立高清图

| 原生（插件关闭） | 紧凑原生 | 悬浮条 | 折叠态 |
|---|---|---|---|
| <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/native-off.png" width="190" alt="原生侧栏：总开关关闭，DSH 原生面板列表与底部计费卡恢复" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/compact-native.png" width="190" alt="紧凑原生：自绘图标列停靠在会话树左侧" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/floating-bar.png" width="190" alt="悬浮条：圆角玻璃胶囊图标列浮在会话树左侧" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/collapsed.png" width="190" alt="折叠态：侧栏收起，悬浮条留在左缘原位" /> |

### 图标列管理、工作区换图标与图标库

| 图标列右键管理 | 会话树工作区右键换图标 | 图标库选择器 |
|---|---|---|
| <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/rail-menu.png" width="280" alt="图标列右键管理：更改图标…、带蓝色图钉的显隐列表与恢复默认（悬浮条位置）" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/workspace-icon-menu.png" width="310" alt="工作区行原生右键菜单：带调色板图标的更改文件夹图标…" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/icon-library.png" width="360" alt="图标库选择器：搜索框、原生图标（默认）、图标网格、当前图标高亮与底部按钮" /> |

### 整体拖动与手动排序

| 握住顶部握把拖动整条 | 按住图标拖动排序 |
|---|---|
| <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/rail-drag.png" width="330" alt="图标列整体拖动：悬停顶部握把显示上下拖动调整图标列位置提示" /> | <img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/rail-reorder.png" width="330" alt="图标手动排序：拖动盾牌图标时出现浮动幽灵，其余图标动态让位" /> |

### 设置页

设置页注册在 DSH **原生设置**里。完整长图（点击可在 GitHub 查看原尺寸）：顶部是 **侧栏管理** 总开关，随后是图标列、会话树、正文排版、终端连字、**底部操作区与账号** 两处独立缩放，最后是恢复默认与自定义。

<img src="https://raw.githubusercontent.com/tangolee/dsh-sidebar-tuner/main/assets/screenshots/settings.png" width="640" alt="sidebar-tuner 0.5.2 完整设置页：侧栏管理总开关、图标列、会话树、正文排版、终端连字、底部操作区与账号入口缩放、恢复默认" />

## 多语言与本地化

- **跟随 DSH 语言实时切换**：设置页、图标列、右键管理菜单、悬停提示、图标库、底部折叠条与旧版警告都绑定宿主 `ctx.locale` 或使用其当前语言；在 DSH「设置 → 通用 → 语言」切换后立即重新渲染，不依赖浏览器或操作系统语言。
- **支持 DSH 全部 8 种内置语言**：简体中文、English、日本語、Español、Français、Deutsch、Русский、Português；未识别的语言回退 English。
- **全部 key 化**：用户可见文案来自 `settings.*`、`ui.*` 与 `common.*` 命名空间；设置页、图标列、菜单、提示、选择器与警告代码中不出现硬编码界面文案。图标库的名称在简体中文下使用精选中文名，其余语言显示 Lucide 官方英文图标名（专有名词）。
- **占位符而非拼接**：版本号、图标选择器标题等变量通过 `{version}`、`{name}` 等占位符插值，语序随语言自然调整；图标名与快捷键符号不进入句子拼接。
- **本地化格式**：百分比、px/em/倍率单位、日期使用 `Intl.NumberFormat` / `Intl.DateTimeFormat`；复数预留 `Intl.PluralRules` 分类辅助函数（`dshstPlural`）。
- **可伸缩布局与逻辑属性**：设置行 `flex-wrap`、控件与滑块弹性伸缩、值列 `text-align:end`、按钮 `padding-inline` 等逻辑属性，德语、俄语等长文案自动换行不挤压；`dir="auto"`，为 RTL 做好准备。
- `tests/i18n.test.mjs` 校验 8 种语言的 `settings` 与 `ui` 全 key 覆盖、非空、占位符一致及实时切换。

## 功能

### 侧栏管理总开关

- 设置页最上方「侧栏管理 → 启用侧栏管理」是一枚滑动开关（`role="switch"`），默认启用，状态保存在本机 state 中。
- 关闭后立即恢复 **DSH 原生侧栏**：隐藏自绘图标列、悬停提示、管理菜单、图标选择器、拖动幽灵与收起把手；隐藏底部折叠条和自定义工作区文件夹字形；工作区右键的「更改文件夹图标…」不再出现。
- 同时停用并清理全部侧栏改造：会话树缩放与行高、正文与终端排版、底部操作区与账号入口缩放、底部折叠、原生折叠占位；原生面板列表、左侧缩进、底部渐隐与列表内边距一并还原。
- 所有偏好、自定义图标与缩放数值都保留；重新开启立即恢复。停用期间本设置页始终可用，便于再次启用。

### 图标列

- **两种风格**：`紧凑原生`（默认，跟随宿主紧凑外观）与 `悬浮条`（圆角玻璃胶囊 dock；为性能未使用实时 backdrop 模糊）。
- **尺寸彼此独立**：图标列宽度三档 `36 / 40 / 48px`（紧凑/舒适/宽松）× 图标大小三档 `14 / 16 / 20px`（小/中/大）。
- **图标间距**：`0–12px` 可调；「默认」跟随当前样式（紧凑原生 `2px`、悬浮条 `4px`），自定义值自动保存。
- **模型驱动**：条目来自 `sidebar.panellist` 槽位，默认渲染条目自带原生图标组件；按 `id` 记住顺序、显隐和图标，面板暂时消失不丢配置。
- **选中高亮**：当前活动面板（或对话首页）使用 DSH 主题色着色与同色浅底，亮/暗主题自动切换。
- **悬停提示**：约 340ms 延迟，portal 到 body，跟随滚动/缩放。
- **无障碍**：`aria-label` / `aria-current` / `aria-expanded` / `aria-checked`、焦点环。

### 折叠、收起与拖动

- **紧凑原生折叠**：折叠后自绘 rail 停靠到侧栏顶部（紧凑形式），并为宿主已收起的会话列补出 **48px 折叠栏**，主内容不再被 rail 压住。
- **悬浮条折叠**：折叠时胶囊停在原位不动，只收起会话区；展开/折叠共享同一视觉风格与纵向偏移。可在窗口左缘看到悬浮条与「收起图标列」按钮。
- **悬浮条纵向拖动**：握住胶囊顶部 `⋯` 握把上下拖动（方向键 `↑/↓` 每次 8px）；整条始终停在底部操作区上方。悬停握把显示「上下拖动调整图标列位置（方向键微调）」。
- **收起悬浮图标列**：悬浮条且侧栏折叠时，点底部「收起图标列」按钮后只在窗口最左缘留 14×44px 玻璃恢复把手，点把手恢复；展开侧栏时自动显示完整悬浮条。偏好持久化。
- **拖动排序**：按住图标拖动 ≥4px 开始；被拖图标变为跟随指针的浮动幽灵，其余图标实时让位，距上下边缘 28px 内自动滚动，松手提交顺序并抑制误点击。

### 图标库与右键菜单

- 内置 **Lucide 1.94.0** 326 枚精选图标（ISC，无 CDN/无网络请求，24 网格、`stroke-width:2`、round cap/join），全部随 bundle 打包。
- **图标列右键管理**：悬停显示提示；右键可「更改图标…」、显示/隐藏各条目、恢复默认（顺序 / 显隐 / 图标 / 悬浮条位置）。显隐状态用 **pin 图钉**标记（显示为强调蓝图钉，隐藏留空）；支持 `↑/↓/Home/End` 导航、Esc/点外关闭、焦点回收。
- **工作区文件夹图标**：在会话树工作区行/文件夹图标上右键，原生菜单出现带调色板图标的 **「更改文件夹图标…」**；选择器与 rail 共用，可为每个 workspaceId 单独换 Lucide 图标，也可选「原生文件夹图标（默认）」还原，折叠/展开/重挂载自动保持。
- **图标选择器**：搜索（名称/关键词/别名）、326 枚网格、方向键/Home/End 聚焦、Esc 取消；底部有「使用原生图标」「恢复默认」；当前图标以主题色高亮。
- 所有默认图标都是原生图标，**只有明确选择才会替换**。

### 底部操作区与账号入口

- DSH 原生 `SidebarRoot` 的 `footArea` 里有两块：`footerActions`（原生 `sidebar.footer.action` 列表槽，第三方插件如 `dsh-cost-meter` 在这里渲染计费/配额卡）与 `settingsArea`（`sidebar.settings` 槽，账号/设置入口）。本插件界面把前者称作 **「底部操作区」**；它是通用插槽，并非计费插件专属，未安装这类插件时区域为空。
- 底部折叠条是 `footArea` 的第一项：展开时朝下，点击只隐藏 `footerActions`；折叠后旋转 180° 朝上，账号入口保留；状态持久化并兼容旧 `dst-foot-folded`。
- **底部操作区缩放** `70%–160%`（步长 1%，默认 100%）：只作用于 `footerActions`（以及把折叠条一起按比例缩放）；没装底部操作插件时插槽为空，调节只影响折叠条、不会报错。不影响账号入口、会话树、正文和图标列。
- **账号入口缩放** `70%–160%`：只作用于侧栏最下方的 `settingsArea`（头像、账号入口与设置芯片）；不影响底部操作区、会话树和图标列。
- 两处缩放与三处尺寸（图标列/会话树/正文）互相独立；底部保持正常文档流，插件多显示一行信息或调大缩放时由 `footArea` 增高、列表视口相应缩短，不会裁掉卡片或盖住折叠条。只有底部总高超过侧栏时才由侧栏裁剪，此时请调小缩放。
- 折叠/展开会同步更新悬浮条允许拖动的下界。

### 会话树缩放与密度

- **会话树缩放** `70%–160%`（步长 1%，默认 100%）：只作用于展开态非 drawer 的会话树；悬浮条、正文和底部操作区不跟着缩放，右侧内容仍完整对齐。
- **会话树行高** `24–40px`（步长 1，默认 32px）：只改工作区与会话行的行高，不改文字/图标大小；搜索卡片和底部操作区不受影响。
- 列表底部的原生 16px 预留内边距和 24px 渐隐由插件去掉，最后一行直接贴到折叠条上方；需要滚动时仍由列表自身滚动。
- 以上均实时生效、自动保存。

### 正文排版与终端

设置 → `sidebar-tuner` → **正文排版**：

| 选项 | 范围 | 说明 |
|---|---|---|
| 正文行高 | 跟随原生，或 `1.10×–2.40×`（步长 0.05） | 只作用于对话正文段落、列表、引用、表格等文字块 |
| 字距 | `-0.05em` 到 `+0.08em`（步长 0.005） | 0 = 跟随原生 |
| 字重 | `50–900`（步长 50） | 默认跟随原生；中间值需可变字体 |
| OpenType 特性 | `calt / case / tnum / ss01 / cv11` | 多选叠加；字体不支持时无变化 |
| 终端连字 | 关闭 / 开启 | 只对 `.xterm` 启用 `calt + liga`；不改终端字体、字号、字距 |

正文排版只作用于对话正文文字块；**代码块、终端字体/字号、正文字体族与字号仍由 DSH 原生设置管理**。

### 设置页与恢复默认

- 齿轮按钮或 DSH 原生设置 → **sidebar-tuner** 进入。
- 分组：**侧栏管理 · 图标列 · 会话树 · 正文排版 · 底部操作区与账号 · 恢复默认 / 自定义**。
- 所有改动即时生效并自动保存，无需再点「应用并保存」。
- **全部恢复默认**：一次性恢复侧栏管理为启用、图标列样式/宽度/图标大小/图标间距、会话树缩放/行高/正文与终端排版、底部操作区与账号入口缩放、图标与工作区文件夹自定义、底部折叠、悬浮位置与收起状态。
- **仅恢复自定义默认**：只清图标顺序、显隐、rail 图标、工作区图标、悬浮偏移与 rail 收起状态，不动外观/缩放/排版。

## 安装与更新

DSH 插件管理页 → 添加插件 →「包名或地址」支持填写 **npm 包名、GitHub 仓库地址、`.tgz` 直链或本地目录路径**。下面任选其一即可；安装后按提示重载/重启 DSH。

### 方式一：GitHub Release 压缩包直链（当前立即可用，推荐）

把 v0.5.2 附件的直链粘贴到插件管理页：

```text
https://github.com/tangolee/dsh-sidebar-tuner/releases/download/v0.5.2/dsh-sidebar-tuner-0.5.2.tgz
```

- 指定 `0.5.2` 正式版，不随 `main` 变化；GitHub 地址和 `.tgz` 直链不经过 npm 安装源，需要本机能直接访问 GitHub 或已配置代理。
- 发布页：<https://github.com/tangolee/dsh-sidebar-tuner/releases/tag/v0.5.2>；附件也可手动下载留档。

### 方式二：本地目录 / 离线安装

下载 `dsh-sidebar-tuner-0.5.2.tgz` 并解压（npm 压缩包解压后得到 `package` 目录），在插件管理页填写该目录的绝对路径，例如：

```text
D:\plugins\sidebar-tuner\package
```

适合离线/内网环境或需要固定版本号的场景。路径以你实际解压位置为准。

### 方式三：GitHub 仓库地址

```text
https://github.com/tangolee/dsh-sidebar-tuner
```

从仓库安装，跟随默认分支 `main` 的最新提交；更新时需要重新安装目标提交/版本。同样要求本机能访问 GitHub 或配置代理。

### 方式四：npm 包名

在 npm 上已发布 `0.5.2` 后，可在插件管理页按包名安装正式版：

```text
dsh-sidebar-tuner@0.5.2
```

后续发布更高的正式版本（如 `0.5.3`）时，原生插件管理页会从配置的 npm 安装源读取版本信息并显示可更新版本；在详情页更新即可。若管理页暂时搜不到 `0.5.2`，请使用方式一/二（GitHub Release 或本地目录）。

> 预发布版本（如 `0.5.0-alpha.10`）在原生版本列表中默认归入「显示预发布版本」，正式版 `0.5.2` 不需要勾选。

### 环境要求

- DSH 桌面端 0.3.x；`package.json` 声明 `engines.dsh: >=0.3.0-rc.1 <0.4.0-0`、`engines.node: >=20`。DSH 0.4+ 尚未验证。
- 0.5 是**纯客户端插件重写**，与 0.4.x 的 host CSS/override 注入架构不兼容；从 0.4.x 升级请先卸载旧版并重启 DSH。

## 从旧版 0.4.x 升级

1. 先卸载仍启用的 0.4.x 插件并重启 DSH，避免同时加载。
2. 安装 `0.5.2`；若旧目录仍有 `override.json`，首次启动会只读映射 `listScale`、`railWidth→紧凑/舒适/宽松`、`foldedGap→图标间距`、`terminalLigatures` 及已恢复的正文排版字段。旧图标行高不映射到新会话树行高；退役字段丢弃，已有新状态不会被覆盖。
3. 旧版五页自绘面板已移除：现在使用 DSH **原生设置 → sidebar-tuner**，改动保存到本机 state，不再写 `override.json` 或注入 `live.css`。
4. 字体族与字号改用 DSH 原生字体设置；旧版侧栏字体族、终端字距等不再提供。

## 配置与隐私

- 配置保存在本机 `localStorage['dsh-sidebar-tuner:state']`，单个版本化对象；旧键 `dst-foot-folded` 继续镜像以兼容旧版。
- **与旧版 0.4.x 互斥**：检测到旧宿主标记时不挂载并提示卸载旧版，避免双写侧栏。
- 插件**不联网**：图标为本地打包 SVG 与数据，无远程字体、CDN、图片外链或统计。生产宿主唯一可选路由是旧的只读迁移配置（仅存在 `override.json` 时）与 dev revision（仅开发标志 `.dev-hot` 时）。
- README 展示截图只对底部账户头像与昵称做了脱敏，替换为虚拟头像 **Ada**（合成字母头像与化名）；其余为真实界面。

## 已知边界

- **整侧栏统一 scale** 尚未实现；当前是三处独立缩放：会话树 `listScale`、底部操作区 `footerScale`、账号入口 `accountScale`，不改变宿主原生列宽/拖拽轨道。
- 「只折叠工作区列表/保留图标列」的独立折叠与 `Ctrl+B` 改绑尚未实现；折叠由宿主原生按钮触发。
- 图标选择器暂无分类/最近使用/悬停预览/显式确认；已有搜索、网格、方向键/Home/End、底部双按钮。
- 导出/导入配置、自定义 SVG 上传尚未提供。
- 图标库名称在简体中文使用精选中文名，其余语言使用 Lucide 英文官方名（专有名词）；搜索仍可用中英文关键词与别名。

## 常见问题

| 现象 | 处理 |
|---|---|
| 装完没有任何变化 | 确认已完全退出并重启 DSH；旧 0.4.x 还在时 0.5 会自动停用并提示。 |
| 调了图标间距没变化？ | 确认设置页显示的不是「默认」（默认跟随样式 2/4px）；拖动滑块后即时生效并保存。 |
| 悬浮风格折叠后挡时间线 | 点 rail 底部「收起图标列」按钮收起为左缘细把手；再点恢复，或展开侧栏。 |
| 缩放后右侧被裁剪？ | 0.5.0 已包含 width 补偿与观察器收敛修复；若仍出现请重载新构建并反馈。 |
| 设置好缩放或总开关又回到默认？ | 状态保存在本机 `localStorage`；README 截图为中性展示曾临时复位，已恢复原值。若确遇保存失效请保留当时 state 便于排查。 |
| 工作区文件夹图标被谁改了？ | 在工作区文件夹上右键 →「更改文件夹图标…」→ 选「原生文件夹图标（默认）」还原；图标按 workspaceId 存在本机。 |
| 怎么切换插件语言？ | 跟随 DSH「设置 → 通用 → 语言」；设置页、图标列、右键菜单、提示、图标库与旧版警告立即切换，无需重启。 |
| 底部计费卡区域叫什么？没装计费插件怎么办？ | DSH 原生叫 `footerActions`（`sidebar.footer.action` 列表槽），本插件界面称「底部操作区」。计费卡只是 `dsh-cost-meter` 等插件渲染在这一槽里的内容；没装时槽为空，折叠条仍可用，缩放不会报错也不影响其他区域。 |
| 更新后旧副本没有变化？ | 只会更新通过插件管理页按包名/registry 安装的副本；请用插件管理页按包名重装覆盖。 |
| 终端连字开了没变化？ | 字体本身需支持连字；本插件只加 `calt`/`liga`，终端字体/字号仍归 DSH。 |

## 开发、构建与测试

以下仅面向贡献者，不是用户安装步骤：

```sh
node build.mjs            # 生产构建：单文件 client.js + sourcemap
node scripts/check.mjs    # 静态断言（对生产构建运行）
npm test                  # node --test tests/*.test.mjs（store/迁移/i18n 单测）
```

开发热重载：在插件目录放 `.dev-hot` 标志并加载一次宿主让 `index.js` 注册 dev 路由，再运行 `node build.mjs --watch --dev`；页面每 600ms 轮询 revision，变化即重载。结束后删除 `.dev-hot` 并重新 `node build.mjs`。生产构建不含任何轮询或 dev 路由引用。

```text
src/
  bridge.js       宿主 DOM 令牌桥（侧栏槽 observer、center-col、旧宿主检测）
  i18n.js         DSH ctx.locale 绑定、8 语言 settings/ui 字典、Intl 数值/复数/日期与命名空间翻译
  icons.js        Lucide 1.94.0 326 枚图标库与 SVG 序列化
  store.js        localStorage 状态、上下界校验、旧 override 映射
  rail.js         SidebarRail、图标选择器、右键菜单/拖动/收叠、底部折叠条、工作区图标注入
  settings.js     DSH 原生设置页（全部 i18n key 化）
  plugin.js       client 插件入口：slots/contextMenus/locale 注册、清理
  styles/rail.css 全部样式（body[data-dshst-ui] 门控，逻辑属性与弹性布局）
tests/store.test.mjs  默认值/范围/迁移/排序单测
tests/i18n.test.mjs   8 语言 settings/ui 覆盖/占位符/硬编码检查/locale 切换/Intl 单测
scripts/check.mjs     生产包静态断言
```

## 许可

[MIT](LICENSE) © 2026 tangolee · 图标来自 [Lucide](https://lucide.dev)（ISC，见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）· 第三方许可证全文保留在仓库内。
