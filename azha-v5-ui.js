/* AZHA V5 — visual theme controller. Include after existing application scripts. */
(() => {
  'use strict';
  const body = document.body;
  const key = 'azha-v5-theme';
  try {
    if (localStorage.getItem(key) === 'light') body.classList.add('azha-light');
  } catch (_) {}
  body.classList.add('azha-luxury');

  function addToggle() {
    if (document.getElementById('azhaV5ThemeToggle')) return;
    const target = document.querySelector('header .wrap, header') || document.querySelector('main .wrap, main');
    if (!target) return;
    const button = document.createElement('button');
    button.id = 'azhaV5ThemeToggle';
    button.type = 'button';
    button.className = 'button light';
    button.textContent = body.classList.contains('azha-light') ? 'الوضع الداكن' : 'الوضع الفاتح';
    button.setAttribute('aria-label', 'تبديل مظهر الموقع');
    button.addEventListener('click', () => {
      body.classList.toggle('azha-light');
      const mode = body.classList.contains('azha-light') ? 'light' : 'dark';
      try { localStorage.setItem(key, mode); } catch (_) {}
      button.textContent = mode === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح';
    });
    target.appendChild(button);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addToggle, {once:true});
  else addToggle();
})();
