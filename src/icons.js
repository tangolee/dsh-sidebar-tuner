/* ---------------------------------------------------------------------------
 * Built-in glyph set (alpha.1 placeholder for FR-8).
 *
 * Every glyph is a 24-grid outline drawn with currentColor and stroke-width
 * 1.5, rendered at 16px (visual stroke ~1.0px, integer aligned). Entries are
 * chosen by panel id / label keyword until the full icon library + per-panel
 * picker land in alpha.3.
 * ------------------------------------------------------------------------- */
const DSHST_GLYPHS = Object.freeze({
  home: ['M3.5 10.5 12 3.5l8.5 7', 'M5.5 9.5V20.5h13V9.5', 'M10 20.5v-5h4v5'],
  plugins: ['M4 8.5h3.5V6.5a2 2 0 1 1 4 0v2H15v3.5h2a2 2 0 1 1 0 4h-2V19H4z'],
  store: ['M4 4.5h16l1 4.5H3z', 'M5 9v10.5h14V9', 'M9.5 19.5v-5.5h5v5.5'],
  sparkles: ['M11 3.5l1.7 4.6 4.6 1.7-4.6 1.7L11 16.1l-1.7-4.6-4.6-1.7 4.6-1.7z', 'M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z'],
  clock: ['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z', 'M12 7.5V12l3 1.8'],
  archive: ['M3.5 4.5h17v4.5h-17z', 'M5.5 9v10.5h13V9', 'M10 13h4'],
  chart: ['M4.5 19.5V4.5', 'M4.5 19.5h15', 'M8 15.5l3-4 2.8 2 4.2-6'],
  review: ['M6.5 4.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', 'M6.5 8.5V17a2 2 0 0 0 2 2H17', 'M17.5 4.5v6a2 2 0 0 1-2 2h-4', 'M6.5 4.5V3.5', 'M17.5 4.5V3.5'],
  board: ['M4.5 5.5h15v13h-15z', 'M9.5 5.5v13', 'M14 8.5v6.5', 'M6.8 8.5h1.4', 'M11.5 8.5h1.4'],
  terminal: ['M4 6h16v12H4z', 'M8 10l2.5 2L8 14', 'M12.5 14H16'],
  file: ['M6.5 3.5h7l4 4v13h-11z', 'M13.5 3.5v4h4', 'M9.5 12.5h5', 'M9.5 15.5h5'],
  generic: ['M5 5h14v14H5z', 'M9 12h6'],
});

/** Pick a glyph name from a panel id / label. */
function dshstGlyphName(id, label) {
  const s = (String(id == null ? '' : id) + ' ' + String(label == null ? '' : label)).toLowerCase();
  if (/market|市场|store|商店/.test(s)) return 'store';
  if (/plugin|插件/.test(s)) return 'plugins';
  if (/skill|技能|能力|sparkle/.test(s)) return 'sparkles';
  if (/archive|归档|archive-manager/.test(s)) return 'archive';
  if (/insight|洞察|stats|统计|context|上下文|usage|配额|quota/.test(s)) return 'chart';
  if (/review|评审|代码/.test(s)) return 'review';
  if (/board|kanban|看板|task|任务(?!.*(自动|定时))|jobs?/.test(s)) return 'board';
  if (/schedul|自动|cron|定时|计划/.test(s)) return 'clock';
  if (/terminal|终端|ssh|shell/.test(s)) return 'terminal';
  if (/file|文件|doc|文档|browser|浏览/.test(s)) return 'file';
  return 'generic';
}

/** Render one glyph as a React element. */
function dshstGlyph(name, size) {
  const paths = DSHST_GLYPHS[name] || DSHST_GLYPHS.generic;
  const box = typeof size === 'number' ? size : 16;
  return React.createElement(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: box,
      height: box,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      focusable: 'false',
      style: { display: 'block', flex: 'none' },
    },
    paths.map((d, i) => React.createElement('path', { key: i, d })),
  );
}
