'use strict';

window.azhaWhatsApp = (() => {
  const get = id => document.getElementById(id);
  const configured = window.AZHA_CONFIG || {};
  const destinations = [configured.whatsappNumber,...(Array.isArray(configured.whatsappNumbers) ? configured.whatsappNumbers : [])];
  const international = /^[1-9][0-9]{7,14}$/;
  const numbers = [...new Set(destinations.filter(number=>international.test(number)))];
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

  toggleLink(get('contactWhatsApp'),numbers[0] || '','مرحبًا أزهى، أريد الاستفسار عن خدماتكم.');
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

  function addLinks(container,id,lines,live) {
    const text = [(live ? 'مرحبًا أزهى، أرسل لكم ملخّص طلبي ' : 'مرحبًا أزهى، أريد طلب الآتي: ') + id,...lines].join('\n');
    numbers.forEach((number,index)=>{
      const link = document.createElement('a');
      link.className = 'button';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = numbers.length === 1 ? 'أرسل الملخّص عبر واتساب' : 'واتساب ' + (index + 1);
      link.href = linkTo(number,text);
      container.append(link);
    });
  }

  return {
    addLinks,
    showReceipt(id,lines,live) {
      reference = id;
      get('copyMessage').hidden = true;
      const links = get('receiptWhatsApp');
      links.replaceChildren();
      addLinks(links,id,lines,live);
      links.hidden = !numbers.length;
    },
    showCustomer(order,live) {
      toggleLink(get('customerWhatsApp'),live && order ? customerNumber(order.whatsapp) : '',
        order ? 'مرحبًا، معاك شركة أزهى بخصوص الطلب رقم ' + order.id + '.' : '');
    }
  };
})();
