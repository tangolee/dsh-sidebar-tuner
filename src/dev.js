/* ---------------------------------------------------------------------------
 * Dev-only hot reload poller (alpha.2).
 *
 * build.mjs inlines this file ONLY for `--dev` / `--watch` builds; the shipped
 * client.js never contains it. It polls the plugin's own host half for a
 * revision marker and reloads the page when a newer build has landed — no
 * dsh-unlag, no third-party refresh plugin, no host restart.
 * ------------------------------------------------------------------------- */
function dshstStartDevReload() {
  let stopped = false;
  let timer = 0;
  let base = null;
  const tick = async () => {
    if (stopped) return;
    try {
      const res = await fetch('/sidebar-tuner-dev/revision', { cache: 'no-store' });
      if (res && res.ok) {
        const data = await res.json();
        const rev = String((data && data.rev) || '');
        if (rev !== '') {
          if (base === null) base = rev;
          else if (rev !== base) {
            stopped = true;
            dshstLog('dev reload → revision ' + rev);
            try { window.location.reload(); } catch (e) {}
            return;
          }
        }
      }
    } catch (e) { /* host route not up yet: stay quiet and retry */ }
    if (!stopped) timer = window.setTimeout(tick, 600);
  };
  timer = window.setTimeout(tick, 500);
  return () => { stopped = true; if (timer) window.clearTimeout(timer); };
}
