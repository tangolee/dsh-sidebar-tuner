/* ---------------------------------------------------------------------------
 * sidebar-tuner settings — registered into DSH's OWN settings modal through
 * the same `settings.section` / `settings.section.icon` slots islands-ui uses.
 * No floating panel / popover is drawn by the rail: the gear opens this page.
 * ------------------------------------------------------------------------- */
var h = React.createElement;

function SidebarTunerSectionIcon(props) {
  return dshstGlyph('sliders', (props && props.size) || 16);
}

function SidebarTunerSettingsPage() {
  const [state, setState] = React.useState(() => dshstGetState());
  React.useEffect(() => dshstSubscribeState(setState), []);
  const zh = dshstIsZh();
  const setSize = (n) => dshstSetState((s) => { s.buttonSize = n; return s; });
  const setStyle = (name) => dshstSetState((s) => { s.railStyle = name === 'qoder' ? 'qoder' : 'default'; return s; });
  const resetRail = () => dshstSetState((s) => { s.order = []; s.hidden = []; s.icons = {}; return s; });
  const customized = state.order.length > 0 || state.hidden.length > 0 || Object.keys(state.icons).length > 0;
  const t = (zhText, enText) => (zh ? zhText : enText);

  return h('div', { className: 'dshst-set' },
    h('div', { className: 'dshst-setHead' },
      h('div', { className: 'dshst-setTitle' }, 'sidebar-tuner'),
      h('div', { className: 'dshst-setSub' }, t('侧栏图标列 · 0.5.0-alpha.4', 'Sidebar icon rail · 0.5.0-alpha.4')),
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, t('图标列', 'Icon rail')),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('样式', 'Style')),
          h('div', { className: 'dshst-setRowDesc' }, state.railStyle === 'qoder'
            ? t('Qoder 风格：36/40px 圆角玻璃胶囊 dock 的宽度，内含 28px 圆形按钮；图标列整体浮在侧栏左侧。', 'Qoder style: a 36/40px rounded glass capsule dock holding 28px round buttons.')
            : t('默认：紧凑原生风格，方形圆角按钮贴着原生滚动区排列。', 'Default: compact native-like rail with rounded-square buttons in the shipped column.')),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': t('图标列样式', 'Rail style') },
          [['default', t('紧凑原生', 'Compact')], ['qoder', 'Qoder']].map(([name, label]) => h('button', {
            key: name, type: 'button', role: 'radio', 'aria-checked': (state.railStyle === 'qoder' ? 'qoder' : 'default') === name ? 'true' : 'false',
            className: 'dshst-segBtn' + ((state.railStyle === 'qoder' ? 'qoder' : 'default') === name ? ' is-active' : ''),
            onClick: () => setStyle(name),
          }, label)),
        ),
      ),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('按钮尺寸', 'Button size')),
          h('div', { className: 'dshst-setRowDesc' }, state.railStyle === 'qoder'
            ? t('Qoder 样式中为胶囊 dock 的宽度（36 / 40px），内部按钮固定 28px 圆形。', 'In Qoder style this is the capsule dock width (36 / 40px); the round buttons inside stay 28px.')
            : t('图标按钮边长；图标列宽度 = 按钮 + 4px，随之自动收紧。', 'Side of each icon button; the rail width = button + 4px.')),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': t('按钮尺寸', 'Button size') },
          [36, 40].map((n) => h('button', {
            key: n, type: 'button', role: 'radio', 'aria-checked': state.buttonSize === n ? 'true' : 'false',
            className: 'dshst-segBtn' + (state.buttonSize === n ? ' is-active' : ''),
            onClick: () => setSize(n),
          }, n + ' px')),
        ),
      ),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('自定义', 'Customisation')),
          h('div', { className: 'dshst-setRowDesc' }, t('图标默认使用插件原生图标。在图标列上右键可显示/隐藏条目、逐个更改图标；拖动可排序。', 'Icons default to the plugin\'s own. Right-click the rail to show/hide entries and change icons one by one; drag to reorder.')),
        ),
        h('button', { type: 'button', className: 'dshst-setBtn', disabled: !customized, onClick: resetRail }, t('恢复默认', 'Reset to defaults')),
      ),
    ),
    h('div', { className: 'dshst-setFoot' }, t('Qoder 样式参考本机 Qoder CN 的 sidebar dock 实现；其余外观项（缩放、行高、页脚折叠等）在 alpha.4 后续接入本页。', 'Qoder style is modelled on the local Qoder CN sidebar dock; further appearance options arrive on this page later in alpha.4.')),
  );
}
