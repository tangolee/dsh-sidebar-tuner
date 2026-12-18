/**
 * Host half of sidebar-tuner 0.5.x (alpha.2).
 *
 * Production: the plugin is a pure DSH client plugin; every rule, component
 * and preference lives in ./client.js. This entry keeps the bundle a valid
 * profile row.
 *
 * Development (hot reload): only when a `.dev-hot` flag file sits next to this
 * file, the host exposes a read-only revision endpoint for the plugin's own
 * dev-only client poller. No `.dev-hot` → no route is registered, no services
 * are touched. No third-party refresh plugin is required.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const DEV_FLAG = path.join(DIR, '.dev-hot');
const REV_FILE = path.join(DIR, '.dev-rev');

export function apply(ctx) {
  try {
    if (!fs.existsSync(DEV_FLAG)) return;
    ctx.inject(['webServer'], (scope) => {
      const webServer = scope.get('webServer');
      if (!webServer || typeof webServer.register !== 'function') return;
      scope.effect(() => webServer.register({
        kind: 'exact',
        path: '/sidebar-tuner-dev/revision',
        auth: 'anonymous',
        handler: async (_request, response) => {
          let rev = '';
          try { rev = fs.readFileSync(REV_FILE, 'utf8').trim(); } catch { /* no build yet */ }
          response.writeHead(200, {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
          });
          response.end(JSON.stringify({ rev }));
        },
      }));
    });
  } catch {
    /* dev channel is optional; never break the host */
  }
}
