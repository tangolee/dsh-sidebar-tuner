#!/usr/bin/env node
/**
 * Release and architecture invariants only.
 * Run after `npm run build`. User-visible behaviour belongs in named tests:
 *   npm test            — store / bridge / i18n / rainbow helpers
 *   npm run test:e2e    — real built client + settings + timeline in Chrome
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRODUCTION_FILES, DEV_FILES } from './source-parts.mjs';
import { auditHostContract } from './host-contract-audit.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const pkg = JSON.parse(read('package.json'));
const host = read('index.js');
const patch = read('cordis.patch.yml');
const client = read('client.js');
const railCss = read('src/styles/rail.css');
const settingsCss = read('src/styles/settings.css');
const devCss = read('src/styles/dev.css');
const timelineCss = read('src/styles/timeline.css');
const conversationCss = read('src/styles/conversation.css');
const composerCss = read('src/styles/composer.css');
const depthCss = read('src/styles/depth.css');
const newYearCss = read('src/styles/newyear.css');
const newYearJs = read('src/newyear.js');
const coverageScript = read('scripts/coverage.mjs');
const coveragePolicy = read('scripts/coverage-policy.mjs');
const timelineJs = read('src/timeline.js');
const bridgeJs = read('src/bridge.js');
const railHostJs = read('src/rail-host.js');
const pluginJs = read('src/plugin.js');
const gitignore = read('.gitignore');

let failed = 0;
let passed = 0;
const check = (name, ok) => {
  console.log((ok ? '  ✓ ' : '  ✗ ') + name);
  if (ok) passed += 1;
  else failed += 1;
};

console.log('== 发布边界 ==');
check(`版本一致：package.json 与构建产物均为 ${pkg.version}`, /^0\.5\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(pkg.version)
  && client.includes(`var DSHST_VERSION = "${pkg.version}";`));
check('包入口声明完整：web client、main、exports、DSH engines', pkg.dsh && pkg.dsh.client && pkg.dsh.client.platform === 'web'
  && pkg.main === 'index.js' && pkg.exports['./client'] === './client.js' && pkg.exports['.'] === './index.js'
  && Boolean(pkg.engines && pkg.engines.dsh && pkg.engines.node)
  && pkg.engines.dsh === pkg.dsh.engines.dsh && pkg.engines.dsh === pkg.dsh.compatibility.dsh
  && pkg.engines.dsh === '>=0.3.0-rc.1 <0.4.0 || >=0.4.0-alpha.1 <0.5.0-0');
const publicFiles = ['CHANGELOG.md', 'LICENSE', 'README.en.md', 'README.md', 'THIRD_PARTY_NOTICES.md',
  'client.js', 'client.js.map', 'cordis.patch.yml', 'docs/REQUIREMENTS.md', 'index.js'];
check('npm files 为精确白名单：不发布 tests / scripts / HANDOFF / 锁文件；生产无运行时依赖', JSON.stringify([...pkg.files].sort()) === JSON.stringify([...publicFiles].sort())
  && (!pkg.dependencies || Object.keys(pkg.dependencies).length === 0));
check('宿主入口只读：无业务写入；legacy/dev 路由仅在各自标记文件存在时注册且沿用 DSH 默认鉴权', host.includes('if (fs.existsSync(OVERRIDE_FILE))')
  && host.includes('/sidebar-tuner-legacy/config') && host.includes('if (fs.existsSync(DEV_FLAG))') && host.includes('/sidebar-tuner-dev/revision')
  && !/auth\s*:/.test(host) && !host.includes('webserver/index-inject') && !/writeFileSync|appendFileSync/.test(host));
check('profile patch 只有一个最小 insert，不注入样式字体或其它服务', (patch.match(/^-?\s*insert:/gm) || []).length === 1
  && patch.includes('id: sidebar-tuner') && patch.includes('name: dsh-sidebar-tuner') && !patch.includes('fontFamily'));

console.log('== 产物与宿主契约 ==');
check('client.js 可解析，通过 DSH ModuleLoader 注册，且内联样式', (() => {
  try { new Function('window', client); } catch { return false; }
  return client.includes('window.__ModuleLoader__.load({') && client.includes("id: 'dsh-sidebar-tuner'")
    && client.includes('const DSHST_CSS = ') && client.includes('.dshst-rail');
})());
check('只强依赖 slots；layout/locale/contextMenus 经 ctx.get 或晚到子注入按需绑定', pluginJs.includes('export const inject = [DSHST_HOST.services.slots];')
  && pluginJs.includes('export { dshstApply as apply };') && client.includes('var inject = [DSHST_HOST.services.slots];')
  && !client.includes("inject: ['slots', 'layout'") && client.includes('function dshstLiveService(name)')
  && client.includes('ctx.inject([DSHST_HOST.services.locale], (scope) =>') && client.includes('ctx.inject([DSHST_HOST.services.contextMenus], (scope) =>')
  && client.includes('DSHST_HOST.services.layout'));
check('使用官方槽与宿主导航：sidebar.panellist / shell.overlay / settings.section，selectPanel + usePanelInfo', client.includes('entriesOfSlot(DSHST_HOST.slots.panelList)')
  && client.includes('ctx.slots.inject(DSHST_HOST.slots.shellOverlay') && client.includes('ctx.slots.inject(DSHST_HOST.slots.settingsSection')
  && client.includes('selectPanel') && client.includes('usePanelInfo'));
const devOrLegacy = ['/sidebar-tuner-dev/revision', 'function dshstStartDevReload', 'function dshstStartDevPanel', 'data-dshst-devlab',
  'webserver/index-inject', '/sidebar-tuner/probe', '__dstDragScale', '__dstZoom', '__dstDrag', 'data-dst-tip', '#dst-rail-entry'];
check('正式 client.js 不含 dev 面板/热重载实现、旧版注入或合成指针脚本', !devOrLegacy.some((marker) => client.includes(marker)));
check('桥接只依赖 DSH 已观察到的 local class 后缀，不匹配旧哈希前缀', client.includes('function dshstLocalName(token)') && !/\[class\*="_/.test(railCss) && !/\[class\*="_/.test(timelineCss));

console.log('== 样式与时间线边界 ==');
check('样式默认关闭：rail 基态隐藏且所有改造受 body[data-dshst-ui] 门控；不碰原生左上折叠按钮', railCss.includes('.dshst-rail {\n  display: none;')
  && railCss.includes('body[data-dshst-ui] .dshst-rail') && !railCss.includes('[data-sidebar-toggle]') && !client.includes('[data-sidebar-toggle]'));
check('性能/动效静态护栏：不用 backdrop-filter；过渡不写 width/height/grid', ![railCss, settingsCss, timelineCss, conversationCss, composerCss, depthCss, newYearCss].some((text) => /backdrop-filter\s*:/.test(text))
  && !/transition:[^;]*(width|height|grid)/.test([railCss, settingsCss, timelineCss, conversationCss, composerCss, depthCss, newYearCss].join('\n').replace(/\s+/g, ' ')));
check('层叠约束：全部样式域（含 DEV）不使用 !important；宿主覆盖与减弱动态由作用域、特异性和来源顺序承担', ![railCss, settingsCss, timelineCss, conversationCss, composerCss, depthCss, newYearCss, devCss]
  .some((text) => /!important/.test(text.replace(/\/\*[\s\S]*?\*\//g, ''))));
check('timeline 外观模块保持纯声明：无 DOM query/观察器/事件/定时器/索引操作，无硬编码 CJK', !/querySelector|MutationObserver|ResizeObserver|addEventListener|setInterval|setTimeout|requestAnimationFrame|scrollIntoView|data-index/.test(timelineJs)
  && !/[\u3400-\u9fff]/.test(timelineJs));
check('时间线属性由统一登记表成对清理，且 CSS 中有独立的 reduced-motion 分支', client.includes('timeline: "data-dshst-timeline"')
  && client.includes('timelinePos: "data-dshst-timeline-pos"') && timelineJs.includes('DSHST_BODY_ATTRS.timelinePos')
  && timelineCss.includes('@media (prefers-reduced-motion: reduce)'));
check('CSS 领域拆分：settings / conversation 独立进生产，dev.css 仅 DEV 构建包含', settingsCss.includes('.dshst-setRow--rainbowFollow') && devCss.includes('.dshst-devOpenBtn')
  && conversationCss.includes('--dshst-paper-edge-light') && conversationCss.includes('[data-message-bubble]') && conversationCss.includes('.md-code-block')
  && client.includes('.dshst-setRow--rainbowFollow') && client.includes('.dshst-segBtn:focus-visible') && client.includes('.md-code-block') && !client.includes('.dshst-devOpenBtn')
&& read('build.mjs').includes("'timeline.css', 'conversation.css', 'composer.css', 'depth.css', 'newyear.css', ...(DEV ? ['dev.css'] : [])"));
check('conversation 外观只读且静态：选中宿主稳定属性，门控于 data-dshst-ui；不接管 DOM、不写整卡滤镜或关键帧', conversationCss.includes('data-window-drag')
  && conversationCss.includes('[data-conversation-tabs]') && conversationCss.includes('[data-composer-card]:focus-within')
  && !/querySelector|MutationObserver|ResizeObserver|addEventListener|setInterval|setTimeout|requestAnimationFrame/.test(conversationCss)
  && !/@keyframes|animation\s*:|filter\s*:/.test(conversationCss.replace(/\/\*[\s\S]*?\*\//g, '')));
check('会话串线已取消：状态、设置、词典、样式与构建均不含 threadRail / data-dshst-thread / thread 文案键', ![client, railCss, settingsCss, timelineCss, conversationCss, read('src/store.js'), read('src/settings.js'), read('src/i18n.js'), read('src/rail-host.js')]
  .some((text) => /threadRail|data-dshst-thread|'thread\.(?:label|desc|off|left|right)'/.test(text)));
check('composer 控件样式只读且静态：稳定 slot/aria/data-model-menu 钩子、无 blur/关键帧/脚本/DOM 写入', composerCss.includes('conversation.input.permission')
  && composerCss.includes('conversation.input.model') && composerCss.includes('[data-model-menu]')
  && composerCss.includes(':focus-visible') && composerCss.includes('prefers-reduced-motion')
  && !/\[class\*="_|querySelector|MutationObserver|ResizeObserver|addEventListener|setInterval|setTimeout|requestAnimationFrame/.test(composerCss)
&& !/@keyframes|animation\s*:|filter\s*:|backdrop-filter/.test(composerCss.replace(/\/\*[\s\S]*?\*\//g, '')));
check('互动质感三档只读且完整：按钮/槽与卡片独立属性、flat / restrained / tactile 均有作用域规则与减弱动态兜底', ['flat', 'restrained', 'tactile'].every((tier) => depthCss.includes(`[data-dshst-depth="${tier}"]`) && depthCss.includes(`[data-dshst-card-depth="${tier}"]`))
&& depthCss.includes('prefers-reduced-motion') && client.includes('data-dshst-depth') && client.includes('data-dshst-card-depth'));
check('body 发布/清理统一登记：18 属性 + 10 变量同源，手工冲突清理调用统一函数', (() => {
  const attrBlock = bridgeJs.match(/const DSHST_BODY_ATTRS = Object\.freeze\(\{([\s\S]*?)\n\}\);/);
  const varBlock = bridgeJs.match(/const DSHST_BODY_VARS = Object\.freeze\(\{([\s\S]*?)\n\}\);/);
  const attrCount = attrBlock ? (attrBlock[1].match(/^\s+\w+: '[^']+'/gm) || []).length : 0;
  const varCount = varBlock ? (varBlock[1].match(/^\s+\w+: '[^']+'/gm) || []).length : 0;
  const rawLiteral = /setAttribute\(['"]data-dshst-|removeAttribute\(['"]data-dshst-|setProperty\(['"]--dshst-|removeProperty\(['"]--dshst-/;
  return attrCount === 18 && varCount === 10
    && bridgeJs.includes('function dshstClearBodyPublications()')
    && pluginJs.includes('dshstClearBodyPublications();')
    && !rawLiteral.test(railHostJs) && !rawLiteral.test(timelineJs)
    && /dshstClearBodyPublications\(\);/.test(client);
})());
check('.gitignore 不再忽略 CHANGELOG.md；仅本地审计草稿使用 docs/AUDIT-*.md，正式审计走 docs/audits/', (() => {
  const rules = gitignore.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  return !rules.includes('CHANGELOG.md')
    && rules.includes('docs/AUDIT-*.md')
    && !rules.some((line) => line.includes('docs/audits'));
})());
check('生产非词典源文件无硬编码 CJK 文案（dev 面板除外）：设置入口旧宿主回退不匹配可见标签', (() => {
  const copyFree = PRODUCTION_FILES.filter((name) => name !== 'i18n.js' && name !== 'icons.js');
  return copyFree.every((name) => !/[\u3400-\u9fff]/.test(read('src/' + name)))
    && read('src/host-contract.js').includes("settingsSection: 'sidebar-tuner'")
    && pluginJs.includes('id: DSHST_HOST.pluginIds.settingsSection')
    && read('src/settings-opener.js').includes('dshstSettingsOpenCleanup');
})());
check('模块边界：源码为真实 ES modules（静态 import/export，本地导入全部可解析），esbuild 打包并保留 source map，无手写拼接', (() => {
  const files = [...PRODUCTION_FILES, ...DEV_FILES];
  const srcFiles = fs.readdirSync(path.join(root, 'src')).filter((name) => name.endsWith('.js')).sort();
  const listed = files.slice().sort();
  const allListed = srcFiles.length === listed.length && srcFiles.every((name, index) => name === listed[index]);
  const specs = [];
  for (const file of files) {
    const source = read('src/' + file);
    for (const match of source.matchAll(/^import [^;]+ from '([^']+)';$/gm)) specs.push({ file, spec: match[1] });
  }
  const staticImportsValid = specs.length >= 30 && specs.every(({ file, spec }) => /^\.\/[a-z0-9-]+\.js$/.test(spec)
    && fs.existsSync(path.join(root, 'src', spec.slice(2))));
  const esmFiles = PRODUCTION_FILES.every((file) => /^export\s/m.test(read('src/' + file)));
  const plugin = read('src/plugin.js');
  const notFlatScripts = !client.includes('const __dshstPart_');
  const bundleShape = client.includes('var __dshstEntry = (() => {') && client.includes('return __dshstEntry;');
  const map = JSON.parse(read('client.js.map'));
  const mapCovers = ['src/rail.js', 'src/store.js', 'src/newyear.js', 'src/host-contract.js', 'src/plugin.js'].every((s) => map.sources.includes(s));
  return allListed && staticImportsValid && esmFiles
    && plugin.includes('export const inject = [DSHST_HOST.services.slots];')
    && plugin.includes('export { dshstApply as apply };')
    && notFlatScripts && bundleShape && mapCovers
    && !/^var h\b/m.test(read('src/rail.js')) && !/^var h\b/m.test(read('src/settings.js'));
})());
const hostAudit = auditHostContract(root, PRODUCTION_FILES, DEV_FILES);
check('宿主契约单点化：JS 不重复宿主字面量；CSS 宿主钩子全部登记且无多余条目；版本矩阵/引擎基线与 package engines 一致', hostAudit.errors.length === 0 && hostAudit.contract !== null);
if (hostAudit.errors.length) for (const message of hostAudit.errors.slice(0, 12)) console.log('      ' + message);
check('旧宿主冲突提示非阻塞：生产包不使用 window.alert/confirm，使用自包含 role="alert" 提示条', !/window\.(?:alert|confirm)\s*\(/.test(client)
  && pluginJs.includes('function dshstShowConflictNotice()') && pluginJs.includes("notice.setAttribute('role', 'alert')")
  && pluginJs.includes("dshstT('ui', 'legacy.alert')") && !pluginJs.includes('window.alert('));
check('覆盖率工具与运行时 Node 口径分离：开发工具早检 >=22.8，阈值源缺失必失败；设置卸载取消 pending opener', pkg.engines.node === '>=20'
  && coveragePolicy.includes('export function coverageNodeError') && coveragePolicy.includes('export function missingCoverageSources')
  && coverageScript.includes('const nodeError = coverageNodeError();') && coverageScript.includes('process.exit(1);')
  && coverageScript.includes('const missingSources = missingCoverageSources(srcScripts, MIN_LINE_COVERAGE);')
  && coverageScript.includes('thresholdFailed = true;')
  && pluginJs.includes("if (typeof dshstSettingsOpenCleanup === 'function') dshstSettingsOpenCleanup();"));
check('新岁星火是本地跨年窗口的一次性装饰：年度去重、彩色取样、aria 隐藏粒子、礼签状态、一次性清理与 reduced-motion', newYearJs.includes("const DSHST_NEWYEAR_SEEN_KEY = 'dsh-sidebar-tuner:newyear-seen';")
  && newYearJs.includes('function dshstNewYearWindow(now)') && newYearJs.includes('month === 0 && day >= 1 && day <= 3')
  && newYearJs.includes('month === 11 && day === 31 && date.getHours() >= 20')
  && newYearJs.includes('function dshstNewYearClaim(storage, now)') && newYearJs.includes('window.clearTimeout(timerRef.current)')
  && newYearJs.includes("nav.querySelectorAll('.dshst-railBtn')")
  && read('src/rail-surface-view.js').includes("'dshst-newyear-sparks', 'aria-hidden': 'true'")
  && newYearCss.includes('prefers-reduced-motion: reduce') && newYearCss.includes('dshst-newyear-toast')
  && newYearCss.includes('pointer-events: none') && !newYearCss.includes('!important') && !newYearCss.includes('backdrop-filter'));

console.log(`\n${failed ? `${failed} 项未通过` : '全部通过'}（${passed} 条静态不变量；行为由 npm test + npm run test:e2e 验证）`);
if (failed) process.exitCode = 1;
