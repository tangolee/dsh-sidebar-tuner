/* ---------------------------------------------------------------------------
 * Pure controls shared by the rail pickers (0.5.8 interaction debt).
 *
 * One request bus replaces the duplicated workspace icon/color queues.
 * Requests are delivered to mounted listeners; a request nobody accepted is
 * queued per kind until the matching subscriber mounts. This keeps native
 * context-menu actions usable even when the rail mounts after the click.
 * ------------------------------------------------------------------------- */
export function dshstCreatePickerRequestBus() {
  const pending = new Map();
  const listeners = new Set();
  return {
    request(kind, payload) {
      let delivered = false;
      for (const listener of Array.from(listeners)) {
        try { if (listener(kind, payload) !== false) delivered = true; } catch (e) { /* ignore listener failure */ }
      }
      if (delivered) pending.delete(kind);
      else pending.set(kind, payload);
      return delivered;
    },
    subscribe(listener) {
      listeners.add(listener);
      // A late subscriber takes only the queued requests it was waiting for;
      // existing listeners already declined them and are not called twice.
      for (const [kind, payload] of Array.from(pending.entries())) {
        pending.delete(kind);
        try { listener(kind, payload); } catch (e) { /* ignore */ }
      }
      return () => { listeners.delete(listener); };
    },
  };
}

/**
 * Next swatch index for the 8-column colour listbox. Left/Right follow
 * reading order (and stop at the ends); Up/Down move one row and stay put
 * when that row does not exist; Home/End jump to the first/last swatch.
 * Returns null for keys the grid does not own.
 */
export function dshstColorGridTargetIndex(key, at, length, columns) {
  if (!Number.isInteger(length) || length <= 0 || !Number.isInteger(at) || at < 0 || at >= length) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  if (key === 'ArrowLeft') return at > 0 ? at - 1 : at;
  if (key === 'ArrowRight') return at + 1 < length ? at + 1 : at;
  const stride = Number.isInteger(columns) && columns > 0 ? columns : 8;
  if (key === 'ArrowDown') return at + stride < length ? at + stride : at;
  if (key === 'ArrowUp') return at - stride >= 0 ? at - stride : at;
  return null;
}
