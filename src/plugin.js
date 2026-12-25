/* ---------------------------------------------------------------------------
 * Plugin body (alpha.4). Concatenated last by build.mjs; runs inside the
 * module factory where `React`, `ReactDOM` and `CSS` are already in scope.
 * ------------------------------------------------------------------------- */
const DSHST_VERSION = '0.5.10-alpha.0';

function dshstLog() {
  try {
    if (typeof console !== 'undefined' && typeof console.info === 'function') {
      console.info.apply(console, ['[dsh-sidebar-tuner]'].concat(Array.prototype.slice.call(arguments)));
    }
  } catch (e) { /* logging must never break the plugin */ }
}

function dshstApply(ctx) {
  // Only `slots` is a required injection. `layout`, `locale` and `contextMenus`
  // come from plugins that DSH loads in a later boot stage than the stage-one
  // `slots` factory; listing them in `inject` held the whole plugin back until
  // they were ready. They are resolved on demand (dshstGetLayout / lazy locale
  // lookup / optional child injects) so the rail mounts as soon as slots is up.
  dshstSlots = ctx.slots || null;
  dshstHostCtx = ctx;
  const localeAtMount = dshstLiveService('locale');
  if (localeAtMount) dshstBindLocaleService(localeAtMount);
  // Present only in dev builds (src/dev.js); production has no poller at all.
  const stopDev = typeof dshstStartDevReload === 'function' ? dshstStartDevReload() : () => {};
  // Dev-only live visual lab (src/dev.js). Absent from production bundles.
  const stopDevPanel = typeof dshstStartDevPanel === 'function' ? dshstStartDevPanel() : () => {};

  const legacyHostActive = () => {
    try {
      const root = document.documentElement;
      return root.hasAttribute('data-dst-active') || root.hasAttribute('data-dst-rail') || root.hasAttribute('data-dst-ui')
        || document.getElementById('dst-rail-entry') !== null
        || document.querySelector('link[href*="/sidebar-tuner/tuner.css"]') !== null;
    } catch (e) { return false; }
  };
  if (legacyHostActive()) {
    dshstLog('legacy 0.4 host plugin detected — sidebar-tuner 0.5 stays disabled; uninstall the old plugin to use 0.5');
    return;
  }

  ctx.effect(() => {
    const tag = document.createElement('style');
    tag.dataset.plugin = 'dsh-sidebar-tuner';
    tag.textContent = CSS;
    document.head.appendChild(tag);
    document.body.setAttribute(DSHST_SKIN, '');
    try {
      if (dshstGetState().enabled === false) document.body.setAttribute('data-dshst-off', '');
      else document.body.removeAttribute('data-dshst-off');
    } catch (e) { /* the mounted rail effect re-syncs the switch */ }
    const stopParts = dshstInstallParts();
    const stopFootToggle = dshstInstallFootToggle();
    const stopWorkspaceIcons = dshstInstallWorkspaceIcons();
    dshstLog('mounted', DSHST_VERSION, 'slots=' + Boolean(dshstSlots), 'layout=' + Boolean(dshstGetLayout()));
    const conflictTimer = window.setTimeout(() => {
      if (!legacyHostActive()) return;
      dshstLog('legacy 0.4 host plugin detected after mount — disabling 0.5; uninstall the old plugin');
      try { window.alert(dshstT('ui', 'legacy.alert')); } catch (e) {}
      cleanup();
    }, 1500);
    const cleanup = () => {
      window.clearTimeout(conflictTimer);
      try { stopDev(); } catch (e) {}
      try { stopDevPanel(); } catch (e) {}
      try { stopParts(); } catch (e) {}
      try { stopFootToggle(); } catch (e) {}
      try { stopWorkspaceIcons(); } catch (e) {}
      if (tag.parentNode) tag.parentNode.removeChild(tag);
      document.body.removeAttribute(DSHST_SKIN);
      document.body.removeAttribute('data-dshst-off');
      document.body.removeAttribute('data-dshst-foot-folded');
      for (const name of ['data-dshst-tree-scaled', 'data-dshst-native-collapsed', 'data-dshst-row-height', 'data-dshst-rainbow', 'data-dshst-footer-scaled', 'data-dshst-account-scaled', 'data-dshst-body-lh', 'data-dshst-body-track', 'data-dshst-body-weight-on', 'data-dshst-body-feats', 'data-dshst-terminal-ligatures', 'data-dshst-timeline', 'data-dshst-timeline-pos']) document.body.removeAttribute(name);
      for (const name of ['--dshst-rail-w', '--dshst-row-height', '--dshst-list-scale', '--dshst-list-scale-inv', '--dshst-footer-scale', '--dshst-account-scale', '--dshst-content-lh', '--dshst-body-letter-spacing', '--dshst-body-weight', '--dshst-font-features']) document.body.style.removeProperty(name);
      for (const el of document.querySelectorAll('[' + DSHST_PART + ']')) el.removeAttribute(DSHST_PART);
      dshstLog('unmounted', DSHST_VERSION);
    };
    return cleanup;
  });

  // Optional: the locale service arrives with its own provider plugin. Bind it
  // from a child inject whenever it shows up so language switching stays live,
  // without making the initial mount wait for it.
  try {
    if (typeof ctx.inject === 'function') {
      ctx.inject(['locale'], (scope) => {
        scope.effect(() => {
          let service = null;
          try { service = scope.get('locale') || null; } catch (e) { service = null; }
          dshstBindLocaleService(service);
          return () => { dshstBindLocaleService(null); };
        });
      });
    }
  } catch (e) { /* host without optional child inject: lazy lookup still works */ }

  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register({ name: 'shell.overlay', id: 'sidebar-tuner-rail', order: -90 }, SidebarRail));

  // Settings live in DSH's own settings modal (same pattern as islands-ui),
  // never in a self-drawn popover next to the rail.
  ctx.slots.inject('settings.section', () =>
    ctx.slots.register({ name: 'settings.section', id: 'sidebar-tuner', order: 32, label: 'sidebar-tuner' }, SidebarTunerSettingsPage));
  ctx.slots.inject('settings.section.icon', () =>
    ctx.slots.register({ name: 'settings.section.icon', id: 'sidebar-tuner' }, SidebarTunerSectionIcon));

  // Leading glyphs for the workspace context-menu contributions, drawn from
  // the bundled Lucide library: palette for icon, swatch book for colour.
  try {
    ctx.slots.inject('contextMenu.icon', () => {
      ctx.slots.register({ name: 'contextMenu.icon', key: 'sidebar-tuner.workspaceIcon' },
        function SidebarTunerWorkspaceMenuIcon(props) { return dshstGlyph('palette', (props && props.size) || 16); });
      ctx.slots.register({ name: 'contextMenu.icon', key: 'sidebar-tuner.workspaceColor' },
        function SidebarTunerWorkspaceColorIcon(props) { return dshstGlyph('swatchBook', (props && props.size) || 16); });
    });
  } catch (e) { /* host without contextMenu.icon: item still works without glyph */ }

  // Native workspace context menu (right-click a workspace row / its folder
  // icon, or the row's ellipsis): add "change folder icon" before the
  // destructive entries. Color opens the shared swatch card in SidebarRail.
  // contextMenus is an optional later-stage service: register from a child
  // inject as soon as its provider is ready.
  try {
    if (typeof ctx.inject === 'function') {
      ctx.inject(['contextMenus'], (scope) => {
        let menus = null;
        try { menus = scope.get('contextMenus') || null; } catch (e) { menus = null; }
        if (!menus || typeof menus.register !== 'function') return;
        scope.effect(() => menus.register({
          id: 'sidebar-tuner.workspaceIcon', target: 'workspace', order: 180,
          resolve: (target) => {
            try { if (dshstGetState().enabled === false) return []; } catch (e) { /* default on */ }
            return [{
              id: 'changeFolderIcon',
              label: dshstT('ui', 'workspace.change'),
              icon: { key: 'sidebar-tuner.workspaceIcon' },
              run: () => {
                try { if (dshstGetState().enabled === false) return; } catch (e) { /* default on */ }
                dshstRequestWorkspacePicker(target);
              },
            }, {
              id: 'changeFolderColor',
              label: dshstT('ui', 'workspace.color'),
              icon: { key: 'sidebar-tuner.workspaceColor' },
              run: () => {
                try { if (dshstGetState().enabled === false) return; } catch (e) { /* default on */ }
                dshstRequestWorkspaceColorPicker(target);
              },
            }];
          },
        }));
      });
    }
  } catch (e) { /* host without contextMenus: workspace menu item unavailable */ }
}

return { inject: ['slots'], apply: dshstApply };
