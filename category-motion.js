'use strict';

(() => {
  const section = document.getElementById('services');
  const toggle = document.getElementById('categoryMotionToggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;
  try { paused = localStorage.getItem('azha-pause-category-motion') === '1'; } catch {}

  function render() {
    const disabled = reduced.matches || paused;
    section.dataset.categoryMotion = disabled ? 'off' : 'on';
    toggle.hidden = reduced.matches;
    toggle.textContent = paused ? 'تشغيل الحركة' : 'إيقاف الحركة';
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('azha-pause-category-motion', paused ? '1' : '0'); } catch {}
    render();
  });
  reduced.addEventListener('change', render);
  render();
})();
