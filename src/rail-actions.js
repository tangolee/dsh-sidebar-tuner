import { dshstGetLayout } from './bridge.js';
import { DSHST_HOST } from './host-contract.js';
import { dshstSetState, dshstNormalizeColor, DSHST_RAINBOW_MODES } from './store.js';

/* ---------------------------------------------------------------------------
 * Sidebar rail action wiring.
 *
 * Owns the callbacks passed from SidebarRail to RailSurfaceView and its
 * overlays: host navigation, icon/colour/visibility writes, fold state and
 * tooltip event binding. State, DOM measurements and rendering live in their
 * respective rail-* modules; this hook only translates user intent into the
 * existing store writes and cleanup calls, with no behaviour changes.
 * ------------------------------------------------------------------------- */
export function useDshstRailActions({ tip, overlays, dragRef }) {
  const select = React.useCallback((id) => {
    tip.hide();
    try {
      const layout = dshstGetLayout();
      if (id === null) {
        const drawer = document.querySelector(DSHST_HOST.selectors.sidebarDrawer);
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

  const resetState = () => {
    dshstSetState((s) => {
      s.order = []; s.hidden = []; s.icons = {}; s.railColors = {};
      s.floatingOffset = 0; s.railFolded = false;
      return s;
    });
  };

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
    const colorPicker = overlays.colorPicker;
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

  const foldRail = () => {
    tip.hide();
    overlays.closeAll();
    dshstSetState((s) => { s.railFolded = true; return s; });
  };

  const unfoldRail = () => {
    tip.hide();
    dshstSetState((s) => { s.railFolded = false; return s; });
  };

  const tipBind = (label) => ({
    onPointerEnter: (event) => { if (event.pointerType === 'touch' || dragRef.current !== null) return; tip.show(event.currentTarget, label); },
    onPointerLeave: () => tip.hide(),
    onPointerCancel: () => tip.hide(),
    onFocus: (event) => { if (event.currentTarget.matches(':focus-visible')) tip.show(event.currentTarget, label, true); },
    onBlur: () => tip.hide(),
  });

  return {
    select, toggleHidden, resetState, pickIcon, pickWorkspaceIcon, pickColor,
    foldRail, unfoldRail, tipBind,
  };
}
