/* AZHA V5.1 — theme toggle + unified social links dock.
   All social icons currently lead to the official Linktree hub.
   Replace individual href values later when each official profile URL is supplied. */
(() => {
  'use strict';
  const body = document.body;
  const themeKey = 'azha-v5-theme';
  try {
    if (localStorage.getItem(themeKey) === 'light') body.classList.add('azha-light');
  } catch (_) {}
  body.classList.add('azha-luxury');

  function addThemeToggle() {
    if (document.getElementById('azhaV5ThemeToggle')) return;
    const target = document.querySelector('.header .bar') || document.querySelector('header');
    if (!target) return;
    const button = document.createElement('button');
    button.id = 'azhaV5ThemeToggle';
    button.type = 'button';
    button.className = 'button light compact';
    button.textContent = body.classList.contains('azha-light') ? 'الوضع الداكن' : 'الوضع الفاتح';
    button.setAttribute('aria-label', 'تبديل مظهر الموقع');
    button.addEventListener('click', () => {
      body.classList.toggle('azha-light');
      const mode = body.classList.contains('azha-light') ? 'light' : 'dark';
      try { localStorage.setItem(themeKey, mode); } catch (_) {}
      button.textContent = mode === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح';
    });
    target.appendChild(button);
  }

  const hub = 'https://linktr.ee/azhaadvertisingcompany';
  const icons = {
    whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M20.5 3.5A11.8 11.8 0 0 0 2 17.7L.5 23.5l6-1.6A11.8 11.8 0 0 0 20.5 3.5ZM12 21a9.7 9.7 0 0 1-4.9-1.3l-.4-.2-3.5.9.9-3.4-.2-.4A9.7 9.7 0 1 1 12 21Zm5.3-7.3c-.3-.2-1.7-.9-2-.9s-.5-.2-.7.2-.8.9-1 1.1-.4.2-.7.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6s-.7-1.6-1-2.2c-.2-.5-.5-.4-.7-.4h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.7s1.2 3.1 1.4 3.3c.2.2 2.3 3.6 5.6 4.9 2.1.9 2.9 1 3.9.8.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4s-.2-.3-.5-.5Z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.5 1.6-1.5h1.7V3.1c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.6v2h-3v3.2h3V21h3.7Z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M19.6 7.1a6.8 6.8 0 0 1-4.2-1.4v8.1a5.8 5.8 0 1 1-5-5.7v3.1a2.7 2.7 0 1 0 1.9 2.6V2.5h3.1c.2 2.4 1.8 4.3 4.2 4.6v3.1Z"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.7V8.3l6.3 3.7Z"/></svg>',
    linktree: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 1 9.8 5.2 6 3.1 4.9 7.7 0 8.4l2.8 4.1L0 16.6l4.9.7L6 21.9l3.8-2.1L12 24l2.2-4.2 3.8 2.1 1.1-4.6 4.9-.7-2.8-4.1L24 8.4l-4.9-.7L18 3.1l-3.8 2.1Z"/></svg>'
  };

  function addSocialDock() {
    if (document.getElementById('azhaSocialDock')) return;
    const footer = document.querySelector('footer');
    if (!footer) return;
    const section = document.createElement('section');
    section.id = 'azhaSocialDock';
    section.className = 'azha-social-dock';
    section.setAttribute('aria-label', 'روابط التواصل الاجتماعي لأزهى');
    section.innerHTML = `
      <h2>تابع أزهى وتواصل معنا</h2>
      <p>جميع حساباتنا وروابطنا الرسمية في مكان واحد</p>
      <div class="azha-social-grid">
        <a class="azha-social-item whatsapp" href="${hub}" target="_blank" rel="noopener noreferrer" aria-label="واتساب أزهى">${icons.whatsapp}<span>WhatsApp</span></a>
        <a class="azha-social-item facebook" href="${hub}" target="_blank" rel="noopener noreferrer" aria-label="فيسبوك أزهى">${icons.facebook}<span>Facebook</span></a>
        <a class="azha-social-item instagram" href="${hub}" target="_blank" rel="noopener noreferrer" aria-label="إنستغرام أزهى">${icons.instagram}<span>Instagram</span></a>
        <a class="azha-social-item tiktok" href="${hub}" target="_blank" rel="noopener noreferrer" aria-label="تيك توك أزهى">${icons.tiktok}<span>TikTok</span></a>
        <a class="azha-social-item youtube" href="${hub}" target="_blank" rel="noopener noreferrer" aria-label="يوتيوب أزهى">${icons.youtube}<span>YouTube</span></a>
        <a class="azha-social-item linktree" href="${hub}" target="_blank" rel="noopener noreferrer" aria-label="جميع روابط أزهى">${icons.linktree}<span>كل الروابط</span></a>
      </div>`;
    footer.parentNode.insertBefore(section, footer);
  }

  function init() { addThemeToggle(); addSocialDock(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
