/* ---------------------------------------------------------------------------
 * Local preference store for the rail (alpha.3).
 * One namespaced localStorage record; invalid/unknown data falls back safely.
 *   { version:1, railWidth:'compact'|'comfortable'|'wide', iconSize:'small'|'medium'|'large',
 *     railStyle:'default'|'qoder', qoderOffset:number(px, 0 = default anchor),
 *     footFolded:boolean, railFolded:boolean (collapsed Qoder rail retracted),
 *     listScale:number(0.70..1.60), contentLineHeight:number(0=follow native),
 *     letterSpacing:number(em,-0.05..0.08), fontWeight:number(0=follow native),
 *     fontFeatures:[...], workspaceIcons:{workspaceId:key},
 *     order:[id...], hidden:[id...], icons:{id:key} }
 * Legacy alpha.3 records carrying `buttonSize` are migrated on read.
 * `icons[id] === 'native'` or absent → the entry's own native component.
 * ------------------------------------------------------------------------- */
const DSHST_STATE_KEY = 'dsh-sidebar-tuner:state';
const DSHST_STATE_VERSION = 1;
const DSHST_RAIL_WIDTHS = Object.freeze({ compact: 36, comfortable: 40, wide: 48 });
const DSHST_ICON_SIZES = Object.freeze({ small: 14, medium: 16, large: 20 });
const DSHST_RAIL_WIDTH_KEYS = Object.freeze(Object.keys(DSHST_RAIL_WIDTHS));
const DSHST_ICON_SIZE_KEYS = Object.freeze(Object.keys(DSHST_ICON_SIZES));
const DSHST_FONT_FEATURES = Object.freeze(['calt', 'case', 'tnum', 'ss01', 'cv11']);
let dshstStateCache = null;
const dshstStateListeners = new Set();

function dshstDefaultState() {
  return { version: DSHST_STATE_VERSION, railWidth: 'comfortable', iconSize: 'medium', railStyle: 'default', qoderOffset: 0, footFolded: false, railFolded: false, listScale: 1, contentLineHeight: 0, letterSpacing: 0, fontWeight: 0, fontFeatures: [], workspaceIcons: {}, order: [], hidden: [], icons: {} };
}

function dshstSanitizeState(raw) {
  const base = dshstDefaultState();
  if (!raw || typeof raw !== 'object') return base;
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
  if (typeof raw.contentLineHeight === 'number' && Number.isFinite(raw.contentLineHeight) && raw.contentLineHeight > 0) base.contentLineHeight = Math.round(Math.max(1.1, Math.min(2.4, raw.contentLineHeight)) * 100) / 100;
  if (typeof raw.letterSpacing === 'number' && Number.isFinite(raw.letterSpacing)) base.letterSpacing = Math.round(Math.max(-0.05, Math.min(0.08, raw.letterSpacing)) * 1000) / 1000;
  if (typeof raw.fontWeight === 'number' && Number.isFinite(raw.fontWeight) && raw.fontWeight > 0) base.fontWeight = Math.max(50, Math.min(900, Math.round(raw.fontWeight)));
  if (Array.isArray(raw.fontFeatures)) base.fontFeatures = DSHST_FONT_FEATURES.filter((name) => raw.fontFeatures.includes(name));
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
  try {
    const raw = window.localStorage.getItem(DSHST_STATE_KEY);
    dshstStateCache = dshstSanitizeState(raw ? JSON.parse(raw) : null);
  } catch (e) {
    dshstStateCache = dshstDefaultState();
  }
  return dshstStateCache;
}

function dshstSetState(mutator) {
  const prev = dshstGetState();
  const draft = {
    version: DSHST_STATE_VERSION,
    railWidth: prev.railWidth,
    iconSize: prev.iconSize,
    railStyle: prev.railStyle,
    qoderOffset: prev.qoderOffset,
    footFolded: prev.footFolded,
    railFolded: prev.railFolded,
    listScale: prev.listScale,
    contentLineHeight: prev.contentLineHeight,
    letterSpacing: prev.letterSpacing,
    fontWeight: prev.fontWeight,
    fontFeatures: prev.fontFeatures.slice(),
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
