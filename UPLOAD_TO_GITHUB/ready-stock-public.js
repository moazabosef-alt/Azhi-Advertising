'use strict';

window.azhaReadyAvailability = (() => {
  const api = window.azhaConnection;
  const format = new Intl.NumberFormat('ar-LY');
  const cards = new WeakMap();
  const labelClass = 'ready-stock-availability';
  let balances;
  let failed = false;
  let checkedAt = 0;
  let pending;
  let refreshAfterPending = false;

  function draw(label) {
    const {id, book, bookDisabled, hasCode} = cards.get(label);
    const entry = balances?.[id];
    const quantity = entry?.available;
    if (failed) {
      label.hidden = false;
      label.textContent = 'تعذّر تحديث الكمية حاليًا؛ يتم التحقق عند الحجز.';
      label.classList.remove('ready-stock-empty');
      label.classList.add('ready-stock-unconfirmed');
      book.disabled = bookDisabled || quantity === 0;
      return;
    }
    label.classList.remove('ready-stock-unconfirmed');
    label.hidden = !Number.isSafeInteger(quantity);
    if (label.hidden) {
      book.disabled = bookDisabled;
      return;
    }
    const prefix = entry.code && !hasCode ? 'إمساكية رقم ' + entry.code + ' · ' : '';
    label.textContent = prefix + (quantity ? 'الكمية المتاحة حاليًا ' + format.format(quantity) + ' قطعة' : 'نفدت الكمية حاليًا');
    label.classList.toggle('ready-stock-empty', quantity === 0);
    book.disabled = bookDisabled || quantity === 0;
  }

  function refresh(force = false) {
    if (!api?.live || !document.querySelector('.' + labelClass)) return;
    if (pending) {
      refreshAfterPending ||= force;
      return;
    }
    if (!force && Date.now() - checkedAt < 25000) return;
    pending = api.rpc('azha_ready_public_availability', {}).then(data => {
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid stock response');
      balances = data;
      failed = false;
      document.querySelectorAll('.' + labelClass).forEach(draw);
      window.dispatchEvent(new Event('azha-stock-balances-loaded'));
    }).catch(() => {
      failed = true;
      document.querySelectorAll('.' + labelClass).forEach(draw);
    }).finally(() => {
      checkedAt = Date.now();
      pending = null;
      if (refreshAfterPending) {
        refreshAfterPending = false;
        refresh(true);
      }
    });
  }

  function mount(card, id, book, hasCode = false) {
    if (!api?.live) return;
    const label = document.createElement('p');
    label.className = labelClass;
    label.hidden = true;
    cards.set(label, {id,book,bookDisabled:book.disabled,hasCode});
    card.append(label);
    draw(label);
    queueMicrotask(refresh);
  }

  window.addEventListener('focus', () => refresh(true));
  window.addEventListener('azha-ready-stock-changed', () => refresh(true));
  if (api?.live) setInterval(() => { if (!document.hidden) refresh(); }, 30000);
  return {mount,quantity:id=>balances?.[id]?.available,refresh};
})();
