'use strict';

(() => {
  const home = document.getElementById('homeView');
  const purchases = document.getElementById('purchases');
  const dashboard = document.getElementById('dashboard');
  const categoryView = document.getElementById('categoryView');
  const menu = document.getElementById('storeMenu');
  const adminEntry = new URLSearchParams(location.search).get('admin') === '1';
  document.getElementById('backToAdmin').hidden = !adminEntry;

  function navigate() {
    const requested = location.hash.slice(1);
    const id = requested || (adminEntry ? 'dashboard' : '');
    const accessAdmin = adminEntry && id === 'dashboard';
    const target = document.getElementById(id);
    const isGallery = id.startsWith('gallery-') || id === 'ramadan' || id === 'ramadan-booking';
    const buying = !isGallery && (purchases.contains(target) || id.startsWith('studio-'));
    categoryView.hidden = !isGallery;
    if (isGallery) window.azhaStudio?.showGallery(id === 'ramadan' || id === 'ramadan-booking' ? 'ramadan' : id.slice(8));
    home.hidden = buying || accessAdmin || isGallery;
    purchases.hidden = !buying;
    dashboard.hidden = !accessAdmin;
    if (id) requestAnimationFrame(() => {
      const section = id === 'ramadan-booking' ? document.getElementById('ramadanBooking') : isGallery ? categoryView : document.getElementById(id);
      if (section && section !== purchases && id !== 'home' && (section !== dashboard || accessAdmin)) section.scrollIntoView({block:'start',behavior:'instant'});
      else window.scrollTo({top:0,behavior:'instant'});
    });
  }

  document.getElementById('openStoreMenu').onclick = () => menu.showModal();
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) menu.close();
  });
  window.addEventListener('hashchange',navigate);
  window.addEventListener('azha-catalog-rendered',() => {
    if (/^#(?:studio-|gallery-|ramadan)/.test(location.hash)) navigate();
  });
  navigate();
})();
