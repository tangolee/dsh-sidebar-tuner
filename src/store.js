import { DSHST_LIBRARY } from './icons.js';
import { dshstLog } from './meta.js';

/* ---------------------------------------------------------------------------
 * Local preference store for the rail (alpha.3).
 * One namespaced localStorage record; invalid/unknown data falls back safely.
 *   { version:3, enabled:boolean (master switch; false = native DSH sidebar),
 *     railWidth:'compact'|'comfortable'|'wide', iconSize:'small'|'medium'|'large',
 *     railStyle:'default'|'floating', floatingOffset:number(px, 0 = default anchor),
 *     footFolded:boolean, railFolded:boolean (collapsed Floating rail retracted),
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
 * Version 3 renames the floating style/offset persisted keys; the older
 * spelling is accepted on read and normalized immediately.
 * `icons[id] === 'native'` or absent → the entry's own native component.
 * ------------------------------------------------------------------------- */
export const DSHST_STATE_KEY = 'dsh-sidebar-tuner:state';
export const DSHST_STATE_VERSION = 3;
// Legacy pre-0.5.13 persisted spelling; never shown in UI.
export const DSHST_LEGACY_FLOATING_STYLE = ['qo', 'der'].join('');
export const DSHST_LEGACY_FLOATING_OFFSET = DSHST_LEGACY_FLOATING_STYLE + 'Offset';
export const DSHST_RAIL_WIDTHS = Object.freeze({ compact: 36, comfortable: 40, wide: 48 });
export const DSHST_ICON_SIZES = Object.freeze({ small: 14, medium: 16, large: 20 });
export const DSHST_RAIL_WIDTH_KEYS = Object.freeze(Object.keys(DSHST_RAIL_WIDTHS));
export const DSHST_ICON_SIZE_KEYS = Object.freeze(Object.keys(DSHST_ICON_SIZES));
export const DSHST_FONT_FEATURES = Object.freeze(['calt', 'case', 'tnum', 'ss01', 'cv11']);
export const DSHST_RAINBOW_MODES = Object.freeze(['off', 'icons', 'labels', 'surfaces']);
export const DSHST_RAINBOW_TONES = 6;
export const DSHST_TIMELINE_STYLES = Object.freeze(['native', 'studio']);
export const DSHST_TIMELINE_POSITIONS = Object.freeze(['right', 'left']);
export const DSHST_SURFACE_DEPTHS = Object.freeze(['flat', 'restrained', 'tactile']);
export const DSHST_HEX_COLOR = /^#[0-9a-f]{6}$/i;
/** Trimmed lower-case #rrggbb for persisted custom colours, or null. */
export function dshstNormalizeColor(value) {
  if (typeof value !== 'string') return null;
  const color = value.trim().toLowerCase();
  return DSHST_HEX_COLOR.test(color) ? color : null;
}
export function dshstSafeColorKey(id) {
  return typeof id === 'string' && id !== '' && id !== '__proto__' && id !== 'constructor' && id !== 'prototype';
}
let dshstStateCache = null;
export const dshstStateListeners = new Set();
let dshstLegacyMigrationStarted = false;

export function dshstIsFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}
export function dshstRoundedClamp(value, min, max, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round(Math.max(min, Math.min(max, value)) * factor) / factor;
}
export function dshstIsRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function dshstStringArray(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : undefined;
}
export function dshstColorMap(value) {
  if (!dshstIsRecord(value)) return undefined;
  const out = {};
  for (const [id, rawColor] of Object.entries(value)) {
    const color = dshstNormalizeColor(rawColor);
    if (dshstSafeColorKey(id) && color !== null) out[id] = color;
  }
  return out;
}
export function dshstIconMap(value) {
  if (!dshstIsRecord(value)) return undefined;
  const out = Object.create(null);
  for (const [id, key] of Object.entries(value)) {
    if (!dshstSafeColorKey(id) || typeof key !== 'string' || key === '') continue;
    // Only keep glyphs the library knows, or the explicit native marker.
    if (key === 'native' || Object.prototype.hasOwnProperty.call(DSHST_LIBRARY, key)) out[id] = key;
  }
  return out;
}
export function dshstWorkspaceIconMap(value) {
  if (!dshstIsRecord(value)) return undefined;
  const out = Object.create(null);
  for (const [id, key] of Object.entries(value)) {
    if (!dshstSafeColorKey(id) || typeof key !== 'string') continue;
    if (Object.prototype.hasOwnProperty.call(DSHST_LIBRARY, key)) out[id] = key;
  }
  return out;
}

/* Single source of truth for persisted state.
 * value/initial → default factory or primitive (never a shared mutable object);
 * sanitize(rawValue, wholeRaw) → valid value, undefined keeps the default;
 * clone → explicit deep-enough copy for the setState draft;
 * custom → included in resetCustom and the "customised" indicator. */
/** @type {Record<string, { initial: any, sanitize: (value: any, raw?: any) => any, clone?: (value: any) => any, custom?: boolean }>} */
export const DSHST_STATE_FIELDS = Object.freeze({
  enabled: {
    initial: true,
    sanitize: (value) => (typeof value === 'boolean' ? value : undefined),
  },
  railWidth: {
    initial: 'comfortable',
    sanitize(value, raw) {
      if (DSHST_RAIL_WIDTH_KEYS.includes(value)) return value;
      // alpha.3 → alpha.4: one "button size" becomes rail width.
      if (raw.buttonSize === 36 || raw.buttonSize === 40) {
        if (raw.railStyle === 'floating' || raw.railStyle === DSHST_LEGACY_FLOATING_STYLE) return raw.buttonSize === 36 ? 'compact' : 'comfortable';
        return raw.buttonSize === 36 ? 'comfortable' : 'wide';
      }
      return undefined;
    },
  },
  iconSize: {
    initial: 'medium',
    sanitize: (value) => (DSHST_ICON_SIZE_KEYS.includes(value) ? value : undefined),
  },
  railStyle: {
    initial: 'default',
    sanitize: (value) => (value === 'floating' || value === DSHST_LEGACY_FLOATING_STYLE ? 'floating' : 'default'),
  },
  floatingOffset: {
    initial: 0,
    sanitize(value, raw) {
      const candidate = dshstIsFiniteNumber(value) ? value
        : raw && dshstIsFiniteNumber(raw[DSHST_LEGACY_FLOATING_OFFSET]) ? raw[DSHST_LEGACY_FLOATING_OFFSET]
          : undefined;
      return dshstIsFiniteNumber(candidate) ? dshstRoundedClamp(candidate, -4000, 4000, 0) : undefined;
    },
    custom: true,
  },
  footFolded: {
    initial: false,
    sanitize(value) {
      if (typeof value === 'boolean') return value;
      try {
        const legacy = window.localStorage.getItem('dst-foot-folded');
        if (legacy === '1' || legacy === 'true') return true;
      } catch (e) { /* ignore */ }
      return undefined;
    },
  },
  railFolded: {
    initial: false,
    sanitize: (value) => (typeof value === 'boolean' ? value : undefined),
    custom: true,
  },
  listScale: {
    initial: 1,
    sanitize: (value) => (dshstIsFiniteNumber(value) ? dshstRoundedClamp(value, 0.7, 1.6, 2) : undefined),
  },
  contentLineHeight: {
    initial: 0,
    sanitize: (value) => (dshstIsFiniteNumber(value) && value > 0 ? dshstRoundedClamp(value, 1.1, 2.4, 2) : undefined),
  },
  letterSpacing: {
    initial: 0,
    sanitize: (value) => (dshstIsFiniteNumber(value) ? dshstRoundedClamp(value, -0.05, 0.08, 3) : undefined),
  },
  fontWeight: {
    initial: 0,
    sanitize: (value) => (dshstIsFiniteNumber(value) && value > 0 ? dshstRoundedClamp(value, 50, 900, 0) : undefined),
  },
  fontFeatures: {
    initial: () => [],
    sanitize: (value) => (Array.isArray(value) ? DSHST_FONT_FEATURES.filter((name) => value.includes(name)) : undefined),
    clone: (value) => value.slice(),
  },
  terminalLigatures: {
    initial: false,
    sanitize: (value) => (typeof value === 'boolean' ? value : undefined),
  },
  rowHeight: {
    initial: 32,
    sanitize: (value) => (dshstIsFiniteNumber(value) ? dshstRoundedClamp(value, 24, 40, 0) : undefined),
  },
  railGap: {
    initial: null,
    sanitize: (value) => (dshstIsFiniteNumber(value) ? dshstRoundedClamp(value, 0, 12, 0) : undefined),
  },
  footerScale: {
    initial: 1,
    sanitize: (value) => (dshstIsFiniteNumber(value) ? dshstRoundedClamp(value, 0.7, 1.6, 2) : undefined),
  },
  accountScale: {
    initial: 1,
    sanitize: (value) => (dshstIsFiniteNumber(value) ? dshstRoundedClamp(value, 0.7, 1.6, 2) : undefined),
  },
  rainbowFolders: {
    initial: 'off',
    sanitize: (value) => (DSHST_RAINBOW_MODES.includes(value) ? value : undefined),
    custom: true,
  },
  rainbowActiveSession: {
    initial: true,
    sanitize: (value) => (typeof value === 'boolean' ? value : undefined),
    custom: true,
  },
  timelineStyle: {
    initial: 'native',
    sanitize: (value) => (DSHST_TIMELINE_STYLES.includes(value) ? value : undefined),
  },
  timelinePosition: {
    initial: 'right',
    sanitize: (value) => (DSHST_TIMELINE_POSITIONS.includes(value) ? value : undefined),
  },
  surfaceDepth: {
    initial: 'restrained',
    sanitize: (value) => (DSHST_SURFACE_DEPTHS.includes(value) ? value : undefined),
  },
  cardDepth: {
    initial: 'restrained',
    sanitize(value, raw) {
      if (DSHST_SURFACE_DEPTHS.includes(value)) return value;
      // 0.5.14-alpha.0–alpha.1 had one shared depth; seed the new card control
      // from that value so an existing alpha choice is not lost.
      if (raw && DSHST_SURFACE_DEPTHS.includes(raw.surfaceDepth)) return raw.surfaceDepth;
      return undefined;
    },
  },
  workspaceColors: {
    initial: () => ({}),
    sanitize: dshstColorMap,
    clone: (value) => Object.assign({}, value),
    custom: true,
  },
  railColors: {
    initial: () => ({}),
    sanitize: dshstColorMap,
    clone: (value) => Object.assign({}, value),
    custom: true,
  },
  workspaceIcons: {
    initial: () => ({}),
    sanitize: dshstWorkspaceIconMap,
    clone: (value) => Object.assign({}, value),
    custom: true,
  },
  order: {
    initial: () => [],
    sanitize: dshstStringArray,
    clone: (value) => value.slice(),
    custom: true,
  },
  hidden: {
    initial: () => [],
    sanitize: dshstStringArray,
    clone: (value) => value.slice(),
    custom: true,
  },
  icons: {
    initial: () => ({}),
    sanitize: dshstIconMap,
    clone: (value) => Object.assign({}, value),
    custom: true,
  },
});
export const DSHST_FIELD_ENTRIES = Object.freeze(Object.entries(DSHST_STATE_FIELDS));

export function dshstInitialValue(def) {
  return typeof def.initial === 'function' ? def.initial() : def.initial;
}
export function dshstDefaultState() {
  const state = { version: DSHST_STATE_VERSION };
  for (const [key, def] of DSHST_FIELD_ENTRIES) state[key] = dshstInitialValue(def);
  return state;
}
export function dshstSanitizeState(raw) {
  const base = dshstDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  for (const [key, def] of DSHST_FIELD_ENTRIES) {
    const value = def.sanitize(raw[key], raw);
    if (value !== undefined) base[key] = value;
  }
  return base;
}
/** Explicit mutation draft: structured values are copied by the field schema. */
export function dshstCloneState(state) {
  const draft = { version: DSHST_STATE_VERSION };
  for (const [key, def] of DSHST_FIELD_ENTRIES) {
    const value = state[key];
    draft[key] = typeof def.clone === 'function' ? def.clone(value === undefined ? dshstInitialValue(def) : value) : value;
  }
  return draft;
}
/** Reset the appearance/order customisation subset tracked by the settings UI. */
export function dshstResetCustomState(state) {
  const next = Object.assign({}, state);
  for (const [key, def] of DSHST_FIELD_ENTRIES) if (def.custom) next[key] = dshstInitialValue(def);
  return next;
}
export function dshstHasCustomState(state) {
  for (const [key, def] of DSHST_FIELD_ENTRIES) {
    if (!def.custom) continue;
    const initial = dshstInitialValue(def);
    const value = state[key];
    if (Array.isArray(initial)) {
      if (!Array.isArray(value) || value.length !== initial.length || value.some((item, index) => item !== initial[index])) return true;
    } else if (initial && typeof initial === 'object') {
      if (!value || typeof value !== 'object' || Object.keys(value).length !== Object.keys(initial).length) return true;
    } else if (value !== initial) return true;
  }
  return false;
}

/** Deep-freeze the sanitized state snapshot (objects and arrays) so callers of
 *  dshstGetState() cannot bypass sanitize/persist by mutating the cache. */
export function dshstDeepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  for (const key of Object.keys(value)) dshstDeepFreeze(value[key]);
  return Object.freeze(value);
}

/** Return the current state snapshot as a deeply frozen, read-only object.
 *  Use dshstSetState() (mutator receives a mutable draft) for all writes. */
export function dshstGetState() {
  if (dshstStateCache !== null) return dshstStateCache;
  let hadStoredState;
  try {
    const raw = window.localStorage.getItem(DSHST_STATE_KEY);
    hadStoredState = raw !== null;
    dshstStateCache = dshstSanitizeState(raw ? JSON.parse(raw) : null);
  } catch (e) {
    hadStoredState = false;
    dshstStateCache = dshstDefaultState();
  }
  if (!hadStoredState) dshstStartLegacyMigration();
  dshstStateCache = dshstDeepFreeze(dshstStateCache);
  return dshstStateCache;
}

/** Map the handful of legacy 0.4.x override.json fields that still have a
 *  meaning in 0.5. Old icon rowHeight (24–36) is intentionally not mapped to
 * the new session-tree rowHeight; other retired fields are dropped. */
export function dshstMapLegacyOverride(raw) {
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

export function dshstStartLegacyMigration() {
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

export function dshstSetState(mutator) {
  const prev = dshstGetState();
  const draft = dshstCloneState(prev);
  let next;
  try {
    next = mutator(draft) || draft;
  } catch (e) {
    // A mutator failure must not publish a half-mutated draft. Keep the
    // previous snapshot untouched (cache, storage, listeners) and log it.
    try { if (typeof dshstLog === 'function') dshstLog('state mutation failed', e); } catch (logError) { /* logging is best effort */ }
    return prev;
  }
  dshstStateCache = dshstDeepFreeze(dshstSanitizeState(next));
  try { window.localStorage.setItem(DSHST_STATE_KEY, JSON.stringify(dshstStateCache)); } catch (e) { /* private mode */ }
  try { window.localStorage.setItem('dst-foot-folded', dshstStateCache.footFolded ? '1' : '0'); } catch (e) { /* private mode */ }
  for (const listener of Array.from(dshstStateListeners)) {
    try { listener(dshstStateCache); } catch (e) { /* listener must not break others */ }
  }
  return dshstStateCache;
}

export function dshstSubscribeState(listener) {
  dshstStateListeners.add(listener);
  return () => { dshstStateListeners.delete(listener); };
}

/** Order entries: stored order first (stable by index), the rest in registration order. */
export function dshstOrderEntries(entries, order) {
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
