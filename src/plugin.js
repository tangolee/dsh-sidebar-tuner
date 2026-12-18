/* ---------------------------------------------------------------------------
 * Plugin body (alpha.4). Concatenated last by build.mjs; runs inside the
 * module factory where `React`, `ReactDOM` and `CSS` are already in scope.
 * ------------------------------------------------------------------------- */
const DSHST_VERSION = '0.5.0-alpha.9';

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
    const stopWorkspaceIcons = dshstInstallWorkspaceIcons();
    dshstLog('mounted', DSHST_VERSION, 'slots=' + Boolean(dshstSlots), 'layout=' + Boolean(dshstLayout));
    return () => {
      try { stopDev(); } catch (e) {}
      try { stopParts(); } catch (e) {}
      try { stopFootToggle(); } catch (e) {}
      try { stopWorkspaceIcons(); } catch (e) {}
      if (tag.parentNode) tag.parentNode.removeChild(tag);
      document.body.removeAttribute(DSHST_SKIN);
      document.body.removeAttribute('data-dshst-foot-folded');
      for (const name of ['data-dshst-tree-scaled', 'data-dshst-body-lh', 'data-dshst-body-track', 'data-dshst-body-weight-on', 'data-dshst-body-feats']) document.body.removeAttribute(name);
      for (const name of ['--dshst-rail-w', '--dshst-list-scale', '--dshst-list-scale-inv', '--dshst-content-lh', '--dshst-body-letter-spacing', '--dshst-body-weight', '--dshst-font-features']) document.body.style.removeProperty(name);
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

  // Leading glyph for the workspace context-menu contribution (same palette
  // glyph as the rail's "更改图标…" action), drawn from our bundled library.
  try {
    ctx.slots.inject('contextMenu.icon', () =>
      ctx.slots.register({ name: 'contextMenu.icon', key: 'sidebar-tuner.workspaceIcon' },
        function SidebarTunerWorkspaceMenuIcon(props) { return dshstGlyph('palette', (props && props.size) || 16); }));
  } catch (e) { /* host without contextMenu.icon: item still works without glyph */ }

  // Native workspace context menu (right-click a workspace row / its folder
  // icon, or the row's ellipsis): add "change folder icon" before the
  // destructive entries. The picker itself lives in SidebarRail's overlay.
  try {
    if (ctx.contextMenus && typeof ctx.contextMenus.register === 'function') {
      ctx.effect(() => ctx.contextMenus.register({
        id: 'sidebar-tuner.workspaceIcon', target: 'workspace', order: 180,
        resolve: (target) => [{
          id: 'changeFolderIcon',
          label: dshstIsZh() ? '更改文件夹图标…' : 'Change folder icon…',
          icon: { key: 'sidebar-tuner.workspaceIcon' },
          run: () => { dshstRequestWorkspacePicker(target); },
        }],
      }));
    }
  } catch (e) { /* host without contextMenus: workspace menu item unavailable */ }
}

return { inject: ['slots', 'layout', 'contextMenus'], apply: dshstApply };
