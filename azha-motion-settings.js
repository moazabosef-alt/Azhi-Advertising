/* AZHA • Motion preferences. Device-local, no account or database writes. */
(() => {
  'use strict';

  const STORAGE_KEY = 'azha-motion-preferences-v1';
  const defaults = Object.freeze({
    buttons: true, frames: true, background: false, cards: false,
    decorations: false, windows: false, scroll: false, press: false
  });
  const root = document.documentElement;
  const keys = Object.keys(defaults);
  const labels = {
    buttons: 'لمعان الأزرار',
    frames: 'لمعان الإطارات والأيقونات',
    background: 'حركة الخلفية',
    cards: 'حركة بطاقات الأقسام',
    decorations: 'الزخارف المتحركة',
    windows: 'انتقالات فتح الإدارة والنوافذ',
    scroll: 'التمرير السلس',
    press: 'مؤثرات الضغط والتنقل'
  };

  function read() {
    const result = {...defaults};
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      for (const key of keys) if (typeof saved?.[key] === 'boolean') result[key] = saved[key];
    } catch (_) {}
    return result;
  }

  let state = read();

  function apply() {
    root.setAttribute('data-azha-motion', 'ready');
    for (const key of keys) root.setAttribute('data-motion-' + key, state[key] ? 'on' : 'off');
    const section = document.getElementById('services');
    if (section) section.dataset.categoryMotion = state.cards ? 'on' : 'off';
    for (const key of keys) {
      const input = document.getElementById('azhaMotion-' + key);
      if (!input) continue;
      input.checked = state[key];
      const status = document.getElementById('azhaMotionStatus-' + key);
      status.textContent = state[key] ? 'مفعّل' : 'متوقف';
    }
  }

  function publish() {
    apply();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
    window.dispatchEvent(new CustomEvent('azha-motion-change', {detail: {...state}}));
  }

  window.azhaMotion = Object.freeze({
    isEnabled(key) { return state[key] === true; },
    scrollBehavior() { return state.scroll ? 'smooth' : 'instant'; },
    set(key, value) {
      if (!keys.includes(key)) return;
      state = {...state, [key]: Boolean(value)};
      publish();
    },
    reset() { state = {...defaults}; publish(); }
  });

  // Run before the page paints and before any slideshow or routing script starts.
  apply();

  function init() {
    const button = document.getElementById('azhaMotionButton');
    const dialog = document.getElementById('azhaMotionDialog');
    const options = document.getElementById('azhaMotionOptions');
    if (!button || !dialog || !options) return;

    for (const key of keys) {
      const row = document.createElement('label');
      row.className = 'azha-motion-row';
      row.htmlFor = 'azhaMotion-' + key;

      const title = document.createElement('span');
      title.className = 'azha-motion-name';
      title.textContent = labels[key];

      const status = document.createElement('span');
      status.className = 'azha-motion-status';
      status.id = 'azhaMotionStatus-' + key;
      status.setAttribute('aria-hidden', 'true');

      const input = document.createElement('input');
      input.id = 'azhaMotion-' + key;
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      input.setAttribute('aria-label', labels[key]);
      input.addEventListener('change', () => window.azhaMotion.set(key, input.checked));

      const track = document.createElement('span');
      track.className = 'azha-motion-track';
      track.setAttribute('aria-hidden', 'true');

      const control = document.createElement('span');
      control.className = 'azha-motion-control';
      control.append(input, track);
      row.append(title, status, control);
      options.append(row);
    }
    apply();
    button.addEventListener('click', () => { if (!dialog.open) dialog.showModal(); });
    document.getElementById('azhaMotionReset').addEventListener('click', () => window.azhaMotion.reset());
    dialog.addEventListener('close', () => button.focus({preventScroll: true}));
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();

  // Keep open tabs of the same browser in sync.
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    state = read();
    apply();
    window.dispatchEvent(new CustomEvent('azha-motion-change', {detail: {...state}}));
  });
})();
