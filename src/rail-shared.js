import { dshstT, dshstLocaleBase } from './i18n.js';
import { dshstNormalizeColor } from './store.js';
import { DSHST_LIBRARY, dshstGlyphName, dshstGlyph } from './icons.js';
import { DSHST_HOST } from './host-contract.js';
import { h } from './element.js';

/* ---------------------------------------------------------------------------
 * Rail shared helpers (0.5.16): pure label/colour/glyph helpers plus the
 * live slots registry, split out of rail.js so host hooks, the surface view
 * and overlay views can depend on this small leaf instead of on SidebarRail
 * itself. The slots binding is private; readers ask dshstGetSlots() and the
 * plugin publishes the host registry through dshstSetSlots().
 * ------------------------------------------------------------------------- */
let dshstSlots = null;

export function dshstSetSlots(slots) { dshstSlots = slots || null; }
export function dshstGetSlots() { return dshstSlots; }

export function dshstUI(key, params) { return dshstT('ui', key, params); }

/** Curated swatches shown in the right-click colour card. The first sixteen
 * are vivid mid-tones; the last eight are deeper shades for light surfaces.
 * Native colour input and #rrggbb entry remain available for any other hue. */
export const DSHST_COLOR_SWATCHES = Object.freeze([
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4',
  '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e',
  '#be123c', '#c2410c', '#a16207', '#15803d', '#0369a1', '#1d4ed8', '#6d28d9', '#475569',
]);

export function dshstRailColorProps(colors, id) {
  const color = dshstNormalizeColor(colors && colors[id]);
  return color === null ? {} : { 'data-dshst-color': '', style: { '--dshst-rail-color': color } };
}

/** Localised picker label: curated Chinese names for zh, Lucide id otherwise. */
export function dshstIconLabel(key) {
  const item = DSHST_LIBRARY[key];
  if (!item) return key;
  if (dshstLocaleBase() === 'zh') return item.name;
  const match = /lucide:([a-z0-9-]+)/i.exec(item.keys || '');
  const id = match ? match[1] : key;
  return id.split('-').map((part, index) => (index === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part)).join(' ');
}

export function dshstEntryLabel(entry) {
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
export function dshstReadEntries() {
  try {
    const source = dshstSlots && typeof dshstSlots.entriesOfSlot === 'function'
      ? dshstSlots.entriesOfSlot(DSHST_HOST.slots.panelList)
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
export function dshstEntryGlyph(entry, selected, state, size) {
  const override = state && state.icons ? state.icons[entry.id] : undefined;
  if (typeof override === 'string' && override !== 'native' && DSHST_LIBRARY[override]) return dshstGlyph(override, size);
  if (entry.component) {
    try { return h(entry.component, { size, active: selected }); } catch (e) { /* fall through */ }
  }
  return dshstGlyph(entry.fallback || 'generic', size);
}
