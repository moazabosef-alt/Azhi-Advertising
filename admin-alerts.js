'use strict';
(()=>{
 const api=window.azhaConnection;let timer,seen=null,epoch=0,enabled=false;
 const root=document.createElement('section');root.className='az2-alert-section';root.hidden=true;
 const button=document.createElement('button');button.type='button';button.className='button light';button.textContent='تفعيل إشعارات الطلبات على هذا الجهاز';
 const note=document.createElement('p');note.textContent='تعمل هذه التنبيهات أثناء فتح لوحة الإدارة؛ الإرسال عند إغلاقها يحتاج خدمة Web Push على الخادم.';
 root.append(button,note);document.getElementById('azhaV2').after(root);
 button.onclick=async()=>{if(!canAdmin('alerts_manage')||!canAdmin('orders_read'))return;if(!('Notification' in window)){note.textContent='هذا المتصفح لا يدعم الإشعارات.';return;}const permission=await Notification.requestPermission();enabled=permission==='granted';note.textContent=enabled?'تم السماح بالإشعارات أثناء فتح الإدارة.':'لم يتم السماح بالإشعارات.';};
 async function poll(id){if(id!==epoch||!canAdmin('alerts_manage')||!canAdmin('orders_read'))return;try{const rows=api.live?await api.listOrders():await database('readonly',s=>s.getAll());if(id!==epoch)return;const next=new Set(rows.map(o=>o.id));const count=seen?rows.filter(o=>!seen.has(o.id)).length:0;seen=next;if(count&&enabled&&Notification.permission==='granted'){const reg=await navigator.serviceWorker?.getRegistration();if(id!==epoch)return;if(reg)await reg.showNotification('أزهى | طلبات جديدة',{body:`وصل ${count} طلب جديد`,icon:'icons/azha-192.png',tag:'azha-new-orders'});else new Notification('أزهى | طلبات جديدة',{body:`وصل ${count} طلب جديد`});}}catch(e){if(id===epoch)note.textContent='تعذّر تحديث التنبيهات: '+e.message;}}
 window.addEventListener('azha-admin-session',e=>{clearInterval(timer);epoch++;seen=null;enabled=false;root.hidden=!(e.detail&&canAdmin('alerts_manage')&&canAdmin('orders_read'));if(!root.hidden){const id=epoch;poll(id);timer=setInterval(()=>poll(id),30000);}});
})();
