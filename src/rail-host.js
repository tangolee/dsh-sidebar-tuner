/* ---------------------------------------------------------------------------
 * Rail host-state coordination (extracted from SidebarRail, 0.5.7 debt).
 *
 * Owns the persistent-store subscription, official panel-entry subscription,
 * and every body attribute/CSS-variable publication effect. No visual markup,
 * no navigation/selection policy. Each effect preserves original selectors,
 * write conditions, dependencies and cleanup so disabling the plugin/master
 * switch restores the shipped sidebar in the same way.
 * ------------------------------------------------------------------------- */
function useDshstRailStore() {
  const [store, setStore] = React.useState(() => dshstGetState());
  React.useEffect(() => dshstSubscribeState(setStore), []);
  return store;
}

function useDshstRailEntries() {
  const [entries, setEntries] = React.useState(() => dshstReadEntries());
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
    } catch (e) { /* best effort */ }
    return () => { if (off) { try { off(); } catch (e) {} } };
  }, []);
  return entries;
}

/** Publish all persisted appearance knobs to body attributes/variables. */
function useDshstRailBodyPublishers(store) {
  // Master switch (0.5.2). data-dshst-ui stays on so this plugin's own settings
  // page keeps its styling while management is off; data-dshst-off suppresses
  // every change to the native sidebar. The stored preferences stay intact.
  React.useEffect(() => {
    const b = document.body;
    if (store.enabled === false) b.setAttribute('data-dshst-off', '');
    else b.removeAttribute('data-dshst-off');
    return () => { try { b.removeAttribute('data-dshst-off'); } catch (e) { /* ignore */ } };
  }, [store.enabled]);

  // Interaction depth is scoped to main-conversation buttons and the session
  // tree buttons/slots. The attribute is removed with the master switch so
  // the native DSH interface is never restyled while the plugin is off.
  React.useEffect(() => {
    const b = document.body;
    const depth = DSHST_SURFACE_DEPTHS.includes(store.surfaceDepth) ? store.surfaceDepth : 'restrained';
    if (store.enabled !== false) b.setAttribute('data-dshst-depth', depth);
    else b.removeAttribute('data-dshst-depth');
    return () => { try { b.removeAttribute('data-dshst-depth'); } catch (e) { /* ignore */ } };
  }, [store.enabled, store.surfaceDepth]);

  React.useEffect(() => {
    const b = document.body;
    const depth = DSHST_SURFACE_DEPTHS.includes(store.cardDepth) ? store.cardDepth : 'restrained';
    if (store.enabled !== false) b.setAttribute('data-dshst-card-depth', depth);
    else b.removeAttribute('data-dshst-card-depth');
    return () => { try { b.removeAttribute('data-dshst-card-depth'); } catch (e) { /* ignore */ } };
  }, [store.enabled, store.cardDepth]);

  // Publish the chosen rail width to the sidebar subtree so the expanded
  // workspace/session area reserves exactly this left gutter (cold-start safe:
  // the shipped region area starts at the sidebar's own inset, not at ours).
  React.useEffect(() => {
    const width = DSHST_RAIL_WIDTHS[store.railWidth] || DSHST_RAIL_WIDTHS.comfortable;
    if (store.enabled !== false) document.body.style.setProperty('--dshst-rail-w', width + 'px');
    else document.body.style.removeProperty('--dshst-rail-w');
    return () => { try { document.body.style.removeProperty('--dshst-rail-w'); } catch (e) { /* ignore */ } };
  }, [store.railWidth, store.enabled]);

  // Session-tree zoom + body typography are published as body variables and
  // presence attributes; removing them returns the shipped look immediately.
  React.useEffect(() => {
    const b = document.body;
    const on = store.enabled !== false;
    if (on && store.listScale !== 1) {
      b.style.setProperty('--dshst-list-scale', String(store.listScale));
      b.style.setProperty('--dshst-list-scale-inv', String(1 / store.listScale));
      b.setAttribute('data-dshst-tree-scaled', '');
    }
    if (on && store.contentLineHeight > 0) {
      b.style.setProperty('--dshst-content-lh', String(store.contentLineHeight));
      b.setAttribute('data-dshst-body-lh', '');
    }
    if (on && store.letterSpacing !== 0) {
      b.style.setProperty('--dshst-body-letter-spacing', store.letterSpacing + 'em');
      b.setAttribute('data-dshst-body-track', '');
    }
    if (on && store.fontWeight > 0) {
      b.style.setProperty('--dshst-body-weight', String(store.fontWeight));
      b.setAttribute('data-dshst-body-weight-on', '');
    }
    if (on && store.fontFeatures.length > 0) {
      b.style.setProperty('--dshst-font-features', store.fontFeatures.map((name) => '"' + name + '" 1').join(', '));
      b.setAttribute('data-dshst-body-feats', '');
    }
    if (on && store.terminalLigatures === true) b.setAttribute('data-dshst-terminal-ligatures', '');
    return () => {
      b.removeAttribute('data-dshst-tree-scaled');
      b.removeAttribute('data-dshst-body-lh');
      b.removeAttribute('data-dshst-body-track');
      b.removeAttribute('data-dshst-body-weight-on');
      b.removeAttribute('data-dshst-body-feats');
      b.removeAttribute('data-dshst-terminal-ligatures');
      b.style.removeProperty('--dshst-list-scale');
      b.style.removeProperty('--dshst-list-scale-inv');
      b.style.removeProperty('--dshst-content-lh');
      b.style.removeProperty('--dshst-body-letter-spacing');
      b.style.removeProperty('--dshst-body-weight');
      b.style.removeProperty('--dshst-font-features');
    };
  }, [store.enabled, store.listScale, store.contentLineHeight, store.letterSpacing, store.fontWeight, store.fontFeatures.join(','), store.terminalLigatures]);

  // Session-tree row density: only rows (workspace + sessions), not search
  // result cards or footers; default 32px matches the shipped rows exactly.
  React.useEffect(() => {
    const b = document.body;
    if (store.enabled !== false && store.rowHeight !== 32) {
      b.style.setProperty('--dshst-row-height', store.rowHeight + 'px');
      b.setAttribute('data-dshst-row-height', '');
    }
    return () => {
      b.removeAttribute('data-dshst-row-height');
      b.style.removeProperty('--dshst-row-height');
    };
  }, [store.rowHeight, store.enabled]);

  // Workspace rainbow folders (0.5.3-alpha.0). The mode gates the stylesheet;
  // dshstInstallWorkspaceIcons tags each workspace row with its six-colour
  // cycle position. Switching off removes both, leaving the native tree.
  React.useEffect(() => {
    const b = document.body;
    const mode = DSHST_RAINBOW_MODES.includes(store.rainbowFolders) ? store.rainbowFolders : 'off';
    if (store.enabled !== false && mode !== 'off') b.setAttribute('data-dshst-rainbow', mode);
    else b.removeAttribute('data-dshst-rainbow');
    return () => { try { b.removeAttribute('data-dshst-rainbow'); } catch (e) { /* ignore */ } };
  }, [store.rainbowFolders, store.enabled]);

  // Footer scales: the generic footer actions area (sidebar.footer.action —
  // where plugins such as billing cards render; includes our fold bar) and the
  // account entry are zoomed independently. Only those two regions are touched;
  // the session tree and the icon rail keep their own scales. With no plugin
  // filling the footer actions slot the area is empty, so the footer scale is a
  // harmless no-op apart from the fold bar.
  React.useEffect(() => {
    const b = document.body;
    const on = store.enabled !== false;
    if (on && store.footerScale !== 1) {
      b.style.setProperty('--dshst-footer-scale', String(store.footerScale));
      b.setAttribute('data-dshst-footer-scaled', '');
    }
    if (on && store.accountScale !== 1) {
      b.style.setProperty('--dshst-account-scale', String(store.accountScale));
      b.setAttribute('data-dshst-account-scaled', '');
    }
    return () => {
      b.removeAttribute('data-dshst-footer-scaled');
      b.removeAttribute('data-dshst-account-scaled');
      b.style.removeProperty('--dshst-footer-scale');
      b.style.removeProperty('--dshst-account-scale');
    };
  }, [store.footerScale, store.accountScale, store.enabled]);

  // Footer actions fold state lives on body for the CSS gate.
  React.useEffect(() => {
    if (store.enabled !== false && store.footFolded) document.body.setAttribute('data-dshst-foot-folded', '');
    else document.body.removeAttribute('data-dshst-foot-folded');
    return () => { try { document.body.removeAttribute('data-dshst-foot-folded'); } catch (e) { /* ignore */ } };
  }, [store.footFolded, store.enabled]);
}

/** Reserve the collapsed native rail column only while that geometry is active. */
function useDshstNativeCollapsedFlag(enabled, nativeCollapsed) {
  React.useEffect(() => {
    if (enabled !== false && nativeCollapsed) document.body.setAttribute('data-dshst-native-collapsed', '');
    else document.body.removeAttribute('data-dshst-native-collapsed');
    return () => { try { document.body.removeAttribute('data-dshst-native-collapsed'); } catch (e) { /* ignore */ } };
  }, [nativeCollapsed, enabled]);
}
