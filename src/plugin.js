/* ---------------------------------------------------------------------------
 * Plugin body (alpha.4). Concatenated last by build.mjs; runs inside the
 * module factory where `React`, `ReactDOM` and `CSS` are already in scope.
 * ------------------------------------------------------------------------- */
const DSHST_VERSION = '0.5.0-alpha.7';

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
    const stopFootToggle = dshstInstallFootToggle();
    dshstLog('mounted', DSHST_VERSION, 'slots=' + Boolean(dshstSlots), 'layout=' + Boolean(dshstLayout));
    return () => {
      try { stopDev(); } catch (e) {}
      try { stopParts(); } catch (e) {}
      try { stopFootToggle(); } catch (e) {}
      if (tag.parentNode) tag.parentNode.removeChild(tag);
      document.body.removeAttribute(DSHST_SKIN);
      document.body.removeAttribute('data-dshst-foot-folded');
      for (const el of document.querySelectorAll('[' + DSHST_PART + ']')) el.removeAttribute(DSHST_PART);
      dshstLog('unmounted', DSHST_VERSION);
    };
  });

  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register({ name: 'shell.overlay', id: 'sidebar-tuner-rail', order: -90 }, SidebarRail));

  // Settings live in DSH's own settings modal (same pattern as islands-ui),
  // never in a self-drawn popover next to the rail.
  ctx.slots.inject('settings.section', () =>
    ctx.slots.register({ name: 'settings.section', id: 'sidebar-tuner', order: 32, label: 'sidebar-tuner' }, SidebarTunerSettingsPage));
  ctx.slots.inject('settings.section.icon', () =>
    ctx.slots.register({ name: 'settings.section.icon', id: 'sidebar-tuner' }, SidebarTunerSectionIcon));
}

return { inject: ['slots', 'layout'], apply: dshstApply };
