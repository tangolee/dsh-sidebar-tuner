#!/usr/bin/env node
/**
 * Static checks for the 0.5.x client-plugin architecture.
 * Run after `npm run build` (or `npm run dev`) so client.js is current.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src', 'styles', 'rail.css'), 'utf8');
let failed = 0;
const check = (name, ok, detail) => {
  console.log((ok ? '  ✓ ' : '  ✗ ') + name + (detail !== undefined ? '  ' + detail : ''));
  if (!ok) failed++;
};

console.log('== 0.5.x 客户端插件检查 ==');
check('版本号为 0.5.2 正式版', /^0\.5\.2$/.test(pkg.version), pkg.version);
check('package.json 声明 client 入口', pkg.dsh && pkg.dsh.client && pkg.dsh.client.platform === 'web');
check('exports 暴露 ./client', pkg.exports && pkg.exports['./client'] === './client.js');
check('exports 暴露 .', pkg.exports && pkg.exports['.'] === './index.js');
check('宿主 index.js 无业务写入：仅存在旧 override.json 时开只读 legacy 配置路由、仅 .dev-hot 时开只读 revision 路由', (() => {
  const host = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
  return host.includes('if (fs.existsSync(OVERRIDE_FILE))') && host.includes('/sidebar-tuner-legacy/config') && host.includes('if (fs.existsSync(DEV_FLAG))') && host.includes('/sidebar-tuner-dev/revision') && !host.includes('webserver/index-inject') && !/writeFileSync|appendFileSync/.test(host);
  })(), '无 index-inject');
check('cordis.patch.yml 只有一行 insert', (() => {
  const patch = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8');
  return patch.includes('- id: sidebar-tuner') && patch.includes('name: dsh-sidebar-tuner') && !patch.includes('fontFamily');
})());

console.log('== 产物 client.js ==');
check('以 __ModuleLoader__.load 注册', client.includes('window.__ModuleLoader__.load({') && client.includes("id: 'dsh-sidebar-tuner'"));
check('factory 可解析', (() => {
  try { new Function('window', client); return true; } catch { return false; }
})());
check('只注入必需服务 slots（layout/locale/contextMenus 改为可选按需解析，不等后一批插件）', client.includes("inject: ['slots'], apply: dshstApply") && !client.includes("inject: ['slots', 'layout'")); 
check('可选服务经 ctx.get 解析（dshstLiveService / dshstGetLayout）', client.includes('function dshstLiveService(name)') && client.includes('function dshstGetLayout()') && client.includes('const layout = dshstGetLayout();') && !client.includes('ctx.layout || null'));
check('locale 晚到由子注入绑定并通知订阅者', client.includes("ctx.inject(['locale'], (scope) =>") && client.includes('function dshstBindLocaleService(service)') && client.includes('dshstLocaleEpoch') && client.includes('dshstLocaleWaiters'));
check('contextMenus 晚到由子注入注册工作区菜单项', client.includes("ctx.inject(['contextMenus'], (scope) =>") && client.includes("id: 'sidebar-tuner.workspaceIcon', target: 'workspace', order: 180") && client.includes("if (dshstGetState().enabled === false) return [];") && client.includes("dshstRequestWorkspacePicker(target);") && !client.includes("run: () => { dshstRequestWorkspacePicker(target); }"));
check('注册到 shell.overlay 槽', client.includes("ctx.slots.inject('shell.overlay'"));
check('面板来自 sidebar.panellist 官方槽', client.includes("entriesOfSlot('sidebar.panellist')"));
check('切换走 layout.selectPanel', client.includes('selectPanel'));
check('激活态读 usePanelInfo', client.includes('usePanelInfo'));
check('一次性埋点：所有操作走 data-dshst-part 令牌', client.includes('data-dshst-part') && css.includes('[data-dshst-part~='));
check('CSS 不出现旧式哈希子串选择器', !/\[class\*="_/.test(css));

console.log('== 产物卫生 ==');
check('不含 index-inject / 自定义路由', !client.includes('webserver/index-inject') && !client.includes('/sidebar-tuner/probe'));
check('不含 ZOOM/DRAG 合成指针脚本', !client.includes('__dstDragScale') && !client.includes('__dstZoom') && !client.includes('__dstDrag'));
check('alpha.3：图标默认渲染条目原组件（不替用户替换默认图标）', client.includes('entry.component') && client.includes('h(entry.component, { size, active: selected })'));
check('alpha.3：原生设置页注册到 settings.section（非自绘弹层）', client.includes("ctx.slots.inject('settings.section'") && client.includes("name: 'settings.section'") && client.includes('SidebarTunerSettingsPage'));
check('alpha.3：右键管理 / 逐个换图标 / 拖拽排序 / 本地持久化', client.includes('onContextMenu') && client.includes('IconPicker') && client.includes('setPointerCapture') && client.includes("'dsh-sidebar-tuner:state'"));
check('alpha.4：Qoder 样式为可选档（默认不变），仅 railStyle=qoder 时启用', client.includes("store.railStyle === 'qoder'") && css.includes('.dshst-rail--qoder') && client.includes("railStyle: 'default'"));
check('alpha.4：折叠态继承展开态（原生→原生折叠方案，Qoder→悬浮方案）；两态均由自绘 rail 接管，右键/换图标可用，drawer 保留原生', client.includes('const nativeCollapsed = collapsed && !qoderStyle;') && !client.includes('collapsedStyle') && css.includes('.dshst-rail--collapsed-native') && css.includes(':not(:has([data-sidebar-drawer]))') && !css.includes(':has([data-dshst-part~="sidebar-collapsed"]) .dshst-rail'));
check('Qoder 样式不使用 backdrop-filter（折叠动画无实时模糊开销）', !/backdrop-filter\s*:/.test(css) && css.includes('80%, transparent'));
check('alpha.6：Qoder 模式支持拖动顶部握把上下移动图标列（位置持久化 + 方向键微调）', client.includes("className: 'dshst-railGrip'") && client.includes('onGripDown') && client.includes('onGripKey') && client.includes('qoderOffset: 0') && css.includes('.dshst-railGrip') && css.includes('cursor: ns-resize') && client.includes('dshstGlyph(\'ellipsis\', 12)'));
check('alpha.6：悬浮条拖动有上下限（上=默认锚点，下=计费卡区域上方 8px）且越界旧偏移会被回写夹紧', client.includes('const maxTop = Math.max(minTop, Math.round(bottomLimit - 8 - railHeight));') && client.includes('bottomLimit = footerTop !== null ? footerTop : window.innerHeight') && client.includes('store.qoderOffset !== effectiveOffset') && client.includes("displayOffsetRef.current = effectiveOffset"));
check('alpha.6：底部操作区折叠条（注入 footArea 顶部；只隐藏 footer-actions、保留头像；展开↓/折叠 180°↑；状态持久化并兼容 dst-foot-folded）', client.includes('function dshstInstallFootToggle()') && client.includes("button.className = 'dshst-footToggle'") && css.includes('body[data-dshst-ui][data-dshst-foot-folded] [data-dshst-part~="footer-actions"]') && css.includes('transform: rotate(180deg);') && client.includes('footFolded: false') && client.includes("setItem('dst-foot-folded'") && client.includes('dshstInstallFootToggle()'));
check('alpha.7：折叠态 Qoder 悬浮条可收起为左缘恢复把手（不遮时间线；展开态自动恢复完整 rail）', client.includes("const foldedFloating = qoderStyle && collapsed && store.railFolded === true;") && client.includes("className: 'dshst-railUnfold'") && client.includes("className: 'dshst-railBtn dshst-railFold'") && client.includes('railFolded: false') && css.includes('.dshst-railUnfold') && css.includes('border-radius: 0 999px 999px 0;'));
check('alpha.8：选中的图标用主题色高亮（rail 活动项 / 首页会话态 / 两种样式 / 图标选择器选中项）', css.includes('--dshst-accent: var(--dsw-alias-state-business-primary, #4176e6)') && client.includes('const homeSelected = active === null;') && css.includes('color: var(--dshst-accent);') && css.includes('background: color-mix(in srgb, var(--dshst-accent) 14%, transparent);') && css.includes('.dshst-pickerCell.is-active { background: color-mix(in srgb, var(--dshst-accent) 13%, transparent); color: var(--dshst-accent);'));
check('alpha.9：会话树缩放 0.70–1.60（仅展开态 region-area，zoom + 反比留位/宽度补偿不溢出，持久化）', client.includes('listScale: 1, contentLineHeight: 0') && client.includes("b.style.setProperty('--dshst-list-scale'") && client.includes('data-dshst-tree-scaled') && css.includes('zoom: var(--dshst-list-scale, 1);') && css.includes('width: calc(100% - var(--dshst-rail-w, 40px) * var(--dshst-list-scale-inv, 1));') && !css.includes('width: calc((100% - var(--dshst-rail-w, 40px)) * var(--dshst-list-scale-inv, 1));') && client.includes("sliderRow('listScale'"));
check('alpha.9：正文排版恢复（正文行高 0/1.10–2.40、字距 -0.05–0.08em、字重 50–900、OpenType calt/case/tnum/ss01/cv11；只作用于会话正文文字块）', client.includes('contentLineHeight') && client.includes('letterSpacing') && client.includes('fontWeight') && client.includes('fontFeatures') && client.includes('data-dshst-body-lh') && client.includes('data-dshst-body-track') && client.includes('data-dshst-body-weight-on') && client.includes('data-dshst-body-feats') && css.includes('data-dshst-body-lh') && css.includes('data-dshst-body-track') && css.includes('data-dshst-body-weight-on') && css.includes('data-dshst-body-feats') && css.includes('center-col') && client.includes("centerCol: 'center-col'") && css.includes('blockquote') && client.includes('DSHST_FONT_FEATURES') && client.includes('calt') && client.includes('cv11'));
check('alpha.9：工作区文件夹图标右键菜单（含调色板菜单图标）+ 共享图标选择器 + 会话树替换注入', client.includes("id: 'sidebar-tuner.workspaceIcon', target: 'workspace'") && client.includes("id: 'changeFolderIcon'") && client.includes("icon: { key: 'sidebar-tuner.workspaceIcon' }") && client.includes("name: 'contextMenu.icon', key: 'sidebar-tuner.workspaceIcon'") && client.includes("return dshstGlyph('palette', (props && props.size) || 16)") && client.includes('dshstRequestWorkspacePicker') && client.includes('function dshstInstallWorkspaceIcons()') && client.includes('dshstGlyphMarkup(key, 16)') && client.includes("Object.keys(state.workspaceIcons || {})") && css.includes('[data-dshst-ws-icon] > svg') && css.includes('.dshst-wsGlyphNode') && client.includes('workspaceIcons: {}') && client.includes("inject: ['slots'], apply: dshstApply"));
check('alpha.9：设置页恢复默认（全部恢复：样式/宽度/图标大小/会话树缩放/正文排版/图标与工作区自定义/底部操作区折叠/悬浮位置）', client.includes('const resetAll = () => dshstSetState') && client.includes('s.listScale = 1; s.contentLineHeight = 0; s.letterSpacing = 0; s.fontWeight = 0; s.fontFeatures = []; s.terminalLigatures = false;') && client.includes('s.workspaceIcons = {}; s.order = []; s.hidden = []; s.icons = {};') && client.includes("S('reset.all.button')") && client.includes("'reset.all.button': '恢复默认'") && css.includes('.dshst-slider') && css.includes('.dshst-chip.is-active'));
check('0.5.2：设置页样式名称统一为「悬浮风格」，底部说明改为悬浮条说法且用户文案不再出现 Qoder', client.includes("S('style.floating')") && client.includes("'style.floating': '悬浮风格'") && client.includes("'style.desc.floating': '悬浮风格：圆角玻璃胶囊 dock") && client.includes('悬浮风格即圆角胶囊状的悬浮条。') && !client.includes('Qoder 位置') && !client.includes('Qoder position') && !client.includes('Qoder’s design') && !client.includes('Qoder のデザイン') && !client.includes('Qoder-Design') && !client.includes('diseño de Qoder') && !client.includes('design de Qoder') && !client.includes('дизайном Qoder') && !client.includes('design do Qoder'));
check('alpha.10：FR-4 会话树 rowHeight 24–40（默认32）与图标间距 railGap 0–12（默认跟随样式）可调、持久化、可全部恢复默认', client.includes('rowHeight: 32, railGap: null') && client.includes("sliderRow('rowHeight'") && client.includes("key: 'railGap'") && client.includes("'--dshst-user-gap': store.railGap === null ? undefined : store.railGap + 'px'") && css.includes('gap: var(--dshst-user-gap, var(--dshst-gap));') && css.includes('gap: var(--dshst-user-gap, 4px);') && css.includes('data-dshst-row-height') && css.includes('height: var(--dshst-row-height, 32px) !important;') && client.includes('s.rowHeight = 32; s.railGap = null;'));
check('alpha.10：NFR-3/4 观察器收敛到侧栏槽/中心列壳，不再监听整页 body 的 streaming DOM', client.includes('function dshstWatchSidebar(callback, options)') && client.includes("dshstWatchSidebar(schedule, { attributes: true, attributeFilter: ['data-dshst-part'] })") && client.includes('stopWatch = dshstWatchSidebar(schedule);') && client.includes("dshstWatchSidebar(schedule, { attributes: true, attributeFilter: ['class', 'data-dshst-part'] })") && !client.includes("mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-dshst-part'") && !client.includes("observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-dshst-part'] });"));
check('alpha.10：FR-4/FR-7 terminalLigatures 终端连字 + 旧 override.json 只读迁移（listScale/railWidth/foldedGap/排版字段；旧 icon rowHeight 不误映射）', client.includes('terminalLigatures: false') && client.includes('data-dshst-terminal-ligatures') && css.includes('body[data-dshst-ui][data-dshst-terminal-ligatures] .xterm') && client.includes('function dshstMapLegacyOverride(raw)') && client.includes("fetch('/sidebar-tuner-legacy/config'") && client.includes('raw.foldedGap') && client.includes('icon rowHeight (24–36) is intentionally not mapped') && fs.readFileSync(path.join(root, 'index.js'), 'utf8').includes("path.join(DIR, 'override.json')"));
check('alpha.10：FR-1.6 拖动排序边缘自动滚动（rAF 自停），FR-1.7 菜单方向键/Home/End/焦点回收，FR-8.3 选择器方向键与底部原生/恢复默认按钮', client.includes('const autoScrollTick = () =>') && client.includes('nav.scrollTop = Math.max(0, Math.min(max, before + delta));') && client.includes('autoScrollRef.current = window.requestAnimationFrame(autoScrollTick)') && client.includes('const onMenuKey = (event) =>') && client.includes("event.key === 'ArrowDown'") && client.includes('menuReturnFocusRef') && client.includes('const onPickerKey = (event) =>') && client.includes('dshst-pickerFootBtn') && css.includes('.dshst-pickerFootBtn'));
check('alpha.10：紧凑原生折叠态为宿主已收起的会话列补 48px 让位，rail 不压会话标题/标签（drawer 例外）', client.includes("document.body.setAttribute('data-dshst-native-collapsed', '')") && css.includes('body[data-dshst-ui][data-dshst-native-collapsed]:not(:has([data-sidebar-drawer])) [data-dshst-part~="center-col"] {') && css.includes('margin-left: 48px;'));
check('i18n：设置页全部 key 化（无硬编码 CJK/t 对）、跟随 DSH ctx.locale 的 8 语言字典、Intl 数值/复数/日期、弹性与逻辑属性布局', (() => {
  const ui = fs.readFileSync(path.join(root, 'src', 'settings.js'), 'utf8');
  const i18n = fs.readFileSync(path.join(root, 'src', 'i18n.js'), 'utf8');
  return client.includes("inject: ['slots'], apply: dshstApply") && client.includes('function dshstBindLocaleService(service)') && client.includes('function dshstUseLocaleRevision()') && client.includes('new Intl.NumberFormat') && client.includes('new Intl.PluralRules') && client.includes('new Intl.DateTimeFormat') && !/[\u3400-\u9fff]/.test(ui) && !/\bt\(/.test(ui) && ui.includes("S('group.rail')") && ui.includes("S('reset.all.button')") && ['en', 'zh', 'ja', 'es', 'fr', 'de', 'ru', 'pt'].every((loc) => i18n.includes('\n    ' + loc + ': {') || i18n.includes('  ' + loc + ': {')) && i18n.includes("'style.floating': 'Floating'") && css.includes('text-align: start;') && css.includes('text-align: end;') && css.includes('padding-inline:') && css.includes('flex: 1 1 260px;') && css.includes('flex-wrap: wrap;');
})(), '见 tests/i18n.test.mjs');
check('0.5.1：dshstWatchSidebar 在槽出现/重挂时同步回调首次遍历，补标已存在子树（不等下一次 DOM 变化）', client.includes('try { callback([], slot); } catch (e) { /* best effort */ }') && client.includes('const stopSidebarWatch = dshstWatchSidebar((records, attachedSlot) => {') && client.includes('if (attachedSlot) {') && client.includes('walk(attachedSlot);') && client.includes('}, 200);'));
check('0.5.2：右键显隐标记改为 pin 图钉图标（不再用 ✓ 字符）', client.includes("shown ? dshstGlyph('pin', 14) : null") && !client.includes('\\u2713') && !client.includes('checkText') && css.includes('body[data-dshst-ui] .dshst-menuCheck.is-on { color: var(--dsw-alias-state-business-primary, #4176e6); }') && client.includes('悬浮条位置') && client.includes('floating bar position'));
check('0.5.2：新增底部操作区缩放与账号入口缩放（footerScale/accountScale 0.70–1.60；作用于原生 sidebar.footer.action 槽及其折叠条、settings-area，不绑定计费卡插件，不碰 region-area/rail）', client.includes('footerScale: 1, accountScale: 1') && client.includes("sliderRow('footerScale', 'footerScale.label', 'footerScale.desc', 0.7, 1.6, 0.01") && client.includes("sliderRow('accountScale', 'accountScale.label', 'accountScale.desc', 0.7, 1.6, 0.01") && client.includes('s.footerScale = 1; s.accountScale = 1;') && client.includes("b.style.setProperty('--dshst-footer-scale'") && client.includes("b.style.setProperty('--dshst-account-scale'") && client.includes('data-dshst-footer-scaled') && client.includes('data-dshst-account-scaled') && client.includes("'data-dshst-footer-scaled', 'data-dshst-account-scaled'") && client.includes("'--dshst-footer-scale', '--dshst-account-scale'") && css.includes('body[data-dshst-ui][data-dshst-footer-scaled] .dshst-footToggle,') && css.includes('body[data-dshst-ui][data-dshst-footer-scaled] [data-dshst-part~="footer-actions"]') && css.includes('zoom: var(--dshst-footer-scale, 1);') && css.includes('body[data-dshst-ui][data-dshst-account-scaled] [data-dshst-part~="settings-area"]') && css.includes('zoom: var(--dshst-account-scale, 1);'));
check('0.5.2：收紧底部留白（隐藏原生 scrollFade + 会话列表 padding-bottom:16px 归零；bridge 新增 scroll-fade / workspace-list 标）', client.includes("scrollFade: 'scroll-fade'") && client.includes("list: 'workspace-list'") && css.includes('body[data-dshst-ui]:not([data-dshst-off]) [data-dshst-part~="scroll-fade"] { display: none !important; }') && css.includes('body[data-dshst-ui]:not([data-dshst-off]) [data-dshst-part~="region-area"] [data-dshst-part~="workspace-list"] { padding-bottom: 0 !important; }'));
check('0.5.2：设置页“侧栏管理”总开关（enabled 默认 true，role=switch，关闭立即停用侧栏管理，设置保留；全部恢复回启用）', client.includes('enabled: true, railWidth') && client.includes("typeof raw.enabled === 'boolean'") && client.includes('enabled: prev.enabled !== false,') && client.includes('s.enabled = true;') && client.includes("role: 'switch'") && client.includes('s.enabled = s.enabled === false') && client.includes("S(state.enabled !== false ? 'enabled.on' : 'enabled.off')") && client.includes("'group.master': '侧栏管理'") && css.includes('body[data-dshst-ui] .dshst-switch.is-on') && css.includes('transform: translateX(16px);'));
check('0.5.2：停用总开关时恢复原生侧栏（保留 data-dshst-ui 仅供设置页样式，data-dshst-off 抑制全部改造：不渲染 rail/菜单、隐藏折叠条与自定义工作区字形、停发 body 变量、原生列表/渐隐/布局还原、右键贡献返回空）', client.includes("document.body.setAttribute('data-dshst-off', '')") && client.includes("if (store.enabled === false) b.setAttribute('data-dshst-off', '')") && client.includes('if (store.enabled === false) return null;') && client.includes('if (on && store.listScale !== 1)') && client.includes('if (store.enabled !== false && store.rowHeight !== 32)') && client.includes('if (on && store.footerScale !== 1)') && client.includes('if (store.enabled !== false && store.footFolded)') && client.includes('if (state.enabled !== false) icons = state.workspaceIcons || {};') && client.includes('if (dshstGetState().enabled === false) return [];') && css.includes('body[data-dshst-ui]:not([data-dshst-off]):not(:has([data-sidebar-drawer])) [data-dshst-part~="sidebar-root"] [data-dshst-part~="panel-list"]') && css.includes('body[data-dshst-ui]:not([data-dshst-off]):not(:has([data-sidebar-drawer])) [data-dshst-part~="sidebar-root"]:not([data-dshst-part~="sidebar-collapsed"]) [data-dshst-part~="region-area"]') && css.includes('body[data-dshst-ui][data-dshst-off] .dshst-footToggle,') && css.includes('body[data-dshst-ui][data-dshst-off] .dshst-wsGlyphNode') && css.includes('body[data-dshst-ui]:not([data-dshst-off]) [data-dshst-ws-icon] > svg'));
check('左上角原生折叠按钮保持原始状态（不注入位移/样式）', !css.includes('[data-sidebar-toggle]') && !client.includes('[data-sidebar-toggle]'));
check('展开态会话区显式让出图标列宽度（冷启动不重叠）', css.includes('[data-dshst-part~="region-area"]') && css.includes('margin-left: var(--dshst-rail-w, 40px)') && client.includes("setProperty('--dshst-rail-w'"));
check('内置图标库为 Lucide 1.94.0（ISC，≥300 个可选图标）', (() => {
  const src = fs.readFileSync(path.join(root, 'src', 'icons.js'), 'utf8');
  const n = (src.match(/^  [A-Za-z]+: \{ name: "/gm) || []).length;
  const licensed = fs.readFileSync(path.join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8').includes('ISC License') && src.includes('Lucide 1.94.0');
  return n >= 300 && licensed && n.toString();
})());
check('设置：图标列宽度三档（紧凑/舒适/宽松 = 36/40/48px）与图标大小三档（小/中/大 = 14/16/20px）独立', client.includes('compact: 36, comfortable: 40, wide: 48') && client.includes('small: 14, medium: 16, large: 20') && client.includes("railWidth: 'comfortable'") && client.includes("iconSize: 'medium'") && client.includes('raw.buttonSize === 36 || raw.buttonSize === 40'));
check('不含旧版 CSS 注入遗留', !client.includes('data-dst-tip') && !client.includes('#dst-rail-entry'));
check('样式内联为 CSS 常量', client.includes('const CSS = ') && client.includes('.dshst-rail'));
check('正式 client.js 不含 dev 轮询（热重载不进生产）', !client.includes('sidebar-tuner-dev/revision') && !client.includes('function dshstStartDevReload'));
check('CSS 关闭即恢复：规则受 body[data-dshst-ui] 门控', css.includes('body[data-dshst-ui] .dshst-rail') && css.includes('.dshst-rail {\n  display: none;'));
check('只有 hover/active 过渡，不动 width/height', !/transition:[^;]*(width|height|grid)/.test(css.replace(/\s+/g, ' ')));

if (failed > 0) {
  console.log('\n' + failed + ' 项未通过');
  process.exit(1);
}
console.log('\n全部通过');
