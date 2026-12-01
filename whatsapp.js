'use strict';

window.azhaWhatsApp = (() => {
  const get = id => document.getElementById(id);
  const company = window.AZHA_CONFIG?.whatsappNumber || '';
  const international = /^[1-9][0-9]{7,14}$/;
  let reference = '';

  function linkTo(number,message) {
    return 'https://wa.me/' + number + '?text=' + encodeURIComponent(message);
  }

  function toggleLink(link,number,message) {
    link.hidden = !international.test(number);
    if (link.hidden) link.removeAttribute('href');
    else link.href = linkTo(number,message);
  }

  function customerNumber(phone) {
    const digits = String(phone || '').replace(/[^0-9]/g,'');
    if (digits.startsWith('00')) return digits.slice(2);
    if (/^0[0-9]{9}$/.test(digits)) return '218' + digits.slice(1);
    return digits;
  }

  toggleLink(get('contactWhatsApp'),company,'مرحبًا أزهى، أريد الاستفسار عن خدماتكم.');
  get('copyOrder').onclick = async () => {
    const notice = get('copyMessage');
    try {
      await navigator.clipboard.writeText(reference);
      notice.textContent = 'تم نسخ رقم الطلب.';
    } catch {
      notice.textContent = 'رقم الطلب: ' + reference;
    }
    notice.hidden = false;
  };

  return {
    showReceipt(id,live) {
      reference = id;
      get('copyMessage').hidden = true;
      toggleLink(get('receiptWhatsApp'),live ? company : '',
        'مرحبًا أزهى، أريد متابعة طلبي رقم ' + id + '.');
    },
    showCustomer(order,live) {
      toggleLink(get('customerWhatsApp'),live && order ? customerNumber(order.whatsapp) : '',
        order ? 'مرحبًا، معاك شركة أزهى بخصوص الطلب رقم ' + order.id + '.' : '');
    }
  };
})();
