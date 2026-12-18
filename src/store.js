/* ---------------------------------------------------------------------------
 * Local preference store for the rail (alpha.3).
 * One namespaced localStorage record; invalid/unknown data falls back safely.
 *   { version:1, buttonSize:36|40, railStyle:'default'|'qoder', order:[id...], hidden:[id...], icons:{id:key} }
 * `icons[id] === 'native'` or absent → the entry's own native component.
 * ------------------------------------------------------------------------- */
const DSHST_STATE_KEY = 'dsh-sidebar-tuner:state';
const DSHST_STATE_VERSION = 1;
const DSHST_BUTTON_SIZES = [36, 40];
let dshstStateCache = null;
const dshstStateListeners = new Set();

function dshstDefaultState() {
  return { version: DSHST_STATE_VERSION, buttonSize: 36, railStyle: 'default', order: [], hidden: [], icons: {} };
}

function dshstSanitizeState(raw) {
  const base = dshstDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  if (DSHST_BUTTON_SIZES.includes(raw.buttonSize)) base.buttonSize = raw.buttonSize;
  if (raw.railStyle === 'qoder') base.railStyle = 'qoder';
  if (Array.isArray(raw.order)) base.order = raw.order.filter((x) => typeof x === 'string');
  if (Array.isArray(raw.hidden)) base.hidden = raw.hidden.filter((x) => typeof x === 'string');
  if (raw.icons && typeof raw.icons === 'object') {
    for (const [id, key] of Object.entries(raw.icons)) {
      if (typeof key !== 'string' || key === '') continue;
      // only keep keys the library knows, or the explicit native marker
      if (key === 'native' || Object.prototype.hasOwnProperty.call(DSHST_LIBRARY, key)) base.icons[id] = key;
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
    buttonSize: prev.buttonSize,
    railStyle: prev.railStyle,
    order: prev.order.slice(),
    hidden: prev.hidden.slice(),
    icons: Object.assign({}, prev.icons),
  };
  let next;
  try { next = mutator(draft) || draft; } catch (e) { next = draft; }
  dshstStateCache = dshstSanitizeState(next);
  try { window.localStorage.setItem(DSHST_STATE_KEY, JSON.stringify(dshstStateCache)); } catch (e) { /* private mode */ }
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
