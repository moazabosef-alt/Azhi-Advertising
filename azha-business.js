'use strict';
(()=>{
 const api=window.azhaConnection, dash=document.getElementById('dashboard');
 const root=document.createElement('section');root.className='panel azha-business';root.hidden=true;document.getElementById('azhaV2').after(root);
 const e=(tag,t)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;return n};
 const b=(t,fn)=>{const n=e('button',t);n.type='button';n.className='button light';n.onclick=async()=>{n.disabled=true;try{await fn()}catch(err){alert(err.message)}finally{n.disabled=false}};return n};
 const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Tripoli',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const cash=n=>Number(n).toFixed(3)+' د.ل';const sum=(a,f)=>a.reduce((s,x)=>s+Number(f(x)),0);
 const statuses={new:'جديد',working:'قيد العمل',ready:'جاهز',done:'تم التسليم',hold:'مؤجل',cancelled:'ملغى'};
 let data,gen=0,month='',filter='active',query='';
 const allowed=()=>api.live&&api.isOwner();
 const write=(table,obj,id)=>api.businessWrite(table,obj,id);
 async function load(){const g=++gen;if(!allowed())return;const d=await api.adminRpc('azha_v3_read',{});if(g!==gen||!allowed())return;data=d;draw()}
 function field(f,label,key,type,val,options){const l=e('label',label),n=e(options?'select':type==='textarea'?'textarea':'input');n.name=key;if(options){for(const [k,v] of Object.entries(options))n.add(new Option(v,k))}else if(type!=='textarea')n.type=type;if(type==='number'){n.min='0';n.step='0.001'}n.value=val??'';l.append(n);f.append(l);return n}
 function modal(title,fill,save){const d=e('dialog');d.className='azha-business-dialog';const f=e('form');d.append(e('h3',title),f);fill(f);const ok=e('button','حفظ');ok.className='button';ok.type='submit';f.append(ok,b('إلغاء',()=>d.close()));f.onsubmit=async ev=>{ev.preventDefault();ok.disabled=true;try{if(!allowed())throw Error('انتهت الجلسة');await save(f.elements);d.close();await load()}catch(err){alert(err.message)}finally{ok.disabled=false}};d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal()}
 function jobPrice(quantity, amount, mode) {
   const thousandths = Math.round(amount * 1000);
   const total = mode === 'unit' ? thousandths * quantity : thousandths;
   if (!Number.isSafeInteger(quantity) || quantity < 1 || !Number.isSafeInteger(total) || amount < 0) {
     throw Error('راجع الكمية والمبالغ المدخلة.');
   }
   return {total:total / 1000, unit:mode === 'unit' ? thousandths / 1000 : total / 1000 / quantity};
 }
 function jobPriceField(form, key, title, unitLabel, initial, refresh) {
   const mode = field(form,'طريقة إدخال ' + title,key + '_mode','text','total',{
     total:'المبلغ الإجمالي',
     unit:'مبلغ القطعة الواحدة'
   });
   const amount = field(form,'إجمالي ' + title,key,'number',initial ?? '');
   const label = amount.parentNode.firstChild;
   const result = e('p');
   result.setAttribute('aria-live','polite');
   form.append(result);
   const entered = {total:amount.value,unit:''};
   let previous = mode.value;
   mode.addEventListener('change', () => {
     entered[previous] = amount.value;
     previous = mode.value;
     amount.value = entered[previous];
     label.data = mode.value === 'unit' ? unitLabel : 'إجمالي ' + title;
     refresh();
   });
   amount.addEventListener('input',refresh);
   return {mode,amount,result,title,unitLabel};
 }
 function duplicate(j){const {id,job_date,due_date,delivered_date,status,archived,deleted,...copy}=j;job({...copy,job_date:day(),due_date:null,delivered_date:null,status:'new'});}
 function printJob(j,invoice=false){if(!allowed())return;const w=window.open('','_blank');if(!w){alert('اسمح بفتح نافذة الطباعة.');return;}w.opener=null;const d=w.document;d.documentElement.dir='rtl';const add=(tag,t)=>{const x=d.createElement(tag);x.textContent=t;d.body.append(x);};add('h1','أزهى للدعاية والإعلان — '+(invoice?'ملخص فاتورة':'أمر تشغيل داخلي'));for(const [k,v] of [['المرجع',j.id],['الشغل',j.title],['الزبون',j.customer],['الشركة',j.company],['الهاتف',j.phone],['الكمية',j.quantity],['موعد التسليم',j.due_date]])add('p',k+': '+(v??'—'));if(invoice){add('p','البيع '+cash(j.sale)+' | المدفوع '+cash(paid(j))+' | المتبقي '+cash(j.sale-paid(j)));add('p','ملخص حساب الشغل وليس إيصال سداد.');}else add('p','مواصفات التنفيذ: __________________');const b=d.createElement('button');b.textContent='طباعة / حفظ PDF';b.onclick=()=>w.print();d.body.append(b);}
 function job(j = {}) {
   modal(j.id ? 'تعديل الشغل' : 'إضافة شغل', f => {
     field(f,'اسم الشغل','title','text',j.title).required = true;
     for (const [key,label] of [['customer','اسم الزبون'],['company','اسم الشركة'],['phone','الهاتف'],['category','نوع الشغل']]) {
       field(f,label,key,'text',j[key]);
     }
     const quantity = field(f,'الكمية (عدد القطع)','quantity','number',j.quantity ?? 1);
     quantity.min = '1';
     quantity.step = '1';
     quantity.required = true;
     const inputs = [];
     const difference = e('p');
     difference.setAttribute('aria-live','polite');
     const refresh = () => {
       const count = quantity.valueAsNumber;
       const totals = inputs.map(({mode,amount,result,title,unitLabel}) => {
         const perUnit = mode.value === 'unit';
         const outputLabel = perUnit ? 'إجمالي ' + title : unitLabel;
         result.textContent = outputLabel + ' —';
         if (!quantity.validity.valid || !amount.validity.valid || amount.value === '') return null;
         try {
           const value = jobPrice(count,amount.valueAsNumber,mode.value);
           const output = perUnit ? value.total : value.unit;
           const approx = !perUnit && Math.abs(output - Number(output.toFixed(3))) > 1e-10;
           result.textContent = outputLabel + ' ' + (approx ? '≈ ' : '') + cash(output);
           return value.total;
         } catch (error) {
           result.textContent = error.message;
           return null;
         }
       });
       difference.textContent = 'فرق البيع والتكلفة ' + (totals.includes(null) ? '—' : cash(totals[1] - totals[0]));
     };
     inputs.push(jobPriceField(f,'cost','التكلفة','تكلفة القطعة الواحدة',j.cost,refresh));
     inputs.push(jobPriceField(f,'sale','البيع','سعر بيع القطعة الواحدة',j.sale,refresh));
     f.append(difference);
     quantity.addEventListener('input',refresh);
     refresh();
     field(f,'الحالة','status','text',j.status ?? 'new',statuses);
     field(f,'تاريخ الطلب','job_date','date',j.job_date ?? day()).required = true;
     field(f,'موعد التسليم','due_date','date',j.due_date);
     field(f,'تاريخ التسليم الفعلي','delivered_date','date',j.delivered_date);
     field(f,'ملاحظات','notes','textarea',j.notes);
   }, async fields => {
     const o = {};
     for (const key of ['title','customer','company','phone','category','status','job_date','notes']) o[key] = fields[key].value;
     o.quantity = fields.quantity.valueAsNumber;
     for (const key of ['cost','sale']) {
       o[key] = jobPrice(o.quantity,fields[key].valueAsNumber || 0,fields[key + '_mode'].value).total;
     }
     for (const key of ['due_date','delivered_date']) o[key] = fields[key].value || null;
     if (o.status === 'done' && !o.delivered_date) o.delivered_date = day();
     if (o.status !== 'done') o.delivered_date = null;
     await write('jobs',o,j.id);
   });
 }
 function payment(j){modal('إضافة عربون / دفعة',f=>{field(f,'المبلغ','amount','number','').required=true;field(f,'التاريخ','paid_date','date',day()).required=true;field(f,'ملاحظات','notes','text','')},async f=>write('payments',{job_id:j.id,amount:Number(f.amount.value),paid_date:f.paid_date.value,notes:f.notes.value}))}
 function expense(x={}){modal('مصروف / مشتريات',f=>{field(f,'البيان','title','text',x.title).required=true;field(f,'المبلغ','amount','number',x.amount).required=true;field(f,'التاريخ','expense_date','date',x.expense_date??day()).required=true;field(f,'النوع','kind','text',x.kind??'overhead',{overhead:'مصروف عام (يخصم من الربح)',direct_purchase:'شراء خامات (لا يخصم ثانية من تكلفة الشغل)'});field(f,'ملاحظات','notes','textarea',x.notes)},async f=>write('expenses',{title:f.title.value,amount:Number(f.amount.value),expense_date:f.expense_date.value,kind:f.kind.value,notes:f.notes.value},x.id))}
 const paid=j=>sum(data.payments.filter(p=>p.job_id===j.id&&!p.voided),p=>p.amount);
 function csv(rows){const esc=x=>'"'+String(x??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';const u=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(esc).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=e('a');a.href=u;a.download='azha-'+(month||'all')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 function draw(){if(!allowed()||!data)return;root.hidden=false;root.replaceChildren(e('h2','إدارة الأشغال الخاصة'));const tools=e('div');tools.className='actions';tools.append(b('إضافة شغل',()=>job()),b('تسجيل مصروف',()=>expense()),b('تحديث',load));root.append(tools);const m=e('input');m.type='month';m.value=month;m.onchange=()=>{month=m.value;draw()};const label=e('label','شهر التقرير (فارغ = كل الفترات)');label.append(m);root.append(label);const inPeriod=d=>!month||String(d||'').startsWith(month);const live=data.jobs.filter(j=>!j.deleted&&j.status!=='cancelled');const done=live.filter(j=>j.status==='done'&&inPeriod(j.delivered_date));const ex=data.expenses.filter(x=>!x.voided&&inPeriod(x.expense_date));const revenue=sum(done,j=>j.sale),cost=sum(done,j=>j.cost),over=sum(ex.filter(x=>x.kind==='overhead'),x=>x.amount),purchases=sum(ex.filter(x=>x.kind==='direct_purchase'),x=>x.amount),receipts=sum(data.payments.filter(p=>!p.voided&&inPeriod(p.paid_date)&&live.some(j=>j.id===p.job_id)),p=>p.amount);const stats=e('div');stats.className='az2-stats';const metrics=[['مبيعات مسلّمة',revenue],['تكلفة المسلّم',cost],['مصروفات عامة',over],['مشتريات خامات',purchases],['صافي تقديري',revenue-cost-over],['مقبوضات',receipts],['مستحقات كل الأشغال',sum(live,j=>Math.max(0,j.sale-paid(j)))]];for(const [k,v] of metrics){const n=e('div');n.className='az2-stat';n.append(e('span',k),e('strong',cash(v)));stats.append(n)}root.append(stats,e('p','الربح حسب تاريخ التسليم، والمصروفات العامة حسب تاريخ الدفع. مشتريات الخامات لا تخصم مرتين؛ أدخل تكلفة الخامات المستهلكة في تكلفة الشغل.'));
 window.azhaFinanceTools?.mount(root,data);
 const ranking=e('details');ranking.append(e('summary','الأشغال الأكثر ربحًا (قبل المصروفات العامة)'));for(const j of [...done].sort((a,b)=>(b.sale-b.cost)-(a.sale-a.cost)).slice(0,20))ranking.append(e('p',j.title+' — '+cash(j.sale-j.cost)));if(!done.length)ranking.append(e('p','لا توجد أشغال مسلّمة في الفترة المختارة.'));root.append(ranking);
 root.append(b('تصدير CSV للتقرير',()=>csv([['البيان','القيمة'],...metrics,['الأشغال المسلّمة'],['الاسم','التاريخ','التكلفة','البيع','المدفوع'],...done.map(j=>[j.title,j.delivered_date,j.cost,j.sale,paid(j)]),['المصروفات'],...ex.map(x=>[x.title,x.expense_date,x.kind,x.amount])])));
 const sel=e('select');for(const [k,v] of Object.entries({active:'الأشغال الحالية',archived:'الأرشيف',deleted:'سلة المحذوفات'}))sel.add(new Option(v,k));sel.value=filter;sel.onchange=()=>{filter=sel.value;draw()};const search=e('input');search.placeholder='بحث باسم الشغل أو الزبون';search.value=query;search.onchange=()=>{query=search.value;draw()};root.append(sel,search);
 for(const j of data.jobs.filter(j=>(filter==='deleted'?j.deleted:!j.deleted&&(filter==='archived'?j.archived:!j.archived))&&[j.title,j.customer,j.company,j.phone].join(' ').includes(query))){const c=e('article');c.className='panel';c.append(e('h3',j.title+' — '+statuses[j.status]),e('p',j.customer+' | '+(j.company||'')+' | '+j.phone+' | '+j.job_date),e('p',`التكلفة ${cash(j.cost)} | البيع ${cash(j.sale)} | المدفوع ${cash(paid(j))} | المتبقي ${cash(j.sale-paid(j))} | فرق البيع والتكلفة ${cash(j.sale-j.cost)}`));const a=e('div');a.className='actions';const change=async o=>{await write('jobs',o,j.id);await load()};if(j.deleted)a.append(b('استرجاع',()=>change({deleted:false})));else{a.append(b('تعديل',()=>job(j)),b('إضافة دفعة',()=>payment(j)),b('إعادة طلب الشغل',()=>duplicate(j)),b('طباعة أمر تشغيل',()=>printJob(j)),b('طباعة ملخص فاتورة',()=>printJob(j,true)),b(j.archived?'إلغاء الأرشفة':'أرشفة',()=>change({archived:!j.archived})),b('حذف',()=>{if(confirm('نقل إلى سلة المحذوفات؟'))return change({deleted:true})}));for(const p of data.payments.filter(p=>p.job_id===j.id&&!p.voided)){const row=e('p',p.paid_date+' — '+cash(p.amount)+' ');row.append(b('إلغاء الدفعة',async()=>{if(confirm('إلغاء هذه الدفعة؟')){await write('payments',{voided:true},p.id);await load()}}));c.append(row)}}c.append(a);root.append(c)}
 root.append(e('h3','المصروفات والمشتريات'));for(const x of ex){const c=e('div');c.className='panel';c.append(e('p',x.title+' — '+cash(x.amount)+' — '+x.expense_date),b('تعديل',()=>expense(x)),b('إلغاء',async()=>{if(confirm('إلغاء المصروف؟')){await write('expenses',{voided:true},x.id);await load()}}));root.append(c)} }
 window.addEventListener('azha-admin-session',ev=>{gen++;data=null;root.hidden=true;root.replaceChildren();document.querySelectorAll('.azha-business-dialog').forEach(d=>d.remove());if(ev.detail&&allowed()){root.hidden=false;root.append(b('فتح إدارة الأشغال الخاصة',load))}});
})();
