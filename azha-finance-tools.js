'use strict';
// Reports only from the existing owner-only business RPC; no new database writes.
(() => {
  function summarize(data, date) {
    const cents = x => Math.round(Number(x || 0) * 1000);
    const sum = (rows, key) => rows.reduce((s,x)=>s+cents(x[key]),0)/1000;
    const jobs=(data.jobs||[]).filter(j=>!j.deleted&&j.status!=='cancelled');
    const delivered=jobs.filter(j=>j.status==='done'&&j.delivered_date===date);
    // Include all non-voided receipts, even for cancelled jobs: money movement is not the sale status.
    const receipts=(data.payments||[]).filter(x=>!x.voided&&x.paid_date===date);
    const expenses=(data.expenses||[]).filter(x=>!x.voided&&x.expense_date===date);
    const incoming=sum(receipts,'amount'), outgoing=sum(expenses,'amount');
    const cashIn=sum(receipts.filter(x=>x.method==='cash'),'amount'),cashOut=sum(expenses.filter(x=>x.method==='cash'),'amount');
    return {cashIn,cashOut,cashNet:(Math.round(cashIn*1000)-Math.round(cashOut*1000))/1000,transfer:sum(receipts.filter(x=>x.method==='transfer'),'amount'),cheque:sum(receipts.filter(x=>x.method==='cheque'),'amount'),unknownIn:sum(receipts.filter(x=>!x.method||x.method==='unspecified'),'amount'),unknownOut:sum(expenses.filter(x=>!x.method||x.method==='unspecified'),'amount'),incoming,outgoing,net:(Math.round(incoming*1000)-Math.round(outgoing*1000))/1000,
      delivered:delivered.length,sales:sum(delivered,'sale'),newJobs:jobs.filter(x=>x.job_date===date).length};
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={summarize};return;}
  const e=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const money=n=>Number(n).toFixed(3)+' د.ل';
  function button(text,fn){const b=e('button',text);b.type='button';b.className='button light';b.onclick=fn;return b;}
  function download(text,name,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=e('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  function mount(parent,data){
    if(!window.azhaConnection.isOwner())return;
    const box=e('details');box.className='panel';box.append(e('summary','تقرير نهاية اليوم — الأشغال الخاصة'));
    const d=e('input');d.type='date';d.value=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Tripoli',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const label=e('label','تاريخ التقرير');label.append(d);box.append(label,e('p','يعرض حركات الأشغال الخاصة المسجلة، ويفصل النقد والتحويل والصك. الحركات القديمة غير محددة الطريقة تظهر منفصلة. صافي النقد ليس رصيد الخزينة الافتتاحي أو الفعلي.'));
    const out=e('div');out.className='az2-stats';box.append(out);
    const metrics=()=>{const s=summarize(data,d.value);return [['الأشغال الجديدة',s.newJobs],['الأشغال المسلّمة',s.delivered],['قيمة الأشغال المسلّمة',money(s.sales)],['المقبوضات المسجلة',money(s.incoming)],['المصروفات والمشتريات المسجلة',money(s.outgoing)],['صافي الحركات المسجلة',money(s.net)],['مقبوضات نقدية',money(s.cashIn)],['مصروفات نقدية',money(s.cashOut)],['صافي حركة النقد',money(s.cashNet)],['مقبوضات بالتحويل',money(s.transfer)],['مقبوضات بالصك',money(s.cheque)],['مقبوضات غير محددة الطريقة',money(s.unknownIn)],['مصروفات غير محددة الطريقة',money(s.unknownOut)]];};
    function draw(){out.replaceChildren();for(const [k,v] of metrics()){const item=e('div');item.className='az2-stat';item.append(e('span',k),e('strong',v));out.append(item);}}d.onchange=draw;draw();
    box.append(button('تنزيل تقرير اليوم CSV',()=>{if(!window.azhaConnection.isOwner()||!d.value)return;download('\ufeff'+[['تقرير الأشغال الخاصة',d.value],...metrics()].map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'),'azha-daily-'+d.value+'.csv','text/csv;charset=utf-8');}));
    box.append(button('تصدير نسخة بيانات الأشغال JSON',()=>{if(!window.azhaConnection.isOwner())return;if(!confirm('الملف يحتوي بيانات زبائن وحسابات. احفظه في مكان خاص. هذه نسخة تصدير للأشغال فقط وليست نسخة استعادة كاملة.'))return;download(JSON.stringify({version:1,exportedAt:new Date().toISOString(),scope:'private-jobs-only',jobs:data.jobs,payments:data.payments,expenses:data.expenses},null,2),'azha-private-jobs-'+new Date().toISOString().slice(0,10)+'.json','application/json');}));
    parent.append(box);
  }
  window.azhaFinanceTools={mount};
})();
