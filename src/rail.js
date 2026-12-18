/* ---------------------------------------------------------------------------
 * SidebarRail (alpha.1)
 *
 * A persistent, self-drawn icon rail that replaces the shipped panel column in
 * the expanded sidebar. Entries come from the host's own `sidebar.panellist`
 * slot registry, the selected state from `usePanelInfo`, and switching goes
 * through `ctx.layout.selectPanel` — no DOM scraping, no synthetic clicks.
 * ------------------------------------------------------------------------- */
let dshstSlots = null;
let dshstLayout = null;

function dshstIsZh() {
  try { return String((navigator && navigator.language) || 'zh').toLowerCase().startsWith('zh'); } catch (e) { return true; }
}

/** Read the label out of one slot entry (static string or lazy function). */
function dshstEntryLabel(entry) {
  const options = (entry && entry.options) || {};
  let label = options.label;
  if (typeof label === 'function') {
    try { label = label(); } catch (e) { label = ''; }
  }
  if (label == null || label === '') label = options.title;
  if (label == null || label === '') label = options.id;
  return String(label == null ? '' : label);
}

/** Entries currently registered into the rail slot, deduped by id. */
function dshstReadEntries() {
  try {
    const source = dshstSlots && typeof dshstSlots.entriesOfSlot === 'function'
      ? dshstSlots.entriesOfSlot('sidebar.panellist')
      : [];
    const seen = new Set();
    const out = [];
    for (const entry of source || []) {
      const options = (entry && entry.options) || {};
      const id = options.id;
      if (typeof id !== 'string' || id === '' || seen.has(id)) continue;
      seen.add(id);
      const label = dshstEntryLabel(entry);
      out.push({ id, label, component: entry.component || null, glyph: dshstGlyphName(id, label) });
    }
    return out;
  } catch (e) {
    return [];
  }
}

function SidebarRail(props) {
  const usePanelInfo = props && props.usePanelInfo;
  // Same hook contract the shipped rail uses; activePanelId null means conversation.
  const active = usePanelInfo((info) => (info && info.activePanelId != null ? info.activePanelId : null));
  const [entries, setEntries] = React.useState(() => dshstReadEntries());
  const [geom, setGeom] = React.useState(null);

  // Align the self-drawn rail with the host's own scroll region: it sits below
  // the brand row and the new-session row, between the sidebar edge and the
  // shifted workspace list. Measured on mount / resize, never per frame.
  React.useEffect(() => {
    let ro = null;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const host = document.querySelector('[data-dshst-part~="scroll-region"]');
      if (!host) return;
      const r = host.getBoundingClientRect();
      if (r.width < 40 || r.height < 40) return;
      const next = { left: Math.round(r.left), top: Math.round(r.top), maxHeight: Math.round(r.height) };
      setGeom((prev) => (prev && prev.left === next.left && prev.top === next.top && prev.maxHeight === next.maxHeight ? prev : next));
    };
    const schedule = () => { if (frame === 0) frame = window.requestAnimationFrame(measure); };
    measure();
    const host = document.querySelector('[data-dshst-part~="scroll-region"]');
    try {
      if (typeof ResizeObserver === 'function' && host) {
        ro = new ResizeObserver(schedule);
        ro.observe(host);
      }
    } catch (e) { /* measurement is best effort */ }
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('resize', schedule);
      if (ro) ro.disconnect();
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, []);

  React.useEffect(() => {
    const refresh = () => setEntries(dshstReadEntries());
    refresh();
    let off = null;
    try {
      if (dshstSlots && typeof dshstSlots.subscribe === 'function') {
        const result = dshstSlots.subscribe('sidebar.panellist', refresh);
        if (typeof result === 'function') off = result;
        else if (result && typeof result.dispose === 'function') off = () => { try { result.dispose(); } catch (e) {} };
      }
    } catch (e) { /* slot subscription is best effort */ }
    return () => { if (off) { try { off(); } catch (e) {} } };
  }, []);

  const select = React.useCallback((id) => {
    try {
      if (id === null) {
        const drawer = document.querySelector('[data-sidebar-drawer]');
        if (drawer !== null && dshstLayout && typeof dshstLayout.toggleSidebar === 'function') {
          dshstLayout.toggleSidebar();
          return;
        }
      }
      if (dshstLayout && typeof dshstLayout.selectPanel === 'function') dshstLayout.selectPanel(id);
      // Panels that take over the center column without a `main` key hear this.
      if (id === null) document.dispatchEvent(new CustomEvent('dsh-panel-activate', { detail: null }));
    } catch (e) { /* navigation failures must never break the rail */ }
  }, []);

  const zh = dshstIsZh();
  const homeLabel = zh ? '对话' : 'Chat';
  const navLabel = zh ? '侧栏导航' : 'Sidebar navigation';

  const children = [
    React.createElement(
      'button',
      {
        key: 'home',
        type: 'button',
        className: 'dshst-railBtn dshst-home',
        'aria-label': homeLabel,
        'data-dshst-id': 'home',
        onClick: () => select(null),
      },
      dshstGlyph('home', 16),
    ),
    React.createElement('div', { key: 'sep', className: 'dshst-railSep', 'aria-hidden': 'true' }),
  ];

  for (const entry of entries) {
    const selected = active !== null && active === entry.id;
    // Default is the plugin's OWN icon (the same component the native panel
    // row renders); never replace it on the user's behalf. The built-in glyph
    // is only a fallback when an entry carries no component.
    let glyph;
    if (entry.component) {
      try { glyph = React.createElement(entry.component, { size: 16, active: selected }); }
      catch (e) { glyph = dshstGlyph(entry.glyph, 16); }
    } else {
      glyph = dshstGlyph(entry.glyph, 16);
    }
    children.push(React.createElement(
      'button',
      {
        key: entry.id,
        type: 'button',
        className: 'dshst-railBtn' + (selected ? ' is-active' : ''),
        'aria-label': entry.label || entry.id,
        'aria-current': selected ? 'page' : undefined,
        'data-dshst-id': entry.id,
        onClick: () => select(entry.id),
      },
      glyph,
    ));
  }

  return React.createElement(
    'nav',
    {
      className: 'dshst-rail',
      'aria-label': navLabel,
      'data-dshst-rail': '',
      'data-dshst-ready': geom ? '1' : undefined,
      style: geom ? { left: geom.left + 'px', top: geom.top + 'px', maxHeight: geom.maxHeight + 'px' } : undefined,
    },
    children,
  );
}
