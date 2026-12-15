/**
 * 插件自检：能抓住 `node --check` 抓不到的一类错误。
 *
 * 背景：注入到页面的脚本住在模板字符串里。如果那段代码的注释里出现一个反引号，
 * 模板字符串会提前结束，文件依然「语法正确」，但导出会变成一个字符串常量，
 * 宿主加载直接抛 TypeError —— 表现是插件静默消失（没有 CSS、没有入口按钮）。
 *
 * 用法：node scripts/check-plugin.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, 'index.js'), 'utf8');

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed += 1;
  console.log(`  ${ok ? '✓' : '✗'} ${name}${detail ? '  ' + detail : ''}`);
};

console.log('== 模块能否被宿主 import ==');
let mod;
try {
  mod = await import('file:///' + path.join(root, 'index.js').replace(/\\/g, '/'));
  check('index.js 可载入', true);
  check('导出 apply', typeof mod.apply === 'function');
} catch (error) {
  check('index.js 可载入', false, String(error && error.message ? error.message : error).split('\n')[0]);
}

console.log('\n== 注入脚本完整性 ==');
const OPEN = 'const UI_SCRIPT = `';
const open = source.indexOf(OPEN);
check('找到 UI_SCRIPT 起点', open >= 0);
if (open >= 0) {
  const bodyStart = open + OPEN.length;
  // 结束标记必须是「反引号 + 分号 + 换行」，中间的孤立反引号一律视为事故
  const close = source.indexOf('`;', bodyStart);
  check('找到 UI_SCRIPT 终点', close > 0);
  if (close > 0) {
    const body = source.slice(bodyStart, close);
    const stray = body.split('`').length - 1;
    check('脚本体内无反引号', stray === 0, stray > 0 ? `发现 ${stray} 个` : '');
    check('脚本体长度合理', body.length > 20000, body.length + ' 字节');
    // 语法只在「下发文本」上校验：源码里还有 ${'$'}{…} 插值，直接 new Function 一定是语法错误。
    // 下发文本的解析断言在下面「注入内容」一节（下发脚本可解析）。
  }
}

console.log('\n== 宿主下发文本（关键：不是源码原文）==');
{
  const { collectPayload } = await import('./lib/payload.mjs');
  const payload = await collectPayload();
  check('拿到下发的面板脚本', payload.uiScript.length > 1000, payload.uiScript.length + ' 字节');
  let parseOk = true;
  try { new Function(payload.uiScript); } catch (error) { parseOk = false; check('下发脚本可解析', false, String(error.message).split('\n')[0]); }
  if (parseOk) check('下发脚本可解析', true);
  check('下发脚本不含 </script', !payload.uiScript.includes('</script'));
  check('下发脚本不含孤零零的反引号', (payload.uiScript.split('`').length - 1) === 0);
  // 模板字符串里的 \n 与 \s 被宿主提前解释过，这里直接看有没有断行残骸
  check('下发脚本无字符串内换行（\\n 未双重转义）', !/'\s*[\u4e00-\u9fa5][^']*\n/.test(payload.uiScript));
  let inlineOk = true;
  for (const text of payload.inlineScripts) {
    try { new Function(text); } catch (error) { inlineOk = false; check('内联脚本可解析', false, String(error.message).split('\n')[0]); break; }
  }
  if (inlineOk) check('内联脚本可解析', true, payload.inlineScripts.length + ' 段');
  check('开关脚本含 canary 探针', payload.inlineScripts.some((text) => text.includes("stage:'canary'")));
  // 重复原生设置的那几个控件必须真的从面板里消失，只留直达原生设置的入口
  const droppedControls = ['终端字号 px', '代码字号 px', '跟随代码字体', '字号 px（0=跟随）'];
  const leftControls = droppedControls.filter((text) => payload.uiScript.includes(text));
  check('面板不再摆重复原生的控件', leftControls.length === 0, leftControls.join(', '));
  const pickers = (payload.uiScript.match(/buildFontPicker\(/g) || []).length;
  check('字体选择器只剩侧栏两处', pickers === 2, String(pickers));
  check('面板不再摆「打开 DSH 设置」按钮', !payload.uiScript.includes('打开 DSH 设置'));
  check('面板不再去找原生设置触发器', !payload.uiScript.includes('aria-haspopup') && !payload.uiScript.includes('data-shortcut-modal'));
  // 折叠态由原生 Tooltip 负责，自绘气泡只在并排布局里出现。
  // 判据必须是真实的折叠状态 data-sidebar-collapsed；data-dst-rail 是「折叠时保留图标栏」
  // 这个功能开关（默认开），拿它判断状态会把气泡永久隐藏。
  check('悬停气泡让位给原生折叠提示', payload.tipScript.includes('data-sidebar-collapsed') && !payload.tipScript.includes('data-dst-rail'));
  // 计费卡折叠箭头：独立的 FOOT_SCRIPT + CSS 规则都要下发
  check('下发了计费卡折叠脚本', payload.inlineScripts.some((text) => text.includes('__dstFoot')));
  // 缩放要与原生轨道一起放大：下发轨道同步脚本 + CSS 里有对应覆盖规则
  check('下发了缩放换算脚本', payload.inlineScripts.some((text) => text.includes('data-dst-carry')));
  check('下发了拖拽接管脚本', payload.inlineScripts.some((text) => text.includes('__dstDragScale')));
  const cssMod = await import('file:///' + path.join(root, 'css.js').replace(/\\/g, '/'));
  const cssZoom = cssMod.buildCss({ ...cssMod.DEFAULTS, panelScale: 1.2, listScale: 1.2 });
  check('缩放时内容仍按系数 zoom', cssZoom.includes('[class*="_sidebarCol"] > *{zoom:1.2 !important}'));
  check('悬停气泡使用原生 tooltip 变量', cssZoom.includes('--dsw-alias-tooltip-bg') && cssZoom.includes('--dsw-alias-tooltip-label'));
  check('折叠箭头样式随配置下发', cssZoom.includes('data-dst-foot-folded') && cssZoom.includes('#dst-foot-toggle'));
  // 轨道与分隔条改为内联就地换算，CSS 不再用 !important 顶宿主的布局值
  check('CSS 不再 !important 覆盖 frame 轨道', !cssZoom.includes('grid-template-columns:var(--dst-frame-columns)'));
  check('CSS 不再 !important 覆盖分隔条', !cssZoom.includes('left:var(--dst-handle-left)'));
  check('缩放不再靠 overflow:visible 遮溢出', !/^\[class\*="_sidebarCol"\]\{overflow:visible/m.test(cssZoom));
  const cssNoZoom = cssMod.buildCss({ ...cssMod.DEFAULTS });
  check('缩放为 1 时完全不碰内容尺寸', !cssNoZoom.includes('zoom:'));
  // 折叠态：只推图标栏，不再自绘一条 panel 宽的会话列（推了就留空白，不推就盖内容）
  const cssRail = cssMod.buildCss({ ...cssMod.DEFAULTS, collapsedRail: true, railWidth: 40, panelWidth: 232 });
  check('折叠态只推图标栏', /margin-left:40px !important/.test(cssRail));
  // 0.3.0：面板列表顶部不能再留 42px 搜索位（未折叠时会顶出一条空白带）
  const cssFlat = cssMod.buildCss({ ...cssMod.DEFAULTS, compactLayout: false, collapsedRail: true });
  check('非并排布局面板列表顶不空出搜索位', !/padding-top:42px/.test(cssFlat));
  check('折叠态不再自绘会话列（不浮层，只收成图标格）', !/\[class\*="_newSessionRow"\][^{]*\{[^}]*position:\s*fixed/.test(cssRail));
  // 0.3.0：行尾槽/新文案容器/品牌行都要在图标列里按掉，否则图标被挤偏
  check('折叠态按掉行尾槽与品牌行', cssRail.includes('_panelTrailing') && cssRail.includes('_brandIdentity'));
  check('折叠态按掉新文案容器', cssRail.includes('_newSessionLabelMask'));
  // 0.3.0 的 Windows 折叠态把新建会话固定到标题栏（28×28），插件不再压它的尺寸
  check('折叠态不改新建会话宽高', !/\[class\*="_newSession"\][^{]*\{[^}]*width:/.test(cssRail));
  // 折叠态只拆容纳块，保留 scrollArea 的 overflow/高度给 scroll-handoff 量
  check('折叠态保留 scrollArea 的滚动度量', !/\[class\*="_scrollArea"\][^{]*\{[^}]*(overflow:visible|height:auto)/.test(cssRail));
  const cssCompact = cssMod.buildCss({ ...cssMod.DEFAULTS, compactLayout: true });
  check('并排布局按掉行尾槽', cssCompact.includes('[class*="_panelTrailing"]{display:none !important}'));
}

try {
  const css = await import('file:///' + path.join(root, 'css.js').replace(/\\/g, '/'));
  const keys = Object.keys(css.DEFAULTS);
  check('css.js 导出 DEFAULTS/buildCss', Boolean(css.DEFAULTS) && typeof css.buildCss === 'function');
  check('默认配置可生成 CSS', css.buildCss({ ...css.DEFAULTS }).length > 100);
  check('默认配置不产生字距规则', !/letter-spacing:\s*-/.test(css.buildCss({ ...css.DEFAULTS })));
  check('字距可生成', /letter-spacing:-0\.011em/.test(css.buildCss({ ...css.DEFAULTS, letterSpacing: -0.011 })));
  const cssText = css.buildCss({ ...css.DEFAULTS, contentLineHeight: 1.6, contentFontSize: 18, contentCodeFont: 'X', terminalFontSize: 16, terminalFontFamily: 'Y' });
  // 字体族/字号/代码字号/终端字体字号归原生设置：插件不再写这些变量
  const nativeVars = ['--dsh-content-font-size', '--dsh-code-font-size', '--dsh-font-family-code', '--dsw-font-family:', '--dst-terminal-font'];
  const leaked = nativeVars.filter((name) => cssText.includes(name));
  check('不覆盖原生的字体/字号变量', leaked.length === 0, leaked.join(', '));
  check('不再用 CSS 改终端字号', !/\.xterm\{font-size/.test(cssText));
  check('正文行高仍然生效', /line-height:1\.6 !important/.test(cssText));
  // 面板层级必须低于 DSH 设置浮层（.overlay 是 z-index:1000），否则设置对话框会被盖住
  const panelZ = /--dst-panel-z:(\d+)/.exec(css.buildCss({ ...css.DEFAULTS }));
  check('面板层级低于原生设置浮层', Boolean(panelZ) && Number(panelZ[1]) < 1000, panelZ ? panelZ[1] : 'missing');
  check('面板不再用 9999 压住一切', !source.includes("'9999'"));
  const newKeys = ['letterSpacing', 'fontWeight', 'fontFeatures', 'terminalLetterSpacing', 'terminalLigatures', 'contentLineHeight',
    'rowHeight', 'iconStroke', 'foldedGap', 'foldedScale'];
  const missing = newKeys.filter((key) => !keys.includes(key));
  check('DEFAULTS 含保留键', missing.length === 0, missing.join(', '));
  const gone = ['contentFont', 'contentFontSize', 'contentCodeFont', 'contentCodeFontSize', 'terminalFontFamily', 'terminalFontSize', 'terminalFollowCode',
    // 0.4.0-beta.1 起精简掉的冗余项：扁平字号与整列缩放重复；图标样式/推挤/悬停开关全是派生
    // 0.4.10 起 fontScale 退役，拆成 panelScale / listScale
    'fontSize', 'railIcon', 'pushContent', 'railTooltips', 'fontScale'];
  const stale = gone.filter((key) => keys.includes(key));
  check('DEFAULTS 已移除重复原生设置的键', stale.length === 0, stale.join(', '));

  // 0.4.10：图标列行盒与线宽都走配置，且必须在面板调不出的范围外夹紧
  const cssRowMax = css.buildCss({ ...css.DEFAULTS, rowHeight: 99 });
  check('行盒高度夹到上限 36', cssRowMax.includes('--dst-row-h, 36px'));
  const cssRowMin = css.buildCss({ ...css.DEFAULTS, rowHeight: 1 });
  check('行盒高度夹到下限 24', cssRowMin.includes('--dst-row-h, 24px'));
  check('入口高度跟随行盒', css.buildCss({ ...css.DEFAULTS, rowHeight: 32 }).includes('--dst-entry-h, 32px'));
  const cssStroke = css.buildCss({ ...css.DEFAULTS, iconStroke: 1.5 });
  check('24 网格线宽取配置值', cssStroke.includes('--dst-stroke-24, 1.5'));
  check('16 网格线宽按 16/24 换算', cssStroke.includes('--dst-stroke-16, 1'));
  check('线宽 1.8 时 16 网格换算出 1.2', css.buildCss({ ...css.DEFAULTS, iconStroke: 1.8 }).includes('--dst-stroke-16, 1.2'));
  // 折叠态间距：只压 gap，不碰图标尺寸
  const cssGap0 = css.buildCss({ ...css.DEFAULTS, foldedGap: 0 });
  check('折叠态间距可设为 0',
    /\[data-sidebar-collapsed\] \[class\*="_panelList"\]\{[\s\S]*?gap:0px !important/.test(cssGap0));
  check('折叠态间距夹到上限 16', /\[data-sidebar-collapsed\] \[class\*="_panelList"\]\{[\s\S]*?gap:16px !important/
    .test(css.buildCss({ ...css.DEFAULTS, foldedGap: 99 })));

  // 0.4.10：缩放拆成两档，图标列在会话列的 zoom 域内按比值抵消
  const cssSplit = css.buildCss({ ...css.DEFAULTS, panelScale: 0.9, listScale: 1.2, railWidth: 56 });
  check('会话列缩放只写一层 zoom', cssSplit.includes('[class*="_sidebarCol"] > *{zoom:1.2 !important}'));
  check('图标列按 panelScale/listScale 抵消', cssSplit.includes('[class*="_panelList"]{zoom:0.7500 !important}'));
  check('图标列栏宽按比值换算', cssSplit.includes('grid-template-columns:42px minmax(0, 1fr)'));
  const cssPanelOnly = css.buildCss({ ...css.DEFAULTS, panelScale: 0.9, listScale: 1 });
  check('只缩图标列时不碰会话列', !cssPanelOnly.includes('[class*="_sidebarCol"] > *{zoom:')
    && cssPanelOnly.includes('[class*="_panelList"]{zoom:0.9000 !important}'));
  // 折叠态图标栏是 fixed，会被 _scrollArea 的 zoom 放大，必须抵消回 1X
  check('折叠态图标栏抵消会话列缩放', css.buildCss({ ...css.DEFAULTS, listScale: 1.2 })
    .includes('[data-sidebar-collapsed] [class*="_panelList"]{zoom:0.8333 !important}'));
  check('折叠态在缩放为 1 时不写抵消规则', !css.buildCss({ ...css.DEFAULTS })
    .includes('[data-sidebar-collapsed] [class*="_panelList"]{zoom:'));
  // 折叠态默认不缩放：只有间距可调，栏宽与推挤都保持 railWidth 原值
  const cssFoldedOff = css.buildCss({
    ...css.DEFAULTS, collapsedRail: true, railWidth: 56, panelScale: 0.9, listScale: 1.2, foldedGap: 4,
  });
  check('折叠态默认不缩栏宽', !cssFoldedOff.includes('width:50.40px'));
  check('折叠态默认不缩行', !cssFoldedOff.includes('[data-sidebar-collapsed] [class*="_panelList"] > *{zoom:'));
  check('折叠态默认推挤量按原栏宽', /margin-left:56px !important/.test(cssFoldedOff));
  check('折叠态间距在未缩放时取绝对值', /\[data-sidebar-collapsed\] \[class\*="_panelList"\]\{[\s\S]*?gap:4px !important/.test(cssFoldedOff));
  // 显式开启后才跟 panelScale：栏留在 1X、宽度写成视觉值、行内自行缩放
  const cssFolded = css.buildCss({
    ...css.DEFAULTS, collapsedRail: true, railWidth: 56, panelScale: 0.9, listScale: 1.2, foldedScale: true,
  });
  check('折叠态栏宽按 panelScale', cssFolded.includes('[data-sidebar-collapsed] [class*="_panelList"]{width:50.40px !important}'));
  check('折叠态行按 panelScale 缩', cssFolded.includes('[data-sidebar-collapsed] [class*="_panelList"] > *{zoom:0.9 !important}'));
  check('折叠态推挤量跟视觉栏宽', /margin-left:50\.4px !important/.test(cssFolded));
  // 补丁必须排在折叠态主规则之后，否则 width 会被主规则的 rail 值盖回去
  const foldedMainAt = cssFolded.indexOf('html[data-dst-rail][data-windows-titlebar] [data-sidebar-collapsed] [class*="_panelList"]{');
  const foldedPatchAt = cssFolded.indexOf('width:50.40px');
  check('折叠态栏宽补丁排在主规则之后', foldedMainAt >= 0 && foldedPatchAt > foldedMainAt);
  // 入口宽度必须跟 railWidth 走，否则改列宽时入口比邻居宽一截
  check('入口宽度跟 railWidth 走', css.buildCss({ ...css.DEFAULTS, railWidth: 48 })
    .includes('--dst-entry-w:32px'));
  // 宽度只写在并排布局段：主规则不能写死，否则非并排时入口撑不满整行
  const cssEntry = css.buildCss({ ...css.DEFAULTS });
  const entryMainRule = (cssEntry.match(/\[data-dst-active\] #dst-rail-entry\{[\s\S]*?\}/) || [''])[0];
  check('入口主规则不写死宽度', !entryMainRule.includes('width:'));
  check('入口宽度带并排布局前缀', cssEntry.includes('#dst-rail-entry{width:var(--dst-entry-w, 40px) !important}'));
  // 底部计费卡与头像入口默认跟随会话列缩放，不再写进排除链
  check('默认不再保护底部动作槽', !css.buildCss({ ...css.DEFAULTS }).includes('sidebar.footer.action'));
  // 两个保护项互相包含时，只有最外层抵消，否则 1/listS 会叠成 1/listS² 反向缩小
  const cssNested = css.buildCss({
    ...css.DEFAULTS, listScale: 1.2,
    fontExclude: ['[data-slot="sidebar.footer.action"]', '[class*="_footArea"]'],
  });
  check('嵌套保护区只抵消最外层',
    cssNested.includes('[class*="_footArea"]:not([data-slot="sidebar.footer.action"] *){zoom:0.8333 !important}')
    && !cssNested.includes('[class*="_footArea"]{zoom:0.8333 !important}'));
  check('单个保护区仍照常抵消', css.buildCss({
    ...css.DEFAULTS, listScale: 1.2, fontExclude: ['[class*="_footArea"]'],
  }).includes('[class*="_footArea"]{zoom:0.8333 !important}'));
  const yaml = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8');
  const yamlMissing = newKeys.filter((key) => !yaml.includes(key + ':'));
  check('cordis.patch.yml 含保留键', yamlMissing.length === 0, yamlMissing.join(', '));
  const yamlStale = gone.filter((key) => yaml.includes(key + ':'));
  check('cordis.patch.yml 不含已移除的键', yamlStale.length === 0, yamlStale.join(', '));
} catch (error) {
  check('css.js 检查', false, error.message);
}

console.log('\n' + (failed === 0 ? '全部通过' : failed + ' 项未通过'));
process.exit(failed === 0 ? 0 : 1);
