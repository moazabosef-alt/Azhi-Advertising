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
const readyPrices = {100:{black:45,color:65},500:{black:200,color:300}};
const quantities = {ready:[100,200,300,500],offset:[1000,2000,3000]};
const statuses = ['جديد','قيد التجهيز','بانتظار الموافقة على البروفة','معتمد للطباعة','جاهز للتسليم','تم التسليم','قيد الانتظار','مقبول','غير مقبول','قيد الإنجاز','تم الإنجاز','مؤرشف'];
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

function priceFor(service, quantity, ink) {
  return service === 'ready' ? readyPrices[quantity]?.[ink] ?? null : null;
}

function priceLabel(price) {
  return price === null ? 'عرض سعر بعد المراجعة' : number.format(price) + ' د.ل';
}

function artwork(design) {
  const art = node('div',undefined,'sample ' + design.theme);
  art.append(node('span','☾','crescent'),node('strong','رمضان كريم'),node('small','إمساكية ' + design.id));
  return art;
}

function jumpToOrder() {
  location.hash = 'order';
  get('order').scrollIntoView();
}

function chooseService(service) {
  get('service').value = service;
  changeService();
}

function chooseDesign(id) {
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
  form.elements.specs.required = !usePreset;
  const select = get('quantity');
  const before = Number(select.value);
  select.replaceChildren(...(quantities[service] || []).map(value => option(value,number.format(value) + ' نسخة')));
  if (quantities[service]?.includes(before)) select.value = before;
  updateSummary();
}

function selection() {
  if (window.azhaStudio?.selection) return window.azhaStudio.selection;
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
    ['الإجمالي',priceLabel(order.price)]
  ];
}

function orderRows(order) {
  return [...summary(order),['الزبون',order.customer],['واتساب التواصل',order.whatsapp],
    ['النص المطبوع',order.business],['الهواتف المطبوعة',order.printedPhones],
    ['العنوان المطبوع',order.printedAddress],['رابط الموقع المطبوع',order.printedLocation],['المواصفات',order.specs],
    ['ملاحظات',order.notes],['المرفقات',number.format(order.files.length)],
    ['الشعار المعتمد',order.logoIndex === null ? '' : order.files[order.logoIndex]?.name || ''],
    ['مصدر الطلب',order.source]];
}

function updateSummary() {
  rows(get('summary'),summary(selection()));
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
    id:'AZ-' + crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase()};
}

function lineLabel(item) {
  const title = item.productTitle || [services[item.service],item.design].filter(Boolean).join(' · ');
  return [title,number.format(item.quantity) + ' نسخة',inkLabels[item.ink],item.specs,priceLabel(item.price)]
    .filter(Boolean).join(' · ');
}

function cartTotal(items) {
  const known = items.filter(item=>item.price != null);
  if (!known.length) return 'الإجمالي بعد عرض السعر.';
  const amount = priceLabel(known.reduce((total,item)=>total + item.price,0));
  return known.length === items.length ? 'الإجمالي: ' + amount : 'المجموع المعروف: ' + amount + '، والباقي بعرض سعر.';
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
  get('addToCart').hidden = manual;
  get('reviewOrder').textContent = manual ? 'مراجعة الطلب اليدوي' : 'مراجعة السلة والإرسال';
  message('cartFeedback');
}

form.onsubmit = event => {
  event.preventDefault();
  if (get('confirm').disabled) return;
  message('formError');
  const manual = source === 'إدخال يدوي';
  const items = !manual && cart.length ? cart : [makeLine()].filter(Boolean);
  if (!items.length) return;
  for (const name of ['customer','whatsapp','business','printedLocation']) {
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
  const phone = byName(fields,'whatsapp').replace(/[٠-٩۰-۹]/g,digit => String(digit.charCodeAt(0) % 16));
  if (phone.replace(/\D/g,'').length < 8 || phone.replace(/\D/g,'').length > 15 || !/^[+\d\s()\-]+$/.test(phone)) {
    message('formError','تحقق من رقم واتساب للتواصل.');
    return;
  }
  const customer = byName(fields,'customer');
  const business = byName(fields,'business');
  if (!customer || !business) {
    message('formError','أدخل اسم طالب الحجز واسم النشاط للطباعة.');
    return;
  }
  const common = {vipOptIn:fields.has('vipOptIn'),telegramConsent:fields.has('telegramConsent'),
    visitor:window.azhaVisitor,customer,whatsapp:phone,business,files,source,
    logoIndex:get('logo').value === '' ? null : Number(get('logo').value),
    printedPhones:byName(fields,'printedPhones'),printedAddress:byName(fields,'printedAddress'),
    printedLocation:byName(fields,'printedLocation'),notes:byName(fields,'notes')};
  if (!manual && !cart.length) {
    cart = items;
    drawCart();
  }
  const orders = items.map(item=>({...item,...common}));
  pendingOrder = {orders,manual};
  get('reviewTitle').textContent = manual ? 'راجع الطلب اليدوي' : 'راجع السلة قبل الإرسال';
  const review = get('reviewCart');
  review.hidden = manual;
  review.replaceChildren(...items.map(item=>node('li',lineLabel(item))));
  rows(get('details'),manual ? orderRows(orders[0]) : [
    ['ملخّص الأسعار',cartTotal(items)],...orderRows({...orders[0],specs:''}).slice(5)
  ]);
  message('saveError');
  get('review').showModal();
};

get('confirm').onclick = async () => {
  const button = get('confirm');
  if (!pendingOrder || button.disabled) return;
  button.disabled = true;
  message('saveError');
  const {orders,manual} = pendingOrder;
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
  if (!manual) {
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
  get('receiptText').textContent = (saved.length === 1 ? 'رقم الطلب ' : 'أرقام الطلبات ') + references + ' · الحالة: قيد الانتظار';
  window.azhaWhatsApp.showReceipt(references,connection.live);
  get('receipt').hidden = false;
  get('receipt').focus();
  button.disabled = false;
  await drawOrders();
};

for (const status of statuses) {
  get('filter').append(option(status));
  get('orderStatus').append(option(status));
}

function download(file) {
  const url = URL.createObjectURL(file);
  const link = node('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),15000);
}

function showOrder(order) {
  viewedOrder = order;
  window.azhaStudio?.showFinance(order);
  get('orderTitle').textContent = 'طلب ' + order.id;
  rows(get('orderDetails'),orderRows(order));
  get('attachments').replaceChildren(...order.files.map((file,index) => {
    const button = node('button','تنزيل ' + file.name + (index === order.logoIndex ? ' · الشعار' : ''),'button light');
    button.type = 'button';
    button.onclick = () => download(file);
    return button;
  }));
  window.azhaWhatsApp.showCustomer(order,connection.live);
  get('orderStatus').value = order.status;
  get('orderStatus').disabled = !canAdmin('orders_update');
  get('saveStatus').hidden = !canAdmin('orders_update');
  message('orderError');
  get('orderView').showModal();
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
    const cards = all.sort((a,b) => b.createdAt - a.createdAt).filter(order =>
      (window.azhaStudio?.matches(order) ?? true) && (!status || order.status === status) &&
      [order.id,order.business,order.customer].some(value => value.toLowerCase().includes(search))
    ).map(order => {
      const card = node('article',undefined,'panel order-row');
      const text = node('div');
      text.append(node('h3',order.business),node('p',order.id + ' · ' + order.status),
        node('p',(order.productTitle || services[order.service]) + ' · ' + number.format(order.quantity)));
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
      return card;
    });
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
  } catch {
    message('orderError','تعذّر حفظ الحالة. حاول مرة ثانية.');
  } finally {
    button.disabled = false;
  }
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
    const password = String(fields.get('password')).replace(/[٠-٩۰-۹]/g,digit => String(digit.charCodeAt(0) % 16));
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
      const members = await connection.members();
      if (canAdmin('vip_read')) get('adminVipList').replaceChildren(...(members.length
        ? members.map(member => node('p',member.name + ' · ' + member.phone + (member.liked ? ' · ♥ أعجب بالموقع' : '')))
        : [node('p','ما فيش أعضاء مسجّلين حتى الآن.')]));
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

let seenIntro = false;
try { seenIntro = Boolean(sessionStorage.getItem('azha-intro')); } catch {}
if (!seenIntro && !location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  get('intro').hidden = false;
  const hideIntro = () => {
    get('intro').hidden = true;
    try { sessionStorage.setItem('azha-intro','1'); } catch {}
  };
  get('skipIntro').onclick = hideIntro;
  setTimeout(hideIntro,1900);
}
