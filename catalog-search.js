'use strict';

(() => {
  const input = document.getElementById('serviceSearch');
  const notice = document.getElementById('serviceResults');
  const normalize = value => value.toLocaleLowerCase().normalize('NFC')
    .replace(/[أإآٱ]/g,'ا').replace(/[\u0640\u064B-\u065F]/g,'');
  input.addEventListener('input',() => {
    const cards = Array.from(document.querySelectorAll('.services a[href^="#"]'),card => {
      const id = card.dataset.category || card.hash.slice(1);
      const target = document.getElementById(id);
      const additions = document.getElementById('studio-' + id);
      return {card,text:normalize(card.textContent + ' ' + (target?.textContent || '') + ' ' + (additions?.textContent || ''))};
    });
    const terms = normalize(input.value.trim()).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const {card,text} of cards) {
      card.hidden = card.dataset.removed === 'true' || !terms.every(term => text.includes(term));
      if (!card.hidden) shown++;
    }
    notice.hidden = !terms.length;
    notice.textContent = shown ? 'الأقسام المطابقة: ' + shown : 'ما لقيناش خدمة مطابقة. جرّب كلمة ثانية.';
  });
})();
