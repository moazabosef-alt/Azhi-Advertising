'use strict';

(() => {
  const get = id => document.getElementById(id);
  const api = window.azhaConnection;
  const panel = get('staffPanel');
  const dialog = get('staffDialog');
  const form = get('staffForm');
  const list = get('staffList');
  const labels = {
    orders_read:'عرض الطلبات',orders_update:'تعديل حالة الطلب',
    orders_create:'إدخال طلب',vip_read:'عرض أعضاء VIP',catalog_manage:'إدارة المحتوى',finance_manage:'إدارة الحسابات',alerts_manage:'إدارة التنبيهات'
  };
  const storageKey = 'azha-staff-demo-v1';
  let editing = null;
  let demoStaff = [];
  try { demoStaff = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch {}

  function error(id,text='') {
    const area = get(id);
    area.hidden = !text;
    area.textContent = text;
  }

  function element(tag,text) {
    const item = document.createElement(tag);
    item.textContent = text;
    return item;
  }

  function action(text,handler) {
    const button = element('button',text);
    button.type = 'button';
    button.className = 'button light';
    button.onclick = handler;
    return button;
  }

  async function demoPinHash(username,pin) {
    const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(username + ':' + pin));
    return Array.from(new Uint8Array(bytes),byte => byte.toString(16).padStart(2,'0')).join('');
  }

  if (!api.live) window.azhaDemoStaff = {async signIn(username,pin) {
    const normalized = username.normalize('NFC').trim().toLowerCase();
    if ((!normalized || normalized === 'demo') && pin === '246810') return {owner:true,permissions:[]};
    const record = demoStaff.find(item => item.username === normalized && item.active);
    if (record && record.pinHash === await demoPinHash(normalized,pin)) {
      return {owner:false,permissions:record.permissions};
    }
    throw Error('اسم الدخول أو الرقم السري غير صحيح، أو الحساب غير مفعّل.');
  }};

  async function change(data) {
    if (api.live) return api.changeStaff(data);
    if (data.action === 'create') {
      const normalized = data.username.normalize('NFC').trim().toLowerCase();
      if (normalized === 'demo' || demoStaff.some(record => record.username === normalized)) throw Error('اسم المستخدم مستخدم.');
      demoStaff.push({user_id:crypto.randomUUID(),name:data.name,username:normalized,active:true,permissions:data.permissions,
        pinHash:await demoPinHash(normalized,data.pin)});
    } else if (data.action === 'update') {
      demoStaff = demoStaff.map(record => record.user_id === data.id
        ? {...record,active:data.active,permissions:data.permissions} : record);
    } else {
      demoStaff = demoStaff.filter(record => record.user_id !== data.id);
    }
    localStorage.setItem(storageKey,JSON.stringify(demoStaff));
  }

  function open(record=null) {
    editing = record;
    form.reset();
    error('staffFormError');
    get('staffTitle').textContent = record ? 'تعديل الموظف' : 'إضافة موظف';
    get('staffPin').hidden = Boolean(record);
    get('staffActive').hidden = !record;
    form.elements.pin.required = !record;
    form.elements.name.readOnly = Boolean(record);
    form.elements.username.readOnly = Boolean(record);
    if (record) {
      form.elements.name.value = record.name;
      form.elements.username.value = record.username;
      form.elements.active.checked = record.active;
      form.querySelectorAll('[name="permission"]').forEach(input => {
        input.checked = record.permissions.includes(input.value);
      });
    }
    dialog.showModal();
  }

  async function draw() {
    error('staffError');
    try {
      const records = api.live ? await api.staff() : demoStaff;
      if (panel.hidden) return;
      list.replaceChildren(...records.map(record => {
        const card = element('article','');
        card.className = 'staff-entry';
        const tools = element('div','');
        tools.className = 'actions';
        tools.append(action('تعديل الصلاحيات',() => open(record)),action('حذف الموظف',async () => {
          if (!window.confirm('هل تريد حذف حساب ' + record.name + '؟')) return;
          try { await change({action:'delete',id:record.user_id}); await draw(); }
          catch (failure) { error('staffError',failure.message); }
        }));
        card.append(element('strong',record.name + ' · ' + record.username),
          element('p',record.active ? 'الحساب مفعّل' : 'الحساب موقوف'),
          element('p',record.permissions.map(value => labels[value]).join('، ') || 'بلا صلاحيات'),tools);
        return card;
      }));
      if (!records.length) list.append(element('p','ما فيش موظفين مضافين حاليًا.'));
    } catch (failure) {
      error('staffError',failure.message);
    }
  }

  get('staffAdd').onclick = () => open();
  window.addEventListener('azha-staff-open',draw);
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    if (button.disabled) return;
    const fields = new FormData(form);
    const name = String(fields.get('name')).trim();
    const username = String(fields.get('username')).normalize('NFC').trim();
    if (name.length < 2 || !/^[\p{L}\p{N}_.-]{2,32}$/u.test(username)) {
      error('staffFormError','اكتب اسمًا صالحًا واسم مستخدم بدون مسافات.');
      return;
    }
    button.disabled = true;
    error('staffFormError');
    const permissions = fields.getAll('permission');
    try {
      await change(editing
        ? {action:'update',id:editing.user_id,active:fields.has('active'),permissions}
        : {action:'create',name,username,pin:String(fields.get('pin')).replace(/[٠-٩۰-۹]/g,digit => String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0))),permissions});
      form.reset();
      dialog.close();
      await draw();
    } catch (failure) {
      error('staffFormError',failure.message);
    } finally {
      button.disabled = false;
    }
  };
})();
