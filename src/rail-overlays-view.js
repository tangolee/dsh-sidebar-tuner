import { dshstUseLocaleRevision } from './i18n.js';
import { DSHST_LIBRARY_KEYS, DSHST_LIBRARY, dshstGlyph } from './icons.js';
import { dshstIconLabel, dshstUI, DSHST_COLOR_SWATCHES, dshstEntryGlyph } from './rail-shared.js';
import { h } from './element.js';
import { dshstNormalizeColor } from './store.js';
import { dshstColorGridTargetIndex } from './picker-controls.js';

/* ---------------------------------------------------------------------------
 * Rail overlay views (extracted from rail.js, 0.5.7 debt).
 *
 * Render components: the real IconPicker, ColorPicker dialogs and the
 * right-click menu portal. Overlay state/focus return live in rail-overlays.js;
 * ColorPicker owns its roving listbox focus and IconPicker exposes one clear
 * restore-default action instead of two buttons for the same native reset.
 * ------------------------------------------------------------------------- */
/* ------------------------------ icon picker ------------------------------ */
export function IconPicker(props) {
  dshstUseLocaleRevision();
  const { entry, current, onPick, onClose, nativeLabel, note } = props;
  const [query, setQuery] = React.useState('');
  React.useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const q = query.trim().toLowerCase();
  const keys = DSHST_LIBRARY_KEYS.filter((key) => {
    if (q === '') return true;
    const item = DSHST_LIBRARY[key];
    return (key + ' ' + item.name + ' ' + dshstIconLabel(key) + ' ' + item.keys).toLowerCase().includes(q);
  });
  const nativeActive = current === undefined || current === null || current === 'native';
  let nativePreview;
  try { nativePreview = entry.component ? h(entry.component, { size: 20, active: false }) : dshstGlyph(entry.fallback || 'generic', 20); }
  catch (e) { nativePreview = dshstGlyph(entry.fallback || 'generic', 20); }
  const title = dshstUI('picker.title', { name: entry.label || entry.id });
  const onPickerKey = (event) => {
    const root = event.currentTarget;
    const search = root.querySelector('.dshst-pickerSearch');
    const inSearch = document.activeElement === search;
    if (inSearch && (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Home' || event.key === 'End')) return;
    const items = Array.from(root.querySelectorAll('.dshst-pickerNative, .dshst-pickerCell'));
    if (items.length === 0) return;
    const at = items.indexOf(document.activeElement);
    let next = -1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = at < 0 ? 0 : (at + 1) % items.length;
    else if (event.key === 'ArrowUp') next = at <= 0 ? items.length - 1 : at - 1;
    else if (event.key === 'ArrowLeft') next = at <= 0 ? items.length - 1 : at - 1;
    else if (event.key === 'Home' && !inSearch) next = 0;
    else if (event.key === 'End' && !inSearch) next = items.length - 1;
    if (next >= 0) { event.preventDefault(); try { items[next].focus(); } catch (e) {} }
  };
  return ReactDOM.createPortal(
    h(React.Fragment, null,
      h('div', { className: 'dshst-scrim', onPointerDown: onClose }),
      h('div', { className: 'dshst-picker', role: 'dialog', 'aria-label': title, onKeyDown: onPickerKey },
        h('div', { className: 'dshst-pickerHead' },
          h('div', { className: 'dshst-pickerTitle' }, title),
          h('button', { type: 'button', className: 'dshst-pickerClose', 'aria-label': dshstUI('picker.close'), onClick: onClose }, '×'),
        ),
        h('input', {
          className: 'dshst-pickerSearch', type: 'search', autoFocus: true,
          placeholder: dshstUI('picker.search'),
          value: query, onChange: (event) => setQuery(/** @type {HTMLInputElement} */ (event.target).value),
        }),
        h('div', { className: 'dshst-pickerNote' }, note || dshstUI('picker.note')),
        h('button', {
          type: 'button',
          className: 'dshst-pickerNative' + (nativeActive ? ' is-active' : ''),
          onClick: () => onPick('native'),
        }, h('span', { className: 'dshst-pickerNativeGlyph' }, nativePreview), h('span', null, nativeLabel || dshstUI('picker.native')),
          nativeActive ? h('span', { className: 'dshst-pickerCheck' }, '✓') : null),
        h('div', { className: 'dshst-pickerGrid', role: 'listbox', 'aria-label': dshstUI('picker.library') },
          keys.map((key) => {
            const active = current === key;
            const label = dshstIconLabel(key);
            return h('button', {
              key, type: 'button', role: 'option', 'aria-selected': active ? 'true' : 'false',
              className: 'dshst-pickerCell' + (active ? ' is-active' : ''),
              title: label + ' · ' + key,
              onClick: () => onPick(key),
            }, dshstGlyph(key, 20), h('span', { className: 'dshst-pickerCellName' }, label));
          }),
        ),
        h('div', { className: 'dshst-pickerFoot' },
          h('button', { type: 'button', className: 'dshst-pickerFootBtn', onClick: () => onPick('native') }, dshstUI('picker.restore'))),
      ),
    ),
    document.body,
  );
}

/* --------------------------- right-click colour card --------------------- */
/* One dialog serves workspace folders and rail icons. Preset swatches apply
 * immediately; the native colour well and #rrggbb field stage a custom colour
 * until Apply, so the OS picker can be adjusted without closing the card. */
export function ColorPicker(props) {
  dshstUseLocaleRevision();
  const { title, note, kind, current, onPick, onClose } = props;
  const [draft, setDraft] = React.useState(() => current || '#4176e6');
  const normalized = dshstNormalizeColor(/^[0-9a-f]{6}$/i.test(draft.trim()) ? '#' + draft.trim() : draft);
  const draftColor = normalized;
  const applyDraft = () => { if (draftColor !== null) onPick(draftColor); };
  const swatchGridRef = React.useRef(null);
  const [focusIndex, setFocusIndex] = React.useState(() => Math.max(0, DSHST_COLOR_SWATCHES.indexOf(current)));
  React.useEffect(() => {
    const grid = swatchGridRef.current;
    const initial = grid && grid.querySelector('[role="option"][tabindex="0"]');
    if (initial && typeof initial.focus === 'function') { try { initial.focus(); } catch (e) { /* ok */ } }
  }, []);
  const onSwatchGridKey = (event) => {
    const items = Array.from(event.currentTarget.querySelectorAll('[role="option"]'));
    const at = items.indexOf(document.activeElement);
    const next = dshstColorGridTargetIndex(event.key, at, items.length, 8);
    if (next === null) return;
    event.preventDefault();
    if (next === at) return;
    setFocusIndex(next);
    try { items[next].focus(); } catch (e) { /* ok */ }
  };
  return ReactDOM.createPortal(
    h(React.Fragment, null,
      h('div', { className: 'dshst-scrim', onPointerDown: onClose }),
      h('div', { className: 'dshst-picker dshst-colorPicker', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { className: 'dshst-pickerHead' },
          h('div', { className: 'dshst-pickerTitle' }, title),
          h('button', { type: 'button', className: 'dshst-pickerClose', 'aria-label': dshstUI('picker.close'), onClick: onClose }, '×'),
        ),
        h('div', { className: 'dshst-pickerNote' }, note),
        h('button', {
          type: 'button',
          className: 'dshst-colorAuto dshst-colorAuto--' + kind + (current === null ? ' is-active' : ''),
          'aria-pressed': current === null ? 'true' : 'false',
          onClick: () => onPick(null),
        },
        h('span', { className: 'dshst-colorAutoSwatch', 'aria-hidden': 'true' }),
        h('span', { className: 'dshst-colorAutoLabel' }, dshstUI('color.auto.' + kind)),
        current === null ? h('span', { className: 'dshst-colorAutoCheck' }, dshstGlyph('check', 15)) : null),
        h('div', { className: 'dshst-colorGrid', role: 'listbox', 'aria-label': dshstUI('color.palette'), ref: swatchGridRef, onKeyDown: onSwatchGridKey },
          DSHST_COLOR_SWATCHES.map((color, index) => {
            const active = current === color;
            return h('button', {
              key: color, type: 'button', role: 'option', 'aria-selected': active ? 'true' : 'false',
              tabIndex: index === focusIndex ? 0 : -1, onFocus: () => setFocusIndex(index),
              className: 'dshst-swatch' + (active ? ' is-active' : ''), title: color, 'aria-label': color,
              style: { '--dshst-swatch-color': color }, onClick: () => onPick(color),
            }, active ? h('span', { className: 'dshst-swatchCheck', 'aria-hidden': 'true' }, dshstGlyph('check', 15)) : null);
          }),
        ),
        h('div', { className: 'dshst-colorCustom' },
          h('span', { className: 'dshst-colorCustomLabel' }, dshstUI('color.custom')),
          h('input', {
            type: 'color', className: 'dshst-colorWell', value: draftColor || '#4176e6',
            'aria-label': dshstUI('color.custom'), onChange: (event) => setDraft(String(/** @type {HTMLInputElement} */ (event.target).value || '').toLowerCase()),
          }),
          h('input', {
            type: 'text', className: 'dshst-colorHex', value: draft, placeholder: '#RRGGBB', maxLength: 7,
            spellCheck: false, autoComplete: 'off', 'aria-label': dshstUI('color.hex'),
            onChange: (event) => setDraft(String(/** @type {HTMLInputElement} */ (event.target).value || '')),
            onKeyDown: (event) => { if (event.key === 'Enter') { event.preventDefault(); applyDraft(); } },
          }),
          h('button', { type: 'button', className: 'dshst-colorApply', disabled: draftColor === null, onClick: applyDraft }, dshstUI('color.apply')),
        ),
      ),
    ),
    document.body,
  );
}

/* ---------------------------- right-click menu --------------------------- */
/* Portal markup only. Ordering, visibility writes, icon/color transitions and
 * focus restoration remain owned by SidebarRail / useDshstRailOverlays. */
export function RailContextMenu(props) {
  const menu = props.menu;
  const ordered = props.ordered;
  const hiddenSet = props.hiddenSet;
  const store = props.store;
  const homeLabel = props.homeLabel;
  const railColors = props.railColors;
  const selectedEntryId = menu && menu.id ? menu.id : null;
  const rows = [];
  rows.push(h('div', { key: 'title', className: 'dshst-menuTitle' }, dshstUI('menu.title')));
  if (selectedEntryId !== null) {
    const entry = ordered.find((e) => e.id === selectedEntryId);
    if (entry) {
      rows.push(h('button', { key: 'change', type: 'button', role: 'menuitem', className: 'dshst-menuAction', onClick: () => props.onOpenIconPicker(entry.id, entry.label || entry.id) },
      dshstGlyph('palette', 16), h('span', null, dshstUI('menu.change'))));
    }
    if (entry || selectedEntryId === 'home') {
      const colorTarget = entry ? { id: entry.id, label: entry.label || entry.id } : { id: 'home', label: homeLabel };
      rows.push(h('button', { key: 'color', type: 'button', role: 'menuitem', className: 'dshst-menuAction', onClick: () => props.onOpenRailColorPicker(colorTarget) },
        dshstGlyph('swatchBook', 16), h('span', null, dshstUI('menu.color'))));
      rows.push(h('div', { key: 'sepA', className: 'dshst-menuSep' }));
    }
  }
  for (const entry of ordered) {
    const shown = !hiddenSet.has(entry.id);
    rows.push(h('button', {
      key: entry.id, type: 'button', role: 'menuitemcheckbox', 'aria-checked': shown ? 'true' : 'false',
      className: 'dshst-menuRow' + (shown ? '' : ' is-hidden'),
      title: dshstUI(shown ? 'menu.hide' : 'menu.show'),
      onClick: () => props.onToggleHidden(entry.id),
    },
    h('span', { className: 'dshst-menuGlyph', style: dshstNormalizeColor(railColors[entry.id]) === null ? undefined : { color: railColors[entry.id] } }, dshstEntryGlyph(entry, false, store, 16)),
    h('span', { className: 'dshst-menuLabel' }, entry.label || entry.id),
    h('span', { className: 'dshst-menuCheck' + (shown ? ' is-on' : ''), 'aria-hidden': 'true' }, shown ? dshstGlyph('pin', 14) : null)));
  }
  if (props.newYearYear !== null && typeof props.onReplayNewYear === 'function') {
    rows.push(h('button', { key: 'newyear', type: 'button', role: 'menuitem', className: 'dshst-menuAction', onClick: () => { props.onReplayNewYear(); props.onClose(); } },
      dshstGlyph('sparkles', 16), h('span', null, dshstUI('menu.newyear'))));
  }
  rows.push(h('div', { key: 'sepB', className: 'dshst-menuSep' }));
  rows.push(h('button', { key: 'reset', type: 'button', role: 'menuitem', className: 'dshst-menuAction', onClick: () => { props.onReset(); props.onClose(); } },
    dshstGlyph('refresh', 16), h('span', null, dshstUI('menu.reset'))));
  return ReactDOM.createPortal(
    h(React.Fragment, null,
      h('div', { className: 'dshst-scrim', onPointerDown: props.onClose, onContextMenu: (event) => { event.preventDefault(); props.onClose(); } }),
      h('div', { className: 'dshst-menu', ref: props.menuRef, role: 'menu', tabIndex: -1, style: { left: menu.x + 'px', top: menu.y + 'px' }, onContextMenu: (event) => event.preventDefault(), onKeyDown: props.onMenuKey }, rows),
    ), document.body);
}
