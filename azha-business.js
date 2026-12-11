'use strict';
(()=>{
 const api=window.azhaConnection, dash=document.getElementById('dashboard');
 const root=document.createElement('section');root.className='panel azha-business';root.hidden=true;document.getElementById('azhaV2').after(root);
 const e=(tag,t)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;return n};
 const b=(t,fn)=>{const n=e('button',t);n.type='button';n.className='button light';n.onclick=async()=>{n.disabled=true;try{await fn()}catch(err){alert(err.message)}finally{n.disabled=false}};return n};
 const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Tripoli',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const cash=n=>Number(n).toFixed(3)+' د.ل';const sum=(a,f)=>a.reduce((s,x)=>s+Math.round(Number(f(x)||0)*1000),0)/1000;
 const statuses={new:'جديد',working:'قيد العمل',ready:'جاهز',done:'تم التسليم',hold:'مؤجل',cancelled:'ملغى'};
 let data,gen=0,month='',filter='open',query='';
 const allowed=()=>api.live&&api.isOwner();
 const write=(table,obj,id)=>api.businessWrite(table,obj,id);
 async function load(){const g=++gen;if(!allowed())return;const d=await api.adminRpc('azha_v3_read',{});if(g!==gen||!allowed())return;data=d;draw()}
 function field(f,label,key,type,val,options){const l=e('label',label),n=e(options?'select':type==='textarea'?'textarea':'input');n.name=key;if(options){for(const [k,v] of Object.entries(options))n.add(new Option(v,k))}else if(type!=='textarea')n.type=type;if(type==='number'){n.min='0';n.step='0.001'}n.value=val??'';l.append(n);f.append(l);return n}
 function modal(title,fill,save,saveLabel='حفظ'){const d=e('dialog');d.className='azha-business-dialog';const f=e('form');d.append(e('h3',title),f);fill(f);const ok=e('button',saveLabel);ok.className='button';ok.type='submit';f.append(ok,b('إلغاء',()=>d.close()));f.onsubmit=async ev=>{ev.preventDefault();ok.disabled=true;try{if(!allowed())throw Error('انتهت الجلسة');await save(f.elements);d.close();await load()}catch(err){alert(err.message)}finally{ok.disabled=false}};d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal()}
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
 function duplicate(j){if(j.cost_items!=null){const {id,pricing_revision,...copy}=j;return openJob({...copy,pricing_open:true,job_date:day(),due_date:null,cost_items:j.cost_items.map(x=>({...x,date:day(),sale_mills:null}))});}const {id,job_date,due_date,delivered_date,status,archived,deleted,...copy}=j;job({...copy,job_date:day(),due_date:null,delivered_date:null,status:'new'});}
 function printJob(j,invoice=false){if(!allowed())return;const w=window.open('','_blank');if(!w){alert('اسمح بفتح نافذة الطباعة.');return;}w.opener=null;const d=w.document;d.documentElement.dir='rtl';const add=(tag,t)=>{const x=d.createElement(tag);x.textContent=t;d.body.append(x);};add('h1','أزهى للدعاية والإعلان — '+(invoice?'ملخص فاتورة':'أمر تشغيل داخلي'));for(const [k,v] of [['المرجع',j.id],['الشغل',j.title],['الزبون',j.customer],['الشركة',j.company],['الهاتف',j.phone],['الكمية',j.quantity],['موعد التسليم',j.due_date]])add('p',k+': '+(v??'—'));if(invoice){add('p','البيع '+cash(j.sale)+' | المدفوع '+cash(paid(j))+' | المتبقي '+cash(j.sale-paid(j)));add('p','ملخص حساب الشغل وليس إيصال سداد.');}else add('p','مواصفات التنفيذ: __________________');const b=d.createElement('button');b.textContent='طباعة / حفظ PDF';b.onclick=()=>w.print();d.body.append(b);}
 function job(j = {}) {
   if(j.cost_items!=null)return openJob(j);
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
       difference.textContent = totals.includes(null) ? 'أكمل المبالغ لعرض الحساب' : 'إجمالي التكلفة / رأس المال الموظف: '+cash(totals[0]+totals[1])+' | إجمالي البيع: '+cash(totals[2])+' | مجمل الربح: '+cash(totals[2]-totals[0]-totals[1]);
     };
     if(j.id&&j.materials_cost==null)f.append(e('p','التكلفة القديمة محفوظة كاملة في خانة التنفيذ؛ وزّعها بين الخامات والتنفيذ إذا كانت تفاصيلها معروفة.'));
     inputs.push(jobPriceField(f,'materials_cost','الخامات المستهلكة','خامات القطعة الواحدة',j.materials_cost??0,refresh));
     inputs.push(jobPriceField(f,'other_cost','التنفيذ والمصاريف المباشرة','تنفيذ القطعة الواحدة',Math.round((Number(j.cost||0)-Number(j.materials_cost||0))*1000)/1000,refresh));
     inputs.push(jobPriceField(f,'sale','البيع','سعر بيع القطعة الواحدة',j.sale??0,refresh));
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
     for (const key of ['materials_cost','other_cost','sale']) {
       o[key] = jobPrice(o.quantity,fields[key].valueAsNumber || 0,fields[key + '_mode'].value).total;
     }
     o.cost=Math.round((o.materials_cost+o.other_cost)*1000)/1000;delete o.other_cost;
     if(j.id&&j.materials_cost==null&&o.materials_cost===0&&o.cost===Number(j.cost))o.materials_cost=null;
     for (const key of ['due_date','delivered_date']) o[key] = fields[key].value || null;
     if (o.status === 'done' && !o.delivered_date) o.delivered_date = day();
     if (o.status !== 'done') o.delivered_date = null;
     await write('jobs',o,j.id);
   });
 }
 function openJob(j={}){
   if(j.id&&(j.status==='done'||j.status==='cancelled'||j.archived||j.deleted)){alert('هذا الشغل مؤرشف أو منتهٍ؛ يمكن مراجعة بنوده من البطاقة.');return;}
   let rows=[],finalize=false;
   const title=j.id?'تعديل بنود الشغل':'إضافة شغل مفتوح — السعر غير محدد';
   modal(title,f=>{
     field(f,'اسم الشغل','title','text',j.title).required=true;
     for(const [key,label] of [['customer','اسم الشخص'],['company','اسم الشركة']])field(f,label,key,'text',j[key]);
     const more=e('details');more.append(e('summary','تفاصيل إضافية للشغل (اختياري)'));f.append(more);
     field(more,'الهاتف','phone','text',j.phone);field(more,'نوع الشغل','category','text',j.category);
     const qty=field(more,'كمية الشغل العامة','quantity','number',j.quantity??1);qty.min='1';qty.step='1';qty.required=true;
     field(more,'تاريخ بدء الشغل','job_date','date',j.job_date??day()).required=true;
     field(more,'موعد التسليم','due_date','date',j.due_date);
     field(more,'ملاحظات','notes','textarea',j.notes);
     f.append(e('h3','بنود التكلفة والبيع'),e('p','سجل كل عملية شراء أو تنفيذ كبند مستقل. اترك البيع فارغًا حتى تحدد السعر. احفظ البنود بعد كل إضافة.'));
     const list=e('div'),tot=e('p');tot.setAttribute('aria-live','polite');f.append(list,tot);
     function rowData(r,strict=false){
       const q=r.q.valueAsNumber,c=r.cost.valueAsNumber,v=r.sale.value===''?null:r.sale.valueAsNumber;
       if(!r.desc.value.trim()||!Number.isSafeInteger(q)||q<1||q>999999||!Number.isFinite(c)||c<0||!r.cost.validity.valid||!r.sale.validity.valid||(v!==null&&(!Number.isFinite(v)||v<0))||!r.date.value){if(strict)throw Error('راجع اسم البند والكمية والتكلفة والسعر والتاريخ.');return null;}
       return {description:r.desc.value.trim(),quantity:q,kind:r.kind.value,date:r.date.value,cost_mode:r.cm.value,sale_mode:r.sm.value,cost_mills:Math.round(c*1000),sale_mills:v===null?null:Math.round(v*1000)};
     }
     function refresh(){let c=0,v=0,pending=0,valid=true;for(const [i,r] of rows.entries()){r.heading.textContent='البند رقم '+(i+1);const x=rowData(r);if(!x){r.out.textContent='أكمل اسم البند والكمية والتكلفة';valid=false;continue;}const ct=x.cost_mills*(x.cost_mode==='unit'?x.quantity:1),st=x.sale_mills===null?null:x.sale_mills*(x.sale_mode==='unit'?x.quantity:1);c+=ct;if(st===null)pending++;else v+=st;r.out.textContent='تكلفة البند: '+cash(ct/1000)+' | تكلفة القطعة: '+cash(ct/1000/x.quantity)+' | البيع: '+(st===null?'لم يحدد':cash(st/1000)+' | الربح: '+cash((st-ct)/1000));}tot.replaceChildren(e('strong','إجمالي التكلفة: '+cash(c/1000)),e('p','إجمالي البيع المدخل: '+(rows.length&&pending===rows.length?'لم يحدد':cash(v/1000))+' | غير مسعرة: '+pending),e('p',valid&&rows.length&&!pending?'مجمل الربح: '+cash((v-c)/1000):'الربح النهائي غير محدد'));if(!valid)tot.append(e('p','الإجماليات تشمل البنود المكتملة فقط.'));}
     // Preserve the last edited amount in its original unit/total mode.
     // Derived per-piece values are rounded for display only, never for storage.
     function pairedPrice(card,r,key,initialMode,mills,required,unitLabel,totalLabel){
       const mode={value:initialMode==='unit'?'unit':'total'};
       const unit=field(card,unitLabel,'item_'+key+'_unit','number',mode.value==='unit'&&mills!=null?Number(mills)/1000:'');
       const total=field(card,totalLabel,'item_'+key+'_total','number',mode.value==='total'&&mills!=null?Number(mills)/1000:'');
       const hint=e('small');card.append(hint);
       for(const input of [unit,total]){input.max='999999999.999';input.placeholder=required?'أدخل أحد المبلغين':'اتركه فارغًا للتسعير لاحقًا';input.inputMode='decimal';}
       function sync(){
         const src=mode.value==='unit'?unit:total,dst=src===unit?total:unit;
         r[key]=src;r[key==='cost'?'cm':'sm']=mode;
         src.required=required;dst.required=false;
         src.setCustomValidity('');dst.setCustomValidity('');
         const q=r.q.valueAsNumber,n=src.valueAsNumber;
         hint.textContent='أساس الحساب: '+(mode.value==='unit'?'سعر القطعة':'الإجمالي');
         if(src.value===''||!Number.isFinite(n)||n<0||!src.validity.valid||!Number.isSafeInteger(q)||q<1||q>999999){dst.value='';return;}
         const m=Math.round(n*1000),t=mode.value==='unit'?m*q:m;
         if(!Number.isSafeInteger(t)||t>999999999999){src.setCustomValidity('إجمالي البند أكبر من الحد المسموح.');dst.value='';return;}
         dst.value=(mode.value==='unit'?t/1000:m/q/1000).toFixed(3);
         if(mode.value==='total'&&m%q!==0)hint.textContent+=' — سعر القطعة تقريبي؛ الإجمالي محفوظ بدقة.';
       }
       for(const [input,value] of [[unit,'unit'],[total,'total']])input.addEventListener('input',()=>{mode.value=value;sync()});
       sync();return {sync};
     }
     function add(x={}){if(rows.length>=100){alert('الحد الأقصى 100 بند.');return;}const card=e('div');card.className='panel';const r={card,heading:e('h4')};card.append(r.heading);r.desc=field(card,'اسم البند / وصف الشغل','item_description','text',x.description);r.desc.placeholder='مثلاً طباعة فينيل';r.desc.required=true;r.desc.maxLength=220;r.q=field(card,'الكمية / عدد القطع','item_quantity','number',x.quantity??1);r.q.min='1';r.q.max='999999';r.q.step='1';r.q.required=true;const costPair=pairedPrice(card,r,'cost',x.cost_mode??'total',x.cost_mills,true,'تكلفة القطعة الواحدة (د.ل)','إجمالي تكلفة البند (د.ل)');const salePair=pairedPrice(card,r,'sale',x.sale_mode??'total',x.sale_mills,false,'سعر بيع القطعة (اختياري)','إجمالي سعر البيع (اختياري)');r.q.addEventListener('input',()=>{costPair.sync();salePair.sync()});r.q.addEventListener('change',()=>{costPair.sync();salePair.sync()});const more=e('details');more.append(e('summary','تاريخ البند ونوع التكلفة'));card.append(more);r.date=field(more,'تاريخ البند','item_date','date',x.date??day());r.date.required=true;r.kind=field(more,'نوع التكلفة','item_kind','text',x.kind??'materials',{materials:'خامات / مشتريات',execution:'تنفيذ / مصاريف مباشرة'});r.out=e('p');r.out.setAttribute('aria-live','polite');card.append(r.out,b('حذف البند',()=>{if(confirm('حذف هذا البند من الشغل؟')){rows=rows.filter(a=>a!==r);card.remove();refresh();}}));rows.push(r);list.append(card);card.addEventListener('input',refresh);card.addEventListener('change',refresh);refresh();return r;}
     for(const x of j.cost_items??[])add(x);
     if(!j.id&&!rows.length)add();
     const addBtn=b('+ إضافة بند آخر',()=>{const r=add();r?.desc.focus()});f.insertBefore(addBtn,tot);
     const ready=e('button','اعتماد الأسعار وإنهاء الشغل — جاهز للتسليم');ready.type='button';ready.className='button';ready.onclick=()=>{if(!rows.length||rows.some(r=>!rowData(r)||r.sale.value==='')){alert('أكمل تكلفة وسعر بيع كل بند قبل الاعتماد.');return;}if(!f.reportValidity())return;if(confirm('هل انتهى التنفيذ ووافق الزبون على الأسعار؟')){finalize=true;f.requestSubmit();}};f.append(ready);
     f.addEventListener('submit',ev=>{if(!finalize&&j.id&&!j.pricing_open)finalize=true;},true);
     refresh();
     f._getCostItems=()=>rows.map(r=>rowData(r,true));
   },async fields=>{
     const form=fields.title.form;const d={};for(const k of ['title','customer','company','phone','category','job_date','due_date','notes'])d[k]=fields[k].value;d.quantity=fields.quantity.valueAsNumber;d.cost_items=form._getCostItems();
     const done=finalize||Boolean(j.id&&!j.pricing_open);if(done&&(!d.cost_items.length||d.cost_items.some(x=>x.sale_mills===null))){finalize=false;throw Error('أدخل سعر بيع جميع البنود أولًا.');}
     try{await api.adminRpc('azha_v48_save_open_job',{p_id:j.id??null,p_revision:j.pricing_revision??null,p_data:d,p_finalize:done});filter=done?'ready':'open';query='';}finally{finalize=false;}
   },j.id&&!j.pricing_open?'حفظ الأسعار والتعديلات':'حفظ الشغل المفتوح');
 }
 function payment(j,p={}){modal(p.id?'تعديل دفعة':'إضافة عربون / دفعة',f=>{field(f,'المبلغ','amount','number',p.amount??'').required=true;field(f,'التاريخ','paid_date','date',p.paid_date??day()).required=true;field(f,'ملاحظات','notes','text',p.notes??'')},async f=>write('payments',{job_id:j.id,amount:Number(f.amount.value),paid_date:f.paid_date.value,notes:f.notes.value},p.id))}
 function expense(x={}){modal('مصروف / مشتريات',f=>{field(f,'البيان','title','text',x.title).required=true;field(f,'المبلغ','amount','number',x.amount).required=true;field(f,'التاريخ','expense_date','date',x.expense_date??day()).required=true;field(f,'النوع','kind','text',x.kind??'overhead',{overhead:'مصروف عام (يخصم من الربح)',direct_purchase:'شراء خامات (لا يخصم ثانية من تكلفة الشغل)'});field(f,'ملاحظات','notes','textarea',x.notes)},async f=>write('expenses',{title:f.title.value,amount:Number(f.amount.value),expense_date:f.expense_date.value,kind:f.kind.value,notes:f.notes.value},x.id))}
 const paid=j=>sum(data.payments.filter(p=>p.job_id===j.id&&!p.voided),p=>p.amount);
 function csv(rows){const esc=x=>'"'+String(x??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';const u=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(esc).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=e('a');a.href=u;a.download='azha-'+(month||'all')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 async function purge(kind,id){if(!confirm('حذف نهائي لا يمكن التراجع عنه؟ تأكد من حفظ نسخة احتياطية.'))return;await api.adminRpc('azha_v47_finance_purge',{p_kind:kind,p_id:id});await load();}
 function statsBlock(title,metrics){root.append(e('h3',title));const stats=e('div');stats.className='az2-stats';for(const [k,v] of metrics){const n=e('div');n.className='az2-stat';n.append(e('span',k),e('strong',cash(v)));stats.append(n)}root.append(stats);}
 function draw(){if(!allowed()||!data)return;root.hidden=false;root.replaceChildren(e('h2','إدارة الأشغال والحسابات'));const tools=e('div');tools.className='actions';tools.append(b('+ إضافة شغل مفتوح ببنود',()=>openJob()),b('الأشغال المفتوحة',()=>{filter='open';query='';draw()}),b('إضافة شغل بسعر محدد',()=>job()),b('تسجيل مصروف',()=>expense()),b('تحديث',load));root.append(tools);
 const m=e('input');m.type='month';m.value=month;m.onchange=()=>{month=m.value;draw()};const label=e('label','شهر التقرير (فارغ = كل الفترات)');label.append(m);root.append(label);
 const inPeriod=d=>!month||String(d||'').startsWith(month);const live=data.jobs.filter(j=>!j.deleted&&j.status!=='cancelled');const booked=live.filter(j=>inPeriod(j.job_date));const unpriced=booked.filter(j=>j.pricing_open),priced=booked.filter(j=>!j.pricing_open);const pending=priced.filter(j=>j.status!=='done');const done=live.filter(j=>j.status==='done'&&inPeriod(j.delivered_date));const ex=data.expenses.filter(x=>!x.voided&&inPeriod(x.expense_date));const sales=sum(priced,j=>j.sale),capital=sum(booked,j=>j.cost),revenue=sum(done,j=>j.sale),cost=sum(done,j=>j.cost),over=sum(ex.filter(x=>x.kind==='overhead'),x=>x.amount),purchases=sum(ex.filter(x=>x.kind==='direct_purchase'),x=>x.amount),receipts=sum(data.payments.filter(p=>!p.voided&&inPeriod(p.paid_date)),p=>p.amount);
 const plan=[['إجمالي البيع لكل الأشغال المسجلة',sales],['إجمالي رأس المال الموظف / التكلفة',capital],['تكلفة الخامات المفصّلة',sum(booked,j=>j.materials_cost)],['تكلفة التنفيذ المفصّلة',sum(booked.filter(j=>j.materials_cost!=null),j=>Number(j.cost)-Number(j.materials_cost))],['تكلفة سابقة غير مفصّلة',sum(booked.filter(j=>j.materials_cost==null),j=>j.cost)],['تكلفة الأشغال المفتوحة غير المسعرة',sum(unpriced,j=>j.cost)],['تكلفة الأشغال المسعرة',sum(priced,j=>j.cost)],['مجمل الربح المتوقع للأشغال المسعرة فقط',sales-sum(priced,j=>j.cost)],['تكلفة الأشغال غير المسلّمة (المسعرة والمفتوحة)',sum(booked.filter(j=>j.status!=='done'),j=>j.cost)],['قيمة بيع الأشغال غير المسلّمة',sum(pending,j=>j.sale)]];
 const actual=[['مبيعات مسلّمة',revenue],['تكلفة المسلّم',cost],['مجمل ربح المسلّم',revenue-cost],['مصروفات عامة',over],['صافي تقديري للمسلّم',revenue-cost-over],['مشتريات خامات',purchases],['مقبوضات مسجلة',receipts],['صافي الحركات النقدية المسجلة',receipts-over-purchases],['مستحقات كل الأشغال (جميع الفترات)',sum(live.filter(j=>!j.pricing_open),j=>Math.max(0,Number(j.sale)-paid(j)))]];
 statsBlock('ملخص الأشغال المسجلة — حسب تاريخ الطلب',plan);root.append(e('p','رأس المال الموظف هنا هو تكلفة الأشغال المسجلة وليس إجمالي رأس مال الشركة أو رصيد البنك. الأرقام تشمل الأشغال قبل التسليم. تكلفة الشغل المفتوح تظهر في رأس المال الموظف، لكن لا تُطرح من ربح الأشغال المسعرة حتى اعتماد سعره.'));
 statsBlock('المسلّم والحركات المالية',actual);root.append(e('p','الربح المسلّم حسب تاريخ التسليم، والمقبوضات والمصروفات حسب تاريخ الحركة. مشتريات الخامات لا تخصم مرتين من الربح؛ أدخل فقط الخامات المستهلكة في تكلفة الشغل. صافي الحركات ليس رصيد الخزينة.'));
 window.azhaFinanceTools?.mount(root,data);
 const ranking=e('details');ranking.append(e('summary','الأشغال الأكثر ربحًا (قبل المصروفات العامة)'));for(const j of [...priced].sort((a,b)=>(b.sale-b.cost)-(a.sale-a.cost)).slice(0,20))ranking.append(e('p',j.title+' — '+cash(j.sale-j.cost)));if(!priced.length)ranking.append(e('p','لا توجد أشغال مسجلة في الفترة المختارة.'));root.append(ranking);
 root.append(b('تصدير CSV للتقرير',()=>csv([['البيان','القيمة'],...plan,...actual,['الأشغال المسجلة'],['الاسم','التاريخ','الخامات','التكلفة','البيع','الربح','المدفوع','حالة التسعير'],...booked.map(j=>[j.title,j.job_date,j.materials_cost,j.cost,j.pricing_open?'غير محدد':j.sale,j.pricing_open?'غير محدد':Number(j.sale)-Number(j.cost),paid(j),j.pricing_open?'مفتوح':'معتمد']),['المصروفات'],...ex.map(x=>[x.title,x.expense_date,x.kind,x.amount])])));
 const sel=e('select');for(const [k,v] of Object.entries({active:'الأشغال الحالية المسعرة',open:'الأشغال المفتوحة — لم يحدد البيع',ready:'جاهزة للتسليم',archived:'الأرشيف',deleted:'سلة المحذوفات'}))sel.add(new Option(v,k));sel.value=filter;sel.onchange=()=>{filter=sel.value;draw()};const search=e('input');search.placeholder='بحث باسم الشغل أو الزبون أو الشركة';search.value=query;search.onchange=()=>{query=search.value;draw()};root.append(sel,search);
 for(const j of data.jobs.filter(j=>(filter==='deleted'?j.deleted:!j.deleted&&(filter==='archived'?j.archived:!j.archived&&(filter==='open'?j.pricing_open:filter==='ready'?j.status==='ready'&&!j.pricing_open:!j.pricing_open)))&&[j.title,j.customer,j.company,j.phone].join(' ').includes(query))){const c=e('article');c.className='panel';c.append(e('h3',j.title+' — '+(j.pricing_open?'مفتوح / لم يحدد البيع':statuses[j.status])),e('p',[j.customer,j.company,j.phone,j.job_date].filter(Boolean).join(' | ')));const g=e('div');g.className='az2-stats';for(const [k,v] of [['رأس المال / إجمالي التكلفة',j.cost],['إجمالي البيع',j.sale],['مجمل الربح',Number(j.sale)-Number(j.cost)],['المدفوع',paid(j)],['المتبقي',Math.max(0,Number(j.sale)-paid(j))]]){const n=e('div');n.className='az2-stat';n.append(e('span',k),e('strong',j.pricing_open&&['إجمالي البيع','مجمل الربح','المتبقي'].includes(k)?'غير محدد':cash(v)));g.append(n)}c.append(g,e('p',j.materials_cost==null?'التكلفة القديمة غير مفصلة':('الخامات: '+cash(j.materials_cost)+' | التنفيذ: '+cash(Number(j.cost)-Number(j.materials_cost)))));
 if(Array.isArray(j.cost_items)){const lines=e('details');lines.open=Boolean(j.pricing_open);lines.append(e('summary','بنود الشغل ('+j.cost_items.length+')'));for(const [i,x] of j.cost_items.entries()){const ct=Number(x.cost_mills)*(x.cost_mode==='unit'?Number(x.quantity):1)/1000;const st=x.sale_mills==null?null:Number(x.sale_mills)*(x.sale_mode==='unit'?Number(x.quantity):1)/1000;const item=e('div');item.className='panel';item.append(e('strong','البند '+(i+1)+' — '+x.description),e('p','الكمية: '+x.quantity+' | تكلفة القطعة: '+cash(ct/Number(x.quantity))),e('p','إجمالي التكلفة: '+cash(ct)+' | البيع: '+(st===null?'غير محدد':cash(st)+' | الربح: '+cash(st-ct))));lines.append(item);}c.append(lines);}const a=e('div');a.className='actions';const change=async o=>{await write('jobs',o,j.id);await load()};if(j.deleted){a.append(b('استرجاع للأرشيف',()=>change({deleted:false,archived:true})),b('حذف نهائي',()=>purge('jobs',j.id)));}else{if(j.cost_items!=null&&!j.archived&&j.status!=='done'&&j.status!=='cancelled')a.append(b(j.pricing_open?'+ إضافة بند / تعديل / تحديد البيع':'تعديل البنود والأسعار',()=>openJob(j)));else if(j.cost_items==null)a.append(b('تعديل',()=>job(j)));if(!j.pricing_open&&j.status==='ready'&&!j.archived)a.append(b('تم التسليم',()=>{if(confirm('هل استلم الزبون الشغل فعليًا؟'))return change({status:'done',delivered_date:day(),archived:true})}));a.append(b('إضافة دفعة',()=>payment(j)),b('إعادة طلب الشغل',()=>duplicate(j)),b('طباعة أمر تشغيل',()=>printJob(j)));if(!j.pricing_open)a.append(b('طباعة ملخص فاتورة',()=>printJob(j,true)));a.append(b(j.archived?'إلغاء الأرشفة':'نقل للأرشيف',()=>change({archived:!j.archived})),b(j.archived?'حذف إلى سلة المحذوفات':'حذف / نقل للأرشيف',()=>{if(confirm(j.archived?'نقل إلى سلة المحذوفات؟ سيُستبعد الشغل من ملخص المبيعات، وتبقى الدفعات المسجلة.':'نقل الشغل للأرشيف دون تغيير الحسابات؟'))return change(j.archived?{deleted:true}:{archived:true})}));}
 for(const p of data.payments.filter(p=>p.job_id===j.id)){const row=e('div');row.className='panel';row.append(e('p',p.paid_date+' — '+cash(p.amount)+(p.voided?' (ملغاة)':'')));if(p.voided){row.append(b('استرجاع الدفعة',async()=>{await write('payments',{voided:false},p.id);await load()}),b('حذف نهائي',()=>purge('payments',p.id)));}else{row.append(b('تعديل الدفعة',()=>payment(j,p)),b('إلغاء / أرشفة الدفعة',async()=>{if(confirm('ألغِ الدفعة فقط إن كانت خاطئة؛ سيُعاد حساب المقبوضات. هل تؤكد؟')){await write('payments',{voided:true},p.id);await load()}}));}c.append(row);}c.append(a);root.append(c);}
 root.append(e('h3','المصروفات والمشتريات'));for(const x of data.expenses.filter(x=>inPeriod(x.expense_date))){const c=e('div');c.className='panel';c.append(e('p',x.title+' — '+cash(x.amount)+' — '+x.expense_date+(x.voided?' (ملغى)':'')));if(x.voided)c.append(b('استرجاع',async()=>{await write('expenses',{voided:false},x.id);await load()}),b('حذف نهائي',()=>purge('expenses',x.id)));else c.append(b('تعديل',()=>expense(x)),b('إلغاء / أرشفة',async()=>{if(confirm('إلغاء المصروف؟ سيعاد حساب التقرير.')){await write('expenses',{voided:true},x.id);await load()}}));root.append(c)} }
 window.addEventListener('azha-admin-session',ev=>{gen++;data=null;root.hidden=true;root.replaceChildren();document.querySelectorAll('.azha-business-dialog').forEach(d=>d.remove());if(ev.detail&&allowed()){root.hidden=false;root.append(b('فتح إدارة الأشغال الخاصة',load))}});
})();
