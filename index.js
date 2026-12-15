/**
 * Host half of dsh-sidebar-tuner.
 *
 * Everything is host-side: the stylesheet and the settings UI both reach the
 * page through the webserver's structured index injection table, so there is
 * no Client module to enumerate and nothing to keep in sync across processes.
 *
 * Scope (0.4.0+): font families and font sizes belong to DSH's own settings
 * ("General → More font settings" owns text/code/terminal fonts and sizes), so
 * this plugin no longer emits them. It keeps only what DSH has no setting for:
 * sidebar type scale, two-column layout, tracking/weight/OpenType, content
 * line-height, terminal letter-spacing and ligatures.
 *
 *   cordis.patch.yml config
 *      + <plugin>/override.json      ← written by the settings panel
 *      = merged config → buildCss()
 *          ├─ inline <style> row            (first paint)
 *          ├─ <link> to /sidebar-tuner/tuner.css   (hot reload, edit live.css)
 *          └─ settings panel script (palette button in the sidebar)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildCss, DEFAULTS } from './css.js';

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url));
/** 本插件版本号：面板顶部那行要显示它，省得对着 package.json 确认 */
const PLUGIN_VERSION = (() => {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'package.json'), 'utf8'));
    return String(pkg.version || '');
  } catch { return ''; }
})();
const OVERRIDE_PATH = path.join(PLUGIN_DIR, 'override.json');
const LIVE_PATH = path.join(PLUGIN_DIR, 'live.css');


/**
 * 把注册表里的「字面名」收敛成「字族名」。
 * 例：Inter SemiBold Italic → Inter；Microsoft YaHei UI Bold → Microsoft YaHei UI
 * 刻意不剥 Display / Variable / Text —— 它们本身就是不同字族（Inter Display 等）。
 */
const FACE_STYLE = /\s*(?:&.*)?$/;
const STYLE_WORDS = /[\s,]+(?:Thin|ExtraLight|UltraLight|SemiLight|DemiLight|Light|Regular|Normal|Book|Roman|Medium|SemiBold|DemiBold|Bold|ExtraBold|UltraBold|Black|Heavy|Italic|Oblique)\s*$/i;

function familyOfFace(face) {
  let name = String(face || '').replace(/\s*\((?:TrueType|OpenType|All res)\)\s*$/i, '').trim();
  // 注册表里常见 "Arial Bold & Arial Italic" 这种合并项，取前半段
  name = name.split('&')[0].replace(FACE_STYLE, '').trim();
  for (let i = 0; i < 4; i += 1) {
    const next = name.replace(STYLE_WORDS, '').trim();
    if (next === name || !next) break;
    name = next;
  }
  return name;
}

/** 读一个注册表键，返回原始 Buffer；键不存在或 reg 不可用时返回 null。 */
function queryRegistryKey(key) {
  return new Promise((resolve) => {
    execFile(
      'reg',
      ['query', key],
      { windowsHide: true, timeout: 8000, maxBuffer: 8 * 1024 * 1024, encoding: 'buffer' },
      (error, stdout) => { resolve(error ? null : stdout); },
    );
  });
}

/**
 * 枚举本机已安装字体族。非 Windows 返回空数组，由前端退回预设列表。
 * 走异步 execFile：同步版会把宿主事件循环卡住约 400ms，
 * 期间所有 RPC（工具调用、状态读写、live.css 轮询）一起排队。
 */
async function listSystemFonts() {
  if (process.platform !== 'win32') return [];
  const keys = [
    'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts',
    'HKCU\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts',
  ];
  const families = new Map();
  // 中文 Windows 上 reg 的输出是 GBK，直接按 utf8 读会把中文名解成乱码，
  // 所以先拿原始 buffer，再用 GBK 解码（Node 内置 ICU 支持）。
  const decoder = new TextDecoder('gbk', { fatal: false });
  const raws = await Promise.all(keys.map(queryRegistryKey));
  for (const raw of raws) {
    if (!raw || raw.length === 0) continue;
    const text = decoder.decode(raw);
    for (const line of text.split(/\r?\n/)) {
      // 形如：    Inter SemiBold (TrueType)    REG_SZ    Inter-SemiBold.ttf
      const match = line.match(/^\s{4}(.+?)\s{2,}REG_SZ\s{2,}(\S.*)$/);
      if (!match) continue;
      const fileName = match[2].trim();
      // @ 开头的是竖排变体，重复项，跳过
      if (fileName.startsWith('@')) continue;
      const family = familyOfFace(match[1]);
      if (!family || family.length < 2) continue;
      // 丢掉解不出来的怪字符、纯数字开头与竖排残片，避免列表里出现乱码项
      if (/[\uFFFD\u0000-\u001F]/.test(family)) continue;
      if (!/[\p{L}]/u.test(family)) continue;
      families.set(family.toLowerCase(), family);
    }
  }
  return [...families.values()].sort((left, right) => left.localeCompare(right, 'en'));
}

// 字体装完不会马上变，缓存 5 分钟；过期时先回旧的、后台再刷新，请求不等枚举。
const FONT_TTL_MS = 5 * 60_000;
let fontListCache = { at: 0, fonts: [] };
let fontRefresh = null;

function refreshSystemFonts() {
  if (fontRefresh) return fontRefresh;
  fontRefresh = (async () => {
    try {
      const fonts = await listSystemFonts();
      if (fonts.length > 0) fontListCache = { at: Date.now(), fonts };
    } catch { /* 枚举失败就继续用旧列表 */ }
    return fontListCache.fonts;
  })();
  return fontRefresh.finally(() => { fontRefresh = null; });
}

/**
 * 取字体清单。返回值带 cached/stale 两个标记，便于前端与测试区分：
 * 命中缓存、回的是过期旧值（后台正在刷）、还是刚刚枚举出来的。
 */
async function systemFontsCached(options) {
  const force = Boolean(options && options.force);
  const age = Date.now() - fontListCache.at;
  const hasList = fontListCache.fonts.length > 0;
  if (hasList && !force && age < FONT_TTL_MS) {
    return { fonts: fontListCache.fonts, cached: true, stale: false };
  }
  if (hasList && !force) {
    void refreshSystemFonts();
    return { fonts: fontListCache.fonts, cached: true, stale: true };
  }
  const fonts = await refreshSystemFonts();
  return { fonts, cached: false, stale: false };
}

function resolveHome(ctx) {
  try {
    const fromCtx = ctx?.get?.('dshHome');
    if (typeof fromCtx === 'string' && fromCtx) return fromCtx;
  } catch { /* ignore */ }
  const env = process.env.DSH_HOME;
  if (typeof env === 'string' && env) return env;
  const home = process.env.USERPROFILE || process.env.HOME || '';
  return path.join(home, '.dsh');
}

function isLoopback(address) {
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

function writeProbe(home, payload) {
  const dir = path.join(home, 'sidebar-tuner');
  const file = path.join(dir, 'probe.jsonl');
  fs.mkdirSync(dir, { recursive: true });
  // 上限 512KB：超了就只保留最后 200 行再追加，避免长期运行把文件堆成几十兆
  const LIMIT = 512 * 1024;
  try {
    if (fs.existsSync(file) && fs.statSync(file).size > LIMIT) {
      const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).slice(-200);
      fs.writeFileSync(file, lines.join('\n') + '\n', 'utf8');
    }
  } catch { /* 截断失败不影响本次写入 */ }
  fs.appendFileSync(
    file,
    `${JSON.stringify({ at: new Date().toISOString(), ...payload })}\n`,
    'utf8',
  );
}

function readOverride() {
  try {
    if (!fs.existsSync(OVERRIDE_PATH)) return {};
    const parsed = JSON.parse(fs.readFileSync(OVERRIDE_PATH, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeOverride(patch) {
  const next = { ...readOverride(), ...patch };
  fs.writeFileSync(OVERRIDE_PATH, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  return next;
}

/**
 * Settings panel: a gear button in the bottom-left corner plus a floating
 * panel. Vanilla DOM, own styles, appended to <body> so the sidebar layout
 * rules never touch it. Must not contain the literal `</script`.
 */
const UI_SCRIPT = `(() => {
  if (window.__dstUI) return;
  window.__dstUI = true;

  const ZH_FONTS = ['HarmonyOS Sans SC','Microsoft YaHei','PingFang SC','Noto Sans SC','Source Han Sans SC','Sarasa Gothic SC','LXGW WenKai','DengXian','SimSun','SimHei','KaiTi','FangSong','Microsoft JhengHei'];
  // 同一套 Inter 在系统里可能是三个家族名：静态 Inter、光学尺寸版 Inter Display、
  // 可变版 Inter Variable。三者字距与笔画都不同，所以分别列出由用户挑。
  const EN_FONTS = ['Inter','Inter Display','Inter Variable','Segoe UI','Segoe UI Variable','SF Pro Text','Helvetica Neue','Arial','Roboto','Geist','JetBrains Mono','Maple Mono NF CN','Cascadia Code','Consolas','Fira Code'];
  const FALLBACKS = ['system-ui','sans-serif','serif','monospace'];
  // 数字项一律做成滑动条（0/1 这类「关闭」含义写进 hint 与数值徽标）
  const NUM_FIELDS = [
    { key: 'panelScale', label: '图标列缩放', min: 0.7, max: 1.6, step: 0.01, unit: '×', off: 1,
      hint: '只缩左侧图标列；1 = 原样。列宽与行盒一起按比例走，需开启「图标列+会话列并排」。' },
    { key: 'listScale',  label: '会话列缩放', min: 0.7, max: 1.6, step: 0.01, unit: '×', off: 1,
      hint: '会话列表连同底部计费卡、头像入口一起缩；1 = 原样。' },
    { key: 'lineHeight', label: '行高', min: 0, max: 3, step: 0.05, unit: '×',
      hint: '行高倍数，1.5 ≈ 字号的 1.5 倍；0 = 用 DSH 自己的。' },
    { key: 'rowGap',     label: '行距', min: 0, max: 24, step: 1, unit: 'px',
      hint: '每条上下再补的空白；0 = 不加。' },
  ];
  // 图标列宽属于布局，跟折叠开关放一起，不塞进排版里
  const LAYOUT_NUMS = [
    { key: 'railWidth',  label: '图标列宽', min: 40, max: 96, step: 2, unit: 'px',
      hint: '图标列宽度，40–96。' },
    { key: 'rowHeight',  label: '图标行高', min: 24, max: 36, step: 1, unit: 'px', off: 28,
      hint: '每行图标的高度，24–36。宿主默认 36，16px 图标只占 44%；28 时升到 57%。' },
    { key: 'foldedGap',  label: '折叠图标间距', min: 0, max: 16, step: 1, unit: 'px', off: 2,
      hint: '折叠后图标之间的空隙；0 = 紧贴。只压空隙，图标尺寸不变，也不参与缩放。' },
    // 折叠态不再自绘会话列，panelWidth 已无读者：保留配置键以兼容旧 override.json，面板里不再露出。
  ];
  const BOOL_FIELDS = [
    { key: 'compactLayout', label: '图标列+会话列并排',
      hint: '左图标列 + 右会话列；不勾＝原布局。并排时图标悬停会浮出名称。' },
    { key: 'collapsedRail', label: '折叠时保留图标栏',
      hint: '折叠后仍留一列图标，并把内容列右推（不覆盖）。' },
    { key: 'foldedScale', label: '折叠态跟随图标列缩放',
      hint: '默认不勾：折叠栏保持原宽，密度只用「折叠图标间距」调。勾上后「图标列缩放」也作用到折叠栏。' },
  ];
  // 「不改字体的区域」的可勾选项。选择器是给 CSS 用的，勾选框是给人用的。
  const KEEP_PRESETS = [
    { selector: '[data-slot="sidebar.footer.action"]', label: '侧栏底部卡片（计费、配额这类插件）' },
    { selector: '[class*="_footArea"]', label: '整个侧栏底部（连设置入口一起）' },
  ];

  // 入口图标：取自 Lucide（ISC，https://lucide.dev），按 24 网格原样内联。
  // stroke-width 取 1.5：24 网格渲染到 16px 时视觉线宽 = 1.5 × 16/24 = 1.00px，
  // 落在整数像素上，dpr=1 的屏幕边缘才不发灰。0.4.0 起固定用滑杆图标，
  // 「换哪一枚图标」这类纯外观选项已去掉。
  const RAIL_ICONS = {
    palette: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/>'
      + '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/>'
      + '<circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>',
    sliders: '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/>'
      + '<path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
    swatch: '<path d="M11 17a4 4 0 0 1-8 0V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2Z"/>'
      + '<path d="M16.7 13H19a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H7"/><path d="M7 17h.01"/>'
      + '<path d="m11 8 2.3-2.3a2.4 2.4 0 0 1 3.404.004L18.6 7.6a2.4 2.4 0 0 1 .026 3.434L9.9 19.8"/>',
    brush: '<path d="m14.622 17.897-10.68-2.913"/>'
      + '<path d="M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z"/>'
      + '<path d="M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15"/>',
  };
  const ICON_NAME = 'sliders';
  const svgOf = (name) => '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"'
    + ' stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + (RAIL_ICONS[name] || RAIL_ICONS.palette) + '</svg>';

  const el = (tag, props) => {
    const node = document.createElement(tag);
    if (props) for (const k in props) {
      if (k === 'style') Object.assign(node.style, props[k]);
      else if (k === 'text') node.textContent = props[k];
      else if (k === 'html') node.innerHTML = props[k];
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), props[k]);
      else node.setAttribute(k, props[k]);
    }
    return node;
  };

  // 判断本机有没有这个字体。
  // 不能用 document.fonts.check()：它只认 @font-face 声明的字体，系统字体
  // 一律返回 true（以前就是这样，下拉里全是「装了」）。改成 canvas 量宽度：
  // 同一段文字分别用「候选字体 + 通用族」和「通用族」渲染，宽度不同才算装了。
  const GENERIC_NAMES = ['system-ui', 'sans-serif', 'serif', 'monospace', 'cursive', 'fantasy',
    'ui-monospace', 'ui-sans-serif', 'ui-serif', 'ui-rounded', 'emoji', 'math'];
  const fontCache = {};
  let probeCtx = null;
  const available = (name) => {
    const key = String(name || '').trim();
    if (!key) return false;
    if (GENERIC_NAMES.indexOf(key.toLowerCase()) >= 0) return true;
    if (Object.prototype.hasOwnProperty.call(fontCache, key)) return fontCache[key];
    let ok = false;
    try {
      if (!probeCtx) probeCtx = document.createElement('canvas').getContext('2d');
      const probe = 'mmmmmmmmmmlli WWWQ@#0123';
      for (const base of ['monospace', 'sans-serif', 'serif']) {
        probeCtx.font = '72px ' + base;
        const before = probeCtx.measureText(probe).width;
        probeCtx.font = '72px "' + key + '", ' + base;
        const after = probeCtx.measureText(probe).width;
        if (Math.abs(after - before) > 0.5) { ok = true; break; }
      }
    } catch (e) { /* 量不了就当没装 */ }
    fontCache[key] = ok;
    return ok;
  };

  // ── 图标列里的入口按钮 ────────────────────────────────────────
  const railBtn = el('div', {
    id: 'dst-rail-entry',
    title: '侧栏外观设置',
    'data-dst-label': '侧栏设置',
    html: svgOf(ICON_NAME),
    style: {
      // 高度与图标列的行盒一致（css.js 里的 --dst-row-h 默认 28px），
      // 否则入口会比邻居高出 4px，整列看上去凸出一行。
      // 宽度同理取 --dst-entry-w（= railWidth - 16），改列宽时与邻居同步。
      width: 'var(--dst-entry-w, 40px)', height: '28px', flex: 'none', display: 'flex',
      alignItems: 'center', justifyContent: 'center', gap: '0',
      cursor: 'pointer', color: 'inherit',
      // 与插件行同样的行距（0）：入口是图标列里的一行，不该比邻居多出间隔
      marginTop: '0', boxSizing: 'border-box',
      // Windows 上标题栏区域默认是窗口拖动区，会把点击吃掉
      webkitAppRegion: 'no-drag',
      // 和 panelEntry 一致：圆角 + 两侧透明内描边（DSH 的高亮是画在这个内缩区域上的）
      borderRadius: 'var(--dsw-radius-md, 8px)',
      borderLeft: 'var(--dsh-sidebar-paint-inset, 3px) solid transparent',
      borderRight: 'var(--dsh-sidebar-paint-inset, 3px) solid transparent',
      backgroundClip: 'padding-box',
      backgroundColor: 'transparent',
    },
  });
  // 非并排布局时补一个中文名，和旁边带文字的入口对齐。
  // 字号用 inherit：panelTitle 本身没写 font-size，继承 .root 的那一级，
  // 写死 12px 会比邻居小一号。
  const railLabel = el('span', {
    text: '侧栏设置',
    style: {
      whiteSpace: 'nowrap', fontSize: 'inherit', lineHeight: 'inherit',
      marginLeft: '6px',
      display: 'none', overflow: 'hidden', textOverflow: 'ellipsis',
    },
  });
  railBtn.appendChild(railLabel);
  // 悬浮高亮：用 DSH 自己的交互底色变量，和邻居完全同色
  const HOVER_BG = 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.16))';
  railBtn.addEventListener('mouseenter', () => {
    railBtn.style.backgroundColor = HOVER_BG;
  });
  railBtn.addEventListener('mouseleave', () => {
    railBtn.style.backgroundColor = 'transparent';
  });

  // 紧凑（图标列 + 会话列并排）时只显示图标；否则图标 + 文字
  // 每秒都会跑，所以只在布局态或字号真的变了时才写内联样式，
  // 否则 getComputedStyle + 写样式会让整页每秒强制重排一次。
  let lastSyncKey = '';
  let syncTick = 0;
  const syncLabel = (force) => {
    const compact = document.documentElement.hasAttribute('data-dst-compact');
    syncTick += 1;
    if (!force && syncTick % 10 !== 0) {
      const key = compact ? 'compact' : 'full';
      if (key === lastSyncKey) return;
    }
    lastSyncKey = compact ? 'compact' : 'full';
    railLabel.style.display = compact ? 'none' : '';
    // 直接对齐邻居的 computed 字号，主题/缩放下也不会走样
    if (!compact) {
      const sibling = document.querySelector('[class*="_panelTitle"]')
        || document.querySelector('[class*="_panelRow"]');
      if (sibling) {
        const cs = getComputedStyle(sibling);
        railLabel.style.fontSize = cs.fontSize;
        railLabel.style.lineHeight = cs.lineHeight;
        railLabel.style.letterSpacing = cs.letterSpacing;
        railLabel.style.fontWeight = cs.fontWeight;
      }
    }
    railBtn.style.width = compact ? 'var(--dst-entry-w, 40px)' : '100%';
    railBtn.style.justifyContent = compact ? 'center' : 'flex-start';
    railBtn.style.paddingLeft = compact ? '0' : '10px';
    railBtn.style.paddingRight = compact ? '0' : '10px';
    railBtn.style.marginTop = compact ? '0' : '2px';
    railBtn.title = compact ? '侧栏设置' : '';
  };

  /**
   * 入口插在「更多」锚点之前，而不是列表最末。
   * 理由：panelList 是 overflow:auto，宿主自己会在末尾放一个「更多」锚点；
   * 追加在最末时，插件一多，我们的入口就被挤到可视区外，看起来像"按钮消失了"。
   */
  const sidebarRoot = (nav) => document.querySelector('[class*="_sidebarCol"]')
    || (nav && nav.closest('[class*="_root"]'))
    || (nav && nav.parentElement && nav.parentElement.parentElement);
  // 搜索控件的候选选择器：archive-manager / 旧版 ui-workspace / 通用搜索框。
  // DSH 0.2.2-rc.5 的左栏已经没有搜索控件，所以这里按 DOM 实际情况决定要不要占位，
  // 而不是照着配置硬留一块空白。

  const attachRail = () => {
    const nav = document.querySelector('[class*="_panelList"]');
    if (!nav) return;
    // 标记宿主侧栏根：样式作用域与排查都靠它，卸载时删掉即复原
    const root = sidebarRoot(nav);
    if (root && root.getAttribute('data-dst-active') !== '1') root.setAttribute('data-dst-active', '1');
    if (railBtn.parentElement === nav) return;
    const anchor = nav.querySelector('[class*="moreAnchor"]');
    if (anchor && anchor.parentElement === nav) nav.insertBefore(railBtn, anchor);
    else nav.appendChild(railBtn);
    // 挂上了就把兜底浮标撤掉，避免两个入口并存
    const floating = document.getElementById('dst-float-entry');
    if (floating && floating.parentElement) floating.remove();
    // 标签跟着邻居字号走；这里失败也不能影响入口本身
    try { syncLabel(false); } catch { /* 忽略 */ }
  };
  attachRail();

  /**
   * 用 MutationObserver 替代 1 秒轮询。
   * 只有宿主真的改了 DOM 才用 rAF 合并检查一次，并且忽略我们自己子树的变动
   * ——否则「我们插节点 → 触发观察器 → 再插」会自己打自己。
   */
  const isOwnNode = (node) => {
    if (!node) return false;
    const element = node.nodeType === 1 ? node : node.parentElement;
    if (!element || typeof element.closest !== 'function') return false;
    return Boolean(element.closest('#dst-rail-entry, [data-dst-panel], [data-dst-float-entry], [data-dst-font-pop]'));
  };
  let railScheduled = false;
  const scheduleRailCheck = () => {
    if (railScheduled) return;
    railScheduled = true;
    const run = () => { railScheduled = false; attachRail(); };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else setTimeout(run, 16);
  };
  const startObserver = () => {
    if (typeof MutationObserver !== 'function' || !document.body) return;
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (isOwnNode(record.target)) continue;
        if (record.type === 'childList' && !record.addedNodes.length && !record.removedNodes.length) continue;
        scheduleRailCheck();
        return;
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  };

  // 出问题要能自己报上来：桌面端没有控制台可看，只能把错误写回宿主。
  // 上报节流：同类错误 10 秒内只报一次，免得一个渲染循环把 probe.jsonl 刷满
  const reportedAt = new Map();
  const reportError = (payload) => {
    const fingerprint = String((payload && payload.stage) || '') + '|' + String((payload && payload.message) || '');
    const now = Date.now();
    if (now - (reportedAt.get(fingerprint) || 0) < 10_000) return;
    reportedAt.set(fingerprint, now);
    if (reportedAt.size > 50) reportedAt.clear();
    try {
      fetch('/sidebar-tuner/probe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
      }).catch(() => {});
    } catch { /* 宿主不可达就算了，不能因为上报本身再抛一次 */ }
  };
  window.addEventListener('error', (event) => {
    reportError({
      at: new Date().toISOString(),
      stage: 'client-error',
      message: String(event.message || ''),
      line: event.lineno || 0,
      column: event.colno || 0,
      stack: String((event.error && event.error.stack) || '').slice(0, 800),
    });
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason || {};
    reportError({
      at: new Date().toISOString(),
      stage: 'client-rejection',
      message: String(reason.message || reason),
      stack: String(reason.stack || '').slice(0, 800),
    });
  });
  // 挂载回执：等侧栏真正出现再报，避免被启动快慢骗了。
  // 旧实现是固定 setTimeout 3000 只查一次，结果 123 次里有 122 次记成 hasNav:false，
  // 看起来像选择器失效，其实是那会儿面板还没渲染。
  (() => {
    const startedAt = Date.now();
    let done = false;

    const report = (nav) => {
      if (done) return;
      done = true;
      reportError({
        at: new Date().toISOString(),
        stage: 'rail-report',
        waitedMs: Date.now() - startedAt,
        hasNav: Boolean(nav),
        hasButton: Boolean(document.getElementById('dst-rail-entry')),
        sameParent: Boolean(nav && railBtn.parentElement === nav),
        navChildren: nav ? nav.children.length : 0,
        anchorFound: Boolean(nav && nav.querySelector('[class*="moreAnchor"]')),
        panelTableAttached: Boolean(document.querySelector('[data-dst-panel]')),
      });
    };

    // 已经在了就立刻报
    const existing = document.querySelector('[class*="_panelList"]');
    if (existing) {
      report(existing);
      return;
    }

    // 不在就盯到它出现为止（侧栏是懒挂载的）
    const poll = setInterval(() => {
      const nav = document.querySelector('[class*="_panelList"]');
      if (!nav) return;
      clearInterval(poll);
      clearTimeout(deadline);
      report(nav);
    }, 250);

    // 15 秒还没有，才认这个是真阴性
    const deadline = setTimeout(() => {
      clearInterval(poll);
      report(null);
    }, 15_000);
  })();

  // ── 面板 ────────────────────────────────────────────────────
  const panel = el('div', {
    'data-dst-panel': '1',
    style: {
      // 尺寸与内距走 CSS 变量：改 live.css 即可热调，不必重启 DSH
      position: 'fixed', left: '64px', bottom: '14px',
      width: 'var(--dst-panel-w, 720px)', height: 'var(--dst-panel-h, 560px)',
      maxWidth: 'calc(100vw - 96px)', maxHeight: 'calc(100vh - 120px)',
      overflow: 'hidden', padding: 'var(--dst-pad, 22px)',
      borderRadius: 'var(--dst-panel-radius, 14px)',
      border: '1px solid rgba(127,127,127,.3)', background: 'var(--dsw-alias-bg-base, #fff)',
      color: 'inherit', fontSize: 'var(--dst-body-fs, 13px)', lineHeight: '1.5',
      // 必须低于 DSH 自己的设置浮层（.overlay 是 z-index:1000）：高过它的话，
      // 开着本面板去点侧栏底部的设置，对话框会被整块盖住。
      zIndex: 'var(--dst-panel-z, 900)',
      display: 'none', flexDirection: 'column', boxSizing: 'border-box',
      boxShadow: '0 16px 40px rgba(0,0,0,.2)', fontFamily: 'inherit',
    },
  });
  const header = el('div', {
    style: {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: '10px', marginBottom: '16px', paddingBottom: '12px',
      borderBottom: '1px solid rgba(127,127,127,.14)',
    },
  });
  header.appendChild(el('div', {
    text: '侧栏样式及字体设置',
    style: { fontSize: 'calc(var(--dst-body-fs, 13px) + 2px)', fontWeight: '600', letterSpacing: '.01em' },
  }));
  const closeBtn = el('button', {
    text: '×',
    title: '关闭（Esc）',
    onclick: () => { panel.style.display = 'none'; },
    style: {
      flex: 'none', width: '22px', height: '22px', padding: '0', lineHeight: '1',
      borderRadius: '6px', border: '1px solid rgba(127,127,127,.35)',
      background: 'transparent', color: 'inherit', cursor: 'pointer',
      fontSize: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center',
    },
  });
  closeBtn.addEventListener('mouseenter', () => {
    closeBtn.style.background = 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.16))';
  });
  closeBtn.addEventListener('mouseleave', () => { closeBtn.style.background = 'transparent'; });
  header.appendChild(closeBtn);
  panel.appendChild(header);

  // 适配声明：面板顶上常驻一行。DSH 的侧栏/内容列是样式锚点，版本一变就可能
  // 对不上，所以这里既报「测过哪个版本」，也顺手自检锚点还在不在。
  const DSH_TESTED = '0.2.2-rc.5';
  const compatLine = el('div', {
    style: { marginBottom: '8px', fontSize: '10px', lineHeight: '1.4', color: 'var(--dsw-alias-label-tertiary, #888)' },
  });
  // 版本只读启动载荷：rc.5 起版本挂在 boot.release.version（宿主发布到 boot 清单里的那份，
  // 与 DSH 自己的「当前版本」同一来源），插件不再另开一条自报路由。
  const compatCheck = () => {
    const has = (sel) => !!document.querySelector(sel);
    const missing = [];
    if (!has('[class*="_sidebarCol"]')) missing.push('侧栏');
    if (!has('[class*="_panelList"]')) missing.push('图标列');
    if (!has('[class*="_centerCol"]')) missing.push('对话区');
    const boot = window.__DSH_BOOT__ || {};
    const bootVersion = (boot.release && boot.release.version)
      || boot.version || boot.buildVersion || boot.appVersion || '';
    const version = String(bootVersion);
    const self = '插件 ' + ${JSON.stringify(PLUGIN_VERSION || '?')};
    if (missing.length > 0) {
      compatLine.style.color = 'var(--dsw-alias-label-warning, #c47f00)';
      compatLine.textContent = self + ' · ⚠ 没找到' + missing.join('、') + '锚点，当前 DSH 版本可能未适配'
        + (version ? '（检测到 DSH ' + version + '）' : '');
    } else {
      compatLine.style.color = 'var(--dsw-alias-label-tertiary, #888)';
      compatLine.textContent = self + (version
        ? ' · 已适配（检测到 DSH ' + version + '，兼容 0.2.x）'
        : ' · 已适配（未能读到 DSH 版本，兼容 0.2.x）');
    }
  };
  compatLine.textContent = '插件 ' + ${JSON.stringify(PLUGIN_VERSION || '?')} + ' · 已适配（兼容 0.2.x）';
  panel.appendChild(compatLine);
  setTimeout(compatCheck, 3000);
  setInterval(compatCheck, 30000);

  const inputStyle = {
    flex: '1 1 auto', minWidth: '0', padding: '6px 10px', borderRadius: '7px',
    border: '1px solid rgba(127,127,127,.35)', background: 'transparent',
    color: 'inherit', fontSize: 'calc(var(--dst-body-fs, 13px) - 0.5px)',
  };
  // 每个字段两行：上面「标签 + 控件」，下面一句人话说明。
  // 面板里全是 px、倍数和选择器，不解释一下没人知道改的是什么。
  const fieldOf = (label, hint) => {
    const wrap = el('div', { style: { marginBottom: 'var(--dst-row-gap, 18px)' } });
    const row = el('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } });
    row.appendChild(el('label', {
      text: label,
      style: {
        flex: '0 0 var(--dst-label-w, 140px)',
        color: 'var(--dsw-alias-label-secondary, #666)',
      },
    }));
    wrap.appendChild(row);
    // 说明行总是建出来：字体下拉那几项要在运行时把「已装 8/13」写进去
    const hintNode = el('div', {
      text: hint || '',
      style: {
        marginTop: 'var(--dst-hint-gap, 5px)',
        fontSize: 'var(--dst-hint-fs, 11px)',
        lineHeight: '1.55',
        color: 'var(--dsw-alias-label-tertiary, #888)',
      },
    });
    wrap.appendChild(hintNode);
    return { wrap, row, hint: hintNode };
  };

  /**
   * 滑动条字段：range 本体 + 右侧数值徽标。
   * 数字项（缩放 / 行高 / 行距 / 列宽 / 字距 / 字重）统一走这里，
   * 不用在输入框里手打小数点和 px。
   */
  const fmtValue = (spec, raw) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return '—';
    const decimals = spec.step >= 1 ? 0 : (String(spec.step).split('.')[1] || '').length;
    return n.toFixed(decimals) + (spec.unit || '');
  };
  const SLIDER_SYNCS = [];
  const sliderField = (spec) => {
    const field = fieldOf(spec.label, spec.hint);
    const box = el('div', { style: { flex: '1 1 auto', display: 'flex', alignItems: 'center', gap: '10px', minWidth: '0' } });
    const input = el('input', { type: 'range', min: String(spec.min), max: String(spec.max), step: String(spec.step) });
    Object.assign(input.style, {
      flex: '1 1 auto', minWidth: '0', height: '18px', margin: '0', cursor: 'pointer',
      accentColor: 'var(--dsw-alias-brand-primary, #4176e6)', background: 'transparent',
    });
    const badge = el('span', {
      'data-dst-slider-badge': '1',
      text: '',
      style: {
        flex: '0 0 auto', minWidth: '54px', textAlign: 'right', fontSize: '11px',
        color: 'var(--dsw-alias-label-secondary, #666)', fontVariantNumeric: 'tabular-nums',
      },
    });
    const sync = () => { badge.textContent = fmtValue(spec, input.value); };
    input.addEventListener('input', () => {
      sync();
      status.textContent = '已改，点「应用并保存」后生效';
    });
    SLIDER_SYNCS.push(sync);
    box.appendChild(input);
    box.appendChild(badge);
    field.row.appendChild(box);
    sync();
    return { field, input, sync };
  };

  /**
   * 胶囊开关：真身还是一个隐藏的 checkbox，
   * 这样 fill / collect 里读 .checked 的逻辑一行都不用改。
   */
  const PILL_SYNCS = [];
  const pillOf = (box) => {
    const pill = el('span', {
      role: 'switch',
      tabindex: '0',
      'data-dst-pill': '1',
      style: {
        flex: '0 0 auto', width: '36px', height: '20px', borderRadius: '999px',
        position: 'relative', cursor: 'pointer', display: 'inline-block',
        background: 'var(--dsw-alias-interactive-bg, rgba(127,127,127,.28))',
        transition: 'background 160ms cubic-bezier(.2,.8,.2,1)',
        boxSizing: 'border-box', verticalAlign: 'middle',
      },
    });
    const knob = el('span', {
      style: {
        position: 'absolute', top: '2px', left: '2px', width: '16px', height: '16px',
        borderRadius: '50%', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.25)',
        transition: 'transform 160ms cubic-bezier(.2,.8,.2,1)',
        display: 'block', pointerEvents: 'none',
      },
    });
    pill.appendChild(knob);
    box.style.display = 'none';
    const sync = () => {
      const on = Boolean(box.checked);
      pill.setAttribute('aria-checked', on ? 'true' : 'false');
      pill.style.background = on
        ? 'var(--dsw-alias-brand-primary, #4176e6)'
        : 'var(--dsw-alias-interactive-bg, rgba(127,127,127,.28))';
      knob.style.transform = on ? 'translateX(16px)' : 'none';
    };
    const toggle = () => { box.checked = !box.checked; box.dispatchEvent(new Event('change')); sync(); };
    pill.addEventListener('click', toggle);
    pill.addEventListener('keydown', (event) => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); toggle(); }
    });
    box.addEventListener('change', sync);
    PILL_SYNCS.push(sync);
    sync();
    return pill;
  };

  /**
   * 字体选择器：按钮 + 可搜索浮层。
   * 列表 = 预设（置顶）+ 宿主枚举出来的本机全部字族（/sidebar-tuner/fonts）。
   * 每一项用该字体自己渲染样张，右侧标安装状态，所以同名不同观感（Inter / Inter Display）一眼可分。
   */
  let systemFonts = null;
  const loadSystemFonts = async () => {
    if (systemFonts) return systemFonts;
    try {
      const res = await fetch('/sidebar-tuner/fonts', { cache: 'no-store' }).then((r) => r.json());
      systemFonts = Array.isArray(res && res.fonts) ? res.fonts : [];
    } catch { systemFonts = []; }
    return systemFonts;
  };
  // 强制重扫：跳过前端缓存，并让宿主 ?refresh=1 重读注册表
  const rescanFonts = async () => {
    systemFonts = null;
    closeFontPops();
    try {
      const res = await fetch('/sidebar-tuner/fonts?refresh=1', { cache: 'no-store' }).then((r) => r.json());
      systemFonts = Array.isArray(res && res.fonts) ? res.fonts : [];
    } catch { systemFonts = []; }
    return systemFonts.length;
  };
  const closeFontPops = () => {
    activePop = null;
    const nodes = document.querySelectorAll('[data-dst-font-pop]');
    for (let i = 0; i < nodes.length; i += 1) nodes[i].remove();
  };
  // 当前打开的浮层：滚动时重新定位，而不是关掉。
  // 曾经写成“滚动即关”，结果输入框自动聚焦触发的滚动把刚打开的浮层立刻关了。
  let activePop = null;
  const placePop = (pop, trigger) => {
    const rect = trigger.getBoundingClientRect();
    const width = Math.max(300, Math.min(rect.width + 120, 420));
    pop.style.width = width + 'px';
    pop.style.left = Math.max(8, Math.min(rect.left, (window.innerWidth || 1280) - width - 8)) + 'px';
    pop.style.top = Math.min(rect.bottom + 6, (window.innerHeight || 800) - 340) + 'px';
  };
  const repositionFontPops = () => {
    if (!activePop || !activePop.node.parentElement) return;
    const rect = activePop.trigger.getBoundingClientRect();
    // 触发按钮被滚出可视区就收起来，否则跟着滚动重排位置
    if (rect.bottom < 0 || rect.top > (window.innerHeight || 800)) { closeFontPops(); return; }
    placePop(activePop.node, activePop.trigger);
  };

  // 字体名会进 inline style，先把可能破坏 CSS 的字符去掉
  // 注意：这段在宿主模板字符串里，别在这里写反斜杠——会被宿主提前解释掉。
  const safeFontName = (name) => String(name || '').replace(/["';{}<>]/g, '').trim();

  const buildFontPicker = (presets, initial) => {
    let value = initial || '';
    let opening = false;
    const wrap = el('div', {
      'data-dst-font-picker': '1',
      style: { position: 'relative', flex: '1 1 auto', minWidth: '0' },
    });
    const btn = el('button', {
      type: 'button',
      style: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
        width: '100%', textAlign: 'left', cursor: 'pointer',
        padding: '6px 10px', borderRadius: '7px',
        border: '1px solid rgba(127,127,127,.35)', background: 'transparent',
        color: 'inherit', fontSize: 'calc(var(--dst-body-fs, 13px) - 0.5px)', fontFamily: 'inherit',
      },
    });
    const label = el('span', {
      style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    });
    btn.appendChild(label);
    btn.appendChild(el('span', { text: '▾', style: { opacity: '.55', flex: 'none' } }));
    wrap.appendChild(btn);

    const setValue = (next) => {
      value = next || '';
      label.textContent = value || '（不指定，跟随 DSH）';
      // 已选字体用自身渲染，让按钮上就能看出效果
      label.style.fontFamily = value ? '"' + safeFontName(value) + '", inherit' : 'inherit';
    };
    setValue(value);

    const renderList = (pop, keyword) => {
      const list = pop.querySelector('[data-dst-font-list]');
      list.textContent = '';
      const key = String(keyword || '').trim().toLowerCase();
      const merged = [];
      const seen = new Set();
      const push = (name) => {
        const low = name.toLowerCase();
        if (seen.has(low)) return;
        seen.add(low);
        merged.push(name);
      };
      push('');
      for (const name of presets) push(name);
      for (const name of systemFonts || []) push(name);
      const matched = merged.filter((name) => !key || !name || name.toLowerCase().includes(key));
      const limit = 150;
      const shown = matched.slice(0, limit);
      for (const name of shown) {
        const row = el('button', {
          type: 'button',
          style: {
            display: 'flex', alignItems: 'center', gap: '10px', width: '100%', textAlign: 'left',
            padding: '7px 10px', border: '0', background: 'transparent', cursor: 'pointer',
            color: 'inherit', fontSize: '12px', fontFamily: 'inherit',
          },
        });
        row.appendChild(el('span', {
          text: name ? 'Aa 汉字 0123' : '（不指定，跟随 DSH）',
          style: {
            flex: '1 1 auto', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis',
            whiteSpace: 'nowrap', fontFamily: name ? '"' + safeFontName(name) + '", monospace' : 'inherit',
          },
        }));
        if (name) {
          row.appendChild(el('span', {
            text: name,
            style: { flex: '0 0 auto', fontSize: '10px', opacity: '.6', maxWidth: '40%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
          }));
          const ok = available(name);
          row.appendChild(el('span', {
            text: ok ? '✓' : '?',
            title: ok ? '已安装' : '未检测到，选中后会回退到下一个字体',
            style: { flex: 'none', fontSize: '11px', opacity: ok ? '.85' : '.4' },
          }));
        }
        row.addEventListener('click', () => { setValue(name); closeFontPops(); });
        row.addEventListener('mouseenter', () => { row.style.background = 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.16))'; });
        row.addEventListener('mouseleave', () => { row.style.background = 'transparent'; });
        list.appendChild(row);
      }
      if (matched.length > shown.length) {
        list.appendChild(el('div', {
          text: '共 ' + matched.length + ' 个，只显示前 ' + shown.length + ' 个；继续输入缩小范围',
          style: { padding: '8px 10px', fontSize: '10px', opacity: '.6' },
        }));
      }
      if (matched.length === 0) {
        list.appendChild(el('div', { text: '没有匹配的字体', style: { padding: '10px', fontSize: '11px', opacity: '.6' } }));
      }
    };

    const openPop = async () => {
      if (opening) return;            // 连点两次时避免挂出两个浮层
      if (document.querySelector('[data-dst-font-pop]')) { closeFontPops(); return; }
      opening = true;
      try {
        closeFontPops();
        await loadSystemFonts();
      const pop = el('div', {
        'data-dst-font-pop': '1',
        style: {
          position: 'fixed', zIndex: '10000',
          background: 'var(--dsw-alias-bg-elevated, var(--dsw-alias-bg-base, #fff))',
          border: '1px solid rgba(127,127,127,.35)', borderRadius: '10px',
          boxShadow: '0 14px 34px rgba(0,0,0,.24)', display: 'flex', flexDirection: 'column',
          overflow: 'hidden', maxHeight: '320px', color: 'inherit',
        },
      });
      placePop(pop, btn);
      activePop = { node: pop, trigger: btn };

      const search = el('input', {
        type: 'text',
        placeholder: '搜索本机字体…（共 ' + ((systemFonts || []).length + presets.length) + ' 个）',
        style: {
          margin: '8px', padding: '7px 10px', borderRadius: '7px', fontSize: '12px',
          border: '1px solid rgba(127,127,127,.35)', background: 'transparent',
          color: 'inherit', fontFamily: 'inherit', outline: 'none',
        },
      });
      const list = el('div', {
        'data-dst-font-list': '1',
        style: { overflowY: 'auto', flex: '1 1 auto', paddingBottom: '6px' },
      });
      pop.appendChild(search);
      pop.appendChild(list);
      panel.appendChild(pop);
      renderList(pop, '');
      search.addEventListener('input', () => renderList(pop, search.value));
      search.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') { event.stopPropagation(); closeFontPops(); }
        if (event.key === 'Enter') {
          const first = list.querySelector('button');
          if (first) first.dispatchEvent(new Event('click'));
        }
      });
      setTimeout(() => { try { search.focus(); } catch { /* 忽略 */ } }, 0);
      } finally {
        opening = false;
      }
    };

    btn.addEventListener('click', (event) => { event.stopPropagation(); openPop(); });

    return {
      node: wrap,
      getValue: () => value,
      setValue,
    };
  };

  const SECTIONS = [];

  // summary 要在 fill 之前声明：fill 里会引用它。
  // 用 let + 后续赋值，避免 const 的 TDZ 在调用顺序变化时抛 ReferenceError。
  let summary = null;

  // 分组：内容不再直接堆进面板，而是登记成「域」，
  // 由左侧导航切换（同一时刻只挂一个域的 DOM，所以不需要上下滚动）。
  const sectionOf = (title, opts) => {
    const wrap = el('div', { style: { margin: '0' }, 'data-dst-section': title });
    const body = el('div', { style: { paddingTop: '2px' } });
    wrap.appendChild(body);
    const entry = { title, wrap, body, collapsed: Boolean(opts && opts.collapsed) };
    SECTIONS.push(entry);
    return entry;
  };

  // 装了的打勾，没装的标问号：字体选择器里每一项都靠它标状态。
  const fontCount = (list) => '已装 ' + list.filter((name) => available(name)).length + '/' + list.length + '，问号＝未检测到。';

  // 主题类插件（例如 dsh-theme）会把 --dsw-font-family 内联写到 body 上，
  // 而 DSH 原生「正文字体」是靠 base.css 在 body 上算同一个变量——内联优先。
  // 这里只在字体页说一句，提醒两层字体的先后关系。
  const themedFontInline = (() => {
    try {
      return Boolean(document.body && String(document.body.style.getPropertyValue('--dsw-font-family') || '').trim());
    } catch (e) { return false; }
  })();
  const themedNote = (text) => el('div', {
    text,
    style: {
      marginTop: '6px', fontSize: 'var(--dst-hint-fs, 11px)', lineHeight: '1.55',
      color: 'var(--dsw-alias-label-warning, #c47f00)',
    },
  });

  // ── 字体 ────────────────────────────────────────────────────
  const secFont = sectionOf('字体');
  const zhField = fieldOf('中文字体', '');
  const zhSelect = buildFontPicker(ZH_FONTS, '');
  zhField.row.appendChild(zhSelect.node);
  secFont.body.appendChild(zhField.wrap);

  const enField = fieldOf('英文字体', '');
  const enSelect = buildFontPicker(EN_FONTS, '');
  enField.row.appendChild(enSelect.node);
  secFont.body.appendChild(enField.wrap);

  const fbField = fieldOf('回退字体', '没装时依次回退。');
  const fbWrap = el('div', { style: { flex: '1 1 auto', display: 'flex', flexWrap: 'wrap', gap: '10px 14px' } });
  const fbBoxes = {};
  for (const name of FALLBACKS) {
    const box = el('input', { type: 'checkbox' });
    box.style.margin = '0';
    const cell = el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' } });
    cell.appendChild(pillOf(box));
    cell.appendChild(el('span', { text: name, style: { fontSize: '11px' } }));
    fbWrap.appendChild(cell);
    fbBoxes[name] = box;
  }
  fbField.row.appendChild(fbWrap);
  secFont.body.appendChild(fbField.wrap);

  // ── 排版（侧栏）：缩放 / 行高 / 行距 / 字距 / 字重 / OpenType ──
  const secType = sectionOf('排版');
  const numInputs = {};
  for (const f of NUM_FIELDS) {
    const { field, input } = sliderField(f);
    numInputs[f.key] = input;
    secType.body.appendChild(field.wrap);
  }

  const secLayout = sectionOf('布局');
  const boolInputs = {};
  const FLAG_OF = { compactLayout: 'compact', collapsedRail: 'rail' };
  for (const f of BOOL_FIELDS) {
    const field = fieldOf(f.label, f.hint);
    const box = el('input', { type: 'checkbox' });
    box.style.flex = '0 0 auto';
    box.style.margin = '0';
    // 勾选即刻生效：只增删 <html> 上的属性，不重算 CSS
    box.addEventListener('change', () => {
      const flag = FLAG_OF[f.key];
      if (flag && window.__dstSetFlag) {
        window.__dstSetFlag(flag, box.checked);
        // 折叠栏打开时顺带把内容列右推，两个属性一起变，避免闪一下覆盖态
        if (flag === 'rail') window.__dstSetFlag('push', box.checked);
        status.textContent = (box.checked ? '已开启' : '已关闭') + '（尚未保存）';
      } else {
        status.textContent = (box.checked ? '已开启' : '已关闭') + '，点「应用并保存」后生效';
      }
    });
    field.row.appendChild(pillOf(box));
    boolInputs[f.key] = box;
    secLayout.body.appendChild(field.wrap);
  }
  for (const f of LAYOUT_NUMS) {
    const { field, input } = sliderField(f);
    numInputs[f.key] = input;
    secLayout.body.appendChild(field.wrap);
  }

  // ── 排版续：字距 / 字重 / OpenType 特性 ──────────────────────
  // 这些同样只作用于侧栏，所以留在「排版」页，不再单开一个「字距与字形」。
  const glyphNums = {};
  const GLYPH_NUMS = [
    { key: 'letterSpacing', label: '字距', min: -0.05, max: 0.08, step: 0.005, unit: 'em',
      hint: '0 = 不改。负值更紧（Inter 官方建议 -0.011em），正值更松。' },
    { key: 'fontWeight', label: '字重', min: 0, max: 900, step: 50, unit: '',
      hint: '0 = 用 DSH 自己的字重。450 这类中间值需要可变字体（Inter Variable）。' },
    { key: 'iconStroke', label: '图标线宽', min: 0.75, max: 2.5, step: 0.05, unit: '', off: 1.5,
      hint: '24 网格图标的 stroke-width。1.5 = 16px 下视觉 1.0px（整数像素最清晰），1.8 = 1.2px 会发灰。' },
  ];
  for (const f of GLYPH_NUMS) {
    const { field, input } = sliderField(f);
    glyphNums[f.key] = input;
    secType.body.appendChild(field.wrap);
  }
  const FEATURES = [
    { name: 'calt', label: 'calt 上下文替代', hint: '箭头、连写旁边会自动换字形' },
    { name: 'case', label: 'case 标点对齐', hint: '全大写时括号与连字符上移到视觉中线' },
    { name: 'tnum', label: 'tnum 等宽数字', hint: '数字占同样宽度，列表里的序号不再跳动' },
    { name: 'ss01', label: 'ss01 风格集 1', hint: 'Inter 的替代字形集，视字体而定' },
    { name: 'cv11', label: 'cv11 单层 a', hint: '把双层 a 换成单层，部分人更易读' },
  ];
  const featureBoxes = {};
  const featField = fieldOf('OpenType 特性', '逐个开，互不冲突。字体不支持时无变化。');
  const featWrap = el('div', { style: { flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: '8px' } });
  for (const item of FEATURES) {
    const box = el('input', { type: 'checkbox' });
    box.style.margin = '0';
    const cell = el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' } });
    cell.appendChild(pillOf(box));
    cell.appendChild(el('span', { text: item.label, style: { fontSize: '11px', fontWeight: '500' } }));
    cell.appendChild(el('span', { text: item.hint, style: { fontSize: '10px', color: 'var(--dsw-alias-label-tertiary, #888)' } }));
    featWrap.appendChild(cell);
    featureBoxes[item.name] = box;
  }
  featField.row.appendChild(featWrap);
  secType.body.appendChild(featField.wrap);

  // 只有侧栏字体下拉需要这句动态说明：本机装了几个，一眼就能数出来
  zhField.hint.textContent = fontCount(ZH_FONTS);
  enField.hint.textContent = fontCount(EN_FONTS);
  if (themedFontInline) {
    secFont.body.appendChild(themedNote(
      '主题类插件已经定了一套全局字体；这里选中/西文字体只改侧栏，不影响其它区域，'
      + '所以会和主题字体看起来不一样。留空即完全跟随 DSH。',
    ));
  }

  // ── 对话与终端 ──────────────────────────────────────────────
  // 两处都是「侧栏之外」的排版：对话正文行高、终端字距与连字。
  // 字体与字号都归 DSH 自己的设置，这里不再重复，也不再摆跳转按钮。
  const secArea = sectionOf('对话与终端');

  const cLhSlider = sliderField({
    key: 'contentLineHeight', label: '对话行高', min: 0, max: 2.4, step: 0.05, unit: '×',
    hint: '正文段落的行高倍数，0 = 用 DSH 自己的换算。DSH 没有这一项。',
  });
  const contentLhInput = cLhSlider.input;
  secArea.body.appendChild(cLhSlider.field.wrap);

  const termNums = {};
  const TERM_NUMS = [
    { key: 'terminalLetterSpacing', label: '终端字距', min: 0, max: 4, step: 0.5, unit: 'px',
      hint: 'xterm 的列宽按字体默认度量算，开大了会有轻微错位，0 = 关闭。DSH 没有这一项。' },
  ];
  for (const f of TERM_NUMS) {
    const { field, input } = sliderField(f);
    termNums[f.key] = input;
    secArea.body.appendChild(field.wrap);
  }
  const termLigField = fieldOf('终端连字', '把 -> 、=> 连成箭头。字体不支持时无变化。DSH 没有这一项。');
  const termLigBox = el('input', { type: 'checkbox' });
  termLigField.row.appendChild(pillOf(termLigBox));
  secArea.body.appendChild(termLigField.wrap);

  const areaNote = el('div', {
    text: '终端字体与字号在 DSH 设置里改，改完已开的标签会跟着重排；这里只管字距与连字。',
    style: {
      marginTop: '4px', fontSize: '10px', lineHeight: '1.5',
      color: 'var(--dsw-alias-label-tertiary, #888)',
    },
  });
  secArea.body.appendChild(areaNote);

  // ── 高级 ────────────────────────────────────────────────────
  const secAdvanced = sectionOf('高级', { collapsed: true });
  const keepField = fieldOf('勾选保护', '勾上的位置保持原字号。');
  const keepBoxes = {};
  const keepPanel = el('div', { style: { flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: '8px' } });
  for (const preset of KEEP_PRESETS) {
    const box = el('input', { type: 'checkbox' });
    box.style.margin = '0';
    const cell = el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' } });
    cell.appendChild(pillOf(box));
    cell.appendChild(el('span', { text: preset.label, style: { fontSize: '11px' } }));
    keepPanel.appendChild(cell);
    keepBoxes[preset.selector] = box;
  }
  keepField.row.appendChild(keepPanel);
  secAdvanced.body.appendChild(keepField.wrap);

  /**
   * 侧栏容器：把「写 CSS 选择器」降级成「勾一行」。
   *
   * 原来只有下面那个输入框，用户得自己开 DevTools 找 data-slot；填错时
   * （例如写成 .footArea 这种带哈希前缀的裸类名）浏览器会静默丢弃整条
   * :not() 链，表现成「保护没生效」，并且归因不到原因。
   * 这里在每次打开面板时扫一遍侧栏，能勾出来的一定是合法选择器。
   */
  const slotField = fieldOf('侧栏容器', '面板每次打开时扫一遍侧栏；勾上的容器保持原尺寸（不吃字体、行高与缩放）。');
  const slotList = el('div', {
    style: {
      flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: '8px',
      maxHeight: '168px', overflowY: 'auto',
    },
  });
  slotField.row.appendChild(slotList);
  secAdvanced.body.appendChild(slotField.wrap);
  // slot 值 -> 勾选框，collect / fill 都靠它对应
  const slotBoxes = new Map();
  // 每次重扫都会新建一批胶囊开关；记下它们的 sync，重扫时先从 PILL_SYNCS 摘掉，
  // 否则反复开关面板会让 PILL_SYNCS 无限增长，fill() 每次都遍历整条历史。
  const slotSyncs = [];
  const slotSelectorOf = (slot) => '[data-slot="' + slot + '"]';

  const scanSlots = () => {
    for (const sync of slotSyncs) {
      const at = PILL_SYNCS.indexOf(sync);
      if (at >= 0) PILL_SYNCS.splice(at, 1);
    }
    slotSyncs.length = 0;
    slotList.textContent = '';
    slotBoxes.clear();
    const root = document.querySelector('[class*="_sidebarCol"]');
    if (!root) {
      slotList.appendChild(el('div', {
        text: '侧栏还没渲染，下次打开面板时再扫。',
        style: { fontSize: '11px', opacity: '.6' },
      }));
      return;
    }
    const presetSelectors = KEEP_PRESETS.map((preset) => preset.selector);
    const seen = new Set();
    let added = 0;
    const syncsBefore = PILL_SYNCS.length;
    const nodes = root.querySelectorAll('[data-slot]');
    for (let i = 0; i < nodes.length && added < 16; i += 1) {
      const node = nodes[i];
      const slot = String(node.getAttribute('data-slot') || '').trim();
      // 带引号的 slot 值拼进属性选择器会破，直接跳过（实际不会有，防御一下）
      if (!slot || slot.indexOf('"') >= 0 || seen.has(slot)) continue;
      seen.add(slot);
      const selector = slotSelectorOf(slot);
      // 上面两个预设已经覆盖的容器不重复列
      if (presetSelectors.indexOf(selector) >= 0) continue;
      // 拿元素自己的文字当提示，用户看到「计费卡 · ¥153.27」就知道是哪块
      const text = String(node.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 18);
      const box = el('input', { type: 'checkbox' });
      box.style.margin = '0';
      const cell = el('span', {
        style: { display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' },
      });
      cell.appendChild(pillOf(box));
      const label = el('span', {
        text: (text ? text + ' · ' : '') + slot,
        title: selector,
        style: {
          fontSize: '11px', maxWidth: '320px', overflow: 'hidden',
          textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        },
      });
      cell.appendChild(label);
      box.addEventListener('change', () => {
        status.textContent = '已改，点「应用并保存」后生效';
      });
      slotList.appendChild(cell);
      slotBoxes.set(slot, box);
      added += 1;
    }
    if (slotBoxes.size === 0) {
      slotList.appendChild(el('div', {
        text: '侧栏里没有可单独保护的容器。',
        style: { fontSize: '11px', opacity: '.6' },
      }));
    }
    slotSyncs.push(...PILL_SYNCS.slice(syncsBefore));
  };

  const customField = fieldOf('其它区域', '上面没列到的容器，手动填 CSS 选择器（逗号分隔）。');
  const customInput = el('input', { type: 'text', placeholder: '（可选）', style: inputStyle });
  customField.row.appendChild(customInput);
  secAdvanced.body.appendChild(customField.wrap);

  // 装完字体不用重启：清掉前端缓存并让宿主强制重读注册表
  const rescanField = fieldOf('字体清单', '刚装完字体点一下，重新读注册表。');
  const rescanNote = el('span', {
    text: '',
    style: { fontSize: '11px', color: 'var(--dsw-alias-label-tertiary, #888)' },
  });
  const rescanBtn = el('button', {
    type: 'button',
    text: '重新扫描本机字体',
    onclick: async () => {
      if (rescanNote.textContent === '扫描中…') return;
      rescanBtn.disabled = true;
      rescanNote.textContent = '扫描中…';
      const count = await rescanFonts();
      rescanBtn.disabled = false;
      rescanNote.textContent = count
        ? '已重新扫描：' + count + ' 个字体族'
        : '扫描没成功，仍在用上一次的清单';
    },
    style: {
      padding: '5px 10px', borderRadius: 'var(--dsw-radius-md, 8px)', cursor: 'pointer',
      border: '1px solid rgba(127,127,127,.35)', background: 'transparent',
      color: 'inherit', fontSize: '11px', fontFamily: 'inherit',
    },
  });
  rescanField.row.appendChild(rescanBtn);
  rescanField.row.appendChild(rescanNote);
  secAdvanced.body.appendChild(rescanField.wrap);

  // 配置备份：换机器时把 JSON 存下来，粘回去就能还原（也方便贴到群里求助）
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* 退回 execCommand */ }
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      if (area.select) area.select();
      const ok = document.execCommand ? document.execCommand('copy') : false;
      area.remove();
      return Boolean(ok);
    } catch { return false; }
  };
  const pastedText = async () => {
    try { return await navigator.clipboard.readText(); } catch { return ''; }
  };

  const ioField = fieldOf('配置备份', '换机器时把 JSON 存下来，粘回去即可还原。');
  const ioNote = el('span', {
    text: '',
    style: { fontSize: '11px', color: 'var(--dsw-alias-label-tertiary, #888)' },
  });
  const ioCopy = el('button', {
    type: 'button',
    text: '复制当前配置',
    onclick: async () => {
      const ok = await copyText(JSON.stringify(collect(), null, 2));
      ioNote.textContent = ok ? '已复制到剪贴板' : '复制没成功，检查一下剪贴板权限';
    },
    style: {
      padding: '5px 10px', borderRadius: 'var(--dsw-radius-md, 8px)', cursor: 'pointer',
      border: '1px solid rgba(127,127,127,.35)', background: 'transparent',
      color: 'inherit', fontSize: '11px', fontFamily: 'inherit',
    },
  });
  const ioPaste = el('button', {
    type: 'button',
    text: '从剪贴板导入',
    onclick: async () => {
      if (ioNote.textContent === '导入中…') return;
      ioPaste.disabled = true;
      ioNote.textContent = '导入中…';
      const text = await pastedText();
      if (!text.trim()) {
        ioPaste.disabled = false;
        ioNote.textContent = '剪贴板是空的，或没有读取权限';
        return;
      }
      let parsed = null;
      try { parsed = JSON.parse(text); } catch { /* 下面统一报错 */ }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        ioPaste.disabled = false;
        ioNote.textContent = '剪贴板里不是配置对象（要 JSON）';
        return;
      }
      try {
        const res = await post(parsed);
        if (res && res.ok) {
          fill(res.config || {});
          applyCss(res.css);
          ioNote.textContent = '已导入并保存';
        } else {
          ioNote.textContent = '导入失败：' + (res && res.error ? res.error : '未知错误');
        }
      } catch (reason) {
        ioNote.textContent = '导入失败：' + (reason && reason.message ? reason.message : '网络错误');
      } finally {
        ioPaste.disabled = false;
      }
    },
    style: {
      padding: '5px 10px', borderRadius: 'var(--dsw-radius-md, 8px)', cursor: 'pointer',
      border: '1px solid rgba(127,127,127,.35)', background: 'transparent',
      color: 'inherit', fontSize: '11px', fontFamily: 'inherit',
    },
  });
  ioField.row.appendChild(ioCopy);
  ioField.row.appendChild(ioPaste);
  ioField.row.appendChild(ioNote);
  secAdvanced.body.appendChild(ioField.wrap);

  const status = el('div', {
    style: { marginTop: '8px', minHeight: '16px', fontSize: '11px', color: 'var(--dsw-alias-label-tertiary, #888)' },
  });
  const applyCss = (text) => {
    if (!text) return;
    let tag = document.getElementById('dst-live');
    if (!tag) { tag = document.createElement('style'); tag.id = 'dst-live'; document.head.appendChild(tag); }
    tag.textContent = text;
  };

  /**
   * 自动同步：桌面端是 dsh-app:// 壳，Ctrl+R 并不保证重载，
   * 所以这里每 1.5 秒拉一次 /sidebar-tuner/tuner.css，
   * 内容变了就写进 #dst-live —— 改 live.css 后无需刷新或重启。
   */
  let lastCss = '';
  const pull = async () => {
    // 窗口在后台/最小化时没必要继续轮询，省掉一整条请求链路
    if (document.visibilityState !== 'visible') return;
    try {
      const res = await fetch('/sidebar-tuner/tuner.css?t=' + Date.now(), { cache: 'no-store' });
      const text = await res.text();
      if (text && text !== lastCss) { lastCss = text; applyCss(text); }
    } catch { /* 宿主不可达时静默跳过 */ }
  };
  pull();
  // 3 秒一次足够：live.css 是调样式时用的热更新通道，没人会在 1.5 秒内手改两次
  setInterval(pull, 3000);

  const fill = (state) => {
    zhSelect.setValue(state.fontFamilyZh);
    enSelect.setValue(state.fontFamilyEn);
    const fbs = Array.isArray(state.fontFallbacks) ? state.fontFallbacks : [];
    for (const name of FALLBACKS) fbBoxes[name].checked = fbs.indexOf(name) >= 0;
    for (const f of NUM_FIELDS.concat(LAYOUT_NUMS)) {
      const v = Number(state[f.key]);
      // 没配过时落回该项的「默认/关闭」值，而不是滑块最小值
      const fallback = f.off !== undefined ? f.off : f.min;
      numInputs[f.key].value = String(Number.isFinite(v) ? v : fallback);
    }
    for (const f of BOOL_FIELDS) {
      const on = state[f.key] !== false;
      boolInputs[f.key].checked = on;
      const flag = FLAG_OF[f.key];
      if (flag && window.__dstSetFlag) window.__dstSetFlag(flag, on);
    }
    // 折叠栏与并排布局各自绑定一个派生开关：折叠时推挤内容、并排时显示悬停名称
    if (window.__dstSetFlag) {
      window.__dstSetFlag('push', state.collapsedRail !== false);
      window.__dstSetFlag('tip', state.compactLayout !== false);
    }
    const keepNow = Array.isArray(state.fontExclude)
      ? state.fontExclude.map((item) => String(item).trim()).filter(Boolean)
      : [];
    for (const preset of KEEP_PRESETS) {
      keepBoxes[preset.selector].checked = keepNow.indexOf(preset.selector) >= 0;
    }
    // 勾选框与手动输入分开回填：扫到的容器进勾选框，其余留在输入框
    const manualNow = [];
    for (const item of keepNow) {
      if (KEEP_PRESETS.some((preset) => preset.selector === item)) continue;
      const slot = /^\[data-slot="(.+)"\]$/.exec(item);
      // 扫过的容器由下面的循环统一置勾选，不再重复出现在输入框里
      if (slot && slotBoxes.has(slot[1])) continue;
      manualNow.push(item);
    }
    for (const [slot, box] of slotBoxes) {
      box.checked = keepNow.indexOf(slotSelectorOf(slot)) >= 0;
    }
    customInput.value = manualNow.join(', ');
    contentLhInput.value = state.contentLineHeight ? String(state.contentLineHeight) : '0';

    // 0.3.0 新增域（终端只剩字距与连字，字体与字号归原生设置）
    glyphNums.letterSpacing.value = state.letterSpacing ? String(state.letterSpacing) : '0';
    glyphNums.fontWeight.value = state.fontWeight ? String(state.fontWeight) : '0';
    glyphNums.iconStroke.value = state.iconStroke ? String(state.iconStroke) : '1.5';
    const feats = Array.isArray(state.fontFeatures) ? state.fontFeatures : [];
    for (const item of FEATURES) featureBoxes[item.name].checked = feats.indexOf(item.name) >= 0;
    termNums.terminalLetterSpacing.value = state.terminalLetterSpacing ? String(state.terminalLetterSpacing) : '0';
    termLigBox.checked = state.terminalLigatures === true;

    // 程序写值不会触发 change，胶囊与滑动条徽标要手动同步一次
    for (const sync of PILL_SYNCS) sync();
    for (const sync of SLIDER_SYNCS) sync();

    // 左栏底部的「当前生效」摘要：不切域也能一眼看到关键三项
    if (summary) {
      const zhName = state.fontFamilyZh || '跟随 DSH';
      const enName = state.fontFamilyEn || '跟随 DSH';
      const pS = Number(state.panelScale);
      const lS = Number(state.listScale);
      const iconName = Number.isFinite(pS) && pS !== 1 ? '×' + pS : '原样';
      const listName = Number.isFinite(lS) && lS !== 1 ? '×' + lS : '原样';
      const termName = state.terminalLetterSpacing || state.terminalLigatures
        ? '字距/连字已改'
        : '由 DSH 设置';
      summary.style.whiteSpace = 'pre-line';
      summary.textContent = '中文 ' + zhName + '\\n西文 ' + enName
        + '\\n图标 ' + iconName + ' · 会话 ' + listName + '\\n终端 ' + termName;
    }

    // 面板读到的缩放系数也交给轨道同步脚本：打开面板、宿主状态自愈都会走到这里。
    // 轨道跟的是会话列系数——侧栏列宽按它放缩，图标列的偏差由 CSS 自行抵消。
    if (typeof window.__dstZoomSync === 'function') {
      const zoom = Number(state.listScale);
      window.__dstZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
      window.__dstZoomSync();
    }
  };

  /**
   * 主动向宿主要一次状态，用于「窗口重新获得焦点时自愈」。
   * 宿主侧改了 override.json（或在另一个窗口里改过），这里不需要重启就能跟上：
   * 配置变了就回填面板，CSS 变了就换掉 #dst-live。
   */
  let syncing = false;
  let lastSyncAt = 0;
  const syncFromHost = async (options) => {
    const force = Boolean(options && options.force);
    if (syncing) return;
    if (!force && Date.now() - lastSyncAt < 800) return;
    syncing = true;
    lastSyncAt = Date.now();
    try {
      const res = await fetch('/sidebar-tuner/state', { cache: 'no-store' }).then((r) => r.json());
      if (res && res.ok !== false) {
        fill((res && res.config) || {});
        if (res && res.css && res.css !== lastCss) { lastCss = res.css; applyCss(res.css); }
        scheduleRailCheck();
      }
    } catch { /* 宿主不可达时静默，下一次焦点再试 */ } finally {
      syncing = false;
    }
  };

  const collect = () => {
    const out = {
      fontFamilyZh: zhSelect.getValue(),
      fontFamilyEn: enSelect.getValue(),
      fontFallbacks: FALLBACKS.filter((name) => fbBoxes[name].checked),
    };
    for (const f of NUM_FIELDS.concat(LAYOUT_NUMS)) {
      const raw = numInputs[f.key].value;
      out[f.key] = raw === '' ? (f.off === undefined ? f.min : f.off) : Number(raw);
    }
    for (const f of BOOL_FIELDS) out[f.key] = boolInputs[f.key].checked;
    const keepOut = KEEP_PRESETS
      .filter((preset) => keepBoxes[preset.selector].checked)
      .map((preset) => preset.selector);
    for (const [slot, box] of slotBoxes) {
      if (box.checked) keepOut.push(slotSelectorOf(slot));
    }
    const extra = customInput.value.split(/[,，]/).map((item) => item.trim()).filter(Boolean);
    for (const item of extra) {
      if (keepOut.indexOf(item) < 0) keepOut.push(item);
    }
    out.fontExclude = keepOut;
    out.contentLineHeight = Number(contentLhInput.value) || 0;
    // 0.3.0 新增域（终端只剩字距与连字）
    out.letterSpacing = Number(glyphNums.letterSpacing.value) || 0;
    out.fontWeight = Number(glyphNums.fontWeight.value) || 0;
    out.iconStroke = Number(glyphNums.iconStroke.value) || 1.5;
    out.fontFeatures = FEATURES.filter((item) => featureBoxes[item.name].checked).map((item) => item.name);
    out.terminalLetterSpacing = Number(termNums.terminalLetterSpacing.value) || 0;
    out.terminalLigatures = termLigBox.checked;
    return out;
  };

  const post = (body) => fetch('/sidebar-tuner/state', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  }).then((r) => r.json());

  let busy = false;
  // 缩放系数有两处读者：生成的 CSS（写死的那份）与轨道同步脚本（运行时读 window.__dstZoom）。
  // 保存后要让脚本重算一次，否则轨道还停在上一次的宽度。
  const applyZoom = (value) => {
    const n = Number(value);
    window.__dstZoom = Number.isFinite(n) && n > 0 ? n : 1;
    if (window.__dstZoomSync) window.__dstZoomSync();
  };

  const save = async () => {
    if (busy) return;
    busy = true;
    status.textContent = '保存中…';
    try {
      const res = await post(collect());
      if (res && res.ok) {
        applyCss(res.css);
        applyZoom((res.config || {}).listScale);
        status.textContent = '已应用并保存到 override.json';
      }
      else status.textContent = '保存失败：' + (res && res.error ? res.error : '未知错误');
    } catch (e) { status.textContent = '保存失败：' + e.message; } finally { busy = false; }
  };

  const reset = async () => {
    if (busy) return;
    busy = true;
    status.textContent = '恢复默认…';
    try {
      const res = await post({ __reset: true });
      if (res && res.ok) { fill(res.config || {}); applyCss(res.css); status.textContent = '已恢复默认'; }
    } catch (e) { status.textContent = '失败：' + e.message; } finally { busy = false; }
  };

  const actions = el('div', { style: { display: 'flex', gap: '8px', marginTop: '10px' } });
  const mkBtn = (text, handler, primary) => el('button', {
    text,
    onclick: handler,
    style: {
      flex: '1 1 0', padding: '6px 8px', borderRadius: '7px', cursor: 'pointer',
      border: primary ? '1px solid transparent' : '1px solid rgba(127,127,127,.35)',
      background: primary ? 'var(--dsw-alias-brand-primary, #4176e6)' : 'transparent',
      color: primary ? '#fff' : 'inherit',
      fontWeight: primary ? '600' : '400',
      fontSize: '12px',
    },
  });
  actions.appendChild(mkBtn('应用并保存', save, true));
  actions.appendChild(mkBtn('恢复默认', reset));

  // ── 两栏工作台：左侧域导航 + 右侧内容 + 底部固定动作条 ─────────
  const workbench = el('div', {
    style: { display: 'flex', flex: '1 1 auto', minHeight: '0', gap: '0', marginTop: '2px' },
  });
  const navcol = el('div', {
    'data-dst-nav': '1',
    style: {
      flex: '0 0 var(--dst-nav-w, 168px)', display: 'flex', flexDirection: 'column',
      gap: 'var(--dst-nav-gap, 3px)',
      padding: '2px 14px 2px 0', overflowY: 'auto',
      borderRight: '1px solid rgba(127,127,127,.18)',
    },
  });
  const content = el('div', {
    'data-dst-content': '1',
    style: {
      flex: '1 1 auto', minWidth: '0', overflowY: 'auto',
      padding: '2px 2px 2px var(--dst-content-pad, 22px)',
    },
  });
  workbench.appendChild(navcol);
  workbench.appendChild(content);

  summary = el('div', {
    style: {
      marginTop: 'auto', paddingTop: '10px', fontSize: '10px', lineHeight: '1.6',
      color: 'var(--dsw-alias-label-tertiary, #888)', borderTop: '1px solid rgba(127,127,127,.14)',
    },
  });

  let activeIndex = 0;
  const navButtons = [];
  // 记住上次停留的分区：天天调的是「排版」，每次打开都回到第一个太烦
  const SECTION_KEY = 'dst-section-index';
  const rememberSection = (index) => {
    try { localStorage.setItem(SECTION_KEY, String(index)); } catch { /* 无存储就算了 */ }
  };
  const lastSection = () => {
    try {
      const raw = localStorage.getItem(SECTION_KEY);
      const index = Number(raw);
      if (Number.isInteger(index) && index >= 0 && index < SECTIONS.length) return index;
    } catch { /* 无存储就用第一个 */ }
    return 0;
  };
  const showSection = (index) => {
    activeIndex = index;
    rememberSection(index);
    content.textContent = '';
    content.scrollTop = 0;
    content.appendChild(SECTIONS[index].wrap);
    navButtons.forEach((button, i) => {
      const on = i === index;
      button.style.background = on ? 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.16))' : 'transparent';
      button.style.color = on ? 'var(--dsw-alias-label-primary, inherit)' : 'var(--dsw-alias-label-secondary, #666)';
      button.style.fontWeight = on ? '600' : '400';
      button.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  };
  SECTIONS.forEach((entry, index) => {
    const button = el('button', {
      text: entry.title,
      style: {
        textAlign: 'left', borderRadius: 'var(--dsw-radius-md, 8px)',
        padding: 'var(--dst-nav-pad-y, 9px) 11px',
        border: '0', background: 'transparent', cursor: 'pointer',
        fontSize: 'var(--dst-body-fs, 13px)',
        color: 'var(--dsw-alias-label-secondary, #666)', whiteSpace: 'nowrap',
        overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: 'inherit',
      },
    });
    button.addEventListener('click', () => showSection(index));
    button.addEventListener('mouseenter', () => {
      if (activeIndex !== index) button.style.background = 'var(--dsw-alias-interactive-bg, rgba(127,127,127,.10))';
    });
    button.addEventListener('mouseleave', () => {
      if (activeIndex !== index) button.style.background = 'transparent';
    });
    navButtons.push(button);
    navcol.appendChild(button);
  });
  // 上下键在域之间移动，Home/End 跳到首尾：面板开着时不用去够鼠标
  navcol.addEventListener('keydown', (event) => {
    const total = SECTIONS.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      showSection((activeIndex + 1) % total);
      if (navButtons[activeIndex]) navButtons[activeIndex].focus();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      showSection((activeIndex - 1 + total) % total);
      if (navButtons[activeIndex]) navButtons[activeIndex].focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      showSection(0);
      if (navButtons[0]) navButtons[0].focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      showSection(total - 1);
      if (navButtons[total - 1]) navButtons[total - 1].focus();
    }
  });
  navcol.appendChild(summary);

  panel.appendChild(workbench);
  const footer = el('div', {
    style: {
      flex: '0 0 auto', paddingTop: '14px', marginTop: '12px',
      borderTop: '1px solid rgba(127,127,127,.18)',
    },
  });
  footer.appendChild(actions);
  footer.appendChild(status);
  panel.appendChild(footer);
  // 内容区滚动时浮层跟着重排位置（而不是关掉——聚焦输入框本身就会触发滚动）
  content.addEventListener('scroll', () => { repositionFontPops(); });
  showSection(lastSection());

  const togglePanel = async () => {
    const open = panel.style.display !== 'none';
    panel.style.display = open ? 'none' : 'flex';
    if (open) return;
    try {
      const res = await fetch('/sidebar-tuner/state', { cache: 'no-store' }).then((r) => r.json());
      // 先扫容器再回填，否则已保存的 [data-slot="…"] 会落进「其它区域」输入框
      scanSlots();
      fill((res && res.config) || {});
      compatCheck();
      status.textContent = '';
    } catch (e) { status.textContent = '读取配置失败：' + e.message; }
  };
  railBtn.addEventListener('click', togglePanel);

  document.body.appendChild(panel);
  reportError({ at: new Date().toISOString(), stage: 'panel-mounted', sections: SECTIONS.map((s) => s.title) });

  /**
   * 兜底入口：8 秒内还没挂进 panelList，就在左下角浮一个固定按钮。
   * 宿主侧栏结构一变，入口就可能落空——但面板不该因此变得够不着。
   */
  setTimeout(() => {
    const nav = document.querySelector('[class*="_panelList"]');
    if (nav && railBtn.parentElement === nav) return;
    if (document.getElementById('dst-float-entry')) return;
    const float = el('div', {
      id: 'dst-float-entry',
      title: '侧栏设置（兜底入口：没能挂进图标列）',
      style: {
        position: 'fixed', left: '10px', bottom: '10px', width: '34px', height: '34px',
        borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', zIndex: '9998', boxSizing: 'border-box',
        background: 'var(--dsw-alias-bg-elevated, rgba(127,127,127,.18))',
        border: '1px solid var(--dsw-alias-separator, rgba(127,127,127,.35))',
        color: 'var(--dsw-alias-label-primary, inherit)',
      },
    });
    float.innerHTML = svgOf(ICON_NAME);
    float.addEventListener('click', togglePanel);
    document.body.appendChild(float);
    reportError({ at: new Date().toISOString(), stage: 'float-fallback', railAttached: false });
  }, 8000);

  // Esc 关闭；点击面板外部也关闭
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    // 先关浮层，再关面板：一次 Esc 只做一件事
    if (document.querySelector('[data-dst-font-pop]')) { closeFontPops(); return; }
    if (panel.style.display !== 'none') panel.style.display = 'none';
  });
  document.addEventListener('mousedown', (e) => {
    if (panel.style.display === 'none') return;
    if (panel.contains(e.target) || railBtn.contains(e.target)) return;
    closeFontPops();
    panel.style.display = 'none';
  });

  // 焦点自愈：窗口回到前台时向宿主要一次最新状态（Failsafe，不是轮询）
  window.addEventListener('focus', () => { void syncFromHost(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncFromHost();
  });

  // 观察器接管入口的重新挂载；不再有 1 秒轮询
  startObserver();
})();`;

/**
 * 轨道同步：把原生侧栏列宽读出来 ×缩放系数，回写 frame 的 grid-template-columns。
 *
 * 原生列宽是 <frame> 上的内联样式（`computeColumns()` 算出来写下的 `280px minmax(…px,1fr) …`），
 * 只给列内的内容做 zoom，轨道不会跟着变，内容只能顶出去。这里把第一段轨道读出来
 * 乘以系数再拼回去，写进 <html> 上的 --dst-frame-columns，由样式表覆盖：
 * 原生仍是唯一的宽度来源，拖分隔条、窗口缩放、折叠动画都照旧，我们只是跟着放大。
 *
 * - 只在缩放 ≠ 1 且读到「展开态」轨道（> 60px）时生效，折叠态不接管；
 * - 中间列至少留 400px（原生 CENTER_MIN），不够就夹住，不出横向滚动条；
 * - MutationObserver 盯 frame 的内联样式，rAF 合并成每帧最多一次，拖拽时不抖。
 */
/**
 * 缩放同步：把宿主写在三个地方的内联像素长度换算成「缩放后」的值。
 *
 * 参照社区主题 Nwflower/dsh-claude-style 的 page-scale-columns.ts：它们处理的是
 * 反方向（整页 zoom 后把宿主写的 px 除以系数换算成页面 px），但盯的正是同一个
 * 三件套——frame 的 grid-template-columns、侧栏列的 width、分隔条的 left。
 * 结论是：只改轨道不改分隔条，拖拽点必然错位；而用样式表 !important 顶掉内联，
 * 又会让宿主每次重写都失效。它们的做法是「宿主写完就换算」（style 变更即微任务），
 * 这里照抄这个模型：不写 !important，直接改写内联值。
 *
 * 附带一个防抖护身符：每个元素记一份 carry（宿主写的原值 / 我们写的值 / 当时的系数），
 * 自己写回的值被观测到时不重复换算，系数变了就从宿主原值重算。
 */
/**
 * 拖拽接管：缩放后让分隔条跟手 1:1 移动。
 *
 * 换算只解决「位置对齐」，不解决「手感」：原生把 pointermove 的 clientX 差值直接当
 * 宽度增量，而显示是「store × 系数」，于是指针移 100px、边界移 120px（1.2 倍时），
 * 松手才对齐。这里在捕获阶段接住拖拽期间的 pointermove / pointerup，把 clientX
 * 换算成「原点 + 位移 ÷ 系数」再合成一个新事件派发给分隔条，原生自己算出的增量就
 * 正好落在视觉位置上：指针动多少，边界动多少。原生的事件处理器、pointer capture、
 * 拖拽结束逻辑一行都不用改。
 */
const DRAG_SCRIPT = `(() => {
  if (window.__dstDragScale) return;
  const HANDLE = '[data-side="sidebar"]';
  let handle = null;
  let originX = 0;
  let pointerId = null;
  let busy = false;

  const scaleNow = () => {
    const n = Number(window.__dstZoom);
    return Number.isFinite(n) && n > 0 ? n : 1;
  };
  /** 指针的视觉位移换算成原生该看到的坐标：原点 + 位移 ÷ 系数。 */
  const convertX = (clientX, s) => originX + (clientX - originX) / s;

  const synth = (type, source, clientX) => {
    if (typeof PointerEvent !== 'function' || handle === null) return;
    const event = new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: clientX,
      clientY: source.clientY,
      pointerId: source.pointerId,
      pointerType: source.pointerType || 'mouse',
      isPrimary: source.isPrimary !== false,
      button: source.button || 0,
      buttons: source.buttons || 0,
    });
    handle.dispatchEvent(event);
  };

  const onDown = (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    const found = target.closest(HANDLE);
    if (found === null || scaleNow() === 1) return;
    handle = found;
    originX = event.clientX;
    pointerId = event.pointerId;
  };

  const owned = (event) => handle !== null && !busy
    && (pointerId === null || event.pointerId === undefined || event.pointerId === pointerId);

  const onMove = (event) => {
    if (!owned(event)) return;
    const s = scaleNow();
    if (s === 1) return;
    event.stopPropagation();
    if (typeof event.preventDefault === 'function') event.preventDefault();
    busy = true;
    try { synth('pointermove', event, convertX(event.clientX, s)); } finally { busy = false; }
  };

  const onUp = (event) => {
    if (!owned(event)) return;
    const s = scaleNow();
    const type = event.type === 'pointercancel' ? 'pointercancel' : 'pointerup';
    const clientX = s === 1 ? event.clientX : convertX(event.clientX, s);
    event.stopPropagation();
    if (typeof event.preventDefault === 'function') event.preventDefault();
    busy = true;
    try { synth(type, event, clientX); } finally { busy = false; }
    handle = null;
    pointerId = null;
  };

  document.addEventListener('pointerdown', onDown, true);
  document.addEventListener('pointermove', onMove, true);
  document.addEventListener('pointerup', onUp, true);
  document.addEventListener('pointercancel', onUp, true);
  window.__dstDragScale = true;
})();`;

const ZOOM_SCRIPT = `(() => {
  if (window.__dstFrameScale) return;
  const CARRY = 'data-dst-carry';
  const FRAME = '[class*="_frame"]';
  const HANDLE = '[data-side="sidebar"]';
  const COLUMN = '[class*="_sidebarCol"]';
  const COLLAPSED = '[data-sidebar-collapsed]';
  const PX = /^([0-9]+(?:\\.[0-9]+)?)px$/;
  const CENTER_MIN = 400;
  /** 宿主窄布局（768 以下）自己管抽屉/图标栏，不接管 */
  const NARROW = 768;
  const carried = new Map();

  const scaleNow = () => {
    const n = Number(window.__dstZoom);
    return Number.isFinite(n) && n > 0 ? n : 1;
  };
  const px = (value, s) => {
    const m = PX.exec(String(value == null ? '' : value).trim());
    return m === null ? null : Math.round(Number(m[1]) * s) + 'px';
  };
  const columns = (value, s) => {
    const text = String(value == null ? '' : value);
    const first = text.split(' ', 1)[0] || '';
    const scaled = px(first, s);
    return scaled === null ? null : scaled + text.slice(first.length);
  };

  const readCarry = (el, prop) => {
    let raw;
    try { raw = JSON.parse(el.getAttribute(CARRY) || 'null'); } catch (e) { raw = null; }
    return raw && raw.prop === prop ? raw : null;
  };
  const writeCarry = (el, record) => {
    try { el.setAttribute(CARRY, JSON.stringify(record)); } catch (e) { /* 属性写不进去就退化成每次重算 */ }
  };
  const dropCarry = (el) => {
    try { el.removeAttribute(CARRY); } catch (e) { /* ignore */ }
  };
  /**
   * 把宿主写下的值还原回去，并忘掉这条记录。
   *
   * 只在「当前内联值还是我们最后写下的那个」时才写回：宿主可能已经自己改过它
   * （折叠把轨道写成 0px、拖拽换了宽度、窗口变化重算了列），这时把旧值写回去
   * 等于拿缩放前的宽高盖掉宿主的新布局——折叠后那一大片空白就是这么来的。
   */
  const restore = (el, prop) => {
    const seen = readCarry(el, prop);
    if (seen === null) return;
    const current = String(el.style[prop] == null ? '' : el.style[prop]);
    if (current === seen.to) {
      try { el.style[prop] = seen.from; } catch (e) { /* ignore */ }
    }
    dropCarry(el);
  };

  /** 换算一个元素上的一个属性；返回是否改写了。 */
  const convert = (el, prop, convertFn, s) => {
    if (!(s !== 1)) { restore(el, prop); return false; }
    // 读、写都用驼峰属性名：getPropertyValue 要的是带连字符的名字，
    // 传 'gridTemplateColumns' 会永远拿到空串。
    const value = String(el.style[prop] == null ? '' : el.style[prop]);
    if (value === '') { restore(el, prop); return false; }
    const seen = readCarry(el, prop);
    // 我们自己写回的值又触发了观察器：同系数下什么都不做，换了系数才从宿主原值重算
    if (seen !== null && value === seen.to) {
      if (seen.scale === s) return false;
      const again = convertFn(seen.from, s);
      if (again === null) { restore(el, prop); return false; }
      writeCarry(el, { prop: prop, from: seen.from, to: again, scale: s });
      el.style[prop] = again;
      return true;
    }
    if (seen !== null && value === seen.from) {
      const again = convertFn(seen.from, s);
      if (again === null) return false;
      writeCarry(el, { prop: prop, from: seen.from, to: again, scale: s });
      el.style[prop] = again;
      return true;
    }
    const next = convertFn(value, s);
    if (next === null) return false;
    writeCarry(el, { prop: prop, from: value, to: next, scale: s });
    el.style[prop] = next;
    return true;
  };

  /**
   * frame 的宽度。拖拽期间读的是上一次非拖拽时记下的值。
   *
   * 拖拽时宿主每帧改内联 grid-template-columns，我们的观察器每帧结算一次；
   * 如果每次都 getBoundingClientRect，就等于每帧一次强制同步布局，正好压在
   * 拖拽路径上。而 frame 的宽度在拖拽期间并不变（变的是轨道），所以缓存值
   * 与实时读到的值相等，判定结果完全一样。非拖拽路径仍然实时读，行为不变。
   */
  let frameWidth = 0;
  const widthOf = (frame) => {
    const dragging = frame.hasAttribute('data-dragging');
    if (dragging && frameWidth > 0) return frameWidth;
    frameWidth = frame.getBoundingClientRect ? frame.getBoundingClientRect().width : 0;
    return frameWidth;
  };

  /** 现在该不该接管：系数 ≠ 1、窗口够宽、不在折叠/抽屉态。 */
  const gate = (frame, s) => {
    if (!(s !== 1) || !frame) return false;
    if (frame.hasAttribute('data-sidebar-drawer')) return false;
    if (frame.hasAttribute('data-sidebar-collapsed')) return false;
    const width = widthOf(frame);
    if (width > 0) {
      const native = firstTrack(frame);
      if (native !== null && Math.floor(width - CENTER_MIN) < native) return false;
    }
    return true;
  };
  const firstTrack = (frame) => {
    const published = parseFloat(frame.style.getPropertyValue('--dsh-windows-sidebar-width') || '');
    if (Number.isFinite(published)) return published;
    const first = (frame.style.gridTemplateColumns || '').split(' ', 1)[0] || '';
    const m = PX.exec(first);
    return m === null ? null : Number(m[1]);
  };

  /** 一次结算被动画挡下时的补跑定时器。 */
  let retry = 0;

  /** 对页面上现存的 frame / 分隔条 / 侧栏列做一轮换算（或还原）。 */
  const settle = () => {
    const s = scaleNow();
    const frame = document.querySelector(FRAME);
    // 开合侧栏时原生给 frame 打 data-animating，轨道由 CSS 过渡接管；
    // 这段时间我们写内联 grid-template-columns 会和过渡互相追，表现是列宽跳一下。
    // 动画期间只排队，等它结束后补跑一次。
    if (frame !== null && frame.hasAttribute('data-animating')) {
      if (retry === 0) {
        retry = setTimeout(() => { retry = 0; settle(); }, 420);
      }
      return;
    }
    if (retry !== 0) { clearTimeout(retry); retry = 0; }
    const on = gate(frame, s);
    const frames = frame ? [frame] : [];
    const handles = Array.prototype.slice.call(document.querySelectorAll(HANDLE));
    const columnsEls = Array.prototype.slice.call(document.querySelectorAll(COLUMN));
    for (const el of frames) convert(el, 'gridTemplateColumns', columns, on ? s : 1);
    for (const el of handles) convert(el, 'left', px, on ? s : 1);
    for (const el of columnsEls) convert(el, 'width', px, on ? s : 1);
  };

  let queued = false;
  const schedule = () => {
    // style 变更走微任务，赶在绘制前换算，拖拽时不会有一帧的错位
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; settle(); });
  };

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      const target = record.target;
      if (!(target instanceof Element)) continue;
      if (target.matches(FRAME) || target.matches(HANDLE) || target.matches(COLUMN)) { schedule(); return; }
    }
  });
  if (typeof MutationObserver === 'function') {
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-sidebar-collapsed', 'data-sidebar-drawer'], subtree: true });
  }
  window.__dstZoomSync = settle;
  window.addEventListener('resize', schedule);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') schedule();
  });
  // 列/分隔条是宿主挂载后才出现的，前几秒补几次
  settle();
  let tries = 0;
  const tick = () => {
    settle();
    tries += 1;
    if (tries < 12) setTimeout(tick, 400);
  };
  setTimeout(tick, 400);
})();`;

export function apply(ctx, config) {
  const merged = { ...DEFAULTS, ...(config || {}), ...readOverride() };
  const css = buildCss(merged);
  const home = resolveHome(ctx);
  const debugOn = merged.debugDump === true;

  /**
   * 开关在页面里落到 <html> 的特性属性上，切换即生效。
   * push / tip 不再单独配置：折叠栏打开就推挤内容，并排布局打开就显示悬停名称，
   * 少两个「配了也不知道干嘛」的选项。
   */
  const flagScript = `(() => {
  const d = document.documentElement;
  window.__dstSetFlag = function (key, on) {
    if (on) d.setAttribute('data-dst-' + key, '1');
    else d.removeAttribute('data-dst-' + key);
  };
  __dstSetFlag('compact', ${merged.compactLayout !== false});
  __dstSetFlag('rail', ${merged.collapsedRail !== false});
  __dstSetFlag('push', ${merged.collapsedRail !== false});
  __dstSetFlag('tip', ${merged.compactLayout !== false});
  // 缩放系数交给轨道同步脚本；改配置后由面板重新赋值并触发一次同步
  window.__dstZoom = ${Number(merged.listScale) || 1};
})();`;

  // 用最新配置重建并落盘 live.css（热加载路由与页面 link 都读它）
  try {
    fs.writeFileSync(LIVE_PATH, css, 'utf8');
  } catch { /* 写不了就退回内联样式 */ }

  // ── 主通道：样式 + 热加载 link + 设置面板 ─────────────────────────
  try {
    ctx.on('webserver/index-inject', (table) => {
      if (!Array.isArray(table)) return;
      if (css.trim()) {
        table.push({ kind: 'style', text: css });
        table.push({
          kind: 'html',
          placement: 'head',
          html: '<link rel="stylesheet" href="/sidebar-tuner/tuner.css">',
        });
      }
      // 开关属性必须在 head 里先落地，避免首帧闪一下未生效的布局。
      // 它是极小的一段，内联足够；同时充当「内联脚本能否执行」的探针。
      table.push({ kind: 'script', placement: 'head', text: flagScript });
      table.push({
        kind: 'script',
        placement: 'head',
        text: `try{fetch('/sidebar-tuner/probe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({at:new Date().toISOString(),stage:'canary',inline:true})}).catch(function(){})}catch(e){}`,
      });
      // 面板脚本与悬停脚本都内联下发，不再挂在 /sidebar-tuner/*.js 路由上。
      //
      // 原因：dsh-unlag 重建页面前会回读「页面启动清单里的每个 script 地址」，
      // 任何一个答 404 就拒绝重建。插件的路由是随插件实例注册的，unlag 换代码
      // 的那一瞬间路由正好不在，于是 /sidebar-tuner/ui.js 答 404，日志里
      // 「rebuild held back: applied then blocked then script」，按钮按了没反应。
      // 内联之后启动清单里只有宿主自己的脚本，unlag 不再被本插件挡住。
      //
      // 代价：内联文本里出现 `</script` 会截断页面——scripts/check-plugin.mjs 对
      // 下发文本有这条断言（`不含 </script`），改脚本体时它会先报错。
      if (merged.settingsUi !== false) {
        table.push({ kind: 'script', placement: 'body', text: UI_SCRIPT });
      }
      // 悬停提示是独立的一小段脚本：只在并排布局里显示（折叠态交给原生 Tooltip），
      // 是否显示由 <html data-dst-compact> / <html data-dst-rail> 决定，所以总是下发。
      table.push({ kind: 'script', placement: 'body', text: TIP_SCRIPT });
      // 计费卡折叠箭头：独立小脚本，跟随宿主 DOM 补挂，所以总是下发。
      table.push({ kind: 'script', placement: 'body', text: FOOT_SCRIPT });
      // 轨道同步：缩放时按原生列宽放大轨道（scale = 1 时脚本自己什么都不做）
      table.push({ kind: 'script', placement: 'body', text: ZOOM_SCRIPT });
      // 拖拽接管：缩放后让分隔条跟手 1:1（scale = 1 时不介入）
      table.push({ kind: 'script', placement: 'body', text: DRAG_SCRIPT });
      if (debugOn) {
        table.push({ kind: 'script', placement: 'body', text: DEBUG_DUMP_SCRIPT });
      }
    });
  } catch (error) {
    console.warn('[dsh-sidebar-tuner] index 注入订阅失败：', error?.message || error);
  }

  // ── 路由 ──────────────────────────────────────────────────────────
  try {
    ctx.inject(['webServer'], (host) => {
      const webServer = host.get('webServer');
      if (!webServer || typeof webServer.register !== 'function') return;

      host.effect(() => webServer.register({
        kind: 'exact',
        path: '/sidebar-tuner/tuner.css',
        // 0.3.0 起路由默认 auth: 'required'，而 <link> 与页面 fetch 不带令牌；本插件路由仍只放行回环地址。
        auth: 'anonymous',
        handler: async (_request, response) => {
          // 优先读插件目录下的 live.css：改完只需要刷新页面即可验证
          let body = css;
          try {
            if (fs.existsSync(LIVE_PATH)) body = fs.readFileSync(LIVE_PATH, 'utf8');
          } catch { /* 读不到就用启动时生成的值 */ }
          response.writeHead(200, {
            'content-type': 'text/css; charset=utf-8',
            'cache-control': 'no-store',
          });
          response.end(body);
        },
      }, 'dsh-sidebar-tuner live stylesheet'));

      // 宿版本不再自报：页面直接读 __DSH_BOOT__.release（clientModules 发布的那份），
      // 这也是 DSH 自己的「当前版本」和「服务版本变化」对话框用的同一份数据。
      // 之前这里还有 /sidebar-tuner/version + asar 探测 + npm_package_version 兜底，
      // 既和原生重复，又会在 npm 下把插件自己的版本当成宿主版本报出去。

      host.effect(() => webServer.register({
        kind: 'exact',
        path: '/sidebar-tuner/state',
        auth: 'anonymous',
        handler: async (request, response) => {
          const reply = (code, payload) => {
            response.writeHead(code, {
              'content-type': 'application/json; charset=utf-8',
              'cache-control': 'no-store',
            });
            response.end(JSON.stringify(payload));
          };
          if (!isLoopback(request?.socket?.remoteAddress)) return reply(403, { ok: false, error: 'loopback only' });

          const current = { ...DEFAULTS, ...(config || {}), ...readOverride() };
          if (request.method === 'GET') return reply(200, { ok: true, config: current });
          if (request.method !== 'POST') return reply(405, { ok: false, error: 'GET or POST only' });

          const chunks = [];
          for await (const chunk of request) chunks.push(chunk);
          let body;
          try {
            body = JSON.parse(Buffer.concat(chunks).toString('utf8').slice(0, 32 * 1024));
          } catch {
            return reply(400, { ok: false, error: 'bad json' });
          }

          try {
            if (body && body.__reset === true) {
              if (fs.existsSync(OVERRIDE_PATH)) fs.rmSync(OVERRIDE_PATH);
              const next = { ...DEFAULTS, ...(config || {}) };
              const nextCss = buildCss(next);
              fs.writeFileSync(LIVE_PATH, nextCss, 'utf8');
              return reply(200, { ok: true, config: next, css: nextCss });
            }
            const patch = {};
            for (const key of Object.keys(DEFAULTS)) {
              if (key in body) patch[key] = body[key];
            }
            // 归一化：面板之外也能 POST（例如脚本），所以按 DEFAULTS 的类型收一遍，
            // 免得把错误类型写进 override.json，让下次读数崩在奇怪的地方。
            const normalized = {};
            for (const [key, value] of Object.entries(patch)) {
              const template = DEFAULTS[key];
              if (Array.isArray(template)) {
                normalized[key] = Array.isArray(value)
                  ? value.map((item) => String(item).slice(0, 200)).slice(0, 40)
                  : [];
              } else if (typeof template === 'number') {
                const number = Number(value);
                normalized[key] = Number.isFinite(number) ? number : template;
              } else if (typeof template === 'boolean') {
                normalized[key] = value === true || value === 'true' || value === 1;
              } else {
                normalized[key] = String(value ?? '').slice(0, 400);
              }
            }
            const saved = writeOverride(normalized);
            const next = { ...DEFAULTS, ...(config || {}), ...saved };
            const nextCss = buildCss(next);
            fs.writeFileSync(LIVE_PATH, nextCss, 'utf8');
            return reply(200, { ok: true, config: next, css: nextCss });
          } catch (error) {
            return reply(500, { ok: false, error: String(error?.message || error) });
          }
        },
      }, 'dsh-sidebar-tuner settings state'));

      /**
       * 面板脚本与悬停脚本已改为内联下发（见上面 index-inject 里的注释）：
       * 挂在插件路由上会被 dsh-unlag 的启动清单检查当成缺插件，重建被拦。
       * 内联的代价由 scripts/check-plugin.mjs 兜住（下发文本不得含 `</script`、
       * 必须能 new Function 解析）。
       */

      /**
       * 本机字体清单：面板的字体选择器靠它列出整台机器的字体，
       * 不再局限于代码里写死的那十几个预设。
       */
      host.effect(() => webServer.register({
        kind: 'exact',
        path: '/sidebar-tuner/fonts',
        auth: 'anonymous',
        handler: async (request, response) => {
          if (!isLoopback(request?.socket?.remoteAddress)) {
            response.writeHead(403, { 'content-type': 'application/json; charset=utf-8' });
            response.end(JSON.stringify({ ok: false, error: 'loopback only', count: 0, fonts: [] }));
            return;
          }
          // ?refresh=1 强制重新枚举（刚装完字体时用得上）
          const force = /[?&]refresh=1\b/.test(String(request?.url || ''));
          let fonts = [];
          let cached = false;
          let stale = false;
          let error = '';
          try {
            const result = await systemFontsCached({ force });
            fonts = result.fonts;
            cached = result.cached;
            stale = result.stale;
          } catch (reason) {
            error = String(reason?.message || reason);
          }
          response.writeHead(200, {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
          });
          response.end(JSON.stringify({
            ok: !error, platform: process.platform, count: fonts.length,
            fonts, cached, stale, error,
          }));
        },
      }, 'dsh-sidebar-tuner fonts'));

      host.effect(() => webServer.register({
        kind: 'exact',
        path: '/sidebar-tuner/probe',
        auth: 'anonymous',
        handler: async (request, response) => {
          const reply = (code, payload) => {
            response.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
            response.end(JSON.stringify(payload));
          };
          if (!isLoopback(request?.socket?.remoteAddress)) return reply(403, { ok: false, error: 'loopback only' });
          if (request.method !== 'POST') return reply(405, { ok: false, error: 'POST only' });
          const chunks = [];
          for await (const chunk of request) chunks.push(chunk);
          try {
            writeProbe(home, JSON.parse(Buffer.concat(chunks).toString('utf8').slice(0, 64 * 1024)));
          } catch (error) {
            return reply(400, { ok: false, error: String(error?.message || error) });
          }
          return reply(200, { ok: true });
        },
      }, 'dsh-sidebar-tuner diagnostic probe'));
    });
  } catch (error) {
    console.warn('[dsh-sidebar-tuner] 路由注册失败：', error?.message || error);
  }
}

/**
 * Icon-rail hover tips.
 *
 * In the two-column layout (and in the folded rail) the sidebar hides every
 * entry's label with `display:none`, leaving bare icons. This script reads the
 * hidden label back out of the DOM and paints it as its own floating bubble, so
 * the name shows on hover without touching the host's React tree.
 *
 * Delegated on `_panelList`, so a re-render of the entries does not unbind it.
 * The bubble node is `#dst-tip`; its look lives in css.js so live.css can tune
 * it without a reload. Must not contain the literal `</script`.
 */
const TIP_SCRIPT = `(() => {
  if (window.__dstTip) return;
  window.__dstTip = true;

  const TIP_ID = 'dst-tip';
  const RAIL = '[class*="_panelList"]';
  const TITLE = '[class*="_panelTitle"]';
  const FLAG = 'data-dst-tip';
  const BOUND = '__dstTipBound';

  let tip = null;
  let titleHost = null;
  let titleText = '';

  // 「当前是否真的折叠」看 frame 上的 data-sidebar-collapsed（只在折叠时存在）；
  // html 上的 rail 开关（「折叠时保留图标栏」）默认开着，不能拿它判断状态。
  const foldedNow = () => Boolean(document.querySelector('[data-sidebar-collapsed]'));

  const ensureTip = () => {
    if (tip && tip.isConnected) return tip;
    tip = document.getElementById(TIP_ID);
    if (!tip) {
      tip = document.createElement('div');
      tip.id = TIP_ID;
      tip.setAttribute('role', 'presentation');
      document.body.appendChild(tip);
    }
    return tip;
  };

  const restoreTitle = () => {
    if (!titleHost) return;
    try { titleHost.setAttribute('title', titleText); } catch (e) {}
    titleHost = null;
    titleText = '';
  };

  const hide = () => {
    restoreTitle();
    if (tip) tip.removeAttribute('data-show');
  };

  const squeeze = (value) => String(value || '').replace(/\\s+/g, ' ').trim();

  const labelOf = (node) => {
    const own2 = squeeze(node.getAttribute('data-dst-label'));
    if (own2) return own2;
    const titleEl = node.querySelector(TITLE);
    const fromTitle = titleEl ? squeeze(titleEl.textContent) : '';
    if (fromTitle) return fromTitle;
    const own = squeeze(node.getAttribute('aria-label') || node.getAttribute('title'));
    if (own) return own;
    const inner = node.querySelector('[aria-label], [title]');
    if (inner) return squeeze(inner.getAttribute('aria-label') || inner.getAttribute('title'));
    return '';
  };

  const isVisible = (node) => {
    if (!node) return false;
    const cs = getComputedStyle(node);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    return node.getClientRects().length > 0;
  };

  const show = (item) => {
    if (!document.documentElement.hasAttribute(FLAG)) return hide();
    // 折叠态由 DSH 自带的图标提示接管（原生 Tooltip，500ms），这里不再叠一层；
    // 只有并排布局（图标列 + 会话列）里原生不弹提示，才用自绘气泡。
    if (foldedNow()) return hide();
    // 名称本来就在屏幕上（非并排布局）时不再弹一次
    if (isVisible(item.querySelector(TITLE))) return hide();
    const text = labelOf(item);
    if (!text) return hide();

    const node = ensureTip();
    if (node.textContent !== text) node.textContent = text;
    node.setAttribute('data-show', '1');

    const box = item.getBoundingClientRect();
    const w = node.offsetWidth;
    const h = node.offsetHeight;
    let left = box.right + 10;
    if (left + w > innerWidth - 8) left = box.left - w - 10;
    if (left < 8) left = Math.min(Math.max(8, innerWidth - w - 8), box.left);
    let top = box.top + box.height / 2 - h / 2;
    top = Math.max(8, Math.min(innerHeight - h - 8, top));
    node.style.left = Math.round(Math.max(8, left)) + 'px';
    node.style.top = Math.round(top) + 'px';

    // 原生 title 会延迟弹出，和自绘气泡打架；悬停期间先摘掉，移开再装回
    if (!titleHost) {
      const holder = item.hasAttribute('title') ? item : item.querySelector('[title]');
      if (holder) {
        titleHost = holder;
        titleText = holder.getAttribute('title') || '';
        holder.removeAttribute('title');
      }
    }
  };

  const bind = () => {
    const rail = document.querySelector(RAIL);
    if (!rail || rail[BOUND]) return;
    rail[BOUND] = true;
    rail.addEventListener('mouseover', (event) => {
      const target = event.target;
      if (!target || !target.tagName) return;
      let node = target;
      while (node && node.parentElement && node.parentElement !== rail) node = node.parentElement;
      if (!node || node.parentElement !== rail) return;
      if (node.id === TIP_ID) return;
      show(node);
    });
    rail.addEventListener('mouseleave', hide);
    rail.addEventListener('mouseout', (event) => {
      if (!event.relatedTarget) hide();
    });
  };

  bind();
  setInterval(() => {
    bind();
    if (tip && tip.getAttribute('data-show')
      && (!document.documentElement.hasAttribute(FLAG) || foldedNow())) hide();
  }, 1000);
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
})();`;

/**
 * 计费卡折叠箭头。
 *
 * 在侧栏 _footArea 顶部（footerActions 之前）插一个 #dst-foot-toggle 小箭头；
 * 折叠后只隐藏 footerActions（sidebar.footer.action 插槽里的计费/配额等卡片），
 * settingsArea（头像/设置入口）保留。折叠状态挂在 <html data-dst-foot-folded>，
 * 样式在 css.js；状态存 localStorage，刷新后保持。宿主重渲染后靠
 * MutationObserver 把箭头补挂回去。必须幂等：不能重复插第二个。
 */
const FOOT_SCRIPT = `(() => {
  if (window.__dstFoot) return;
  window.__dstFoot = true;

  const ATTR = 'data-dst-foot-folded';
  const KEY = 'dst-foot-folded';
  const BTN_ID = 'dst-foot-toggle';
  const CHEVRON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

  const stored = () => {
    try { return window.localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  };
  const isFolded = () => document.documentElement.hasAttribute(ATTR);
  const paint = () => {
    const on = isFolded();
    const btn = document.getElementById(BTN_ID);
    if (!btn) return;
    btn.setAttribute('aria-expanded', on ? 'false' : 'true');
    btn.setAttribute('aria-label', on ? '展开计费卡片' : '折叠计费卡片');
  };
  const setFolded = (on) => {
    if (on) document.documentElement.setAttribute(ATTR, '1');
    else document.documentElement.removeAttribute(ATTR);
    try { window.localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
    paint();
  };

  let btn = null;
  const makeBtn = () => {
    const b = document.createElement('button');
    b.id = BTN_ID;
    b.type = 'button';
    b.innerHTML = CHEVRON;
    b.addEventListener('click', () => { setFolded(!isFolded()); });
    return b;
  };

  const ensure = () => {
    const foot = document.querySelector('[class*="_footArea"]');
    if (!foot) return;
    let actions = null;
    for (let i = 0; i < foot.children.length; i++) {
      const child = foot.children[i];
      if (String(child.className || '').indexOf('_footerActions') >= 0) { actions = child; break; }
    }
    // 没有 footer.action 插件（计费卡）时不显示箭头
    if (!actions) return;
    if (!btn || !btn.isConnected) btn = makeBtn();
    if (btn.parentElement !== foot || btn.nextElementSibling !== actions) foot.insertBefore(btn, actions);
    paint();
  };

  if (stored()) document.documentElement.setAttribute(ATTR, '1');
  ensure();

  let scheduled = false;
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    const run = () => { scheduled = false; ensure(); };
    if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(run);
    else setTimeout(run, 16);
  };
  try {
    const observer = new MutationObserver(schedule);
    if (document.body) observer.observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
  // 兜底：观察器启动前 DOM 已经就绪、或有些重渲染不产生 childList 变化时
  setInterval(schedule, 1500);
})();`;

const DEBUG_DUMP_SCRIPT = `(() => {
  const send = (payload) => {
    try {
      fetch('/sidebar-tuner/probe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } catch {}
  };
  const round = (n) => Math.round(n);
  const colEl = () => document.querySelector('[class*="_sidebarCol"]');
  const colWidth = () => {
    const el = colEl();
    return el ? round(el.getBoundingClientRect().width) : -1;
  };
  const state = () => (colWidth() >= 0 && colWidth() < 120 ? 'collapsed' : 'expanded');
  const collect = () => {
    const col = colEl();
    const frame = document.querySelector('[class*="_frame"]');
    const out = {
      viewport: { w: innerWidth, h: innerHeight },
      colWidth: colWidth(),
      state: state(),
      attrCollapsed: !!document.querySelector('[data-sidebar-collapsed]'),
      frameAttrs: frame ? [...frame.attributes].map((a) => a.name + '=' + a.value).join(' ') : '',
      nodes: [],
    };
    if (!col) return out;
    let count = 0;
    const walk = (el, depth) => {
      if (!el || depth > 6 || count > 140) return;
      for (const child of el.children) {
        if (count++ > 140) return;
        const cs = getComputedStyle(child);
        const r = child.getBoundingClientRect();
        out.nodes.push({
          d: depth,
          tag: child.tagName.toLowerCase(),
          cls: String(child.className || '').slice(0, 100),
          slot: child.getAttribute('data-slot') || '',
          disp: cs.display, pos: cs.position, ovf: cs.overflow,
          w: round(r.width), h: round(r.height), x: round(r.left), y: round(r.top),
          text: (child.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 30),
        });
        walk(child, depth + 1);
      }
    };
    walk(col, 0);
    return out;
  };
  let lastState = null;
  let lastFull = 0;
  let ended = 0;
  const t0 = Date.now();
  const timer = setInterval(() => {
    if (Date.now() - t0 > 600000 || ++ended > 400) { clearInterval(timer); return; }
    const s = state();
    const now = Date.now();
    if (s !== lastState) { lastState = s; send({ debug: 'state-change:' + s, ...collect() }); lastFull = now; return; }
    if (now - lastFull > 20000) { send({ debug: 'heartbeat', ...collect() }); lastFull = now; }
  }, 1500);
})();`;
