/* ---------------------------------------------------------------------------
 * Native settings opener (0.5.16): opens DSH's settings dialog and reveals
 * this plugin's section. Owns the pending interval / timeout / MutationObserver
 * and exposes a stable cancel function that cancels whichever opener is live.
 * ------------------------------------------------------------------------- */
const DSHST_SETTINGS_DIALOG = '[role="dialog"][aria-modal="true"][data-shortcut-modal="settings"]';
const DSHST_SETTINGS_SECTION = 'sidebar-tuner';
let dshstSettingsOpenCancel = null;

/** Older hosts put Settings in the account menu. Its settings row is the first
 *  menuitem (verified in DSH 0.3.0-rc.5 and 0.4.0-rc.2 AccountMenu); target the
 *  open menu structurally instead of matching localized visible labels. */
function dshstLegacySettingsMenu() {
  try {
    const menus = Array.from(document.querySelectorAll('[role="menu"]'));
    return menus.find((menu) => !menu.hasAttribute('data-context-menu') && !menu.hasAttribute('data-model-menu')
      && menu.getAttribute('aria-hidden') !== 'true' && menu.querySelector('button[role="menuitem"]')) || null;
  } catch (e) { return null; }
}

/** Open the host Settings dialog on this plugin's section. Returns a cancel
 *  function; any previous pending opener is cancelled before starting anew. */
/** Cancel a pending settings opener; safe to call repeatedly at plugin teardown. */
function dshstSettingsOpenCleanup() {
  if (typeof dshstSettingsOpenCancel === 'function') {
    try { dshstSettingsOpenCancel(); } catch (e) { /* cancel stale opener */ }
  }
}

function dshstOpenSettings() {
  dshstSettingsOpenCleanup();
  let stopped = false;
  let pollTimer = 0;
  let menuTimer = 0;
  let menuObserver = null;
  const cleanup = () => {
    if (stopped) return;
    stopped = true;
    if (pollTimer !== 0) { try { window.clearInterval(pollTimer); } catch (e) { /* ignore */ } pollTimer = 0; }
    if (menuTimer !== 0) { try { window.clearTimeout(menuTimer); } catch (e) { /* ignore */ } menuTimer = 0; }
    if (menuObserver !== null) { try { menuObserver.disconnect(); } catch (e) { /* ignore */ } menuObserver = null; }
    if (dshstSettingsOpenCancel === cleanup) dshstSettingsOpenCancel = null;
  };
  dshstSettingsOpenCancel = cleanup;
  const reveal = () => {
    if (stopped) return false;
    const dialog = document.querySelector(DSHST_SETTINGS_DIALOG);
    if (!dialog) return false;
    const items = Array.from(dialog.querySelectorAll('button, a, [role="tab"], [role="option"], [role="menuitem"]'));
    const item = items.find((el) => (el.textContent || '').trim() === DSHST_SETTINGS_SECTION)
      || items.find((el) => /sidebar-tuner/i.test(el.textContent || ''));
    if (item instanceof HTMLElement) { item.click(); return true; }
    return false;
  };
  const pollReveal = () => {
    let tries = 0;
    pollTimer = window.setInterval(() => {
      if (stopped) return;
      if (++tries > 30 || reveal()) cleanup();
    }, 60);
  };
  if (document.querySelector(DSHST_SETTINGS_DIALOG) !== null) {
    if (!reveal()) pollReveal();
    return cleanup;
  }
  const trigger = document.querySelector('[data-slot="sidebar"] button[aria-haspopup="dialog"]');
  if (trigger instanceof HTMLElement) {
    trigger.click();
    pollReveal();
    return cleanup;
  }
  // Builds that fold Settings into the account menu: open that menu, then
  // click its first menuitem as soon as the menu exists (MutationObserver,
  // no fixed wait, so the menu never lingers on screen).
  const menuTrigger = document.querySelector('[data-dshst-part~="foot-area"] button[aria-haspopup="menu"]')
    || document.querySelector('[data-slot="sidebar"] button[aria-haspopup="menu"]');
  if (menuTrigger instanceof HTMLElement) {
    if (menuTrigger.getAttribute('aria-expanded') !== 'true') menuTrigger.click();
    const finishMenuWatch = () => {
      if (menuObserver !== null) { try { menuObserver.disconnect(); } catch (e) { /* ignore */ } menuObserver = null; }
      if (menuTimer !== 0) { try { window.clearTimeout(menuTimer); } catch (e) { /* ignore */ } menuTimer = 0; }
    };
    const clickSettingsItem = () => {
      if (stopped) return false;
      const menu = dshstLegacySettingsMenu();
      const item = menu && menu.querySelector('button[role="menuitem"]');
      if (!(item instanceof HTMLElement)) return false;
      finishMenuWatch();
      item.click();
      pollReveal();
      return true;
    };
    if (!clickSettingsItem()) {
      menuObserver = new MutationObserver(() => { clickSettingsItem(); });
      try { menuObserver.observe(document.body, { childList: true, subtree: true }); } catch (e) { cleanup(); return cleanup; }
      menuTimer = window.setTimeout(finishMenuWatch, 1000);
    }
    return cleanup;
  }
  cleanup();
  return cleanup;
}
