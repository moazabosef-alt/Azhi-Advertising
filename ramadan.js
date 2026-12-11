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
  const customerStep=get('ramadanCustomerStep');
  const next=get('ramadanContinue');
  const picker=get('ramadanModelPicker');
  const pickerItems=get('ramadanPickerItems');
  const deliveryFields=get('ramadanDeliveryFields');
  function syncDelivery() {
    const delivery=inputs.fulfillment.value==='delivery';
    deliveryFields.hidden=!delivery;
    inputs.deliveryAddress.disabled=!delivery;
    inputs.deliveryAddress.required=delivery;
  }
  syncDelivery();
  get('ramadanPickerClose').onclick=()=>picker.close();
  function openPicker() {
    if(send.disabled) return;
    pickerItems.replaceChildren();
    const models=window.azhaStudio.ramadanModels();
    if(!models.length) pickerItems.append(node('p','لا توجد موديلات متاحة حاليًا.'));
    for(const {item,lines,image} of models) {
      const card=node('div',undefined,'ramadan-picker-card');
      const choose=node('button',undefined,'ramadan-picker-choice');
      choose.type='button';
      const title=item.designCode ? 'إمساكية رقم '+item.designCode : item.title;
      const thumb=node('div',undefined,'ramadan-picker-thumb');
      if(image){const img=node('img');img.src=image;img.alt=title;img.loading='lazy';thumb.append(img);}
      else thumb.append(node('span','لا توجد صورة'));
      const selected=selections.has(item.id);
      const text=node('span',undefined,'ramadan-picker-label');
      text.append(node('strong',title),node('span',selected?'✓ مضافة بالفعل':lines.length?'اختيار وإضافة':'السعر غير متاح'));
      choose.append(thumb,text);
      choose.disabled=selected||!lines.length;
      choose.onclick=()=>{if(!window.azhaStudio.available(item.id)||send.disabled)return;picker.close();window.azhaRamadan.choose(item,lines);};
      card.append(choose);pickerItems.append(card);
      window.azhaReadyAvailability?.mount(card,item.id,choose,Boolean(item.designCode));
    }
    if(!picker.open) picker.showModal();
  }
  next.onclick=()=>{customerStep.hidden=false;showStep(1);inputs.customer.focus();estimate();};
  let reviewed;
  let previousAttempt;

  function showStep(step) {
    steps.forEach((entry,index)=>{
      if (step===index) entry.setAttribute('aria-current','step');
      else entry.removeAttribute('aria-current');
    });
  }

  function stockLimit(id){const n=window.azhaReadyAvailability?.quantity(id);return Number.isSafeInteger(n)?n:Infinity;}
  function syncStock(){
    for(const [id,entry] of selections){const limit=stockLimit(id);for(const opt of entry.quantity.options){if(!opt.value)continue;const n=Number(opt.value);opt.disabled=n>limit||!entry.lines.some(l=>l.quantity===n&&l.price!=null);}
      if(entry.quantity.selectedOptions[0]?.disabled){entry.quantity.value='';entry.quantity.dispatchEvent(new Event('change',{bubbles:true}));}}
    estimate();
  }
  window.addEventListener('azha-stock-balances-loaded',syncStock);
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
    const lines = selectedOrders().map(entry=>entry.line && entry.line.quantity<=stockLimit(entry.item.id) ? entry.line : undefined);
    next.disabled = !lines.length || !lines.every(Boolean);
    const complete = !customerStep.hidden && lines.length > 0 && lines.every(Boolean) &&
      Array.from(form.elements).every(field=>!field.required || field.disabled ||
        (field.validity.valid && field.value.trim().length > 0));
    review.hidden = false;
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
    showStep(customerStep.hidden ? 0 : 1);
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
      const linePrice=node('strong',undefined,'azha-line-price');
      const showPrice=()=>{const line=entry.lines.find(line=>line.quantity===Number(entry.quantity.value)&&line.ink===entry.ink.value);linePrice.textContent=line ? 'السعر: '+priceLabel(line.price) : 'اختر الكمية والطباعة';};
      entry.quantity.onchange=showPrice;entry.ink.onchange=showPrice;showPrice();
      const remove = node('button','إزالة','button light');
      remove.type='button';
      remove.onclick=()=>{
        if(send.disabled) return;
        selections.delete(id);
        invalidate();
        drawSelection();
      };
      const heading=node('div',undefined,'ramadan-selection-heading');
      const model=window.azhaStudio?.ramadanModels().find(m=>m.item.id===id);
      if(model?.image){const img=node('img');img.src=model.image;img.alt=title;heading.append(img);}
      heading.append(node('strong',title));
      item.append(heading,quantityLabel,inkLabel,linePrice,remove);
      details.append(item);
    }
    const add = node('button',selections.size ? '+ إضافة إمساكية أخرى' : 'اختر تصاميم الإمساكيات','button light');
    add.type='button';
    add.onclick=openPicker;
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
    if (!chosen.length || chosen.some(({item,line})=>!line || line.quantity>stockLimit(item.id) || !window.azhaStudio.available(item.id))) {
      throw Error('اختر تصميمًا واحدًا على الأقل وباقة كمية لكل تصميم.');
    }
    const customer = inputs.customer.value.trim();
    const organization = inputs.organization.value.trim();
    const personalPhone = phone(inputs.personalPhone.value || inputs.whatsapp.value);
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
    const deliveryAddress=inputs.fulfillment.value==='delivery' ? inputs.deliveryAddress.value.trim().replace(/\s+/g,' ') : '';
    if(inputs.fulfillment.value==='delivery' && !deliveryAddress) throw Error('أدخل عنوان التوصيل.');
    const contact = {customer,organization,business,personalPhone,whatsapp,service:'ready',source:'الموقع',
      design:'',fulfillment:inputs.fulfillment.value,telegramConsent:inputs.telegramConsent.checked,
      printedPhones:inputs.printedPhones.value.trim(),printedAddress:inputs.printedAddress.value.trim(),
      printedLocation,notes:inputs.notes.value.trim(),logoIndex:null};
    const items = chosen.map(({item,line})=>({...contact,quantity:line.quantity,ink:line.ink,
      price:line.price ?? null,oldPrice:line.old ?? null,productId:item.id,productTitle:item.title,
      notes:((item.designCode ? 'رقم الإمساكية: '+item.designCode+'\n' : '')+(deliveryAddress ? 'عنوان التوصيل: '+deliveryAddress+'\n' : '')+contact.notes).trimEnd()}));
    if(items.some(item=>item.notes.length>700)) throw Error('اختصر الملاحظات قليلًا حتى تتسع مع رقم الإمساكية وعنوان التوصيل (700 حرف إجمالًا).');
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
      ] : fulfillmentRows(order.fulfillment)), ...(hasDelivery ? [['عنوان التوصيل',deliveryAddressFromNotes(order.notes)]] : []), ['الهاتف الشخصي',order.personalPhone], ['واتساب',order.whatsapp],
      ['الاسم المطبوع',order.business], ['أرقام الطباعة',order.printedPhones], ['العنوان المطبوع',order.printedAddress],
      ['رابط الموقع',order.printedLocation], ['الملاحظات',order.notes.replace(/^رقم الإمساكية: [^\n]+(?:\n|$)/,'').replace(/^عنوان التوصيل: [^\n]+(?:\n|$)/,'')],
      ['المرفقات',order.files.map(file=>file.name).join('، ')]
    ];
  }

  function renderInvoice(order) {
    rows(get('ramadanInvoiceRows'),invoiceRows(order,undefined,false));
    get('ramadanInvoiceTotal').textContent = priceLabel(totalPrice(order.items));
    get('ramadanDeliveryNote').hidden = order.items[0].fulfillment !== 'delivery';
  }

  function updateReview(event) {
    if(event.target===inputs.fulfillment) syncDelivery();
    invalidate();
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
    const title = node('h3','تم استلام حجزك بنجاح');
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
      node('p','حجزك بانتظار الموافقة. سيصلك قبول حجزك على واتساب بالرقم الذي أدخلته: '+order.items[0].whatsapp+'.','ramadan-confirmation-instruction'),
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
    const imageButton=node('button','حفظ الإيصال صورة','button light');imageButton.type='button';
    const shareButton=node('button','مشاركة الإيصال','button light');shareButton.type='button';
    function imageFile(){
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=1000;
      const entries=[['أزهى للدعاية والإعلان','إيصال استلام طلب — بانتظار الموافقة'],...invoiceRows(order,result).filter(([,v])=>v!=null&&String(v).trim())];
      ctx.font='25px Arial';const wrapped=entries.flatMap(([k,v])=>{const words=(k+': '+v).split(/\s+/),lines=[];let line='';for(const word of words){if(line&&ctx.measureText(line+' '+word).width>890){lines.push(line);line=word;}else line+=(line?' ':'')+word;}if(line)lines.push(line);return lines;});
      canvas.height=180+wrapped.length*44;ctx.fillStyle='#fff';ctx.fillRect(0,0,1000,canvas.height);ctx.fillStyle='#54275f';ctx.fillRect(0,0,1000,110);ctx.fillStyle='#fff';ctx.font='bold 36px Arial';ctx.textAlign='center';ctx.direction='rtl';ctx.fillText('رقم الحجز: '+displayNumber,500,65);ctx.textAlign='right';ctx.fillStyle='#30253a';ctx.font='25px Arial';wrapped.forEach((line,i)=>ctx.fillText(line,950,155+i*44,890));
      return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(new File([blob],'AZHA-'+result+'.png',{type:'image/png'})):reject(Error('تعذر إنشاء الصورة')),'image/png'));
    }
    imageButton.onclick=async()=>{try{const file=await imageFile();const url=URL.createObjectURL(file),link=node('a');link.href=url;link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){notice.textContent=e.message;}};
    shareButton.onclick=()=>{const text='أزهى للدعاية والإعلان — رقم الحجز '+displayNumber+' — بانتظار الموافقة. الإجمالي: '+priceLabel(totalPrice(order.items));if(navigator.share)navigator.share({title:'إيصال حجز أزهى',text}).catch(()=>{});else navigator.clipboard?.writeText(text).then(()=>{notice.textContent='تم نسخ ملخص الحجز.';}).catch(()=>{notice.textContent=text;});};
    controls.append(copy,print,imageButton,shareButton,newBooking);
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
      syncDelivery();
      customerStep.hidden=true;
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
      if (send.disabled || !lines.length || !window.azhaStudio.available(item.id)) return;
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
          choice.disabled = !priced || amount>stockLimit(item.id);
          quantity.append(choice);
        }
        quantity.value=String(quantities.find(amount=>amount<=stockLimit(item.id)&&lines.some(line=>line.quantity===amount&&line.price!=null)) || '');
        const updateInk = ()=>{
          const before=ink.value;
          const available = lines.filter(line=>line.quantity===Number(quantity.value) && line.price!=null);
          const placeholder = option('','اختر نوع الطباعة');
          placeholder.disabled = true;
          ink.replaceChildren(placeholder,...available.map(line=>option(line.ink,inkLabels[line.ink]+' · '+priceLabel(line.price))));
          ink.disabled = !available.length;
          ink.value = available.some(line=>line.ink===before) ? before : available.length===1 ? available[0].ink : '';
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
      if (!send.disabled) { location.hash='ramadan-booking'; openPicker(); }
    }
  };
})();
