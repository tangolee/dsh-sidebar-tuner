/* ---------------------------------------------------------------------------
 * Plugin body (alpha.1). Concatenated last by build.mjs; runs inside the
 * module factory where `React`, `ReactDOM` and `CSS` are already in scope.
 * ------------------------------------------------------------------------- */
const DSHST_VERSION = '0.5.0-alpha.2';

function dshstLog() {
  try {
    if (typeof console !== 'undefined' && typeof console.info === 'function') {
      console.info.apply(console, ['[dsh-sidebar-tuner]'].concat(Array.prototype.slice.call(arguments)));
    }
  } catch (e) { /* logging must never break the plugin */ }
}

function dshstApply(ctx) {
  dshstSlots = ctx.slots || null;
  dshstLayout = ctx.layout || null;
  // Present only in dev builds (src/dev.js); production has no poller at all.
  const stopDev = typeof dshstStartDevReload === 'function' ? dshstStartDevReload() : () => {};

  ctx.effect(() => {
    const tag = document.createElement('style');
    tag.dataset.plugin = 'dsh-sidebar-tuner';
    tag.textContent = CSS;
    document.head.appendChild(tag);
    document.body.setAttribute(DSHST_SKIN, '');
    const stopParts = dshstInstallParts();
    dshstLog('mounted', DSHST_VERSION, 'slots=' + Boolean(dshstSlots), 'layout=' + Boolean(dshstLayout));
    return () => {
      try { stopDev(); } catch (e) {}
      try { stopParts(); } catch (e) {}
      if (tag.parentNode) tag.parentNode.removeChild(tag);
      document.body.removeAttribute(DSHST_SKIN);
      for (const el of document.querySelectorAll('[' + DSHST_PART + ']')) el.removeAttribute(DSHST_PART);
      dshstLog('unmounted', DSHST_VERSION);
    };
  });

  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register({ name: 'shell.overlay', id: 'sidebar-tuner-rail', order: -90 }, SidebarRail));
}

return { inject: ['slots', 'layout'], apply: dshstApply };
