/* ---------------------------------------------------------------------------
 * Plugin metadata and logging (0.5.16): moved out of plugin.js so store.js
 * and settings.js do not depend on the plugin entry part just for these two.
 * ------------------------------------------------------------------------- */
export const DSHST_VERSION = '0.5.15';

export function dshstLog() {
  try {
    if (typeof console !== 'undefined' && typeof console.info === 'function') {
      console.info.apply(console, ['[dsh-sidebar-tuner]'].concat(Array.prototype.slice.call(arguments)));
    }
  } catch (e) { /* logging must never break the plugin */ }
}
