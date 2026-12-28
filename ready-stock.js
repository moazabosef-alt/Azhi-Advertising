'use strict';

(() => {
  const api = window.azhaConnection;
  const byId = id => document.getElementById(id);
  const panel = byId('readyStockAdmin');
  const dialog = byId('readyStockDialog');
  const message = byId('readyStockMessage');
  const list = byId('readyStockList');
  const modelSelect=byId('readyStockModel');
  let cachedDesigns=[];
  function renderModels(id){list.replaceChildren(...cachedDesigns.filter(d=>!id||d.id===id).map(d=>designCard(d,id)));}
  modelSelect.onchange=()=>renderModels(modelSelect.value);
  const number = new Intl.NumberFormat('ar-LY');
  let generation = 0;
  const batchAttempts = new Map();
  const dateTime = new Intl.DateTimeFormat('ar-LY',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Tripoli'});

  function element(tag, text = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function canView() {
    return api.live && canAdmin('catalog_manage') && canAdmin('orders_read');
  }

  function field(form, label, type, value) {
    const wrapper = element('label', label);
    const input = element('input');
    input.type = type;
    input.value = value ?? '';
    input.required = true;
    wrapper.append(input);
    form.append(wrapper);
    return input;
  }

  function ordersTable(orders, state) {
    const records = orders.filter(order => order.state === state);
    const group = element('section');
    group.append(element('h4', state === 'reserved' ? 'الطلبات المحجوزة' : 'الطلبات المسلّمة'));
    if (!records.length) {
      group.append(element('p', 'لا توجد طلبات في هذه القائمة.'));
      return group;
    }
    const wrapper = element('div');
    wrapper.className = 'ready-stock-table';
    const table = element('table');
    const header = table.createTHead().insertRow();
    for (const title of ['رقم الحجز أو الطلب', 'الكمية', 'اسم العمل أو الشركة', 'اسم الزبون', 'رقم التواصل']) {
      const cell = element('th', title);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = table.createTBody();
    for (const order of records) {
      const row = body.insertRow();
      const values = [order.reference ? window.azhaBookingNumber(order.reference) : order.order_id, number.format(order.quantity), order.business, order.customer, order.phone];
      for (const value of values) row.insertCell().textContent = value || '—';
    }
    wrapper.append(table);
    group.append(wrapper);
    return group;
  }

  function batchForm(design) {
    const form = element('form');
    form.className = 'ready-stock-fields ready-stock-batches';
    const quantity = field(form, 'كمية الدفعة المطبوعة الجديدة', 'number', '');
    quantity.min = 1;
    quantity.max = 100000000;
    const add = element('button', 'إضافة دفعة');
    add.type = 'submit';
    add.className = 'button';
    form.append(add);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!canView()) return;
      const request = generation;
      const amount = Number(quantity.value);
      const previous = batchAttempts.get(design.id);
      const attempt = previous?.amount === amount ? previous : {amount,id:crypto.randomUUID()};
      batchAttempts.set(design.id, attempt);
      add.disabled = true;
      message.textContent = 'جاري إضافة الدفعة…';
      try {
        await api.adminRpc('azha_receive_ready_stock', {
          p_product_id: design.id, p_quantity: amount, p_batch_id: attempt.id
        });
        batchAttempts.delete(design.id);
        quantity.value = '';
        window.dispatchEvent(new Event('azha-ready-stock-changed'));
        if (request === generation) await load(design.id, 'أُضيفت ' + number.format(amount) + ' قطعة للمخزون.');
      } catch (error) {
        if (request === generation) message.textContent = error.message;
      } finally {
        add.disabled = false;
      }
    });
    return form;
  }

  function batchHistory(batches) {
    const history = element('details');
    history.className = 'ready-stock-batches';
    const list = element('ul');
    for (const batch of batches) {
      list.append(element('li', number.format(batch.quantity) + ' قطعة · ' + dateTime.format(new Date(batch.createdAt))));
    }
    history.append(element('summary', 'آخر الدفعات المضافة'), list);
    return history;
  }

  function designCard(design, selectedId) {
    const card = element('details');
    card.className = 'ready-stock-card';
    card.open = design.id === selectedId;
    card.append(element('summary', design.code ? design.code + ' · ' + design.title : design.title));
    const available = design.total === null ? 'أدخل المخزون أولًا' :
      number.format(design.total - design.reserved - design.delivered);
    const total = design.total === null ? 'غير محدد' : number.format(design.total);
    card.append(element('p', 'الإجمالي ' + total + ' | المحجوز ' + number.format(design.reserved) +
      ' | المسلّم ' + number.format(design.delivered) + ' | المتاح ' + available));

    if (design.active && design.total !== null && design.total - design.reserved - design.delivered <= 500) {
      const warning=element('p', 'تنبيه المخزون: المتاح 500 نسخة أو أقل. راجع الكمية قبل إعادة الطباعة.');
      warning.className='error';card.append(warning);
    }
    if (design.active) {
      const form = element('form');
      form.className = 'ready-stock-fields';
      const code = field(form, 'رقم الإمساكية', 'text', design.code);
      code.maxLength = 40;
      const quantity = field(form, 'إجمالي المخزون المسجّل', 'number', design.total);
      quantity.min = 0;
      quantity.max = 100000000;
      const save = element('button', 'حفظ المخزون');
      save.type = 'submit';
      save.className = 'button';
      form.append(save);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!canView()) return;
        const request = generation;
        save.disabled = true;
        message.textContent = 'جاري حفظ المخزون…';
        try {
          await api.adminRpc('azha_set_ready_stock', {
            p_product_id: design.id, p_code: code.value.trim(), p_total: Number(quantity.value)
          });
          window.dispatchEvent(new Event('azha-ready-stock-changed'));
          if (request === generation) await load(design.id, 'تم حفظ المخزون.');
        } catch (error) {
          if (request === generation) message.textContent = error.message;
        } finally {
          save.disabled = false;
        }
      });
      if (design.total === null) card.append(form);
      else {
        const adjustment = element('details');
        adjustment.append(element('summary','تعديل الرقم أو تصحيح الإجمالي'),form);
        card.append(batchForm(design),adjustment);
      }
    }
    if (design.batches?.length) card.append(batchHistory(design.batches));
    card.append(ordersTable(design.orders, 'reserved'), ordersTable(design.orders, 'delivered'));
    return card;
  }

  async function load(selectedId, success = '') {
    const request = ++generation;
    message.textContent = 'جاري قراءة المخزون…';
    try {
      const designs = await api.adminRpc('azha_ready_stock_report', {});
      if (request !== generation || !canView()) return;
      cachedDesigns=designs.slice().sort((a,b)=>String(a.code||'').localeCompare(String(b.code||''),undefined,{numeric:true}));
      modelSelect.replaceChildren(new Option('جميع الموديلات',''),...cachedDesigns.map(d=>new Option((d.code?'إمساكية رقم '+d.code+' — ':'')+d.title,d.id)));
      modelSelect.value=selectedId||'';renderModels(modelSelect.value);
      message.textContent = designs.length ? success :
        'أضف إمساكية جاهزة كمنتج في إدارة المتجر، ثم ارجع إلى شاشة المخزون.';
    } catch (error) {
      if (request === generation) message.textContent = error.message;
    }
  }

  byId('readyStockOpen').onclick = () => {
    if (!canView()) return;
    dialog.showModal();
    load();
  };
  byId('readyStockClose').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    generation++;cachedDesigns=[];modelSelect.replaceChildren(new Option('جميع الموديلات',''));
    list.replaceChildren();
    message.textContent = '';
  });
  window.addEventListener('azha-admin-session', () => {
    panel.hidden = !canView();
    if (panel.hidden) {
      batchAttempts.clear();
      if (dialog.open) dialog.close();
    }
  });
})();
