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
const ramadanStatusLabels = {'جديد':'بانتظار الموافقة','قيد الانتظار':'بانتظار الموافقة','مقبول':'تم قبول الحجز','قيد الإنجاز':'قيد التنفيذ','تم الإنجاز':'تم التنفيذ','جاهز للتسليم':'جاهز للتسليم','تم التسليم':'تم التسليم','مؤرشف':'مؤرشف'};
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
    ['مصدر الطلب',order.source],['مرجع الحجز الموحّد',order.bookingReference || ''],['ترتيب حجز الإمساكيات',order.ramadanQueue ? number.format(order.ramadanQueue) : '']];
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
  const accepted=group.every(o=>o.status==='مقبول');
  const status=pending?'بانتظار الموافقة':accepted?'تم قبول الحجز':group.every(o=>o.status===first.status)?(ramadanStatusLabels[first.status]||first.status):'حالات تنفيذ متعددة';
  const header=node('p',status,'booking-group-status '+(pending?'booking-pending':accepted?'booking-accepted':''));
  header.setAttribute('role','status');
  container.prepend(header);
  const details=node('dl',undefined,'booking-group-summary');
  rows(details,[['رقم واتساب الزبون',first.whatsapp||'غير مسجل'],['إجمالي عدد النسخ',number.format(group.reduce((a,o)=>a+(Number(o.quantity)||0),0))],['إجمالي سعر الإمساكيات',bookingTotal(group)],...fulfillmentRows(first.fulfillment).filter(([label])=>label!=='الدفع'),...(first.fulfillment==='delivery'&&deliveryAddressFromNotes(first.notes)?[['عنوان التوصيل',deliveryAddressFromNotes(first.notes)]]:[])]);
  container.append(details);
}
function bookingWhatsApp(group) {
  const first=group[0];
  let phone=String(first.whatsapp||'').replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660)).replace(/\D/g,'');
  if(phone.startsWith('00')) phone=phone.slice(2);
  if(/^0[0-9]{9}$/.test(phone)) phone='218'+phone.slice(1);
  if(!/^[1-9][0-9]{7,14}$/.test(phone)) return '';
  const lines=group.map(o=>bookingModel(o)+' — '+number.format(o.quantity)+' نسخة — '+(inkLabels[o.ink]||'')+' — '+priceLabel(o.price));
  const total=bookingTotal(group);
  return 'https://wa.me/'+phone+'?text='+encodeURIComponent(['مرحبًا '+(first.customer||''),'معاك شركة أزهى للدعاية والإعلان. تم قبول حجزك رقم '+first.ramadanQueue+'، وبدأت إجراءات التنفيذ. ',...lines,'إجمالي الإمساكيات: '+total,...fulfillmentRows(first.fulfillment).filter(([label])=>label!=='الدفع').map(([label,value])=>label+': '+value),...(first.fulfillment==='delivery'&&deliveryAddressFromNotes(first.notes)?['عنوان التوصيل: '+deliveryAddressFromNotes(first.notes)]:[]),first.fulfillment==='delivery'?'يرجى انتظار اتصال الشركة عند جاهزية طلبيتك لتنسيق الاستلام والتوصيل. يتم الاتفاق على سعر التوصيل مع مندوب التوصيل. شكرًا لثقتك بأزهى.':'يرجى انتظار اتصال الشركة عند جاهزية طلبيتك للاستلام من مقر الشركة. شكرًا لثقتك بأزهى.'].join('\n'));
}
const bookingPending=o=>['جديد','قيد الانتظار'].includes(o.status);
function bookingGroupControls(container,group) {
  if(!group.length||!canAdmin('orders_update')) return;
  const pending=group.filter(bookingPending);
  const valid=group.every(o=>bookingPending(o)||o.status==='مقبول');
  const href=bookingWhatsApp(group);
  if(!pending.length && group.every(o=>o.status==='مقبول') && href){
    const resend=node('a','فتح رسالة القبول على واتساب','button light');resend.href=href;resend.target='_blank';resend.rel='noopener noreferrer';container.append(resend);return;
  }
  if(!pending.length||!valid)return;
  const approve=node('button','الموافقة على الحجز وفتح واتساب','button');approve.type='button';
  const feedback=node('p','','muted');feedback.setAttribute('role','status');
  approve.onclick=async()=>{
    if(approve.disabled||!canAdmin('orders_update'))return;
    feedback.textContent='جارٍ حفظ الموافقة على جميع موديلات الحجز…';
    // Open synchronously to avoid mobile popup blocking. No message is sent until the administrator taps Send.
    const chat=href?window.open('about:blank','_blank'):null;
    if(chat)chat.opener=null;
    approve.disabled=true;
    try{
      const fetchOrders=()=>connection.live?connection.listOrders():database('readonly',s=>s.getAll());
      const match=o=>group[0].bookingReference?o.bookingReference===group[0].bookingReference:o.id===group[0].id;
      const current=(await fetchOrders()).filter(match);
      if(!current.length||!current.every(o=>bookingPending(o)||o.status==='مقبول'))throw Error('تغيرت حالة الحجز. حدّث القائمة.');
      if(!canAdmin('orders_update'))throw Error('انتهت صلاحية الجلسة.');
      if(connection.live){
        const count=await connection.adminRpc('azha_accept_ramadan_group',{p_id:current[0].id});
        if(Number(count)!==current.length)throw Error('راجع عدد موديلات الحجز بعد التحديث.');
      }else{
        await database('readwrite',store=>{for(const o of current.filter(bookingPending))store.put({...o,status:'مقبول'});});
      }
      const checked=(await fetchOrders()).filter(match);
      if(checked.length!==current.length||!checked.every(o=>o.status==='مقبول'))throw Error('لم يكتمل قبول كل الموديلات. أعد المحاولة.');
      const url=bookingWhatsApp(checked);
      // Switch the actual admin queue before handing off to WhatsApp.
      window.dispatchEvent(new Event('azha-booking-accepted'));
      await drawOrders();
      window.dispatchEvent(new Event('azha-ramadan-alert-refresh'));
      if(!url){if(chat)chat.close();message('dashboardError','تم قبول الحجز، لكن رقم واتساب غير صالح. راجع بيانات الزبون.');return;}
      // Saving succeeded: navigation failure must not be reported as a save failure.
      try{if(chat&&!chat.closed)chat.location.href=url;else window.location.assign(url);}
      catch{message('dashboardError','تم قبول الحجز. استخدم زر فتح رسالة القبول على واتساب من قائمة الحجوزات المقبولة.');}
    }catch(e){if(chat)chat.close();feedback.textContent='لم يكتمل القبول أو التحقق: '+e.message+'؛ حدّث القائمة للتحقق من حالة الحجز قبل إعادة المحاولة.';approve.disabled=false;}
  };
  container.append(approve,feedback);
}
function showOrder(order) {
  viewedOrder = order;
  window.azhaStudio?.showFinance(order);
  get('orderTitle').textContent = order.ramadanQueue
    ? 'حجز إمساكيات رقم ' + number.format(order.ramadanQueue) : 'طلب ' + order.id;
  get('ramadanConfirmHelp').hidden = !order.ramadanQueue || !canAdmin('orders_update')
    || !['جديد','قيد الانتظار'].includes(order.status);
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
  get('orderStatus').disabled = !canAdmin('orders_update');
  get('saveStatus').hidden = !canAdmin('orders_update');
  get('deleteOrder').hidden = !canDeleteOrder() || Boolean(order.ramadanQueue && !order.archivedAt && order.status!=='مؤرشف');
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
      [order.id,order.business,order.customer,order.organization,order.bookingReference,order.ramadanQueue].some(value => String(value ?? '').toLowerCase().includes(search))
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
        if (order.ramadanQueue) text.append(node('strong','حجز رقم ' + number.format(order.ramadanQueue)),node('p','صاحب الحجز: ' + order.customer));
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
        booking.append(node('h3','حجز رقم ' + number.format(order.ramadanQueue)),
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
  if (!viewedOrder || button.disabled || !canAdmin('orders_update')) return;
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
  if (!window.confirm('حذف الطلب ' + id + ' ومرفقاته نهائيًا؟')) return;
  button.disabled = true;
  try {
    if (connection.live) await connection.adminRpc('azha_delete_order',{p_id:id});
    else await database('readwrite',store=>store.delete(id));
    get('orderView').close();
    viewedOrder = null;
    await drawOrders();
    window.dispatchEvent(new Event('azha-ramadan-alert-refresh'));
  } catch(error) { message('orderError',error.message); }
  finally { button.disabled = false; }
};

get('search').oninput = drawOrders;
get('filter').onchange = drawOrders;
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
