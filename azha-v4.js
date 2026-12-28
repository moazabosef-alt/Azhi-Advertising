'use strict';
(()=>{
 const root=document.getElementById('az4Tiles');
 const fallback=[{title:'إمساكيات رمضان',href:'#ramadan'},{title:'المنتجات والمطبوعات',href:'#purchases',image:'images/print.webp'},{title:'عروض الشركة',href:'#az4-offers',image:'images/hero.webp'},{title:'معرض أعمالنا',href:'#az4-works',image:'images/signs.webp'}];
 function draw(){root.replaceChildren();for(const item of window.azhaStudio?.quickTiles?.()||fallback){const a=document.createElement('a');a.className='az4-tile';a.href=item.href;if(item.image){const img=document.createElement('img');img.src=item.image;img.alt='';img.loading='lazy';a.append(img);}const title=document.createElement('strong');title.textContent=item.title+' ←';a.append(title);root.append(a);}}
 document.getElementById('az4Install').onclick=()=>document.getElementById('installApp').click();
 if(matchMedia('(display-mode: standalone)').matches||navigator.standalone===true)document.getElementById('az4Install').hidden=true;
 if(new URLSearchParams(location.search).get('admin')==='1')document.getElementById('az4AdminEntry').hidden=true;
 window.addEventListener('azha-catalog-rendered',draw);draw();
 window.addEventListener('azha-admin-session',()=>document.getElementById('az4MessageTools')?.remove());
 window.addEventListener('azha-order-open',event=>{
   document.getElementById('az4MessageTools')?.remove();if(!canAdmin('orders_update'))return;
   const o=event.detail;if(!o)return;
   const n0=String(o.whatsapp||'').replace(/[^0-9]/g,'');const n=n0.startsWith('00')?n0.slice(2):/^0[0-9]{9}$/.test(n0)?'218'+n0.slice(1):n0;
   if(!/^[1-9][0-9]{7,14}$/.test(n))return;
   const box=document.createElement('details');box.id='az4MessageTools';box.className='panel';const summary=document.createElement('summary');summary.textContent='قوالب رسائل واتساب للزبون';
   const select=document.createElement('select');select.setAttribute('aria-label','نوع الرسالة');const text=document.createElement('textarea');text.rows=5;text.setAttribute('aria-label','نص الرسالة القابل للتعديل');
   const ref=o.ramadanQueue?'حجز رقم '+window.azhaBookingNumber(o.ramadanQueue):'طلب رقم '+o.id;
   const messages={'مراجعة التصميم':'تم تجهيز التصميم الخاص بـ '+ref+'، يرجى مراجعته واعتماده قبل الطباعة.','جاهزية الطلب':'يسرنا إبلاغك بأن '+ref+' جاهز للاستلام.','تنسيق التوصيل':'بخصوص '+ref+'، يتم الاتفاق على سعر التوصيل مع مندوب التوصيل.','شكر الزبون':'شكرًا لاختياركم شركة أزهى للدعاية والإعلان.'};
   for(const key of Object.keys(messages))select.add(new Option(key,key));const fill=()=>text.value='السلام عليكم ورحمة الله وبركاته\nمعاك شركة أزهى للدعاية والإعلان.\n'+messages[select.value];select.onchange=fill;fill();
   const b=document.createElement('button');b.type='button';b.className='button';b.textContent='فتح واتساب برسالة مخصصة';b.onclick=()=>{if(canAdmin('orders_update'))window.open('https://wa.me/'+n+'?text='+encodeURIComponent(text.value),'_blank','noopener,noreferrer');};box.append(summary,select,text,b);document.getElementById('orderDetails').after(box);
 });
})();
