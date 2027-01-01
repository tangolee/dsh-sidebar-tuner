/* ---------------------------------------------------------------------------
 * Shared React element factory. Every part that needs `h` imports it from
 * here; settings.js and rail.js no longer declare their own copies.
 * ------------------------------------------------------------------------- */
export const h = React.createElement;
