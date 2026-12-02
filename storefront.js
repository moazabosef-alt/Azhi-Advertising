'use strict';

(() => {
  const home = document.getElementById('homeView');
  const purchases = document.getElementById('purchases');
  const dashboard = document.getElementById('dashboard');
  const menu = document.getElementById('storeMenu');

  function navigate() {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    const buying = purchases.contains(target) || id.startsWith('studio-');
    home.hidden = buying || id === 'dashboard';
    purchases.hidden = !buying;
    dashboard.hidden = id !== 'dashboard';
    if (id) requestAnimationFrame(() => {
      const section = document.getElementById(id);
      if (section && section !== purchases && id !== 'home') section.scrollIntoView({block:'start',behavior:'instant'});
      else window.scrollTo({top:0,behavior:'instant'});
    });
  }

  document.getElementById('openStoreMenu').onclick = () => menu.showModal();
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) menu.close();
  });
  window.addEventListener('hashchange',navigate);
  window.addEventListener('azha-catalog-rendered',() => {
    if (location.hash.startsWith('#studio-')) navigate();
  });
  navigate();
})();
