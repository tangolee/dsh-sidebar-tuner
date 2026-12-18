/* ---------------------------------------------------------------------------
 * Host bridge (minimal, alpha.1).
 *
 * The host's CSS-module hashes rotate every build (`wtg9ga_root`, `_77Pn0W_navCell`).
 * This bridge keeps only the local segment of each class token, maps the handful
 * of sidebar locals we care about to our own vocabulary, and writes the result
 * to `data-dshst-part="sidebar-root panel-list"`. Stylesheets match only that
 * attribute, never a hashed class.
 *
 * Local names are the only fragile input; if the host renames one, the part is
 * simply not written and the rule goes quiet instead of hitting a neighbour.
 * ------------------------------------------------------------------------- */
const DSHST_PART = 'data-dshst-part';
const DSHST_SKIN = 'data-dshst-ui';
const DSHST_LOCAL_RE = /^[A-Za-z][A-Za-z0-9]*$/;

/** Local CSS-module name -> our part token. Only stable, observed names. */
const DSHST_LOCAL_PARTS = Object.freeze({
  root: 'sidebar-root',
  collapsed: 'sidebar-collapsed',
  panelList: 'panel-list',
  logoRow: 'logo-row',
  brand: 'brand-button',
  newSessionRow: 'new-session-row',
  scrollRegion: 'scroll-region',
  regionArea: 'region-area',
  footArea: 'foot-area',
  footerActions: 'footer-actions',
  settingsArea: 'settings-area',
  centerCol: 'center-col',
});

/** Extract the local segment from `<hash>_<local>` or `_<hash>_<local>`. */
function dshstLocalName(token) {
  const parts = String(token).split('_');
  if (parts.length < 2) return null;
  const last = parts[parts.length - 1];
  if (parts[0] !== '') return DSHST_LOCAL_RE.test(last) ? last : null;
  return DSHST_LOCAL_RE.test(parts[1]) ? parts[1] : DSHST_LOCAL_RE.test(last) ? last : null;
}

/**
 * Walk the sidebar slot once and tag elements, then watch for later mounts and
 * class flips. One observer on body, coalesced through rAF; work is limited to
 * elements inside the sidebar slot.
 */
function dshstInstallParts() {
  if (typeof document === 'undefined' || document.body === null) return () => {};
  const SLOT = '[data-slot="sidebar"]';
  let frame = 0;
  const queue = new Set();

  const tag = (el) => {
    if (!el || el.nodeType !== 1 || !el.classList || el.classList.length === 0) return;
    let value = '';
    for (const token of el.classList) {
      const local = dshstLocalName(token);
      if (local === null) continue;
      const part = DSHST_LOCAL_PARTS[local];
      if (part === undefined) continue;
      if (value.split(' ').includes(part)) continue;
      value = value === '' ? part : value + ' ' + part;
    }
    if (value === '') {
      if (el.hasAttribute(DSHST_PART)) el.removeAttribute(DSHST_PART);
      return;
    }
    const next = value.split(' ').sort().join(' ');
    if (el.getAttribute(DSHST_PART) !== next) el.setAttribute(DSHST_PART, next);
  };

  const walk = (root) => {
    if (!root || root.nodeType !== 1) return;
    const slot = root.closest ? root.closest(SLOT) : null;
    if (slot === null && !(root.matches && root.matches(SLOT))) {
      // An added subtree may contain the sidebar slot itself.
      const inner = root.querySelector ? root.querySelector(SLOT) : null;
      if (inner === null) return;
      walk(inner);
      return;
    }
    const scope = root.matches && root.matches(SLOT) ? root : root;
    tag(scope);
    const all = scope.querySelectorAll ? scope.querySelectorAll('[class]') : [];
    for (const el of all) tag(el);
  };

  // Conversation center column lives outside the sidebar slot. Tag it (and
  // remounts) with its own token so typography rules never depend on a
  // CSS-module hash; tag() removes our attribute when the class is gone.
  const walkCenters = (root) => {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches('[class*="centerCol"]')) tag(root);
    if (!root.querySelectorAll) return;
    for (const el of root.querySelectorAll('[class*="centerCol"]')) tag(el);
  };

  const flush = () => {
    frame = 0;
    for (const node of queue) walk(node);
    queue.clear();
  };
  const schedule = (node) => {
    queue.add(node);
    if (frame !== 0) return;
    frame = window.requestAnimationFrame(flush);
  };

  const existing = document.querySelector(SLOT);
  if (existing !== null) walk(existing);
  walkCenters(document.body);

  let observer = null;
  try {
    observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes') {
          const el = record.target;
          if (el && el.nodeType === 1 && el.closest && el.closest(SLOT) !== null) schedule(el);
          else if (el && el.nodeType === 1) walkCenters(el);
          continue;
        }
        for (const node of record.addedNodes) {
          if (node.nodeType === 1) {
            schedule(node);
            walkCenters(node);
          }
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class'],
    });
  } catch (e) { /* tagging is best effort */ }

  return () => {
    if (observer !== null) observer.disconnect();
    if (frame !== 0) window.cancelAnimationFrame(frame);
    queue.clear();
    for (const el of document.querySelectorAll('[' + DSHST_PART + ']')) el.removeAttribute(DSHST_PART);
  };
}
