/**
 * Host half of sidebar-tuner 0.5.x.
 *
 * Production: the plugin is a pure DSH client plugin; every rule, component
 * and preference lives in ./client.js. This entry keeps the bundle a valid
 * profile row.
 *
 * Development (hot reload): only when a `.dev-hot` flag file sits next to this
 * file, the host exposes a read-only revision endpoint for the plugin's own
 * dev-only client poller. No `.dev-hot` → no route is registered, no services
 * are touched. No third-party refresh plugin is required.
 *
 * Both optional routes omit `auth`, so DSH's default required route admission
 * and signed-in Peer checks apply instead of anonymous access.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const DEV_FLAG = path.join(DIR, '.dev-hot');
const REV_FILE = path.join(DIR, '.dev-rev');
const OVERRIDE_FILE = path.join(DIR, 'override.json');

/** Legacy 0.4.x override.json lives beside the plugin entry. Only the fields
 *  the 0.5 store can map are exposed, read-only, and only while the file exists. */
const LEGACY_FIELDS = ['listScale', 'railWidth', 'rowHeight', 'contentLineHeight', 'letterSpacing', 'fontWeight', 'fontFeatures', 'foldedGap', 'terminalLigatures'];

export function apply(ctx) {
  try {
    if (fs.existsSync(OVERRIDE_FILE)) {
      ctx.inject(['webServer'], (scope) => {
        const webServer = scope.get('webServer');
        if (!webServer || typeof webServer.register !== 'function') return;
        scope.effect(() => webServer.register({
          kind: 'exact',
          path: '/sidebar-tuner-legacy/config',
          handler: async (_request, response) => {
            const picked = {};
            try {
              const raw = JSON.parse(fs.readFileSync(OVERRIDE_FILE, 'utf8'));
              if (raw && typeof raw === 'object') {
                for (const key of LEGACY_FIELDS) if (Object.prototype.hasOwnProperty.call(raw, key)) picked[key] = raw[key];
              }
            } catch { /* corrupt legacy file: migrate nothing */ }
            response.writeHead(200, {
              'content-type': 'application/json; charset=utf-8',
              'cache-control': 'no-store',
            });
            response.end(JSON.stringify({ legacy: picked }));
          },
        }));
      });
    }
  } catch {
    /* legacy migration channel is optional; never break the host */
  }
  try {
    if (fs.existsSync(DEV_FLAG)) {
      ctx.inject(['webServer'], (scope) => {
        const webServer = scope.get('webServer');
        if (!webServer || typeof webServer.register !== 'function') return;
        scope.effect(() => webServer.register({
          kind: 'exact',
          path: '/sidebar-tuner-dev/revision',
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
    }
  } catch { /* dev channel is optional; never break the host */ }
}
