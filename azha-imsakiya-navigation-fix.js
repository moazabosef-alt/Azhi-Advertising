/* AZHA — direct navigation button for Ready Ramadan catalog */
(() => {
  'use strict';

  const ADMIN_ID = 'studioAdmin';
  const BUTTON_ID = 'azhaOpenRamadanCatalog';
  let loggedIn = false;

  function addEntry() {
    const admin = document.getElementById(ADMIN_ID);
    if (!admin || !loggedIn || admin.hidden) return;

    // Do not duplicate the entry when the admin panel redraws.
    if (document.getElementById(BUTTON_ID)) return;

    const section = document.createElement('section');
    section.className = 'az2-catalog-section';
    section.style.cssText = 'display:block;margin:12px 0;padding:14px;border:1px solid #ead7e8;border-radius:14px;background:#fff;';

    const title = document.createElement('h3');
    title.textContent = 'إدارة الإمساكيات';
    title.style.cssText = 'margin:0 0 8px;font-weight:700;';

    const description = document.createElement('p');
    description.textContent = 'إضافة إمساكيات جديدة وتعديل الصور والأسماء والأرقام والأسعار أو حذف التصميم.';
    description.style.cssText = 'margin:0 0 12px;';

    const button = document.createElement('button');
    button.type = 'button';
    button.id = BUTTON_ID;
    button.textContent = 'فتح إدارة الإمساكيات';
    button.className = 'button';
    button.style.cssText = 'display:block;width:100%;min-height:46px;border:0;border-radius:10px;background:#a43b91;color:white;font-weight:700;cursor:pointer;';
    button.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('azha-admin-view', {
        detail: 'ramadan_products'
      }));
    });

    section.append(title, description, button);
    admin.prepend(section);
  }

  function sync(event) {
    loggedIn = Boolean(event && event.detail);
    if (!loggedIn) {
      document.getElementById(BUTTON_ID)?.closest('section')?.remove();
      return;
    }
    // studio.js redraws the admin panel after the session event.
    requestAnimationFrame(() => requestAnimationFrame(addEntry));
  }

  window.addEventListener('azha-admin-session', sync);
  window.addEventListener('pageshow', () => {
    if (loggedIn) requestAnimationFrame(addEntry);
  });

  // If this file is loaded after the user session has already been restored.
  document.addEventListener('DOMContentLoaded', () => {
    const logout = document.getElementById('adminLogout');
    if (logout && !logout.hidden) {
      loggedIn = true;
      requestAnimationFrame(() => requestAnimationFrame(addEntry));
    }
  });
})();
