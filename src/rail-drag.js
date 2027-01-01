import { dshstRailDropIndex, dshstRailMoveId, dshstRailCommitOrder } from './rail-geometry.js';

/* ---------------------------------------------------------------------------
 * Rail item drag state machine (extracted from SidebarRail, 0.5.7 debt).
 *
 * Owns only the existing pointer-preview lifecycle:
 *   pointer down → threshold (4px) → preview order/drag class → drop commit
 * plus edge auto-scroll, ghost ref, item refs and post-drag click suppression.
 *
 * Navigation, persistence, menus and rendering stay in SidebarRail. Placement/
 * drop-index math lives in rail-geometry.js and is reused unchanged.
 * ------------------------------------------------------------------------- */
export function useDshstRailDrag(input) {
  const navRef = input.navRef;
  const ordered = input.ordered;
  const visibleAll = input.visibleAll;
  const hideTip = input.hideTip;
  const blocked = input.blocked;
  const commitOrder = input.commitOrder;

  const [previewOrder, setPreviewOrder] = React.useState(null);
  const [dragId, setDragId] = React.useState(null);
  const dragRef = React.useRef(null);
  const ghostRef = React.useRef(null);
  const suppressClickRef = React.useRef(false);
  const autoScrollRef = React.useRef(0);
  const itemRefs = React.useRef(new Map());

  const visible = previewOrder === null
    ? visibleAll
    : previewOrder.map((id) => ordered.find((entry) => entry.id === id)).filter(Boolean);
  const orderedRef = React.useRef(ordered); orderedRef.current = ordered;
  const visibleRef = React.useRef(visible); visibleRef.current = visible;
  const previewRef = React.useRef(previewOrder); previewRef.current = previewOrder;

  /* --------------- rail item drag: preview + edge auto-scroll ------------ */
  const stopAutoScroll = () => {
    if (autoScrollRef.current !== 0) {
      try { window.cancelAnimationFrame(autoScrollRef.current); } catch (e) { /* ok */ }
      autoScrollRef.current = 0;
    }
  };
  const reorderAtY = (clientY) => {
    const d = dragRef.current;
    if (!d || !d.dragging) return;
    const ids = previewRef.current || visibleRef.current.map((entry) => entry.id);
    const target = dshstRailDropIndex(ids.map((id) => {
      const el = itemRefs.current.get(id);
      return el ? el.getBoundingClientRect() : null;
    }), clientY);
    const from = ids.indexOf(d.id);
    if (from !== -1 && target !== from) setPreviewOrder(dshstRailMoveId(ids, d.id, target));
  };
  const autoScrollTick = () => {
    autoScrollRef.current = 0;
    const d = dragRef.current;
    const nav = navRef.current;
    if (!d || !d.dragging || !nav) return;
    const r = nav.getBoundingClientRect();
    const EDGE = 28;
    let delta = 0;
    if (d.xy.y < r.top + EDGE) delta = -Math.ceil(((r.top + EDGE - d.xy.y) / EDGE) * 8);
    else if (d.xy.y > r.bottom - EDGE) delta = Math.ceil(((d.xy.y - (r.bottom - EDGE)) / EDGE) * 8);
    if (delta === 0) return;
    const before = nav.scrollTop;
    const max = Math.max(0, nav.scrollHeight - nav.clientHeight);
    nav.scrollTop = Math.max(0, Math.min(max, before + delta));
    if (nav.scrollTop === before) return;
    reorderAtY(d.xy.y);
    autoScrollRef.current = window.requestAnimationFrame(autoScrollTick);
  };
  const ensureAutoScroll = (clientY) => {
    const nav = navRef.current;
    if (!nav) return;
    const r = nav.getBoundingClientRect();
    const near = clientY < r.top + 28 || clientY > r.bottom - 28;
    if (!near) { stopAutoScroll(); return; }
    if (autoScrollRef.current === 0) autoScrollRef.current = window.requestAnimationFrame(autoScrollTick);
  };
  React.useEffect(() => () => stopAutoScroll(), []);

  const beginDrag = (event, id) => {
    if (event.button !== 0) return;
    if (blocked) return;
    dragRef.current = { id, pointerId: event.pointerId, startY: event.clientY, dragging: false, node: event.currentTarget, xy: { x: event.clientX, y: event.clientY } };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch (e) { /* ok */ }
  };
  const onDragMove = (event) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== event.pointerId) return;
    d.xy = { x: event.clientX, y: event.clientY };
    if (!d.dragging) {
      if (Math.abs(event.clientY - d.startY) < 4) return;
      d.dragging = true;
      suppressClickRef.current = true;
      hideTip();
      setPreviewOrder(visibleRef.current.map((entry) => entry.id));
      setDragId(d.id);
    }
    if (ghostRef.current) ghostRef.current.style.transform = 'translate3d(' + Math.round(event.clientX - 18) + 'px,' + Math.round(event.clientY - 18) + 'px,0)';
    reorderAtY(event.clientY);
    ensureAutoScroll(event.clientY);
  };
  const endDrag = (event, commit) => {
    const d = dragRef.current;
    if (!d || (event && event.pointerId !== undefined && event.pointerId !== d.pointerId)) return;
    dragRef.current = null;
    stopAutoScroll();
    try { d.node.releasePointerCapture && d.node.releasePointerCapture(d.pointerId); } catch (e) { /* ok */ }
    if (!d.dragging) { setDragId(null); return; }
    const finalVisible = previewRef.current || visibleRef.current.map((entry) => entry.id);
    if (commit) {
      const order = dshstRailCommitOrder(finalVisible, orderedRef.current.map((entry) => entry.id));
      commitOrder(order);
    }
    setPreviewOrder(null);
    setDragId(null);
    window.setTimeout(() => { suppressClickRef.current = false; }, 160);
  };
  React.useEffect(() => {
    if (dragId !== null && ghostRef.current && dragRef.current) {
      const xy = dragRef.current.xy;
      ghostRef.current.style.transform = 'translate3d(' + Math.round(xy.x - 18) + 'px,' + Math.round(xy.y - 18) + 'px,0)';
    }
  }, [dragId]);

  /** A real drag swallows exactly the click that follows pointer-up. */
  const consumeDragClick = () => {
    if (!suppressClickRef.current) return false;
    suppressClickRef.current = false;
    return true;
  };

  return { previewOrder, dragId, dragRef, ghostRef, itemRefs, visible, beginDrag, onDragMove, endDrag, consumeDragClick };
}
