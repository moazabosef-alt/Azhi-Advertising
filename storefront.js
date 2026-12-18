'use strict';

(() => {
  const home = document.getElementById('homeView');
  const purchases = document.getElementById('purchases');
  const dashboard = document.getElementById('dashboard');
  const categoryView = document.getElementById('categoryView');
  const menu = document.getElementById('storeMenu');
  const adminEntry = new URLSearchParams(location.search).get('admin') === '1';
  document.getElementById('backToAdmin').hidden = !adminEntry;

  let previousView = '';
  let viewToAnimate = null;
  function navigate() {
    const requested = location.hash.slice(1);
    const id = requested || (adminEntry ? 'dashboard' : '');
    const accessAdmin = adminEntry && id === 'dashboard';
    const appView = id === 'customer-app';
    document.getElementById('customer-app').hidden = !appView;
    const target = document.getElementById(id);
    const isGallery = id.startsWith('gallery-') || id === 'ramadan' || id === 'ramadan-booking' || id === 'az4-offers' || id === 'az4-works';
    const buying = !isGallery && (purchases.contains(target) || id.startsWith('studio-'));
    categoryView.hidden = !isGallery;
    if (isGallery) { if(id.startsWith('az4-')) window.azhaStudio?.showCollection(id==='az4-offers'?'offers':'works'); else window.azhaStudio?.showGallery(id === 'ramadan' || id === 'ramadan-booking' ? 'ramadan' : id.slice(8)); }
    home.hidden = buying || accessAdmin || isGallery || appView;
    purchases.hidden = !buying;
    dashboard.hidden = !accessAdmin;
    const view = accessAdmin ? dashboard : isGallery ? categoryView : buying ? purchases : appView ? document.getElementById('customer-app') : home;
    const viewKey = accessAdmin ? 'admin' : isGallery ? id : buying ? 'buying' : appView ? 'app' : 'home';
    if (previousView !== viewKey) {
      viewToAnimate?.classList.remove('azha-motion-admin-enter','azha-motion-nav-enter');
      const effect = accessAdmin ? 'windows' : 'press';
      const animationClass = accessAdmin ? 'azha-motion-admin-enter' : 'azha-motion-nav-enter';
      if (previousView && window.azhaMotion?.isEnabled(effect)) {
        viewToAnimate = view;
        view.classList.add(animationClass);
        view.addEventListener('animationend', () => view.classList.remove(animationClass), {once:true});
      }
      previousView = viewKey;
    }
    if (id) requestAnimationFrame(() => {
      const section = id === 'ramadan-booking' ? document.getElementById('ramadanBooking') : isGallery ? categoryView : document.getElementById(id);
      const behavior = window.azhaMotion?.scrollBehavior() || 'instant';
      if (section && section !== purchases && id !== 'home' && (section !== dashboard || accessAdmin)) section.scrollIntoView({block:'start',behavior});
      else window.scrollTo({top:0,behavior});
    });
  }

  document.getElementById('openStoreMenu').onclick = () => menu.showModal();
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) menu.close();
  });
  window.addEventListener('azha-motion-change', () => {
    if (!window.azhaMotion?.isEnabled('windows')) viewToAnimate?.classList.remove('azha-motion-admin-enter');
    if (!window.azhaMotion?.isEnabled('press')) viewToAnimate?.classList.remove('azha-motion-nav-enter');
  });
  window.addEventListener('hashchange',navigate);
  window.addEventListener('azha-catalog-rendered',() => {
    if (/^#(?:studio-|gallery-|ramadan|az4-)/.test(location.hash)) navigate();
  });
  navigate();
})();

