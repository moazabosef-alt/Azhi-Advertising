'use strict';

window.azhaRamadan = (() => {
  const form = get('ramadanForm');
  const inputs = form.elements;
  const receipt = get('ramadanReceipt');
  const details = get('ramadanProduct');
  const invoice = get('ramadanInvoice');
  const send = get('ramadanSend');
  const edit = get('ramadanEdit');
  const review = form.querySelector('button[type="submit"]');
  const packages = get('ramadanPackageFields');
  const packageSelect = inputs.package;
  let selectedItem;
  let selectedPackages = [];
  let reviewed;
  let previousAttempt;

  function currentPackage() {
    return selectedPackages[packageSelect.selectedIndex];
  }

  function discounts(order) {
    if (order.price === null || order.oldPrice <= order.price) return [];
    const percent = Math.round((1-order.price/order.oldPrice)*100);
    return [['السعر القديم', priceLabel(order.oldPrice)], ['التخفيض', percent + '٪']];
  }

  function estimate() {
    const target = get('ramadanEstimate');
    const line = currentPackage();
    if (!line) {
      target.textContent = 'اضغط طلب الحجز أسفل صورة التصميم، ثم اختر الكمية ونوع الطباعة.';
      return;
    }
    const delivery = inputs.fulfillment.value === 'delivery';
    const discount = discounts({price:line.price,oldPrice:line.old});
    target.replaceChildren();
    if (discount.length) target.append(node('del',discount[0][1]),node('span',' · خصم ' + discount[1][1] + ' · '));
    target.append(node('strong',priceLabel(line.price) + (delivery ? ' دون خدمة التوصيل' : '')));
  }

  function invalidate() {
    reviewed = null;
    invoice.hidden = true;
  }

  function jump() {
    if (location.hash === '#ramadan-booking') get('ramadanBooking').scrollIntoView();
    else location.hash = 'ramadan-booking';
  }

  function selection(item, lines = []) {
    invalidate();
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
      number.format(line.quantity) + ' نسخة · ' + inkLabels[line.ink] + ' · ' + priceLabel(line.price))));
    estimate();
  }

  function phone(value) {
    const normalized = value.trim().replace(/[٠-٩۰-۹]/g, digit =>
      String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0)));
    return /^[+\d\s()-]+$/.test(normalized) && /^\d{8,15}$/.test(normalized.replace(/\D/g,''))
      ? normalized.replace(/\D/g,'') : '';
  }

  function readOrder() {
    const line = currentPackage();
    if (!selectedItem || !line || !window.azhaStudio.available(selectedItem.id)) {
      throw Error('اختر تصميمًا وباقة سعر من الصور أعلاه أولًا.');
    }
    const customer = inputs.customer.value.trim();
    const organization = inputs.organization.value.trim();
    const personalPhone = phone(inputs.personalPhone.value);
    const whatsapp = phone(inputs.whatsapp.value);
    if (customer.length < 2 || organization.length < 2 || !personalPhone || !whatsapp) {
      throw Error('راجع الاسم الشخصي واسم الشركة ورقم الهاتف الشخصي ورقم واتساب.');
    }
    const business = inputs.printedName.value.trim() || organization;
    if (business.length < 2) throw Error('الاسم المطبوع يجب أن يحتوي على حرفين على الأقل.');
    const printedLocation = inputs.printedLocation.value.trim();
    if (printedLocation && !/^https?:\/\/[^\s]+$/i.test(printedLocation)) {
      throw Error('أدخل رابط الموقع المطبوع بصيغة صحيحة.');
    }
    const files = Array.from(inputs.files.files);
    if (files.length > 10 || files.reduce((total,file)=>total+file.size,0)>10485760 ||
        files.some(file=>!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))) {
      throw Error('أضف حتى 10 ملفات JPG أو PNG أو WebP أو PDF بحجم إجمالي لا يتجاوز 10 ميغابايت.');
    }
    const order = {customer,organization,business,personalPhone,whatsapp,service:'ready',source:'الموقع',
      quantity:line.quantity,ink:line.ink,design:'',price:line.price ?? null,oldPrice:line.old ?? null,
      productId:selectedItem.id,productTitle:selectedItem.title,fulfillment:inputs.fulfillment.value,
      telegramConsent:inputs.telegramConsent.checked,printedPhones:inputs.printedPhones.value.trim(),
      printedAddress:inputs.printedAddress.value.trim(),printedLocation,notes:inputs.notes.value.trim(),logoIndex:null,files};
    const fingerprint = JSON.stringify([{...order,files:[]},files.map(file=>[file.name,file.size,file.lastModified])]);
    if (previousAttempt?.fingerprint !== fingerprint) previousAttempt = {fingerprint,id:newOrderId()};
    return {...order,id:previousAttempt.id};
  }

  function invoiceRows(order) {
    const hasDelivery = order.fulfillment === 'delivery';
    return [
      ['مرجع الحجز',order.id], ['الإمساكية',order.productTitle], ['الكمية',number.format(order.quantity) + ' قطعة'],
      ['طباعة البيانات',inkLabels[order.ink]], ...discounts(order),
      [hasDelivery ? 'الإجمالي دون خدمة التوصيل' : 'الإجمالي',priceLabel(order.price)],
      ...fulfillmentRows(order.fulfillment), ['الاسم الشخصي',order.customer], ['الشركة أو الجهة',order.organization],
      ['الهاتف الشخصي',order.personalPhone], ['واتساب',order.whatsapp], ['الاسم المطبوع',order.business],
      ['أرقام الطباعة',order.printedPhones], ['العنوان المطبوع',order.printedAddress], ['رابط الموقع',order.printedLocation],
      ['الملاحظات',order.notes], ['المرفقات',order.files.length ? order.files.map(file=>file.name).join('، ') : '']
    ];
  }

  form.addEventListener('input', () => { invalidate(); estimate(); });
  form.addEventListener('change', () => { invalidate(); estimate(); });
  edit.onclick = () => { invalidate(); inputs.customer.focus(); };
  estimate();

  form.onsubmit = event => {
    event.preventDefault();
    if (send.disabled) return;
    message('ramadanError');
    try {
      reviewed = readOrder();
      rows(get('ramadanInvoiceRows'),invoiceRows(reviewed));
      invoice.hidden = false;
      invoice.focus();
    } catch (error) {
      invalidate();
      message('ramadanError',error.message);
    }
  };

  send.onclick = async () => {
    if (!reviewed || send.disabled) return;
    if (!connection.live) {
      message('ramadanError','هذه معاينة. إرسال الحجز يتطلب ربط الموقع بقاعدة أزهى.');
      return;
    }
    const order = reviewed;
    const controls = [...form.elements].filter(element=>!element.disabled);
    controls.forEach(element=>{element.disabled = true;});
    message('ramadanError');
    try {
      const result = await connection.bookRamadan(order);
      if (!Number.isSafeInteger(result) || result < 1) throw Error('تعذّر قراءة ترتيب الحجز. أعد المحاولة.');
      receipt.replaceChildren(node('h3','تم إرسال الحجز إلى أزهى'),
        node('strong','رقمك في ترتيب حجوزات الإمساكيات ' + number.format(result)),
        node('p','حالة الحجز حاليًا قيد المراجعة.'));
      const amounts = node('dl');
      rows(amounts,invoiceRows(order));
      receipt.append(amounts);
      window.azhaWhatsApp.addLinks(receipt,order.id,[lineLabel(order),
        ...fulfillmentRows(order.fulfillment).map(([label,value])=>label + ' ' + value)],true);
      controls.forEach(element=>{element.disabled = false;});
      previousAttempt = null;
      form.reset();
      selection(null);
      receipt.hidden = false;
      receipt.focus();
      window.dispatchEvent(new Event('azha-ready-stock-changed'));
    } catch (error) {
      message('ramadanError',error.message || 'تعذّر إرسال الحجز. حاول مرة ثانية.');
    } finally {
      if (reviewed) controls.forEach(element=>{element.disabled = false;});
    }
  };

  return {
    choose(item,lines) {
      if (send.disabled) return;
      receipt.hidden = true;
      message('ramadanError');
      selection(item,lines);
      jump();
      packageSelect.focus({preventScroll:true});
    },
    pickDesign() {
      if (send.disabled) return;
      selection(null);
      message('ramadanError','اختر تصميمًا وباقة سعر من الصور المضافة في المعرض.');
      jump();
    }
  };
})();
