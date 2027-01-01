import { dshstDevHooks } from './dev-hooks.js';
import { DSHST_VERSION, dshstLog } from './meta.js';

/* ---------------------------------------------------------------------------
 * Dev-only hot reload poller (alpha.2).
 *
 * build.mjs inlines this file ONLY for `--dev` / `--watch` builds; the shipped
 * client.js never contains it. It polls the plugin's own host half for a
 * revision marker and reloads the page when a newer build has landed — no
 * dsh-unlag, no third-party refresh plugin, no host restart.
 * ------------------------------------------------------------------------- */
export function dshstStartDevReload() {
  let stopped = false;
  let timer = 0;
  let base = null;
  const tick = async () => {
    if (stopped) return;
    try {
      const res = await fetch('/sidebar-tuner-dev/revision', { cache: 'no-store' });
      if (res && res.ok) {
        const data = await res.json();
        const rev = String((data && data.rev) || '');
        if (rev !== '') {
          if (base === null) base = rev;
          else if (rev !== base) {
            stopped = true;
            dshstLog('dev reload → revision ' + rev);
            try { window.location.reload(); } catch (e) {}
            return;
          }
        }
      }
    } catch (e) { /* host route not up yet: stay quiet and retry */ }
    if (!stopped) timer = window.setTimeout(tick, 600);
  };
  timer = window.setTimeout(tick, 500);
  return () => { stopped = true; if (timer) window.clearTimeout(timer); };
}

/* ---------------------------------------------------------------------------
 * Dev-only visual lab. build.mjs inlines this file only for --dev / --watch,
 * so the production bundle contains neither the panel nor its CSS.
 *
 * The floating-card metrics in src/styles/rail.css read CSS variables. The
 * lab writes those variables on <body> for instant preview, remembers them
 * in localStorage, and can copy the current values as a ready-to-paste block.
 * A free-form custom-CSS box is included for quick experiments beyond these
 * variables. Remove the .dev-hot marker and rebuild in production mode to
 * ship without any of this code.
 * ------------------------------------------------------------------------- */
export function dshstDevLabAssets() {
const KEY = 'dshst:dev-lab:v1';
const SPECS = [
  { key: '--dshst-float-gap-start', label: '展开左间隙', def: 0, min: 0, max: 24, step: 1, unit: 'px' },
  { key: '--dshst-float-gap-collapsed', label: '折叠左间隙', def: 10, min: 0, max: 40, step: 1, unit: 'px' },
  { key: '--dshst-float-gap-top', label: '顶部间隙', def: 10, min: 0, max: 32, step: 1, unit: 'px' },
  { key: '--dshst-float-gap-bottom', label: '底部间隙', def: 10, min: 0, max: 32, step: 1, unit: 'px' },
  { key: '--dshst-float-gap-end', label: '右侧间隙', def: 10, min: 0, max: 32, step: 1, unit: 'px' },
  { key: '--dshst-float-radius', label: '卡片圆角', def: 18, min: 0, max: 40, step: 1, unit: 'px' },
  { key: '--dshst-float-rim-width', label: '描边宽度', def: 1, min: 0, max: 3, step: 0.5, unit: 'px' },
  { key: '--dshst-float-rim-opacity', label: '描边强度', def: 9, min: 0, max: 30, step: 1, unit: '%' },
  { key: '--dshst-float-shadow-y', label: '投影 Y', def: 20, min: 0, max: 48, step: 1, unit: 'px' },
  { key: '--dshst-float-shadow-blur', label: '投影模糊', def: 42, min: 0, max: 90, step: 1, unit: 'px' },
  { key: '--dshst-float-shadow-spread', label: '投影扩散', def: -20, min: -50, max: 20, step: 1, unit: 'px' },
  { key: '--dshst-float-shadow-alpha', label: '投影浓度', def: 0.32, min: 0, max: 0.8, step: 0.01, unit: '' },
];

const CSS = `
.dshst-devlab {
  position: fixed; z-index: 2147483100; top: 68px; right: 18px; width: 326px;
  box-sizing: border-box; color: #e7eefb; background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(148, 163, 184, 0.28); border-radius: 14px;
  box-shadow: 0 22px 54px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.07);
  font: 12px/1.4 "HarmonyOS Sans SC", "Segoe UI", "Microsoft YaHei UI", sans-serif;
  text-align: left; user-select: none;
}
.dshst-devlab * { box-sizing: border-box; }
.dshst-devlab.is-hidden { display: none; }
.dshst-devlab.is-collapsed { width: auto; }
.dshst-devlab.is-collapsed .dshst-devlabBody { display: none; }
.dshst-devlabHead {
  display: flex; align-items: center; gap: 7px; padding: 9px 10px 9px 12px;
  cursor: move; touch-action: none; background: rgba(30, 41, 59, 0.62);
  border-radius: 13px 13px 0 0; border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}
.dshst-devlab.is-collapsed .dshst-devlabHead { border-radius: 13px; border-bottom: 0; }
.dshst-devlabDot {
  width: 8px; height: 8px; border-radius: 50%; background: #34d399;
  box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.14); flex: none;
}
.dshst-devlabTitle { font-weight: 600; font-size: 12px; letter-spacing: 0.2px; white-space: nowrap; }
.dshst-devlabVer { color: #93a7c4; font-size: 10px; margin-left: auto; white-space: nowrap; }
.dshst-devlabToggle {
  flex: none; width: 22px; height: 22px; border: 0; border-radius: 7px; cursor: pointer;
  background: rgba(148, 163, 184, 0.14); color: #dbe7f7; font: 600 13px/1 sans-serif;
  display: inline-flex; align-items: center; justify-content: center; padding: 0;
}
.dshst-devlabToggle:hover { background: rgba(148, 163, 184, 0.26); }
.dshst-devlabClose { font-size: 15px; font-weight: 500; }
.dshst-devlabBody {
  padding: 9px 12px 11px; max-height: calc(100vh - 132px); overflow: auto;
  overscroll-behavior: contain;
}
.dshst-devlabSection {
  display: flex; align-items: center; gap: 6px; margin: 1px 0 7px;
  color: #9fc3ff; font-size: 11px; font-weight: 600; letter-spacing: 0.3px;
}
.dshst-devlabRow {
  display: grid; grid-template-columns: 68px minmax(0, 1fr) 54px;
  align-items: center; gap: 8px; min-height: 23px;
}
.dshst-devlabName { color: #c7d4e8; font-size: 11px; white-space: nowrap; }
.dshst-devlabRange { width: 100%; min-width: 0; margin: 0; accent-color: #60a5fa; cursor: pointer; }
.dshst-devlabNum {
  width: 54px; height: 20px; padding: 0 5px; text-align: end; font: inherit; font-size: 11px;
  color: #eef4ff; background: rgba(148, 163, 184, 0.13);
  border: 1px solid rgba(148, 163, 184, 0.24); border-radius: 6px;
}
.dshst-devlabNum:focus { outline: 1px solid #60a5fa; border-color: #60a5fa; }
.dshst-devlabBtns { display: flex; align-items: center; gap: 6px; margin-top: 9px; flex-wrap: wrap; }
.dshst-devlabBtn {
  height: 25px; padding: 0 9px; border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 7px; background: rgba(148, 163, 184, 0.1); color: #e7eefb;
  font: inherit; font-size: 11px; cursor: pointer; white-space: nowrap;
}
.dshst-devlabBtn:hover { background: rgba(148, 163, 184, 0.21); }
.dshst-devlabBtn.is-primary { color: #eff6ff; background: rgba(59, 130, 246, 0.33); border-color: rgba(96, 165, 250, 0.52); }
.dshst-devlabBtn.is-primary:hover { background: rgba(59, 130, 246, 0.46); }
.dshst-devlabMore { margin-top: 9px; padding-top: 8px; border-top: 1px solid rgba(148, 163, 184, 0.16); }
.dshst-devlabMore summary { color: #b8c8df; font-size: 11px; cursor: pointer; outline: none; }
.dshst-devlabMore summary:hover { color: #e7eefb; }
.dshst-devlabTa {
  display: block; width: 100%; height: 78px; margin-top: 6px; padding: 6px 7px; resize: vertical;
  color: #e7eefb; background: rgba(2, 6, 23, 0.46); border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 7px; font: 10.5px/1.45 Consolas, "Cascadia Mono", monospace; user-select: text;
}
.dshst-devlabTa:focus { outline: 1px solid #60a5fa; border-color: #60a5fa; }
.dshst-devlabFoot { display: flex; align-items: center; gap: 6px; margin-top: 8px; color: #8296b3; font-size: 10px; }
.dshst-devlabToast { color: #86efac; margin-left: auto; white-space: nowrap; }
@media (prefers-reduced-motion: no-preference) {
  .dshst-devlab { transition: box-shadow 0.18s ease; }
}
`;
return { KEY: KEY, SPECS: SPECS, CSS: CSS };
}

export function dshstDevPanelLoad(key) {
  try {
    const raw = window.localStorage.getItem(key);
    const data = raw ? JSON.parse(raw) : null;
    return data && typeof data === 'object' ? data : {};
  } catch (e) { return {}; }
}

/* Shared controller between the settings-page button (src/settings.js) and the
 * mounted Dev Lab. Kept on window because this file is concatenated after the
 * plugin factory's return statement; only function declarations are hoisted. */
export function dshstDevPanelStore() {
  if (typeof window === 'undefined') return null;
  if (!window.__dshstDevPanelState) window.__dshstDevPanelState = { open: false, listeners: new Set(), api: null };
  return window.__dshstDevPanelState;
}
export function dshstDevPanelIsOpen() {
  const store = dshstDevPanelStore();
  return !!(store && store.open);
}
export function dshstDevPanelSubscribe(listener) {
  const store = dshstDevPanelStore();
  if (!store || typeof listener !== 'function') return () => {};
  store.listeners.add(listener);
  return () => { try { store.listeners.delete(listener); } catch (e) { /* ignore */ } };
}
export function dshstDevPanelSetOpen(open) {
  const store = dshstDevPanelStore();
  if (!store) return;
  const next = !!open;
  store.open = next;
  try { if (store.api && typeof store.api.setOpen === 'function') store.api.setOpen(next); } catch (e) { /* ignore */ }
  try { store.listeners.forEach((listener) => { try { listener(next); } catch (e) { /* ignore */ } }); } catch (e) { /* ignore */ }
}

export function dshstStartDevPanel() {
  if (typeof document === 'undefined' || !document.body || typeof window === 'undefined') return () => {};
  try { if (document.getElementById('dshst-devlab')) return () => {}; } catch (e) { /* mount */ }
  const assets = dshstDevLabAssets();
  const DSHST_DEVLAB_KEY = assets.KEY;
  const DSHST_DEVLAB_SPECS = assets.SPECS;
  const DSHST_DEVLAB_CSS = assets.CSS;
  const saved = dshstDevPanelLoad(DSHST_DEVLAB_KEY);
  const state = {
    vars: saved.vars && typeof saved.vars === 'object' ? Object.assign({}, saved.vars) : {},
    custom: typeof saved.custom === 'string' ? saved.custom : '',
    open: saved.open === true,
    collapsed: saved.collapsed === true,
    pos: saved.pos && Number.isFinite(saved.pos.left) && Number.isFinite(saved.pos.top) ? saved.pos : null,
  };
  const save = () => {
    try { window.localStorage.setItem(DSHST_DEVLAB_KEY, JSON.stringify(state)); } catch (e) { /* optional */ }
  };
  const mk = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const fmtVal = (spec, value) => String(value) + (spec.unit || '');
  const valueOf = (spec) => {
    const stored = state.vars[spec.key];
    const n = typeof stored === 'number' ? stored : Number(stored);
    return Number.isFinite(n) ? n : spec.def;
  };
  const applyVar = (spec, value) => {
    try { document.body.style.setProperty(spec.key, fmtVal(spec, value)); } catch (e) { /* ignore */ }
  };

  const styleTag = document.createElement('style');
  styleTag.id = 'dshst-devlab-style';
  styleTag.textContent = DSHST_DEVLAB_CSS;
  document.head.appendChild(styleTag);
  const customTag = document.createElement('style');
  customTag.id = 'dshst-devlab-custom';
  customTag.textContent = state.custom;
  document.head.appendChild(customTag);

  const panel = mk('div', 'dshst-devlab' + (state.collapsed ? ' is-collapsed' : '') + (state.open ? '' : ' is-hidden'));
  panel.id = 'dshst-devlab';
  panel.setAttribute('data-dshst-devlab', '');
  const head = mk('div', 'dshst-devlabHead');
  head.appendChild(mk('span', 'dshst-devlabDot'));
  head.appendChild(mk('span', 'dshst-devlabTitle', 'sidebar-tuner · Dev Lab'));
  head.appendChild(mk('span', 'dshst-devlabVer', typeof DSHST_VERSION === 'string' ? DSHST_VERSION : 'dev'));
  const toggleBtn = mk('button', 'dshst-devlabToggle', state.collapsed ? '＋' : '－');
  toggleBtn.type = 'button';
  toggleBtn.title = '折叠 / 展开调试面板';
  toggleBtn.setAttribute('aria-label', '折叠或展开 sidebar-tuner 调试面板');
  head.appendChild(toggleBtn);
  const closeBtn = mk('button', 'dshst-devlabToggle dshst-devlabClose', '×');
  closeBtn.type = 'button';
  closeBtn.title = '关闭调试面板';
  closeBtn.setAttribute('aria-label', '关闭 sidebar-tuner 调试面板');
  head.appendChild(closeBtn);
  panel.appendChild(head);

  const body = mk('div', 'dshst-devlabBody');
  const section = mk('div', 'dshst-devlabSection', '主会话悬浮卡片');
  body.appendChild(section);
  const controls = [];
  for (const spec of DSHST_DEVLAB_SPECS) {
    const row = mk('div', 'dshst-devlabRow');
    row.appendChild(mk('span', 'dshst-devlabName', spec.label));
    const range = mk('input', 'dshst-devlabRange');
    range.type = 'range';
    range.min = String(spec.min); range.max = String(spec.max); range.step = String(spec.step);
    range.setAttribute('aria-label', spec.label);
    const num = mk('input', 'dshst-devlabNum');
    num.type = 'number';
    num.min = String(spec.min); num.max = String(spec.max); num.step = String(spec.step);
    num.setAttribute('aria-label', spec.label + '（数值）');
    const current = valueOf(spec);
    range.value = String(current);
    num.value = String(current);
    const onChange = (value, fromRange) => {
      if (!Number.isFinite(value)) return;
      const clamped = Math.max(spec.min, Math.min(spec.max, value));
      state.vars[spec.key] = clamped;
      applyVar(spec, clamped);
      if (fromRange) num.value = String(clamped); else range.value = String(clamped);
      save();
    };
    range.addEventListener('input', () => onChange(Number(range.value), true));
    num.addEventListener('input', () => onChange(Number(num.value), false));
    row.appendChild(range);
    row.appendChild(num);
    body.appendChild(row);
    controls.push({ spec, range, num });
  }

  const toast = mk('span', 'dshst-devlabToast');
  let toastTimer = 0;
  const notify = (text) => {
    toast.textContent = text;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.textContent = ''; toastTimer = 0; }, 2400);
  };
  const buttons = mk('div', 'dshst-devlabBtns');
  const resetBtn = mk('button', 'dshst-devlabBtn', '重置外观');
  resetBtn.type = 'button';
  const copyBtn = mk('button', 'dshst-devlabBtn is-primary', '复制当前变量');
  copyBtn.type = 'button';
  buttons.appendChild(resetBtn);
  buttons.appendChild(copyBtn);
  body.appendChild(buttons);

  const more = mk('details', 'dshst-devlabMore');
  more.appendChild(mk('summary', '', '自定义 CSS（即时预览 · 仅本机调试）'));
  const ta = mk('textarea', 'dshst-devlabTa');
  ta.spellcheck = false;
  ta.placeholder = '/* 例：body[data-dshst-ui] .dshst-railBtn { ... } */';
  ta.value = state.custom;
  ta.addEventListener('input', () => {
    state.custom = ta.value;
    customTag.textContent = ta.value;
    save();
  });
  more.appendChild(ta);
  const customBtns = mk('div', 'dshst-devlabBtns');
  const clearCssBtn = mk('button', 'dshst-devlabBtn', '清空自定义 CSS');
  clearCssBtn.type = 'button';
  clearCssBtn.addEventListener('click', () => {
    state.custom = '';
    ta.value = '';
    customTag.textContent = '';
    save();
    notify('已清空 CSS');
  });
  customBtns.appendChild(clearCssBtn);
  more.appendChild(customBtns);
  body.appendChild(more);

  const foot = mk('div', 'dshst-devlabFoot');
  foot.appendChild(mk('span', '', '仅 dev 构建可见 · 生产包不包含'));
  foot.appendChild(toast);
  body.appendChild(foot);
  panel.appendChild(body);
  document.body.appendChild(panel);

  const store = dshstDevPanelStore();
  const setOpen = (open) => {
    state.open = !!open;
    panel.classList.toggle('is-hidden', !state.open);
    save();
  };
  const api = { setOpen: setOpen };
  if (store) {
    store.open = state.open;
    store.api = api;
  }
  closeBtn.addEventListener('click', () => dshstDevPanelSetOpen(false));

  // Restore preview values from the previous lab session.
  for (const spec of DSHST_DEVLAB_SPECS) {
    if (Object.prototype.hasOwnProperty.call(state.vars, spec.key)) applyVar(spec, valueOf(spec));
  }
  if (state.pos) {
    const maxLeft = Math.max(4, window.innerWidth - 80);
    const maxTop = Math.max(4, window.innerHeight - 60);
    panel.style.left = Math.max(4, Math.min(maxLeft, state.pos.left)) + 'px';
    panel.style.top = Math.max(4, Math.min(maxTop, state.pos.top)) + 'px';
    panel.style.right = 'auto';
  }

  const currentSnippet = () => {
    const lines = DSHST_DEVLAB_SPECS.map((spec) => '  ' + spec.key + ': ' + fmtVal(spec, valueOf(spec)) + ';');
    let out = 'body[data-dshst-ui] {\n' + lines.join('\n') + '\n}';
    if (state.custom.trim()) out += '\n\n/* custom CSS */\n' + state.custom.trim();
    return out;
  };
  const copyText = async (text) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fallback below */ }
    try {
      const taCopy = document.createElement('textarea');
      taCopy.value = text;
      taCopy.style.position = 'fixed';
      taCopy.style.opacity = '0';
      document.body.appendChild(taCopy);
      taCopy.select();
      const ok = document.execCommand('copy');
      taCopy.remove();
      return ok;
    } catch (e2) { return false; }
  };

  resetBtn.addEventListener('click', () => {
    state.vars = {};
    for (const spec of DSHST_DEVLAB_SPECS) {
      try { document.body.style.removeProperty(spec.key); } catch (e) { /* ignore */ }
      applyVar(spec, spec.def);
    }
    for (const c of controls) { c.range.value = String(c.spec.def); c.num.value = String(c.spec.def); }
    save();
    notify('已恢复默认外观');
  });
  copyBtn.addEventListener('click', async () => {
    const ok = await copyText(currentSnippet());
    notify(ok ? '已复制当前变量' : '复制失败，请手动复制');
  });
  toggleBtn.addEventListener('click', () => {
    state.collapsed = !state.collapsed;
    panel.classList.toggle('is-collapsed', state.collapsed);
    toggleBtn.textContent = state.collapsed ? '＋' : '－';
    save();
  });

  let drag = null;
  const onMove = (ev) => {
    if (!drag) return;
    const maxLeft = Math.max(4, window.innerWidth - 70);
    const maxTop = Math.max(4, window.innerHeight - 46);
    const nextLeft = Math.max(4, Math.min(maxLeft, drag.left + ev.clientX - drag.sx));
    const nextTop = Math.max(4, Math.min(maxTop, drag.top + ev.clientY - drag.sy));
    panel.style.left = nextLeft + 'px';
    panel.style.top = nextTop + 'px';
    panel.style.right = 'auto';
    drag.latest = { left: Math.round(nextLeft), top: Math.round(nextTop) };
  };
  const onUp = () => {
    if (!drag) return;
    if (drag.latest) { state.pos = drag.latest; save(); }
    drag = null;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  };
  head.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || ev.target.closest('button')) return;
    const rect = panel.getBoundingClientRect();
    drag = { sx: ev.clientX, sy: ev.clientY, left: rect.left, top: rect.top, latest: null };
    try { head.setPointerCapture(ev.pointerId); } catch (e) { /* optional */ }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  return () => {
    if (toastTimer) window.clearTimeout(toastTimer);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    if (panel.parentNode) panel.parentNode.removeChild(panel);
    if (styleTag.parentNode) styleTag.parentNode.removeChild(styleTag);
    if (customTag.parentNode) customTag.parentNode.removeChild(customTag);
    if (store && store.api === api) {
      store.api = null;
      store.open = false;
      try { store.listeners.forEach((listener) => { try { listener(false); } catch (e) { /* ignore */ } }); } catch (e) { /* ignore */ }
    }
    for (const spec of DSHST_DEVLAB_SPECS) {
      try { document.body.style.removeProperty(spec.key); } catch (e) { /* ignore */ }
    }
  };
}

/* DEV builds only: publish dev-only entry points to the production parts
 * through the explicit registry (production bundles never include these). */
dshstDevHooks.startReload = dshstStartDevReload;
dshstDevHooks.startPanel = dshstStartDevPanel;
dshstDevHooks.panelIsOpen = dshstDevPanelIsOpen;
dshstDevHooks.panelSubscribe = dshstDevPanelSubscribe;
dshstDevHooks.panelSetOpen = dshstDevPanelSetOpen;
