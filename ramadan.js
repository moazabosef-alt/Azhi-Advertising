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
  const selections = new Map();
  const steps = [...document.querySelectorAll('.ramadan-steps li')];
  let reviewed;
  let previousAttempt;

  function showStep(step) {
    steps.forEach((entry,index)=>{
      if (step===index) entry.setAttribute('aria-current','step');
      else entry.removeAttribute('aria-current');
    });
  }

  function selectedOrders() {
    return Array.from(selections.values(), entry=>({item:entry.item,line:entry.lines[entry.select.selectedIndex]}));
  }

  function totalPrice(lines) {
    return lines.some(line=>line.price===null) ? null : Math.round(lines.reduce((total,line)=>total+line.price,0)*100)/100;
  }

  function discounts(order) {
    if (order.price === null || order.oldPrice <= order.price) return [];
    const percent = Math.round((1-order.price/order.oldPrice)*100);
    return [['السعر القديم', priceLabel(order.oldPrice)], ['التخفيض', percent + '٪']];
  }

  function estimate() {
    const target = get('ramadanEstimate');
    const lines = selectedOrders().map(entry=>entry.line).filter(Boolean);
    target.textContent = lines.length ? 'إجمالي التصاميم المختارة ' + priceLabel(totalPrice(lines)) +
      (inputs.fulfillment.value==='delivery' ? ' دون خدمة التوصيل' : '') : 'أضف تصميمًا من القائمة للبدء.';
  }

  function invalidate() {
    reviewed = null;
    invoice.hidden = true;
    showStep(0);
  }

  function jump() {
    if (location.hash === '#ramadan-booking') get('ramadanBooking').scrollIntoView();
    else location.hash = 'ramadan-booking';
  }

  function drawSelection() {
    details.replaceChildren();
    const count = get('ramadanSelectionCount');
    count.hidden = !selections.size;
    count.textContent = 'التصاميم في الحجز: ' + number.format(selections.size);
    review.disabled = !selections.size;
    for (const [id,entry] of selections) {
      const item = node('div',undefined,'panel');
      const label = node('label','الكمية ونوع الطباعة — ' + entry.item.title);
      label.append(entry.select);
      const remove = node('button','إزالة','button light');
      remove.type='button';
      remove.onclick=()=>{
        if(send.disabled) return;
        selections.delete(id);
        invalidate();
        drawSelection();
      };
      item.append(label,remove);
      details.append(item);
    }
    for (const entry of selections.values()) entry.select.disabled = send.disabled;
    const add = node('a',selections.size ? 'أضف تصميمًا آخر' : 'اختر تصاميم الإمساكيات','button light');
    add.href='#ramadan';
    add.onclick=event=>{if(send.disabled) event.preventDefault();};
    details.append(add);
    estimate();
  }

  function phone(value) {
    const normalized = value.trim().replace(/[٠-٩۰-۹]/g, digit =>
      String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0)));
    return /^[+\d\s()-]+$/.test(normalized) && /^\d{8,15}$/.test(normalized.replace(/\D/g,''))
      ? normalized.replace(/\D/g,'') : '';
  }

  function readOrder() {
    const chosen = selectedOrders();
    if (!chosen.length || chosen.some(({item,line})=>!line || !window.azhaStudio.available(item.id))) {
      throw Error('اختر تصميمًا واحدًا على الأقل وباقة كمية لكل تصميم.');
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
    const contact = {customer,organization,business,personalPhone,whatsapp,service:'ready',source:'الموقع',
      design:'',fulfillment:inputs.fulfillment.value,telegramConsent:inputs.telegramConsent.checked,
      printedPhones:inputs.printedPhones.value.trim(),printedAddress:inputs.printedAddress.value.trim(),
      printedLocation,notes:inputs.notes.value.trim(),logoIndex:null};
    const items = chosen.map(({item,line})=>({...contact,quantity:line.quantity,ink:line.ink,
      price:line.price ?? null,oldPrice:line.old ?? null,productId:item.id,productTitle:item.title}));
    const fingerprint = JSON.stringify([items,files.map(file=>[file.name,file.size,file.lastModified])]);
    if (previousAttempt?.fingerprint !== fingerprint) previousAttempt = {
      fingerprint,id:newOrderId(),lineIds:items.map(()=>newOrderId())
    };
    return {id:previousAttempt.id,items:items.map((item,index)=>({...item,id:previousAttempt.lineIds[index],files}))};
  }

  function invoiceRows(reservation, numberInQueue) {
    const [order] = reservation.items;
    const hasDelivery = order.fulfillment === 'delivery';
    return [
      ...(numberInQueue ? [['رقم الحجز',number.format(numberInQueue)]] : []),
      ['مرجع الحجز',reservation.id], ['اسم صاحب الحجز',order.customer], ['اسم الشركة أو الجهة',order.organization],
      ...reservation.items.flatMap(item=>[
        ['الإمساكية',item.productTitle], ['الكمية',number.format(item.quantity) + ' قطعة'],
        ['طباعة البيانات',inkLabels[item.ink]], ...discounts(item), ['سعر الباقة',priceLabel(item.price)]
      ]),
      [hasDelivery ? 'الإجمالي دون خدمة التوصيل' : 'الإجمالي',priceLabel(totalPrice(reservation.items))],
      ...fulfillmentRows(order.fulfillment), ['الهاتف الشخصي',order.personalPhone], ['واتساب',order.whatsapp],
      ['الاسم المطبوع',order.business], ['أرقام الطباعة',order.printedPhones], ['العنوان المطبوع',order.printedAddress],
      ['رابط الموقع',order.printedLocation], ['الملاحظات',order.notes],
      ['المرفقات',order.files.map(file=>file.name).join('، ')]
    ];
  }

  form.addEventListener('input', () => { invalidate(); estimate(); });
  form.addEventListener('change', () => { invalidate(); estimate(); });
  edit.onclick = () => { invalidate(); inputs.customer.focus(); };
  drawSelection();

  form.onsubmit = event => {
    event.preventDefault();
    if (send.disabled) return;
    message('ramadanError');
    try {
      reviewed = readOrder();
      rows(get('ramadanInvoiceRows'),invoiceRows(reviewed));
      invoice.hidden = false;
      showStep(1);
      invoice.focus();
    } catch (error) {
      invalidate();
      message('ramadanError',error.message);
    }
  };

  function showReceipt(order,result) {
    const title = node('h3','إيصال استلام طلب حجز — أزهى');
    title.id = 'ramadanReceiptTitle';
    const displayNumber = number.format(result);
    const status = node('p','وصل طلبك. الحالة: قيد المراجعة لدى أزهى.');
    const amounts = node('dl');
    rows(amounts,invoiceRows(order,result));
    const controls = node('div',undefined,'actions ramadan-receipt-actions');
    const copy = node('button','نسخ رقم الحجز','button light');
    const print = node('button','طباعة أو حفظ PDF','button light');
    const notice = node('p');
    notice.setAttribute('role','status');
    copy.type = print.type = 'button';
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(displayNumber);
        notice.textContent = 'تم نسخ رقم الحجز.';
      } catch {
        notice.textContent = 'رقم الحجز: ' + displayNumber;
      }
    };
    const endPrint = () => document.documentElement.classList.remove('print-azha-receipt');
    print.onclick = () => {
      document.documentElement.classList.add('print-azha-receipt');
      window.addEventListener('afterprint',endPrint,{once:true});
      try { window.print(); }
      catch { endPrint(); notice.textContent = 'تعذّر فتح الطباعة. احتفظ برقم الحجز ' + displayNumber + '.'; }
    };
    controls.append(copy,print);
    window.azhaWhatsApp.addLinks(controls,order.id,['رقم الحجز: ' + displayNumber,...order.items.map(lineLabel),
      ...fulfillmentRows(order.items[0].fulfillment).map(([label,value])=>label + ' ' + value)],true);
    receipt.replaceChildren(title,status,amounts,controls,notice);
  }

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
      const result = await connection.bookRamadan(order.items,order.id);
      if (!Number.isSafeInteger(result) || result < 1) throw Error('تعذّر قراءة ترتيب الحجز. أعد المحاولة.');
      showReceipt(order,result);
      controls.forEach(element=>{element.disabled = false;});
      previousAttempt = null;
      form.reset();
      selections.clear();
      invalidate();
      drawSelection();
      receipt.hidden = false;
      showStep(2);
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
      if (send.disabled || !lines.length) return;
      receipt.hidden = true;
      document.documentElement.classList.remove('print-azha-receipt');
      message('ramadanError');
      if (!selections.has(item.id)) {
        if (selections.size >= 20) {
          jump();
          message('ramadanError','يمكن إضافة حتى 20 تصميمًا للحجز الواحد.');
          return;
        }
        const select = node('select');
        select.required = true;
        select.append(...lines.map((line,index)=>option(index,
          number.format(line.quantity) + ' قطعة · ' + inkLabels[line.ink] + ' · ' + priceLabel(line.price))));
        selections.set(item.id,{item,lines,select});
        invalidate();
      }
      drawSelection();
      jump();
      selections.get(item.id).select.focus({preventScroll:true});
    },
    pickDesign() {
      if (!send.disabled) location.hash='ramadan';
    }
  };
})();
