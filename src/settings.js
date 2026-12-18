/* ---------------------------------------------------------------------------
 * sidebar-tuner settings — registered into DSH's OWN settings modal through
 * the same `settings.section` / `settings.section.icon` slots islands-ui uses.
 * No floating panel / popover is drawn by the rail: the gear opens this page.
 * ------------------------------------------------------------------------- */
var h = React.createElement;
const DSHST_TYPO_FEATURE_LIST = [
  ['calt', '上下文替代：箭头、连写自动换字形'],
  ['case', '全大写时标点对齐视觉中线'],
  ['tnum', '等宽数字：列表序号不再跳动'],
  ['ss01', '风格集 1（视字体而定）'],
  ['cv11', '单层 a（部分可变字体支持）'],
];

function SidebarTunerSectionIcon(props) {
  return dshstGlyph('sliders', (props && props.size) || 16);
}

function SidebarTunerSettingsPage() {
  const [state, setState] = React.useState(() => dshstGetState());
  React.useEffect(() => dshstSubscribeState(setState), []);
  const zh = dshstIsZh();
  const t = (zhText, enText) => (zh ? zhText : enText);
  const setWidth = (name) => dshstSetState((s) => { if (DSHST_RAIL_WIDTH_KEYS.includes(name)) s.railWidth = name; return s; });
  const setIconSize = (name) => dshstSetState((s) => { if (DSHST_ICON_SIZE_KEYS.includes(name)) s.iconSize = name; return s; });
  const setStyle = (name) => dshstSetState((s) => { s.railStyle = name === 'qoder' ? 'qoder' : 'default'; return s; });
  const setNum = (key, min, max, raw) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    dshstSetState((s) => { s[key] = Math.max(min, Math.min(max, n)); return s; });
  };
  const toggleFeature = (name) => dshstSetState((s) => {
    const current = Array.isArray(s.fontFeatures) ? s.fontFeatures : [];
    s.fontFeatures = current.includes(name) ? current.filter((x) => x !== name) : current.concat(name);
    return s;
  });
  const resetCustom = () => dshstSetState((s) => {
    s.order = []; s.hidden = []; s.icons = {}; s.workspaceIcons = {}; s.qoderOffset = 0; s.railFolded = false;
    return s;
  });
  const resetAll = () => dshstSetState((s) => {
    s.railWidth = 'comfortable'; s.iconSize = 'medium'; s.railStyle = 'default';
    s.qoderOffset = 0; s.footFolded = false; s.railFolded = false;
    s.listScale = 1; s.contentLineHeight = 0; s.letterSpacing = 0; s.fontWeight = 0; s.fontFeatures = []; s.terminalLigatures = false;
    s.rowHeight = 32; s.railGap = null;
    s.workspaceIcons = {}; s.order = []; s.hidden = []; s.icons = {};
    return s;
  });
  const customized = state.order.length > 0 || state.hidden.length > 0 || Object.keys(state.icons).length > 0
    || Object.keys(state.workspaceIcons || {}).length > 0
    || (typeof state.qoderOffset === 'number' && state.qoderOffset !== 0) || state.railFolded === true;
  const fmtEm = (v) => (v > 0 ? '+' : '') + Number(v).toFixed(3) + 'em';
  const fmtWeight = (v) => (v > 0 ? String(v) : t('跟随原生', 'Native'));
  const fmtLh = (v) => (v > 0 ? Number(v).toFixed(2) + '×' : t('跟随原生', 'Native'));

  const sliderRow = (key, label, desc, min, max, step, display) => h('div', { className: 'dshst-setRow dshst-setRow--slider', key },
    h('div', { className: 'dshst-setRowText' },
      h('div', { className: 'dshst-setRowLabel' }, label),
      h('div', { className: 'dshst-setRowDesc' }, desc),
    ),
    h('div', { className: 'dshst-sliderWrap' },
      h('input', {
        type: 'range', className: 'dshst-slider', min, max, step, value: state[key],
        'aria-label': label,
        onChange: (event) => setNum(key, min, max, event.target.value),
      }),
      h('span', { className: 'dshst-sliderVal' }, display(state[key])),
    ),
  );

  return h('div', { className: 'dshst-set' },
    h('div', { className: 'dshst-setHead' },
      h('div', { className: 'dshst-setTitle' }, 'sidebar-tuner'),
      h('div', { className: 'dshst-setSub' }, t('侧栏图标列 · 0.5.0-alpha.10', 'Sidebar icon rail · 0.5.0-alpha.10')),
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, t('图标列', 'Icon rail')),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('样式', 'Style')),
          h('div', { className: 'dshst-setRowDesc' }, state.railStyle === 'qoder'
            ? t('悬浮风格：圆角玻璃胶囊 dock，内含 28px 圆形按钮；胶囊宽度由下方「图标列宽度」决定。拖顶部握把可上下移动并记住位置（方向键可微调）。折叠时图标列停在原位不动，只收起会话区、内容区向左扩展；右键菜单与换图标照常可用。', 'Floating style: rounded glass capsule dock with 28px round buttons; width follows the rail width setting. Drag the top grip to move it vertically (arrow keys nudge); the rail stays put on collapse while the conversation area expands left.')
            : t('默认：紧凑原生风格；折叠时沿用原生折叠方案（图标列回到侧栏顶部原生折叠位置，原生紧凑外观）。两种状态都由自绘 rail 接管，右键菜单与换图标照常可用。', 'Default: compact native look; collapsing follows the native scheme (rail docks at the native top position in compact look). Both states are drawn by this plugin so right-click and icon picking keep working.')),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': t('图标列样式', 'Rail style') },
          [['default', t('紧凑原生', 'Compact')], ['qoder', t('悬浮风格', 'Floating')]].map(([name, label]) => h('button', {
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
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, t('会话树', 'Session tree')),
      sliderRow('listScale', t('会话树缩放', 'Session tree scale'),
        t('只缩放展开态左侧工作区/会话树（0.70×–1.60×，100% 为原生）；悬浮图标列、正文与底部计费卡不受影响。拖动实时生效并自动保存。', 'Scales only the expanded workspace/session tree (0.70×–1.60×, 100% native). The floating rail, body text and billing footer are unaffected. Live preview, saved automatically.'),
        0.7, 1.6, 0.01, (v) => Math.round(v * 100) + '%'),
      sliderRow('rowHeight', t('会话树行高', 'Session row height'),
        t('工作区与会话行的行高（24–40px，默认 32px 为原生）；只改行密度，不改文字/图标大小，搜索卡片与底部计费卡不受影响。实时生效并自动保存。', 'Height of workspace and session rows (24–40px; default 32px is native). Changes row density only — not text/icon size, search cards or billing footer. Live preview, saved automatically.'),
        24, 40, 1, (v) => Math.round(v) + 'px'),
      h('div', { className: 'dshst-setRow dshst-setRow--slider', key: 'railGap' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('图标间距', 'Icon spacing')),
          h('div', { className: 'dshst-setRowDesc' }, t('图标列内相邻按钮/分隔线之间的间距（0–12px）。「默认」跟随当前样式：紧凑原生 2px、悬浮风格 4px；拖动后保存自定义值。', 'Gap between buttons/dividers in the rail (0–12px). "Default" follows the current style: compact native 2px, floating style 4px; dragging saves an explicit value.')),
        ),
        h('div', { className: 'dshst-sliderWrap' },
          h('input', {
            type: 'range', className: 'dshst-slider', min: 0, max: 12, step: 1,
            value: state.railGap === null ? (state.railStyle === 'qoder' ? 4 : 2) : state.railGap,
            'aria-label': t('图标间距', 'Icon spacing'),
            onChange: (event) => setNum('railGap', 0, 12, event.target.value),
          }),
          h('span', { className: 'dshst-sliderVal' }, state.railGap === null ? t('默认', 'Auto') : state.railGap + 'px'),
          h('button', { type: 'button', className: 'dshst-miniBtn', disabled: state.railGap === null, onClick: () => dshstSetState((s) => { s.railGap = null; return s; }) }, t('默认', 'Auto')),
        ),
      ),
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, t('正文排版', 'Body typography')),
      h('div', { className: 'dshst-setRow dshst-setRow--slider' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('正文行高', 'Body line height')),
          h('div', { className: 'dshst-setRowDesc' }, t('正文段落行高倍数（1.10×–2.40×）；选择「跟随原生」使用 DSH 自己的行高。只作用于对话正文段落/列表/引用/表格，不改代码块与终端。', 'Line-height multiple for body paragraphs (1.10×–2.40×); "Follow native" uses DSH\'s own. Applies to conversation paragraphs, lists, quotes and tables only — not code blocks or terminal.')),
        ),
        h('div', { className: 'dshst-setCtrl' },
          h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': t('正文行高模式', 'Body line height mode') },
            h('button', { type: 'button', role: 'radio', 'aria-checked': state.contentLineHeight > 0 ? 'false' : 'true', className: 'dshst-segBtn' + (state.contentLineHeight > 0 ? '' : ' is-active'), onClick: () => setNum('contentLineHeight', 0, 2.4, 0) }, t('跟随原生', 'Native')),
            h('button', { type: 'button', role: 'radio', 'aria-checked': state.contentLineHeight > 0 ? 'true' : 'false', className: 'dshst-segBtn' + (state.contentLineHeight > 0 ? ' is-active' : ''), onClick: () => { if (!(state.contentLineHeight > 0)) setNum('contentLineHeight', 1.1, 2.4, 1.5); } }, t('自定义', 'Custom')),
          ),
          state.contentLineHeight > 0 ? h('div', { className: 'dshst-sliderWrap' },
            h('input', { type: 'range', className: 'dshst-slider', min: 1.1, max: 2.4, step: 0.05, value: state.contentLineHeight, 'aria-label': t('正文行高倍数', 'Body line-height multiple'), onChange: (event) => setNum('contentLineHeight', 1.1, 2.4, event.target.value) }),
            h('span', { className: 'dshst-sliderVal' }, fmtLh(state.contentLineHeight)),
          ) : null,
        ),
      ),
      sliderRow('letterSpacing', t('字距', 'Letter spacing'),
        t('正文文字的字间距（em），0 = 跟随原生；负值更紧、正值更松。仅作用于对话正文文字块。', 'Letter spacing for body text in em; 0 follows native. Negative is tighter, positive looser. Applies to conversation text blocks only.'),
        -0.05, 0.08, 0.005, fmtEm),
      sliderRow('fontWeight', t('字重', 'Font weight'),
        t('正文字重（50–900）；「跟随原生」= 不改。中间值（如 450）需要字体本身是可变字体。', 'Body font weight (50–900); "Native" leaves it untouched. Intermediate values such as 450 require a variable font.'),
        0, 900, 50, fmtWeight),
      h('div', { className: 'dshst-setRow dshst-setRow--top' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('OpenType 特性', 'OpenType features')),
          h('div', { className: 'dshst-setRowDesc' }, t('逐个开关，叠加生效；字体不支持时无变化。只作用于对话正文文字块。', 'Toggle individually, they stack; no effect when the font lacks them. Applies to conversation text blocks only.')),
        ),
        h('div', { className: 'dshst-chips', role: 'group', 'aria-label': t('OpenType 特性', 'OpenType features') },
          DSHST_TYPO_FEATURE_LIST.map(([name, hint]) => {
            const on = Array.isArray(state.fontFeatures) && state.fontFeatures.includes(name);
            return h('button', {
              key: name, type: 'button', 'aria-pressed': on ? 'true' : 'false', title: hint,
              className: 'dshst-chip' + (on ? ' is-active' : ''), onClick: () => toggleFeature(name),
            }, name);
          }),
        ),
      ),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('终端连字', 'Terminal ligatures')),
          h('div', { className: 'dshst-setRowDesc' }, t('把终端里的 ->、=> 等连成箭头（calt + liga）。字体不支持时无变化；终端字体、字号仍归 DSH 原生设置。', 'Ligatures such as -> and => in the terminal (calt + liga). No effect when the font lacks them; terminal font family and size remain native DSH settings.')),
        ),
        h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': t('终端连字', 'Terminal ligatures') },
          [[false, t('关闭', 'Off')], [true, t('开启', 'On')]].map(([value, label]) => h('button', {
            key: label, type: 'button', role: 'radio', 'aria-checked': (state.terminalLigatures === true) === value ? 'true' : 'false',
            className: 'dshst-segBtn' + ((state.terminalLigatures === true) === value ? ' is-active' : ''),
            onClick: () => dshstSetState((s) => { s.terminalLigatures = value; return s; }),
          }, label)),
        ),
      ),
    ),
    h('section', { className: 'dshst-setGroup' },
      h('div', { className: 'dshst-setGroupTitle' }, t('恢复默认', 'Reset')),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('全部恢复默认', 'Reset everything')),
          h('div', { className: 'dshst-setRowDesc' }, t('把图标列样式/宽度/图标大小、会话树缩放、正文行高/字距/字重/OpenType、图标与工作区文件夹自定义、计费卡折叠和悬浮条位置全部恢复初始值。', 'Restores rail style/width/icon size, session-tree scale, body line height/tracking/weight/OpenType, icon and workspace-folder customisations, billing-card fold and floating-rail position to their initial values.')),
        ),
        h('button', { type: 'button', className: 'dshst-setBtn', onClick: resetAll }, t('恢复默认', 'Reset to defaults')),
      ),
      h('div', { className: 'dshst-setRow' },
        h('div', { className: 'dshst-setRowText' },
          h('div', { className: 'dshst-setRowLabel' }, t('自定义', 'Customisation')),
          h('div', { className: 'dshst-setRowDesc' }, t('图标默认使用插件原生图标。在图标列或会话树工作区文件夹上右键可更改图标样式；在图标列右键还可显示/隐藏条目、拖动排序。', 'Icons default to the plugin\'s own. Right-click the rail or a workspace folder in the session tree to change its icon; right-click the rail to show/hide entries and drag to reorder.')),
        ),
        h('button', { type: 'button', className: 'dshst-setBtn', disabled: !customized, onClick: resetCustom }, t('仅恢复自定义默认', 'Reset customisation only')),
      ),
    ),
    h('div', { className: 'dshst-setFoot' }, t('缩放只作用于展开态会话树；正文排版只作用于对话正文文字块，不改代码块/终端字体与字号。悬浮风格参考 Qoder 样式。', 'Scaling affects the expanded session tree only; body typography affects conversation text blocks only and never overrides code-block or terminal fonts/sizes. The floating style is based on Qoder\'s design.')),
  );
}
