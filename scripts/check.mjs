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
const timelineCss = fs.readFileSync(path.join(root, 'src', 'styles', 'timeline.css'), 'utf8');
let failed = 0;
const check = (name, ok, detail) => {
  console.log((ok ? '  ✓ ' : '  ✗ ') + name + (detail !== undefined ? '  ' + detail : ''));
  if (!ok) failed++;
};

console.log('== 0.5.x 客户端插件检查 ==');
check('版本号为 0.5.7-alpha.1（右侧精修对话时间线；复用原生行为）', /^0\.5\.7-alpha\.1$/.test(pkg.version), pkg.version);
check('package.json 声明 client 入口', pkg.dsh && pkg.dsh.client && pkg.dsh.client.platform === 'web');
check('exports 暴露 ./client', pkg.exports && pkg.exports['./client'] === './client.js');
check('exports 暴露 .', pkg.exports && pkg.exports['.'] === './index.js');
check('宿主 index.js 无业务写入且两条可选只读路由沿用 DSH 默认鉴权（不显式设置 auth/匿名）：仅存在旧 override.json 时开 legacy、仅 .dev-hot 时开 revision', (() => {
  const host = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
  return host.includes('if (fs.existsSync(OVERRIDE_FILE))') && host.includes('/sidebar-tuner-legacy/config') && host.includes('if (fs.existsSync(DEV_FLAG))') && host.includes('/sidebar-tuner-dev/revision') && !host.includes('auth:') && !host.includes("'anonymous'") && !host.includes('webserver/index-inject') && !/writeFileSync|appendFileSync/.test(host);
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
check('alpha.10：紧凑原生折叠态为宿主已收起的会话列补 48px rail 让位 + 独立折叠左间隙，rail 不压会话标题/标签（drawer 例外）', client.includes("document.body.setAttribute('data-dshst-native-collapsed', '')") && css.includes('body[data-dshst-ui][data-dshst-native-collapsed]:not(:has([data-sidebar-drawer])) [data-dshst-part~="center-col"] {') && css.includes('margin-left: calc(48px + var(--dshst-float-gap-collapsed, 10px));'));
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
check('0.5.2：停用总开关时恢复原生侧栏（保留 data-dshst-ui 仅供设置页样式，data-dshst-off 抑制全部改造：不渲染 rail/菜单、隐藏折叠条与自定义工作区字形、停发 body 变量、原生列表/渐隐/布局还原、右键贡献返回空）', client.includes("document.body.setAttribute('data-dshst-off', '')") && client.includes("if (store.enabled === false) b.setAttribute('data-dshst-off', '')") && client.includes('if (store.enabled === false) return null;') && client.includes('if (on && store.listScale !== 1)') && client.includes('if (store.enabled !== false && store.rowHeight !== 32)') && client.includes('if (on && store.footerScale !== 1)') && client.includes('if (store.enabled !== false && store.footFolded)') && client.includes('icons = state.workspaceIcons || {};') && client.includes('if (dshstGetState().enabled === false) return [];') && css.includes('body[data-dshst-ui]:not([data-dshst-off]):not(:has([data-sidebar-drawer])) [data-dshst-part~="sidebar-root"] [data-dshst-part~="panel-list"]') && css.includes('body[data-dshst-ui]:not([data-dshst-off]):not(:has([data-sidebar-drawer])) [data-dshst-part~="sidebar-root"]:not([data-dshst-part~="sidebar-collapsed"]) [data-dshst-part~="region-area"]') && css.includes('body[data-dshst-ui][data-dshst-off] .dshst-footToggle,') && css.includes('body[data-dshst-ui][data-dshst-off] .dshst-wsGlyphNode') && css.includes('body[data-dshst-ui]:not([data-dshst-off]) [data-dshst-ws-icon] > svg'));
check('0.5.3-alpha.0：工作区彩虹文件夹（默认关闭；仅图标/图标+名称/再加底色三档；8语言文案；恢复默认与卸载清理）', client.includes('rainbowFolders: \'off\'') && client.includes("DSHST_RAINBOW_MODES = Object.freeze(['off', 'icons', 'labels', 'surfaces'])") && client.includes('DSHST_RAINBOW_TONES = 6') && client.includes('DSHST_RAINBOW_MODES.includes(raw.rainbowFolders)') && client.includes('rainbowFolders: prev.rainbowFolders') && client.includes('const setRainbow = (name)') && client.includes("S('rainbow.' + name)") && client.includes("s.rainbowFolders = 'off';") && client.includes('rainbow = DSHST_RAINBOW_MODES.includes(state.rainbowFolders) && state.rainbowFolders !== \'off\'') && client.includes('markTone(row, toneIndex, custom)') && client.includes("b.setAttribute('data-dshst-rainbow', mode)") && client.includes("'data-dshst-rainbow'") && client.includes("document.querySelectorAll('[data-dshst-rainbow-index]')") && client.includes("'rainbow.label': '工作区彩虹文件夹'") && client.includes("'rainbow.label': 'Rainbow workspace folders'"));
check('0.5.3-alpha.0：彩虹色染工作区图标/悬停箭头、名称与可选底色（Primary 六色循环，浅/深主题分色，总开关关闭即还原）', css.includes('body[data-dshst-ui][data-dshst-rainbow]:not([data-dshst-off]) [data-dshst-rainbow-index="0"] { --dshst-rainbow: hsl(4 56% 48%); }') && css.includes('body[data-ds-dark-theme][data-dshst-ui][data-dshst-rainbow]:not([data-dshst-off]) [data-dshst-rainbow-index="0"] { --dshst-rainbow: hsl(4 90% 61%); }') && css.includes('[data-dshst-rainbow-index="5"]') && css.includes('> span:nth-child(1),') && css.includes('> span:nth-child(2)') && css.includes('> span:nth-child(3)') && css.includes('color: var(--dshst-rainbow) !important;') && css.includes('data-dshst-rainbow="labels"') && css.includes('data-dshst-rainbow="surfaces"') && css.includes('color-mix(in srgb, var(--dshst-rainbow) 6%, transparent) !important') && css.includes('color-mix(in srgb, var(--dshst-rainbow) 10%, transparent) !important'));
check('0.5.3-alpha.1：活动会话继承所属工作区的档位与自定义色（HoverCard 包裹层下识别直属会话；标题全档着色；再加底色档 8%/10% 同色洗底；非活动会话与搜索不染）', client.includes('const directSessionRows = (container) =>') && client.includes('let group = row.parentElement || null;') && client.includes('for (let depth = 0; depth < 4 && group && group.parentElement && directSessionRows(group).length === 0; depth += 1)') && client.includes('for (const sessionRow of directSessionRows(group))') && client.includes('if (rainbow && followSessions) markTone(sessionRow, toneIndex, custom);') && client.includes('else clearTone(sessionRow);') && css.includes('[data-row-key^="session:"][data-dshst-rainbow-index][aria-selected="true"] > span:nth-child(2)') && css.includes('color-mix(in srgb, var(--dshst-rainbow) 8%, transparent) !important') && css.includes('[data-dshst-rainbow-index][aria-selected="true"]:hover') && css.includes('color-mix(in srgb, var(--dshst-rainbow) 10%, transparent) !important') && !css.includes('[data-row-key^="session:"][data-dshst-rainbow-index] {') && !css.includes('data-row-key^="session:"[aria-selected="false"]'));
check('0.5.3-alpha.1：自定义工作区/图标颜色状态（#rrggbb 规范化白名单；两字典持久化、重置清理；不改变档位）', client.includes('workspaceColors: {}, railColors: {}') && client.includes('const DSHST_HEX_COLOR = /^#[0-9a-f]{6}$/i;') && client.includes('function dshstNormalizeColor(value)') && client.includes('return DSHST_HEX_COLOR.test(color) ? color : null;') && client.includes('Object.entries(raw.workspaceColors') && client.includes('Object.entries(raw.railColors') && client.includes('workspaceColors: Object.assign({}, prev.workspaceColors)') && client.includes('railColors: Object.assign({}, prev.railColors)') && client.includes('s.railColors = {}; s.workspaceColors = {};') && client.includes('Object.keys(state.railColors || {}).length > 0') && client.includes('Object.keys(state.workspaceColors || {}).length > 0'));
check('0.5.3-alpha.1：右键色卡（工作区菜单新增更改文件夹颜色；图标列菜单新增更改图标颜色含首页；24 色卡+自动+取色器/Hex/应用；离线图标 swatchBook）', client.includes("id: 'changeFolderColor'") && client.includes("label: dshstT('ui', 'workspace.color')") && client.includes("icon: { key: 'sidebar-tuner.workspaceColor' }") && client.includes('dshstRequestWorkspaceColorPicker(target)') && client.includes("key: 'sidebar-tuner.workspaceColor'") && client.includes("dshstGlyph('swatchBook', (props && props.size) || 16)") && client.includes('function ColorPicker(props)') && client.includes('const DSHST_COLOR_SWATCHES = Object.freeze([') && client.includes("DSHST_COLOR_SWATCHES.map((color)") && client.includes("type: 'color', className: 'dshst-colorWell'") && client.includes("className: 'dshst-colorHex'") && client.includes("onClick: applyDraft") && client.includes("dshstUI('color.auto.' + kind)") && client.includes('dshstSubscribeWorkspaceColorPicker') && client.includes("setColorPicker({ kind: 'rail', id: colorTarget.id, label: colorTarget.label })") && client.includes("setColorPicker({ kind: 'workspace', id: request.id, label: request.label })") && client.includes("openMenuAt(event.clientX, event.clientY, 'home')") && client.includes("dshstUI('menu.color')") && client.includes("dshstUI('color.title', { name: colorPicker.label })") && client.includes("note: dshstUI('color.note.' + colorPicker.kind)"));
check('0.5.3-alpha.1：自定义色应用（工作区覆盖属组并按需启用仅图标；图标列自动回主题色/自定义色染图标与活动高亮；重置清颜色）', client.includes('function dshstRailColorProps(colors, id)') && client.includes('dshstRailColorProps(railColors, \'home\')') && client.includes('dshstRailColorProps(railColors, entry.id)') && client.includes("if (!DSHST_RAINBOW_MODES.includes(s.rainbowFolders) || s.rainbowFolders === 'off') s.rainbowFolders = 'icons';") && client.includes('s.workspaceColors[colorPicker.id] = color;') && client.includes('delete s.workspaceColors[colorPicker.id];') && client.includes('s.railColors[colorPicker.id] = color;') && client.includes('delete s.railColors[colorPicker.id];') && client.includes('s.icons = {}; s.railColors = {}; s.qoderOffset = 0;') && client.includes('s.railColors = {}; s.workspaceColors = {};') && client.includes("node.setAttribute('data-dshst-rainbow-custom', '')") && client.includes("node.style.setProperty('--dshst-rainbow', color)") && client.includes("node.style.removeProperty('--dshst-rainbow')") && css.includes('body[data-dshst-ui] .dshst-railBtn[data-dshst-color],') && css.includes('color: var(--dshst-rail-color);') && css.includes('color-mix(in srgb, var(--dshst-rail-color) 14%, transparent)') && css.includes('color-mix(in srgb, var(--dshst-rail-color) 18%, transparent)') && css.includes('body[data-dshst-ui] .dshst-colorPicker') && css.includes('.dshst-colorAuto--workspace .dshst-colorAutoSwatch') && css.includes('.dshst-swatch.is-active') && css.includes('.dshst-colorCustom') && css.includes('.dshst-colorApply:disabled'));
check('0.5.3-alpha.3：彩虹说明精简为八语言一致口径（顺序循环、三档由浅至深、右键自定义、实时保存）', client.includes("'rainbow.desc': '按工作区在会话树里的顺序，循环使用彩虹颜色，三档由浅至深，右键工作区也可自定义颜色；实时生效并自动保存。'") && client.includes("'rainbow.desc': 'Cycles rainbow colors across workspaces in session-tree order. The three levels grow from light to full, and right-clicking a workspace lets you choose a custom color. Applies live and saves automatically.'") && !client.includes('Obsidian Primary 的六色配色') && !client.includes('Obsidian Primary’s six colors') && !client.includes('Obsidian Primary'));
check('0.5.3-alpha.3：活动会话跟随独立开关（store 默认 true/布尔 sanitize；设置行内嵌套 role=switch 并单独写入；恢复默认回 true；自定义检测含 false）', client.includes('rainbowActiveSession: true') && client.includes('typeof raw.rainbowActiveSession === \'boolean\'') && client.includes('rainbowActiveSession: prev.rainbowActiveSession') && client.includes("s.rainbowFolders = 'off'; s.rainbowActiveSession = true;") && client.includes('s.rainbowFolders = \'off\';\n        s.rainbowActiveSession = true;') && client.includes('|| state.rainbowActiveSession === false') && client.includes('className: \'dshst-setRow dshst-setRow--rainbowFollow\'') && client.includes("role: 'switch', 'aria-checked': state.rainbowActiveSession !== false ? 'true' : 'false'") && client.includes('s.rainbowActiveSession = s.rainbowActiveSession === false;') && client.includes("S(state.rainbowActiveSession !== false ? 'rainbowActive.on' : 'rainbowActive.off')") && client.includes("'rainbowActive.label': '活动会话跟随工作区配色'") && client.includes("'rainbowActive.label': 'Active session follows workspace color'") && css.includes('.dshst-setRow--rainbowFollow') && css.includes('border-inline-start: 2px solid var(--dsw-alias-border-l3'));
check('0.5.3-alpha.3：开关关闭仅撤销会话行色调与自定义覆盖（工作区/嵌套组/图标列不变），重开恢复；总开关 off 仍清理全部会话标记', client.includes('let followSessions = false;') && client.includes('followSessions = state.rainbowActiveSession !== false;') && client.includes('if (rainbow && followSessions) markTone(sessionRow, toneIndex, custom);') && client.includes('else clearTone(sessionRow);') && client.includes('document.querySelectorAll(\'[data-dshst-rainbow-index]\')'));
check('0.5.3-alpha.2：自定义图标色覆盖基础、悬浮风格与紧凑折叠态的主题色规则（位于变体之后并含 hover/active/选中高亮）', (() => {
  const custom = css.lastIndexOf('body[data-dshst-ui] .dshst-railBtn[data-dshst-color],');
  const qoder = css.indexOf('body[data-dshst-ui] .dshst-rail--qoder .dshst-railBtn.is-active,');
  const collapsed = css.indexOf('body[data-dshst-ui] .dshst-rail--collapsed-native .dshst-railBtn.is-active,');
  return custom > qoder && custom > collapsed && qoder > 0 && collapsed > 0
    && css.includes('body[data-dshst-ui] .dshst-railBtn[data-dshst-color]:active {')
    && css.includes('body[data-dshst-ui] .dshst-railBtn[data-dshst-color].is-active:hover {');
})());
check('0.5.4-alpha.0：图标列悬停高亮与灵动微动效（悬浮条 8% 柔光底、自定义色 10% 呼应底；真实鼠标悬停且未选中/未拖拽时缩放 1.1 倍并轻转 -6°，移开或选中归位，减弱动态模式关闭）', (() => {
  const start = css.indexOf('body[data-dshst-ui] .dshst-rail--qoder .dshst-railBtn:hover {');
  const qoderHover = start < 0 ? '' : css.slice(start, css.indexOf('}', start) + 1);
  return qoderHover.includes('background: color-mix(in srgb, var(--dshst-qoder-ink) 8%, transparent);')
    && !qoderHover.includes('background: transparent;')
    && css.includes('body[data-dshst-ui] .dshst-railBtn[data-dshst-color]:not(.is-active):not(.is-dragging):hover {')
    && css.includes('background: color-mix(in srgb, var(--dshst-rail-color) 10%, transparent);')
    && css.includes('@media (hover: hover) and (pointer: fine) {')
    && css.includes('.dshst-rail:not(.is-dragging) .dshst-railBtn:hover:not(.is-active):not(.is-dragging) svg {')
    && css.includes('transform: scale(1.1) rotate(-6deg);')
    && css.includes('transition: transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1);')
    && css.includes('transform-origin: center;')
    && css.includes('transition: transform 160ms cubic-bezier(0.22, 0.8, 0.3, 1);')
    && css.includes('transform: none !important;')
    && css.includes('transition: none !important;');
})());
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
check('主会话悬浮卡片：展开态与侧栏间隙默认 0px、顶/右/底 10px、18px 圆角、可调描边与层叠软阴影；折叠态使用独立左间隙默认 10px（悬浮风格贴视口留白、原生折叠 = 48px rail + 折叠左间隙），drawer 保持原生布局', css.includes('margin: var(--dshst-float-gap-top, 10px) var(--dshst-float-gap-end, 10px) var(--dshst-float-gap-bottom, 10px) var(--dshst-float-gap-start, 0px);') && css.includes('border-radius: var(--dshst-float-radius, 18px);') && css.includes('0 0 0 var(--dshst-float-rim-width, 1px) color-mix(in srgb, var(--dsw-alias-label-primary, #222222) var(--dshst-float-rim-opacity, 9%), transparent),') && css.includes('0 var(--dshst-float-shadow-y, 20px) var(--dshst-float-shadow-blur, 42px) var(--dshst-float-shadow-spread, -20px) rgb(15 23 42 / var(--dshst-float-shadow-alpha, 0.32)),') && css.includes(':has([data-dshst-part~="sidebar-root"][data-dshst-part~="sidebar-collapsed"]) [data-dshst-part~="center-col"] {\n  margin-left: var(--dshst-float-gap-collapsed, 10px);') && css.includes('margin-left: calc(48px + var(--dshst-float-gap-collapsed, 10px));'));
check('右栏悬浮卡片：push 展开时在真正被 Dockkit 平移的 docked 单元/空宿主上绘制圆角、主题底色、同款描边与投影；不造型静止的 .panel，不改全屏，不覆盖宿主 transform/visibility 过渡或添加第二套几何/阴影动画', (() => {
  const a = css.indexOf('/* Floating right sidebar');
  const b = css.indexOf('/* Collapsed states get their own left gap', a);
  if (a < 0 || b < 0) return false;
  const block = css.slice(a, b);
  return block.includes('[data-rightbar-col] [data-sidebar-right-panel="push"][data-sidebar-right-open] {\n  overflow-clip-margin: 64px;')
    && block.includes('[data-sidebar-right-panel="push"] :is([data-dockkit-host="dock"], [data-dockkit-empty]) {')
    && block.includes('margin: var(--dshst-float-gap-top, 10px) var(--dshst-float-gap-end, 10px) var(--dshst-float-gap-bottom, 10px) 0;')
    && block.includes('border-radius: var(--dshst-float-radius, 18px);')
    && block.includes('background-color: var(--dsw-alias-bg-base);')
    && block.includes('overflow: hidden;')
    && block.includes('0 var(--dshst-float-shadow-y, 20px) var(--dshst-float-shadow-blur, 42px) var(--dshst-float-shadow-spread, -20px) rgb(15 23 42 / var(--dshst-float-shadow-alpha, 0.32)),')
    && block.includes('border-left-color: transparent;')
    && !/transition\s*:/.test(block)
    && !/animation\s*:/.test(block)
    && !css.includes('TEMP-ANIMATION-PROBE');
})());
check('开发调试面板仅存在于 dev 构建：实时浮层含 12 项悬浮卡片 CSS 变量（含独立展开/折叠左间隙）、自定义 CSS、重置/复制、localStorage 记忆、可拖动/折叠；生产 client.js 不含面板实现', (() => {
  const dev = fs.readFileSync(path.join(root, 'src', 'dev.js'), 'utf8');
  return client.includes("typeof dshstStartDevPanel === 'function' ? dshstStartDevPanel() : () => {}") && !client.includes('function dshstStartDevPanel') && !client.includes('dshst:dev-lab:v1') && !client.includes('dshst-devlab') && dev.includes('function dshstStartDevPanel()') && dev.includes("const KEY = 'dshst:dev-lab:v1'") && dev.includes("'--dshst-float-gap-start', label: '展开左间隙', def: 0") && dev.includes("'--dshst-float-gap-collapsed', label: '折叠左间隙', def: 10") && dev.includes("'--dshst-float-shadow-alpha'") && dev.includes("'自定义 CSS（即时预览 · 仅本机调试）'") && dev.includes("'复制当前变量'") && dev.includes("'重置外观'") && dev.includes('window.localStorage.setItem(DSHST_DEVLAB_KEY') && dev.includes("head.addEventListener('pointerdown'") && dev.includes("toggleBtn.addEventListener('click'");
})());
check('0.5.5-alpha.0 侧栏微交互：工作区头部三按钮（search/filter/add）同图标列悬停底色 + 图标 scale(1.1) rotate(-6deg) + 按钮抬头 1px；新会话按钮常驻轻投影、悬停上浮 1.5px + 加深投影 + 图标微动；会话行悬停上浮 1px、活动会话与工作区文件夹常驻轻悬浮；均支持按压/减弱动态', (() => {
  const hasBridge = ["newSession: 'new-session-button'", "sectionHeader: 'section-header'", "searchButton: 'section-search-button'", "iconButton: 'section-icon-button'"].every((s) => client.includes(s));
  const hasHeader = css.includes('[data-dshst-part~="section-header"] [data-dshst-part~="section-search-button"]') && css.includes('[data-dshst-part~="section-header"] [data-dshst-part~="section-icon-button"]') && css.includes('background-color: var(--dshst-hover);') && css.includes('transform: translateY(-1px);') && css.includes('transform: scale(1.1) rotate(-6deg);') && css.includes('transition: transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1);') && css.includes('transform: translateY(0) scale(0.96);');
  const hasNewSession = css.includes('[data-dshst-part~="new-session-button"] {') && css.includes('0 1px 2px rgba(15, 23, 42, 0.05),') && css.includes('transform: translateY(-1.5px);') && css.includes('0 8px 18px -7px rgba(15, 23, 42, 0.22),') && css.includes('transform: translateY(-0.5px) scale(1.06);') && css.includes('transform: translateY(0) scale(0.985);');
  const hasRows = css.includes('[data-dshst-part~="region-area"] [data-row-key^="session:"]') && css.includes('[data-dshst-part~="region-area"] [data-row-key^="workspace:"]') && css.includes('background-clip: border-box !important;') && css.includes('translate: 0 -1px;') && css.includes('translate: 0 -1.5px;') && css.includes('translate: 0 -0.5px;') && css.includes('translate 180ms cubic-bezier(0.22, 0.8, 0.3, 1),') && css.includes('inset 0 1px 0 rgba(255, 255, 255, 0.26);') && css.includes('inset 0 1px 0 rgba(255, 255, 255, 0.28);') && css.includes('@media (prefers-reduced-motion: reduce) {') && css.includes('translate: none !important;');
  return hasBridge && hasHeader && hasNewSession && hasRows;
})());
check('alpha dev 设置页「开启调试面板」按钮：红框标题区右上显示，仅 dev 构建出现；点击切换 Dev Lab 显示/隐藏并与面板关闭按钮双向同步，面板状态持久化；生产 client.js 不含面板实现', (() => {
  const dev = fs.readFileSync(path.join(root, 'src', 'dev.js'), 'utf8');
  const ui = fs.readFileSync(path.join(root, 'src', 'settings.js'), 'utf8');
  const i18n = fs.readFileSync(path.join(root, 'src', 'i18n.js'), 'utf8');
  return ui.includes("typeof dshstDevPanelIsOpen === 'function'") && ui.includes('dshstDevPanelSubscribe(setDevPanelOpen)') && ui.includes("className: 'dshst-devOpenBtn' + (devPanelOpen ? ' is-open' : '')") && ui.includes("S(devPanelOpen ? 'devPanel.close' : 'devPanel.open')") && ui.includes('dshstDevPanelSetOpen(!devPanelOpen)') && ui.includes("className: 'dshst-setHeadText'") && css.includes('body[data-dshst-ui] .dshst-setHead { display: flex;') && css.includes('body[data-dshst-ui] .dshst-devOpenBtn {') && css.includes('body[data-dshst-ui] .dshst-devOpenBtn.is-open {') && dev.includes('function dshstDevPanelSetOpen(open)') && dev.includes('function dshstDevPanelIsOpen()') && dev.includes('function dshstDevPanelSubscribe(listener)') && dev.includes('open: saved.open === true') && dev.includes(".dshst-devlab.is-hidden { display: none; }") && dev.includes("mk('button', 'dshst-devlabToggle dshst-devlabClose', '×')") && dev.includes("closeBtn.addEventListener('click', () => dshstDevPanelSetOpen(false))") && i18n.includes("'devPanel.open': '开启调试面板', 'devPanel.close': '关闭调试面板'") && (i18n.match(/'devPanel\.open'/g) || []).length === 8 && !client.includes('function dshstStartDevPanel') && !client.includes('function dshstDevPanelSetOpen');
})());
check('0.5.7-alpha.0 运行中会话槽精致双层羽毛扫光：3.2s 呼吸与 5.6s 扫光解耦；112° 柔光尾 + 窄白亮芯、240% 背景、两端 mask 羽化、峰值 0.64、约 1.4s 穿行后长静息；排除拖拽伪元素与减弱动态静态光环', (() => {
  const bridgeOk = ["dropBefore: 'drop-before'", "dropAfter: 'drop-after'"].every((s) => client.includes(s));
  const key = '[data-row-key^="session:"]:has([data-state="ongoing"]):not([data-dshst-part~="drop-before"]):not([data-dshst-part~="drop-after"])';
  return bridgeOk && css.includes(key + ' {') && css.includes(key + '::before {') && css.includes(key + '::after {') && css.includes('--dshst-running-tint: var(--dshst-rainbow, var(--dshst-accent));') && css.includes('animation: dshst-running-breathe 3.2s ease-in-out infinite;') && css.includes('animation: dshst-running-sheen 5.6s cubic-bezier(0.3, 0.05, 0.22, 1) infinite;') && css.includes('@keyframes dshst-running-breathe {') && css.includes('@keyframes dshst-running-sheen {') && css.includes('linear-gradient(112deg, transparent 46%, rgba(255, 255, 255, 0.16) 48.2%, rgba(255, 255, 255, 0.92) 50%, rgba(255, 255, 255, 0.2) 52.2%, transparent 54.5%)') && css.includes('linear-gradient(112deg, transparent 35%, color-mix(in srgb, var(--dshst-running-tint) 14%, transparent) 42%, color-mix(in srgb, var(--dshst-running-tint) 34%, white) 49%, color-mix(in srgb, var(--dshst-running-tint) 15%, transparent) 57%, transparent 68%)') && css.includes('background-size: 240% 100%;') && css.includes('background-position: 100% 0, 100% 0;') && css.includes('-webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 11%, #000 89%, transparent 100%);') && css.includes('mask-image: linear-gradient(90deg, transparent 0%, #000 11%, #000 89%, transparent 100%);') && css.includes('0%, 54% { background-position: 100% 0, 100% 0; opacity: 0; }') && css.includes('58% { opacity: 0.64; }') && css.includes('80% { background-position: 10% 0, 10% 0; opacity: 0.64; }') && css.includes('87%, 100% { background-position: 10% 0, 10% 0; opacity: 0; }') && css.includes('isolation: isolate;') && css.includes('animation: none !important;') && css.includes('opacity: 0.62 !important;') && css.includes('display: none !important;');
})());

check('0.5.7-alpha.1 右侧/左侧 · 清透星轨（实验性，默认 native/right）：独立 timeline 模块纯外观覆盖原生 TurnNavigator；位置与样式解耦（Native+Right 镜像原生刻度/预览）；不接管事件/滚动/计时', (() => {
  const timelineJs = fs.readFileSync(path.join(root, 'src', 'timeline.js'), 'utf8');
  const buildSrc = fs.readFileSync(path.join(root, 'build.mjs'), 'utf8');
  const storeSrc = fs.readFileSync(path.join(root, 'src', 'store.js'), 'utf8');
  const storeHasTimelineDefaults = storeSrc.includes('DSHST_STATE_VERSION = 2')
    && storeSrc.includes("DSHST_TIMELINE_STYLES = Object.freeze(['native', 'studio'])")
    && storeSrc.includes("DSHST_TIMELINE_POSITIONS = Object.freeze(['right', 'left'])")
    && storeSrc.includes("timelineStyle: 'native', timelinePosition: 'right'");
  const timelinePure = !/querySelector|MutationObserver|ResizeObserver|addEventListener|setInterval|setTimeout|requestAnimationFrame|scrollIntoView|data-index/.test(timelineJs)
    && !/[\u3400-\u9fff]/.test(timelineJs);
  const timelinePositionDecoupled = /if \(enabled\) \{\s+if \(style === 'studio'\) b\.setAttribute\('data-dshst-timeline', 'studio'\);\s+else b\.removeAttribute\('data-dshst-timeline'\);\s+b\.setAttribute\('data-dshst-timeline-pos', position\);/.test(timelineJs);
  const moduleOrder = client.indexOf('function useDshstTimelineAppearance') > 0
    && client.indexOf('function DshstTimelineSettingsSection') > client.indexOf('function useDshstTimelineAppearance')
    && client.indexOf('function SidebarTunerSettingsPage') > client.indexOf('function DshstTimelineSettingsSection');
  return timelinePure && timelinePositionDecoupled && moduleOrder
    && buildSrc.includes("'rail.js', 'timeline.js', 'settings.js'")
    && buildSrc.includes("['rail.css', 'timeline.css']")
    && client.includes('--dshst-tl-accent: var(--dshst-accent')
    && client.includes('function useDshstTimelineAppearance(store)')
    && client.includes("b.setAttribute('data-dshst-timeline', 'studio');")
    && client.includes("b.setAttribute('data-dshst-timeline-pos', position);")
    && client.includes("b.removeAttribute('data-dshst-timeline');")
    && client.includes("b.removeAttribute('data-dshst-timeline-pos');")
    && client.includes('useDshstTimelineAppearance(store);')
    && client.includes("h(DshstTimelineSettingsSection, { key: 'timeline', state, S })")
    && client.includes("s.timelineStyle = 'native';")
    && client.includes('"timeline.style.studio": "清透星轨（实验性）"')
    && client.includes("'data-dshst-timeline', 'data-dshst-timeline-pos'")
    && !client.includes('function dshstInstallTimelineNav')
    && storeHasTimelineDefaults
    && timelineCss.includes('div:has(> nav > div > div > button[data-index])')
    && timelineCss.includes('nav:has(> div > div > button[data-index])')
    && timelineCss.includes('left: auto !important;')
    && timelineCss.includes('right: 12px !important;')
    && timelineCss.includes('margin-left: auto !important;')
    && timelineCss.includes('align-self: flex-end !important;')
    && timelineCss.includes('[data-dshst-timeline-pos="right"]\n  div:has(> nav > div > div > button[data-index])')
    && !timelineCss.includes('[data-dshst-timeline="studio"][data-dshst-timeline-pos="right"]\n  div:has(')
    && timelineCss.includes(':not([data-dshst-timeline="studio"])')
    && timelineCss.includes('transform-origin: right center !important;')
    && timelineCss.includes('inset: 0 0 0 auto !important;')
    && timelineCss.includes('right: calc(100% + 10px) !important;')
    && timelineCss.includes('--dshst-tl-anchor-right: 8px;')
    && timelineCss.includes('--dshst-tl-anchor-left: 8px;')
    && timelineCss.includes('width: 5px !important;')
    && timelineCss.includes('height: 5px !important;')
    && timelineCss.includes('button[data-index][class*="markUnloaded"]::before')
    && timelineCss.includes('background-color: transparent !important;')
    && timelineCss.includes('inset 0 0 0 1.3px color-mix')
    && timelineCss.includes('button[data-index]:not([aria-current="true"]):hover::before')
    && timelineCss.includes('transform: translateY(-50%) scale(1.3) !important;')
    && timelineCss.includes("transform 170ms cubic-bezier(0.34, 1.35, 0.64, 1)")
    && !timelineCss.includes('width 160ms')
    && !timelineCss.includes('height 160ms')
    && timelineCss.includes('button[data-index][aria-current="true"]::before')
    && timelineCss.includes('width: 12px !important;')
    && timelineCss.includes('height: 4px !important;')
    && timelineCss.includes('0 0 5px color-mix(in srgb, var(--dshst-tl-accent) 32%, transparent) !important;')
    && timelineCss.includes('right: calc(100% + 4px) !important;')
    && timelineCss.includes('animation-name: dshst-timeline-preview-in-right !important;')
    && timelineCss.includes('@media (prefers-reduced-motion: reduce)')
    && !timelineCss.includes('backdrop-filter')
    && !timelineCss.includes('linear-gradient')
    && !timelineCss.includes('nav:has(> div > div > button[data-index]):hover')
    && timelineCss.includes('button[data-index]:focus-visible::after {');
})());

if (failed > 0) {
  console.log('\n' + failed + ' 项未通过');
  process.exit(1);
}
console.log('\n全部通过');
