/**
 * 宿主侧验证：不启动 DSH，直接把 apply() 跑起来，
 * 用一个假 ctx / 假 webServer 检查它到底注册了什么、注入了什么。
 *
 * 这补的是一个真实盲区：之前只验证了「脚本本身的语法」，
 * 从没验证过「宿主拿到的注入表里有没有这个脚本、路由返回的是不是合法 JS」。
 *
 * 用法：node scripts/verify-host.mjs
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const mod = await import('file:///' + path.join(root, 'index.js').replace(/\\/g, '/'));

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed += 1;
  console.log(`  ${ok ? '✓' : '✗'} ${name}${detail ? '  ' + detail : ''}`);
};

// ── 假 ctx ────────────────────────────────────────────────────────
const handlers = new Map();
const routes = new Map();
const effects = [];

const fakeWebServer = {
  register(route, tag) {
    if (!route || !route.path) throw new Error('bad route');
    routes.set(route.path, route.handler);
    void tag;
    return () => routes.delete(route.path);
  },
};

const ctx = {
  on(event, handler) {
    if (!handlers.has(event)) handlers.set(event, []);
    handlers.get(event).push(handler);
  },
  inject(names, cb) {
    if (names.includes('webServer')) cb(ctx);
  },
  get(name) {
    return name === 'webServer' ? fakeWebServer : undefined;
  },
  effect(fn) {
    effects.push(fn());
  },
  logger: { warn() {}, info() {} },
};

console.log('== apply() 是否跑得起来 ==');
let applied = true;
try {
  mod.apply(ctx, {});
} catch (error) {
  applied = false;
  check('apply() 不抛异常', false, String(error && error.message ? error.message : error));
}
if (!applied) {
  console.log('\n1 项未通过');
  process.exit(1);
}
check('apply() 不抛异常', true);

console.log('\n== 注入表内容 ==');
check('订阅了 webserver/index-inject', handlers.has('webserver/index-inject'));
const table = [];
for (const handler of handlers.get('webserver/index-inject') || []) handler(table, {});
const kinds = table.map((row) => row.kind + (row.placement ? ':' + row.placement : ''));
check('有 style 行（侧栏样式）', table.some((row) => row.kind === 'style'));
check('有 tuner.css 的 link 行', table.some((row) => row.kind === 'html' && String(row.html).includes('/sidebar-tuner/tuner.css')));
check('有 head 里的开关脚本', table.some((row) => row.kind === 'script' && row.placement === 'head'));
check('有 canary 探针脚本', table.some((row) => row.kind === 'script' && String(row.text).includes("stage:'canary'")));
check('面板脚本内联下发（不再有 script-src 路由）', !table.some((row) => row.kind === 'script-src'), kinds.join(' / '));
const uiRow = table.find((row) => row.kind === 'script' && String(row.text).includes('__dstUI'));
check('面板脚本挂在 body', Boolean(uiRow && uiRow.placement === 'body'));
check('悬停脚本内联下发', table.some((row) => row.kind === 'script' && String(row.text).includes('__dstTip')));

console.log('\n== 路由 ==');
check('不再注册 /sidebar-tuner/ui.js（unlag 启动清单会把它判成缺插件）', !routes.has('/sidebar-tuner/ui.js'));
check('不再注册 /sidebar-tuner/tip.js', !routes.has('/sidebar-tuner/tip.js'));
check('注册了 /sidebar-tuner/state', routes.has('/sidebar-tuner/state'));
check('注册了 /sidebar-tuner/probe', routes.has('/sidebar-tuner/probe'));
check('注册了 /sidebar-tuner/tuner.css', routes.has('/sidebar-tuner/tuner.css'));
check('注册了 /sidebar-tuner/fonts（本机字体清单）', routes.has('/sidebar-tuner/fonts'));

const serve = async (routePath, requestPatch) => {
  // 宿主按路径精确匹配，查询串不参与；这里同样剥掉，才能测到 ?refresh=1 这类分支
  const bare = routePath.split('?')[0];
  const handler = routes.get(bare);
  const captured = { headers: null, body: '' };
  const response = {
    writeHead(code, headers) { captured.code = code; captured.headers = headers || {}; },
    end(body) { captured.body = String(body || ''); },
  };
  await handler(Object.assign({ method: 'GET', url: routePath, socket: { remoteAddress: '127.0.0.1' } }, requestPatch || {}), response);
  return captured;
};

console.log('\n== 内联脚本的可执行性（原先按路由校验的那套断言）==');
for (const [marker, label] of [['__dstUI', '面板脚本'], ['__dstTip', '悬停脚本']]) {
  const row = table.find((item) => item.kind === 'script' && String(item.text).includes(marker));
  check(`${label} 存在`, Boolean(row));
  if (!row) continue;
  const text = String(row.text);
  check(`${label} 内容非空`, text.length > 500, text.length + ' 字节');
  let parseOk = true;
  try { new Function(text); } catch (error) { parseOk = false; check(`${label} 可被 JS 解析`, false, String(error.message).split('\n')[0]); }
  if (parseOk) check(`${label} 可被 JS 解析`, true);
  check(`${label} 不含 </script`, !text.includes('</script'));
}

console.log('\n== 本机字体清单 ==');
{
  const res = await serve('/sidebar-tuner/fonts');
  check('返回 200', res.code === 200, String(res.code));
  check('content-type 是 JSON', String(res.headers['content-type'] || '').includes('application/json'), res.headers['content-type']);
  let data = null;
  try { data = JSON.parse(res.body); } catch { /* 下面报错 */ }
  check('能解析成 JSON', Boolean(data));
  if (data) {
    check('ok 为 true', data.ok === true, data.error || '');
    check('字族数量 > 50', Number(data.count) > 50, String(data.count));
    const fonts = (data.fonts || []).map((font) => String(font));
    const lowered = fonts.map((font) => font.toLowerCase());
    check('清单含 Inter', lowered.includes('inter'));
    // 中文常用字体各家机器不一样（HarmonyOS Sans SC / 微软雅黑 / 黑体…），
    // 断言「至少命中一个」，避免换台机器就红。
    const cjkProbe = ['HarmonyOS Sans SC', 'Microsoft YaHei', 'SimHei', 'SimSun', 'Noto Sans CJK SC', '鸿蒙黑体'];
    const cjkHit = cjkProbe.filter((name) => lowered.some((font) => font.includes(name.toLowerCase())));
    check('清单含中文常用字体', cjkHit.length > 0, cjkHit.join(' / ') || '候选都没命中');
    check('没有乱码项', !(data.fonts || []).some((font) => /[\uFFFD]/.test(String(font))));
    check('带 cached 标记', typeof data.cached === 'boolean', String(data.cached));
  }

  // 枚举字体不能阻塞事件循环：同步 execFileSync 会把宿主卡住约 400ms。
  // 这里在等待请求的同时打点，看两次 tick 之间最长隔了多久。
  let worstGap = 0;
  let last = Date.now();
  const ticker = setInterval(() => {
    const now = Date.now();
    worstGap = Math.max(worstGap, now - last);
    last = now;
  }, 4);
  const started = Date.now();
  const forced = await serve('/sidebar-tuner/fonts?refresh=1');
  const elapsed = Date.now() - started;
  clearInterval(ticker);
  worstGap = Math.max(worstGap, 0);
  check('强制刷新返回 200', forced.code === 200, String(forced.code));
  check('枚举期间事件循环未被卡住（最长停顿 < 120ms）', worstGap < 120, `最长停顿 ${worstGap}ms，请求耗时 ${elapsed}ms`);
}

console.log('\n== 版本自报：已交给 __DSH_BOOT__，宿主不再开路由 ==');
{
  check('没有 /sidebar-tuner/version（版本统一读启动载荷）', !routes.has('/sidebar-tuner/version'));
  const routeList = [...routes.keys()].join(' / ');
  check('路由表只剩样式/状态/字体/探针', routes.size === 4, routeList);
}

console.log('\n' + (failed === 0 ? '全部通过' : failed + ' 项未通过'));
process.exit(failed === 0 ? 0 : 1);
