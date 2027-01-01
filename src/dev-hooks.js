/* ---------------------------------------------------------------------------
 * Optional DEV hooks (0.5.16). Production bundles carry this null-filled
 * registry only; when src/dev.js is part of a DEV build it registers its
 * dev-reload and visual-lab entry points here after all parts are defined.
 * Production parts therefore never reference undeclared globals.
 * ------------------------------------------------------------------------- */
export const dshstDevHooks = {
  startReload: null,
  startPanel: null,
  panelIsOpen: null,
  panelSubscribe: null,
  panelSetOpen: null,
};
