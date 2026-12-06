'use strict';

(() => {
  const preferenceKey = 'azha-appearance';
  const welcomeKey = 'azha-welcome';
  const modes = ['auto', 'light', 'dark'];
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let mode = 'auto';
  let nextUpdate;

  function readMode() {
    try {
      const saved = localStorage.getItem(preferenceKey);
      return modes.includes(saved) ? saved : 'auto';
    } catch {
      return mode;
    }
  }

  function applyMode() {
    clearTimeout(nextUpdate);
    const now = new Date();
    const hour = now.getHours();
    const isNight = hour < 6 || hour >= 18;
    const theme = mode === 'auto' ? (isNight ? 'dark' : 'light') : mode;

    root.dataset.theme = theme;
    themeColor.content = theme === 'dark' ? '#392F42' : '#E4DDE8';
    if (mode === 'auto') {
      const nextBoundary = new Date(now);
      if (hour >= 18) nextBoundary.setDate(now.getDate() + 1);
      nextBoundary.setHours(hour < 6 || hour >= 18 ? 6 : 18, 0, 0, 0);
      nextUpdate = setTimeout(applyMode, nextBoundary - now);
    }
  }

  mode = readMode();
  applyMode();

  document.addEventListener('DOMContentLoaded', () => {
    const control = document.getElementById('appearanceControl');
    const choice = document.getElementById('appearanceMode');
    choice.value = mode;
    control.hidden = false;

    choice.addEventListener('change', () => {
      mode = choice.value;
      try { localStorage.setItem(preferenceKey, mode); } catch {}
      applyMode();
    });

    window.addEventListener('storage', event => {
      if (event.key === preferenceKey || event.key === null) {
        mode = readMode();
        choice.value = mode;
        applyMode();
      }
    });
    window.addEventListener('pageshow', applyMode);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) applyMode();
    });

    const intro = document.getElementById('intro');
    if (new URLSearchParams(location.search).get('admin') === '1') return;
    if (location.hash && location.hash !== '#home') return;
    if (typeof intro.showModal !== 'function') return;
    try {
      if (sessionStorage.getItem(welcomeKey)) return;
    } catch {}

    intro.showModal();
    try { sessionStorage.setItem(welcomeKey, '1'); } catch {}
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dismissTimer = setTimeout(() => intro.close(), reducedMotion ? 1500 : 2900);
    intro.addEventListener('close', () => clearTimeout(dismissTimer), { once: true });
  }, { once: true });
})();
