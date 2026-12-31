'use strict';

const get = id => document.getElementById(id);
const catalog = [
  {id:'01', name:'هلال أخضر', theme:'green'},
  {id:'02', name:'ليالي رمضان', theme:'terracotta'},
  {id:'03', name:'زخرفة ذهبية', theme:'gold'}
];
const services = {
  ready:'إمساكية جاهزة + طباعة بياناتك', offset:'إمساكية بتصميم خاص + أوفست',
  signs:'اللافتات', print:'المطبوعات', 'offset-print':'طباعة أوفست عامة', handmade:'الأشغال اليدوية', design:'التصميم والدعاية'
};
const inkLabels = {black:'أسود', color:'ألوان'};
const quantities = {ready:[100,200,300,400,500]};
const statuses = ['جديد','قيد التجهيز','بانتظار الموافقة على البروفة','معتمد للطباعة','جاهز للتسليم','تم التسليم','قيد الانتظار','مقبول','غير مقبول','قيد الإنجاز','تم الإنجاز','مؤرشف'];
const statusLabels = {'قيد الانتظار':'قيد الإنشاء','قيد الإنجاز':'قيد التنفيذ','تم الإنجاز':'تم التنفيذ','تم التسليم':'تم الاستلام'};
const ramadanStatusLabels = {'جديد':'بانتظار الموافقة','قيد الانتظار':'بانتظار الموافقة','مقبول':'قيد التجهيز (تم قبول الحجز)','قيد التجهيز':'قيد التجهيز','قيد الإنجاز':'قيد التجهيز','تم الإنجاز':'تم التجهيز — جاهز للتسليم','جاهز للتسليم':'تم التجهيز — جاهز للتسليم','تم التسليم':'تم التسليم','غير مقبول':'تم إلغاء الطلبية','مؤرشف':'مؤرشف'};
const requestLabels = {invoice:'طلب فاتورة',pickup:'تنسيق استلام',inquiry:'مراسلة واستفسار'};
const form = get('orderForm');
const connection = window.azhaConnection;
const number = new Intl.NumberFormat('ar-LY');
let source = 'الموقع';
let pendingOrder;
let cart = [];
const cartKey = 'azha-cart-v1';
const cartLimit = 5;
try {
  const savedCart = JSON.parse(sessionStorage.getItem(cartKey) || '[]');
  if (Array.isArray(savedCart)) cart = savedCart.filter(item=>item && /^AZ-[0-9A-F]{12}$/.test(item.id)).slice(0,cartLimit);
} catch {}
let viewedOrder;
let previewedDesign;

function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function option(value, label = value) {
  const item = node('option',label);
  item.value = value;
  return item;
}

function message(id, content = '') {
  const element = get(id);
  element.hidden = !content;
  element.textContent = content;
}

function rows(element, entries) {
  element.replaceChildren(...entries.filter(([,value]) => value !== '').flatMap(([label,value]) => [
    node('dt',label),node('dd',String(value))
  ]));
}

function priceFor() {
  return null;
}

function priceLabel(price) {
  return price == null ? 'عرض سعر بعد المراجعة' : number.format(price) + ' د.ل';
}

function artwork(design) {
  const art = node('div',undefined,'sample ' + design.theme);
  art.append(node('span','☾','crescent'),node('strong','رمضان كريم'),node('small','إمساكية ' + design.id));
  return art;
}

function jumpToOrder() {
  if (location.hash === '#order') get('order').scrollIntoView();
  else location.hash = 'order';
}

function chooseService(service) {
  get('service').value = service;
  changeService();
}

function chooseDesign(id) {
  if (window.azhaRamadan) return window.azhaRamadan.pickDesign(id);
  chooseService('ready');
  get('design').value = id;
  updateSummary();
  jumpToOrder();
}

for (const design of catalog) {
  get('design').append(option(design.id,design.id + ' · ' + design.name));
  const card = node('article',undefined,'design-card');
  const thumbnail = node('button',undefined,'design-thumb');
  thumbnail.type = 'button';
  thumbnail.setAttribute('aria-label','تكبير إمساكية ' + design.id);
  thumbnail.append(artwork(design));
  thumbnail.onclick = () => {
    previewedDesign = design.id;
    get('previewTitle').textContent = design.name + ' · ' + design.id;
    get('previewArt').replaceChildren(artwork(design));
    get('preview').showModal();
  };
  const info = node('div',undefined,'design-info');
  const book = node('button','احجز التصميم','button light');
  book.type = 'button';
  book.onclick = () => chooseDesign(design.id);
  info.append(node('strong',design.name),book);
  card.append(thumbnail,info);
  get('designs').append(card);
}

get('bookPreview').onclick = () => {get('preview').close(); chooseDesign(previewedDesign);};
document.querySelectorAll('[data-service]').forEach(link => {
  link.addEventListener('click',() => {
    const previous = get('service').value;
    chooseService(link.dataset.service);
    if (link.dataset.product || previous !== link.dataset.service) {
      form.elements.specs.value = link.dataset.product ? link.dataset.product + ' · ' : '';
    }
  });
});
document.querySelectorAll('[data-close]').forEach(button => {
  button.onclick = () => get(button.dataset.close).close();
});

function changeService() {
  if (window.azhaStudio?.selection) return updateSummary();
  const service = get('service').value;
  const usePreset = Boolean(quantities[service]);
  get('readyFields').hidden = service !== 'ready';
  get('quantityFields').hidden = !usePreset;
  get('quoteFields').hidden = usePreset;
  form.elements.quoteQuantity.required = !usePreset;
  form.elements.quoteQuantity.min = service === 'offset' ? '1000' : '1';
  form.elements.quoteQuantity.step = service === 'offset' ? '1000' : '1';
  form.elements.specs.required = !usePreset;
  const select = get('quantity');
  const before = Number(select.value);
  select.replaceChildren(...(quantities[service] || []).map(value => option(value,number.format(value) + ' نسخة')));
  if (quantities[service]?.includes(before)) select.value = before;
  updateSummary();
}

function selection() {
  if (window.azhaStudio?.selection) {
    const item = window.azhaStudio.selection;
    return item.quantity ? item : {...item,quantity:Number(form.elements.quoteQuantity.value)};
  }
  const service = get('service').value;
  const quantity = Number(quantities[service] ? get('quantity').value : form.elements.quoteQuantity.value);
  const design = service === 'ready' ? get('design').value : '';
  const ink = service === 'ready' ? get('ink').value : '';
  return {service, quantity, design, ink, price:priceFor(service,quantity,ink)};
}

function summary(order) {
  return [
    ['الخدمة',services[order.service]],['المنتج أو نموذج الإمساكية',order.productTitle || order.design],
    ['طباعة البيانات',inkLabels[order.ink] || ''],
    ['الكمية',order.quantity ? number.format(order.quantity) : ''],
    ...(order.oldPrice != null && order.price != null && order.oldPrice > order.price ? [['السعر قبل التخفيض',priceLabel(order.oldPrice)]] : []),
    [order.fulfillment === 'delivery' ? 'الإجمالي دون خدمة التوصيل' : 'الإجمالي',priceLabel(order.price)]
  ];
}

function fulfillmentRows(method) {
  if (!method) return [];
  return [
    ['الدفع','يدوي بالتنسيق مع الشركة'],
    ['طريقة الاستلام',method === 'delivery' ? 'توصيل مع المندوب' : 'استلام من مقر الشركة'],
    ...(method === 'delivery' ? [['مصاريف التوصيل','حسب المكان والاتفاق مع المندوب']] : [])
  ];
}

function deliveryAddressFromNotes(notes) {
  return String(notes||'').replace(/^رقم الإمساكية: [^\n]+(?:\n|$)/,'').match(/^عنوان التوصيل: ([^\n]+)/)?.[1] || '';
}
function orderRows(order) {
  return [...summary(order),...fulfillmentRows(order.fulfillment),...(order.fulfillment==='delivery' && deliveryAddressFromNotes(order.notes) ? [['عنوان التوصيل',deliveryAddressFromNotes(order.notes)]] : []),['الزبون',order.customer],['الشركة أو الجهة',order.organization || ''],['الهاتف الشخصي',order.personalPhone || ''],['واتساب التواصل',order.whatsapp],
    ['النص المطبوع',order.business],['الهواتف المطبوعة',order.printedPhones],
    ['العنوان المطبوع',order.printedAddress],['رابط الموقع المطبوع',order.printedLocation],['المواصفات',order.specs],
    ['ملاحظات',order.notes],['المرفقات',number.format(order.files.length)],
    ['الشعار المعتمد',order.logoIndex === null ? '' : order.files[order.logoIndex]?.name || ''],
    ['مصدر الطلب',order.source],['مرجع الحجز الموحّد',order.bookingReference || ''],['ترتيب حجز الإمساكيات',order.ramadanQueue ? window.azhaBookingNumber(order.ramadanQueue) : '']];
}

function updateSummary() {
  const request = form.elements.requestType.value !== 'purchase';
  get('fulfillmentField').hidden = request;
  const method = request ? '' : form.elements.fulfillment.value;
  rows(get('summary'),[...summary({...selection(),fulfillment:method}),...fulfillmentRows(method)]);
  drawCart();
}
get('service').onchange = changeService;
form.addEventListener('input',updateSummary);

function syncFiles() {
  const files = Array.from(get('files').files);
  get('logoField').hidden = !files.length;
  get('logo').replaceChildren(option('','بدون تحديد'),...files.map((file,index) => option(index,file.name)));
}
get('files').addEventListener('change',syncFiles);

function byName(fields, name) {
  return String(fields.get(name) ?? '').trim();
}

function openDatabase() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('azha-preview-v1',1);
    request.onupgradeneeded = () => request.result.createObjectStore('orders',{keyPath:'id'});
    request.onsuccess = () => resolve(request?.result);
    request.onerror = () => reject(request.error);
  });
}

async function database(mode, action) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve,reject) => {
      const transaction = db.transaction('orders',mode);
      const request = action(transaction.objectStore('orders'));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onabort = () => reject(transaction.error || Error('Storage unavailable'));
      transaction.onerror = () => reject(transaction.error || Error('Storage unavailable'));
    });
  } finally {
    db.close();
  }
}

const newOrderId = ()=>'AZ-' + crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();

function makeLine() {
  const item = selection();
  const specs = form.elements.specs;
  const quantity = form.elements.quoteQuantity;
  if ((specs.required && !specs.reportValidity()) || (quantity.required && !quantity.reportValidity())) return null;
  if (specs.required && !specs.value.trim()) {
    message('formError','اكتب المقاس أو المواصفات المطلوبة.');
    specs.focus();
    return null;
  }
  if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100000) return null;
  return {...item,specs:specs.required ? specs.value.trim() : '',
    id:newOrderId()};
}

function lineLabel(item) {
  const title = item.productTitle || [services[item.service],item.design].filter(Boolean).join(' · ');
  return [title,number.format(item.quantity) + ' نسخة',inkLabels[item.ink],item.specs,priceLabel(item.price)]
    .filter(Boolean).join(' · ');
}

function cartTotal(items,method = form.elements.fulfillment.value) {
  const suffix = method === 'delivery' ? ' دون خدمة التوصيل' : '';
  const known = items.filter(item=>item.price != null);
  if (!known.length) return 'الإجمالي بعد عرض السعر' + suffix + '.';
  const amount = priceLabel(known.reduce((total,item)=>total + item.price,0));
  return known.length === items.length ? 'الإجمالي: ' + amount + suffix : 'المجموع المعروف: ' + amount + suffix + '، والباقي بعرض سعر.';
}

function drawCart() {
  try { sessionStorage.setItem(cartKey,JSON.stringify(cart)); } catch {}
  get('cartCount').textContent = number.format(cart.length);
  get('cartLines').replaceChildren(...cart.map(item=>{
    const row = node('li',lineLabel(item));
    const remove = node('button','إزالة','button light');
    remove.type = 'button';
    remove.setAttribute('aria-label','إزالة ' + lineLabel(item));
    remove.onclick = () => {
      cart = cart.filter(line=>line.id!==item.id);
      drawCart();
    };
    row.append(remove);
    return row;
  }));
  get('cartTotal').textContent = cart.length ? cartTotal(cart) : 'السلة فارغة.';
}

get('addToCart').onclick = () => {
  message('formError');
  message('cartFeedback');
  if (cart.length >= cartLimit) {
    message('cartFeedback','السلة تستوعب حتى خمسة بنود. أرسلها أولًا أو أزل أحد البنود.');
    return;
  }
  const line = makeLine();
  if (!line) return;
  cart.push(line);
  drawCart();
  message('cartFeedback','أُضيف إلى السلة. تقدر تضيف بندًا ثانيًا أو تراجع السلة.');
};
drawCart();

function setManualMode(manual) {
  source = manual ? 'إدخال يدوي' : 'الموقع';
  form.elements.requestType.value = 'purchase';
  showRequestType();
  get('addToCart').hidden = manual;
  get('reviewOrder').textContent = manual ? 'مراجعة الطلب اليدوي' : 'مراجعة السلة والإرسال';
  message('cartFeedback');
}

function showRequestType() {
  const special = Boolean(requestLabels[form.elements.requestType.value]);
  get('purchaseFields').hidden = special;
  get('printDetails').hidden = special;
  get('requestReference').hidden = !special;
  form.elements.requestReference.required = special;
  updateSummary();
}

form.elements.requestType.addEventListener('change',showRequestType);
showRequestType();

form.onsubmit = event => {
  event.preventDefault();
  if (get('confirm').disabled) return;
  message('formError');
  const manual = source === 'إدخال يدوي';
  const requestLabel = requestLabels[form.elements.requestType.value];
  const requestReference = form.elements.requestReference.value.trim();
  if (requestLabel && !requestReference) {
    message('formError','اكتب رقم الطلب أو تفاصيل المراسلة.');
    form.elements.requestReference.focus();
    return;
  }
  const items = requestLabel
    ? [{id:newOrderId(),service:'print',quantity:1,design:'',ink:'',price:null,specs:requestLabel}]
    : !manual && cart.length ? cart : [makeLine()].filter(Boolean);
  if (!items.length) return;
  for (const name of requestLabel ? ['customer','whatsapp'] : ['customer','whatsapp','business','printedLocation']) {
    if (!form.elements[name].reportValidity()) return;
  }
  const fields = new FormData(form);
  const files = Array.from(get('files').files);
  if (files.length > 10 || files.reduce((sum,file) => sum + file.size,0) > 10 * 1024 * 1024) {
    message('formError','اختار حتى 10 مرفقات بحجم إجمالي لا يتجاوز 10 ميغابايت.');
    return;
  }
  if (files.some(file => !['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))) {
    message('formError','صيغة المرفق لازم تكون JPG أو PNG أو WebP أو PDF.');
    return;
  }
  const phone = byName(fields,'whatsapp').replace(/[٠-٩۰-۹]/g,digit => String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0)));
  if (phone.replace(/\D/g,'').length < 8 || phone.replace(/\D/g,'').length > 15 || !/^[+\d\s()\-]+$/.test(phone)) {
    message('formError','تحقق من رقم واتساب للتواصل.');
    return;
  }
  const customer = byName(fields,'customer');
  const business = requestLabel ? customer : byName(fields,'business');
  if (!customer || !business) {
    message('formError','أدخل اسم طالب الحجز واسم النشاط للطباعة.');
    return;
  }
  const common = {vipOptIn:fields.has('vipOptIn'),telegramConsent:fields.has('telegramConsent'),
    visitor:window.azhaVisitor,customer,whatsapp:phone,business,files,source,
    fulfillment:requestLabel ? '' : byName(fields,'fulfillment'),
    logoIndex:get('logo').value === '' ? null : Number(get('logo').value),
    printedPhones:requestLabel ? '' : byName(fields,'printedPhones'),printedAddress:requestLabel ? '' : byName(fields,'printedAddress'),
    printedLocation:requestLabel ? '' : byName(fields,'printedLocation'),notes:[requestLabel && requestLabel + ': ' + requestReference,byName(fields,'notes')].filter(Boolean).join('\n').slice(0,700)};
  if (!manual && !requestLabel && !cart.length) {
    cart = items;
    drawCart();
  }
  const orders = items.map(item=>({...item,...common}));
  pendingOrder = {orders,manual,requestLabel};
  get('reviewTitle').textContent = manual ? 'راجع الطلب اليدوي' : requestLabel || 'راجع السلة قبل الإرسال';
  const review = get('reviewCart');
  review.hidden = manual || Boolean(requestLabel);
  review.replaceChildren(...items.map(item=>node('li',lineLabel(item))));
  rows(get('details'),manual || requestLabel ? orderRows(orders[0]) : [
    ['ملخّص الأسعار',cartTotal(items,common.fulfillment)],...orderRows({...orders[0],specs:''}).slice(5)
  ]);
  message('saveError');
  get('review').showModal();
};

get('confirm').onclick = async () => {
  const button = get('confirm');
  if (!pendingOrder || button.disabled) return;
  button.disabled = true;
  message('saveError');
  const {orders,manual,requestLabel} = pendingOrder;
  if(orders.some(o=>o.productId&&!window.azhaStudio.available(o.productId))){message('saveError','انتهى العرض. احذف العنصر من السلة واختر عرضًا متاحًا.');button.disabled=false;return;}
  const createdAt = Date.now();
  const saved = orders.map(order=>({...order,createdAt,status:'قيد الانتظار'}));
  try {
    if (connection.live) {
      if (manual) await connection.saveOrder(saved[0]);
      else await connection.saveCart(saved);
    } else {
      await database('readwrite',store=>{
        for (const order of saved) {
          const existing = store.getKey(order.id);
          existing.onsuccess = () => { if (existing.result === undefined) store.add(order); };
        }
      });
    }
  } catch (error) {
    message('saveError',error.message || 'تعذّر إرسال الطلب. حاول مرة ثانية.');
    button.disabled = false;
    return;
  }
  if (saved[0].vipOptIn && !manual) window.dispatchEvent(new CustomEvent('azha-order-vip',{detail:saved[0]}));
  if (!manual && !requestLabel) {
    cart = [];
    drawCart();
  }
  window.azhaStudio?.clearSelection();
  pendingOrder = null;
  get('review').close();
  form.reset();
  syncFiles();
  setManualMode(false);
  changeService();
  const references = saved.map(order=>order.id).join('، ');
  get('copyOrder').textContent = saved.length === 1 ? 'نسخ رقم الطلب' : 'نسخ أرقام الطلبات';
  get('receiptText').textContent = (saved.length === 1 ? 'رقم الطلب ' : 'أرقام الطلبات ') + references + ' · الحالة: قيد الإنشاء';
  const copiedLines = saved.map(lineLabel);
  if (saved[0].notes) copiedLines.push('ملاحظات: ' + saved[0].notes);
  const amounts = requestLabel ? [] : [['ملخّص الأسعار',cartTotal(saved,saved[0].fulfillment)],...fulfillmentRows(saved[0].fulfillment)];
  rows(get('receiptAmounts'),amounts);
  get('receiptAmounts').hidden = !amounts.length;
  copiedLines.push(...amounts.map(([label,value])=>label + ' ' + value));
  window.azhaWhatsApp.showReceipt(references,copiedLines,connection.live);
  get('receipt').hidden = false;
  get('receipt').focus();
  button.disabled = false;
  await drawOrders();
};

for (const status of statuses) {
  get('filter').append(option(status,statusLabels[status] || status));
  get('orderStatus').append(option(status,statusLabels[status] || status));
}

function download(file) {
  const url = URL.createObjectURL(file);
  const link = node('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),15000);
}

function bookingModel(order) {
  const code=String(order.notes||'').match(/^رقم الإمساكية: ([0-9]+)(?:\n|$)/)?.[1];
  return code ? 'إمساكية رقم '+code : (order.productTitle || order.design || 'إمساكية');
}
function bookingTotal(group) {
  const known=group.filter(o=>o.price!=null&&String(o.price).trim()!==''&&Number.isFinite(Number(o.price)));
  if(!known.length)return 'عرض سعر بعد المراجعة';
  const total=priceLabel(known.reduce((a,o)=>a+Number(o.price),0));
  return known.length===group.length?total:total+' + أسعار بانتظار المراجعة';
}
function bookingGroupSummary(container,group) {
  const first=group[0];
  const pending=group.some(bookingPending);
  const accepted=group.every(bookingWorking);
  const status=pending?'بانتظار الموافقة':accepted?'قيد التجهيز — تم قبول الحجز':group.every(bookingReady)?'تم التجهيز — جاهز للتسليم':group.every(o=>o.status===first.status)?(ramadanStatusLabels[first.status]||first.status):'حالات تنفيذ متعددة';
  const header=node('p',status,'booking-group-status '+(pending?'booking-pending':accepted?'booking-accepted':''));
  header.setAttribute('role','status');
  container.prepend(header);
  const details=node('dl',undefined,'booking-group-summary');
  rows(details,[['رقم واتساب الزبون',first.whatsapp||'غير مسجل'],['إجمالي عدد النسخ',number.format(group.reduce((a,o)=>a+(Number(o.quantity)||0),0))],['إجمالي سعر الإمساكيات',bookingTotal(group)],...fulfillmentRows(first.fulfillment).filter(([label])=>label!=='الدفع'),...(first.fulfillment==='delivery'&&deliveryAddressFromNotes(first.notes)?[['عنوان التوصيل',deliveryAddressFromNotes(first.notes)]]:[])]);
  container.append(details);
  if(group.some(o=>o.bookingEditedAt)){
    const latest=group.map(o=>o.bookingEditedAt||'').sort().pop();
    container.append(node('p','✎ تم تعديل الطلبية — '+new Date(latest).toLocaleString('ar-LY'),'muted'));
    const history=node('details');history.append(node('summary','سجل التعديلات السابقة'));
    for(const o of group)for(const h of (o.bookingEditHistory||[]))history.append(node('p',bookingModel(o)+' · '+new Date(h.at).toLocaleString('ar-LY')+' · '+h.quantity+' نسخة · '+(inkLabels[h.ink]||h.ink)+' · '+priceLabel(h.price)));
    container.append(history);
  }
  if(group.every(o=>o.status==='غير مقبول'))container.append(node('p','سبب الإلغاء: '+(first.cancelReason||'لم يُسجل')+(first.cancelledAt?' · '+new Date(first.cancelledAt).toLocaleString('ar-LY'):''),'muted'));
}
function bookingWhatsApp(group,edited=false) {
  const first=group[0];
  let phone=String(first.whatsapp||'').replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660)).replace(/\D/g,'');
  if(phone.startsWith('00')) phone=phone.slice(2);
  if(/^0[0-9]{9}$/.test(phone)) phone='218'+phone.slice(1);
  if(!/^[1-9][0-9]{7,14}$/.test(phone)) return '';
  const lines=group.map(o=>bookingModel(o)+' — '+number.format(o.quantity)+' نسخة — '+(inkLabels[o.ink]||'')+' — '+priceLabel(o.price));
  const total=bookingTotal(group);
  return 'https://wa.me/'+phone+'?text='+encodeURIComponent(['مرحبًا '+(first.customer||''),'معاك شركة أزهى للدعاية والإعلان. '+(edited?'تم تعديل حجزك رقم ':'تم قبول حجزك رقم ')+window.azhaBookingNumber(first.ramadanQueue)+(edited?'، وهذه تفاصيله بعد التعديل.':'، وبدأت إجراءات التنفيذ. '),...lines,'إجمالي الإمساكيات: '+total,...fulfillmentRows(first.fulfillment).filter(([label])=>label!=='الدفع').map(([label,value])=>label+': '+value),...(first.fulfillment==='delivery'&&deliveryAddressFromNotes(first.notes)?['عنوان التوصيل: '+deliveryAddressFromNotes(first.notes)]:[]),first.fulfillment==='delivery'?'يرجى انتظار اتصال الشركة عند جاهزية طلبيتك لتنسيق الاستلام والتوصيل. يتم الاتفاق على سعر التوصيل مع مندوب التوصيل. شكرًا لثقتك بأزهى.':'يرجى انتظار اتصال الشركة عند جاهزية طلبيتك للاستلام من مقر الشركة. شكرًا لثقتك بأزهى.\nموقع المقر: https://maps.app.goo.gl/mZVHseJ5a9Wjrxi38','وسنراسلكم عند تجهيز طباعتكم.','رابط موقعنا: https://moazabosef-alt.github.io/Azhi-Advertising/'].join('\n'));
}
const bookingPending=o=>['جديد','قيد الانتظار'].includes(o.status);
const bookingWorking=o=>['مقبول','قيد التجهيز','قيد الإنجاز','بانتظار الموافقة على البروفة','معتمد للطباعة'].includes(o.status);
const bookingReady=o=>['تم الإنجاز','جاهز للتسليم'].includes(o.status);
function bookingGroupControls(container,group) {
  if(!group.length||!canAdmin('orders_update')) return;
  const pending=group.some(bookingPending);
  const href=bookingWhatsApp(group);
  const feedback=node('p','','muted');feedback.setAttribute('role','status');
  const actions=node('div',undefined,'actions');
  const fetchOrders=()=>connection.live?connection.listOrders():database('readonly',s=>s.getAll());
  const match=o=>o.service==='ready'&&(group[0].bookingReference?o.bookingReference===group[0].bookingReference:o.id===group[0].id);
  const invoiceAPI=window.azhaBookingInvoice;
  const openBookingInvoice=records=>invoiceAPI.open(records,{
    model:bookingModel,inkLabels,deliveryAddress:deliveryAddressFromNotes,
    whatsappUrl:bookingWhatsApp(records,records.some(o=>o.bookingEditedAt)),
    canAccess:()=>canAdmin('orders_update'),live:connection.live
  });
  function action(label,target,allowed,{approval=false,confirmText=''}={}){
    const b=node('button',label,'button');b.type='button';
    b.onclick=async()=>{
      if(b.disabled||!canAdmin('orders_update'))return;
      if(confirmText&&!window.confirm(confirmText))return;
      const chat=approval&&href&&!invoiceAPI?window.open('about:blank','_blank'):null;
      if(chat)chat.opener=null;
      const buttons=Array.from(actions.querySelectorAll('button'));buttons.forEach(x=>x.disabled=true);
      feedback.textContent='جارٍ حفظ حالة الحجز بالكامل…';
      try{
        const current=(await fetchOrders()).filter(match);
        if(current.length!==group.length||!current.every(allowed))throw Error('تغيرت حالة الحجز. حدّث القائمة.');
        if(!canAdmin('orders_update'))throw Error('انتهت صلاحية الجلسة.');
        if(connection.live){
          const count=await connection.adminRpc('azha_ramadan_group_stage',{p_id:current[0].id,p_stage:target});
          if(Number(count)!==current.length)throw Error('راجع عدد الموديلات بعد التحديث.');
        }else{
          await database('readwrite',store=>{for(const o of current)store.put({...o,status:target,archivedAt:target==='تم التسليم'?(o.archivedAt||new Date().toISOString()):null});});
        }
        const checked=(await fetchOrders()).filter(match);
        if(checked.length!==current.length||!checked.every(o=>o.status===target))throw Error('لم يكتمل حفظ الحالة. حدّث القائمة.');
        window.dispatchEvent(new CustomEvent('azha-booking-stage',{detail:target}));
        await drawOrders();
        window.dispatchEvent(new Event('azha-ramadan-alert-refresh'));
        if(approval){
          if(invoiceAPI){
            try{await openBookingInvoice(checked);}
            catch(e){message('dashboardError','تم قبول الحجز ونقله إلى قيد التجهيز؛ تعذّر تجهيز الفاتورة: '+e.message+' — استخدم زر الفاتورة أو رسالة القبول من قائمة قيد التجهيز.');}
            return;
          }
          const url=bookingWhatsApp(checked);
          if(!url){if(chat)chat.close();message('dashboardError','تم قبول الحجز ونقله إلى قيد التجهيز، لكن رقم واتساب غير صالح.');return;}
          try{if(chat&&!chat.closed)chat.location.href=url;else window.location.assign(url);}
          catch{message('dashboardError','تم قبول الحجز. استخدم زر فتح رسالة القبول في قائمة قيد التجهيز.');}
        }
      }catch(e){if(chat)chat.close();feedback.textContent='تعذّر حفظ الحالة أو التحقق منها: '+e.message+'؛ حدّث القائمة قبل إعادة المحاولة.';buttons.forEach(x=>x.disabled=false);}
    };
    actions.append(b);
  }
  if(pending&&group.every(o=>bookingPending(o)||['مقبول','قيد التجهيز'].includes(o.status)))
    action(invoiceAPI?'الموافقة على الحجز وتجهيز الفاتورة':'الموافقة على الحجز وفتح واتساب','قيد التجهيز',o=>bookingPending(o)||['مقبول','قيد التجهيز'].includes(o.status),{approval:true});
  else if(group.some(bookingWorking)&&group.every(o=>bookingWorking(o)||bookingReady(o)))
    action('تم التجهيز — جاهز للتسليم','جاهز للتسليم',o=>bookingWorking(o)||bookingReady(o),{confirmText:'هل انتهى تجهيز جميع موديلات هذا الحجز؟'});
  else if(group.some(bookingReady)&&group.every(o=>bookingReady(o)||o.status==='تم التسليم'))
    action('تم تسليم الطلب للزبون','تم التسليم',o=>bookingReady(o)||o.status==='تم التسليم',{confirmText:'هل تم تسليم جميع موديلات الحجز فعليًا للزبون؟'});
  if(!pending&&group.every(bookingWorking)&&href){
    const resend=node('a','فتح رسالة القبول على واتساب','button light');resend.href=href;resend.target='_blank';resend.rel='noopener noreferrer';actions.append(resend);
  }
  if(invoiceAPI&&invoiceAPI.approved(group)){
    const invoiceButton=node('button','معاينة وإرسال فاتورة الحجز','button light');
    invoiceButton.type='button';
    invoiceButton.onclick=async()=>{
      if(invoiceButton.disabled||!canAdmin('orders_update'))return;
      invoiceButton.disabled=true;feedback.textContent='جارٍ قراءة أحدث بيانات الحجز…';
      try{
        const current=(await fetchOrders()).filter(match);
        if(current.length!==group.length||!invoiceAPI.approved(current))throw Error('تغيرت حالة الحجز. حدّث القائمة أولاً.');
        if(!canAdmin('orders_update'))throw Error('انتهت صلاحية الجلسة.');
        await openBookingInvoice(current);feedback.textContent='';
      }catch(e){feedback.textContent='تعذّر تجهيز الفاتورة: '+e.message;}
      finally{invoiceButton.disabled=false;}
    };
    actions.append(invoiceButton);
  }
  if(connection.live&&canDeleteOrder()){
    const archived=group.every(o=>Boolean(o.archivedAt)||o.status==='مؤرشف');
    const terminal=group.every(o=>['غير مقبول','تم التسليم'].includes(o.status));
    const archiveAction=(label,action,promptText,reason=null)=>{const b=node('button',label,'button light');b.type='button';b.onclick=async()=>{if(!canDeleteOrder()||!window.confirm(promptText))return;b.disabled=true;try{await connection.adminRpc('azha_v47_order_archive',{p_id:group[0].id,p_action:action,p_reason:reason});if(action==='archive')window.dispatchEvent(new CustomEvent('azha-booking-stage',{detail:'مؤرشف'}));await drawOrders();window.dispatchEvent(new Event('azha-ramadan-alert-refresh'));}catch(e){feedback.textContent=e.message;b.disabled=false;}};actions.append(b);};
    if(!archived)archiveAction('حذف / نقل للأرشيف','archive','نقل الحجز بالكامل للأرشيف مع الحفاظ على حالته والمخزون؟');
    else{if(group.every(o=>!['تم التسليم','مؤرشف'].includes(o.status)))archiveAction('استرجاع من الأرشيف','restore','استرجاع الحجز إلى قائمته الأصلية؟');if(terminal)archiveAction('حذف نهائي','purge','حذف جميع موديلات الحجز ومرفقاته وسجله المالي نهائيًا؟ لا يمكن التراجع.');}
    if(group.every(o=>o.status==='غير مقبول')){const edit=node('button','تعديل سبب الإلغاء','button light');edit.type='button';edit.onclick=async()=>{const reason=window.prompt('سبب الإلغاء الجديد',group[0].cancelReason||'');if(reason===null||!reason.trim())return;edit.disabled=true;try{await connection.adminRpc('azha_v47_order_archive',{p_id:group[0].id,p_action:'reason',p_reason:reason.trim()});await drawOrders();}catch(e){feedback.textContent=e.message;edit.disabled=false;}};actions.append(edit);}
  }
  const editAllowed=group.every(o=>bookingPending(o)||bookingWorking(o));
  const cancelAllowed=group.every(o=>bookingPending(o)||bookingWorking(o)||bookingReady(o));
  if(connection.live && (editAllowed||cancelAllowed)){
    const panel=node('div',undefined,'panel');panel.hidden=true;
    function formButton(label,show){const b=node('button',label,'button light');b.type='button';b.onclick=()=>{if(!canAdmin('orders_update'))return;panel.hidden=false;panel.replaceChildren();show(panel);};actions.append(b);}
    function closeButton(){const b=node('button','رجوع دون حفظ','button light');b.type='button';b.onclick=()=>{panel.hidden=true;panel.replaceChildren();};return b;}
    function lock(on){for(const b of [...actions.querySelectorAll('button'),...panel.querySelectorAll('button')])b.disabled=on;}
    if(editAllowed)formButton('تعديل الطلبية',p=>{
      p.append(node('h3','تعديل الطلبية — نفس رقم الحجز'),node('p','غيّر الكمية أو نوع طباعة البيانات. الباقة الجديدة بسعر الكتالوج الحالي.','muted'));
      const models=window.azhaStudio?.ramadanModels()||[];
      const inputs=group.map(o=>{
        const box=node('div',undefined,'panel');box.append(node('strong',bookingModel(o)));
        const choices=(models.find(m=>m.item.id===o.productId)?.lines||[]).filter(l=>l.price!=null);
        const select=node('select');select.setAttribute('aria-label','الكمية ونوع الطباعة '+bookingModel(o));
        select.append(option('keep','الحالي: '+o.quantity+' نسخة — '+(inkLabels[o.ink]||o.ink)+' — '+priceLabel(o.price)));
        for(const l of choices)if(Number(l.quantity)!==Number(o.quantity)||l.ink!==o.ink)select.append(option(String(l.quantity)+':'+l.ink,l.quantity+' نسخة — '+(inkLabels[l.ink]||l.ink)+' — '+priceLabel(l.price)));
        box.append(select);p.append(box);return {o,select,choices};
      });
      const preview=node('p');const error=node('p','','muted');error.setAttribute('role','status');
      function values(){return inputs.map(({o,select,choices})=>{const l=choices.find(x=>String(x.quantity)+':'+x.ink===select.value);return {id:o.id,quantity:l?Number(l.quantity):Number(o.quantity),ink:l?l.ink:o.ink,previousQuantity:o.quantity,previousInk:o.ink,previousStatus:o.status,previousEditCount:o.bookingEditCount||0,previewPrice:l?l.price:o.price};});}
      function refresh(){const v=values();preview.textContent='الإجمالي المتوقع: '+bookingTotal(v.map(x=>({price:x.previewPrice})))+' · '+number.format(v.reduce((a,x)=>a+x.quantity,0))+' نسخة';}
      inputs.forEach(x=>x.select.onchange=refresh);refresh();
      const save=node('button','حفظ تعديل الطلبية','button');save.type='button';save.onclick=async()=>{
        if(save.disabled||!canAdmin('orders_update'))return;
        const v=values();if(v.every((x,i)=>x.quantity===Number(group[i].quantity)&&x.ink===group[i].ink)){error.textContent='لم يتم تغيير أي بند.';return;}
        if(!window.confirm('هل تعتمد الكميات والأسعار الجديدة؟ تأكد من أن النسخ التي تخفضها لم تُطبع عليها بيانات خاصة.'))return;
        lock(true);error.textContent='جارٍ حفظ التعديل…';
        try{await connection.adminRpc('azha_ramadan_edit',{p_id:group[0].id,p_lines:v.map(({previewPrice,...x})=>x)});await drawOrders();window.dispatchEvent(new Event('azha-ramadan-alert-refresh'));}catch(e){error.textContent='تعذر حفظ التعديل: '+e.message;lock(false);}
      };
      p.append(preview,save,closeButton(),error);
    });
    if(cancelAllowed)formButton('إلغاء الطلبية نهائيًا',p=>{
      p.append(node('h3','إلغاء الطلبية نهائيًا'),node('p','يبقى رقم الحجز وبياناته محفوظة في قائمة الطلبيات الملغاة. لا يمكن إعادة تشغيله من هذه القائمة.','muted'));
      const reason=node('textarea');reason.placeholder='سبب الإلغاء (مطلوب)';reason.maxLength=300;reason.rows=2;reason.setAttribute('aria-label','سبب الإلغاء');
      const stock=node('select');stock.setAttribute('aria-label','مصير النسخ المحجوزة');stock.append(option('','اختر مصير الكمية المحجوزة'),option('return','النسخ صالحة: إرجاع كامل الكمية للمتاح'),option('consume','النسخ غير صالحة: عدم إرجاع الكمية للمتاح'));
      const error=node('p','','muted');error.setAttribute('role','status');
      const save=node('button','تأكيد إلغاء الطلبية','button');save.type='button';save.onclick=async()=>{
        if(save.disabled||!canAdmin('orders_update'))return;
        if(!reason.value.trim()||!stock.value){error.textContent='اكتب السبب واختر مصير المخزون.';return;}
        if(!window.confirm('تأكيد إلغاء الحجز بالكامل نهائيًا؟'))return;
        lock(true);error.textContent='جارٍ إلغاء الطلبية…';
        try{await connection.adminRpc('azha_ramadan_cancel',{p_id:group[0].id,p_reason:reason.value.trim(),p_return_stock:stock.value==='return'});window.dispatchEvent(new CustomEvent('azha-booking-stage',{detail:'غير مقبول'}));await drawOrders();window.dispatchEvent(new Event('azha-ramadan-alert-refresh'));}catch(e){error.textContent='تعذر الإلغاء: '+e.message;lock(false);}
      };p.append(reason,stock,save,closeButton(),error);
    });
    if(group.some(o=>o.bookingEditedAt)&&!pending&&group.every(bookingWorking)){
      const a=node('a','فتح رسالة تعديل الطلبية على واتساب','button light');a.href=bookingWhatsApp(group,true);if(a.href&&bookingWhatsApp(group,true)){a.target='_blank';a.rel='noopener noreferrer';actions.append(a);}
    }
    container.append(actions,feedback,panel);return;
  }
  if(actions.childElementCount)container.append(actions,feedback);
}
function showOrder(order) {
  viewedOrder = order;
  window.azhaStudio?.showFinance(order);
  get('orderTitle').textContent = order.ramadanQueue
    ? 'حجز إمساكيات رقم ' + window.azhaBookingNumber(order.ramadanQueue) : 'طلب ' + order.id;
  const grouped=Boolean(order.ramadanQueue&&order.service==='ready');
  get('ramadanConfirmHelp').hidden = !grouped || !canAdmin('orders_update');
  get('ramadanConfirmHelp').textContent='لتغيير مرحلة الحجز بالكامل، استخدم الزر الموجود في بطاقة الحجز داخل القائمة. يمكنك فتح تفاصيل كل موديل هنا.';
  rows(get('orderDetails'),orderRows(order));
  get('attachments').replaceChildren(...order.files.map((file,index) => {
    const button = node('button','تنزيل ' + file.name + (index === order.logoIndex ? ' · الشعار' : ''),'button light');
    button.type = 'button';
    button.onclick = () => download(file);
    return button;
  }));
  window.azhaWhatsApp.showCustomer(order,connection.live);
  for (const item of get('orderStatus').options) {
    item.textContent = (order.ramadanQueue ? ramadanStatusLabels[item.value] : statusLabels[item.value]) || item.value;
  }
  get('orderStatus').value = order.status;
  get('orderStatus').disabled = grouped || !canAdmin('orders_update');
  get('saveStatus').hidden = grouped || !canAdmin('orders_update');
  get('deleteOrder').hidden = !canDeleteOrder() || Boolean(order.ramadanQueue);
  get('deleteOrder').textContent=order.archivedAt&&['غير مقبول','تم التسليم'].includes(order.status)?'حذف نهائي':'حذف / نقل للأرشيف';
  message('orderError');
  get('orderView').showModal();
  window.dispatchEvent(new CustomEvent("azha-order-open",{detail:order}));
}

let adminSignedIn = false;
let demoActor = null;
const canAdmin = permission => adminSignedIn && (connection.live ? connection.can(permission)
  : Boolean(demoActor?.owner || demoActor?.permissions.includes(permission) ||
    (permission === 'orders_read' && demoActor?.permissions.some(value=>['orders_update','finance_manage'].includes(value)))));

async function drawOrders() {
  if (!canAdmin('orders_read')) return;
  try {
    const all = connection.live ? await connection.listOrders() : await database('readonly',store => store.getAll());
    if (!canAdmin('orders_read')) return;
    const search = get('search').value.trim().toLowerCase();
    const status = get('filter').value;
    const selectedQueue = get('studioAdmin').querySelector('.studio-queues [aria-pressed="true"]')?.dataset.orderQueue;
    const bookings = new Map();
    const visible = all.sort((a,b) => selectedQueue === 'ramadan'
      ? (a.ramadanQueue || Infinity) - (b.ramadanQueue || Infinity)
      : b.createdAt - a.createdAt).filter(order =>
      (window.azhaStudio?.matches(order) ?? true) && (!status || order.status === status) &&
      [order.id,order.business,order.customer,order.organization,order.bookingReference,order.ramadanQueue,window.azhaBookingNumber(order.ramadanQueue)].some(value => String(value ?? '').toLowerCase().includes(search))
    );
    const matchingRefs=new Set(visible.map(o=>o.bookingReference).filter(Boolean));
    const visibleIds=new Set(visible.map(o=>o.id));
    const cards = [];
    for (const order of all.filter(o=>visibleIds.has(o.id)||(o.bookingReference&&matchingRefs.has(o.bookingReference)))) {
      const card = node('article',undefined,'panel order-row');
      const text = node('div');
      const title = order.ramadanQueue ? bookingModel(order) : (order.productTitle || services[order.service]);
      if (order.bookingReference) {
        text.append(node('strong',title + ' · ' + number.format(order.quantity) + ' نسخة · '+(inkLabels[order.ink]||'')+' · '+priceLabel(order.price)),
          node('p',ramadanStatusLabels[order.status] || order.status));
      } else {
        text.append(node('h3',order.organization || order.business),node('p',order.id + ' · ' + (statusLabels[order.status] || order.status)),
          node('p',title + ' · ' + number.format(order.quantity)));
        if (order.ramadanQueue) text.append(node('strong','حجز رقم ' + window.azhaBookingNumber(order.ramadanQueue)),node('p','صاحب الحجز: ' + order.customer));
      }
      const open = node('button','فتح الطلب','button light');
      open.type = 'button';
      open.onclick = async () => {
        open.disabled = true;
        try {
          const detail = connection.live ? {...order,files:await connection.loadFiles(order.id)} : order;
          if (canAdmin('orders_read')) showOrder(detail);
        } catch {
          message('dashboardError','تعذّر فتح الطلب أو تنزيل مرفقاته.');
        } finally {
          open.disabled = false;
        }
      };
      card.append(text,open);
      if (!order.bookingReference) {
        if(order.ramadanQueue) {bookingGroupSummary(card,[order]);bookingGroupControls(card,[order]);}
        cards.push(card);
        continue;
      }
      if (!bookings.has(order.bookingReference)) {
        const booking = node('section',undefined,'panel booking-group');
        booking.append(node('h3','حجز رقم ' + window.azhaBookingNumber(order.ramadanQueue)),
          node('p','صاحب الحجز: ' + order.customer + ' · الشركة: ' + (order.organization || order.business)));
        bookings.set(order.bookingReference,booking);
        cards.push(booking);
      }
      bookings.get(order.bookingReference).append(card);
    }
    for(const [reference,card] of bookings) {const group=all.filter(o=>o.bookingReference===reference);bookingGroupSummary(card,group);bookingGroupControls(card,group);}
    get('orders').replaceChildren(...(cards.length ? cards : [node('p','ما فيش طلبات مطابقة.','panel')]));
    message('dashboardError');
  } catch {
    if (connection.live && !connection.isAdmin()) showAdmin(false);
    message('dashboardError','تعذّر عرض الطلبات حاليًا.');
  }
}

get('saveStatus').onclick = async () => {
  const button = get('saveStatus');
  if (!viewedOrder || button.disabled || !canAdmin('orders_update') || (viewedOrder.ramadanQueue&&viewedOrder.service==='ready')) return;
  button.disabled = true;
  try {
    const updated = {...viewedOrder,status:get('orderStatus').value};
    updated.archivedAt = ['تم التسليم','مؤرشف'].includes(updated.status) ? updated.archivedAt || new Date().toISOString() : null;
    if (connection.live) await connection.saveStatus(updated.id,updated.status);
    else await database('readwrite',store => store.put(updated));
    get('orderView').close();
    await drawOrders();
    window.dispatchEvent(new Event('azha-ramadan-alert-refresh'));
  } catch {
    message('orderError','تعذّر حفظ الحالة. حاول مرة ثانية.');
  } finally {
    button.disabled = false;
  }
};
function canDeleteOrder() {
  return adminSignedIn && (connection.live ? connection.isOwner() : Boolean(demoActor?.owner));
}

get('deleteOrder').onclick = async () => {
  const button = get('deleteOrder');
  if (!viewedOrder || button.disabled || !canDeleteOrder()) return;
  const id = viewedOrder.id;
  const purge=Boolean(viewedOrder.archivedAt&&['غير مقبول','تم التسليم'].includes(viewedOrder.status));
  if(viewedOrder.ramadanQueue)return;
  if (!window.confirm(purge?'حذف الطلب ومرفقاته نهائيًا؟':'نقل الطلب للأرشيف؟')) return;
  button.disabled = true;
  try {
    if (connection.live) await connection.adminRpc('azha_v47_order_archive',{p_id:id,p_action:purge?'purge':'archive'});
    else await database('readwrite',store=>purge?store.delete(id):store.put({...viewedOrder,archivedAt:new Date().toISOString()}));
    get('orderView').close();
    viewedOrder = null;
    await drawOrders();
    window.dispatchEvent(new Event('azha-ramadan-alert-refresh'));
  } catch(error) { message('orderError',error.message); }
  finally { button.disabled = false; }
};

get('search').oninput = drawOrders;
get('filter').onchange = drawOrders;
get('az27PhoneBooking').onclick = () => {
  if (!canAdmin('orders_create') || !connection.live) return;
  window.azhaRamadan?.beginPhoneBooking();
};
get('manual').onclick = () => {
  setManualMode(true);
  jumpToOrder();
  form.elements.customer.focus({preventScroll:true});
};
function showAdmin(signedIn) {
  adminSignedIn = signedIn;
  queueMicrotask(()=>window.dispatchEvent(new CustomEvent("azha-admin-session",{detail:signedIn})));
  get('adminLogin').hidden = signedIn;
  get('adminLogout').hidden = !signedIn;
  get('dashTools').hidden = !canAdmin('orders_read');
  get('orders').hidden = !canAdmin('orders_read');
  get('adminVip').hidden = !canAdmin('vip_read') || !connection.live;
  get('manual').hidden = !canAdmin('orders_create');
  get('az27PhoneBooking').hidden = !connection.live || !canAdmin('orders_create');
  window.azhaStudio?.adminChanged(signedIn);
  get('staffPanel').hidden = !signedIn || !(connection.live ? connection.isOwner() : demoActor?.owner);
  if (!signedIn) {
    get('orders').replaceChildren();
    get('adminVipList').replaceChildren();
    get('staffList').replaceChildren();
    for (const id of ['orderView','staffDialog']) if (get(id).open) get(id).close();
    get('orderDetails').replaceChildren();
    get('attachments').replaceChildren();
    window.azhaWhatsApp.showCustomer(null,false);
    viewedOrder = null;
    setManualMode(false);
    demoActor = null;
  }
}

if (connection.live) {
  get('demoNotice').hidden = true;
  get('vipDemo').hidden = true;
  get('dashboardTitle').textContent = 'لوحة إدارة أزهى';
  get('dashboardIntro').textContent = 'سجّل الدخول لإدارة الطلبات والعضويات حسب صلاحياتك.';
  get('receiptTitle').textContent = 'تم استلام طلبك';
  get('demoReceiptAdmin').hidden = true;
  get('confirm').textContent = 'تأكيد وإرسال الطلب';
} else {
  get('adminDemo').hidden = false;
  get('dashboardIntro').textContent = 'جرّب دخول الإدارة وإضافة الموظفين والطلبات داخل هذا المتصفح.';
}
showAdmin(false);
if (connection.live) {
  connection.restoreSession().then(async restored => {
    if (!restored || !connection.isAdmin()) return;
    showAdmin(true);
    try {
      await drawOrders();
      if (!get('staffPanel').hidden) window.dispatchEvent(new Event('azha-staff-open'));
      if (!get('adminVip').hidden) await window.azhaVipAdmin.refresh();
    } catch (error) {
      console.error('تعذّر استعادة لوحة الإدارة:', error);
      showAdmin(false);
    }
  }).catch(error => { console.error('تعذّر استعادة جلسة الإدارة:',error); showAdmin(false); });
}
let failedLogins = 0;
get('adminLogin').onsubmit = async event => {
  event.preventDefault();
  const fields = new FormData(event.target);
  const button = event.target.querySelector('button');
  if (button.disabled) return;
  button.disabled = true;
  message('loginError');
  try {
    const username = byName(fields,'username');
    const password = String(fields.get('password')).replace(/[٠-٩۰-۹]/g,digit => String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0)));
    if (connection.live) await connection.signIn(username,password);
    else demoActor = await window.azhaDemoStaff.signIn(username,password);
  } catch (error) {
    failedLogins++;
    if (failedLogins === 2) {
      message('adminWarning','تنبيه أمني: تم إدخال بيانات دخول غير صحيحة مرتين.');
      if (!get('adminSecurity').open) get('adminSecurity').showModal();
    }
    message('loginError',error.message);
    return;
  } finally {
    button.disabled = false;
  }
  failedLogins = 0;
  message('adminWarning');
  event.target.reset();
  showAdmin(true);
  await drawOrders();
  if (!get('staffPanel').hidden) window.dispatchEvent(new Event('azha-staff-open'));
  if (!get('adminVip').hidden) {
    try {
      await window.azhaVipAdmin.refresh();
    } catch {
      if (!connection.isAdmin()) showAdmin(false);
      message('dashboardError','تعذّر عرض أعضاء VIP.');
    }
  }
};
get('adminLogout').onclick = () => {
  connection.signOut();
  showAdmin(false);
  message('dashboardError');
};

changeService();
drawOrders();
