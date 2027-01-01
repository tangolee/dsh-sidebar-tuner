import { dshstComputeRailPlacement, dshstFloatingTopBounds, dshstFloatingDragOffset, dshstFloatingNudgeOffset } from './rail-geometry.js';
import { dshstSetState } from './store.js';

/* ---------------------------------------------------------------------------
 * Floating rail vertical-move state machine (extracted from SidebarRail, 0.5.7 debt).
 *
 * Owns only the persisted-offset preview lifecycle for the floating grip:
 *   pointer down captures → move previews a clamped offset → up persists /
 *   cancel restores; ArrowUp/ArrowDown nudge by 8px through the same geometry.
 *
 * Bounds, clamping, placement and nudge math live in rail-geometry.js and are
 * reused unchanged. Rendering and CSS stay in SidebarRail.
 * ------------------------------------------------------------------------- */
export function useDshstRailGripMove(input) {
  const navRef = input.navRef;
  const geom = input.geom;
  const collapsedBox = input.collapsedBox;
  const nativeCollapsed = input.nativeCollapsed;
  const floatingStyle = input.floatingStyle;
  const enabled = input.enabled;
  const storedOffset = input.storedOffset;
  const footerTop = input.footerTop;
  const railHeight = input.railHeight;
  const hideTip = input.hideTip;

  const [moveOffset, setMoveOffset] = React.useState(null);
  const moveRef = React.useRef(null);
  const moveOffsetRef = React.useRef(0);
  const displayOffsetRef = React.useRef(0);

  const savedOffset = typeof storedOffset === 'number' && Number.isFinite(storedOffset) ? storedOffset : 0;
  const liveOffset = moveOffset !== null ? moveOffset : savedOffset;
  const anchorTop = geom === null ? 0 : geom.top;
  const bottomLimit = footerTop !== null ? footerTop : window.innerHeight;
  const placement = dshstComputeRailPlacement({
    geom, collapsedBox, nativeCollapsed, floatingStyle, savedOffset, liveOffset, anchorTop, bottomLimit, railHeight,
  });
  const { effectiveOffset } = placement;
  displayOffsetRef.current = effectiveOffset;

  // Normalise an out-of-range stored offset (window resized / footer folded /
  // older unlimited drag) back into the allowed range without fighting a drag.
  React.useEffect(() => {
    if (enabled === false || !floatingStyle || geom === null || moveOffset !== null) return;
    if (typeof storedOffset === 'number' && storedOffset !== effectiveOffset) {
      dshstSetState((s) => { s.floatingOffset = effectiveOffset; return s; });
    }
  }, [floatingStyle, geom, moveOffset, storedOffset, effectiveOffset, railHeight, footerTop]);

  const gripBounds = (height) => {
    const anchor = Math.round(geom ? geom.top : 0);
    let bottom = footerTop !== null ? footerTop : window.innerHeight;
    const foot = document.querySelector('[data-dshst-part~="foot-area"]');
    if (foot) {
      const fr = foot.getBoundingClientRect();
      if (fr.height > 0 && fr.width > 0) bottom = fr.top;
    }
    return dshstFloatingTopBounds(anchor, bottom, height);
  };
  const onGripDown = (event) => {
    if (event.button !== 0) return;
    const nav = navRef.current;
    if (!nav) return;
    event.preventDefault();
    event.stopPropagation();
    hideTip();
    const rect = nav.getBoundingClientRect();
    const bounds = gripBounds(rect.height);
    const current = displayOffsetRef.current;
    moveOffsetRef.current = current;
    moveRef.current = { pointerId: event.pointerId, startY: event.clientY, startTop: rect.top, minTop: bounds.minTop, maxTop: bounds.maxTop, startOffset: current, node: event.currentTarget };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch (e) { /* ok */ }
  };
  const onGripMove = (event) => {
    const d = moveRef.current;
    if (!d || event.pointerId !== d.pointerId) return;
    const next = dshstFloatingDragOffset(d.startOffset, d.startTop, d.startY, event.clientY, d.minTop, d.maxTop);
    if (next !== moveOffsetRef.current) { moveOffsetRef.current = next; setMoveOffset(next); }
  };
  const onGripEnd = (event, commit) => {
    const d = moveRef.current;
    if (!d || (event && event.pointerId !== undefined && event.pointerId !== d.pointerId)) return;
    moveRef.current = null;
    try { d.node.releasePointerCapture && d.node.releasePointerCapture(d.pointerId); } catch (e) { /* ok */ }
    if (commit) {
      const value = moveOffsetRef.current;
      dshstSetState((s) => { s.floatingOffset = value; return s; });
    }
    setMoveOffset(null);
  };
  const onGripKey = (event) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const nav = navRef.current;
    if (!nav) return;
    const rect = nav.getBoundingClientRect();
    const bounds = gripBounds(rect.height);
    const current = displayOffsetRef.current;
    const next = dshstFloatingNudgeOffset(current, rect.top, event.key, bounds.minTop, bounds.maxTop);
    if (next !== current) dshstSetState((s) => { s.floatingOffset = next; return s; });
    hideTip();
  };

  return { placement, onGripDown, onGripMove, onGripEnd, onGripKey };
}
