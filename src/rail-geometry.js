import { dshstWatchSidebar } from './bridge.js';

/* ---------------------------------------------------------------------------
 * Rail geometry and drag calculations (extracted from SidebarRail, 0.5.7 debt).
 *
 * Pure helpers keep rounding/clamping behaviour testable without a browser.
 * The hook owns only host measurements (scroll region, footer, ResizeObserver,
 * sidebar remount observation); DOM events, rendering and persistence remain
 * in SidebarRail.
 * ------------------------------------------------------------------------- */
export function dshstRailGeometryFromRect(rect) {
  return { left: Math.round(rect.left), top: Math.round(rect.top), maxHeight: Math.round(rect.height) };
}
export function dshstRailCollapsedBoxFromRect(rect) {
  return { top: Math.round(rect.top - 7), maxHeight: Math.round(rect.height) };
}
/** True when a host class carries the CSS-module local name `collapsed`. */
export function dshstRailHasLocalClass(classes, name) {
  if (!classes) return false;
  for (const token of classes) {
    const parts = String(token).split('_');
    if (parts.length > 1 && parts[parts.length - 1] === name) return true;
  }
  return false;
}
export function dshstRailFallbackCollapsedGeometry(innerHeight, titlebarHeight) {
  const tb = titlebarHeight || 0;
  const top = Math.round(tb > 0 ? tb + 96 : 136);
  return { left: 8, top, maxHeight: Math.max(240, innerHeight - top - 12) };
}
export function dshstSameGeometry(a, b) {
  return Boolean(a && b) && a.left === b.left && a.top === b.top && a.maxHeight === b.maxHeight;
}

/** Bounds for the floating rail: never above its anchor, never covering the footer. */
export function dshstFloatingTopBounds(anchorTop, bottomLimit, railHeight) {
  return { minTop: anchorTop, maxTop: Math.max(anchorTop, Math.round(bottomLimit - 8 - (railHeight || 0))) };
}
export function dshstFloatingEffectiveOffset(savedOffset, anchorTop, maxTop) {
  const clampedTop = Math.min(maxTop, Math.max(anchorTop, anchorTop + savedOffset));
  return Math.round(clampedTop - anchorTop);
}
/** One ArrowUp/ArrowDown nudge; returns the current offset unchanged at a bound. */
export function dshstFloatingNudgeOffset(currentOffset, currentTop, key, minTop, maxTop) {
  const delta = key === 'ArrowDown' ? 8 : key === 'ArrowUp' ? -8 : 0;
  if (delta === 0) return currentOffset;
  const top = Math.min(maxTop, Math.max(minTop, currentTop + delta));
  const next = Math.round(currentOffset + (top - currentTop));
  return next === currentOffset ? currentOffset : next;
}
/** Live pointer-move preview: follows raw vertical delta, clamped to the same rail bounds. */
export function dshstFloatingDragOffset(startOffset, startTop, startY, clientY, minTop, maxTop) {
  const top = Math.min(maxTop, Math.max(minTop, startTop + (clientY - startY)));
  return Math.round(startOffset + (top - startTop));
}

/** First mark whose vertical midpoint is below the pointer; otherwise the last slot. */
export function dshstRailDropIndex(rects, clientY) {
  let target = rects.length - 1;
  for (let i = 0; i < rects.length; i += 1) {
    if (!rects[i]) continue;
    if (clientY < rects[i].top + rects[i].height / 2) { target = i; break; }
  }
  return target;
}
/** Reproduce the rail's existing preview reorder semantics (target index before removal). */
export function dshstRailMoveId(ids, id, target) {
  const from = ids.indexOf(id);
  if (from === -1 || target === from || target < 0) return ids;
  const next = ids.slice();
  next.splice(from, 1);
  next.splice(target, 0, id);
  return next;
}
/** Committed order keeps visible entries first and preserves hidden entries after them. */
export function dshstRailCommitOrder(finalVisible, orderedIds) {
  const hiddenIds = orderedIds.filter((id) => !finalVisible.includes(id));
  return finalVisible.concat(hiddenIds);
}

/** Resolve rendered rail placement from measured geometry and the persisted offset. */
export function dshstComputeRailPlacement(input) {
  const geom = input.geom;
  const nativeCollapsed = input.nativeCollapsed;
  const floatingStyle = input.floatingStyle;
  const savedOffset = input.savedOffset;
  const liveOffset = input.liveOffset;
  const anchorTop = input.anchorTop;
  const { maxTop } = dshstFloatingTopBounds(anchorTop, input.bottomLimit, input.railHeight);
  const effectiveOffset = floatingStyle ? dshstFloatingEffectiveOffset(liveOffset, anchorTop, maxTop) : savedOffset;
  const railLeftPx = geom === null ? 0 : nativeCollapsed ? 8 : geom.left;
  const railTopPx = geom === null ? 0
    : nativeCollapsed ? (input.collapsedBox ? input.collapsedBox.top : geom.top)
      : anchorTop + (floatingStyle ? effectiveOffset : 0);
  const railMaxHeightPx = geom === null ? undefined
    : nativeCollapsed && input.collapsedBox ? input.collapsedBox.maxHeight : geom.maxHeight;
  return { effectiveOffset, railLeftPx, railTopPx, railMaxHeightPx };
}

/**
 * Own the rail's measured geometry state and observers. This is the first
 * extraction from SidebarRail: it reads/normalises the same host measurements
 * as before and deliberately performs no rendering or navigation.
 */
export function useDshstRailGeometry(navRef, footFolded) {
  const [geom, setGeom] = React.useState(null);
  const [collapsed, setCollapsed] = React.useState(false);
  const [collapsedBox, setCollapsedBox] = React.useState(null);
  const [footerTop, setFooterTop] = React.useState(null);
  const [railHeight, setRailHeight] = React.useState(0);

  // Track the rendered rail height so the drag lower bound always fits it above the footer.
  React.useEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    let ro = null;
    const update = () => {
      const h = Math.round(nav.getBoundingClientRect().height);
      setRailHeight((prev) => (prev === h ? prev : h));
    };
    update();
    try { if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(update); ro.observe(nav); } } catch (e) { /* best effort */ }
    return () => { if (ro) ro.disconnect(); };
  }, []);

  // Align with the host's own scroll region (below brand + new-session rows).
  React.useEffect(() => {
    let ro = null;
    let stopWatch = null;
    let observed = null;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const host = document.querySelector('[data-dshst-part~="scroll-region"]');
      if (!host) return;
      try { if (ro && observed !== host) { if (observed) ro.unobserve(observed); ro.observe(host); observed = host; } } catch (e) { /* best effort */ }
      const r = host.getBoundingClientRect();
      const root = host.closest('[data-dshst-part~="sidebar-root"]');
      // Read the native class synchronously. The bridge's part tag is flushed
      // in a later animation frame; during DSH 0.4-rc.1's collapse animation
      // that lag let a zero-width scroll rect overwrite the expanded anchor,
      // pinning the Floating rail to left/top 0 and removing its upper drag bound.
      const isCollapsed = root !== null && (dshstRailHasLocalClass(root.classList, 'collapsed')
        || (root.getAttribute('data-dshst-part') || '').split(/\s+/).includes('sidebar-collapsed'));
      setCollapsed((prev) => (prev === isCollapsed ? prev : isCollapsed));
      const foot = document.querySelector('[data-dshst-part~="foot-area"]');
      if (foot) {
        const fr = foot.getBoundingClientRect();
        if (fr.height > 0 && fr.width > 0) {
          const ft = Math.round(fr.top);
          setFooterTop((prev) => (prev === ft ? prev : ft));
        }
      }
      // Floating rail is decoupled from the collapse animation: keep the
      // expanded anchor while collapsed and only remember the alternate box.
      if (isCollapsed) {
        const box = dshstRailCollapsedBoxFromRect(r);
        setCollapsedBox((prev) => (prev && prev.top === box.top && prev.maxHeight === box.maxHeight ? prev : box));
        setGeom((prev) => prev || (() => {
          const tb = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue('--dsh-windows-titlebar-height')) || 0;
          return dshstRailFallbackCollapsedGeometry(window.innerHeight, tb);
        })());
        return;
      }
      if (r.width < 24 || r.height < 24) return;
      const next = dshstRailGeometryFromRect(r);
      setGeom((prev) => (dshstSameGeometry(prev, next) ? prev : next));
    };
    const schedule = () => { if (frame === 0) frame = window.requestAnimationFrame(measure); };
    measure();
    const host = document.querySelector('[data-dshst-part~="scroll-region"]');
    try {
      if (typeof ResizeObserver === 'function' && host) {
        ro = new ResizeObserver(schedule);
        ro.observe(host);
        observed = host;
      }
    } catch (e) { /* best effort */ }
    // Watch only the sidebar slot, never the streaming conversation DOM.
    try {
      stopWatch = dshstWatchSidebar(schedule, { attributes: true, attributeFilter: ['class', 'data-dshst-part'] });
    } catch (e) { stopWatch = null; }
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('resize', schedule);
      if (ro) ro.disconnect();
      if (typeof stopWatch === 'function') { try { stopWatch(); } catch (e) {} }
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [footFolded]);

  return { geom, collapsed, collapsedBox, footerTop, railHeight };
}
