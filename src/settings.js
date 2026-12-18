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
  const setWidth = (name) => dshstSetState((s) => { if (DSHST_RAIL_WIDTH_KEYS.includes(name)) s.railWidth = name; return s; });
  const setIconSize = (name) => dshstSetState((s) => { if (DSHST_ICON_SIZE_KEYS.includes(name)) s.iconSize = name; return s; });
  const setStyle = (name) => dshstSetState((s) => { s.railStyle = name === 'qoder' ? 'qoder' : 'default'; return s; });
  const resetRail = () => dshstSetState((s) => { s.order = []; s.hidden = []; s.icons = {}; s.qoderOffset = 0; s.railFolded = false; return s; });
  const customized = state.order.length > 0 || state.hidden.length > 0 || Object.keys(state.icons).length > 0 || (typeof state.qoderOffset === 'number' && state.qoderOffset !== 0);
  const t = (zhText, enText) => (zh ? zhText : enText);

  return h('div', { className: 'dshst-set' },
    h('div', { className: 'dshst-setHead' },
      h('div', { className: 'dshst-setTitle' }, 'sidebar-tuner'),
      h('div', { className: 'dshst-setSub' }, t('侧栏图标列 · 0.5.0-alpha.8', 'Sidebar icon rail · 0.5.0-alpha.8')),
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, t('图标列', 'Icon rail')),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('样式', 'Style')),
          h('div', { className: 'dshst-setRowDesc' }, state.railStyle === 'qoder'
            ? t('Qoder 风格（悬浮方案）：圆角玻璃胶囊 dock，内含 28px 圆形按钮；胶囊宽度由下方「图标列宽度」决定。拖顶部握把可上下移动并记住位置（方向键可微调）。折叠时图标列停在原位不动，只收起会话区、内容区向左扩展；右键菜单与换图标照常可用。', 'Qoder style (floating scheme): rounded glass capsule dock with 28px round buttons; width follows "Rail width" below. Drag the grip at the top to move it up/down (arrow keys nudge); the position is remembered. On collapse the rail stays exactly where it is — only the session area collapses and the content area expands. Right-click and icon picking keep working.')
            : t('默认：紧凑原生风格；折叠时沿用原生折叠方案（图标列回到侧栏顶部原生折叠位置，原生紧凑外观）。两种状态都由自绘 rail 接管，右键菜单与换图标照常可用。', 'Default: compact native look; collapsing follows the native collapse scheme (rail docks to the native top position in compact look). Both states are self-drawn, so right-click and icon picking keep working.')),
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
          h('div', { className: 'dshst-setRowLabel' }, t('图标列宽度', 'Rail width')),
          h('div', { className: 'dshst-setRowDesc' }, state.railStyle === 'qoder'
            ? t('胶囊 dock 的宽度：紧凑 36px · 舒适 40px · 宽松 48px；内部圆形按钮固定 28px 居中。', 'Capsule dock width: compact 36px · comfortable 40px · wide 48px; the 28px round buttons stay centred.')
            : t('图标列总宽：紧凑 36px · 舒适 40px · 宽松 48px；按钮区随列宽收紧或放宽。', 'Total rail width: compact 36px · comfortable 40px · wide 48px; the button area grows with it.')),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': t('图标列宽度', 'Rail width') },
          [['compact', t('紧凑', 'Compact')], ['comfortable', t('舒适', 'Comfortable')], ['wide', t('宽松', 'Wide')]].map(([name, label]) => h('button', {
            key: name, type: 'button', role: 'radio', 'aria-checked': state.railWidth === name ? 'true' : 'false',
            title: DSHST_RAIL_WIDTHS[name] + ' px',
            className: 'dshst-segBtn' + (state.railWidth === name ? ' is-active' : ''),
            onClick: () => setWidth(name),
          }, label)),
        ),
      ),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('图标大小', 'Icon size')),
          h('div', { className: 'dshst-setRowDesc' }, t('图标字形尺寸：小 14px · 中 16px · 大 20px；只改图标，不改图标列宽度。', 'Glyph size: small 14px · medium 16px · large 20px; changes icons only, not the rail width.')),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': t('图标大小', 'Icon size') },
          [['small', t('小', 'S')], ['medium', t('中', 'M')], ['large', t('大', 'L')]].map(([name, label]) => h('button', {
            key: name, type: 'button', role: 'radio', 'aria-checked': state.iconSize === name ? 'true' : 'false',
            title: DSHST_ICON_SIZES[name] + ' px',
            className: 'dshst-segBtn' + (state.iconSize === name ? ' is-active' : ''),
            onClick: () => setIconSize(name),
          }, label)),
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
