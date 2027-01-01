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
const DSHST_LOCAL_RE = /^[A-Za-z][A-Za-z0-9]*$/;

/** Single registry of every production body data-* publication. React effects
 *  and the manual conflict cleanup both remove names from this table. */
const DSHST_BODY_ATTRS = Object.freeze({
  skin: 'data-dshst-ui',
  off: 'data-dshst-off',
  depth: 'data-dshst-depth',
  cardDepth: 'data-dshst-card-depth',
  treeScaled: 'data-dshst-tree-scaled',
  bodyLh: 'data-dshst-body-lh',
  bodyTrack: 'data-dshst-body-track',
  bodyWeightOn: 'data-dshst-body-weight-on',
  bodyFeats: 'data-dshst-body-feats',
  terminalLigatures: 'data-dshst-terminal-ligatures',
  rowHeight: 'data-dshst-row-height',
  rainbow: 'data-dshst-rainbow',
  footerScaled: 'data-dshst-footer-scaled',
  accountScaled: 'data-dshst-account-scaled',
  footFolded: 'data-dshst-foot-folded',
  nativeCollapsed: 'data-dshst-native-collapsed',
  timeline: 'data-dshst-timeline',
  timelinePos: 'data-dshst-timeline-pos',
});
const DSHST_SKIN = DSHST_BODY_ATTRS.skin;
/** Single registry of every production body CSS custom property. */
const DSHST_BODY_VARS = Object.freeze({
  railWidth: '--dshst-rail-w',
  listScale: '--dshst-list-scale',
  listScaleInv: '--dshst-list-scale-inv',
  contentLh: '--dshst-content-lh',
  bodyLetterSpacing: '--dshst-body-letter-spacing',
  bodyWeight: '--dshst-body-weight',
  fontFeatures: '--dshst-font-features',
  rowHeight: '--dshst-row-height',
  footerScale: '--dshst-footer-scale',
  accountScale: '--dshst-account-scale',
});
/** Remove every plugin-owned body attribute/variable. Used by the legacy
 *  conflict cleanup path, where React effects may still be mounted. */
function dshstClearBodyPublications() {
  try {
    if (typeof document === 'undefined' || !document.body) return;
    for (const name of Object.values(DSHST_BODY_ATTRS)) document.body.removeAttribute(name);
    for (const name of Object.values(DSHST_BODY_VARS)) document.body.style.removeProperty(name);
  } catch (e) { /* best effort on a partially mounted host */ }
}

/* Optional host services (layout / locale / contextMenus) are read on demand
 * instead of being listed in the plugin's `inject`. Their providers ship in a
 * later boot stage than `slots`; waiting for them delayed the whole mount. */
let dshstHostCtx = null;

/** Publish the host plugin context; read lazily by dshstLiveService. */
function dshstSetHostCtx(ctx) { dshstHostCtx = ctx || null; }
function dshstLiveService(name) {
  try {
    const ctx = dshstHostCtx;
    if (ctx && typeof ctx.get === 'function') return ctx.get(name) || null;
  } catch (e) { /* optional service: not provided (yet) */ }
  return null;
}
/** `ctx.layout` resolved at call time; null until the provider is active. */
function dshstGetLayout() {
  return dshstLiveService('layout');
}

/** Local CSS-module name -> our part token. Only stable, observed names. */
const DSHST_LOCAL_PARTS = Object.freeze({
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
    const scope = root;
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

  let centerObserver = null;
  let observedCenter = null;
  const attachCenters = () => {
    const center = document.querySelector('[class*="centerCol"]');
    if (!center) return;
    walkCenters(center);
    if (center === observedCenter && centerObserver !== null) return;
    if (centerObserver !== null) centerObserver.disconnect();
    observedCenter = center;
    centerObserver = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes') walkCenters(record.target);
        else for (const node of record.addedNodes) if (node.nodeType === 1) walkCenters(node);
      }
    });
    try {
      if (center.parentElement) centerObserver.observe(center.parentElement, { childList: true });
      centerObserver.observe(center, { attributes: true, attributeFilter: ['class'] });
    } catch (e) { /* best effort */ }
  };
  attachCenters();

  // Scope part tagging to the sidebar slot and centre-column shell only:
  // streaming conversation text mutates neither of those observers.
  // `attachedSlot` is set on the initial call for a slot found later (or
  // re-mounted): observers only report future mutations, so the subtree that
  // is already there has to be walked once by hand. Without this the parts
  // never get tagged when the shell mounts before the slot is found, and the
  // rail (which waits for a tagged scroll-region) stays hidden until some
  // unrelated class change happens to walk an ancestor.
  const stopSidebarWatch = dshstWatchSidebar((records, attachedSlot) => {
    if (attachedSlot) {
      walk(attachedSlot);
      attachCenters();
      return;
    }
    for (const record of records) {
      if (record.type === 'attributes') {
        const el = record.target;
        if (el && el.nodeType === 1) schedule(el);
        continue;
      }
      for (const node of record.addedNodes) if (node.nodeType === 1) schedule(node);
    }
    attachCenters();
  }, { attributes: true, attributeFilter: ['class'] });

  return () => {
    try { stopSidebarWatch(); } catch (e) {}
    if (centerObserver !== null) centerObserver.disconnect();
    if (frame !== 0) window.cancelAnimationFrame(frame);
    queue.clear();
    for (const el of document.querySelectorAll('[' + DSHST_PART + ']')) el.removeAttribute(DSHST_PART);
  };
}

/** The stable sidebar slot element; all plugin observers scope to it. */
function dshstSidebarSlot() {
  return document.querySelector('[data-slot="sidebar"]');
}

/**
 * Watch only the sidebar slot (#1 performance rule: conversation streaming
 * lives outside it, so its text mutations never wake plugin JS). If the slot
 * is not mounted yet, retry briefly and stop as soon as it appears; callbacks
 * are the owner's responsibility to coalesce via rAF.
 */
function dshstWatchSidebar(callback, options) {
  let observer = null;
  let observed = null;
  let retry = 0;
  let stopped = false;
  let baseOptions = { childList: true, subtree: true };
  if (options) baseOptions = Object.assign({}, baseOptions, options);
  const attach = () => {
    if (stopped) return;
    const slot = dshstSidebarSlot();
    if (!slot) {
      if (retry === 0) {
        retry = window.setInterval(() => {
          if (stopped) { window.clearInterval(retry); retry = 0; return; }
          if (dshstSidebarSlot()) { window.clearInterval(retry); retry = 0; attach(); }
        }, 200);
      }
      return;
    }
    if (slot === observed && observer !== null) return;
    if (observer !== null) observer.disconnect();
    observed = slot;
    observer = new MutationObserver((records) => {
      if (stopped) return;
      if (observed !== null && !observed.isConnected) { attach(); return; }
      callback(records);
    });
    try { observer.observe(slot, baseOptions); } catch (e) { /* best effort */ }
    // Tell the owner the slot is there now. The callback runs synchronously so
    // owners can do their first pass (tag, measure) before the next paint.
    try { callback([], slot); } catch (e) { /* best effort */ }
  };
  attach();
  return () => {
    stopped = true;
    if (retry !== 0) { try { window.clearInterval(retry); } catch (e) {} retry = 0; }
    if (observer !== null) observer.disconnect();
    observer = null;
    observed = null;
  };
}
