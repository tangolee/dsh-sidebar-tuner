/**
 * CSS builder shared by the host half and the offline tests.
 *
 * Kept free of any DOM / Node import so it can be unit-tested in a bare node
 * process. All selectors use the readable suffix of DSH's CSS-module class
 * names (`_sidebarCol`, `_panelList`, ...) plus the attributes the Host UI
 * already sets (`data-sidebar-collapsed`, `data-windows-titlebar`), so a DSH
 * upgrade that changes the short hash prefix does not break them.
 */

export const DEFAULTS = Object.freeze({
  fontFamily: '',
  fontFamilyZh: '',
  fontFamilyEn: '',
  fontFallbacks: ['system-ui', 'sans-serif'],
  // 侧栏缩放拆成两档（0.4.10 起）。原来的「整列缩放 fontScale」退役：
  //   panelScale —— 只作用于左侧图标列
  //   listScale  —— 会话列，连带底部计费卡与头像入口一起缩
  panelScale: 1,
  listScale: 1,
  lineHeight: 0,
  rowGap: 0,
  compactLayout: true,
  collapsedRail: false,
  settingsUi: true,
  // 对话正文行高倍数。字体、代码字体、字号都已由 DSH 原生「设置 → 通用 → 字体」
  // 负责（text/code/terminal 三个角色各有一族一字号），这里不再重复接管。
  contentLineHeight: 0,
  // ── 0.3.0 新增：字距 / 字重 / OpenType 特性（侧栏与对话共用一套取值）──
  // letterSpacing 单位 em，0 = 不改；fontWeight 0 = 不改（用 DSH 自己的字重）
  letterSpacing: 0,
  fontWeight: 0,
  // 支持的 OpenType 特性：calt / case / tnum / ss01 / cv11
  fontFeatures: [],
  // ── 终端：字体族与字号归原生设置，这里只留原生没有的两项 ──
  // 终端字距 px（原生没有对应设置项）
  terminalLetterSpacing: 0,
  // 终端连字（font-feature-settings: calt/liga）
  terminalLigatures: false,
  // 不跟字体/行高/缩放走的区域。默认留空：0.4.10 起底部计费卡与头像入口
  // 跟随会话列缩放；需要在某块保持原尺寸时，面板里勾「勾选保护」即可。
  fontExclude: [],
  railWidth: 56,
  // 图标列行盒高度（px）。宿主默认 36，16px 图标只占 44%；28 时占比升到 57%。
  // 设 36 即完全回到宿主原生行高。
  rowHeight: 28,
  // 图标线宽：24 网格的 stroke-width 原值。1.5 在 16px 渲染下 = 1.00px 视觉线宽，
  // 落在整数像素上；1.8 得到 1.2px，dpr=1 的屏幕边缘会发灰。
  // 16 网格的图标按同一视觉线宽自动换算（× 16/24）。
  iconStroke: 1.5,
  // 折叠态图标之间的空隙（px）。只作用于折叠栏的 gap，不碰图标尺寸，
  // 也不参与缩放——栏本身留在 1X，所以这个值是所见即所得。
  foldedGap: 2,
  // 折叠态是否跟随「图标列缩放」。默认 false：折叠栏始终按 railWidth 原值显示，
  // 密度只用 foldedGap 调。开启后才把 panelScale 应用到栏宽与栏内行。
  foldedScale: false,
  panelWidth: 232,
  zIndex: 30,
});

const GENERIC = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy',
  'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'ui-rounded',
  'emoji', 'math', 'fangsong',
]);

/** 把一个字体名转成合法的 CSS 字体项：generic 不引号，含空格要引号。 */
function quoteFamily(name) {
  const s = String(name || '').replace(/[";{}<>]/g, '').trim();
  if (!s) return '';
  if (GENERIC.has(s.toLowerCase())) return s;
  return /\s/.test(s) ? `"${s}"` : s;
}

/**
 * 组装字体栈：
 *   1. fontFamily 非空 → 直接当原始栈用（高级覆盖）
 *   2. 否则 = 英文字体 + 中文字体 + 回退项，末尾保证有 generic
 *
 * 英文一定要排在中文前面。浏览器是逐字形回退的：中文字体（思源黑体、苹方、
 * 微软雅黑……）基本都带一套拉丁字形，中文排前面时英文也会被它命中，
 * 选的英文字体就永远轮不到。反过来英文字体没有中日韩字形，
 * 中文自然落到后面的中文字体上，两边各管各的。
 */
function buildStack(c) {
  if (c.fontFamily) return String(c.fontFamily).replace(/[;{}<>]/g, '').trim();
  // 只有回退项、没有任何具名字体时不动字体，避免默认就改写侧栏字体
  if (!c.fontFamilyZh && !c.fontFamilyEn) return '';
  const list = [];
  const push = (name) => {
    const q = quoteFamily(name);
    if (q && !list.includes(q)) list.push(q);
  };
  push(c.fontFamilyEn);
  push(c.fontFamilyZh);
  const fallbacks = Array.isArray(c.fontFallbacks)
    ? c.fontFallbacks
    : String(c.fontFallbacks || '').split(',');
  for (const item of fallbacks) push(item);
  if (!list.some((item) => GENERIC.has(item.toLowerCase()))) list.push('sans-serif');
  return list.join(', ');
}

const COL = '[class*="_sidebarCol"]';
const CENTER = '[class*="_centerCol"]';
const FOLDED = '[data-sidebar-collapsed]';
// 展开态（未折叠）的侧栏：内部重排成「图标列 + 会话列」用这个前缀
const BASE_EXPANDED = `[class*="_frame"]:not(${FOLDED})`;

/** fontExclude 既接受数组，也接受逗号分隔的字符串（面板里的输入框）。 */
function normalizeExcludes(value) {
  const list = Array.isArray(value) ? value : String(value || '').split(/[,，]/);
  return list.map((item) => String(item || '').trim()).filter(Boolean);
}

/**
 * 把「不跟字体缩放走」的区域变成 :not(...) 链。
 *
 * `:not(A *)` 排除 A 里面的一切，`:not(A)` 再排除 A 自己。
 * 这是 Selectors Level 4 的复杂选择器写法，Chromium 88 / Firefox 84 起支持；
 * 不写就退化成原来的「整列通吃」行为。
 */
function exclusionChain(selectorList) {
  const list = normalizeExcludes(selectorList);
  if (!list.length) return '';
  return list.map((item) => `:not(${item}):not(${item} *)`).join('');
}

/**
 * 三个布尔开关走 <html> 上的特性属性，而不是「重新生成 CSS」。
 *
 * 页面里同时存在三份样式来源（启动注入的 <style>、tuner.css 链接、运行时的
 * #dst-live），重新生成只会「加」不会「删」，所以关掉开关时旧规则依然在。
 * 改成属性开关后：面板一勾一取消只是增删 html 上的属性，规则立刻生效或失效。
 */
export const FLAG = Object.freeze({
  compact: 'data-dst-compact',
  rail: 'data-dst-rail',
  push: 'data-dst-push',
  tip: 'data-dst-tip',
});
const F_COMPACT = 'html[data-dst-compact]';
const F_RAIL = 'html[data-dst-rail]';
const F_PUSH = 'html[data-dst-push]';
const EXPANDED = `${F_COMPACT} ${BASE_EXPANDED}`;

function num(value, fallback, min, max) {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function buildCss(input) {
  const c = { ...DEFAULTS, ...(input || {}) };
  const rules = [];

  // ── 1. 字体族（中文 + 英文 + 回退） ────────────────────────────────
  const stack = buildStack(c);
  // 排除区（默认：侧栏底部动作槽里的计费卡片）不吃字体规则
  const keep = exclusionChain(c.fontExclude);
  if (stack) rules.push(`${COL}${keep}, ${COL} *${keep}{font-family:${stack} !important}`);

  // ── 2. 整列等比缩放（内容与轨道一起放大） ──────────────────────────
  // 两条一起才「比例合适」：
  //   1) 内容 zoom：文字、图标、间距按比例放大；
  //   2) 轨道跟着放大：原生侧栏列宽是 frame 上的内联 grid-template-columns，
  //      由页面脚本就地换算（连分隔条的 left 一起），CSS 不参与，避免 !important 互踩。
  // 只做 1) 的话内容会顶出 280px 的轨道（就是之前看到的溢出与挤）。
  // 0.4.10 起拆成两档：会话列（含底部计费卡与头像入口）与图标列各自独立。
  // 结构上只有一层 zoom（`_sidebarCol > *`，会话列系数），图标列在这层内部按
  // 「panelScale ÷ listScale」抵消，最终视觉系数正好是 panelScale；两档互不影响，
  // 也不会多一层嵌套 zoom 累乘。
  const listS = num(c.listScale, 1, 0.7, 1.6);
  const panelS = num(c.panelScale, 1, 0.7, 1.6);
  if (listS !== 1 || panelS !== 1) {
    if (listS !== 1) rules.push(`${COL} > *{zoom:${listS} !important}`);
    // 只在展开态抵消：折叠态是 fixed 图标栏，推挤量与栏宽都按 railWidth 算，
    // 再叠一层比值会让 fixed 定位与 push 的 margin-left 对不上。
    if (panelS !== listS) {
      rules.push(`${EXPANDED} ${COL} [class*="_panelList"]{zoom:${(panelS / listS).toFixed(4)} !important}`);
    }
    // 轨道与分隔条不写 !important：宿主写在 style 属性上的内联值由页面脚本就地换算
    // （frame 的 grid-template-columns、侧栏列的 width、分隔条的 left 三件一起改），
    // 这样宿主每次重写（拖拽、窗口变化、折叠动画）都会在同一毫秒被换算，
    // 分隔条不会停在未缩放的列宽上。
    // zoom 是沿树累乘的，给排除区补一个倒数就能把外层的放大抵消掉。
    // 实测（Chromium 157）：1.2 的外层 + 0.8333 的内层，100px 量回 99.98px。
    // 保护区的倒数只抵会话列这一层（保护区都在会话列/底部域内）。
    //
    // 两个保护项互相包含时（例如「侧栏底部卡片」在「整个侧栏底部」里面），
    // 每个元素都会乘一次倒数，嵌套后变成 1/listS²——反向缩小。
    // 所以每个保护区都加上「不属于其它保护区后代」的排除，只让最外层抵消。
    const keepRoots = normalizeExcludes(c.fontExclude);
    if (keepRoots.length > 0 && listS !== 1) {
      const inverse = (1 / listS).toFixed(4);
      for (const item of keepRoots) {
        const guards = keepRoots
          .filter((other) => other !== item)
          .map((other) => `:not(${other} *)`)
          .join('');
        rules.push(`${item}${guards}{zoom:${inverse} !important}`);
      }
    }
  }

  // ── 3. 行高 ────────────────────────────────────────────────────────
  const lineHeight = num(c.lineHeight, 0, 0, 3);
  if (lineHeight > 0) rules.push(`${COL} *${keep}{line-height:${lineHeight} !important}`);

  // ── 4. 行距 ────────────────────────────────────────────────────────
  const gap = num(c.rowGap, 0, 0, 24);
  if (gap > 0) {
    const rows = ['_row', '_entry', '_item', '_sessionRow', '_panelRow', '_label', '_title']
      .map((suffix) => `${COL} [class*="${suffix}"]${keep}`)
      .join(',\n');
    rules.push(`${rows}{margin-block:${gap}px !important}`);
  }

  // ── 5. 字距 / 字重 / OpenType 特性 ────────────────────────────────
  // 三项合并成一条规则，避免同一选择器重复三次把样式表撑大。
  const tracking = num(c.letterSpacing, 0, -0.05, 0.08);
  const weight = num(c.fontWeight, 0, 0, 900);
  const featureList = (Array.isArray(c.fontFeatures) ? c.fontFeatures : String(c.fontFeatures || '').split(','))
    .map((item) => String(item || '').trim())
    .filter(Boolean);
  if (tracking !== 0 || weight > 0 || featureList.length > 0) {
    const decl = [];
    if (tracking !== 0) decl.push(`letter-spacing:${tracking}em`);
    if (weight > 0) decl.push(`font-weight:${weight}`);
    if (featureList.length > 0) {
      decl.push(`font-feature-settings:${featureList.map((name) => `"${name}" 1`).join(', ')}`);
    }
    rules.push(`${COL}${keep}, ${COL} *${keep}{${decl.join(';')} !important}`);
  }

  // ── 5.5 「侧栏设置」入口：悬浮高亮 + 文字字号 ─────────────────────
  // 该入口由 UI 脚本插进 nav，带固定 id，因此不受插入位置影响。
  // 位置选择器（div:last-child）只在临时兜底时使用。
  // 入口高度跟行盒走：两者不同高时，入口会成为图标列里唯一「凸出来」的一行。
  const rowH = num(c.rowHeight, 28, 24, 36);
  // 入口宽度也不能写死：它必须等于 `_panelEntry` 的宽度（railWidth - 16），
  // 否则改 railWidth 时入口会比邻居宽/窄一截，整列出现凸出的一行。
  // 这里只声明变量，宽度规则放到并排布局段（非并排时入口要撑满整行）。
  const entryW = num(c.railWidth, 56, 40, 96) - 16;
  rules.push(`[data-dst-active] #dst-rail-entry{
  --dst-entry-w:${entryW}px;
  border-radius:var(--dsw-radius-md, 8px) !important;
  border-left:var(--dsh-sidebar-paint-inset, 3px) solid transparent !important;
  border-right:var(--dsh-sidebar-paint-inset, 3px) solid transparent !important;
  background-clip:padding-box !important;
  height:var(--dst-entry-h, ${rowH}px) !important;
  min-height:var(--dst-entry-h, ${rowH}px) !important;
  transition:background-color .12s ease;
}`);
  rules.push(`[data-dst-active] #dst-rail-entry:hover{
  background-color:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.16)) !important;
}`);
  rules.push(`[data-dst-active] #dst-rail-entry > span{
  font-size:inherit !important;
  line-height:inherit !important;
  letter-spacing:inherit !important;
  font-weight:inherit !important;
  margin-left:var(--dsh-sidebar-label-gap, 6px) !important;
}`);
  // 兜底：还没拿到 id 的旧按钮（nav > div > span 只会命中我们的入口，
  // 面板条目是 div > button > span，不会被误伤）
  rules.push(`[class*="_panelList"] > div > span{
  font-size:inherit !important;
  line-height:inherit !important;
  letter-spacing:inherit !important;
  font-weight:inherit !important;
  margin-left:var(--dsh-sidebar-label-gap, 6px) !important;
}`);

  // ── 5.6 图标线宽：把描边图标的视觉线宽统一到同一档位 ──────────────
  // 侧栏里的图标来自四套网格（实测：viewBox 24 / 16 / 1024 / 无），
  // 各自的 stroke-width 换算比例不同，所以并排时粗细不一致。
  // 视觉线宽 = stroke-width × 渲染尺寸 ÷ viewBox 边长；16px 渲染下：
  //   24 网格 → 1.5 ；16 网格 → 1.0
  // 只有落在整数像素上，dpr=1 的屏幕边缘才不抗锯齿（1.2px 会发灰）。
  // 1024 网格那类靠 fill 的图标不受影响，需要时用 --dst-fill-flat 单独收。
  // 面板只给一个数（24 网格的原值），16 网格按同一视觉线宽换算，用户不用管两套。
  const stroke24 = num(c.iconStroke, 1.5, 0.75, 2.5);
  const stroke16 = Number((stroke24 * 16 / 24).toFixed(3));
  rules.push(`[data-dst-active] [class*="_panelList"] svg[viewBox="0 0 24 24"]{stroke-width:var(--dst-stroke-24, ${stroke24}) !important}`);
  rules.push(`[data-dst-active] [class*="_panelList"] svg[viewBox="0 0 16 16"]{stroke-width:var(--dst-stroke-16, ${stroke16}) !important}`);

  // ── 6. 展开态：内部重排成「左图标列 + 右会话列」（Codex 风格） ──────
  // 关键：不折叠，就不会触发 ui-workspace 的 rail 模式，
  // 会话树始终按 wide=true 正常渲染。
  // 始终生成；由 html[data-dst-compact] 决定是否生效
  if (true) {
    const railW = num(c.railWidth, 56, 40, 96);
    // 图标列在 listS 的 zoom 域内，栏宽要先除回 listS 再乘 panelS，
    // 视觉上才正好是 railWidth × panelScale；否则 panelScale ≠ listScale 时
    // 图标列会多出（或缺少）一段空白。
    const railCol = panelS === listS ? railW : Number((railW * panelS / listS).toFixed(2));
    rules.push(`${EXPANDED} ${COL} [class*="_scrollArea"]{
  display:grid !important;
  grid-template-columns:${railCol}px minmax(0, 1fr) !important;
  grid-template-rows:minmax(0, 1fr) !important;
  align-items:stretch !important;
  column-gap:0 !important;
  width:100% !important;
  height:100% !important;
}`);
    rules.push(`${EXPANDED} ${COL} [class*="_panelList"]{
  grid-column:1 !important;
  grid-row:1 !important;
  width:${railW}px !important;
  min-width:${railW}px !important;
  padding:6px 4px !important;
  box-sizing:border-box;
  align-items:center !important;
  align-content:start !important;
  overflow-x:hidden !important;
  overflow-y:auto !important;
}`);
    // 行盒高度：宿主默认 36px，16px 图标只占 44%，看起来「漂在空轨道里」。
    // 压到 28px 后图标占比升到 57%（视觉规格：28px 行盒在 dpr=1 上足够点，
    // 也大于余额卡片这类固定像素区的最小需求）。分隔线与「更多」锚点不参与。
    rules.push(`${EXPANDED} ${COL} [class*="_panelList"] > :not(hr):not([class*="moreAnchor"]) {
  height:var(--dst-row-h, ${rowH}px) !important;
  min-height:var(--dst-row-h, ${rowH}px) !important;
}`);
    rules.push(`${EXPANDED} ${COL} [class*="_panelEntry"]{
  width:${railW - 16}px !important;
  min-width:${railW - 16}px !important;
  justify-content:center !important;
}`);
    // 入口与插件行同宽。只在并排布局里设：非并排时入口是「图标 + 中文名」的
    // 整行条目，宽度要靠 100% 撑满，用 !important 压成固定值会把它缩成一小块。
    rules.push(`${EXPANDED} ${COL} #dst-rail-entry{width:var(--dst-entry-w, ${railW - 16}px) !important}`);
    rules.push(`${EXPANDED} ${COL} [class*="_panelRow"]{
  justify-content:center !important;
  padding-inline:0 !important;
}`);
    // 0.3.0 的每行都多了一个行尾槽（panelTrailing，挂着徽标/角标）。并排布局里
    // 它会把图标从正中挤偏，所以跟标题一起收掉。
    rules.push(`${EXPANDED} ${COL} [class*="_panelTitle"],
${EXPANDED} ${COL} [class*="_panelUnpin"],
${EXPANDED} ${COL} [class*="_panelTrailing"]{display:none !important}`);
    // GAkraW_root 自带 flex:none，这里让它撑满整列
    rules.push(`${EXPANDED} ${COL} [class*="_regionArea"] > * > *{
  flex:1 1 auto !important;
  max-height:none !important;
  min-height:0 !important;
}`);
    rules.push(`${EXPANDED} ${COL} [class*="_regionArea"]{
  grid-column:2 !important;
  grid-row:1 !important;
  align-self:stretch !important;
  min-width:0 !important;
  width:auto !important;
  height:auto !important;
  max-height:none !important;
  overflow:hidden !important;
  display:flex !important;
}`);
  }

  // ── 7. 折叠态：图标栏 + 计费浮卡（会话树在此时不渲染，见 README） ──
  // 始终生成；由 html[data-dst-rail] 决定是否生效
  if (true) {
    const rail = num(c.railWidth, 56, 40, 96);
    // 折叠态图标间距：纯粹调空隙，不缩图标。
    // panelScale ≠ 1 时间距按同一比例缩，否则图标变小而空隙不变，相对更松。
    const foldedGap = num(c.foldedGap, 2, 0, 16);
    // 折叠态不缩放时，间距就是绝对值；跟随缩放时按同一比例缩，
    // 否则图标变小而空隙不变，相对会更松。
    const foldedScale = c.foldedScale === true;
    const gapDecl = (foldedScale && panelS !== 1)
      ? `calc(${foldedGap}px * ${panelS})`
      : `${foldedGap}px`;
    const z = num(c.zIndex, 30, 1, 900);
    const top = 'var(--dsh-windows-titlebar-height, 40px)';
    const surface = 'var(--dsw-specific-sidebar-fill, var(--dsw-alias-bg-base, Canvas))';
    const border = '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.28))';
    // 两个属性都在同一个 <html> 上，必须写成连续属性选择器，
    // 不能用后代组合子（html 里没有第二个 html）
    const win = `html[data-dst-rail][data-windows-titlebar] ${FOLDED}`;

    // 图标栏顶部内边距：原生折叠栏里没有搜索控件，不需要额外留位
    const railPadTop = 6;

    rules.push(`${win} [class*="_panelList"]{
  display:flex !important;
  flex-direction:column !important;
  align-items:center !important;
  gap:${gapDecl} !important;
  position:fixed !important;
  left:0; top:${top}; bottom:0;
  width:${rail}px !important;
  padding:${railPadTop}px 4px 6px !important;
  box-sizing:border-box;
  overflow:hidden !important;
  background:${surface};
  border-right:${border};
  z-index:${z + 1};
}`);

    // 折叠态的图标栏是 position:fixed，但它落在 `_scrollArea` 的 zoom 上下文里
    // （第 2 段那条 `_sidebarCol > *`）——left/top/bottom/width 会被会话列系数
    // 一起放大，表现是整条栏向下偏、变宽。
    //
    // 解决方式不是「抵消掉缩放」，而是把缩放放到正确的一层：
    //   1) 栏本身抵消回 1X —— 坐标、高度、宽度全部回到原生语义，
    //      fixed 的 top 仍是标题栏高度，不会被系数乘；
    //   2) 栏宽改写成「视觉宽度」rail × panelScale（1X 上下文里像素即所见）；
    //   3) 栏内的行按 panelScale 缩 —— 图标、行盒一起变小。
    // 这三条必须排在上面那条主规则之后，否则 width 会被主规则的 rail 值盖回去。
    if (listS !== 1) {
      rules.push(`${win} [class*="_panelList"]{zoom:${(1 / listS).toFixed(4)} !important}`);
    }
    if (foldedScale && panelS !== 1) {
      rules.push(`${win} [class*="_panelList"]{width:${(rail * panelS).toFixed(2)}px !important}`);
      rules.push(`${win} [class*="_panelList"] > *{zoom:${panelS} !important}`);
    }

    // 0.3.0 的折叠图标栏里没有搜索控件，原先「检测到搜索框就给图标列顶部留 42px」的规则
    // 已经没有必要；它当时只按 data-dst-rail 生效，没折叠时也会给面板列表顶出一条空白，
    // 并排布局下被本块的 padding 覆盖才没露出来。这里整条删掉。

    // 关键：折叠态里我们的图标栏是 position:fixed，只要祖先带 transform / filter /
    // contain 就会形成容纳块，把它锚到那个 0 宽容器里。这里只拆这三样，
    // 保留 scrollArea 自己的 overflow / 高度——0.3.0 的 scroll-handoff 正是按这个
    // 视口测滚动量的，改了它会让滚轮接管量到错误的 scrollport。
    rules.push(`${win} [class*="_scrollRegion"],
${win} [class*="_scrollArea"]{
  position:static !important;
  transform:none !important;
  filter:none !important;
  contain:none !important;
}`);
    rules.push(`${win} [class*="_scrollFade"]{display:none !important}`);

    // 折叠态只留图标的白名单：0.3.0 的行多了 panelTrailing 槽（徽标/角标会挂在
    // 行尾），新建会话的文案容器也从 newSessionLabel 换成了 newSessionLabelMask。
    // 不把这些一起按掉，图标就会因为「行里还有别的东西」而被挤到一侧——表现就是
    // 有的图标贴左、有的缩进，整列看着错位。
    rules.push(`${win} [class*="_panelTitle"],
${win} [class*="_panelUnpin"],
${win} [class*="_panelTrailing"],
${win} [class*="_newSessionLabel"],
${win} [class*="_newSessionLabelMask"],
${win} [class*="_newSessionShortcut"]{display:none !important}`);

    // 品牌行：折叠态原生只渲染展开切换按钮，但折叠动画会把展开态内容冻结在原宽度，
    // 我们的中性化规则（scrollRegion/scrollArea）会让它继续可见，所以显式收掉。
    rules.push(`${win} [class*="_brandIdentity"],
${win} [class*="_brandName"],
${win} [class*="_fallbackBrandName"],
${win} [class*="_brand"]{display:none !important}`);

    // 行与图标：不靠 justify-content 居中（行里还可能剩别的节点），直接把行压成
    // 一个正方形格子，图标自然居中。
    rules.push(`${win} [class*="_panelRow"],
${win} [class*="_panelEntry"]{
  display:flex !important;
  align-items:center !important;
  justify-content:center !important;
  gap:0 !important;
  padding:0 !important;
  width:${rail - 16}px !important;
  min-width:${rail - 16}px !important;
  max-width:${rail - 16}px !important;
  background:none !important;
  border:0 !important;
  box-shadow:none !important;
}`);

    // 新建会话：折叠态原生在 Windows 标题栏里把它固定成 28×28、left:48px，
    // 尺寸和高低都交回原生，这里只清掉宽态留下的底色与内边距，免得把标题栏
    // 那个按钮压成 railWidth-16（rail=40 时只有 24px）。
    rules.push(`${win} [class*="_newSession"]{
  padding:0 !important;
  background:none !important;
  border:0 !important;
  box-shadow:none !important;
}`);

    // 折叠态下 ui-workspace 走 rail 分支、不渲染会话树，
    // 与其摆一个空面板，不如直接收起来，只留图标栏 + 计费浮卡。
    rules.push(`${win} [class*="_regionArea"]{display:none !important}`);

    // 折叠态不再自绘「会话列」浮层：原生折叠后不渲染 newSessionRow，浮层就是一条空条，
    // 而它的宽度要靠推挤内容来让位——推了就留一片空白，不推就盖住内容。两边都不对，
    // 所以折叠态只保留图标栏。

    // 始终生成；由 html[data-dst-push] 决定是否生效。推挤量只算图标栏。
    // 推挤量要跟折叠栏的视觉宽度一致：开启折叠缩放后栏宽变了，推挤也得跟着变。
    const pushW = (foldedScale && panelS !== 1) ? Number((rail * panelS).toFixed(2)) : rail;
    rules.push(`html[data-dst-rail][data-dst-push][data-windows-titlebar] ${FOLDED} ${CENTER}{margin-left:${pushW}px !important}`);

    // 计费件等底部区域：折叠时交回 DSH 自己处理（它本来就会把整个 footArea
    // 隐藏）。曾经在这里把 footerActions 强行改成浮动卡片，但计费卡内部是按
    // 整栏宽度 264px 排版的，塞进 232px 的浮层只会压成碎片叠在图标列上，
    // 所以这里不再接管，native 行为就是「折叠后不显示」。

    rules.push(`${win} ${COL}{overflow:visible !important}`);
  }

  // ── 8. 图标列悬停提示 ──────────────────────────────────────────────
  // 图标列只留图标时（并排或折叠），名称在 DOM 里被 display:none 掉了，
  // 这里把名字做成自绘气泡，鼠标停在哪一项就显示哪一项的名称。
  // 气泡节点由 UI 脚本创建（#dst-tip），样式放在 CSS 里以便热加载调整。
  // 开关同样走 <html> 属性：html[data-dst-tip] 不存在时气泡永远不显示。
  // 视觉直接对齐 DSH 原生 Tooltip（dsh-client-ui-primitives/Tooltip.module.css）：
  // padding 3px 7px、--dsw-radius-sm、--dsw-alias-tooltip-bg / -label、13px/20px、150ms 淡入。
  rules.push(`#dst-tip{
  position:fixed !important;
  left:0; top:0;
  display:none;
  width:max-content;
  box-sizing:border-box;
  max-width:min(50vw, calc(100vw - 24px));
  max-height:calc(100vh - 24px);
  overflow:hidden;
  padding:3px 7px;
  border-radius:var(--dsw-radius-sm, 6px);
  background:var(--dsw-alias-tooltip-bg, var(--dsw-alias-bg-elevated, #2b2b2b));
  color:var(--dsw-alias-tooltip-label, var(--dsw-alias-label-primary, #fff));
  font-size:13px;
  line-height:20px;
  white-space:pre-line;
  overflow-wrap:break-word;
  pointer-events:none !important;
  z-index:1100;
}`);
  rules.push(`@keyframes dst-tip-in{from{opacity:0}}`);
  rules.push(`html[data-dst-tip] #dst-tip[data-show]{display:inline-flex !important;align-items:center;animation:dst-tip-in 150ms var(--ds-ease-in-out, ease)}`);

  // ── 8.5 计费卡折叠箭头 ────────────────────────────────────────────
  // 脚本在 _footArea 顶部（footerActions 之前）插一个 #dst-foot-toggle；
  // 折叠态挂 <html data-dst-foot-folded>，只隐藏 footerActions（计费/配额这类
  // footer.action 插件），settingsArea（头像/设置入口）保留。状态记在 localStorage。
  rules.push(`#dst-foot-toggle{
  display:flex !important;
  align-items:center;
  justify-content:center;
  flex:none;
  width:100%;
  height:18px;
  padding:0;
  margin:0;
  border:0;
  border-radius:var(--dsw-radius-sm, 6px);
  background:transparent;
  color:var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary, #888));
  cursor:pointer;
  -webkit-app-region:no-drag;
  transition:background-color .12s ease, color .12s ease;
}`);
  rules.push(`#dst-foot-toggle:hover{
  background:var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12));
  color:var(--dsw-alias-label-primary, inherit);
}`);
  rules.push(`#dst-foot-toggle svg{display:block;transition:transform .18s var(--ds-ease-in-out, ease)}`);
  // 展开时箭头朝下（点它收起），收起后翻转 180° 朝上（点它展开）。
  rules.push(`html[data-dst-foot-folded] #dst-foot-toggle svg{transform:rotate(180deg)}`);
  rules.push(`html[data-dst-foot-folded] [class*="_footerActions"]{display:none !important}`);

  // ── 9. 内容区（对话）行高 ─────────────────────────────────────────
  // 字体族、字号、代码字体、代码字号都归 DSH 原生「设置 → 通用 → 字体」管：
  // 原生已经把 --dsh-content-font-size / --dsh-font-family-code 这些变量写到
  // body 上并带一整套派生量，这里再写一遍只会和设置面板互相覆盖，所以只保留
  // 原生没有的那一项——正文行高。
  const contentLhRaw = num(c.contentLineHeight, 0, 0, 2.4);
  const contentLh = contentLhRaw > 0 ? num(contentLhRaw, 1.5, 1.1, 2.4) : 0;
  if (contentLh > 0) {
    const blocks = ['p', 'li', 'blockquote', 'dd', 'dt', 'td', 'th']
      .map((tag) => `${CENTER} ${tag}`)
      .join(', ');
    rules.push(`${blocks}{line-height:${contentLh} !important}`);
  }

  // 代码块的字体与字号同样由原生负责（「代码字体 / 代码字号」），这里不接管。

  // ── 10. 终端（xterm）字距与连字 ─────────────────────────────────────
  // 终端字体族与字号由原生「设置 → 通用 → 字体 → 终端字体 / 终端字号」管，
  // 原生改完会把值写进 xterm.options 再按新单元格尺寸重排，这里不重复接管。
  // 剩下两项原生没有：字距（只影响绘制，xterm 的列宽仍按字体的默认度量算，
  // 开大了会有轻微错位，所以是实验项）与连字。
  const termTracking = num(c.terminalLetterSpacing, 0, 0, 4);
  if (termTracking > 0) rules.push(`.xterm .xterm-rows{letter-spacing:${termTracking}px !important}`);
  if (c.terminalLigatures === true) {
    rules.push(`.xterm{font-feature-settings:"calt" 1, "liga" 1 !important}`);
  }
  // ── 11. 设置面板自身的度量 ─────────────────────────────────────────
  // 面板的排版参数放在这里（而不是写死在注入脚本里）：
  // 这一段随 live.css 热加载，改完 1.5 秒内生效，不用重启 DSH。
  rules.push(`[data-dst-panel]{
  --dst-panel-w:720px;
  --dst-panel-h:560px;
  --dst-pad:22px;
  --dst-nav-w:168px;
  --dst-nav-gap:3px;
  --dst-nav-pad-y:9px;
  --dst-row-gap:18px;
  --dst-label-w:140px;
  --dst-body-fs:13px;
  --dst-hint-fs:11px;
  --dst-hint-gap:5px;
  --dst-content-pad:22px;
  --dst-panel-radius:14px;
  /* 必须低于 DSH 设置浮层的 1000，否则设置对话框会被本面板盖住 */
  --dst-panel-z:900;
}`);

  return rules.join('\n');
}
