/**
 * 取得「宿主真正下发」的注入内容。
 *
 * 这一点很关键：注入脚本住在 index.js 的模板字符串里，宿主加载时会做一次
 * 模板插值与转义解释。源码里写着 '\n'，下发出去就成了真换行，字符串会断行。
 * 只检查源码原文的测试永远发现不了这类问题——必须拿下发文本。
 *
 * 0.4.0 起面板脚本与悬停脚本改为内联（不走 /sidebar-tuner/*.js 路由）：
 * dsh-unlag 重建页面前会回读启动清单里的每个 script 地址，路由在插件换代码的
 * 瞬间会答 404，重建就被拦下了。这里相应地从注入表里取文本，而不是打路由。
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// scripts/lib/payload.mjs → 仓库根
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

export async function collectPayload() {
  const mod = await import('file:///' + path.join(root, 'index.js').replace(/\\/g, '/'))
  const handlers = new Map()
  const routes = new Map()
  const webServer = { register(route) { routes.set(route.path, route.handler); return () => {}; } }
  const ctx = {
    on(event, handler) { if (!handlers.has(event)) handlers.set(event, []); handlers.get(event).push(handler); },
    inject(names, cb) { if (names.includes('webServer')) cb(ctx); },
    get(name) { return name === 'webServer' ? webServer : undefined; },
    effect(fn) { fn(); },
    logger: { warn() {}, info() {} },
  }
  mod.apply(ctx, {})

  const table = []
  for (const handler of handlers.get('webserver/index-inject') || []) handler(table, {})

  const serve = async (routePath) => {
    const handler = routes.get(routePath)
    if (!handler) return null
    let body = ''
    let headers = {}
    await handler({ method: 'GET', socket: { remoteAddress: '127.0.0.1' } }, {
      writeHead(code, value) { headers = value || {} },
      end(chunk) { body = String(chunk || '') },
    })
    return { body, headers }
  }

  // 注入表里的脚本行：面板脚本最长，悬停脚本以 dst-tip 为标记
  const scriptRows = table.filter((row) => row.kind === 'script' && typeof row.text === 'string')
  const byLength = [...scriptRows].sort((a, b) => b.text.length - a.text.length)
  const uiRow = byLength.find((row) => row.text.includes('__dstUI')) || byLength[0]
  const tipRow = scriptRows.find((row) => row.text.includes('__dstTip'))

  return {
    module: mod,
    table,
    routes,
    uiScript: uiRow ? uiRow.text : '',
    tipScript: tipRow ? tipRow.text : '',
    inlineScripts: scriptRows.map((row) => row.text),
  }
}
