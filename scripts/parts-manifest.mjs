/**
 * 0.5.16 explicit part manifest for client.js.
 *
 * Order is execution order. `deps` lists every non-local identifier a part reads:
 * symbols exported by earlier parts plus build-provided React / ReactDOM / CSS.
 * `exports` lists the top-level declarations other parts actually import. Build
 * emits one strict IIFE per part and passes only these bindings; scripts/check.mjs
 * validates this file against acorn + eslint-scope analysis of the real sources.
 * `plugin.js` is the entry part: it returns the module object and exports nothing.
 */
export const PRODUCTION_PARTS = [
  {
    file: 'host-contract.js',
    deps: [],
    exports: ['DSHST_HOST'],
  },
  {
    file: 'bridge.js',
    deps: ['DSHST_HOST'],
    exports: ['DSHST_PART', 'DSHST_BODY_ATTRS', 'DSHST_BODY_VARS', 'dshstClearBodyPublications', 'dshstSetHostCtx', 'dshstLiveService', 'dshstGetLayout', 'dshstInstallParts', 'dshstWatchSidebar'],
  },
  {
    file: 'element.js',
    deps: ['React'],
    exports: ['h'],
  },
  {
    file: 'meta.js',
    deps: [],
    exports: ['DSHST_VERSION', 'dshstLog'],
  },
  {
    file: 'dev-hooks.js',
    deps: [],
    exports: ['dshstDevHooks'],
  },
  {
    file: 'i18n.js',
    deps: ['dshstLiveService', 'DSHST_HOST', 'React'],
    exports: ['dshstLocaleWaiters', 'dshstLocaleLive', 'dshstBindLocaleService', 'dshstLocaleId', 'dshstLocaleBase', 'dshstUseLocaleRevision', 'dshstT', 'dshstFmtNumber', 'dshstFmtPercent', 'dshstFmtPx', 'dshstFmtEm', 'dshstFmtTimes'],
  },
  {
    file: 'icons.js',
    deps: ['React'],
    exports: ['DSHST_LIBRARY', 'DSHST_LIBRARY_KEYS', 'dshstGlyphName', 'dshstGlyph', 'dshstGlyphMarkup'],
  },
  {
    file: 'store.js',
    deps: ['DSHST_LIBRARY', 'dshstLog'],
    exports: ['DSHST_RAIL_WIDTHS', 'DSHST_ICON_SIZES', 'DSHST_RAIL_WIDTH_KEYS', 'DSHST_ICON_SIZE_KEYS', 'DSHST_FONT_FEATURES', 'DSHST_RAINBOW_MODES', 'DSHST_RAINBOW_TONES', 'DSHST_TIMELINE_STYLES', 'DSHST_TIMELINE_POSITIONS', 'DSHST_SURFACE_DEPTHS', 'dshstNormalizeColor', 'dshstDefaultState', 'dshstResetCustomState', 'dshstHasCustomState', 'dshstGetState', 'dshstSetState', 'dshstSubscribeState', 'dshstOrderEntries'],
  },
  {
    file: 'picker-controls.js',
    deps: [],
    exports: ['dshstCreatePickerRequestBus', 'dshstColorGridTargetIndex'],
  },
  {
    file: 'workspace-requests.js',
    deps: ['dshstCreatePickerRequestBus'],
    exports: ['dshstRequestWorkspacePicker', 'dshstRequestWorkspaceColorPicker', 'dshstSubscribeWorkspaceRequests'],
  },
  {
    file: 'rail-geometry.js',
    deps: ['React', 'dshstWatchSidebar'],
    exports: ['dshstFloatingTopBounds', 'dshstFloatingNudgeOffset', 'dshstFloatingDragOffset', 'dshstRailDropIndex', 'dshstRailMoveId', 'dshstRailCommitOrder', 'dshstComputeRailPlacement', 'useDshstRailGeometry'],
  },
  {
    file: 'rail-drag.js',
    deps: ['React', 'dshstRailDropIndex', 'dshstRailMoveId', 'dshstRailCommitOrder'],
    exports: ['useDshstRailDrag'],
  },
  {
    file: 'rail-grip.js',
    deps: ['React', 'dshstComputeRailPlacement', 'dshstSetState', 'dshstFloatingTopBounds', 'dshstFloatingDragOffset', 'dshstFloatingNudgeOffset'],
    exports: ['useDshstRailGripMove'],
  },
  {
    file: 'rail-actions.js',
    deps: ['React', 'dshstGetLayout', 'DSHST_HOST', 'dshstSetState', 'dshstNormalizeColor', 'DSHST_RAINBOW_MODES'],
    exports: ['useDshstRailActions'],
  },
  {
    file: 'newyear.js',
    deps: ['React'],
    exports: ['useDshstNewYearSpark'],
  },
  {
    file: 'settings-opener.js',
    deps: ['DSHST_HOST'],
    exports: ['dshstSettingsOpenCleanup', 'dshstOpenSettings'],
  },
  {
    file: 'rail-shared.js',
    deps: ['dshstT', 'dshstNormalizeColor', 'DSHST_LIBRARY', 'dshstLocaleBase', 'DSHST_HOST', 'dshstGlyphName', 'dshstGlyph', 'h'],
    exports: ['dshstSetSlots', 'dshstGetSlots', 'dshstUI', 'DSHST_COLOR_SWATCHES', 'dshstRailColorProps', 'dshstIconLabel', 'dshstReadEntries', 'dshstEntryGlyph'],
  },
  {
    file: 'rail-overlays.js',
    deps: ['React', 'dshstSubscribeWorkspaceRequests'],
    exports: ['useDshstRailOverlays'],
  },
  {
    file: 'rail-overlays-view.js',
    deps: ['dshstUseLocaleRevision', 'React', 'DSHST_LIBRARY_KEYS', 'DSHST_LIBRARY', 'dshstIconLabel', 'h', 'dshstGlyph', 'dshstUI', 'ReactDOM', 'dshstNormalizeColor', 'DSHST_COLOR_SWATCHES', 'dshstColorGridTargetIndex', 'dshstEntryGlyph'],
    exports: ['IconPicker', 'ColorPicker', 'RailContextMenu'],
  },
  {
    file: 'rail-surface-view.js',
    deps: ['dshstUI', 'h', 'dshstGlyph', 'dshstRailColorProps', 'dshstEntryGlyph', 'dshstOpenSettings', 'RailContextMenu', 'IconPicker', 'ColorPicker', 'dshstNormalizeColor', 'ReactDOM', 'React'],
    exports: ['RailSurfaceView'],
  },
  {
    file: 'rail-host.js',
    deps: ['React', 'dshstGetState', 'dshstSubscribeState', 'dshstReadEntries', 'dshstGetSlots', 'DSHST_HOST', 'DSHST_BODY_ATTRS', 'DSHST_SURFACE_DEPTHS', 'DSHST_RAIL_WIDTHS', 'DSHST_BODY_VARS', 'DSHST_RAINBOW_MODES'],
    exports: ['useDshstRailStore', 'useDshstRailEntries', 'useDshstRailBodyPublishers', 'useDshstNativeCollapsedFlag'],
  },
  {
    file: 'timeline.js',
    deps: ['DSHST_TIMELINE_STYLES', 'DSHST_TIMELINE_POSITIONS', 'React', 'DSHST_BODY_ATTRS', 'dshstSetState', 'h'],
    exports: ['useDshstTimelineAppearance', 'DshstTimelineSettingsSection'],
  },
  {
    file: 'settings.js',
    deps: ['dshstGlyph', 'React', 'dshstGetState', 'dshstSubscribeState', 'dshstUseLocaleRevision', 'dshstDevHooks', 'dshstT', 'DSHST_VERSION', 'dshstSetState', 'DSHST_RAIL_WIDTH_KEYS', 'DSHST_ICON_SIZE_KEYS', 'DSHST_RAINBOW_MODES', 'DSHST_SURFACE_DEPTHS', 'dshstDefaultState', 'dshstResetCustomState', 'dshstHasCustomState', 'dshstFmtNumber', 'dshstFmtTimes', 'h', 'dshstLocaleId', 'dshstFmtPx', 'DSHST_RAIL_WIDTHS', 'DSHST_ICON_SIZES', 'dshstFmtPercent', 'dshstFmtEm', 'DSHST_FONT_FEATURES', 'DshstTimelineSettingsSection'],
    exports: ['SidebarTunerSectionIcon', 'SidebarTunerSettingsPage'],
  },
  {
    file: 'rail.js',
    deps: ['React', 'ReactDOM', 'h', 'dshstGetState', 'dshstUI', 'dshstSetState', 'dshstSubscribeState', 'dshstLocaleLive', 'dshstLocaleWaiters', 'dshstWatchSidebar', 'DSHST_HOST', 'DSHST_RAINBOW_MODES', 'DSHST_RAINBOW_TONES', 'dshstNormalizeColor', 'DSHST_LIBRARY', 'dshstGlyphMarkup', 'dshstUseLocaleRevision', 'useDshstRailStore', 'useDshstRailEntries', 'useDshstRailGeometry', 'useDshstTimelineAppearance', 'useDshstRailOverlays', 'useDshstRailBodyPublishers', 'dshstOrderEntries', 'useDshstRailDrag', 'useDshstRailActions', 'useDshstRailGripMove', 'DSHST_RAIL_WIDTHS', 'DSHST_ICON_SIZES', 'useDshstNativeCollapsedFlag', 'useDshstNewYearSpark', 'RailSurfaceView'],
    exports: ['dshstInstallFootToggle', 'dshstInstallWorkspaceIcons', 'SidebarRail'],
  },
  {
    file: 'plugin.js',
    deps: ['dshstT', 'dshstSetSlots', 'dshstSetHostCtx', 'dshstLiveService', 'DSHST_HOST', 'dshstBindLocaleService', 'dshstDevHooks', 'dshstLog', 'CSS', 'DSHST_BODY_ATTRS', 'dshstGetState', 'dshstInstallParts', 'dshstInstallFootToggle', 'dshstInstallWorkspaceIcons', 'DSHST_VERSION', 'dshstGetLayout', 'dshstSettingsOpenCleanup', 'dshstClearBodyPublications', 'DSHST_PART', 'SidebarRail', 'SidebarTunerSettingsPage', 'SidebarTunerSectionIcon', 'dshstGlyph', 'dshstRequestWorkspacePicker', 'dshstRequestWorkspaceColorPicker'],
    exports: [],
    entry: true,
  },
];

/** DEV-only addon, appended after plugin.js only in --dev builds. It
 * registers the optional dev-reload / visual-lab hooks through dev-hooks.js. */
export const DEV_PARTS = [
  {
    file: 'dev.js',
    deps: ['dshstDevHooks', 'DSHST_VERSION', 'dshstLog'],
    exports: [],
  },
];
