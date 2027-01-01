import { dshstGlyph } from './icons.js';
import { dshstGetState, dshstSubscribeState, dshstSetState, DSHST_RAIL_WIDTH_KEYS, DSHST_ICON_SIZE_KEYS, DSHST_RAINBOW_MODES, DSHST_SURFACE_DEPTHS, dshstDefaultState, dshstResetCustomState, dshstHasCustomState, DSHST_RAIL_WIDTHS, DSHST_ICON_SIZES, DSHST_FONT_FEATURES } from './store.js';
import { dshstUseLocaleRevision, dshstT, dshstFmtNumber, dshstFmtTimes, dshstLocaleId, dshstFmtPx, dshstFmtPercent, dshstFmtEm } from './i18n.js';
import { dshstDevHooks } from './dev-hooks.js';
import { DSHST_VERSION } from './meta.js';
import { h } from './element.js';
import { DshstTimelineSettingsSection } from './timeline.js';

/* ---------------------------------------------------------------------------
 * sidebar-tuner settings — registered into DSH's OWN settings modal through
 * the native settings.section slots. All user-visible copy comes from the
 * namespaced i18n catalog (`settings.*`), follows DSH's ctx.locale live, uses
 * placeholders/Intl for numbers and flex/logical CSS for long translations.
 * ------------------------------------------------------------------------- */
export function SidebarTunerSectionIcon(props) {
  return dshstGlyph('sliders', (props && props.size) || 16);
}

export function SidebarTunerSettingsPage() {
  const [state, setState] = React.useState(() => dshstGetState());
  React.useEffect(() => dshstSubscribeState(setState), []);
  dshstUseLocaleRevision();
  const devPanelAvailable = typeof dshstDevHooks.panelIsOpen === 'function';
  const [devPanelOpen, setDevPanelOpen] = React.useState(() => (devPanelAvailable ? dshstDevHooks.panelIsOpen() : false));
  React.useEffect(() => {
    if (typeof dshstDevHooks.panelSubscribe !== 'function') return undefined;
    return dshstDevHooks.panelSubscribe(setDevPanelOpen);
  }, []);
  const S = (key, params) => dshstT('settings', key, params);
  const version = typeof DSHST_VERSION === 'string' ? DSHST_VERSION : '';
  const setWidth = (name) => dshstSetState((s) => { if (DSHST_RAIL_WIDTH_KEYS.includes(name)) s.railWidth = name; return s; });
  const setIconSize = (name) => dshstSetState((s) => { if (DSHST_ICON_SIZE_KEYS.includes(name)) s.iconSize = name; return s; });
  const setStyle = (name) => dshstSetState((s) => { s.railStyle = name === 'floating' ? 'floating' : 'default'; return s; });
  const setRainbow = (name) => dshstSetState((s) => { if (DSHST_RAINBOW_MODES.includes(name)) s.rainbowFolders = name; return s; });
  const setSurfaceDepth = (name) => dshstSetState((s) => { if (DSHST_SURFACE_DEPTHS.includes(name)) s.surfaceDepth = name; return s; });
  const setCardDepth = (name) => dshstSetState((s) => { if (DSHST_SURFACE_DEPTHS.includes(name)) s.cardDepth = name; return s; });
  const setNum = (key, min, max, raw) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    dshstSetState((s) => { s[key] = Math.max(min, Math.min(max, n)); return s; });
  };
  const resetHint = S('slider.resetHint');
  const resetSlider = (key) => {
    const defaults = dshstDefaultState();
    if (!Object.prototype.hasOwnProperty.call(defaults, key)) return;
    dshstSetState((s) => { s[key] = defaults[key]; return s; });
  };
  const sliderResetProps = (key) => ({
    'data-dshst-key': key,
    title: resetHint,
    'aria-description': resetHint,
    onDoubleClick: (event) => { event.preventDefault(); resetSlider(key); },
  });
  const toggleFeature = (name) => dshstSetState((s) => {
    const current = Array.isArray(s.fontFeatures) ? s.fontFeatures : [];
    s.fontFeatures = current.includes(name) ? current.filter((x) => x !== name) : current.concat(name);
    return s;
  });
  const resetCustom = () => dshstSetState((s) => dshstResetCustomState(s));
  const resetAll = () => dshstSetState(() => dshstDefaultState());
  const customized = dshstHasCustomState(state);
  const fmtWeight = (v) => (v > 0 ? dshstFmtNumber(v, { maximumFractionDigits: 0 }) : S('native'));
  const fmtLh = (v) => (v > 0 ? dshstFmtTimes(v) : S('native'));
  const styleKey = state.railStyle === 'floating' ? 'floating' : 'default';
  const surfaceDepth = DSHST_SURFACE_DEPTHS.includes(state.surfaceDepth) ? state.surfaceDepth : 'restrained';
  const cardDepth = DSHST_SURFACE_DEPTHS.includes(state.cardDepth) ? state.cardDepth : 'restrained';
  const rainbowOn = DSHST_RAINBOW_MODES.includes(state.rainbowFolders) && state.rainbowFolders !== 'off';
  const effectiveGap = state.railGap === null ? (styleKey === 'floating' ? 4 : 2) : state.railGap;

  const sliderRow = (key, labelKey, descKey, min, max, step, display) => {
    const label = S(labelKey);
    return h('div', { className: 'dshst-setRow dshst-setRow--slider', key },
      h('div', { className: 'dshst-setRowText' },
        h('div', { className: 'dshst-setRowLabel' }, label),
        h('div', { className: 'dshst-setRowDesc' }, S(descKey)),
      ),
      h('div', { className: 'dshst-sliderWrap' },
        h('input', {
          type: 'range', className: 'dshst-slider', min, max, step, value: state[key],
          'aria-label': label,
          onChange: (event) => setNum(key, min, max, /** @type {HTMLInputElement} */ (event.target).value),
          ...sliderResetProps(key),
        }),
        h('span', { className: 'dshst-sliderVal' }, display(state[key])),
      ),
    );
  };

  return h('div', { className: 'dshst-set', lang: dshstLocaleId(), dir: 'auto' },
    h('div', { className: 'dshst-setHead' },
      h('div', { className: 'dshst-setHeadText' },
        h('div', { className: 'dshst-setTitle' }, S('title')),
        h('div', { className: 'dshst-setSub' }, S('subtitle', { version })),
      ),
      devPanelAvailable ? h('button', {
        type: 'button',
        className: 'dshst-devOpenBtn' + (devPanelOpen ? ' is-open' : ''),
        'aria-pressed': devPanelOpen ? 'true' : 'false',
        onClick: () => { if (typeof dshstDevHooks.panelSetOpen === 'function') dshstDevHooks.panelSetOpen(!devPanelOpen); },
      }, S(devPanelOpen ? 'devPanel.close' : 'devPanel.open')) : null,
    ),
    h('section', { className: 'dshst-setGroup dshst-setMaster' },
      h('div', { className: 'dshst-setGroupTitle' }, S('group.master')),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('enabled.label')),
          h('div', { className: 'dshst-setRowDesc' }, S('enabled.desc')),
        ),
        h('div', { className: 'dshst-switchWrap' },
          h('span', { className: 'dshst-switchState' + (state.enabled !== false ? ' is-on' : '') }, S(state.enabled !== false ? 'enabled.on' : 'enabled.off')),
          h('button', {
            type: 'button', role: 'switch', 'aria-checked': state.enabled !== false ? 'true' : 'false', 'aria-label': S('enabled.label'),
            className: 'dshst-switch' + (state.enabled !== false ? ' is-on' : ''),
            onClick: () => dshstSetState((s) => { s.enabled = s.enabled === false; return s; }),
          }, h('span', { className: 'dshst-switchThumb', 'aria-hidden': 'true' })),
        ),
      ),
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, S('group.surface')),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('surface.label')),
          h('div', { className: 'dshst-setRowDesc' }, S('surface.desc.' + surfaceDepth)),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': S('aria.surfaceDepth') },
          DSHST_SURFACE_DEPTHS.map((name) => h('button', {
            key: name, type: 'button', role: 'radio', 'aria-checked': surfaceDepth === name ? 'true' : 'false',
            className: 'dshst-segBtn' + (surfaceDepth === name ? ' is-active' : ''),
            onClick: () => setSurfaceDepth(name),
          }, S('surface.' + name))),
        ),
      ),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('card.label')),
          h('div', { className: 'dshst-setRowDesc' }, S('card.desc.' + cardDepth)),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': S('aria.cardDepth') },
          DSHST_SURFACE_DEPTHS.map((name) => h('button', {
            key: name, type: 'button', role: 'radio', 'aria-checked': cardDepth === name ? 'true' : 'false',
            className: 'dshst-segBtn' + (cardDepth === name ? ' is-active' : ''),
            onClick: () => setCardDepth(name),
          }, S('surface.' + name))),
        ),
      ),
      h('div', { className: 'dshst-setScope' }, S('surface.scope')),
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, S('group.rail')),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('style.label')),
          h('div', { className: 'dshst-setRowDesc' }, S(styleKey === 'floating' ? 'style.desc.floating' : 'style.desc.compact')),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': S('aria.railStyle') },
          [['default', S('style.compact')], ['floating', S('style.floating')]].map(([name, label]) => h('button', {
            key: name, type: 'button', role: 'radio', 'aria-checked': styleKey === name ? 'true' : 'false',
            className: 'dshst-segBtn' + (styleKey === name ? ' is-active' : ''),
            onClick: () => setStyle(name),
          }, label)),
        ),
      ),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('width.label')),
          h('div', { className: 'dshst-setRowDesc' }, S(styleKey === 'floating' ? 'width.desc.floating' : 'width.desc.compact')),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': S('aria.railWidth') },
          DSHST_RAIL_WIDTH_KEYS.map((name) => h('button', {
            key: name, type: 'button', role: 'radio', 'aria-checked': state.railWidth === name ? 'true' : 'false',
            title: dshstFmtPx(DSHST_RAIL_WIDTHS[name]),
            className: 'dshst-segBtn' + (state.railWidth === name ? ' is-active' : ''),
            onClick: () => setWidth(name),
          }, S('width.' + name))),
        ),
      ),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('iconSize.label')),
          h('div', { className: 'dshst-setRowDesc' }, S('iconSize.desc')),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': S('aria.iconSize') },
          DSHST_ICON_SIZE_KEYS.map((name) => h('button', {
            key: name, type: 'button', role: 'radio', 'aria-checked': state.iconSize === name ? 'true' : 'false',
            title: dshstFmtPx(DSHST_ICON_SIZES[name]),
            className: 'dshst-segBtn' + (state.iconSize === name ? ' is-active' : ''),
            onClick: () => setIconSize(name),
          }, S('iconSize.' + name))),
        ),
      ),
      h('div', { className: 'dshst-setRow dshst-setRow--slider', key: 'railGap' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('iconGap.label')),
          h('div', { className: 'dshst-setRowDesc' }, S('iconGap.desc')),
        ),
        h('div', { className: 'dshst-sliderWrap' },
          h('input', {
            type: 'range', className: 'dshst-slider', min: 0, max: 12, step: 1,
            value: effectiveGap, 'aria-label': S('aria.iconGap'),
            onChange: (event) => setNum('railGap', 0, 12, /** @type {HTMLInputElement} */ (event.target).value),
            ...sliderResetProps('railGap'),
          }),
          h('span', { className: 'dshst-sliderVal' }, state.railGap === null ? S('iconGap.auto') : dshstFmtPx(state.railGap)),
          h('button', { type: 'button', className: 'dshst-miniBtn', disabled: state.railGap === null, onClick: () => dshstSetState((s) => { s.railGap = null; return s; }) }, S('iconGap.auto')),
        ),
      ),
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, S('group.tree')),
      sliderRow('listScale', 'scale.label', 'scale.desc', 0.7, 1.6, 0.01, (v) => dshstFmtPercent(v)),
      sliderRow('rowHeight', 'rowHeight.label', 'rowHeight.desc', 24, 40, 1, (v) => dshstFmtPx(v)),
      h(React.Fragment, { key: 'rainbowFolders' },
        h('div', { className: 'dshst-setRow dshst-setRow--rainbow' },
          h('div', { className: 'dshst-setRowText' },
            h('div', { className: 'dshst-setRowLabel' }, S('rainbow.label')),
            h('div', { className: 'dshst-setRowDesc' }, S('rainbow.desc')),
          ),
          h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': S('rainbow.label') },
            DSHST_RAINBOW_MODES.map((name) => h('button', {
              key: name, type: 'button', role: 'radio', 'aria-checked': state.rainbowFolders === name ? 'true' : 'false',
              className: 'dshst-segBtn' + (state.rainbowFolders === name ? ' is-active' : ''),
              onClick: () => setRainbow(name),
            }, S('rainbow.' + name))),
          ),
        ),
        h('div', { className: 'dshst-setRow dshst-setRow--rainbowFollow' + (rainbowOn ? '' : ' is-disabled') },
          h('div', { className: 'dshst-setRowText' },
            h('div', { className: 'dshst-setRowLabel' }, S('rainbowActive.label')),
            h('div', { className: 'dshst-setRowDesc' }, S('rainbowActive.desc')),
          ),
          h('div', { className: 'dshst-switchWrap' },
            h('span', { className: 'dshst-switchState' + (state.rainbowActiveSession !== false ? ' is-on' : '') }, S(state.rainbowActiveSession !== false ? 'rainbowActive.on' : 'rainbowActive.off')),
            h('button', {
              type: 'button', role: 'switch', 'aria-checked': state.rainbowActiveSession !== false ? 'true' : 'false', 'aria-label': S('rainbowActive.label'),
              className: 'dshst-switch' + (state.rainbowActiveSession !== false ? ' is-on' : ''),
              disabled: !rainbowOn,
              onClick: () => dshstSetState((s) => { s.rainbowActiveSession = s.rainbowActiveSession === false; return s; }),
            }, h('span', { className: 'dshst-switchThumb', 'aria-hidden': 'true' })),
          ),
        ),
      ),
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, S('group.typography')),
      h('div', { className: 'dshst-setRow dshst-setRow--slider' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('lineHeight.label')),
          h('div', { className: 'dshst-setRowDesc' }, S('lineHeight.desc')),
        ),
        h('div', { className: 'dshst-setCtrl' },
          h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': S('aria.lineHeightMode') },
            h('button', { type: 'button', role: 'radio', 'aria-checked': state.contentLineHeight > 0 ? 'false' : 'true', className: 'dshst-segBtn' + (state.contentLineHeight > 0 ? '' : ' is-active'), onClick: () => setNum('contentLineHeight', 0, 2.4, 0) }, S('native')),
            h('button', { type: 'button', role: 'radio', 'aria-checked': state.contentLineHeight > 0 ? 'true' : 'false', className: 'dshst-segBtn' + (state.contentLineHeight > 0 ? ' is-active' : ''), onClick: () => { if (!(state.contentLineHeight > 0)) setNum('contentLineHeight', 1.1, 2.4, 1.5); } }, S('custom')),
          ),
          state.contentLineHeight > 0 ? h('div', { className: 'dshst-sliderWrap' },
            h('input', { type: 'range', className: 'dshst-slider', min: 1.1, max: 2.4, step: 0.05, value: state.contentLineHeight, 'aria-label': S('aria.lineHeightValue'), onChange: (event) => setNum('contentLineHeight', 1.1, 2.4, /** @type {HTMLInputElement} */ (event.target).value), ...sliderResetProps('contentLineHeight') }),
            h('span', { className: 'dshst-sliderVal' }, fmtLh(state.contentLineHeight)),
          ) : null,
        ),
      ),
      sliderRow('letterSpacing', 'letterSpacing.label', 'letterSpacing.desc', -0.05, 0.08, 0.005, (v) => dshstFmtEm(v)),
      sliderRow('fontWeight', 'fontWeight.label', 'fontWeight.desc', 0, 900, 50, fmtWeight),
      h('div', { className: 'dshst-setRow dshst-setRow--top' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('features.label')),
          h('div', { className: 'dshst-setRowDesc' }, S('features.desc')),
        ),
        h('div', { className: 'dshst-chips', role: 'group', 'aria-label': S('aria.features') },
          DSHST_FONT_FEATURES.map((name) => {
            const on = Array.isArray(state.fontFeatures) && state.fontFeatures.includes(name);
            return h('button', {
              key: name, type: 'button', 'aria-pressed': on ? 'true' : 'false', title: S('feature.' + name + '.hint'),
              className: 'dshst-chip' + (on ? ' is-active' : ''), onClick: () => toggleFeature(name),
            }, name);
          }),
        ),
      ),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('terminal.label')),
          h('div', { className: 'dshst-setRowDesc' }, S('terminal.desc')),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': S('aria.terminalLigatures') },
          [[false, S('terminal.off')], [true, S('terminal.on')]].map(([value, label]) => h('button', {
            key: String(value), type: 'button', role: 'radio', 'aria-checked': (state.terminalLigatures === true) === value ? 'true' : 'false',
            className: 'dshst-segBtn' + ((state.terminalLigatures === true) === value ? ' is-active' : ''),
            onClick: () => dshstSetState((s) => { s.terminalLigatures = value; return s; }),
          }, label)),
        ),
      ),
    ),
    h(DshstTimelineSettingsSection, { key: 'timeline', state, S }),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, S('group.footer')),
      sliderRow('footerScale', 'footerScale.label', 'footerScale.desc', 0.7, 1.6, 0.01, (v) => dshstFmtPercent(v)),
      sliderRow('accountScale', 'accountScale.label', 'accountScale.desc', 0.7, 1.6, 0.01, (v) => dshstFmtPercent(v)),
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, S('group.reset')),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('reset.all.label')),
          h('div', { className: 'dshst-setRowDesc' }, S('reset.all.desc')),
        ),
        h('button', { type: 'button', className: 'dshst-setBtn', onClick: resetAll }, S('reset.all.button')),
      ),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, S('custom.label')),
          h('div', { className: 'dshst-setRowDesc' }, S('custom.desc')),
        ),
        h('button', { type: 'button', className: 'dshst-setBtn', disabled: !customized, onClick: resetCustom }, S('custom.button')),
      ),
    ),
    h('div', { className: 'dshst-setFoot' }, S('footer')),
  );
}
