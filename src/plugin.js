import { dshstT, dshstBindLocaleService } from './i18n.js';
import { dshstSetSlots } from './rail-shared.js';
import { dshstSetHostCtx, dshstLiveService, DSHST_BODY_ATTRS, dshstInstallParts, dshstGetLayout, dshstClearBodyPublications, DSHST_PART } from './bridge.js';
import { DSHST_HOST } from './host-contract.js';
import { dshstDevHooks } from './dev-hooks.js';
import { dshstLog, DSHST_VERSION } from './meta.js';
import { dshstGetState } from './store.js';
import { dshstInstallFootToggle, dshstInstallWorkspaceIcons, SidebarRail } from './rail.js';
import { dshstSettingsOpenCleanup } from './settings-opener.js';
import { SidebarTunerSettingsPage, SidebarTunerSectionIcon } from './settings.js';
import { dshstGlyph } from './icons.js';
import { dshstRequestWorkspacePicker, dshstRequestWorkspaceColorPicker } from './workspace-requests.js';

/* ---------------------------------------------------------------------------
 * Plugin body (alpha.4). Concatenated last by build.mjs; runs inside the
 * module factory where `React`, `ReactDOM` and `CSS` are already in scope.
 * ------------------------------------------------------------------------- */
/** Non-blocking, self-contained conflict notice. Inline styles keep it visible
 *  after the legacy-host cleanup removes this plugin's stylesheet; it never
 *  waits on window.alert/confirm. */
function dshstShowConflictNotice() {
  try {
    const previous = document.getElementById('dshst-conflict-notice');
    if (previous && previous.parentNode) previous.parentNode.removeChild(previous);
    const notice = document.createElement('div');
    notice.id = 'dshst-conflict-notice';
    notice.setAttribute('role', 'alert');
    notice.setAttribute('aria-live', 'assertive');
    notice.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:2147483000;display:flex;align-items:flex-start;gap:10px;box-sizing:border-box;max-width:min(440px,calc(100vw - 32px));padding:11px 12px 11px 14px;border-radius:10px;background:#1f2937;color:#f8fafc;border:1px solid rgba(255,255,255,.16);box-shadow:0 8px 24px rgba(15,23,42,.28);font:13px/1.55 system-ui,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif;';
    const text = document.createElement('span');
    text.style.cssText = 'flex:1 1 auto;min-width:0;overflow-wrap:anywhere;';
    text.textContent = dshstT('ui', 'legacy.alert');
    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', dshstT('ui', 'picker.close'));
    close.title = dshstT('ui', 'picker.close');
    close.textContent = '×';
    close.style.cssText = 'flex:none;border:0;background:transparent;color:inherit;font:600 18px/1 system-ui,sans-serif;padding:0 2px;cursor:pointer;';
    close.addEventListener('click', () => { try { notice.remove(); } catch (e) { if (notice.parentNode) notice.parentNode.removeChild(notice); } });
    notice.append(text, close);
    document.body.appendChild(notice);
  } catch (e) { /* notice is best effort; the log above still records the conflict */ }
}

function dshstApply(ctx) {
  // Only `slots` is a required injection. `layout`, `locale` and `contextMenus`
  // come from plugins that DSH loads in a later boot stage than the stage-one
  // `slots` factory; listing them in `inject` held the whole plugin back until
  // they were ready. They are resolved on demand (dshstGetLayout / lazy locale
  // lookup / optional child injects) so the rail mounts as soon as slots is up.
  dshstSetSlots(ctx.slots || null);
  dshstSetHostCtx(ctx);
  const localeAtMount = dshstLiveService(DSHST_HOST.services.locale);
  if (localeAtMount) dshstBindLocaleService(localeAtMount);
  // Present only in dev builds (src/dev.js); production has no poller at all.
  const stopDev = typeof dshstDevHooks.startReload === 'function' ? dshstDevHooks.startReload() : () => {};
  // Dev-only live visual lab (src/dev.js). Absent from production bundles.
  const stopDevPanel = typeof dshstDevHooks.startPanel === 'function' ? dshstDevHooks.startPanel() : () => {};

  const legacyHostActive = () => {
    try {
      const root = document.documentElement;
      const legacy = DSHST_HOST.legacyHost;
      return legacy.attributes.some((name) => root.hasAttribute(name))
        || document.getElementById(legacy.entryId) !== null
        || document.querySelector(legacy.stylesheetSelector) !== null;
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
    document.body.setAttribute(DSHST_BODY_ATTRS.skin, '');
    try {
      if (dshstGetState().enabled === false) document.body.setAttribute(DSHST_BODY_ATTRS.off, '');
      else document.body.removeAttribute(DSHST_BODY_ATTRS.off);
    } catch (e) { /* the mounted rail effect re-syncs the switch */ }
    const stopParts = dshstInstallParts();
    const stopFootToggle = dshstInstallFootToggle();
    const stopWorkspaceIcons = dshstInstallWorkspaceIcons();
    dshstLog('mounted', DSHST_VERSION, 'slots=' + Boolean(ctx.slots), 'layout=' + Boolean(dshstGetLayout()));
    const conflictTimer = window.setTimeout(() => {
      if (!legacyHostActive()) return;
      dshstLog('legacy 0.4 host plugin detected after mount — disabling 0.5; uninstall the old plugin');
      dshstShowConflictNotice();
      cleanup();
    }, 1500);
    const cleanup = () => {
      window.clearTimeout(conflictTimer);
      try { stopDev(); } catch (e) {}
      try { stopDevPanel(); } catch (e) {}
      try { stopParts(); } catch (e) {}
      try { stopFootToggle(); } catch (e) {}
      try { stopWorkspaceIcons(); } catch (e) {}
      try {
        // dshstOpenSettings owns poll interval / legacy-menu timeout / observer
        // across the rail/settings modules. Cancel a pending opener on unmount.
        if (typeof dshstSettingsOpenCleanup === 'function') dshstSettingsOpenCleanup();
      } catch (e) {}
      if (tag.parentNode) tag.parentNode.removeChild(tag);
      dshstClearBodyPublications();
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
      ctx.inject([DSHST_HOST.services.locale], (scope) => {
        scope.effect(() => {
          let service = null;
          try { service = scope.get(DSHST_HOST.services.locale) || null; } catch (e) { service = null; }
          dshstBindLocaleService(service);
          return () => { dshstBindLocaleService(null); };
        });
      });
    }
  } catch (e) { /* host without optional child inject: lazy lookup still works */ }

  ctx.slots.inject(DSHST_HOST.slots.shellOverlay, () =>
    ctx.slots.register({ name: DSHST_HOST.slots.shellOverlay, id: DSHST_HOST.pluginIds.rail, order: DSHST_HOST.orders.rail }, SidebarRail));

  // Settings live in DSH's own settings modal (same pattern as islands-ui),
  // never in a self-drawn popover next to the rail.
  ctx.slots.inject(DSHST_HOST.slots.settingsSection, () =>
    ctx.slots.register({ name: DSHST_HOST.slots.settingsSection, id: DSHST_HOST.pluginIds.settingsSection, order: DSHST_HOST.orders.settingsSection, label: DSHST_HOST.settings.sectionId }, SidebarTunerSettingsPage));
  ctx.slots.inject(DSHST_HOST.slots.settingsSectionIcon, () =>
    ctx.slots.register({ name: DSHST_HOST.slots.settingsSectionIcon, id: DSHST_HOST.pluginIds.settingsSection }, SidebarTunerSectionIcon));

  // Leading glyphs for the workspace context-menu contributions, drawn from
  // the bundled Lucide library: palette for icon, swatch book for colour.
  try {
    ctx.slots.inject(DSHST_HOST.slots.contextMenuIcon, () => {
      ctx.slots.register({ name: DSHST_HOST.slots.contextMenuIcon, key: DSHST_HOST.pluginIds.workspaceMenuIconKey },
        function SidebarTunerWorkspaceMenuIcon(props) { return dshstGlyph('palette', (props && props.size) || 16); });
      ctx.slots.register({ name: DSHST_HOST.slots.contextMenuIcon, key: DSHST_HOST.pluginIds.workspaceMenuColorKey },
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
      ctx.inject([DSHST_HOST.services.contextMenus], (scope) => {
        let menus = null;
        try { menus = scope.get(DSHST_HOST.services.contextMenus) || null; } catch (e) { menus = null; }
        if (!menus || typeof menus.register !== 'function') return;
        scope.effect(() => menus.register({
          id: DSHST_HOST.pluginIds.workspaceMenuIconKey, target: DSHST_HOST.contextMenu.target, order: DSHST_HOST.orders.workspaceMenu,
          resolve: (target) => {
            try { if (dshstGetState().enabled === false) return []; } catch (e) { /* default on */ }
            return [{
              id: DSHST_HOST.pluginIds.workspaceIconItem,
              label: dshstT('ui', 'workspace.change'),
              icon: { key: DSHST_HOST.pluginIds.workspaceMenuIconKey },
              run: () => {
                try { if (dshstGetState().enabled === false) return; } catch (e) { /* default on */ }
                dshstRequestWorkspacePicker(target);
              },
            }, {
              id: DSHST_HOST.pluginIds.workspaceColorItem,
              label: dshstT('ui', 'workspace.color'),
              icon: { key: DSHST_HOST.pluginIds.workspaceMenuColorKey },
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


export const inject = [DSHST_HOST.services.slots];
export { dshstApply as apply };
