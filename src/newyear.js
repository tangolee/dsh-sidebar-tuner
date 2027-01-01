/* ---------------------------------------------------------------------------
 * New Year spark — a small, one-shot seasonal easter egg for the colored rail.
 * Pure date / once-per-year policy is kept independent from React so it can
 * be tested with a fake clock and storage. All nodes are portaled decorations:
 * aria-hidden particles plus one polite status label; no focus or input is
 * taken, and the whole effect is removed after less than two seconds.
 * ------------------------------------------------------------------------- */
export const DSHST_NEWYEAR_SEEN_KEY = 'dsh-sidebar-tuner:newyear-seen';
export const DSHST_NEWYEAR_TOTAL_MS = 1900;
let dshstNewYearPlayedYear = null;

/** Local-time window: Dec 31 20:00 through Jan 3 23:59:59. */
export function dshstNewYearWindow(now) {
  const date = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(date.getTime())) return { active: false, year: null };
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  if (month === 0 && day >= 1 && day <= 3) return { active: true, year };
  if (month === 11 && day === 31 && date.getHours() >= 20) return { active: true, year: year + 1 };
  return { active: false, year: null };
}

/** Decide whether this mount should auto-play, then remember the year. */
export function dshstNewYearClaim(storage, now) {
  const info = dshstNewYearWindow(now);
  if (!info.active || dshstNewYearPlayedYear === info.year) return { play: false, year: null };
  if (storage) {
    try {
      if (storage.getItem(DSHST_NEWYEAR_SEEN_KEY) === String(info.year)) return { play: false, year: null };
    } catch (e) { /* storage unavailable: still play once for this page */ }
  }
  dshstNewYearPlayedYear = info.year;
  try { if (storage) storage.setItem(DSHST_NEWYEAR_SEEN_KEY, String(info.year)); } catch (e) { /* best effort */ }
  return { play: true, year: info.year };
}

/** Tiny sparks derived from the current colored icons; no network or images. */
export function dshstNewYearParticles(nav, year) {
  const particles = [];
  if (!nav || typeof nav.querySelectorAll !== 'function') return particles;
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return particles;
    const buttons = Array.from(nav.querySelectorAll('.dshst-railBtn')).slice(0, 24);
    const seedBase = Math.abs(Math.round(year || 2027));
    buttons.forEach((button, index) => {
      const rect = button.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      let color = '';
      try { color = window.getComputedStyle(button).color; } catch (e) { color = ''; }
      if (!color || color === 'rgba(0, 0, 0, 0)') color = '#fbbf24';
      if (button.classList && button.classList.contains('dshst-railSettings')) color = '#fbbf24';
      for (let k = 0; k < 2; k += 1) {
        const seed = seedBase + index * 17 + k * 31;
        const dx = k === 0 ? 16 + (seed % 15) : 25 + (seed % 18);
        const dy = k === 0 ? -(9 + (seed % 15)) : 10 + (seed % 14);
        const rotation = (index % 2 === 0 ? 1 : -1) * (70 + (seed % 100));
        particles.push({
          left: Math.round((rect.left + rect.width / 2) * 10) / 10,
          top: Math.round((rect.top + rect.height / 2) * 10) / 10,
          dx,
          dy,
          rotation,
          midDx: Math.round(dx * 0.18 * 10) / 10,
          midDy: Math.round(dy * 0.18 * 10) / 10,
          midRotation: Math.round(rotation * 0.1),
          size: k === 0 ? 4 + (index % 3) : 3 + ((index + k) % 3),
          delay: index * 32 + k * 24,
          color,
          star: (index + k + seedBase) % 3 === 0,
        });
      }
    });
  } catch (e) { /* decorative only */ }
  return particles;
}

/** React hook used by SidebarRail; returns the active spark and replay action. */
export function useDshstNewYearSpark(input) {
  const available = Boolean(input && input.available);
  const navRef = input && input.navRef;
  const [spark, setSpark] = React.useState(null);
  const timerRef = React.useRef(0);
  const nonceRef = React.useRef(0);
  const stop = React.useCallback(() => {
    if (timerRef.current !== 0) {
      try { window.clearTimeout(timerRef.current); } catch (e) { /* ignore */ }
      timerRef.current = 0;
    }
  }, []);
  React.useEffect(() => () => stop(), [stop]);
  const launch = React.useCallback((year) => {
    const nav = navRef && navRef.current;
    if (!nav || typeof nav.getBoundingClientRect !== 'function') return false;
    const rect = nav.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    stop();
    nonceRef.current += 1;
    const nonce = nonceRef.current;
    const width = Number(window.innerWidth) || 0;
    const height = Number(window.innerHeight) || 0;
    setSpark({
      year,
      nonce,
      particles: dshstNewYearParticles(nav, year),
      toastLeft: Math.round(Math.max(8, Math.min(Math.max(8, width - 210), rect.right + 10))),
      toastTop: Math.round(Math.max(8, Math.min(Math.max(8, height - 48), rect.top + 6))),
    });
    timerRef.current = window.setTimeout(() => {
      timerRef.current = 0;
      setSpark((current) => current && current.nonce === nonce ? null : current);
    }, DSHST_NEWYEAR_TOTAL_MS);
    return true;
  }, [navRef, stop]);
  React.useEffect(() => {
    if (!available) {
      stop();
      setSpark(null);
      return;
    }
    const claim = dshstNewYearClaim(window.localStorage, new Date());
    if (claim.play) launch(claim.year);
  }, [available, launch, stop]);
  const activeYear = dshstNewYearWindow(new Date()).year;
  const replay = React.useCallback(() => {
    if (!available) return false;
    const info = dshstNewYearWindow(new Date());
    return info.active ? launch(info.year) : false;
  }, [available, launch]);
  return { spark, replay, activeYear };
}
