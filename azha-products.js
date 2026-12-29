(()=>{'use strict';const cats={'print':'المطبوعات','offset':'الأوفست','signs':'اللافتات','handmade':'الأشغال اليدوية','advertising':'التصميم والدعاية','ramadan-ready':'الإمساكيات الجاهزة','ramadan-offset':'إمساكيات الأوفست'};const api=()=>window.azhaConnection;const can=()=>api()?.isAdmin()&&api()?.can('catalog_manage');const el=(t,s)=>{let e=document.createElement(t);if(s)e.textContent=s;return e};const btn=(s,f)=>{let e=el('button',s);e.type='button';e.className='button';e.onclick=f;return e};async function req(q='',method='GET',data,admin=false){const c=window.AZHA_CONFIG;const h={apikey:c.publishableKey,'Content-Type':'application/json',Prefer:'return=representation'};if(admin){if(!can())throw Error('غير مصرح');const t=JSON.parse(sessionStorage.getItem('azha-admin-session-v1')||'null')?.access_token;if(!t)throw Error('سجل الدخول');h.Authorization='Bearer '+t}const r=await fetch(c.supabaseUrl.replace(/\/$/,'')+'/rest/v1/azha_catalog_products'+q,{method,headers:h,body:data===undefined?undefined:JSON.stringify(data)});if(!r.ok)throw Error(await r.text());return r.json()}
const fields={name:'اسم المنتج',code:'كود الطلب',size:'الحجم',dimensions:'المقاسات',quantity:'الكمية',old_price:'السعر القديم',price:'السعر الجديد',color:'اللون',material:'الخامة',description:'الوصف',availability:'حالة التوفر',offer_start:'بداية العرض',offer_end:'نهاية العرض'};let dialog;function open(){if(!can())return;dialog?.remove();dialog=el('dialog');dialog.className='azpm';document.body.append(dialog);dialog.showModal();menu()};function head(title,back){dialog.replaceChildren(el('h2',title),btn('إغلاق',()=>dialog.close()));if(back)dialog.append(btn('رجوع',back))}function menu(){head('إدارة الأقسام والمنتجات');Object.entries(cats).forEach(([k,v])=>dialog.append(btn(v,()=>list(k))))}async function list(k){head(cats[k],menu);dialog.append(btn('إضافة منتج',()=>edit(k,{})));try{const rows=await req('?category=eq.'+k+'&order=created_at.desc','GET',undefined,true);for(const p of rows){const b=el('section');b.append(el('h3',p.name),el('p',p.published?'منشور':'مسودة'),btn('تعديل',()=>edit(k,p)),btn('نسخ',()=>edit(k,{...p,id:null,code:null,published:false})),btn('حذف',async()=>{if(confirm('حذف المنتج؟')){try{await req('?id=eq.'+p.id,'DELETE',undefined,true);list(k);refresh()}catch(e){alert(e.message)}}}));dialog.append(b)}}catch(e){dialog.append(el('p',e.message))}}
function edit(k,p){head('بيانات المنتج — '+cats[k],()=>list(k));const form=el('form'), inputs={};for(const [key,label] of Object.entries(fields)){let l=el('label',label),i=el(key==='description'?'textarea':'input');if(['quantity','price','old_price'].includes(key)){i.type='number';i.min='0';i.step=key==='quantity'?'1':'0.01'}if(key.startsWith('offer_'))i.type='date';i.value=p[key]??'';i.required=key==='name';inputs[key]=i;l.append(i);form.append(l)}const flags={};for(const [k,l] of Object.entries({featured:'عرض مميز',show_discount:'إظهار الخصم',published:'نشر للزبائن'})){let a=el('label',l),i=el('input');i.type='checkbox';i.checked=p[k]??(k==='show_discount');flags[k]=i;a.append(i);form.append(a)}let images=[...(p.images||[])];const pics=el('div');function draw(){pics.replaceChildren();images.forEach((url,i)=>{let im=el('img');im.src=url;pics.append(im,btn('رئيسية',()=>{images.unshift(...images.splice(i,1));draw()}),btn('إزالة',()=>{images.splice(i,1);draw()}))})}draw();let file=el('input');file.type='file';file.multiple=true;file.accept='image/*';form.append(el('label','صور المنتج'),pics,file);const collections={};for(const [key,label,keys] of [['specs','مواصفات إضافية',['name','value']],['variants','مقاسات متعددة',['size','code','price','quantity']]]){const arr=(p[key]||[]).map(x=>({...x}));collections[key]=arr;const box=el('div');function render(){box.replaceChildren();arr.forEach((r,i)=>{const row=el('section');keys.forEach(k=>{let a=el('input');a.placeholder=({name:'المواصفة',value:'القيمة',size:'المقاس',code:'الكود',price:'السعر',quantity:'الكمية'})[k];a.value=r[k]??'';a.oninput=()=>r[k]=a.value;row.append(a)});row.append(btn('حذف',()=>{arr.splice(i,1);render()}));box.append(row)})}render();form.append(el('h3',label),box,btn('إضافة',()=>{arr.push({});render()}))}const save=el('button','حفظ المنتج');save.className='button';form.append(save);form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{for(const f of file.files)images.push(await api().uploadMedia(f));const data={category:k,images,...collections};for(const [key,i] of Object.entries(inputs))data[key]=i.value===''?null:i.type==='number'?Number(i.value):i.value;for(const [key,i] of Object.entries(flags))data[key]=i.checked;await req(p.id?'?id=eq.'+p.id:'',p.id?'PATCH':'POST',data,true);list(k);refresh()}catch(e){alert(e.message)}finally{save.disabled=false}};dialog.append(form)}
function mount(){const nav=document.querySelector('#azhaV2 .az2-nav');if(!nav)return;let b=document.getElementById('azpm-admin');if(!can()){b?.remove();dialog?.close();return}if(!b){b=btn('إدارة الأقسام والمنتجات',open);b.id='azpm-admin';nav.append(b)}}
/* Public product display only. The catalog API, admin CRUD, storage and pricing
   are deliberately untouched. */
function offerActive(p){
  const today=new Date().toISOString().slice(0,10);
  return (!p.offer_start||p.offer_start<=today)&&(!p.offer_end||p.offer_end>=today);
}
function productImages(p){
  return Array.isArray(p.images)?p.images.filter(u=>typeof u==='string'&&u.trim()):[];
}
function productDetails(parent,p,active,withTitle=true){
  if(withTitle)parent.append(el('h3',p.name));
  for(const k of ['code','size','dimensions','quantity','color','material','description','availability']){
    if(p[k]!=null&&p[k]!=='')parent.append(el('p',fields[k]+': '+p[k]));
  }
  const prices=el('div');prices.className='azpm-prices';
  prices.append(el('strong',p.price==null?'السعر عند الطلب':p.price+' د.ل'));
  if(active&&p.old_price>p.price&&p.price!=null)prices.append(el('del',p.old_price+' د.ل'));
  parent.append(prices);
  for(const s of p.specs||[])if(s.name&&s.value)parent.append(el('p',s.name+': '+s.value));
  for(const v of p.variants||[])if(v.size)parent.append(el('p',[v.size,v.code,v.price,v.quantity].filter(x=>x!=null&&x!=='').join(' | ')));
}
function photoButton(url,name,label,callback,extraClass=''){
  const button=el('button');button.type='button';button.className='azpm-photo-trigger '+extraClass;
  button.setAttribute('aria-label',label);
  const image=el('img');image.src=url;image.alt=name||'صورة المنتج';image.loading='lazy';image.decoding='async';
  button.append(image);button.addEventListener('click',callback);
  return button;
}
function openProduct(p,initialIndex=0,opener=document.activeElement){
  if(document.getElementById('azpm-product-view'))return;
  const images=productImages(p),active=offerActive(p);
  const view=el('dialog');view.id='azpm-product-view';view.className='azpm-view';view.dir='rtl';
  view.setAttribute('aria-labelledby','azpm-view-title');
  const head=el('header');head.className='azpm-view-head';
  const title=el('h2',p.name);title.id='azpm-view-title';
  const close=btn('إغلاق ✕',()=>dismiss());close.classList.add('azpm-view-close');
  head.append(title,close);view.append(head);
  const layout=el('div');layout.className='azpm-view-layout';
  const details=el('div');details.className='azpm-view-details';
  details.append(el('h3','تفاصيل المنتج'));productDetails(details,p,active,false);
  if(images.length){
    const gallery=el('div');gallery.className='azpm-view-gallery';
    const surface=el('div');surface.className='azpm-view-image';
    const photo=el('img');photo.alt=p.name||'صورة المنتج';photo.decoding='async';surface.append(photo);
    gallery.append(surface);
    const controls=el('div');controls.className='azpm-view-controls';
    const prev=btn('السابق',()=>select(index-1)),next=btn('التالي',()=>select(index+1));
    const count=el('span');count.setAttribute('aria-live','polite');
    const galleryThumbs=el('div');galleryThumbs.className='azpm-thumbs';
    const original=el('a','فتح الصورة الأصلية');original.className='azpm-original';original.target='_blank';original.rel='noopener noreferrer';
    const buttons=[];
    let index=0;
    function select(i){
      index=(i+images.length)%images.length;
      photo.src=images[index];photo.alt=(p.name||'صورة المنتج')+' — '+(index+1)+' / '+images.length;
      count.textContent=(index+1)+' / '+images.length;
      buttons.forEach((button,j)=>button.setAttribute('aria-pressed',String(index===j)));
      try{
        const url=new URL(images[index],document.baseURI);
        original.hidden=!['https:','http:'].includes(url.protocol);
        if(!original.hidden)original.href=url.href;else original.removeAttribute('href');
      }catch{original.hidden=true;original.removeAttribute('href');}
    }
    if(images.length>1){
      controls.append(prev,count,next);gallery.append(controls);
      images.forEach((url,i)=>{
        const button=photoButton(url,'','عرض الصورة '+(i+1),()=>select(i),'azpm-thumb-trigger');
        buttons.push(button);galleryThumbs.append(button);
      });
      gallery.append(galleryThumbs);
      view.addEventListener('keydown',e=>{
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
          e.preventDefault();select(index+(e.key==='ArrowLeft'?1:-1));
        }
      });
    }
    gallery.append(original);select(Math.min(Math.max(initialIndex,0),images.length-1));layout.append(gallery);
  }else layout.classList.add('azpm-view-no-photo');
  layout.append(details);view.append(layout);
  let cleaned=false;
  function cleanup(){
    if(cleaned)return;cleaned=true;view.remove();
    if(opener&&opener.isConnected&&typeof opener.focus==='function')opener.focus({preventScroll:true});
  }
  function dismiss(){if(typeof view.close==='function'&&view.open)view.close();else cleanup();}
  view.addEventListener('close',cleanup,{once:true});
  view.addEventListener('click',e=>{
    if(e.target!==view)return;
    const rect=view.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dismiss();
  });
  document.body.append(view);
  if(typeof view.showModal==='function')view.showModal();
  else{view.setAttribute('open','');view.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss();});}
  close.focus({preventScroll:true});
}
function card(p){
  const b=el('article');b.className='azpm-card';
  const active=offerActive(p),images=productImages(p);
  let mainButton;
  if(images.length){
    const wrap=el('div');wrap.className='azpm-photo';
    mainButton=photoButton(images[0],p.name,'فتح صورة وتفاصيل '+p.name,()=>openProduct(p,0,mainButton));
    wrap.append(mainButton);
    if(p.show_discount&&active&&p.old_price>p.price&&p.price!=null){
      const s=el('strong','خصم '+Math.round(100*(1-p.price/p.old_price))+'%');s.className='azpm-discount';wrap.append(s);
    }
    b.append(wrap);
    if(images.length>1){
      const thumbs=el('div');thumbs.className='azpm-thumbs';
      images.forEach((url,i)=>{
        const button=photoButton(url,'','فتح الصورة '+(i+1)+' من '+images.length,()=>openProduct(p,i,button),'azpm-thumb-trigger');
        thumbs.append(button);
      });b.append(thumbs);
    }
  }
  const details=el('div');details.className='azpm-card-details';productDetails(details,p,active);b.append(details);
  const more=btn(images.length?'عرض الصور والتفاصيل':'عرض التفاصيل',()=>openProduct(p,0,more));
  more.classList.add('azpm-more');b.append(more);
  b.addEventListener('click',e=>{
    if(e.target.closest('button,a,input,select,textarea'))return;
    if(window.getSelection&&String(window.getSelection()).trim())return;
    openProduct(p,0,mainButton||more);
  });
  return b;
}
async function refresh(){try{const rows=await req('?published=eq.true&order=created_at.desc');const root=document.getElementById('azpm-public');if(!root)return;root.replaceChildren();const featured=rows.filter(p=>p.featured);if(featured.length){root.append(el('h2','العروض المميزة'));const g=el('div');g.className='azpm-grid';featured.forEach(p=>g.append(card(p)));root.append(g)}for(const [k,n] of Object.entries(cats)){const items=rows.filter(p=>p.category===k);if(!items.length)continue;root.append(el('h2',n));const g=el('div');g.className='azpm-grid';items.forEach(p=>g.append(card(p)));root.append(g)}}catch(e){console.warn('AZHA catalog',e)}}function init(){const home=document.getElementById('homeView');if(home&&!document.getElementById('azpm-public')){const root=el('section');root.id='azpm-public';home.append(root)}refresh();mount();window.addEventListener('azha-admin-session',()=>setTimeout(mount,0));window.addEventListener('azha-admin-view',()=>setTimeout(mount,0))}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();})();
