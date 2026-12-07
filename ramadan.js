'use strict';

window.azhaRamadan = (() => {
  const form = get('ramadanForm');
  const inputs = form.elements;
  const receipt = get('ramadanReceipt');
  const success = get('ramadanSuccess');
  success.addEventListener('close',()=>receipt.focus());
  const details = get('ramadanProduct');
  const invoice = get('ramadanInvoice');
  const send = get('ramadanSend');
  const edit = get('ramadanEdit');
  const review = form.querySelector('button[type="submit"]');
  const selections = new Map();
  const quantities = [100,200,300,400,500];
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
    return Array.from(selections.values(), ({item,lines,quantity,ink})=>({
      item,line:lines.find(line=>line.quantity===Number(quantity.value) && line.ink===ink.value)
    }));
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
    const lines = selectedOrders().map(entry=>entry.line);
    const complete = lines.length > 0 && lines.every(Boolean) &&
      Array.from(form.elements).every(field=>!field.required || field.disabled ||
        (field.validity.valid && field.value.trim().length > 0));
    review.hidden = !complete;
    review.disabled = send.disabled || !complete;
    get('ramadanReviewHint').hidden = complete;
    if (!lines.length) target.textContent='أضف تصميمًا من القائمة للبدء.';
    else if (lines.some(line=>!line)) target.textContent='اختر الكمية ونوع الطباعة لكل إمساكية لحساب الإجمالي.';
    else target.textContent='إجمالي سعر الإمساكيات ' + priceLabel(totalPrice(lines)) +
      (inputs.fulfillment.value==='delivery' ? ' دون خدمة التوصيل' : '');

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
    for (const [id,entry] of selections) {
      const item = node('div',undefined,'panel ramadan-selection');
      const title = entry.item.designCode ? 'الإمساكية رقم '+entry.item.designCode : entry.item.title;
      const quantityLabel = node('label','الكمية — '+title);
      const inkLabel = node('label','نوع الطباعة — '+title);
      quantityLabel.append(entry.quantity);
      inkLabel.append(entry.ink);
      const remove = node('button','إزالة','button light');
      remove.type='button';
      remove.onclick=()=>{
        if(send.disabled) return;
        selections.delete(id);
        invalidate();
        drawSelection();
      };
      item.append(quantityLabel,inkLabel,remove);
      details.append(item);
    }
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
    return {id:previousAttempt.id,codes:chosen.map(({item})=>item.designCode),items:items.map((item,index)=>({...item,id:previousAttempt.lineIds[index],files}))};
  }

  function invoiceRows(reservation, numberInQueue, includeFulfillment = true) {
    const [order] = reservation.items;
    const hasDelivery = order.fulfillment === 'delivery';
    return [
      ...(numberInQueue ? [['رقم الحجز',number.format(numberInQueue)]] : []),
      ['مرجع الحجز',reservation.id], ['اسم صاحب الحجز',order.customer], ['اسم الشركة أو الجهة',order.organization],
      ...reservation.items.flatMap((item,index)=>[
        ['الإمساكية',reservation.codes[index] ? 'إمساكية رقم '+reservation.codes[index] : item.productTitle], ['الكمية',number.format(item.quantity) + ' قطعة'],
        ['طباعة البيانات',inkLabels[item.ink]], ...discounts(item), ['سعر الباقة',priceLabel(item.price)]
      ]),
      ...(includeFulfillment ? [
        ['إجمالي سعر الإمساكيات',priceLabel(totalPrice(reservation.items))],
        ...fulfillmentRows(order.fulfillment),
        ...(hasDelivery ? [['ملاحظة التوصيل','هذا السعر غير شامل للتوصيل.']] : [])
      ] : []), ['الهاتف الشخصي',order.personalPhone], ['واتساب',order.whatsapp],
      ['الاسم المطبوع',order.business], ['أرقام الطباعة',order.printedPhones], ['العنوان المطبوع',order.printedAddress],
      ['رابط الموقع',order.printedLocation], ['الملاحظات',order.notes],
      ['المرفقات',order.files.map(file=>file.name).join('، ')]
    ];
  }

  function renderInvoice(order) {
    rows(get('ramadanInvoiceRows'),invoiceRows(order,undefined,false));
    get('ramadanInvoiceTotal').textContent = priceLabel(totalPrice(order.items));
    get('ramadanDeliveryNote').hidden = order.items[0].fulfillment !== 'delivery';
  }

  function updateReview(event) {
    if (event.target === inputs.fulfillment) {
      if (event.type==='change' && reviewed) {
        try {
          reviewed=readOrder();
          renderInvoice(reviewed);
        } catch (error) {
          invalidate();
          message('ramadanError',error.message);
        }
      }
    } else {
      invalidate();
    }
    estimate();
  }

  form.addEventListener('input',updateReview);
  form.addEventListener('change',updateReview);
  edit.onclick = () => { invalidate(); inputs.customer.focus(); };
  drawSelection();

  form.onsubmit = event => {
    event.preventDefault();
    if (send.disabled) return;
    message('ramadanError');
    try {
      reviewed = readOrder();
      renderInvoice(reviewed);
      invoice.hidden = false;
      showStep(1);
      invoice.focus();
    } catch (error) {
      invalidate();
      message('ramadanError',error.message);
    }
  };

  function showReceipt(order,result) {
    const title = node('h3','تم حجزك بنجاح');
    title.id = 'ramadanReceiptTitle';
    const displayNumber = number.format(result);
    const hero = node('div',undefined,'ramadan-confirmation');
    const logo = node('img');
    logo.src = 'icons/azha-192.png';
    logo.alt = 'أزهى للدعاية والإعلان';
    logo.width = logo.height = 80;
    const reference = node('strong',undefined,'ramadan-confirmation-number');
    reference.append(node('span','رقم الحجز'),node('bdi',displayNumber));
    const contacts = node('div',undefined,'ramadan-confirmation-phones');
    for (const phone of ['0915206879','0925206879']) {
      const link = node('a',phone);
      link.href = 'tel:+218' + phone.slice(1);
      link.dir = 'ltr';
      contacts.append(link);
    }
    hero.append(logo,node('p','أزهى للدعاية والإعلان','ramadan-confirmation-brand'),title,reference,
      node('p','خذ لقطة شاشة. للاستفسار عن طلبك أو موعد استلامه، أرسل لنا رقم الحجز.','ramadan-confirmation-instruction'),
      contacts);
    const amounts = node('dl');
    rows(amounts,invoiceRows(order,result));
    const controls = node('div',undefined,'actions ramadan-receipt-actions');
    const copy = node('button','نسخ رقم الحجز','button light');
    const print = node('button','طباعة أو حفظ PDF','button light');
    const notice = node('p');
    notice.setAttribute('role','status');
    copy.type = print.type = 'button';
    async function copyBookingNumber(target) {
      try {
        await navigator.clipboard.writeText(displayNumber);
        target.textContent = 'تم نسخ رقم الحجز.';
      } catch {
        target.textContent = 'رقم الحجز: ' + displayNumber;
      }
    }
    copy.onclick = ()=>copyBookingNumber(notice);
    const endPrint = () => document.documentElement.classList.remove('print-azha-receipt');
    print.onclick = () => {
      document.documentElement.classList.add('print-azha-receipt');
      window.addEventListener('afterprint',endPrint,{once:true});
      try { window.print(); }
      catch { endPrint(); notice.textContent = 'تعذّر فتح الطباعة. احتفظ برقم الحجز ' + displayNumber + '.'; }
    };
    const newBooking = node('button','حجز جديد','button light');
    newBooking.type = 'button';
    newBooking.onclick = () => {
      receipt.hidden = true;
      form.hidden = false;
      showStep(0);
      location.hash = 'ramadan';
    };
    controls.append(copy,print,newBooking);
    window.azhaWhatsApp.addLinks(controls,order.id,['رقم الحجز: ' + displayNumber,...order.items.map(lineLabel),
      ...fulfillmentRows(order.items[0].fulfillment).map(([label,value])=>label + ' ' + value)],true);
    receipt.replaceChildren(hero,amounts,controls,notice);
    const floating = hero.cloneNode(true);
    floating.querySelector('h3').id = 'ramadanSuccessTitle';
    const actions=node('div',undefined,'actions ramadan-success-actions');
    const floatingCopy=node('button','نسخ رقم الحجز','button light');
    const whatsapp=node('a','استفسر عبر واتساب','button');
    const feedback=node('p');
    feedback.setAttribute('role','status');
    floatingCopy.type='button';
    floatingCopy.onclick=()=>copyBookingNumber(feedback);
    whatsapp.href='https://wa.me/218915206879?text='+encodeURIComponent(
      'مرحبًا أزهى، نبي نستفسر عن جاهزية أو موعد استلام حجز الإمساكيات رقم '+displayNumber+'.');
    whatsapp.target='_blank';
    whatsapp.rel='noopener noreferrer';
    actions.append(floatingCopy,whatsapp);
    floating.append(actions,feedback);
    get('ramadanSuccessCard').replaceChildren(floating);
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
      form.hidden = true;
      showStep(2);
      receipt.focus();
      if (typeof success.showModal === 'function') success.showModal();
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
      form.hidden = false;
      document.documentElement.classList.remove('print-azha-receipt');
      message('ramadanError');
      if (!selections.has(item.id)) {
        if (selections.size >= 20) {
          jump();
          message('ramadanError','يمكن إضافة حتى 20 تصميمًا للحجز الواحد.');
          return;
        }
        const quantity = node('select');
        const ink = node('select');
        quantity.required = ink.required = true;
        const first = option('','اختر الكمية');
        first.disabled = true;
        quantity.append(first);
        for (const amount of quantities) {
          const priced = lines.some(line=>line.quantity===amount && line.price!=null);
          const choice = option(amount,number.format(amount)+' قطعة'+(priced ? '' : ' · السعر غير محدد'));
          choice.disabled = !priced;
          quantity.append(choice);
        }
        quantity.value='';
        const updateInk = ()=>{
          const available = lines.filter(line=>line.quantity===Number(quantity.value) && line.price!=null);
          const placeholder = option('','اختر نوع الطباعة');
          placeholder.disabled = true;
          ink.replaceChildren(placeholder,...available.map(line=>option(line.ink,inkLabels[line.ink]+' · '+priceLabel(line.price))));
          ink.disabled = !available.length;
          ink.value = available.length===1 ? available[0].ink : '';
        };
        quantity.addEventListener('change',updateInk);
        updateInk();
        selections.set(item.id,{item,lines,quantity,ink});
        invalidate();
      }
      drawSelection();
      jump();
      selections.get(item.id).quantity.focus({preventScroll:true});
    },
    pickDesign() {
      if (!send.disabled) location.hash='ramadan';
    }
  };
})();
