/* ---------------------------------------------------------------------------
 * Host contract (0.5.16) — the single registry of every host-provided name
 * this plugin depends on: slot names, optional services, settings/entry
 * selectors, legacy-host markers, workspace-row hooks, local CSS-module class
 * names, CSS-facing data/ARIA/variable hooks, and the verified host/engine
 * matrix. JS parts read these fields instead of repeating literals; CSS keeps
 * its literal selectors, and scripts/host-contract-audit.mjs verifies that CSS
 * only uses hooks registered here.
 * ------------------------------------------------------------------------- */
export function dshstDeepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) dshstDeepFreeze(value[key]);
  }
  return value;
}

export const DSHST_HOST = dshstDeepFreeze({
  schema: 1,

  /* DSH host engine range declared in package.json engines.dsh. */
  engineRange: '>=0.3.0-rc.1 <0.4.0 || >=0.4.0-alpha.1 <0.5.0-0',

  /* Services resolved lazily from the host context. Only `slots` is required
   * at apply time; layout / locale / contextMenus arrive in later boot stages. */
  services: {
    slots: 'slots',
    layout: 'layout',
    locale: 'locale',
    contextMenus: 'contextMenus',
  },

  /* Slot names the plugin injects into or registers under. */
  slots: {
    shellOverlay: 'shell.overlay',
    settingsSection: 'settings.section',
    settingsSectionIcon: 'settings.section.icon',
    contextMenuIcon: 'contextMenu.icon',
    panelList: 'sidebar.panellist',
  },

  /* Host-visible ids and ordering owned by this plugin. */
  pluginIds: {
    rail: 'sidebar-tuner-rail',
    settingsSection: 'sidebar-tuner',
    workspaceMenuIconKey: 'sidebar-tuner.workspaceIcon',
    workspaceMenuColorKey: 'sidebar-tuner.workspaceColor',
    workspaceIconItem: 'changeFolderIcon',
    workspaceColorItem: 'changeFolderColor',
  },
  orders: {
    rail: -90,
    settingsSection: 32,
    workspaceMenu: 180,
  },
  contextMenu: {
    target: 'workspace',
  },

  settings: {
    sectionId: 'sidebar-tuner',
    /* R-4 fallback: older hosts expose the plugin section only through its
     * registered label text; kept as a registered last-resort matcher after
     * the exact id check. Not an account-menu selector. */
    sectionFallbackPattern: /sidebar-tuner/i,
  },

  /* Selectors for host DOM. Composed here once; JS parts reference keys. */
  selectors: {
    sidebarSlot: '[data-slot="sidebar"]',
    centerCol: '[class*="centerCol"]',
    sidebarDrawer: '[data-sidebar-drawer]',
    settingsDialog: '[role="dialog"][aria-modal="true"][data-shortcut-modal="settings"]',
    settingsDialogItems: 'button, a, [role="tab"], [role="option"], [role="menuitem"]',
    settingsTrigger: '[data-slot="sidebar"] button[aria-haspopup="dialog"]',
    accountMenuTrigger: '[data-dshst-part~="foot-area"] button[aria-haspopup="menu"]',
    sidebarMenuTrigger: '[data-slot="sidebar"] button[aria-haspopup="menu"]',
    menu: '[role="menu"]',
    menuItemButton: 'button[role="menuitem"]',
    workspaceRows: '[data-row-key^="workspace:"]',
  },

  /* Attribute names used by JS when walking host elements. */
  attributes: {
    rowKey: 'data-row-key',
    contextMenu: 'data-context-menu',
    modelMenu: 'data-model-menu',
    ariaHidden: 'aria-hidden',
    ariaExpanded: 'aria-expanded',
  },
  values: {
    ariaTrue: 'true',
    ariaFalse: 'false',
  },

  /* Native session tree / workspace rows. */
  workspaceTree: {
    rowKey: 'data-row-key',
    workspacePrefix: 'workspace:',
    sessionPrefix: 'session:',
    folderClass: /(?:^|[\s_-])folder(?:$|[\s_-])/,
  },

  /* Local CSS-module class name -> our stable part token (bridge tagging). */
  localClassPattern: /^[A-Za-z][A-Za-z0-9]*$/,
  localParts: {
    root: 'sidebar-root',
    collapsed: 'sidebar-collapsed',
    panelList: 'panel-list',
    logoRow: 'logo-row',
    brand: 'brand-button',
    newSessionRow: 'new-session-row',
    newSession: 'new-session-button',
    scrollRegion: 'scroll-region',
    scrollFade: 'scroll-fade',
    regionArea: 'region-area',
    sectionHeader: 'section-header',
    searchButton: 'section-search-button',
    iconButton: 'section-icon-button',
    dropBefore: 'drop-before',
    dropAfter: 'drop-after',
    list: 'workspace-list',
    footArea: 'foot-area',
    footerActions: 'footer-actions',
    settingsArea: 'settings-area',
    centerCol: 'center-col',
  },

  /* Markers left by the legacy 0.4 host plugin; presence disables 0.5. */
  legacyHost: {
    attributes: ['data-dst-active', 'data-dst-rail', 'data-dst-ui'],
    entryId: 'dst-rail-entry',
    stylesheetSelector: 'link[href*="/sidebar-tuner/tuner.css"]',
  },

  /* CSS-facing host hooks. Stylesheets keep literal selectors; the audit
   * rejects any non-plugin data attribute, ARIA attribute, class hook or CSS
   * variable that is not registered here, in either direction. */
  css: {
    dataAttrs: [
      'data-composer-card', 'data-conversation-tabs', 'data-dockkit-column', 'data-dockkit-empty',
      'data-dockkit-host', 'data-dockkit-pane', 'data-ds-dark-theme', 'data-highlighted', 'data-index',
      'data-menu-group', 'data-menu-group-heading', 'data-message-bubble', 'data-model-id', 'data-model-menu',
      'data-rightbar-col', 'data-row-key', 'data-sidebar-drawer', 'data-sidebar-right-open',
      'data-sidebar-right-panel', 'data-slot', 'data-state', 'data-window-drag',
    ],
    dataSlotValues: ['conversation.input.model', 'conversation.input.permission'],
    dataSlotPrefixes: ['conversation.input.'],
    ariaAttrs: ['aria-busy', 'aria-checked', 'aria-current', 'aria-describedby', 'aria-expanded', 'aria-haspopup', 'aria-selected'],
    vars: [
      '--ds-ease-in-out', '--ds-ease-out', '--dsh-tab-hit-inline', '--dsw-alias-bg-base', '--dsw-alias-bg-inverted',
      '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2', '--dsw-alias-border-l1', '--dsw-alias-border-l2',
      '--dsw-alias-border-l3', '--dsw-alias-button-info-fill', '--dsw-alias-interactive-bg-hover',
      '--dsw-alias-label-inverted', '--dsw-alias-label-on-color', '--dsw-alias-label-primary',
      '--dsw-alias-label-secondary', '--dsw-alias-label-tertiary', '--dsw-alias-markdown-code-block',
      '--dsw-alias-markdown-code-block-banner', '--dsw-alias-markdown-inline-code', '--dsw-alias-state-business-primary',
      '--dsw-alias-switch-thumb', '--dsw-alias-tooltip-bg', '--dsw-alias-tooltip-label', '--dsw-elevation-soft',
      '--dsw-radius-md', '--dsw-radius-sm', '--dsw-specific-bubble',
    ],
    classAttrHooks: ['markUnloaded'],
    classes: ['md-code-block', 'xterm'],
  },

  /* Browser/engine floor for the modern CSS used by the above hooks.
   * :has() shipped in Chromium 105; color-mix() in Chromium 111. The verified
   * host below is Electron 44.11.5; the browser smoke runs Chrome 159. */
  engineBaseline: {
    minChromium: 111,
    cssFeatures: {
      ':has()': 105,
      'color-mix()': 111,
    },
    verified: [
      { host: 'DSH Desktop 0.4.0-rc.2', electron: '44.11.5', features: [':has()', 'color-mix()'] },
      { host: 'browser smoke', chrome: '159.0.8154.113', features: [':has()', 'color-mix()'] },
    ],
  },

  /* Verified host ranges -> strategy order. Runtime walks the fallback chains
   * below; this matrix records which strategies each range is verified with. */
  versionMatrix: [
    {
      range: '>=0.3.0-rc.1 <0.4.0',
      verifiedAgainst: ['0.3.0-rc.5'],
      settingsEntry: ['account-menu-first-menuitem'],
      settingsReveal: ['section-id-exact', 'section-name-fallback'],
      notes: 'Settings lives in the account menu; the settings-dialog selector is probed first and skipped when absent.',
    },
    {
      range: '>=0.4.0-alpha.1 <0.5.0-0',
      verifiedAgainst: ['0.4.0-rc.2'],
      settingsEntry: ['settings-dialog', 'account-menu-first-menuitem'],
      settingsReveal: ['section-id-exact', 'section-name-fallback'],
      notes: 'Native settings dialog is present; the account-menu chain remains as a structural fallback.',
    },
  ],

  fallbacks: {
    settingsEntry: [
      { id: 'settings-dialog', appliesTo: ['0.4.x'], selectors: ['settingsDialog', 'settingsTrigger', 'settingsDialogItems'] },
      { id: 'account-menu-first-menuitem', appliesTo: ['0.3.x', '0.4.x'], selectors: ['accountMenuTrigger', 'sidebarMenuTrigger', 'menu', 'menuItemButton'] },
    ],
    settingsReveal: [
      { id: 'section-id-exact', appliesTo: ['0.3.x', '0.4.x'], matcher: 'trimmed textContent equals settings.sectionId' },
      { id: 'section-name-fallback', appliesTo: ['0.3.x', '0.4.x'], matcher: 'settings.sectionFallbackPattern', note: 'legacy fallback for hosts without a stable section id; verified with 0.3.0-rc.5 and 0.4.0-rc.2 account-menu flows' },
    ],
  },
});
