import { dshstUI, dshstRailColorProps, dshstEntryGlyph } from './rail-shared.js';
import { h } from './element.js';
import { dshstGlyph } from './icons.js';
import { dshstOpenSettings } from './settings-opener.js';
import { RailContextMenu, IconPicker, ColorPicker } from './rail-overlays-view.js';
import { dshstNormalizeColor } from './store.js';

/* ---------------------------------------------------------------------------
 * Rail surface view (extracted from SidebarRail, 0.5.7 debt).
 *
 * Pure render composition for the rail nav, grip/home/entry/gear/fold buttons,
 * overlays portals, drag ghost and collapsed retract handle. No state, effects
 * or business writes live here: hooks and handlers are passed in from
 * SidebarRail, preserving original DOM, ARIA, classes, callbacks and ordering.
 * ------------------------------------------------------------------------- */
export function RailSurfaceView(props) {
  const {
    floatingStyle, nativeCollapsed, collapsed, foldedFloating, geom,
    railLeftPx, railTopPx, railMaxHeightPx, railWidthPx, iconPx,
    store, active, visible, ordered, hiddenSet, homeLabel, navLabel,
    drag, overlays, grip, tipBind, hideTip, select, foldRail, unfoldRail,
    menu, picker, wsPicker, colorPicker, menuRef,
    pickIcon, pickWorkspaceIcon, pickColor, toggleHidden, resetState,
    navRef, tipNode, newYear,
  } = props;
  const dragId = drag.dragId;
  const ghostRef = drag.ghostRef;
  const itemRefs = drag.itemRefs;

  const children = [];
  if (floatingStyle) {
    const gripLabel = dshstUI('grip');
    // Tooltip handlers go first: tipBind also owns onPointerCancel, which must
    // not replace the grip's own cancel path. The grip hides the tip and rolls
    // its preview back in the same pointercancel event.
    children.push(h('div', Object.assign({}, tipBind(gripLabel), {
      key: 'grip', className: 'dshst-railGrip', role: 'button', tabIndex: 0, 'aria-label': gripLabel,
      onPointerDown: grip.onGripDown, onPointerMove: grip.onGripMove,
      onPointerUp: (event) => grip.onGripEnd(event, true),
      onPointerCancel: (event) => { hideTip(); grip.onGripEnd(event, false); },
      onKeyDown: grip.onGripKey,
    }), dshstGlyph('ellipsis', 12)));
  }
  const homeSelected = active === null;
  const railColors = store.railColors || {};
  children.push(
    h('button', Object.assign({
      key: 'home', type: 'button', className: 'dshst-railBtn dshst-home' + (homeSelected ? ' is-active' : ''), 'aria-label': homeLabel, 'data-dshst-id': 'home',
      'aria-current': homeSelected ? 'page' : undefined,
      onClick: () => { hideTip(); select(null); },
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
    onClick: () => { hideTip(); dshstOpenSettings(); },
  }, tipBind(gearLabel)), dshstGlyph('settings', iconPx)));

  if (floatingStyle && collapsed) {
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
      + (floatingStyle ? ' dshst-rail--floating' : '')
      + (nativeCollapsed ? ' dshst-rail--collapsed-native' : '')
      + (dragId === null ? '' : ' is-dragging')
      + (newYear && newYear.spark ? ' is-newyear-spark' : ''),
    'aria-label': navLabel,
    'data-dshst-rail': '',
    'data-dshst-ready': geom ? '1' : undefined,
    style: Object.assign(
      geom ? { left: railLeftPx + 'px', top: railTopPx + 'px', maxHeight: railMaxHeightPx + 'px' } : {},
      // Width and glyph size are independent knobs:
      //   rail width: compact 36 / comfortable 40 / wide 48
      //   icon size : small 14 / medium 16 / large 20
      // Default style: button box fills the rail minus its 2px side paddings.
      // Floating style: --dshst-btn is the capsule width; inner buttons stay 28px (CSS).
      { '--dshst-btn': (floatingStyle ? railWidthPx : railWidthPx - 4) + 'px', '--dshst-rail-w': railWidthPx + 'px', '--dshst-icon': iconPx + 'px', '--dshst-user-gap': store.railGap === null ? undefined : store.railGap + 'px' },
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
    newYearYear: newYear ? newYear.activeYear : null,
    onReplayNewYear: newYear ? newYear.replay : null,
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

  let newYearNode = null;
  if (newYear && newYear.spark) {
    const spark = newYear.spark;
    const sparks = spark.particles.length === 0 ? null : h('div', { className: 'dshst-newyear-sparks', 'aria-hidden': 'true' },
      spark.particles.map((particle, index) => h('i', {
        key: index,
        className: 'dshst-newyear-particle' + (particle.star ? ' is-star' : ''),
        style: {
          left: particle.left + 'px',
          top: particle.top + 'px',
          '--ny-dx': particle.dx + 'px',
          '--ny-dy': particle.dy + 'px',
          '--ny-rot': particle.rotation + 'deg',
          '--ny-mdx': particle.midDx + 'px',
          '--ny-mdy': particle.midDy + 'px',
          '--ny-mrot': particle.midRotation + 'deg',
          '--ny-size': particle.size + 'px',
          '--ny-delay': particle.delay + 'ms',
          '--ny-color': particle.color,
        },
      })));
    const toast = h('div', {
      className: 'dshst-newyear-toast',
      role: 'status',
      'aria-live': 'polite',
      style: { left: spark.toastLeft + 'px', top: spark.toastTop + 'px' },
    }, dshstUI('newyear.greeting', { year: spark.year }));
    newYearNode = ReactDOM.createPortal(h(React.Fragment, null, sparks, toast), document.body);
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
    return h(React.Fragment, null, handle, tipNode);
  }

  return h(React.Fragment, null, railNode, tipNode, menuNode, pickerNode, ghostNode, newYearNode);
}
