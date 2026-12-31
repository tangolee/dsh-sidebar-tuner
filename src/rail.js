/* ---------------------------------------------------------------------------
 * SidebarRail (0.5.0-alpha.3)
 *
 * Persistent self-drawn icon rail driven by the host's own `sidebar.panellist`
 * slot registry + `ctx.layout` service. Defaults are always the entry's OWN
 * icon component; a library icon is used only after the user picks one from
 * the right-click menu. Right-click also manages show/hide; drag reorders.
 * ------------------------------------------------------------------------- */
var h = React.createElement;
let dshstSlots = null;

function dshstUI(key, params) { return dshstT('ui', key, params); }

/** Curated swatches shown in the right-click colour card. The first sixteen
 * are vivid mid-tones; the last eight are deeper shades for light surfaces.
 * Native colour input and #rrggbb entry remain available for any other hue. */
const DSHST_COLOR_SWATCHES = Object.freeze([
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4',
  '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e',
  '#be123c', '#c2410c', '#a16207', '#15803d', '#0369a1', '#1d4ed8', '#6d28d9', '#475569',
]);

function dshstRailColorProps(colors, id) {
  const color = dshstNormalizeColor(colors && colors[id]);
  return color === null ? {} : { 'data-dshst-color': '', style: { '--dshst-rail-color': color } };
}

/** Localised picker label: curated Chinese names for zh, Lucide id otherwise. */
function dshstIconLabel(key) {
  const item = DSHST_LIBRARY[key];
  if (!item) return key;
  if (dshstLocaleBase() === 'zh') return item.name;
  const match = /lucide:([a-z0-9-]+)/i.exec(item.keys || '');
  const id = match ? match[1] : key;
  return id.split('-').map((part, index) => (index === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part)).join(' ');
}

function dshstEntryLabel(entry) {
  const options = (entry && entry.options) || {};
  let label = options.label;
  if (typeof label === 'function') {
    try { label = label(); } catch (e) { label = ''; }
  }
  if (label == null || label === '') label = options.title;
  if (label == null || label === '') label = options.id;
  return String(label == null ? '' : label);
}

/** Entries currently registered into the rail slot, deduped by id. */
function dshstReadEntries() {
  try {
    const source = dshstSlots && typeof dshstSlots.entriesOfSlot === 'function'
      ? dshstSlots.entriesOfSlot('sidebar.panellist')
      : [];
    const seen = new Set();
    const out = [];
    for (const entry of source || []) {
      const options = (entry && entry.options) || {};
      const id = options.id;
      if (typeof id !== 'string' || id === '' || seen.has(id)) continue;
      seen.add(id);
      const label = dshstEntryLabel(entry);
      out.push({ id, label, component: (entry && entry.component) || null, fallback: dshstGlyphName(id, label) });
    }
    return out;
  } catch (e) { return []; }
}

/** Native component by default; library glyph only when the user chose one. */
function dshstEntryGlyph(entry, selected, state, size) {
  const override = state && state.icons ? state.icons[entry.id] : undefined;
  if (typeof override === 'string' && override !== 'native' && DSHST_LIBRARY[override]) return dshstGlyph(override, size);
  if (entry.component) {
    try { return h(entry.component, { size, active: selected }); } catch (e) { /* fall through */ }
  }
  return dshstGlyph(entry.fallback || 'generic', size);
}

/* ------------------------------ tooltip ---------------------------------- */
function useRailTip() {
  const [tip, setTip] = React.useState(null);
  const timerRef = React.useRef(0);
  const shownRef = React.useRef(false);
  shownRef.current = tip !== null;
  const anchorRef = React.useRef(null);
  const hide = React.useCallback(() => {
    window.clearTimeout(timerRef.current); timerRef.current = 0; setTip(null);
  }, []);
  const place = React.useCallback((node, label) => {
    if (!node || typeof node.getBoundingClientRect !== 'function') return;
    const r = node.getBoundingClientRect();
    const left = Math.round(r.right) + 8;
    const top = Math.round(r.top + r.height / 2);
    setTip((prev) => (prev !== null && prev.left === left && prev.top === top && prev.label === label ? prev : { label, left, top }));
  }, []);
  const show = React.useCallback((node, label, immediate = false) => {
    if (!node || typeof label !== 'string' || label === '') return;
    window.clearTimeout(timerRef.current);
    anchorRef.current = { node, label };
    if (immediate || shownRef.current) place(node, label);
    else timerRef.current = window.setTimeout(() => place(node, label), 340);
  }, [place]);
  React.useEffect(() => () => window.clearTimeout(timerRef.current), []);
  React.useEffect(() => {
    if (tip === null) return undefined;
    const sync = () => {
      const anchor = anchorRef.current;
      if (anchor === null || !anchor.node.isConnected) { hide(); return; }
      place(anchor.node, anchor.label);
    };
    window.addEventListener('scroll', sync, true);
    window.addEventListener('resize', sync);
    return () => {
      window.removeEventListener('scroll', sync, true);
      window.removeEventListener('resize', sync);
    };
  }, [tip, hide, place]);
  const node = tip === null ? null : ReactDOM.createPortal(
    h('div', { className: 'dshst-railTip', role: 'tooltip', 'aria-hidden': 'true', style: { left: tip.left + 'px', top: tip.top + 'px' } }, tip.label),
    document.body,
  );
  return { show, hide, node };
}

/* --------------------------- native settings page ------------------------ */
const DSHST_SETTINGS_DIALOG = '[role="dialog"][aria-modal="true"][data-shortcut-modal="settings"]';
const DSHST_SETTINGS_SECTION = 'sidebar-tuner';
let dshstSettingsOpenCleanup = null;

/** Older hosts put Settings in the account menu. Its settings row is the first
 *  menuitem (verified in DSH 0.3.0-rc.5 and 0.4.0-rc.2 AccountMenu); target the
 *  open menu structurally instead of matching localized visible labels. */
function dshstLegacySettingsMenu() {
  try {
    const menus = Array.from(document.querySelectorAll('[role="menu"]'));
    return menus.find((menu) => !menu.hasAttribute('data-context-menu') && !menu.hasAttribute('data-model-menu')
      && menu.getAttribute('aria-hidden') !== 'true' && menu.querySelector('button[role="menuitem"]')) || null;
  } catch (e) { return null; }
}

/** Open the host Settings dialog on this plugin's section. Returns a cancel
 *  function; any previous pending opener is cancelled before starting anew. */
function dshstOpenSettings() {
  if (typeof dshstSettingsOpenCleanup === 'function') {
    try { dshstSettingsOpenCleanup(); } catch (e) { /* cancel stale opener */ }
  }
  let stopped = false;
  let pollTimer = 0;
  let menuTimer = 0;
  let menuObserver = null;
  const cleanup = () => {
    if (stopped) return;
    stopped = true;
    if (pollTimer !== 0) { try { window.clearInterval(pollTimer); } catch (e) { /* ignore */ } pollTimer = 0; }
    if (menuTimer !== 0) { try { window.clearTimeout(menuTimer); } catch (e) { /* ignore */ } menuTimer = 0; }
    if (menuObserver !== null) { try { menuObserver.disconnect(); } catch (e) { /* ignore */ } menuObserver = null; }
    if (dshstSettingsOpenCleanup === cleanup) dshstSettingsOpenCleanup = null;
  };
  dshstSettingsOpenCleanup = cleanup;
  const reveal = () => {
    if (stopped) return false;
    const dialog = document.querySelector(DSHST_SETTINGS_DIALOG);
    if (!dialog) return false;
    const items = Array.from(dialog.querySelectorAll('button, a, [role="tab"], [role="option"], [role="menuitem"]'));
    const item = items.find((el) => (el.textContent || '').trim() === DSHST_SETTINGS_SECTION)
      || items.find((el) => /sidebar-tuner/i.test(el.textContent || ''));
    if (item instanceof HTMLElement) { item.click(); return true; }
    return false;
  };
  const pollReveal = () => {
    let tries = 0;
    pollTimer = window.setInterval(() => {
      if (stopped) return;
      if (++tries > 30 || reveal()) cleanup();
    }, 60);
  };
  if (document.querySelector(DSHST_SETTINGS_DIALOG) !== null) {
    if (!reveal()) pollReveal();
    return cleanup;
  }
  const trigger = document.querySelector('[data-slot="sidebar"] button[aria-haspopup="dialog"]');
  if (trigger instanceof HTMLElement) {
    trigger.click();
    pollReveal();
    return cleanup;
  }
  // Builds that fold Settings into the account menu: open that menu, then
  // click its first menuitem as soon as the menu exists (MutationObserver,
  // no fixed wait, so the menu never lingers on screen).
  const menuTrigger = document.querySelector('[data-dshst-part~="foot-area"] button[aria-haspopup="menu"]')
    || document.querySelector('[data-slot="sidebar"] button[aria-haspopup="menu"]');
  if (menuTrigger instanceof HTMLElement) {
    if (menuTrigger.getAttribute('aria-expanded') !== 'true') menuTrigger.click();
    const finishMenuWatch = () => {
      if (menuObserver !== null) { try { menuObserver.disconnect(); } catch (e) { /* ignore */ } menuObserver = null; }
      if (menuTimer !== 0) { try { window.clearTimeout(menuTimer); } catch (e) { /* ignore */ } menuTimer = 0; }
    };
    const clickSettingsItem = () => {
      if (stopped) return false;
      const menu = dshstLegacySettingsMenu();
      const item = menu && menu.querySelector('button[role="menuitem"]');
      if (!(item instanceof HTMLElement)) return false;
      finishMenuWatch();
      item.click();
      pollReveal();
      return true;
    };
    if (!clickSettingsItem()) {
      menuObserver = new MutationObserver(() => { clickSettingsItem(); });
      try { menuObserver.observe(document.body, { childList: true, subtree: true }); } catch (e) { cleanup(); return cleanup; }
      menuTimer = window.setTimeout(finishMenuWatch, 1000);
    }
    return cleanup;
  }
  cleanup();
  return cleanup;
}

/* --------------------------- footer fold toggle --------------------------- */
// Injects a slim chevron bar as the first child of the native foot area, above
  // footerActions (footer action widgets, e.g. billing/quota cards) and above settingsArea (avatar). Folded
// state hides only footerActions via body[data-dshst-foot-folded]; the avatar
// stays. State lives in store.footFolded and mirrors legacy dst-foot-folded.
function dshstInstallFootToggle() {
  let button = null;
  let stopWatch = null;
  let frame = 0;
  const sync = () => {
    if (!button) return;
    const folded = dshstGetState().footFolded === true;
    button.setAttribute('aria-expanded', folded ? 'false' : 'true');
    const label = dshstUI(folded ? 'footer.expand' : 'footer.collapse');
    button.setAttribute('aria-label', label);
    button.title = label;
  };
  const onClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dshstSetState((s) => { s.footFolded = !s.footFolded; return s; });
    sync();
  };
  const ensure = () => {
    frame = 0;
    const foot = document.querySelector('[data-dshst-part~="foot-area"]');
    if (!foot) return;
    if (button && button.parentElement === foot) return;
    if (button && button.parentElement) button.remove();
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'dshst-footToggle';
    button.setAttribute('data-dshst-foot-toggle', '');
    button.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>';
    button.addEventListener('click', onClick);
    foot.insertBefore(button, foot.firstChild);
    sync();
  };
  const schedule = () => { if (frame === 0) frame = window.requestAnimationFrame(ensure); };
  ensure();
  const unsubscribe = dshstSubscribeState(sync);
  let unsubscribeLocale = null;
  try {
    const service = dshstLocaleLive();
    if (service && typeof service.subscribe === 'function') unsubscribeLocale = service.subscribe(sync);
  } catch (e) { unsubscribeLocale = null; }
  dshstLocaleWaiters.add(sync);
  try {
    // Scoped to the sidebar slot: streaming conversation text never wakes it.
    // attributes: the bridge tags footArea after the sidebar DOM already exists.
    stopWatch = dshstWatchSidebar(schedule, { attributes: true, attributeFilter: ['data-dshst-part'] });
  } catch (e) { stopWatch = null; }
  return () => {
    if (typeof stopWatch === 'function') { try { stopWatch(); } catch (e) {} }
    if (frame !== 0) window.cancelAnimationFrame(frame);
    unsubscribe();
    dshstLocaleWaiters.delete(sync);
    if (typeof unsubscribeLocale === 'function') { try { unsubscribeLocale(); } catch (e) {} }
    if (button) {
      button.removeEventListener('click', onClick);
      if (button.parentElement) button.remove();
      button = null;
    }
  };
}

/* --------------------- workspace folder icon customisation ---------------- */
// The native workspace menu contributions (registered through ctx.contextMenus)
// share one pending-request bus. The mounted rail subscribes once and routes
// "icon" requests to the icon picker and "color" requests to the colour card.
const dshstWorkspaceRequestBus = dshstCreatePickerRequestBus();
function dshstRequestWorkspaceTarget(kind, target) {
  if (!target || target.workspaceId === undefined || target.workspaceId === null) return false;
  const id = String(target.workspaceId);
  const label = String(target.displayTitle || target.path || id);
  return dshstWorkspaceRequestBus.request(kind, { id, label });
}
function dshstRequestWorkspacePicker(target) { return dshstRequestWorkspaceTarget('icon', target); }
function dshstRequestWorkspaceColorPicker(target) { return dshstRequestWorkspaceTarget('color', target); }
function dshstSubscribeWorkspaceRequests(listener) { return dshstWorkspaceRequestBus.subscribe(listener); }

// Replace the glyph of workspace folder icons in the session tree without
// touching React's own children: tag the native folder slot and hide its svg
// via CSS, append one serialised library svg. A body childList observer
// re-applies after React remounts/toggles rows; store changes drive updates.
function dshstInstallWorkspaceIcons() {
  let stopWatch = null;
  let frame = 0;
  let unsubscribe = null;
  const folderClass = /(?:^|[\s_-])folder(?:$|[\s_-])/;
  const isSessionRow = (node) => Boolean(node) && typeof node.getAttribute === 'function'
    && String(node.getAttribute('data-row-key') || '').startsWith('session:');
  // DSH wraps each ProjectRow/SessionRow in a HoverCard root span, so the
  // session rows owned by a workspace sit one wrapper below the group section.
  // Accept a bare row too (fixtures / a host without the wrapper) and only
  // inspect one wrapper level, so nested workspaces stay with their own group.
  const directSessionRows = (container) => {
    const out = [];
    if (!container || !container.children) return out;
    for (const child of container.children) {
      if (isSessionRow(child)) out.push(child);
      else if (child && child.children) {
        for (const grandchild of child.children) if (isSessionRow(grandchild)) out.push(grandchild);
      }
    }
    return out;
  };
  const clearTone = (node) => {
    node.removeAttribute('data-dshst-rainbow-index');
    node.removeAttribute('data-dshst-rainbow-custom');
    if (node.style && typeof node.style.removeProperty === 'function') node.style.removeProperty('--dshst-rainbow');
  };
  const markTone = (node, tone, color) => {
    node.setAttribute('data-dshst-rainbow-index', String(tone));
    if (color !== null) {
      node.setAttribute('data-dshst-rainbow-custom', '');
      if (node.style && typeof node.style.setProperty === 'function') node.style.setProperty('--dshst-rainbow', color);
    } else {
      node.removeAttribute('data-dshst-rainbow-custom');
      if (node.style && typeof node.style.removeProperty === 'function') node.style.removeProperty('--dshst-rainbow');
    }
  };
  const applyAll = () => {
    frame = 0;
    let icons = {};
    let rainbow = false;
    let followSessions = false;
    let workspaceColors = {};
    try {
      const state = dshstGetState();
      // While the master switch is off, strip any custom folder glyphs so the
      // native session tree is shown untouched (preferences stay in the store).
      if (state.enabled !== false) {
        icons = state.workspaceIcons || {};
        rainbow = DSHST_RAINBOW_MODES.includes(state.rainbowFolders) && state.rainbowFolders !== 'off';
        followSessions = state.rainbowActiveSession !== false;
        workspaceColors = state.workspaceColors || {};
      }
    } catch (e) { icons = {}; rainbow = false; followSessions = false; }
    const rows = document.querySelectorAll('[data-row-key^="workspace:"]');
    let tone = 0;
    for (const row of rows) {
      const rowKey = row.getAttribute('data-row-key') || '';
      const id = rowKey.slice('workspace:'.length);
      // A workspace row and the session rows directly inside its group share
      // one tone (and optional custom colour). The row is wrapped by HoverCard,
      // so climb to the group section that contains session rows. Nested
      // workspace groups live under an intermediate div and are tagged on
      // their own iteration instead of inheriting the parent's tone.
      const toneIndex = tone % DSHST_RAINBOW_TONES;
      tone += 1;
      const custom = rainbow ? dshstNormalizeColor(workspaceColors[id]) : null;
      if (rainbow) markTone(row, toneIndex, custom);
      else clearTone(row);
      let group = row.parentElement || null;
      for (let depth = 0; depth < 4 && group && group.parentElement && directSessionRows(group).length === 0; depth += 1) {
        group = group.parentElement;
      }
      for (const sessionRow of directSessionRows(group)) {
        if (rainbow && followSessions) markTone(sessionRow, toneIndex, custom);
        else clearTone(sessionRow);
      }
      const key = typeof icons[id] === 'string' ? icons[id] : null;
      let folder = null;
      for (const child of row.children) {
        if (child.tagName === 'SPAN' && folderClass.test(String(child.className || ''))) { folder = child; break; }
      }
      if (!folder) continue;
      const valid = key !== null && Object.prototype.hasOwnProperty.call(DSHST_LIBRARY, key);
      const existing = folder.querySelector(':scope > .dshst-wsGlyphNode');
      if (!valid) {
        if (folder.hasAttribute('data-dshst-ws-icon')) folder.removeAttribute('data-dshst-ws-icon');
        if (existing) existing.remove();
        continue;
      }
      if (folder.getAttribute('data-dshst-ws-icon') !== key) folder.setAttribute('data-dshst-ws-icon', key);
      if (!existing) {
        const node = document.createElement('span');
        node.className = 'dshst-wsGlyphNode';
        node.setAttribute('data-key', key);
        node.innerHTML = dshstGlyphMarkup(key, 16);
        folder.appendChild(node);
      } else if (existing.getAttribute('data-key') !== key) {
        existing.setAttribute('data-key', key);
        existing.innerHTML = dshstGlyphMarkup(key, 16);
      }
    }
  };
  const schedule = () => { if (frame === 0) frame = window.requestAnimationFrame(applyAll); };
  applyAll();
  try { unsubscribe = dshstSubscribeState(schedule); } catch (e) { unsubscribe = null; }
  try { stopWatch = dshstWatchSidebar(schedule); } catch (e) { stopWatch = null; }
  return () => {
    if (typeof stopWatch === 'function') { try { stopWatch(); } catch (e) {} }
    if (frame !== 0) window.cancelAnimationFrame(frame);
    if (typeof unsubscribe === 'function') { try { unsubscribe(); } catch (e) {} }
    const nodes = document.querySelectorAll('[data-dshst-ws-icon]');
    for (const folder of nodes) {
      folder.removeAttribute('data-dshst-ws-icon');
      const glyph = folder.querySelector(':scope > .dshst-wsGlyphNode');
      if (glyph) glyph.remove();
    }
    for (const row of document.querySelectorAll('[data-dshst-rainbow-index]')) clearTone(row);
  };
}

/* ------------------------------ main rail -------------------------------- */
function SidebarRail(props) {
  dshstUseLocaleRevision();
  const usePanelInfo = props && props.usePanelInfo;
  const active = usePanelInfo((info) => (info && info.activePanelId != null ? info.activePanelId : null));
  const store = useDshstRailStore();
  const entries = useDshstRailEntries();
  const navRef = React.useRef(null);
  const { geom, collapsed: collapsedState, collapsedBox, footerTop, railHeight } = useDshstRailGeometry(navRef, store.footFolded);
  useDshstTimelineAppearance(store);
  const tip = useRailTip();
  const overlays = useDshstRailOverlays(tip);
  const { menu, picker, wsPicker, colorPicker, menuRef } = overlays;

  useDshstRailBodyPublishers(store);

  const ordered = dshstOrderEntries(entries, store.order);
  const hiddenSet = new Set(store.hidden);
  const visibleAll = ordered.filter((entry) => !hiddenSet.has(entry.id));
  const drag = useDshstRailDrag({
    navRef,
    ordered,
    visibleAll,
    hideTip: tip.hide,
    blocked: overlays.anyOpen,
    commitOrder: (order) => dshstSetState((s) => { s.order = order; return s; }),
  });
  const { dragRef } = drag;
  const {
    select, toggleHidden, resetState, pickIcon, pickWorkspaceIcon, pickColor,
    foldRail, unfoldRail, tipBind,
  } = useDshstRailActions({ tip, overlays, dragRef });

  const homeLabel = dshstUI('home');
  const navLabel = dshstUI('nav');
  const collapsed = collapsedState;
  // Collapsed inherits the expanded rail's style — one setting drives both:
  //   railStyle = 'default' (compact native) → native collapse scheme: on
  //       collapse the rail docks to the host's collapsed position at the top
  //       (40px column, 36px buttons, primary ink), still self-drawn so the
  //       right-click menu / icon picking keep working.
  //   railStyle = 'floating' (floating capsule) → floating scheme: on collapse
  //       the rail stays exactly where it was during expansion; only the
  //       session area shrinks while the host expands the content area.
  const floatingStyle = store.railStyle === 'floating';
  const nativeCollapsed = collapsed && !floatingStyle;
  // Collapsed Floating rail may retract itself when it would cover the timeline:
  // only the slim restore handle at the very left edge stays. Expanding the
  // sidebar shows the full rail again; the retracted preference is remembered
  // for the next collapse.
  const foldedFloating = floatingStyle && collapsed && store.railFolded === true;
  const grip = useDshstRailGripMove({
    navRef, geom, collapsedBox, nativeCollapsed, floatingStyle,
    enabled: store.enabled !== false, storedOffset: store.floatingOffset,
    footerTop, railHeight, hideTip: tip.hide,
  });
  const { railLeftPx, railTopPx, railMaxHeightPx } = grip.placement;
  // Native collapsed scheme reproduces the host rail geometry (40px column,
  // 36px buttons, 2px gap). Floating/Floating keeps the width setting and anchor.
  const railWidthPx = nativeCollapsed ? 40 : (DSHST_RAIL_WIDTHS[store.railWidth] || DSHST_RAIL_WIDTHS.comfortable);
  const iconPx = DSHST_ICON_SIZES[store.iconSize] || DSHST_ICON_SIZES.medium;
  useDshstNativeCollapsedFlag(store.enabled !== false, nativeCollapsed);
  const newYear = useDshstNewYearSpark({
    available: geom !== null && store.enabled !== false && !foldedFloating,
    navRef,
  });

  // Master switch off: render none of the plugin's overlay UI (rail, tips,
  // menus, icon pickers, drag ghost, collapsed restore handle). All hooks
  // above still run so the switch can bring the rail back without a remount.
  if (store.enabled === false) return null;

  return h(RailSurfaceView, {
    floatingStyle, nativeCollapsed, collapsed, foldedFloating, geom,
    railLeftPx, railTopPx, railMaxHeightPx, railWidthPx, iconPx,
    store, active, visible: drag.visible, ordered, hiddenSet, homeLabel, navLabel,
    drag, overlays, grip, tipBind, hideTip: tip.hide, select, foldRail, unfoldRail,
    menu, picker, wsPicker, colorPicker, menuRef,
    pickIcon, pickWorkspaceIcon, pickColor, toggleHidden, resetState,
    navRef, tipNode: tip.node, newYear,
  });
}
