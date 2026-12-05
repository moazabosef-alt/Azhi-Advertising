'use strict';

window.azhaRamadan = (() => {
  const bookingForm = document.getElementById('ramadanForm');
  const inputs = bookingForm.elements;
  const receipt = get('ramadanReceipt');
  const details = get('ramadanProduct');
  const send = bookingForm.querySelector('button[type="submit"]');
  const packages = get('ramadanPackageFields');
  const packageSelect = inputs.package;
  let selectedItem;
  let selectedPackages = [];
  let previousAttempt;
  function currentPackage() {
    return selectedPackages[Number(packageSelect.value)];
  }

  function estimate() {
    const target = get('ramadanEstimate');
    target.replaceChildren();
    const line = currentPackage();
    if (!line) {
      target.textContent = 'اضغط طلب الحجز أسفل صورة التصميم، ثم اختر باقة الكمية ونوع الطباعة.';
      return;
    }
    const method = inputs.fulfillment.value;
    const price = line.price == null ? 'السعر بعد مراجعة الطلب' : priceLabel(line.price);
    if (line.price != null && line.old > line.price) {
      const discount = Math.round((1-line.price/line.old)*100);
      target.append(node('del',priceLabel(line.old)),node('span',' · خصم ' + discount + '٪ · '));
    }
    target.append(node('strong',price + (method === 'delivery' ? ' دون خدمة التوصيل' : '')));
    if (method === 'delivery') target.append(node('span',' · مصاريف التوصيل حسب المكان والاتفاق مع المندوب.'));
  }

  function jump() {
    if (location.hash === '#ramadan-booking') get('ramadanBooking').scrollIntoView();
    else location.hash = 'ramadan-booking';
  }

  function selection(item,lines = []) {
    selectedItem = item;
    selectedPackages = lines;
    details.replaceChildren();
    if (item) {
      const clear = node('button','اختيار تصميم آخر','button light');
      clear.type = 'button';
      clear.onclick = () => { selection(null); location.hash = 'ramadan'; };
      details.append(node('strong',item.title),clear);
    }
    details.hidden = !item;
    packages.hidden = !item;
    packageSelect.disabled = !item;
    packageSelect.replaceChildren(...lines.map((line,index)=>option(index,
      number.format(line.quantity) + ' نسخة · ' + inkLabels[line.ink] + ' · ' + priceLabel(line.price ?? null))));
    estimate();
  }

  bookingForm.addEventListener('change',estimate);
  estimate();
  bookingForm.onsubmit = async event => {
    event.preventDefault();
    if (send.disabled) return;
    message('ramadanError');
    if (!connection.live) {
      message('ramadanError','الحجز يتطلب ربط المتجر بقاعدة أزهى.');
      return;
    }
    const customer = inputs.customer.value.trim();
    const business = inputs.business.value.trim();
    const phone = inputs.whatsapp.value.trim().replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0)));
    if (customer.length < 2 || business.length < 2 || !/^[+\d\s()-]+$/.test(phone) || !/^\d{8,15}$/.test(phone.replace(/\D/g,''))) {
      message('ramadanError','راجع الاسم والنص المطبوع ورقم التواصل.');
      return;
    }
    const files = Array.from(inputs.files.files);
    if (files.length > 10 || files.reduce((total,file)=>total+file.size,0)>10485760 ||
        files.some(file=>!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))) {
      message('ramadanError','أضف حتى 10 ملفات JPG أو PNG أو WebP أو PDF بحجم إجمالي لا يتجاوز 10 ميغابايت.');
      return;
    }
    const line = currentPackage();
    if (!selectedItem || !line || !window.azhaStudio.available(selectedItem.id)) {
      message('ramadanError','اختر تصميمًا وباقة سعر من الصور أعلاه أولًا.');
      return;
    }
    const order = {customer,business,whatsapp:phone,service:'ready',source:'الموقع',
      quantity:line.quantity,ink:line.ink,design:'',price:line.price ?? null,oldPrice:line.old ?? null,
      productId:selectedItem.id,productTitle:selectedItem.title,fulfillment:inputs.fulfillment.value,
      telegramConsent:inputs.telegramConsent.checked,
      printedPhones:inputs.printedPhones.value.trim(),printedAddress:inputs.printedAddress.value.trim(),
      printedLocation:'',notes:inputs.notes.value.trim(),logoIndex:null,files:[]};
    const fingerprint = JSON.stringify([order,files.map(file=>[file.name,file.size,file.lastModified])]);
    if (previousAttempt?.fingerprint !== fingerprint) previousAttempt = {fingerprint,id:newOrderId()};
    order.id = previousAttempt.id;
    order.files = files;
    send.disabled = true;
    receipt.hidden = true;
    try {
      const result = await connection.bookRamadan(order);
      if (!Number.isSafeInteger(result) || result < 1) throw Error('تعذّر قراءة ترتيب الحجز. أعد المحاولة.');
      receipt.replaceChildren(node('strong','رقمك في ترتيب حجوزات الإمساكيات: ' + number.format(result)),
        node('p','مرجع الحجز: ' + order.id + ' · حالة الحجز: قيد المراجعة.'));
      const amounts = node('dl');
      rows(amounts,[['الإجمالي' + (order.fulfillment === 'delivery' ? ' دون خدمة التوصيل' : ''),priceLabel(order.price)],
        ...fulfillmentRows(order.fulfillment)]);
      receipt.append(amounts);
      window.azhaWhatsApp.addLinks(receipt,order.id,[lineLabel(order),
        ...fulfillmentRows(order.fulfillment).map(([label,value])=>label + ' ' + value)],true);
      receipt.hidden = false;
      receipt.focus();
      previousAttempt = null;
      bookingForm.reset();
      selection(null);
      await drawOrders();
    } catch(error) {
      message('ramadanError',error.message || 'تعذّر إرسال الحجز. حاول مرة ثانية.');
    } finally {
      send.disabled = false;
    }
  };

  return {
    choose(item,lines) { selection(item,lines); jump(); packageSelect.focus({preventScroll:true}); },
    pickDesign() { selection(null); message('ramadanError','اختر تصميمًا وباقة سعر من الصور المضافة في المعرض.'); jump(); }
  };
})();
