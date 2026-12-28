/* AZHA Ramadan 2027 — display format only. The database retains its numeric sequence. */
(() => {
  'use strict';
  const normalize = value => String(value ?? '').trim().replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) - (d <= '٩' ? 0x660 : 0x6f0)));
  window.azhaBookingNumber = value => {
    const original = normalize(value);
    const digits = /^AZ2027\.([0-9]+)$/i.exec(original)?.[1] ?? original;
    if (!/^[0-9]+$/.test(digits)) return original;
    const n = digits.replace(/^0+(?=\d)/,'');
    return n === '0' ? original : 'AZ2027.' + n.padStart(4,'0');
  };
})();
