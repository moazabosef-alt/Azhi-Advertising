'use strict';
(() => {
  const root=document.getElementById('azhaV2'), dash=document.getElementById('dashboard'), api=window.azhaConnection;
  const fmt=new Intl.NumberFormat('ar-LY',{maximumFractionDigits:2});
  const cash=n=>fmt.format(n)+' د.ل';
  let generation=0, current='overview', records=[];
  const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
  const btn=(txt,fn)=>{const b=el('button',txt,'button light');b.type='button';b.onclick=fn;return b;};
  const owner=()=>api.live&&api.isOwner();
  const permitted=p=>canAdmin(p);
  const active=()=>adminSignedIn;
  const sections=[['overview','الرئيسية',()=>true],['orders','الطلبات والإنتاج',()=>permitted('orders_read')],['ramadan','حجوزات الإمساكيات',()=>permitted('orders_read')],['stock','مخزون الإمساكيات',()=>api.live&&permitted('catalog_manage')&&permitted('orders_read')],['ramadan_products','إدارة الإمساكيات',()=>permitted('catalog_manage')],['jobs','الأشغال والمحاسبة',owner],['reminders','تنبيهات الأشغال',owner],['quick_tasks','الأشغال المنتظرة',()=>window.azha414?.capabilities?.admin===true],['debts','إدارة الديون',()=>Boolean(window.azha414?.capabilities?.receivable_read||window.azha414?.capabilities?.payable_read)],['personal','حساباتي الشخصية',()=>window.azha414?.capabilities?.personal===true],['invoices','صناعة الفواتير',owner],['catalog','استوديو إدارة الموقع والمظهر',()=>permitted('catalog_manage')],['vip','عضويات VIP',()=>permitted('vip_read')&&api.live],['staff','الموظفون والصلاحيات',()=>owner()||(!api.live&&demoActor?.owner)],['crm','سجل الزبائن',()=>permitted('orders_read')],['finance','التقارير المالية',()=>permitted('finance_manage')],['alerts','التنبيهات',()=>permitted('alerts_manage')],['backup','تصدير البيانات',owner],['audit','سجل العمليات',owner]];
  const nav=el('nav',null,'az2-nav'), shell=el('section',null,'az2-panel'), panel=el('div',null,'az2-page-content');
  shell.append(panel);
  root.append(nav,shell);
  function table(headers,rows){const t=el('table'),h=el('thead'),tr=el('tr');headers.forEach(x=>tr.append(el('th',x)));h.append(tr);t.append(h);const body=el('tbody');for(const row of rows){const r=el('tr');row.forEach(x=>{const c=el('td');if(x instanceof Node)c.append(x);else c.textContent=x??'—';r.append(c);});body.append(r);}t.append(body);const wrap=el('div',null,'az2-table');wrap.append(t);return wrap;}
  function saveJson(data){const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download='azha-export-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  async function orders(){if(!permitted('orders_read'))return [];return api.live?api.listOrders():database('readonly',s=>s.getAll());}
  function card(label,value){const c=el('div',null,'az2-stat');c.append(el('span',label),el('strong',value));return c;}
  async function select(id,initial){
    if(!active()||!sections.some(s=>s[0]===id&&s[2]()))return;
    current=id;const token=++generation;dash.dataset.az2View=id;nav.hidden=true;shell.hidden=false;nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===id)));panel.replaceChildren();shell.replaceChildren(btn('← العودة إلى لوحة الإدارة',showMenu),el('p','تُعرض بيانات هذا القسم فقط. للانتقال إلى قسم آخر ارجع إلى القائمة الرئيسية.','az2-page-hint'),panel);
    window.dispatchEvent(new CustomEvent('azha-admin-view',{detail:id}));
    if(['orders','ramadan','stock','ramadan_products','jobs','catalog','vip','staff','alerts'].includes(id)){
      panel.append(el('h3',sections.find(s=>s[0]===id)[1]));
      const legacyBySection={
        orders:['dashTools','ramadanAlertTools','orders','dashboardError'],
        ramadan:['dashTools','ramadanAlertTools','orders','dashboardError'],
        stock:['readyStockAdmin'],
        ramadan_products:['studioAdmin'],
        catalog:['studioAdmin'],
        vip:['adminVip'],
        staff:['staffPanel'],
        jobs:[],
        alerts:[]
      };
      for(const nodeId of (legacyBySection[id]||[])){
        const node=document.getElementById(nodeId);
        if(node) panel.append(node);
      }
      // These two modules create their own real admin sections dynamically.
      if(id==='jobs'){
        const jobsRoot=dash.querySelector('.azha-business');
        if(jobsRoot) panel.append(jobsRoot);
      }
      if(id==='alerts'){
        const alertsRoot=dash.querySelector('.az2-alert-section');
        if(alertsRoot) panel.append(alertsRoot);
      }
      if(id==='stock') document.getElementById('readyStockOpen')?.focus({preventScroll:true});
      return;
    }
    if(['quick_tasks','debts','personal'].includes(id)){await window.azha414.mount(panel,id);return;}
    if(id==='reminders'){window.azhaWorkReminders.mount(panel);return;}
    if(id==='invoices'){window.azhaInvoices.mount(panel,initial);return;}
    panel.append(el('p','جاري قراءة البيانات…'));
    const valid=()=>active()&&token===generation;
    try{
      records=await orders();if(!valid())return;panel.replaceChildren(el('h3',sections.find(s=>s[0]===id)[1]));
      if(id==='overview'){
        const g=el('div',null,'az2-stats');if(permitted('orders_read'))g.append(card('إجمالي الطلبات',fmt.format(records.length)),card('تم التسليم',fmt.format(records.filter(o=>o.status==='تم التسليم').length)),card('قيد المتابعة',fmt.format(records.filter(o=>!['تم التسليم','مؤرشف','غير مقبول'].includes(o.status)).length)));if(owner()){const staff=await api.staff();if(!valid())return;g.append(card('الموظفون',fmt.format(staff.length)));}panel.append(g,btn('تحديث البيانات',()=>select(id)));return;
      }
      if(id==='crm'){
        const map=new Map();const norm=v=>{let n=String(v||'').replace(/\D/g,'');if(n.startsWith('00'))n=n.slice(2);if(/^0[0-9]{9}$/.test(n))n='218'+n.slice(1);return n;};const insert=o=>{const key=norm(o.whatsapp)||'order:'+o.id;const c=map.get(key)||{name:o.customer||o.business,phone:o.whatsapp,company:o.organization||o.company||o.business||'',orders:[]};c.orders.push(o);map.set(key,c);};for(const o of records)insert(o);if(owner()){try{const jobs=await api.adminRpc('azha_v3_read',{});if(!valid())return;for(const j of jobs.jobs.filter(j=>!j.deleted)){const paid=jobs.payments.filter(p=>!p.voided&&p.job_id===j.id).reduce((a,p)=>a+Math.round(Number(p.amount)*1000),0)/1000;insert({...j,whatsapp:j.phone,price:j.pricing_open?null:j.sale,id:'شغل خاص: '+j.id,isPrivateJob:true,paid,remaining:j.pricing_open||j.status==='cancelled'?null:Math.max(0,Number(j.sale)-paid)});}}catch(e){if(valid())panel.append(el('p','تعذّر قراءة الأشغال الخاصة: '+e.message));}}if(!valid())return;
        const input=el('input');input.type='search';input.placeholder='ابحث بالاسم أو رقم الهاتف';const result=el('div');const draw=()=>{const q=input.value.toLowerCase();result.replaceChildren(table(['الزبون','الشركة','الهاتف','عدد الطلبات والأشغال','الأرشيف'],[...map.values()].filter(c=>String(c.name+' '+c.company+' '+c.phone).toLowerCase().includes(q)).map(c=>[c.name,c.company,c.phone,fmt.format(c.orders.length),btn('عرض',()=>{const d=el('dialog',null,'az2-private');d.append(el('h3',c.name),table(['رقم الطلب','الشغل','الحالة','القيمة المسجلة','المدفوع (الأشغال الخاصة)','المتبقي (الأشغال الخاصة)'],c.orders.map(o=>[o.id,o.title||o.productTitle||o.service||'طلب',o.status,o.price==null?'غير محددة':cash(o.price),o.isPrivateJob?cash(o.paid):'—',o.remaining==null?'—':cash(o.remaining)])),btn('إغلاق',()=>d.close()));if(owner()){const remaining=c.orders.filter(o=>o.isPrivateJob&&o.status==='done'&&o.remaining!=null).reduce((a,o)=>a+Math.round(o.remaining*1000),0)/1000;d.append(el('p','مستحقات الأشغال الخاصة المسلّمة: '+cash(remaining)));d.append(btn('فتح حسابات الزبون',()=>{d.close();select('jobs');window.dispatchEvent(new CustomEvent('azha-customer-jobs-filter',{detail:c.company||c.phone||c.name}));}));d.append(btn('فواتير الشخص',()=>{d.close();select('invoices',{search:c.phone||c.name,field:c.phone?'phone':'person'});}));if(c.company)d.append(btn('فواتير الشركة',()=>{d.close();select('invoices',{search:c.company,field:'company'});}));}d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();})])));};input.oninput=draw;draw();panel.append(el('p','أرشيف مشتق من الطلبات والأشغال حسب رقم الهاتف. الأشغال الخاصة للمدير فقط؛ ليس دفتر حساب مستقلًا.'),input,result);if(owner())panel.append(btn('البحث في جميع فواتير الزبائن والشركات',()=>select('invoices',{search:input.value,field:'all'})));return;
      }
      if(id==='finance'){
        const from=el('input'),to=el('input');from.type=to.type='date';const filter=el('div',null,'az2-stats');for(const [label,i] of [['من تاريخ',from],['إلى تاريخ',to]]){const l=el('label',label);l.append(i);filter.append(l);}const output=el('div');panel.append(filter,output);
        let run=0;const calculate=async()=>{const seq=++run;output.replaceChildren(el('p','جاري قراءة الحسابات…'));let sale=0,cost=0,missing=0,failed=0;const rows=[];for(const o of records){if(!valid()||seq!==run)return;const date=new Date(o.createdAt);const day=Number.isFinite(date.getTime())?date.toISOString().slice(0,10):'';if((from.value&&day<from.value)||(to.value&&day>to.value))continue;try{const v=api.live?await api.adminRpc('azha_order_finance',{p_id:o.id}):JSON.parse(localStorage.getItem('azha-finance-v1')||'{}')[o.id];if(v?.cost==null||v?.sale==null){missing++;continue;}sale+=Number(v.sale);cost+=Number(v.cost);rows.push([o.id,cash(v.sale),cash(v.cost),cash(v.sale-v.cost)]);}catch{failed++;}}if(!valid()||seq!==run)return;const g=el('div',null,'az2-stats');g.append(card('قيمة المبيعات المسجلة',cash(sale)),card('تكاليف الطلبات',cash(cost)),card('فرق المبيعات والتكاليف',cash(sale-cost)));output.replaceChildren(g,el('p',`طلبات بلا حسابات: ${missing} | تعذر قراءتها: ${failed}. لا يمثل هذا صافي الربح المحاسبي ولا المقبوضات الفعلية.`),table(['الطلب','المبيعات','التكلفة','الفرق'],rows));};from.onchange=to.onchange=calculate;await calculate();return;
      }
      if(id==='audit'){
        const events=await api.adminRpc('azha_v2_audit',{});if(!valid())return;
        panel.append(el('p','آخر 200 عملية تغيير حالة الطلب أو حذف الطلب أو تعديل الكتالوج والموظفين. قد لا يتوفر معرّف المنفذ في عمليات الخادم.'),table(['التاريخ','العملية','المرجع','معرّف المنفذ'],events.map(a=>[new Date(a.occurred_at).toLocaleString('ar-LY'),a.action,a.target,a.actor||'الخادم'])),btn('تحديث',()=>select(id)));return;
      }
      if(id==='backup'){
        panel.append(el('p','تصدير إداري للطلبات والكتالوج والعضويات والموظفين والحسابات وسجل العمليات. لا يشمل كلمات المرور أو المرفقات أو إعدادات الخادم، ولا يُعد نسخة استعادة كاملة.'),btn('تنزيل JSON',async()=>{if(!owner()||!valid())return;if(!confirm('الملف يحتوي بيانات شخصية. احفظه في مكان آمن ولا ترفعه إلى GitHub.'))return;try{const data={version:1,exportedAt:new Date().toISOString(),orders:await api.listOrders(),catalog:await api.rpc('azha_public_catalog',{}),members:await api.members(),staff:await api.staff(),audit:await api.adminRpc('azha_v2_audit',{}),finance:[]};for(const o of data.orders){if(!owner()||!valid())return;data.finance.push({id:o.id,values:await api.adminRpc('azha_order_finance',{p_id:o.id})});}if(owner()&&valid())saveJson(data);}catch(e){if(valid())panel.append(el('p',e.message));}}));
      }
    }catch(e){if(valid())panel.replaceChildren(el('p','تعذّر تحميل البيانات: '+e.message));}
  }
  function showMenu(){
    if(!active())return;
    generation++;current='menu';delete dash.dataset.az2View;
    panel.replaceChildren();shell.hidden=true;nav.hidden=false;
    nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'));
    window.dispatchEvent(new CustomEvent('azha-admin-view',{detail:'menu'}));
  }
  let az414SessionGeneration=0;
  window.azha414Navigate=id=>{if(active())return select(id)};
  window.addEventListener('azha-admin-session',e=>{const sessionToken=++az414SessionGeneration;generation++;records=[];document.getElementById("az2Print")?.remove();root.hidden=!e.detail;nav.hidden=false;shell.hidden=true;nav.replaceChildren();panel.replaceChildren();delete dash.dataset.az2View;document.querySelectorAll('dialog.az2-private').forEach(d=>{d.close();d.remove();});if(!e.detail)return;for(const [id,label,allow] of sections){if(['quick_tasks','debts','personal'].includes(id)||!allow())continue;const b=btn(label,()=>select(id));b.dataset.view=id;nav.append(b);}showMenu();if(new URLSearchParams(location.search).get('reminders')==='1'&&owner())select('reminders');queueMicrotask(async()=>{if(!window.azha414||!active())return;await window.azha414.refreshAccess();if(sessionToken!==az414SessionGeneration||!active())return;for(const [id,label,allow] of sections){if(!allow()||nav.querySelector('[data-view="'+id+'"]'))continue;const b=btn(label,()=>select(id));b.dataset.view=id;nav.append(b);}});});
  window.addEventListener('azha-open-job-invoice',e=>{if(active()&&owner()&&e.detail){location.hash='dashboard';select('invoices',{invoice:e.detail});}});
  window.addEventListener('azha-open-work-reminders',()=>{if(active()&&owner()){location.hash='dashboard';select('reminders');}});
  window.addEventListener('azha-open-ramadan',()=>{
    if(!active()||!permitted('orders_read'))return;
    location.hash='dashboard';
    select('ramadan');
  });
  window.addEventListener('azha-order-open',e=>{const old=document.getElementById('az2Print');old?.remove();if(!permitted('orders_read'))return;const order=e.detail;const wrap=el('div',null,'actions');wrap.id='az2Print';function print(title){if(!permitted('orders_read'))return;const w=window.open('','_blank');if(!w){alert('اسمح بفتح نافذة الطباعة.');return;}const d=w.document;d.documentElement.lang='ar';d.documentElement.dir='rtl';d.title=title+' '+order.id;const style=d.createElement('style');style.textContent='body{font:16px/1.8 Arial,sans-serif;margin:35px;color:#172c45}h1{border-bottom:2px solid #172c45}dt{font-weight:bold}dd{margin:0 0 8px}img{width:80px} @media print{button{display:none}}';d.head.append(style);const logo=d.createElement('img');logo.src=new URL('icons/azha-192.png',location.href).href;d.body.append(logo);const add=(tag,t)=>{const n=d.createElement(tag);n.textContent=t;d.body.append(n);};add('h1','أزهى للدعاية والإعلان — '+title);add('p','مرجع الطلب: '+order.id);for(const [k,v] of [...summary(order),...fulfillmentRows(order.fulfillment),['الزبون',order.customer],['الهاتف',order.whatsapp]]){if(v==null||v==='')continue;add('dt',k);add('dd',String(v));}add('p','المبلغ وفق الطلب المسجل؛ لا يعد إثباتًا للسداد.');const b=d.createElement('button');b.textContent='طباعة / حفظ PDF';b.onclick=()=>w.print();d.body.append(b);w.opener=null;}
    wrap.append(btn('طباعة ملخص فاتورة',()=>print('ملخص فاتورة')),btn('طباعة عرض سعر',()=>print('عرض سعر')));document.getElementById('orderDetails').after(wrap);
  });
})();
