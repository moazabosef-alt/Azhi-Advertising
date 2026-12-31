'use strict';
(() => {
const api = window.azhaConnection, $ = id => document.getElementById(id);
const CACHE = 'azha-program-orders-v1';
const SITE = new URL('./', location.href).href;
const CHANNEL = {website:'🌐 الموقع', messenger:'💬 ماسنجر', whatsapp:'🟢 واتساب'};
const STAGES = [
  ['new','جديد',['جديد','قيد الانتظار']],
  ['working','قيد التجهيز',['مقبول','قيد التجهيز','قيد الإنجاز','بانتظار الموافقة على البروفة','معتمد للطباعة']],
  ['ready','جاهز',['جاهز للتسليم','تم الإنجاز']],
  ['done','تم التسليم',['تم التسليم']]
];
let orders = [], filter = 'open', offline = false;

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, run, cls) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = async () => { b.disabled = true; try { await run(); } catch (e) { say(e.message); } b.disabled = false; }; return b; };
const say = text => { $('status').textContent = text || ''; };
const stageOf = status => (STAGES.find(s => s[2].includes(status)) || ['other', status || '—']);

function groups() {
  const map = new Map();
  for (const o of orders) {
    const key = o.bookingReference || o.id;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(o);
  }
  return [...map.values()].sort((a, b) => a[0].createdAt - b[0].createdAt);
}

function waLink(number, text) {
  let n = String(number || '').replace(/\D/g, '').replace(/^00/, '');
  if (n.startsWith('0')) n = '218' + n.slice(1);
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text);
}
function link(text, href) { const a = el('a', text, 'btn'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }

async function setStage(group, status) {
  for (const o of group) await api.saveStatus(o.id, status);
  await load();
}

async function showFiles(order, box) {
  const files = await api.loadFiles(order.id);
  box.replaceChildren();
  if (!files.length) box.append(el('p', 'بدون مرفقات'));
  files.forEach((file, i) => {
    const href = URL.createObjectURL(file);
    const a = el('a', null, 'file'); a.href = href; a.download = file.name;
    if (file.type.startsWith('image/')) { const img = el('img'); img.src = href; img.alt = ''; a.append(img); }
    a.append(el('span', (i === order.logoIndex ? 'الشعار: ' : '') + file.name));
    box.append(a);
  });
}

function card(group, counts) {
  const o = group[0], stage = stageOf(o.status), box = el('article');
  const head = el('div', null, 'head');
  head.append(el('b', o.ramadanQueue ? '#' + o.ramadanQueue + ' · ' + (o.organization || o.business || o.customer) : 'طلب · ' + (o.customer || '')), el('span', stage[1], 'stage ' + stage[0]));
  box.append(head);
  const manual = o.source === 'إدخال يدوي' && !o.channel;
  box.append(el('div', 'من: ' + (manual ? '✍ إدخال يدوي' : CHANNEL[o.channel] || CHANNEL.website), 'source'));
  box.append(el('small', new Date(o.createdAt).toLocaleString('ar-LY')));
  if (counts.get(o.whatsapp) > 1) box.append(el('div', '⚠ هذا الرقم عنده ' + counts.get(o.whatsapp) + ' حجوزات', 'warn'));
  const details = el('details');
  details.append(el('summary', 'كل البيانات'));
  const row = (k, v) => { if (v) { const p = el('p'); p.append(el('b', k + ': '), document.createTextNode(v)); details.append(p); } };
  row('الزبون', o.customer); row('الشركة', o.organization); row('الهاتف', o.personalPhone); row('واتساب', o.whatsapp);
  for (const x of group) row('الصنف', [x.productTitle || x.specs, x.quantity, x.ink === 'color' ? 'ألوان' : x.ink === 'black' ? 'أسود' : '', x.price != null ? x.price + ' د.ل' : 'عرض سعر'].filter(Boolean).join(' · '));
  row('النص المطبوع', o.business); row('هواتف الطباعة', o.printedPhones); row('العنوان المطبوع', o.printedAddress);
  row('الاستلام', o.fulfillment === 'delivery' ? 'توصيل' : o.fulfillment === 'pickup' ? 'من المقر' : ''); row('ملاحظات', o.notes);
  if (!offline) { const files = el('div'); files.append(button('عرض اللوجو والمرفقات', () => showFiles(o, files))); details.append(files); }
  box.append(details);
  const actions = el('div', null, 'actions');
  const number = o.ramadanQueue ? ' رقم ' + o.ramadanQueue : '';
  if (!offline && api.can('orders_update')) {
    if (stage[0] === 'new') actions.append(button('✔ موافقة', () => setStage(group, 'قيد التجهيز'), 'main'));
    if (stage[0] === 'working') actions.append(button('جاهز', () => setStage(group, 'جاهز للتسليم'), 'main'));
    if (stage[0] === 'ready') actions.append(button('تم التسليم', () => setStage(group, 'تم التسليم'), 'main'));
  }
  if (stage[0] === 'working') actions.append(link('أبلغ الزبون', waLink(o.whatsapp, 'أزهى للدعاية والإعلان: تم قبول طلبكم' + number + '، وسنراسلكم عند تجهيز طباعتكم.\n' + SITE)));
  if (stage[0] === 'ready') actions.append(link('أبلغه إنه جاهز', waLink(o.whatsapp, 'أزهى للدعاية والإعلان: طلبكم' + number + ' جاهز.\n' + SITE)));
  box.append(actions);
  return box;
}

function render() {
  const all = groups(), counts = new Map();
  for (const g of all) counts.set(g[0].whatsapp, (counts.get(g[0].whatsapp) || 0) + 1);
  const chips = [['open', 'الحالية'], ...STAGES.map(s => [s[0], s[1]]), ['all', 'الكل']];
  $('filters').replaceChildren(...chips.map(([id, name]) => {
    const n = all.filter(g => match(g, id)).length;
    return button(name + ' (' + n + ')', () => { filter = id; render(); }, filter === id ? 'on' : '');
  }));
  const q = $('search').value.trim().toLowerCase();
  const shown = all.filter(g => match(g, filter) && (!q || [g[0].ramadanQueue, g[0].customer, g[0].organization, g[0].business, g[0].whatsapp, g[0].personalPhone].join(' ').toLowerCase().includes(q)));
  $('list').replaceChildren(...shown.map(g => card(g, counts)));
  if (!shown.length) $('list').append(el('p', 'ما فيش طلبات هنا.', 'hint'));
}
function match(group, id) {
  const s = stageOf(group[0].status)[0];
  return id === 'all' || (id === 'open' ? ['new', 'working', 'ready'].includes(s) : s === id);
}

async function load() {
  try {
    orders = await api.listOrders(); offline = false; say('');
    try { localStorage.setItem(CACHE, JSON.stringify({at: Date.now(), orders})); } catch (_) {}
  } catch (e) {
    if (!showCached()) throw e;
  }
  render();
}
function showCached() {
  let saved; try { saved = JSON.parse(localStorage.getItem(CACHE)); } catch (_) {}
  if (!saved) return false;
  orders = saved.orders; offline = true;
  say('بدون اتصال: هذي آخر نسخة محفوظة (' + new Date(saved.at).toLocaleString('ar-LY') + ')');
  $('login').hidden = true; $('app').hidden = false; $('logout').hidden = false;
  render();
  return true;
}

function replyForm(r) {
  const form = el('form', null, 'reply');
  const field = (label, name, value, tag, max) => { const l = el('label', label), input = el(tag); input.name = name; input.value = value || ''; input.maxLength = max; l.append(input); form.append(l); return input; };
  field('العنوان', 'title', r.title, 'input', 40).required = true;
  field('الكلمات', 'keywords', r.keywords, 'input', 300);
  field('الرد', 'reply', r.reply, 'textarea', 1500).required = true;
  const save = el('button', 'حفظ', 'main');
  form.append(save);
  if (r.id) form.append(button('حذف', async () => { if (confirm('تحذف هذا الرد؟')) { await api.botReplies('DELETE', undefined, r.id); await loadReplies(); } }));
  form.onsubmit = async event => {
    event.preventDefault(); save.disabled = true;
    try {
      const data = {title: form.elements.title.value.trim(), keywords: form.elements.keywords.value.trim(), reply: form.elements.reply.value.trim()};
      if (!r.id) data.position = 100;
      await api.botReplies(r.id ? 'PATCH' : 'POST', data, r.id);
      await loadReplies(); say('تم الحفظ.');
    } catch (e) { say(e.message); }
    save.disabled = false;
  };
  return form;
}
async function loadReplies() { $('replies').replaceChildren(...(await api.botReplies()).map(replyForm)); }

async function enter() {
  $('login').hidden = true; $('app').hidden = false; $('logout').hidden = false;
  await load();
}
document.querySelector('nav').onclick = async event => {
  const tab = event.target.dataset.tab; if (!tab) return;
  for (const b of event.currentTarget.children) b.classList.toggle('on', b.dataset.tab === tab);
  $('orders').hidden = tab !== 'orders'; $('bot').hidden = tab !== 'bot';
  if (tab === 'bot') await loadReplies().catch(e => say(e.message));
};
$('addReply').onclick = () => $('replies').append(replyForm({}));
$('search').oninput = render;
$('login').onsubmit = async event => {
  event.preventDefault(); say('جاري الدخول…');
  const f = event.target.elements;
  try { await api.signIn(f.username.value.trim(), f.password.value); f.password.value = ''; await enter(); }
  catch (e) { say(e.message); }
};
$('logout').onclick = () => { api.signOut(); try { localStorage.removeItem(CACHE); } catch (_) {} location.reload(); };

let prompt;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; $('install').hidden = false; });
$('install').onclick = () => prompt && prompt.prompt();
addEventListener('online', async () => { if (await api.restoreSession()) enter(); else { $('app').hidden = true; $('login').hidden = false; say('رجع الاتصال. سجّل دخولك.'); } });
setInterval(() => { if (!document.hidden && !offline && api.isAdmin() && !document.querySelector('details[open]')) load().catch(() => {}); }, 60000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

(async () => {
  if (!navigator.onLine && showCached()) return;
  if (await api.restoreSession().catch(() => false)) await enter().catch(e => say(e.message));
  else $('login').hidden = false;
})();
})();
