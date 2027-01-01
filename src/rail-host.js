import { dshstGetState, dshstSubscribeState, DSHST_SURFACE_DEPTHS, DSHST_RAIL_WIDTHS, DSHST_RAINBOW_MODES } from './store.js';
import { dshstReadEntries, dshstGetSlots } from './rail-shared.js';
import { DSHST_HOST } from './host-contract.js';
import { DSHST_BODY_ATTRS, DSHST_BODY_VARS } from './bridge.js';

/* ---------------------------------------------------------------------------
 * Rail host-state coordination (extracted from SidebarRail, 0.5.7 debt).
 *
 * Owns the persistent-store subscription, official panel-entry subscription,
 * and every body attribute/CSS-variable publication effect. No visual markup,
 * no navigation/selection policy. Each effect preserves original selectors,
 * write conditions, dependencies and cleanup so disabling the plugin/master
 * switch restores the shipped sidebar in the same way.
 * ------------------------------------------------------------------------- */
export function useDshstRailStore() {
  const [store, setStore] = React.useState(() => dshstGetState());
  React.useEffect(() => dshstSubscribeState(setStore), []);
  return store;
}

export function useDshstRailEntries() {
  const [entries, setEntries] = React.useState(() => dshstReadEntries());
  React.useEffect(() => {
    const refresh = () => setEntries(dshstReadEntries());
    refresh();
    let off = null;
    try {
      const slots = dshstGetSlots();
      if (slots && typeof slots.subscribe === 'function') {
        const result = slots.subscribe(DSHST_HOST.slots.panelList, refresh);
        if (typeof result === 'function') off = result;
        else if (result && typeof result.dispose === 'function') off = () => { try { result.dispose(); } catch (e) {} };
      }
    } catch (e) { /* best effort */ }
    return () => { if (off) { try { off(); } catch (e) {} } };
  }, []);
  return entries;
}

/** Publish all persisted appearance knobs to body attributes/variables. */
export function useDshstRailBodyPublishers(store) {
  // Master switch (0.5.2). data-dshst-ui stays on so this plugin's own settings
  // page keeps its styling while management is off; data-dshst-off suppresses
  // every change to the native sidebar. The stored preferences stay intact.
  React.useEffect(() => {
    const b = document.body;
    if (store.enabled === false) b.setAttribute(DSHST_BODY_ATTRS.off, '');
    else b.removeAttribute(DSHST_BODY_ATTRS.off);
    return () => { try { b.removeAttribute(DSHST_BODY_ATTRS.off); } catch (e) { /* ignore */ } };
  }, [store.enabled]);

  // Interaction depth is scoped to main-conversation buttons and the session
  // tree buttons/slots. The attribute is removed with the master switch so
  // the native DSH interface is never restyled while the plugin is off.
  React.useEffect(() => {
    const b = document.body;
    const depth = DSHST_SURFACE_DEPTHS.includes(store.surfaceDepth) ? store.surfaceDepth : 'restrained';
    if (store.enabled !== false) b.setAttribute(DSHST_BODY_ATTRS.depth, depth);
    else b.removeAttribute(DSHST_BODY_ATTRS.depth);
    return () => { try { b.removeAttribute(DSHST_BODY_ATTRS.depth); } catch (e) { /* ignore */ } };
  }, [store.enabled, store.surfaceDepth]);

  React.useEffect(() => {
    const b = document.body;
    const depth = DSHST_SURFACE_DEPTHS.includes(store.cardDepth) ? store.cardDepth : 'restrained';
    if (store.enabled !== false) b.setAttribute(DSHST_BODY_ATTRS.cardDepth, depth);
    else b.removeAttribute(DSHST_BODY_ATTRS.cardDepth);
    return () => { try { b.removeAttribute(DSHST_BODY_ATTRS.cardDepth); } catch (e) { /* ignore */ } };
  }, [store.enabled, store.cardDepth]);

  // Publish the chosen rail width to the sidebar subtree so the expanded
  // workspace/session area reserves exactly this left gutter (cold-start safe:
  // the shipped region area starts at the sidebar's own inset, not at ours).
  React.useEffect(() => {
    const width = DSHST_RAIL_WIDTHS[store.railWidth] || DSHST_RAIL_WIDTHS.comfortable;
    if (store.enabled !== false) document.body.style.setProperty(DSHST_BODY_VARS.railWidth, width + 'px');
    else document.body.style.removeProperty(DSHST_BODY_VARS.railWidth);
    return () => { try { document.body.style.removeProperty(DSHST_BODY_VARS.railWidth); } catch (e) { /* ignore */ } };
  }, [store.railWidth, store.enabled]);

  // Session-tree zoom + body typography are published as body variables and
  // presence attributes; removing them returns the shipped look immediately.
  React.useEffect(() => {
    const b = document.body;
    const on = store.enabled !== false;
    if (on && store.listScale !== 1) {
      b.style.setProperty(DSHST_BODY_VARS.listScale, String(store.listScale));
      b.style.setProperty(DSHST_BODY_VARS.listScaleInv, String(1 / store.listScale));
      b.setAttribute(DSHST_BODY_ATTRS.treeScaled, '');
    }
    if (on && store.contentLineHeight > 0) {
      b.style.setProperty(DSHST_BODY_VARS.contentLh, String(store.contentLineHeight));
      b.setAttribute(DSHST_BODY_ATTRS.bodyLh, '');
    }
    if (on && store.letterSpacing !== 0) {
      b.style.setProperty(DSHST_BODY_VARS.bodyLetterSpacing, store.letterSpacing + 'em');
      b.setAttribute(DSHST_BODY_ATTRS.bodyTrack, '');
    }
    if (on && store.fontWeight > 0) {
      b.style.setProperty(DSHST_BODY_VARS.bodyWeight, String(store.fontWeight));
      b.setAttribute(DSHST_BODY_ATTRS.bodyWeightOn, '');
    }
    if (on && store.fontFeatures.length > 0) {
      b.style.setProperty(DSHST_BODY_VARS.fontFeatures, store.fontFeatures.map((name) => '"' + name + '" 1').join(', '));
      b.setAttribute(DSHST_BODY_ATTRS.bodyFeats, '');
    }
    if (on && store.terminalLigatures === true) b.setAttribute(DSHST_BODY_ATTRS.terminalLigatures, '');
    return () => {
      b.removeAttribute(DSHST_BODY_ATTRS.treeScaled);
      b.removeAttribute(DSHST_BODY_ATTRS.bodyLh);
      b.removeAttribute(DSHST_BODY_ATTRS.bodyTrack);
      b.removeAttribute(DSHST_BODY_ATTRS.bodyWeightOn);
      b.removeAttribute(DSHST_BODY_ATTRS.bodyFeats);
      b.removeAttribute(DSHST_BODY_ATTRS.terminalLigatures);
      b.style.removeProperty(DSHST_BODY_VARS.listScale);
      b.style.removeProperty(DSHST_BODY_VARS.listScaleInv);
      b.style.removeProperty(DSHST_BODY_VARS.contentLh);
      b.style.removeProperty(DSHST_BODY_VARS.bodyLetterSpacing);
      b.style.removeProperty(DSHST_BODY_VARS.bodyWeight);
      b.style.removeProperty(DSHST_BODY_VARS.fontFeatures);
    };
  }, [store.enabled, store.listScale, store.contentLineHeight, store.letterSpacing, store.fontWeight, store.fontFeatures.join(','), store.terminalLigatures]);

  // Session-tree row density: only rows (workspace + sessions), not search
  // result cards or footers; default 32px matches the shipped rows exactly.
  React.useEffect(() => {
    const b = document.body;
    if (store.enabled !== false && store.rowHeight !== 32) {
      b.style.setProperty(DSHST_BODY_VARS.rowHeight, store.rowHeight + 'px');
      b.setAttribute(DSHST_BODY_ATTRS.rowHeight, '');
    }
    return () => {
      b.removeAttribute(DSHST_BODY_ATTRS.rowHeight);
      b.style.removeProperty(DSHST_BODY_VARS.rowHeight);
    };
  }, [store.rowHeight, store.enabled]);

  // Workspace rainbow folders (0.5.3-alpha.0). The mode gates the stylesheet;
  // dshstInstallWorkspaceIcons tags each workspace row with its six-colour
  // cycle position. Switching off removes both, leaving the native tree.
  React.useEffect(() => {
    const b = document.body;
    const mode = DSHST_RAINBOW_MODES.includes(store.rainbowFolders) ? store.rainbowFolders : 'off';
    if (store.enabled !== false && mode !== 'off') b.setAttribute(DSHST_BODY_ATTRS.rainbow, mode);
    else b.removeAttribute(DSHST_BODY_ATTRS.rainbow);
    return () => { try { b.removeAttribute(DSHST_BODY_ATTRS.rainbow); } catch (e) { /* ignore */ } };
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
      b.style.setProperty(DSHST_BODY_VARS.footerScale, String(store.footerScale));
      b.setAttribute(DSHST_BODY_ATTRS.footerScaled, '');
    }
    if (on && store.accountScale !== 1) {
      b.style.setProperty(DSHST_BODY_VARS.accountScale, String(store.accountScale));
      b.setAttribute(DSHST_BODY_ATTRS.accountScaled, '');
    }
    return () => {
      b.removeAttribute(DSHST_BODY_ATTRS.footerScaled);
      b.removeAttribute(DSHST_BODY_ATTRS.accountScaled);
      b.style.removeProperty(DSHST_BODY_VARS.footerScale);
      b.style.removeProperty(DSHST_BODY_VARS.accountScale);
    };
  }, [store.footerScale, store.accountScale, store.enabled]);

  // Footer actions fold state lives on body for the CSS gate.
  React.useEffect(() => {
    if (store.enabled !== false && store.footFolded) document.body.setAttribute(DSHST_BODY_ATTRS.footFolded, '');
    else document.body.removeAttribute(DSHST_BODY_ATTRS.footFolded);
    return () => { try { document.body.removeAttribute(DSHST_BODY_ATTRS.footFolded); } catch (e) { /* ignore */ } };
  }, [store.footFolded, store.enabled]);
}

/** Reserve the collapsed native rail column only while that geometry is active. */
export function useDshstNativeCollapsedFlag(enabled, nativeCollapsed) {
  React.useEffect(() => {
    if (enabled !== false && nativeCollapsed) document.body.setAttribute(DSHST_BODY_ATTRS.nativeCollapsed, '');
    else document.body.removeAttribute(DSHST_BODY_ATTRS.nativeCollapsed);
    return () => { try { document.body.removeAttribute(DSHST_BODY_ATTRS.nativeCollapsed); } catch (e) { /* ignore */ } };
  }, [nativeCollapsed, enabled]);
}
