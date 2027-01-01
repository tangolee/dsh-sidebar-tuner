/**
 * Canonical source-module file lists (0.5.16 ESM build).
 *
 * The build no longer follows this list — esbuild follows static import graphs
 * from the entry (plugin.js, plus dev.js as a side-effect import in DEV). The
 * list exists for audits and static checks (host-contract audit, source CJK
 * and syntax checks) and is verified against src/ by scripts/check.mjs.
 */
export const PRODUCTION_FILES = [
  'host-contract.js',
  'bridge.js',
  'element.js',
  'meta.js',
  'dev-hooks.js',
  'i18n.js',
  'icons.js',
  'store.js',
  'picker-controls.js',
  'workspace-requests.js',
  'rail-geometry.js',
  'rail-drag.js',
  'rail-grip.js',
  'rail-actions.js',
  'newyear.js',
  'settings-opener.js',
  'rail-shared.js',
  'rail-overlays.js',
  'rail-overlays-view.js',
  'rail-surface-view.js',
  'rail-host.js',
  'timeline.js',
  'settings.js',
  'rail.js',
  'plugin.js',
];

/** DEV-only source modules, imported only by the --dev build entry. */
export const DEV_FILES = ['dev.js'];
