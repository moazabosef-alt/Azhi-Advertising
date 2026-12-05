'use strict';
(() => {
 const cfg=window.AZHA_CONFIG||{}, base=(cfg.supabaseUrl||'').replace(/\/$/,''), key=cfg.publishableKey||'';
 const phones=cfg.whatsappNumbers||['218915206879','218925206879'];
 const $=id=>document.getElementById(id);
 const safe=(s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const uid=()=>crypto.randomUUID();
 let revision=0, catalog={categories:[],items:[],slides:[],words:'',slideSeconds:7,hiddenCategories:[],fonts:[],font:'system',categoryGalleries:{},readyPackages:[],benefits:[]};
 let token='',slideTimer=null,activeOrder=null;
 const builtins=[
  {id:'print',title:'المطبوعات',service:'print'},
  {id:'offset',title:'طباعة الأوفست',service:'offset-print'},
  {id:'signs',title:'اللافتات واللوحات',service:'signs'},
  {id:'handmade',title:'الأشغال اليدوية والهدايا',service:'handmade'},
  {id:'design',title:'التصميم والدعاية',service:'design'},
  {id:'ready',title:'إمساكيات رمضان',service:'ready'}
 ];
 function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,3500)}
 async function api(path,{method='GET',body,auth=false,raw=false}={}){
  if(!base||!key)throw Error('إعدادات Supabase غير مكتملة في config.js');
  const headers={apikey:key};
  if(auth){if(!token)throw Error('سجّل دخول الإدارة أولاً');headers.Authorization='Bearer '+token}
  if(body!==undefined&&!raw)headers['Content-Type']='application/json';
  const r=await fetch(base+path,{method,headers,body:body===undefined?undefined:raw?body:JSON.stringify(body)});
  const data=await r.json().catch(()=>null);
  if(!r.ok)throw Error(data?.message||data?.msg||'تعذّر تنفيذ العملية مع الخادم');
  return data;
 }
 async function loadCatalog(){
  try{
   const data=await api('/rest/v1/rpc/azha_public_catalog',{method:'POST',body:{}});
   if(data&&data.content){revision=data.revision||0;catalog={...catalog,...data.content}}
  }catch(e){console.warn(e);toast('تعذر تحميل المحتوى المحفوظ؛ يعرض الموقع الأقسام الافتراضية.')}
  render();startSlider();
 }
 async function saveCatalog(){
  $('saveState').textContent='جارٍ حفظ التعديلات...';
  const next=await api('/rest/v1/rpc/azha_save_catalog',{method:'POST',auth:true,body:{p_revision:revision,p_content:catalog}});
  revision=Number(next);
  $('saveState').textContent='تم حفظ التعديلات بنجاح.';
  render();startSlider();
 }
 async function upload(file){
  if(!file)return '';
  const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','video/mp4':'mp4','video/webm':'webm'};
  if(!types[file.type]||file.size>20*1024*1024)throw Error('اختر صورة أو فيديو مدعومًا بحجم لا يتجاوز 20 ميغابايت.');
  const path='gallery/'+uid()+'.'+types[file.type];
  const r=await fetch(base+'/storage/v1/object/azha-gallery/'+path,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':file.type},body:file});
  if(!r.ok)throw Error('تعذر رفع الملف إلى مساحة صور أزهى.');
  return base+'/storage/v1/object/public/azha-gallery/'+path;
 }
 function allCategories(){return [...builtins,...catalog.categories]}
 function discount(price,old){
  if(price==null)return '';
  if(old!=null&&old>price){const pct=Math.round((1-price/old)*100);return `<del>${old.toLocaleString('ar-LY')} د.ل</del><strong>${price.toLocaleString('ar-LY')} د.ل</strong><span class="discount">خصم ${pct}٪</span>`}
  return `<strong>${Number(price).toLocaleString('ar-LY')} د.ل</strong>`;
 }
 function render(){
  const cards=catalog.items||[];
  $('catalogGrid').innerHTML=cards.length?cards.map(item=>{
   const pack=(item.packages||[])[0]||{}, media=item.media?`<${item.mediaType==='video'?'video controls':'img'} src="${safe(item.media)}" alt="${safe(item.title)}"></${item.mediaType==='video'?'video':'img'}>`:'<div class="empty-state">أضف صورة لهذا العمل من لوحة الإدارة</div>';
   return `<article class="catalog-card">${media}<div class="catalog-card-body"><h3>${safe(item.title)}</h3><p>${safe(item.description||'')}</p><div class="price-line">${discount(pack.price,pack.old)}</div><button class="btn btn-small order-product" data-id="${safe(item.id)}" type="button">اطلب الآن</button></div></article>`;
  }).join(''):'<div class="empty-state">لا توجد منتجات أو أعمال مضافة حالياً. يمكن للإدارة إضافتها من لوحة التحكم.</div>';
  const benefits=(catalog.benefits||[]).filter(Boolean);
  $('benefitsList').innerHTML=benefits.length?benefits.map(x=>`<li>${safe(x)}</li>`).join(''):'<li>عروض خاصة للأعضاء</li><li>إشعار بالعروض الجديدة</li><li>مفاجآت وهدايا موسمية</li>';
  const custom=(catalog.categories||[]);
  document.querySelectorAll('.dynamic-service-card').forEach(el=>el.remove());
  if(custom.length){
   $('serviceGrid').insertAdjacentHTML('beforeend',custom.map(c=>`<a class="service-card dynamic-service-card" href="#works"><img src="assets/design.svg" alt=""><h3>${safe(c.title)}</h3><p>خدمة من خدمات شركة أزهى.</p></a>`).join(''));
  }
  document.querySelectorAll('.order-product').forEach(b=>b.onclick=()=>openOrder(b.dataset.id));
 }
 function startSlider(){
  clearInterval(slideTimer);
  const slides=(catalog.slides||[]).filter(x=>typeof x==='string'&&x.startsWith('https://'));
  const img=$('heroImage'),dots=$('sliderDots');
  if(!slides.length){img.src='assets/hero.svg';dots.replaceChildren();return}
  let n=0;
  function show(){img.src=slides[n];dots.innerHTML=slides.map((_,i)=>`<button type="button" class="${i===n?'active':''}" aria-label="الصورة ${i+1}" data-slide="${i}"></button>`).join('');dots.querySelectorAll('button').forEach(b=>b.onclick=()=>{n=Number(b.dataset.slide);show();})}
  show();
  if(slides.length>1)slideTimer=setInterval(()=>{n=(n+1)%slides.length;show()},Math.max(3,Math.min(300,Number(catalog.slideSeconds)||7))*1000);
 }
 async function login(pin){
  const r=await api('/functions/v1/azha-staff',{method:'POST',body:{action:'login',username:'azha-owner',pin}});
  if(!r?.access_token)throw Error('لم يرجع الخادم جلسة دخول صالحة. تحقق من كود المدير.');
  token=r.access_token;
  const owners=await api('/rest/v1/azha_admins?select=user_id&limit=1',{auth:true});
  if(!Array.isArray(owners)||!owners.length){token='';throw Error('هذا الحساب ليس حساب المدير الرئيسي.')}
 }
 function showAdmin(){
  $('loginPanel').hidden=!!token;$('adminPanel').hidden=!token;
  if(token)drawAdmin();
 }
 function openAdmin(){
  $('adminDialog').showModal();
  if(!token){$('loginPanel').hidden=false;$('adminPanel').hidden=true}
 }
 function drawAdmin(){
  $('categoryList').innerHTML=(catalog.categories||[]).map(c=>`<div class="admin-row"><span>${safe(c.title)}<small>${safe(c.service)}</small></span><button data-remove-category="${safe(c.id)}">حذف</button></div>`).join('')||'<p class="muted">لم تضف أقساماً مخصصة بعد.</p>';
  $('productList').innerHTML=(catalog.items||[]).map(i=>`<div class="admin-row"><span>${safe(i.title)}<small>${safe(i.description||'')}</small></span><div class="row-actions"><button type="button" data-edit-item="${safe(i.id)}">تعديل</button><button type="button" data-remove-item="${safe(i.id)}">حذف</button></div></div>`).join('')||'<p class="muted">لا توجد منتجات أو أعمال مضافة بعد.</p>';
  $('slideList').innerHTML=(catalog.slides||[]).map((s,i)=>`<div class="admin-row"><span>خلفية ${i+1}<small>${safe(s.slice(0,65))}</small></span><button data-remove-slide="${i}">حذف</button></div>`).join('')||'<p class="muted">لم تضف خلفيات بعد.</p>';
  $('benefitsForm').elements.benefits.value=(catalog.benefits||[]).join('\n');
  $('productCategory').innerHTML=allCategories().map(c=>`<option value="${safe(c.id)}">${safe(c.title)}</option>`).join('');
  document.querySelectorAll('[data-remove-category]').forEach(b=>b.onclick=async()=>{if(!confirm('حذف القسم؟'))return;catalog.categories=catalog.categories.filter(c=>c.id!==b.dataset.removeCategory);try{await saveCatalog();drawAdmin()}catch(e){toast(e.message)}});
  document.querySelectorAll('[data-edit-item]').forEach(b=>b.onclick=()=>{
   const item=catalog.items.find(i=>i.id===b.dataset.editItem);if(!item)return;
   const form=$('productForm'),pack=(item.packages||[])[0]||{};
   form.elements.category.value=item.category;form.elements.title.value=item.title;
   form.elements.description.value=item.description||'';form.elements.kind.value=item.kind||'product';
   form.elements.price.value=pack.price??'';form.elements.old.value=pack.old??'';
   form.elements.quantity.value=pack.quantity||1;form.dataset.editId=item.id;
   form.querySelector('button[type="submit"]').textContent='حفظ تعديل المنتج أو العمل';
   form.scrollIntoView({behavior:'smooth',block:'start'});
  });
  document.querySelectorAll('[data-remove-item]').forEach(b=>b.onclick=async()=>{if(!confirm('حذف المنتج أو العمل؟'))return;catalog.items=catalog.items.filter(i=>i.id!==b.dataset.removeItem);try{await saveCatalog();drawAdmin()}catch(e){toast(e.message)}});
  document.querySelectorAll('[data-remove-slide]').forEach(b=>b.onclick=async()=>{catalog.slides.splice(Number(b.dataset.removeSlide),1);try{await saveCatalog();drawAdmin()}catch(e){toast(e.message)}});
 }
 function openOrder(id){
  activeOrder=(catalog.items||[]).find(x=>x.id===id);if(!activeOrder)return;
  $('orderTitle').textContent='طلب: '+activeOrder.title;$('orderDialog').showModal();
 }
 $('orderForm').onsubmit=e=>{
  e.preventDefault();const f=new FormData(e.target),phone=String(f.get('phone')||'').replace(/\D/g,'');
  if(phone.length<8||phone.length>15){toast('تحقق من رقم الهاتف.');return}
  const message=['طلب جديد من موقع شركة أزهى','المنتج: '+(activeOrder?.title||'استفسار عام'),'الاسم: '+f.get('name'),'الهاتف: '+f.get('phone'),'الكمية: '+f.get('quantity'),'ملاحظات: '+f.get('notes')].join('\n');
  window.open('https://wa.me/'+phones[0]+'?text='+encodeURIComponent(message),'_blank','noopener');
  $('orderDialog').close();e.target.reset();
 };
 $('loginForm').onsubmit=async e=>{
  e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;$('loginMessage').textContent='جارٍ التحقق...';
  try{await login(new FormData(e.target).get('pin'));showAdmin();$('loginMessage').textContent='';toast('مرحباً بك في إدارة أزهى.')}
  catch(err){$('loginMessage').textContent=err.message}
  finally{b.disabled=false}
 };
 $('logoutBtn').onclick=()=>{token='';showAdmin();toast('تم تسجيل الخروج.')};
 $('categoryForm').onsubmit=async e=>{
  e.preventDefault();const f=new FormData(e.target);
  catalog.categories.push({id:uid(),title:String(f.get('title')).trim(),service:String(f.get('service'))});
  try{await saveCatalog();e.target.reset();drawAdmin();toast('تمت إضافة القسم.')}catch(err){toast(err.message)}
 };
 $('productForm').onsubmit=async e=>{
  e.preventDefault();const f=new FormData(e.target),file=f.get('media'),price=f.get('price')===''?null:Number(f.get('price')),old=f.get('old')===''?null:Number(f.get('old'));
  if(old!==null&&(price===null||old<=price)){toast('السعر القديم يجب أن يكون أكبر من السعر الجديد.');return}
  const b=e.target.querySelector('button');b.disabled=true;
  try{
   const editingId=e.target.dataset.editId||'';
   const existing=editingId?catalog.items.find(i=>i.id===editingId):null;
   const media=file&&file.size?await upload(file):(existing?.media||'');
   const packages=price===null?[]:[{quantity:Math.max(1,Number(f.get('quantity'))||1),ink:'',price,...(old===null?{}:{old})}];
   const updated={id:editingId||uid(),category:String(f.get('category')),title:String(f.get('title')).trim(),description:String(f.get('description')).trim(),kind:String(f.get('kind')),mediaType:file&&file.size?(file.type.startsWith('video/')?'video':'image'):(existing?.mediaType||'image'),media,packages};
   if(existing)catalog.items=catalog.items.map(i=>i.id===editingId?updated:i);else catalog.items.push(updated);
   await saveCatalog();e.target.reset();delete e.target.dataset.editId;e.target.querySelector('button[type="submit"]').textContent='حفظ المنتج أو العمل';drawAdmin();toast('تم حفظ المنتج أو العمل. نسبة التخفيض تظهر تلقائياً عند وجود سعر قديم.')}
  catch(err){toast(err.message)}finally{b.disabled=false}
 };
 $('slideForm').onsubmit=async e=>{
  e.preventDefault();const f=new FormData(e.target),file=f.get('image'),seconds=Math.max(3,Math.min(300,Number(f.get('seconds'))||7)),b=e.target.querySelector('button');b.disabled=true;
  try{const url=await upload(file);catalog.slides.push(url);catalog.slideSeconds=seconds;await saveCatalog();e.target.reset();f.get('seconds');drawAdmin();toast('تم رفع الخلفية وإضافتها إلى العرض المتغير.')}
  catch(err){toast(err.message)}finally{b.disabled=false}
 };
 $('benefitsForm').onsubmit=async e=>{
  e.preventDefault();const values=String(new FormData(e.target).get('benefits')).split('\n').map(x=>x.trim()).filter(Boolean);
  if(values.length>12||values.some(x=>x.length>140)){toast('أضف حتى 12 امتيازاً، وبحد أقصى 140 حرفاً لكل امتياز.');return}
  catalog.benefits=values;try{await saveCatalog();toast('تم حفظ امتيازات VIP.')}catch(err){toast(err.message)}
 };
 document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));
  document.querySelectorAll('.tab-panel').forEach(x=>x.hidden=x.id!==b.dataset.tab);
 });
 $('adminEntry').onclick=e=>{e.preventDefault();history.replaceState(null,'',location.pathname+'?admin=1');openAdmin()};
 $('closeAdmin').onclick=()=>$('adminDialog').close();
 $('closeOrder').onclick=()=>$('orderDialog').close();
 if(new URLSearchParams(location.search).get('admin')==='1')openAdmin();
 $('year').textContent=new Date().getFullYear();
 loadCatalog();
 if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
})();