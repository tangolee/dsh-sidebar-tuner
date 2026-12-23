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
function dshstOpenSettings() {
  const DIALOG = '[role="dialog"][aria-modal="true"][data-shortcut-modal="settings"]';
  const reveal = () => {
    const dialog = document.querySelector(DIALOG);
    if (!dialog) return false;
    const items = Array.from(dialog.querySelectorAll('button, a, [role="tab"], [role="option"], [role="menuitem"]'));
    const item = items.find((el) => (el.textContent || '').trim() === 'sidebar-tuner')
      || items.find((el) => /sidebar-tuner/i.test(el.textContent || ''));
    if (item instanceof HTMLElement) { item.click(); return true; }
    return false;
  };
  const pollReveal = () => {
    let tries = 0;
    const timer = window.setInterval(() => {
      if (reveal() || ++tries > 30) window.clearInterval(timer);
    }, 60);
  };
  if (document.querySelector(DIALOG) !== null) { reveal(); return; }
  const trigger = document.querySelector('[data-slot="sidebar"] button[aria-haspopup="dialog"]');
  if (trigger instanceof HTMLElement) {
    trigger.click();
    pollReveal();
    return;
  }
  // Builds that fold Settings into the account menu: open that menu, then
  // click its Settings row as soon as it exists (MutationObserver, no fixed
  // wait, so the menu never lingers on screen).
  const menuTrigger = document.querySelector('[data-dshst-part~="foot-area"] button[aria-haspopup="menu"]')
    || document.querySelector('[data-slot="sidebar"] button[aria-haspopup="menu"]');
  if (menuTrigger instanceof HTMLElement) {
    if (menuTrigger.getAttribute('aria-expanded') !== 'true') menuTrigger.click();
    let timer = 0;
    const clickSettingsItem = () => {
      const items = Array.from(document.querySelectorAll('[role="menu"] [role="menuitem"], [role="menu"] [role="menuitemradio"], [role="menu"] button, [role="menu"] a'));
      const item = items.find((el) => /设置|偏好|設定|環境設定|Configuración|Preferencias|Paramètres|Préférences|Einstellungen|Präferenzen|Настройки|Параметры|Configurações|Preferências|Settings|Preferences/i.test(el.textContent || ''));
      if (!(item instanceof HTMLElement)) return false;
      observer.disconnect();
      if (timer !== 0) window.clearTimeout(timer);
      item.click();
      pollReveal();
      return true;
    };
    const observer = new MutationObserver(() => { clickSettingsItem(); });
    if (!clickSettingsItem()) {
      observer.observe(document.body, { childList: true, subtree: true });
      timer = window.setTimeout(() => { observer.disconnect(); }, 1000);
    }
  }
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
// The native workspace menu contribution (registered through ctx.contextMenus)
// calls dshstRequestWorkspacePicker; the mounted rail opens the shared picker.
let dshstPendingWorkspaceTarget = null;
const dshstWorkspacePickerListeners = new Set();
function dshstRequestWorkspacePicker(target) {
  if (!target || target.workspaceId === undefined || target.workspaceId === null) return;
  const id = String(target.workspaceId);
  const label = String(target.displayTitle || target.path || id);
  const request = { id, label };
  let delivered = false;
  for (const listener of Array.from(dshstWorkspacePickerListeners)) {
    try { if (listener(request) !== false) delivered = true; } catch (e) { /* ignore listener failure */ }
  }
  dshstPendingWorkspaceTarget = delivered ? null : request;
}
function dshstSubscribeWorkspacePicker(listener) {
  dshstWorkspacePickerListeners.add(listener);
  if (dshstPendingWorkspaceTarget !== null) {
    const pending = dshstPendingWorkspaceTarget;
    dshstPendingWorkspaceTarget = null;
    try { listener(pending); } catch (e) { /* ignore */ }
  }
  return () => dshstWorkspacePickerListeners.delete(listener);
}

// Right-click colour card for a workspace: queued like the icon picker so a
// menu request that arrives before the rail mounts is delivered on mount.
let dshstPendingWorkspaceColorTarget = null;
const dshstWorkspaceColorListeners = new Set();
function dshstRequestWorkspaceColorPicker(target) {
  if (!target || target.workspaceId === undefined || target.workspaceId === null) return;
  const id = String(target.workspaceId);
  const label = String(target.displayTitle || target.path || id);
  const request = { id, label };
  let delivered = false;
  for (const listener of Array.from(dshstWorkspaceColorListeners)) {
    try { if (listener(request) !== false) delivered = true; } catch (e) { /* ignore listener failure */ }
  }
  dshstPendingWorkspaceColorTarget = delivered ? null : request;
}
function dshstSubscribeWorkspaceColorPicker(listener) {
  dshstWorkspaceColorListeners.add(listener);
  if (dshstPendingWorkspaceColorTarget !== null) {
    const pending = dshstPendingWorkspaceColorTarget;
    dshstPendingWorkspaceColorTarget = null;
    try { listener(pending); } catch (e) { /* ignore */ }
  }
  return () => dshstWorkspaceColorListeners.delete(listener);
}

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
  const [entries, setEntries] = React.useState(() => dshstReadEntries());
  const [store, setStore] = React.useState(() => dshstGetState());
  const navRef = React.useRef(null);
  const { geom, collapsed: collapsedState, collapsedBox, footerTop, railHeight } = useDshstRailGeometry(navRef, store.footFolded);
  useDshstTimelineAppearance(store);
  const tip = useRailTip();
  const overlays = useDshstRailOverlays(tip);
  const { menu, picker, wsPicker, colorPicker, menuRef } = overlays;

  React.useEffect(() => dshstSubscribeState(setStore), []);

  // Master switch (0.5.2). data-dshst-ui stays on so this plugin's own settings
  // page keeps its styling while management is off; data-dshst-off suppresses
  // every change to the native sidebar. The stored preferences stay intact.
  React.useEffect(() => {
    const b = document.body;
    if (store.enabled === false) b.setAttribute('data-dshst-off', '');
    else b.removeAttribute('data-dshst-off');
    return () => { try { b.removeAttribute('data-dshst-off'); } catch (e) { /* ignore */ } };
  }, [store.enabled]);

  // Publish the chosen rail width to the sidebar subtree so the expanded
  // workspace/session area reserves exactly this left gutter (cold-start safe:
  // the shipped region area starts at the sidebar's own inset, not at ours).
  React.useEffect(() => {
    const width = DSHST_RAIL_WIDTHS[store.railWidth] || DSHST_RAIL_WIDTHS.comfortable;
    if (store.enabled !== false) document.body.style.setProperty('--dshst-rail-w', width + 'px');
    else document.body.style.removeProperty('--dshst-rail-w');
    return () => { try { document.body.style.removeProperty('--dshst-rail-w'); } catch (e) { /* ignore */ } };
  }, [store.railWidth, store.enabled]);

  // Session-tree zoom + body typography are published as body variables and
  // presence attributes; removing them returns the shipped look immediately.
  React.useEffect(() => {
    const b = document.body;
    const on = store.enabled !== false;
    if (on && store.listScale !== 1) {
      b.style.setProperty('--dshst-list-scale', String(store.listScale));
      b.style.setProperty('--dshst-list-scale-inv', String(1 / store.listScale));
      b.setAttribute('data-dshst-tree-scaled', '');
    }
    if (on && store.contentLineHeight > 0) {
      b.style.setProperty('--dshst-content-lh', String(store.contentLineHeight));
      b.setAttribute('data-dshst-body-lh', '');
    }
    if (on && store.letterSpacing !== 0) {
      b.style.setProperty('--dshst-body-letter-spacing', store.letterSpacing + 'em');
      b.setAttribute('data-dshst-body-track', '');
    }
    if (on && store.fontWeight > 0) {
      b.style.setProperty('--dshst-body-weight', String(store.fontWeight));
      b.setAttribute('data-dshst-body-weight-on', '');
    }
    if (on && store.fontFeatures.length > 0) {
      b.style.setProperty('--dshst-font-features', store.fontFeatures.map((name) => '"' + name + '" 1').join(', '));
      b.setAttribute('data-dshst-body-feats', '');
    }
    if (on && store.terminalLigatures === true) b.setAttribute('data-dshst-terminal-ligatures', '');
    return () => {
      b.removeAttribute('data-dshst-tree-scaled');
      b.removeAttribute('data-dshst-body-lh');
      b.removeAttribute('data-dshst-body-track');
      b.removeAttribute('data-dshst-body-weight-on');
      b.removeAttribute('data-dshst-body-feats');
      b.removeAttribute('data-dshst-terminal-ligatures');
      b.style.removeProperty('--dshst-list-scale');
      b.style.removeProperty('--dshst-list-scale-inv');
      b.style.removeProperty('--dshst-content-lh');
      b.style.removeProperty('--dshst-body-letter-spacing');
      b.style.removeProperty('--dshst-body-weight');
      b.style.removeProperty('--dshst-font-features');
    };
  }, [store.enabled, store.listScale, store.contentLineHeight, store.letterSpacing, store.fontWeight, store.fontFeatures.join(','), store.terminalLigatures]);

  // Session-tree row density: only rows (workspace + sessions), not search
  // result cards or footers; default 32px matches the shipped rows exactly.
  React.useEffect(() => {
    const b = document.body;
    if (store.enabled !== false && store.rowHeight !== 32) {
      b.style.setProperty('--dshst-row-height', store.rowHeight + 'px');
      b.setAttribute('data-dshst-row-height', '');
    }
    return () => {
      b.removeAttribute('data-dshst-row-height');
      b.style.removeProperty('--dshst-row-height');
    };
  }, [store.rowHeight, store.enabled]);

  // Workspace rainbow folders (0.5.3-alpha.0). The mode gates the stylesheet;
  // dshstInstallWorkspaceIcons tags each workspace row with its six-colour
  // cycle position. Switching off removes both, leaving the native tree.
  React.useEffect(() => {
    const b = document.body;
    const mode = DSHST_RAINBOW_MODES.includes(store.rainbowFolders) ? store.rainbowFolders : 'off';
    if (store.enabled !== false && mode !== 'off') b.setAttribute('data-dshst-rainbow', mode);
    else b.removeAttribute('data-dshst-rainbow');
    return () => { try { b.removeAttribute('data-dshst-rainbow'); } catch (e) { /* ignore */ } };
  }, [store.rainbowFolders, store.enabled]);

  // Footer scales: the generic footer actions area (sidebar.footer.action —
  // where plugins such as billing cards render; includes our fold bar) and the
  // account entry are zoomed independently. Only those two regions are touched;
  // the session tree and the icon rail keep their own scales. With no plugin
  // filling the footer actions slot the area is empty, so the footer scale is a
  // harmless no-op apart from the fold bar.
  React.useEffect(() => {
    const b = document.body;
    const on = store.enabled !== false;
    if (on && store.footerScale !== 1) {
      b.style.setProperty('--dshst-footer-scale', String(store.footerScale));
      b.setAttribute('data-dshst-footer-scaled', '');
    }
    if (on && store.accountScale !== 1) {
      b.style.setProperty('--dshst-account-scale', String(store.accountScale));
      b.setAttribute('data-dshst-account-scaled', '');
    }
    return () => {
      b.removeAttribute('data-dshst-footer-scaled');
      b.removeAttribute('data-dshst-account-scaled');
      b.style.removeProperty('--dshst-footer-scale');
      b.style.removeProperty('--dshst-account-scale');
    };
  }, [store.footerScale, store.accountScale, store.enabled]);

  // Footer actions fold state lives on body for the CSS gate.
  React.useEffect(() => {
    if (store.enabled !== false && store.footFolded) document.body.setAttribute('data-dshst-foot-folded', '');
    else document.body.removeAttribute('data-dshst-foot-folded');
    return () => { try { document.body.removeAttribute('data-dshst-foot-folded'); } catch (e) { /* ignore */ } };
  }, [store.footFolded, store.enabled]);

  React.useEffect(() => {
    const refresh = () => setEntries(dshstReadEntries());
    refresh();
    let off = null;
    try {
      if (dshstSlots && typeof dshstSlots.subscribe === 'function') {
        const result = dshstSlots.subscribe('sidebar.panellist', refresh);
        if (typeof result === 'function') off = result;
        else if (result && typeof result.dispose === 'function') off = () => { try { result.dispose(); } catch (e) {} };
      }
    } catch (e) { /* best effort */ }
    return () => { if (off) { try { off(); } catch (e) {} } };
  }, []);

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
  const { visible, dragId, dragRef, ghostRef, itemRefs } = drag;

  const select = React.useCallback((id) => {
    tip.hide();
    try {
      const layout = dshstGetLayout();
      if (id === null) {
        const drawer = document.querySelector('[data-sidebar-drawer]');
        if (drawer !== null && layout && typeof layout.toggleSidebar === 'function') { layout.toggleSidebar(); return; }
      }
      if (layout && typeof layout.selectPanel === 'function') layout.selectPanel(id);
      if (id === null) document.dispatchEvent(new CustomEvent('dsh-panel-activate', { detail: null }));
    } catch (e) { /* navigation failures must never break the rail */ }
  }, []);

  const toggleHidden = (id) => {
    dshstSetState((s) => {
      if (s.hidden.includes(id)) s.hidden = s.hidden.filter((x) => x !== id);
      else s.hidden = s.hidden.concat(id);
      return s;
    });
  };
  const resetState = () => { dshstSetState((s) => { s.order = []; s.hidden = []; s.icons = {}; s.railColors = {}; s.qoderOffset = 0; s.railFolded = false; return s; }); };
  const pickIcon = (id, key) => {
    dshstSetState((s) => {
      if (key === 'native') delete s.icons[id];
      else s.icons[id] = key;
      return s;
    });
    overlays.closePicker();
  };
  const pickWorkspaceIcon = (id, key) => {
    dshstSetState((s) => {
      if (!s.workspaceIcons || typeof s.workspaceIcons !== 'object') s.workspaceIcons = {};
      if (key === 'native') delete s.workspaceIcons[id];
      else s.workspaceIcons[id] = key;
      return s;
    });
    overlays.closeWsPicker();
  };
  const pickColor = (choice) => {
    if (colorPicker === null) return;
    const color = choice === null ? null : dshstNormalizeColor(choice);
    if (choice !== null && color === null) return;
    dshstSetState((s) => {
      if (colorPicker.kind === 'workspace') {
        if (!s.workspaceColors || typeof s.workspaceColors !== 'object') s.workspaceColors = {};
        if (color === null) delete s.workspaceColors[colorPicker.id];
        else {
          s.workspaceColors[colorPicker.id] = color;
          if (!DSHST_RAINBOW_MODES.includes(s.rainbowFolders) || s.rainbowFolders === 'off') s.rainbowFolders = 'icons';
        }
      } else {
        if (!s.railColors || typeof s.railColors !== 'object') s.railColors = {};
        if (color === null) delete s.railColors[colorPicker.id];
        else s.railColors[colorPicker.id] = color;
      }
      return s;
    });
    overlays.closeColorPicker();
  };

  const homeLabel = dshstUI('home');
  const navLabel = dshstUI('nav');
  const collapsed = collapsedState;
  // Collapsed inherits the expanded rail's style — one setting drives both:
  //   railStyle = 'default' (compact native) → native collapse scheme: on
  //       collapse the rail docks to the host's collapsed position at the top
  //       (40px column, 36px buttons, primary ink), still self-drawn so the
  //       right-click menu / icon picking keep working.
  //   railStyle = 'qoder' (floating capsule) → floating scheme: on collapse
  //       the rail stays exactly where it was during expansion; only the
  //       session area shrinks while the host expands the content area.
  const qoderStyle = store.railStyle === 'qoder';
  const nativeCollapsed = collapsed && !qoderStyle;
  // Collapsed Qoder rail may retract itself when it would cover the timeline:
  // only the slim restore handle at the very left edge stays. Expanding the
  // sidebar shows the full rail again; the retracted preference is remembered
  // for the next collapse.
  const foldedFloating = qoderStyle && collapsed && store.railFolded === true;
  const grip = useDshstRailGripMove({
    navRef, geom, collapsedBox, nativeCollapsed, qoderStyle,
    enabled: store.enabled !== false, storedOffset: store.qoderOffset,
    footerTop, railHeight, hideTip: tip.hide,
  });
  const { railLeftPx, railTopPx, railMaxHeightPx } = grip.placement;
  const foldRail = () => {
    tip.hide(); overlays.closeAll();
    dshstSetState((s) => { s.railFolded = true; return s; });
  };
  const unfoldRail = () => {
    tip.hide();
    dshstSetState((s) => { s.railFolded = false; return s; });
  };
  // Native collapsed scheme reproduces the host rail geometry (40px column,
  // 36px buttons, 2px gap). Floating/Qoder keeps the width setting and anchor.
  const railWidthPx = nativeCollapsed ? 40 : (DSHST_RAIL_WIDTHS[store.railWidth] || DSHST_RAIL_WIDTHS.comfortable);
  const iconPx = DSHST_ICON_SIZES[store.iconSize] || DSHST_ICON_SIZES.medium;
  // Native compact collapsed: the host hides its sidebar column completely
  // (main content starts at x=0), while our docked rail still occupies
  // x=8..48. Publish the state so CSS reserves that 48px column for the centre
  // column; otherwise the rail paints over the conversation title and tabs.
  React.useEffect(() => {
    if (store.enabled !== false && nativeCollapsed) document.body.setAttribute('data-dshst-native-collapsed', '');
    else document.body.removeAttribute('data-dshst-native-collapsed');
    return () => { try { document.body.removeAttribute('data-dshst-native-collapsed'); } catch (e) { /* ignore */ } };
  }, [nativeCollapsed, store.enabled]);
  const tipBind = (label) => ({
    onPointerEnter: (event) => { if (event.pointerType === 'touch' || dragRef.current !== null) return; tip.show(event.currentTarget, label); },
    onPointerLeave: () => tip.hide(),
    onPointerCancel: () => tip.hide(),
    onFocus: (event) => { if (event.currentTarget.matches(':focus-visible')) tip.show(event.currentTarget, label, true); },
    onBlur: () => tip.hide(),
  });

  // Master switch off: render none of the plugin's overlay UI (rail, tips,
  // menus, icon pickers, drag ghost, collapsed restore handle). All hooks
  // above still run so the switch can bring the rail back without a remount.
  if (store.enabled === false) return null;

  const children = [];
  if (qoderStyle) {
    const gripLabel = dshstUI('grip');
    children.push(h('div', Object.assign({
      key: 'grip', className: 'dshst-railGrip', role: 'button', tabIndex: 0, 'aria-label': gripLabel,
      onPointerDown: grip.onGripDown, onPointerMove: grip.onGripMove,
      onPointerUp: (event) => grip.onGripEnd(event, true), onPointerCancel: (event) => grip.onGripEnd(event, false),
      onKeyDown: grip.onGripKey,
    }, tipBind(gripLabel)), dshstGlyph('ellipsis', 12)));
  }
  const homeSelected = active === null;
  const railColors = store.railColors || {};
  children.push(
    h('button', Object.assign({
      key: 'home', type: 'button', className: 'dshst-railBtn dshst-home' + (homeSelected ? ' is-active' : ''), 'aria-label': homeLabel, 'data-dshst-id': 'home',
      'aria-current': homeSelected ? 'page' : undefined,
      onClick: () => { tip.hide(); select(null); },
      onContextMenu: (event) => { event.preventDefault(); event.stopPropagation(); overlays.openMenuAt(event.clientX, event.clientY, 'home'); },
    }, dshstRailColorProps(railColors, 'home'), tipBind(homeLabel)), dshstGlyph('home', iconPx)),
    h('div', { key: 'sep', className: 'dshst-railSep', 'aria-hidden': 'true' }),
  );

  for (const entry of visible) {
    const selected = active !== null && active === entry.id;
    const label = entry.label || entry.id;
    children.push(h('button', Object.assign({
      key: entry.id,
      type: 'button',
      ref: (node) => { if (node === null) itemRefs.current.delete(entry.id); else itemRefs.current.set(entry.id, node); },
      className: 'dshst-railBtn' + (selected ? ' is-active' : '') + (dragId === entry.id ? ' is-dragging' : ''),
      'aria-label': label,
      'aria-current': selected ? 'page' : undefined,
      'data-dshst-id': entry.id,
      onClick: () => { if (drag.consumeDragClick()) return; select(entry.id); },
      onPointerDown: (event) => drag.beginDrag(event, entry.id),
      onPointerMove: drag.onDragMove,
      onPointerUp: (event) => drag.endDrag(event, true),
      onPointerCancel: (event) => drag.endDrag(event, false),
      onContextMenu: (event) => { event.preventDefault(); event.stopPropagation(); overlays.openMenuAt(event.clientX, event.clientY, entry.id); },
    }, dshstRailColorProps(railColors, entry.id), tipBind(label)), dshstEntryGlyph(entry, selected, store, iconPx)));
  }

  children.push(h('div', { key: 'sep2', className: 'dshst-railSep', 'aria-hidden': 'true' }));
  const gearLabel = dshstUI('settings');
  children.push(h('button', Object.assign({
    key: 'gear', type: 'button', className: 'dshst-railBtn dshst-railSettings', 'aria-label': gearLabel,
    onClick: () => { tip.hide(); dshstOpenSettings(); },
  }, tipBind(gearLabel)), dshstGlyph('settings', iconPx)));

  if (qoderStyle && collapsed) {
    const foldLabel = dshstUI('fold');
    children.push(h('div', { key: 'sepFold', className: 'dshst-railSep', 'aria-hidden': 'true' }));
    children.push(h('button', Object.assign({
      key: 'fold', type: 'button', className: 'dshst-railBtn dshst-railFold', 'aria-label': foldLabel,
      onClick: foldRail,
    }, tipBind(foldLabel)), dshstGlyph('chevronLeft', iconPx)));
  }

  const railNode = h('nav', {
    ref: navRef,
    className: 'dshst-rail'
      + (qoderStyle ? ' dshst-rail--qoder' : '')
      + (nativeCollapsed ? ' dshst-rail--collapsed-native' : '')
      + (dragId === null ? '' : ' is-dragging'),
    'aria-label': navLabel,
    'data-dshst-rail': '',
    'data-dshst-ready': geom ? '1' : undefined,
    style: Object.assign(
      geom ? { left: railLeftPx + 'px', top: railTopPx + 'px', maxHeight: railMaxHeightPx + 'px' } : {},
      // Width and glyph size are independent knobs:
      //   rail width: compact 36 / comfortable 40 / wide 48
      //   icon size : small 14 / medium 16 / large 20
      // Default style: button box fills the rail minus its 2px side paddings.
      // Qoder style: --dshst-btn is the capsule width; inner buttons stay 28px (CSS).
      { '--dshst-btn': (qoderStyle ? railWidthPx : railWidthPx - 4) + 'px', '--dshst-rail-w': railWidthPx + 'px', '--dshst-icon': iconPx + 'px', '--dshst-user-gap': store.railGap === null ? undefined : store.railGap + 'px' },
    ),
    onContextMenu: (event) => {
      event.preventDefault();
      overlays.openMenuAt(event.clientX || (geom ? geom.left + 40 : 40), event.clientY || (geom ? geom.top : 140), null);
    },
  }, children);

  /* ------------------------------ portals ------------------------------ */
  const menuNode = menu === null ? null : h(RailContextMenu, {
    menu, ordered, hiddenSet, store, homeLabel, railColors, menuRef,
    onMenuKey: overlays.onMenuKey,
    onOpenIconPicker: overlays.openIconPicker,
    onOpenRailColorPicker: overlays.openRailColorPicker,
    onToggleHidden: toggleHidden,
    onReset: resetState,
    onClose: overlays.closeMenu,
  });

  let pickerNode = null;
  if (picker !== null) {
    const entry = ordered.find((e) => e.id === picker.id);
    if (entry) pickerNode = h(IconPicker, { entry, current: store.icons[entry.id], onPick: (key) => pickIcon(entry.id, key), onClose: () => overlays.closePicker() });
  }
  if (wsPicker !== null) {
    const wsEntry = { id: 'workspace:' + wsPicker.id, label: wsPicker.label, fallback: 'folder', component: null };
    pickerNode = h(IconPicker, {
      entry: wsEntry, current: store.workspaceIcons[wsPicker.id],
      nativeLabel: dshstUI('workspace.native'),
      note: dshstUI('workspace.note'),
      onPick: (key) => pickWorkspaceIcon(wsPicker.id, key), onClose: () => overlays.closeWsPicker(),
    });
  }
  if (colorPicker !== null) {
    const palette = colorPicker.kind === 'workspace' ? (store.workspaceColors || {}) : railColors;
    pickerNode = h(ColorPicker, {
      title: dshstUI('color.title', { name: colorPicker.label }),
      note: dshstUI('color.note.' + colorPicker.kind),
      kind: colorPicker.kind,
      current: dshstNormalizeColor(palette[colorPicker.id]),
      onPick: pickColor, onClose: () => overlays.closeColorPicker(),
    });
  }

  let ghostNode = null;
  if (dragId !== null) {
    const entry = ordered.find((e) => e.id === dragId);
    if (entry) ghostNode = ReactDOM.createPortal(h('div', { className: 'dshst-railGhost', ref: ghostRef, 'aria-hidden': 'true' }, dshstEntryGlyph(entry, false, store, iconPx)), document.body);
  }

  if (foldedFloating) {
    const unfoldLabel = dshstUI('unfold');
    const handleTop = Math.min(window.innerHeight - 48, Math.max(8, railTopPx));
    const handleLeft = Math.max(0, (geom ? geom.left : 8) - 8);
    const handle = ReactDOM.createPortal(h('button', {
      type: 'button', className: 'dshst-railUnfold',
      style: { left: handleLeft + 'px', top: handleTop + 'px' },
      'aria-label': unfoldLabel, title: unfoldLabel,
      onClick: unfoldRail,
    }, dshstGlyph('chevronRight', 12)), document.body);
    return h(React.Fragment, null, handle, tip.node);
  }

  return h(React.Fragment, null, railNode, tip.node, menuNode, pickerNode, ghostNode);
}
