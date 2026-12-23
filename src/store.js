/* ---------------------------------------------------------------------------
 * Local preference store for the rail (alpha.3).
 * One namespaced localStorage record; invalid/unknown data falls back safely.
 *   { version:1, enabled:boolean (master switch; false = native DSH sidebar),
 *     railWidth:'compact'|'comfortable'|'wide', iconSize:'small'|'medium'|'large',
 *     railStyle:'default'|'qoder', qoderOffset:number(px, 0 = default anchor),
 *     footFolded:boolean, railFolded:boolean (collapsed Qoder rail retracted),
 *     listScale:number(0.70..1.60), footerScale:number(0.70..1.60), accountScale:number(0.70..1.60),
 *     contentLineHeight:number(0=follow native),
 *     letterSpacing:number(em,-0.05..0.08), fontWeight:number(0=follow native),
 *     fontFeatures:[...], terminalLigatures:boolean, rowHeight:number(24..40), railGap:number|null(0..12, null=style default),
 *     rainbowFolders:'off'|'icons'|'labels'|'surfaces' (workspace folder colours; off by default),
 *     rainbowActiveSession:boolean (active session follows its workspace colour; default true),
 *     timelineStyle:'native'|'studio' (conversation timeline skin; studio is experimental and off by default),
 *     timelinePosition:'right'|'left' (conversation timeline placement; default right),
 *     workspaceColors:{workspaceId:'#rrggbb'} (shows only while rainbowFolders != 'off'),
 *     railColors:{entryId|'home':'#rrggbb'} (custom rail glyph colour; absent = theme default),
 *     workspaceIcons:{workspaceId:key},
 *     order:[id...], hidden:[id...], icons:{id:key} }
 * Legacy alpha.3 records carrying `buttonSize` are migrated on read.
 * `icons[id] === 'native'` or absent → the entry's own native component.
 * ------------------------------------------------------------------------- */
const DSHST_STATE_KEY = 'dsh-sidebar-tuner:state';
const DSHST_STATE_VERSION = 2;
const DSHST_RAIL_WIDTHS = Object.freeze({ compact: 36, comfortable: 40, wide: 48 });
const DSHST_ICON_SIZES = Object.freeze({ small: 14, medium: 16, large: 20 });
const DSHST_RAIL_WIDTH_KEYS = Object.freeze(Object.keys(DSHST_RAIL_WIDTHS));
const DSHST_ICON_SIZE_KEYS = Object.freeze(Object.keys(DSHST_ICON_SIZES));
const DSHST_FONT_FEATURES = Object.freeze(['calt', 'case', 'tnum', 'ss01', 'cv11']);
const DSHST_RAINBOW_MODES = Object.freeze(['off', 'icons', 'labels', 'surfaces']);
const DSHST_RAINBOW_TONES = 6;
const DSHST_TIMELINE_STYLES = Object.freeze(['native', 'studio']);
const DSHST_TIMELINE_POSITIONS = Object.freeze(['right', 'left']);
const DSHST_HEX_COLOR = /^#[0-9a-f]{6}$/i;
/** Trimmed lower-case #rrggbb for persisted custom colours, or null. */
function dshstNormalizeColor(value) {
  if (typeof value !== 'string') return null;
  const color = value.trim().toLowerCase();
  return DSHST_HEX_COLOR.test(color) ? color : null;
}
function dshstSafeColorKey(id) {
  return typeof id === 'string' && id !== '' && id !== '__proto__' && id !== 'constructor' && id !== 'prototype';
}
let dshstStateCache = null;
const dshstStateListeners = new Set();
let dshstLegacyMigrationStarted = false;

function dshstDefaultState() {
  return { version: DSHST_STATE_VERSION, enabled: true, railWidth: 'comfortable', iconSize: 'medium', railStyle: 'default', qoderOffset: 0, footFolded: false, railFolded: false, listScale: 1, contentLineHeight: 0, letterSpacing: 0, fontWeight: 0, fontFeatures: [], terminalLigatures: false, rowHeight: 32, railGap: null, footerScale: 1, accountScale: 1, rainbowFolders: 'off', rainbowActiveSession: true, timelineStyle: 'native', timelinePosition: 'right', workspaceColors: {}, railColors: {}, workspaceIcons: {}, order: [], hidden: [], icons: {} };
}

function dshstSanitizeState(raw) {
  const base = dshstDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  if (typeof raw.enabled === 'boolean') base.enabled = raw.enabled;
  if (DSHST_RAIL_WIDTH_KEYS.includes(raw.railWidth)) base.railWidth = raw.railWidth;
  else if (raw.buttonSize === 36 || raw.buttonSize === 40) {
    // alpha.3 → alpha.4 migration: one "button size" becomes rail width.
    // Qoder dock used that number as px width directly (36/40 → compact/comfortable);
    // the default rail was button+4 (36/40 → 40/44px → comfortable/wide).
    if (raw.railStyle === 'qoder') base.railWidth = raw.buttonSize === 36 ? 'compact' : 'comfortable';
    else base.railWidth = raw.buttonSize === 36 ? 'comfortable' : 'wide';
  }
  if (DSHST_ICON_SIZE_KEYS.includes(raw.iconSize)) base.iconSize = raw.iconSize;
  if (raw.railStyle === 'qoder') base.railStyle = 'qoder';
  if (typeof raw.qoderOffset === 'number' && Number.isFinite(raw.qoderOffset)) base.qoderOffset = Math.round(Math.max(-4000, Math.min(4000, raw.qoderOffset)));
  if (typeof raw.footFolded === 'boolean') base.footFolded = raw.footFolded;
  else {
    try {
      const legacy = window.localStorage.getItem('dst-foot-folded');
      if (legacy === '1' || legacy === 'true') base.footFolded = true;
    } catch (e) { /* ignore */ }
  }
  if (typeof raw.railFolded === 'boolean') base.railFolded = raw.railFolded;
  if (typeof raw.listScale === 'number' && Number.isFinite(raw.listScale)) base.listScale = Math.round(Math.max(0.7, Math.min(1.6, raw.listScale)) * 100) / 100;
  if (typeof raw.footerScale === 'number' && Number.isFinite(raw.footerScale)) base.footerScale = Math.round(Math.max(0.7, Math.min(1.6, raw.footerScale)) * 100) / 100;
  if (typeof raw.accountScale === 'number' && Number.isFinite(raw.accountScale)) base.accountScale = Math.round(Math.max(0.7, Math.min(1.6, raw.accountScale)) * 100) / 100;
  if (typeof raw.contentLineHeight === 'number' && Number.isFinite(raw.contentLineHeight) && raw.contentLineHeight > 0) base.contentLineHeight = Math.round(Math.max(1.1, Math.min(2.4, raw.contentLineHeight)) * 100) / 100;
  if (typeof raw.letterSpacing === 'number' && Number.isFinite(raw.letterSpacing)) base.letterSpacing = Math.round(Math.max(-0.05, Math.min(0.08, raw.letterSpacing)) * 1000) / 1000;
  if (typeof raw.fontWeight === 'number' && Number.isFinite(raw.fontWeight) && raw.fontWeight > 0) base.fontWeight = Math.max(50, Math.min(900, Math.round(raw.fontWeight)));
  if (Array.isArray(raw.fontFeatures)) base.fontFeatures = DSHST_FONT_FEATURES.filter((name) => raw.fontFeatures.includes(name));
  if (typeof raw.terminalLigatures === 'boolean') base.terminalLigatures = raw.terminalLigatures;
  if (typeof raw.rowHeight === 'number' && Number.isFinite(raw.rowHeight)) base.rowHeight = Math.round(Math.max(24, Math.min(40, raw.rowHeight)));
  if (typeof raw.railGap === 'number' && Number.isFinite(raw.railGap)) base.railGap = Math.round(Math.max(0, Math.min(12, raw.railGap)));
  if (DSHST_RAINBOW_MODES.includes(raw.rainbowFolders)) base.rainbowFolders = raw.rainbowFolders;
  if (typeof raw.rainbowActiveSession === 'boolean') base.rainbowActiveSession = raw.rainbowActiveSession;
  if (DSHST_TIMELINE_STYLES.includes(raw.timelineStyle)) base.timelineStyle = raw.timelineStyle;
  if (DSHST_TIMELINE_POSITIONS.includes(raw.timelinePosition)) base.timelinePosition = raw.timelinePosition;
  for (const [id, value] of Object.entries(raw.workspaceColors && typeof raw.workspaceColors === 'object' && !Array.isArray(raw.workspaceColors) ? raw.workspaceColors : {})) {
    const color = dshstNormalizeColor(value);
    if (dshstSafeColorKey(id) && color !== null) base.workspaceColors[id] = color;
  }
  for (const [id, value] of Object.entries(raw.railColors && typeof raw.railColors === 'object' && !Array.isArray(raw.railColors) ? raw.railColors : {})) {
    const color = dshstNormalizeColor(value);
    if (dshstSafeColorKey(id) && color !== null) base.railColors[id] = color;
  }
  if (Array.isArray(raw.order)) base.order = raw.order.filter((x) => typeof x === 'string');
  if (Array.isArray(raw.hidden)) base.hidden = raw.hidden.filter((x) => typeof x === 'string');
  if (raw.icons && typeof raw.icons === 'object') {
    for (const [id, key] of Object.entries(raw.icons)) {
      if (typeof key !== 'string' || key === '') continue;
      // only keep keys the library knows, or the explicit native marker
      if (key === 'native' || Object.prototype.hasOwnProperty.call(DSHST_LIBRARY, key)) base.icons[id] = key;
    }
  }
  if (raw.workspaceIcons && typeof raw.workspaceIcons === 'object') {
    for (const [id, key] of Object.entries(raw.workspaceIcons)) {
      if (typeof id !== 'string' || id === '' || typeof key !== 'string') continue;
      if (Object.prototype.hasOwnProperty.call(DSHST_LIBRARY, key)) base.workspaceIcons[id] = key;
    }
  }
  return base;
}

function dshstGetState() {
  if (dshstStateCache !== null) return dshstStateCache;
  let hadStoredState = true;
  try {
    const raw = window.localStorage.getItem(DSHST_STATE_KEY);
    hadStoredState = raw !== null;
    dshstStateCache = dshstSanitizeState(raw ? JSON.parse(raw) : null);
  } catch (e) {
    hadStoredState = false;
    dshstStateCache = dshstDefaultState();
  }
  if (!hadStoredState) dshstStartLegacyMigration();
  return dshstStateCache;
}

/** Map the handful of legacy 0.4.x override.json fields that still have a
 *  meaning in 0.5. Old icon rowHeight (24–36) is intentionally not mapped to
 * the new session-tree rowHeight; other retired fields are dropped. */
function dshstMapLegacyOverride(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  if (typeof raw.listScale === 'number' && Number.isFinite(raw.listScale)) out.listScale = Math.round(Math.max(0.7, Math.min(1.6, raw.listScale)) * 100) / 100;
  if (typeof raw.railWidth === 'number' && Number.isFinite(raw.railWidth)) out.railWidth = raw.railWidth <= 38 ? 'compact' : raw.railWidth <= 44 ? 'comfortable' : 'wide';
  if (typeof raw.contentLineHeight === 'number' && Number.isFinite(raw.contentLineHeight) && raw.contentLineHeight > 0) out.contentLineHeight = Math.round(Math.max(1.1, Math.min(2.4, raw.contentLineHeight)) * 100) / 100;
  if (typeof raw.letterSpacing === 'number' && Number.isFinite(raw.letterSpacing)) out.letterSpacing = Math.round(Math.max(-0.05, Math.min(0.08, raw.letterSpacing)) * 1000) / 1000;
  if (typeof raw.fontWeight === 'number' && Number.isFinite(raw.fontWeight) && raw.fontWeight > 0) out.fontWeight = Math.max(50, Math.min(900, Math.round(raw.fontWeight)));
  if (Array.isArray(raw.fontFeatures)) out.fontFeatures = DSHST_FONT_FEATURES.filter((name) => raw.fontFeatures.includes(name));
  if (typeof raw.terminalLigatures === 'boolean') out.terminalLigatures = raw.terminalLigatures;
  if (typeof raw.foldedGap === 'number' && Number.isFinite(raw.foldedGap)) out.railGap = Math.round(Math.max(0, Math.min(12, raw.foldedGap)));
  return Object.keys(out).length > 0 ? out : null;
}

function dshstStartLegacyMigration() {
  if (dshstLegacyMigrationStarted) return;
  dshstLegacyMigrationStarted = true;
  try {
    if (typeof fetch !== 'function') return;
    fetch('/sidebar-tuner-legacy/config', { cache: 'no-store' })
      .then((response) => (response && response.ok ? response.json() : null))
      .then((payload) => {
        const mapped = payload && dshstMapLegacyOverride(payload.legacy);
        if (mapped === null) return;
        dshstSetState((s) => { Object.assign(s, mapped); return s; });
      })
      .catch(() => { /* no legacy file/route: fresh defaults */ });
  } catch (e) { /* migration is best effort */ }
}

function dshstSetState(mutator) {
  const prev = dshstGetState();
  const draft = {
    version: DSHST_STATE_VERSION,
    enabled: prev.enabled !== false,
    railWidth: prev.railWidth,
    iconSize: prev.iconSize,
    railStyle: prev.railStyle,
    qoderOffset: prev.qoderOffset,
    footFolded: prev.footFolded,
    railFolded: prev.railFolded,
    listScale: prev.listScale,
    footerScale: prev.footerScale,
    accountScale: prev.accountScale,
    contentLineHeight: prev.contentLineHeight,
    letterSpacing: prev.letterSpacing,
    fontWeight: prev.fontWeight,
    fontFeatures: prev.fontFeatures.slice(),
    terminalLigatures: prev.terminalLigatures,
    rowHeight: prev.rowHeight,
    railGap: prev.railGap,
    rainbowFolders: prev.rainbowFolders,
    rainbowActiveSession: prev.rainbowActiveSession,
    timelineStyle: prev.timelineStyle,
    timelinePosition: prev.timelinePosition,
    workspaceColors: Object.assign({}, prev.workspaceColors),
    railColors: Object.assign({}, prev.railColors),
    workspaceIcons: Object.assign({}, prev.workspaceIcons),
    order: prev.order.slice(),
    hidden: prev.hidden.slice(),
    icons: Object.assign({}, prev.icons),
  };
  let next;
  try { next = mutator(draft) || draft; } catch (e) { next = draft; }
  dshstStateCache = dshstSanitizeState(next);
  try { window.localStorage.setItem(DSHST_STATE_KEY, JSON.stringify(dshstStateCache)); } catch (e) { /* private mode */ }
  try { window.localStorage.setItem('dst-foot-folded', dshstStateCache.footFolded ? '1' : '0'); } catch (e) { /* private mode */ }
  for (const listener of Array.from(dshstStateListeners)) {
    try { listener(dshstStateCache); } catch (e) { /* listener must not break others */ }
  }
  return dshstStateCache;
}

function dshstSubscribeState(listener) {
  dshstStateListeners.add(listener);
  return () => dshstStateListeners.delete(listener);
}

/** Order entries: stored order first (stable by index), the rest in registration order. */
function dshstOrderEntries(entries, order) {
  const index = new Map();
  (order || []).forEach((id, i) => { if (!index.has(id)) index.set(id, i); });
  return entries
    .map((entry, i) => ({ entry, i }))
    .sort((a, b) => {
      const ai = index.has(a.entry.id) ? index.get(a.entry.id) : Infinity;
      const bi = index.has(b.entry.id) ? index.get(b.entry.id) : Infinity;
      if (ai !== bi) return ai === Infinity ? 1 : bi === Infinity ? -1 : ai - bi;
      return a.i - b.i;
    })
    .map((x) => x.entry);
}
