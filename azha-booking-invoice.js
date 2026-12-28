/* AZHA — Approved Ramadan booking invoice, local PNG/print/share.
   No API, external library, payment, database change or automatic WhatsApp send. */
(() => {
  'use strict';
  const C = {purple:'#3B174A',plum:'#28122F',pink:'#D60087',gold:'#C29449',ink:'#271C30',muted:'#695C70',line:'#E7DDEA',paper:'#FFFFFF',soft:'#F8F4F9',green:'#176B49'};
  const fontFamily = '"DejaVu Sans", Arial, "Noto Sans Arabic", sans-serif';
  const fmt = new Intl.NumberFormat('ar-LY',{maximumFractionDigits:3});
  const money = mills => fmt.format(mills/1000) + ' د.ل';
  const asText = value => value == null ? '' : String(value).trim();
  const validPrice = value => value !== null && value !== undefined && asText(value) !== '' && Number.isFinite(Number(value)) && Number(value)>=0 && Number.isSafeInteger(Math.round(Number(value)*1000));
  const bookingStatus = new Set(['مقبول','قيد التجهيز','قيد الإنجاز','بانتظار الموافقة على البروفة','معتمد للطباعة','تم الإنجاز','جاهز للتسليم','تم التسليم']);
  function modelFrom(o){const code=asText(o.notes).match(/^رقم الإمساكية: ([0-9]+)(?:\n|$)/)?.[1];return code?'إمساكية رقم '+code:(o.productTitle||o.design||'إمساكية');}
  function printedInk(o, label){if(o.ink==='black')return 'طباعة البيانات بالأسود';if(o.ink==='color')return 'طباعة البيانات بالألوان';return label||asText(o.ink)||'غير محدد';}
  function approved(group){return Array.isArray(group)&&group.length>0&&group.every(o=>o.service==='ready'&&bookingStatus.has(o.status));}
  function cleanNote(value){return asText(value).split('\n').filter(l=>!/^رقم الإمساكية:|^عنوان التوصيل:/.test(l)).join('\n').trim();}
  function safeDate(value){const d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('ar-LY',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Africa/Tripoli'}).format(d);}
  function buildData(group,options={}){
    if(!approved(group))throw Error('الفاتورة المعتمدة تظهر بعد قبول جميع بنود الحجز فقط.');
    const first=group[0], queue=asText(first.ramadanQueue);
    if(!queue||group.some(o=>asText(o.ramadanQueue)!==queue))throw Error('رقم الحجز غير موحّد. حدّث القائمة.');
    if(group.some(o=>!validPrice(o.price)||!Number.isSafeInteger(Number(o.quantity))||Number(o.quantity)<1))throw Error('راجع أسعار وكميات جميع البنود قبل إصدار الفاتورة.');
    if(group.some(o=>asText(o.whatsapp)!==asText(first.whatsapp)||asText(o.customer)!==asText(first.customer)||asText(o.organization)!==asText(first.organization)))throw Error('توجد بيانات زبون غير متطابقة داخل الحجز.');
    const lines=group.map(o=>{const mills=Math.round(Number(o.price)*1000),quantity=Number(o.quantity);return {model:asText(options.model?.(o)||modelFrom(o)),quantity,ink:printedInk(o,options.inkLabels?.[o.ink]),unitMills:Math.round(mills/quantity),unitApprox:mills%quantity!==0,mills};});
    const totalMills=lines.reduce((sum,line)=>sum+line.mills,0);
    const quantity=lines.reduce((sum,line)=>sum+line.quantity,0);
    if(!Number.isSafeInteger(totalMills)||!Number.isSafeInteger(quantity))throw Error('القيمة أو الكمية خارج النطاق المقبول.');
    const customer=[['اسم الزبون',first.customer],['اسم الشركة أو الجهة',first.organization],['رقم واتساب التواصل',first.whatsapp],['الهاتف الشخصي',first.personalPhone&&asText(first.personalPhone)!==asText(first.whatsapp)?first.personalPhone:'']].filter(([_,v])=>asText(v)).map(([a,v])=>[a,asText(v)]);
    const printed=[['الاسم المطبوع',first.business],['الهواتف المطبوعة',first.printedPhones],['العنوان المطبوع',first.printedAddress],['رابط الموقع المطبوع',first.printedLocation]].filter(([_,v])=>asText(v)).map(([a,v])=>[a,asText(v)]);
    const delivery=first.fulfillment==='delivery';
    const address=delivery?asText(options.deliveryAddress?.(first.notes)||asText(first.notes).match(/^عنوان التوصيل: ([^\n]+)/m)?.[1]):'';
    const fulfillment=[['طريقة الاستلام',delivery?'توصيل مع المندوب':'استلام من مقر الشركة'],['طريقة الدفع','يدوي بالتنسيق مع الشركة'],...(address?[['عنوان التوصيل',address]]:[])];
    const notes=[...new Set(group.map(o=>cleanNote(o.notes)).filter(Boolean))];
    return {queue:window.azhaBookingNumber(queue),date:safeDate(first.createdAt),issued:safeDate(Date.now()),customer,printed,fulfillment,delivery,notes,lines,totalMills,quantity,edited:group.some(o=>o.bookingEditedAt),demo:!options.live};
  }
  function round(ctx,x,y,w,h,r=15){const R=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+R,y);ctx.arcTo(x+w,y,x+w,y+h,R);ctx.arcTo(x+w,y+h,x,y+h,R);ctx.arcTo(x,y+h,x,y,R);ctx.arcTo(x,y,x+w,y,R);ctx.closePath();}
  function rect(ctx,x,y,w,h,color,r=0){ctx.fillStyle=color;if(r){round(ctx,x,y,w,h,r);ctx.fill();}else ctx.fillRect(x,y,w,h);}
  function weight(ctx,size,bold=false){ctx.font=(bold?'bold ':'')+size+'px '+fontFamily;}
  function drawText(ctx,text,x,y,{size=25,bold=false,color=C.ink,align='right',direction='rtl'}={}){
    weight(ctx,size,bold);ctx.fillStyle=color;ctx.textBaseline='alphabetic';ctx.textAlign=align;ctx.direction=direction;ctx.fillText(asText(text),x,y);
  }
  function wrap(ctx,text,width,size=23,bold=false){
    weight(ctx,size,bold);const out=[];
    for(const paragraph of asText(text).split(/\n/)){
      if(!paragraph){out.push('');continue;}
      let line='';
      for(const word of paragraph.split(/\s+/)){
        const combined=line?line+' '+word:word;
        if(ctx.measureText(combined).width<=width){line=combined;continue;}
        if(line){out.push(line);line='';}
        if(ctx.measureText(word).width<=width){line=word;continue;}
        let part='';for(const ch of word){if(part&&ctx.measureText(part+ch).width>width){out.push(part);part='';}part+=ch;}line=part;
      }
      out.push(line);
    }
    return out.length?out:[''];
  }
  function drawInvoice(canvas,data,logo){
    const W=1200,M=46,INNER=W-M*2, gap=18, half=(INNER-gap)/2;
    canvas.width=W;canvas.height=1;let ctx=canvas.getContext('2d');
    const fieldSections=[['بيانات الزبون',data.customer],['البيانات المطلوب طباعتها',data.printed],['الاستلام والدفع',data.fulfillment]].filter(([,fields])=>fields.length);
    const sections=fieldSections.map(([title,fields])=>{
      const groups=[];for(let i=0;i<fields.length;i+=2){const cells=fields.slice(i,i+2).map(([label,val])=>({label,lines:wrap(ctx,val,half-40,23,true)}));groups.push({cells,height:Math.max(...cells.map(v=>v.lines.length))*33+62});}return {title,groups,height:54+groups.reduce((s,g)=>s+g.height+8,0)+16};
    });
    const col=[320,240,140,182,226]; // model, printing, quantity, unit, total; adds to 1108
    const tableRows=data.lines.map(l=>({l,model:wrap(ctx,l.model,col[0]-32,23,true),ink:wrap(ctx,l.ink,col[1]-30,21),height:0})).map(r=>({...r,height:Math.max(70,Math.max(r.model.length,r.ink.length)*31+32)}));
    const notes=data.notes.flatMap(n=>wrap(ctx,n,INNER-40,20));
    const notesHeight=notes.length?72+notes.length*29:0;
    const deliveryLines=data.delivery?wrap(ctx,'رسوم التوصيل غير مشمولة، ويتم الاتفاق عليها مع المندوب.',INNER-40,21):[];
    const totalHeight=244+82+sections.reduce((s,v)=>s+v.height,0)+56+57+tableRows.reduce((s,r)=>s+r.height,0)+148+notesHeight+(deliveryLines.length?deliveryLines.length*30+40:0)+100;
    if(totalHeight>7800)throw Error('الحجز طويل جدًا للصورة الواحدة. اختصر الملاحظات قبل إعادة المحاولة.');
    canvas.height=totalHeight;ctx=canvas.getContext('2d');
    rect(ctx,0,0,W,totalHeight,C.paper);rect(ctx,0,0,W,244,C.plum);rect(ctx,0,0,11,244,C.pink);rect(ctx,0,237,W,7,C.gold);
    // Header, logo is read from the site's existing assets.
    rect(ctx,W-M-120,32,120,120,C.paper,20);
    if(logo){const iw=logo.naturalWidth||logo.width,ih=logo.naturalHeight||logo.height;const k=Math.min(104/iw,104/ih);ctx.drawImage(logo,W-M-60-iw*k/2,92-ih*k/2,iw*k,ih*k);}else drawText(ctx,'أزهى',W-M-60,104,{size:31,bold:true,color:C.purple,align:'center'});
    drawText(ctx,'أزهى للدعاية والإعلان',W-M-148,75,{color:'#FFFFFF',size:36,bold:true});
    drawText(ctx,'AZHA ADVERTISING',W-M-148,112,{color:'#E8C786',size:20,bold:true,direction:'ltr'});
    drawText(ctx,'إمساكيات رمضان 1448هـ — 2027م',W-M,199,{color:'#E8C786',size:28,bold:true});
    rect(ctx,M,40,315,55,'#E3F4EA',14);drawText(ctx,data.demo?'معاينة تجريبية':'تم قبول الحجز',M+157,76,{size:25,bold:true,color:C.green,align:'center'});
    drawText(ctx,'فاتورة حجز معتمدة',M+315,139,{color:'#FFFFFF',size:29,bold:true});
    drawText(ctx,'رقم الحجز',M+315,174,{size:19,bold:true,color:'#E8C786'});
    weight(ctx,27,true);const codeSize=Math.min(27,Math.floor(27*300/Math.max(1,ctx.measureText(data.queue).width)));
    drawText(ctx,data.queue,M+315,211,{size:Math.max(12,codeSize),bold:true,color:'#E8C786',direction:'ltr'});
    let y=244;rect(ctx,M,y+17,INNER,50,C.soft,11);
    drawText(ctx,'تاريخ الحجز: '+data.date,W-M-18,y+49,{size:21,color:C.muted});
    drawText(ctx,'تاريخ الإصدار: '+data.issued,M+18,y+49,{size:21,color:C.muted,align:'left'});
    y+=82;
    for(const section of sections){
      drawText(ctx,section.title,W-M,y+29,{size:27,bold:true,color:C.purple});rect(ctx,W-M-34,y+37,34,4,C.pink,2);y+=54;
      for(const group of section.groups){
        group.cells.forEach((cell,i)=>{const x=W-M-half-i*(half+gap);rect(ctx,x,y,half,group.height,C.soft,12);drawText(ctx,cell.label,x+half-20,y+29,{size:18,color:C.muted});cell.lines.forEach((line,j)=>drawText(ctx,line,x+half-20,y+60+j*33,{size:23,bold:true}));});
        y+=group.height+8;
      }y+=16;
    }
    drawText(ctx,'تفاصيل الإمساكيات المطلوبة',W-M,y+29,{size:27,bold:true,color:C.purple});drawText(ctx,'الإمساكيات جاهزة مطبوعة بالألوان • النوع يخص طباعة بيانات الزبون',W-M,y+51,{size:17,color:C.muted});y+=65;
    const centers=[],rights=[];let x=W-M;for(const w of col){rights.push(x);centers.push(x-w/2);x-=w;}
    rect(ctx,M,y,INNER,57,C.purple,10);['التصميم','نوع طباعة البيانات','الكمية','سعر النسخة','قيمة البند'].forEach((txt,i)=>drawText(ctx,txt,centers[i],y+36,{size:20,bold:true,color:'#FFFFFF',align:'center'}));y+=57;
    tableRows.forEach((r,i)=>{
      rect(ctx,M,y,INNER,r.height,i%2?C.soft:'#FFFFFF');
      r.model.forEach((v,j)=>drawText(ctx,v,rights[0]-16,y+32+j*31,{size:23,bold:true}));
      r.ink.forEach((v,j)=>drawText(ctx,v,rights[1]-15,y+32+j*31,{size:21}));
      drawText(ctx,fmt.format(r.l.quantity)+' نسخة',centers[2],y+39,{size:20,align:'center'});
      drawText(ctx,(r.l.unitApprox?'≈ ':'')+money(r.l.unitMills),centers[3],y+39,{size:19,align:'center'});
      drawText(ctx,money(r.l.mills),centers[4],y+39,{size:22,bold:true,color:C.purple,align:'center'});
      rect(ctx,M,y+r.height-1,INNER,1,C.line);y+=r.height;
    });
    y+=16;rect(ctx,M,y,INNER,116,C.plum,15);
    drawText(ctx,'إجمالي الكمية: '+fmt.format(data.quantity)+' نسخة',W-M-24,y+40,{size:23,color:'#F4E5FF'});
    drawText(ctx,'إجمالي قيمة الحجز',W-M-24,y+85,{size:28,bold:true,color:'#FFFFFF'});
    drawText(ctx,money(data.totalMills),M+24,y+83,{size:41,bold:true,color:'#F1CF8C',align:'left'});y+=132;
    if(data.delivery){rect(ctx,M,y,INNER,deliveryLines.length*30+32,'#FFF4E1',12);deliveryLines.forEach((l,i)=>drawText(ctx,l,W-M-18,y+31+i*30,{size:21,color:'#704B13'}));y+=deliveryLines.length*30+40;}
    if(notes.length){rect(ctx,M,y,INNER,notesHeight-10,C.soft,12);drawText(ctx,'ملاحظات الحجز',W-M-20,y+32,{size:22,bold:true,color:C.purple});notes.forEach((line,i)=>drawText(ctx,line,W-M-20,y+63+i*29,{size:20}));y+=notesHeight;}
    if(data.edited){drawText(ctx,'نسخة محدّثة بعد تعديل الحجز',W-M,y+18,{size:18,color:C.muted});}
    rect(ctx,0,totalHeight-64,W,64,C.purple);
    drawText(ctx,'شكراً لثقتكم بأزهى — الفاتورة توضح قيمة الحجز وليست إثبات دفع.',W/2,totalHeight-24,{size:21,color:'#FFFFFF',align:'center'});
    return canvas;
  }
  function element(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
  function btn(label,handler,cls='button light'){const b=element('button',label,cls);b.type='button';b.onclick=handler;return b;}
  function loadLogo(){return new Promise(resolve=>{const img=new Image();const timeout=setTimeout(()=>resolve(null),3500);img.onload=()=>{clearTimeout(timeout);resolve(img);};img.onerror=()=>{clearTimeout(timeout);resolve(null);};img.src='icons/azha-192.png';});}
  function pngBlob(canvas){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('تعذر إنشاء صورة الفاتورة.')),'image/png'));}
  function save(blob,name){const url=URL.createObjectURL(blob),a=element('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000);}
  function printInvoice(data){
    const w=window.open('','_blank');if(!w)throw Error('اسمح للمتصفح بفتح نافذة الطباعة ثم حاول مرة أخرى.');w.opener=null;const d=w.document;d.documentElement.lang='ar';d.documentElement.dir='rtl';d.title='فاتورة قبول حجز '+data.queue;
    const node=(tag,text,cls)=>{const e=d.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
    const style=node('style');style.textContent='@page{size:A4;margin:11mm}*{box-sizing:border-box}body{margin:0;color:#271c30;font:13px Arial,sans-serif;line-height:1.5;-webkit-print-color-adjust:exact;print-color-adjust:exact}header{background:#28122f;color:white;padding:18px;border-bottom:5px solid #c29449;border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:15px}header img{width:64px;height:64px;object-fit:contain;background:white;border-radius:10px}h1,h2,p{margin:0}h1{font-size:23px}h2{font-size:17px;color:#3b174a;margin:17px 0 8px}.status{color:#176b49;background:#e3f4ea;border-radius:7px;padding:8px;font-weight:bold}.info{display:grid;grid-template-columns:1fr 1fr;gap:6px}dl{margin:0;break-inside:avoid;background:#f8f4f9;padding:8px;border-radius:7px;overflow-wrap:anywhere}dt{color:#695c70;font-size:11px}dd{margin:0;font-weight:bold}.meta{display:flex;justify-content:space-between;gap:15px;margin-top:12px}table{border-collapse:collapse;width:100%;margin-top:8px}thead{display:table-header-group;background:#3b174a;color:#fff}th,td{border:1px solid #e7ddea;padding:7px;text-align:right;vertical-align:top;overflow-wrap:anywhere}tr{break-inside:avoid}tbody tr:nth-child(even){background:#f8f4f9}.total{display:flex;justify-content:space-between;font-weight:bold;break-inside:avoid;background:#28122f;color:white;margin-top:12px;padding:14px;border-radius:8px}.total strong{color:#f1cf8c;font-size:22px}.notice{margin-top:12px;color:#704b13;background:#fff4e1;padding:10px;border-radius:8px}.footer{margin-top:18px;border-top:2px solid #c29449;padding:8px;text-align:center;color:#695c70}';
    d.head.append(style);const header=node('header');const logo=node('img');logo.src=new URL('icons/azha-192.png',location.href).href;logo.alt='شعار أزهى';const text=node('div');text.append(node('h1','أزهى للدعاية والإعلان'),node('p','فاتورة حجز إمساكيات رمضان 1448هـ — 2027م'));const status=node('div',data.demo?'معاينة تجريبية':'تم قبول الحجز','status');header.append(logo,text,status);d.body.append(header);
    const meta=node('div',undefined,'meta');meta.append(node('strong','رقم الحجز: '+data.queue),node('span','تاريخ الحجز: '+data.date+' | الإصدار: '+data.issued));d.body.append(meta);
    function section(title,fields){if(!fields.length)return;d.body.append(node('h2',title));const box=node('div',undefined,'info');fields.forEach(([l,v])=>{const dl=node('dl');dl.append(node('dt',l),node('dd',v));box.append(dl);});d.body.append(box);}
    section('بيانات الزبون',data.customer);section('البيانات المطلوب طباعتها',data.printed);section('الاستلام والدفع',data.fulfillment);d.body.append(node('h2','تفاصيل الإمساكيات المطلوبة'),node('p','إمساكيات جاهزة مطبوعة مسبقًا بالألوان؛ نوع الطباعة في الجدول يخص بيانات الزبون.'));
    const table=node('table'),head=node('thead'),hr=node('tr');['التصميم','نوع طباعة البيانات','الكمية','سعر النسخة','قيمة البند'].forEach(v=>hr.append(node('th',v)));head.append(hr);const body=node('tbody');data.lines.forEach(l=>{const row=node('tr');[l.model,l.ink,fmt.format(l.quantity)+' نسخة',(l.unitApprox?'≈ ':'')+money(l.unitMills),money(l.mills)].forEach(v=>row.append(node('td',v)));body.append(row);});table.append(head,body);d.body.append(table);
    const total=node('div',undefined,'total');total.append(node('span','إجمالي الكمية: '+fmt.format(data.quantity)+' نسخة'),node('strong','الإجمالي: '+money(data.totalMills)));d.body.append(total);if(data.delivery)d.body.append(node('p','رسوم التوصيل غير مشمولة، ويتم الاتفاق عليها مع المندوب.','notice'));if(data.notes.length){d.body.append(node('h2','ملاحظات الحجز'));data.notes.forEach(x=>d.body.append(node('p',x)));}if(data.edited)d.body.append(node('p','نسخة محدثة بعد تعديل الحجز'));d.body.append(node('p','شكراً لثقتكم بأزهى — الفاتورة توضح قيمة الحجز وليست إثبات دفع.','footer'));
    const print=()=>{try{w.focus();w.print();}catch{}};if(logo.complete)print();else{logo.addEventListener('load',print,{once:true});logo.addEventListener('error',print,{once:true});}
  }
  let activeDialog=null;
  async function open(group,options={}){
    if(!options.canAccess?.())throw Error('انتهت صلاحية الإدارة. أعد تسجيل الدخول.');
    const data=buildData(group,options);const fileName='AZHA-Ramadan-Booking-'+data.queue.replace(/[^0-9A-Za-z_.-]/g,'-')+'.png';
    if(activeDialog?.open)activeDialog.close();
    const dialog=element('dialog',undefined,'az-booking-invoice-dialog');activeDialog=dialog;
    dialog.dir='rtl';dialog.setAttribute('aria-label','فاتورة قبول حجز الإمساكيات');
    dialog.style.cssText='width:min(740px,96vw);max-height:92vh;overflow:auto;border-radius:16px;padding:18px;';
    const h=element('h2','فاتورة قبول الحجز رقم '+data.queue),info=element('p','تُنشأ الفاتورة من بيانات الحجز المحفوظة. أرسلها للزبون بعد مراجعتها.','muted'),feedback=element('p','جارٍ تجهيز صورة الفاتورة…','muted'),actions=element('div',undefined,'actions'),preview=element('div');feedback.setAttribute('role','status');
    const close=btn('إغلاق',()=>dialog.close());dialog.addEventListener('close',()=>{dialog.remove();if(activeDialog===dialog)activeDialog=null;},{once:true});
    const permitted=()=>{if(!options.canAccess?.()){feedback.textContent='انتهت صلاحية الإدارة.';return false;}return true;};
    const whatsapp=btn('فتح واتساب الزبون',()=>{if(!permitted())return;if(!options.whatsappUrl){feedback.textContent='رقم واتساب الزبون غير صالح. راجعه أولاً.';return;}window.open(options.whatsappUrl,'_blank','noopener,noreferrer');feedback.textContent='تذكّر إرفاق صورة الفاتورة ثم إرسال الرسالة في واتساب.';},'button');
    const print=btn('طباعة / حفظ PDF',()=>{if(!permitted())return;try{printInvoice(data);}catch(e){feedback.textContent=e.message;}});
    actions.append(whatsapp,print,close);dialog.append(h,info,actions,feedback,preview);document.body.append(dialog);dialog.showModal();
    try{
      const logo=await loadLogo();if(!dialog.open||!options.canAccess?.())return;
      const canvas=drawInvoice(document.createElement('canvas'),data,logo);canvas.style.cssText='display:block;width:100%;height:auto;border:1px solid #e7ddea;border-radius:10px;background:white;';canvas.setAttribute('aria-label','صورة فاتورة الحجز المعتمدة');preview.append(canvas);
      const blob=await pngBlob(canvas);if(!dialog.open)return;
      const file=new File([blob],fileName,{type:'image/png'});
      const saveImg=btn('حفظ الفاتورة صورة PNG',()=>{if(!permitted())return;save(blob,fileName);feedback.textContent='تم طلب تنزيل الصورة؛ أرفقها يدويًا في واتساب.';});
      const share=btn('مشاركة صورة الفاتورة',async()=>{if(!permitted())return;try{if(navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'فاتورة قبول حجز أزهى رقم '+data.queue});feedback.textContent='تمت مشاركة الملف حسب اختيارك في الهاتف.';}else{save(blob,fileName);feedback.textContent='المشاركة المباشرة غير مدعومة. افتح واتساب الزبون وأرفق الصورة المحفوظة.';}}catch(e){if(e.name!=='AbortError')feedback.textContent='تعذرت المشاركة. استخدم حفظ الصورة ثم أرفقها في واتساب.';}},'button');
      actions.prepend(saveImg,share);feedback.textContent=logo?'الفاتورة جاهزة. على الهاتف اختر مشاركة الصورة؛ على الكمبيوتر احفظها ثم أرفقها في محادثة الزبون.':'الفاتورة جاهزة، لكن تعذر تحميل الشعار فاستُخدم اسم أزهى. أعد المحاولة إذا لزم.';
    }catch(e){feedback.textContent='لم تتجهز الصورة: '+e.message+' يمكنك الطباعة أو حفظ PDF.';}
    return dialog;
  }
  window.azhaBookingInvoice={open,buildData,drawInvoice,approved};
})();
