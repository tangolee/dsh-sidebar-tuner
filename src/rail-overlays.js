import { dshstSubscribeWorkspaceRequests } from './workspace-requests.js';

/* ---------------------------------------------------------------------------
 * Rail overlay state and lifecycle (extracted from SidebarRail, 0.5.7 debt).
 *
 * Owns which menu / icon picker / workspace picker / colour picker is open,
 * the menu's focus entry/return refs, the four-way Escape dismissal, one
 * subscription to the shared workspace request bus, and state transitions.
 *
 * Rendering of menu/picker portals, data writes and store persistence remain
 * in SidebarRail. All closing transitions preserve the original setState order
 * and tip.hide() timing.
 * ------------------------------------------------------------------------- */
export function useDshstRailOverlays(tip) {
  const [menu, setMenu] = React.useState(null);
  const [picker, setPicker] = React.useState(null);
  const [wsPicker, setWsPicker] = React.useState(null);
  const [colorPicker, setColorPicker] = React.useState(null);
  const menuRef = React.useRef(null);
  const menuReturnFocusRef = React.useRef(null);

  React.useEffect(() => dshstSubscribeWorkspaceRequests((kind, request) => {
    if (kind === 'icon') { setWsPicker(request); return; }
    if (kind !== 'color') return;
    tip.hide();
    setMenu(null);
    setPicker(null);
    setWsPicker(null);
    setColorPicker({ kind: 'workspace', id: request.id, label: request.label });
  }), []);

  const anyOpen = menu !== null || picker !== null || wsPicker !== null || colorPicker !== null;
  React.useEffect(() => {
    if (!anyOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') { setMenu(null); setPicker(null); setWsPicker(null); setColorPicker(null); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [menu, picker, wsPicker, colorPicker]);

  // Right-click menu: capture its trigger, move focus to the first action, and
  // support Arrow/Home/End navigation (Esc/Tab close through existing paths).
  React.useEffect(() => {
    if (menu === null) return undefined;
    menuReturnFocusRef.current = document.activeElement;
    const frame = window.requestAnimationFrame(() => {
      const root = menuRef.current;
      if (!root) return;
      const first = root.querySelector('button:not(:disabled)');
      if (first) { try { first.focus(); } catch (e) { /* ok */ } }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [menu]);

  // Restore the captured trigger only after every overlay is closed. Moving
  // menu -> icon/colour picker keeps the ref alive, so keyboard focus returns
  // to the originating rail button after a picker closes or is cancelled.
  React.useEffect(() => {
    if (anyOpen) return;
    const prev = menuReturnFocusRef.current;
    menuReturnFocusRef.current = null;
    if (prev && prev.isConnected && typeof prev.focus === 'function') { try { prev.focus(); } catch (e) { /* ok */ } }
  }, [anyOpen]);

  const onMenuKey = (event) => {
    const root = event.currentTarget;
    const items = Array.from(root.querySelectorAll('button:not(:disabled)'));
    if (items.length === 0) return;
    const at = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') { event.preventDefault(); items[(at + 1 + items.length) % items.length].focus(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); items[(at - 1 + items.length) % items.length].focus(); }
    else if (event.key === 'Home') { event.preventDefault(); items[0].focus(); }
    else if (event.key === 'End') { event.preventDefault(); items[items.length - 1].focus(); }
    else if (event.key === 'Tab') { setMenu(null); }
  };

  const closeMenu = () => setMenu(null);
  const closePicker = () => setPicker(null);
  const closeWsPicker = () => setWsPicker(null);
  const closeColorPicker = () => setColorPicker(null);
  const closeAll = () => {
    setMenu(null);
    setPicker(null);
    setWsPicker(null);
    setColorPicker(null);
  };
  const openMenuAt = (x, y, id) => {
    tip.hide();
    const maxX = Math.max(8, window.innerWidth - 280);
    const maxY = Math.max(8, window.innerHeight - 420);
    setMenu({ x: Math.min(Math.max(8, x), maxX), y: Math.min(Math.max(8, y), maxY), id });
    setPicker(null);
    setWsPicker(null);
    setColorPicker(null);
  };
  const openIconPicker = (id, label) => {
    setMenu(null);
    setPicker({ id, label });
  };
  const openRailColorPicker = (target) => {
    tip.hide();
    setMenu(null);
    setPicker(null);
    setWsPicker(null);
    setColorPicker({ kind: 'rail', id: target.id, label: target.label });
  };

  return {
    menu, picker, wsPicker, colorPicker, menuRef, anyOpen,
    openMenuAt, openIconPicker, openRailColorPicker, onMenuKey,
    closeMenu, closePicker, closeWsPicker, closeColorPicker, closeAll,
  };
}
