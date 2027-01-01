import { DSHST_TIMELINE_STYLES, DSHST_TIMELINE_POSITIONS, dshstSetState } from './store.js';
import { DSHST_BODY_ATTRS } from './bridge.js';
import { h } from './element.js';

/* ---------------------------------------------------------------------------
 * Conversation timeline appearance settings (0.5.7-alpha.1).
 *
 * Pure appearance layer over DSH's native TurnNavigator. This module never
 * queries/marks the rail, attaches listeners, or changes navigation behaviour:
 * it only publishes two body attributes. The stylesheet moves/restyles the
 * native rail while all click, history-loading, preview, keyboard and virtual
 * scrolling logic stays with DSH.
 * ------------------------------------------------------------------------- */
export function dshstTimelineStyle(store) {
  return DSHST_TIMELINE_STYLES.includes(store && store.timelineStyle) ? store.timelineStyle : 'native';
}
export function dshstTimelinePosition(store) {
  return DSHST_TIMELINE_POSITIONS.includes(store && store.timelinePosition) ? store.timelinePosition : 'right';
}

/** Publish style + position independently while the master switch is on.
 *  "Native" means native mark skin only: the left/right placement still applies. */
export function useDshstTimelineAppearance(store) {
  const enabled = Boolean(store) && store.enabled !== false;
  const style = dshstTimelineStyle(store);
  const position = dshstTimelinePosition(store);
  React.useEffect(() => {
    const b = document.body;
    if (enabled) {
      if (style === 'studio') b.setAttribute(DSHST_BODY_ATTRS.timeline, 'studio');
      else b.removeAttribute(DSHST_BODY_ATTRS.timeline);
      b.setAttribute(DSHST_BODY_ATTRS.timelinePos, position);
    } else {
      b.removeAttribute(DSHST_BODY_ATTRS.timeline);
      b.removeAttribute(DSHST_BODY_ATTRS.timelinePos);
    }
    return () => {
      try {
        b.removeAttribute(DSHST_BODY_ATTRS.timeline);
        b.removeAttribute(DSHST_BODY_ATTRS.timelinePos);
      } catch (e) { /* ignore */ }
    };
  }, [enabled, style, position]);
}

/** Appearance-only controls rendered inside DSH's native settings page. */
export function DshstTimelineSettingsSection(props) {
  const state = props.state;
  const S = props.S;
  const style = dshstTimelineStyle(state);
  const position = dshstTimelinePosition(state);
  const setStyle = (name) => dshstSetState((s) => {
    if (DSHST_TIMELINE_STYLES.includes(name)) s.timelineStyle = name;
    return s;
  });
  const setPosition = (name) => dshstSetState((s) => {
    if (DSHST_TIMELINE_POSITIONS.includes(name)) s.timelinePosition = name;
    return s;
  });
  return h('section', { className: 'dshst-setGroup dshst-setGroup--timeline' },
    h('div', { className: 'dshst-setGroupTitle' }, S('group.timeline')),
    h('div', { className: 'dshst-setRow' },
      h('div', { className: 'dshst-setRowText' },
        h('div', { className: 'dshst-setRowLabel' }, S('timeline.style.label')),
        h('div', { className: 'dshst-setRowDesc' }, S('timeline.style.desc')),
      ),
      h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': S('aria.timelineStyle') },
        DSHST_TIMELINE_STYLES.map((name) => h('button', {
          key: name, type: 'button', role: 'radio', 'aria-checked': style === name ? 'true' : 'false',
          className: 'dshst-segBtn' + (style === name ? ' is-active' : ''),
          onClick: () => setStyle(name),
        }, S('timeline.style.' + name))),
      ),
    ),
    h('div', { className: 'dshst-setRow' },
      h('div', { className: 'dshst-setRowText' },
        h('div', { className: 'dshst-setRowLabel' }, S('timeline.position.label')),
        h('div', { className: 'dshst-setRowDesc' }, S('timeline.position.desc')),
      ),
      h('div', { className: 'dshst-seg', role: 'radiogroup', 'aria-label': S('aria.timelinePosition') },
        DSHST_TIMELINE_POSITIONS.map((name) => h('button', {
          key: name, type: 'button', role: 'radio', 'aria-checked': position === name ? 'true' : 'false',
          className: 'dshst-segBtn' + (position === name ? ' is-active' : ''),
          onClick: () => setPosition(name),
        }, S('timeline.position.' + name))),
      ),
    ),
  );
}
