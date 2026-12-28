'use strict';

window.azhaStudio = (() => {
  const api = window.azhaConnection;
  const byId = id => document.getElementById(id);
  const money = new Intl.NumberFormat('ar-LY',{maximumFractionDigits:2});
  const catalogRoot = byId('studioCatalog');
  const admin = byId('studioAdmin');
  const form = byId('orderForm');
  const finance = byId('studioFinance');
  const selectionBox = byId('studioSelection');
  const categories = [
    {id:'print',title:'المطبوعات',service:'print'},
    {id:'offset',title:'طباعة أوفست',service:'offset-print'},
    {id:'signs',title:'اللافتات',service:'signs'},
    {id:'handmade',title:'الأشغال اليدوية',service:'handmade'},
    {id:'advertising',title:'التصميم والدعاية',service:'design'},
    {id:'ramadan',title:'إمساكيات جاهزة',service:'ready'},
    {id:'ramadan-offset',title:'أوفست الإمساكيات',service:'offset'}
  ];
  const readyQuantities = [100,200,300,400,500];
  const initialReadyPrices = [[100,'black',45],[100,'color',65],[500,'black',200],[500,'color',300]]
    .map(([quantity,ink,price])=>({quantity,ink,price,old:null}));
  const pending = ['جديد','قيد الانتظار'];
  const active = ['مقبول','قيد الإنجاز','قيد التجهيز','بانتظار الموافقة على البروفة','معتمد للطباعة'];
  const done = ['تم الإنجاز','جاهز للتسليم'];
  const queues = [
    ['كل الطلبات',order=>!order.archivedAt && !['مؤرشف','تم التسليم'].includes(order.status)],
    ['قيد الإنشاء',order=>!order.archivedAt&&pending.includes(order.status)],
    ['قيد التنفيذ',order=>!order.archivedAt&&active.includes(order.status)],
    ['تم التنفيذ',order=>done.includes(order.status) && !order.archivedAt],
    ['تم الاستلام',order=>order.status === 'تم التسليم'],
    ['حجوزات الإمساكيات',order=>Boolean(order.ramadanQueue)],
    ['المؤرشف',order=>Boolean(order.archivedAt) || ['مؤرشف','تم التسليم'].includes(order.status)],
    ['غير المقبول',order=>!order.archivedAt&&order.status === 'غير مقبول']
  ];
  const ramadanStages = [
    ['بانتظار الموافقة',order=>!order.archivedAt&&pending.includes(order.status)],
    ['قيد التجهيز',order=>!order.archivedAt&&active.includes(order.status)],
    ['تم التجهيز — جاهزة للتسليم',order=>!order.archivedAt&&done.includes(order.status)],
    ['تم التسليم',order=>order.status==='تم التسليم'],
    ['المؤرشفة',order=>Boolean(order.archivedAt)||order.status==='مؤرشف'],
    ['الطلبيات الملغاة',order=>!order.archivedAt&&order.status==='غير مقبول']
  ];
  let ramadanView=false;
  let ramadanCatalogView=false;
  let ramadanStage=0;
  window.addEventListener('azha-admin-view',event=>{
    ramadanCatalogView=event.detail==='ramadan_products';
    if(signedIn && (ramadanCatalogView || event.detail==='catalog')) drawAdmin();
  });
  window.addEventListener('azha-admin-view',event=>{
    ramadanView=event.detail==='ramadan';
    if (!signedIn || (!ramadanView && event.detail!=='orders')) return;
    if (ramadanView) ramadanStage=0;
    byId('filter').value='';
    drawAdmin();
    drawOrders();
  });
  window.addEventListener('azha-booking-stage',event=>{
    if(!signedIn)return;
    const stage=event.detail;
    if(ramadanView)ramadanStage=({'قيد التجهيز':1,'جاهز للتسليم':2,'تم التسليم':3,'غير مقبول':5,'مؤرشف':4})[stage]??0;
    else queue=({'قيد التجهيز':2,'جاهز للتسليم':3,'تم التسليم':4,'غير مقبول':7,'مؤرشف':6})[stage]??queue;
    byId('filter').value='';
    drawAdmin();
  });
  const defaults = {categories:[],items:[],slides:[],words:'',slideSeconds:7,hiddenCategories:[],fonts:[],font:'system',categoryGalleries:{},readyPackages:[],benefits:[],appearance:{}};
  const fonts = [['system','خط المتجر الحالي'],['bold','بولد'],['Cairo','القاهرة'],['Tajawal','تجوال'],
    ['Noto Sans Arabic','نوتو سانس عربي'],['Noto Kufi Arabic','نوتو كوفي عربي']];
  const slideImage = byId('storeSlide');
  const defaultSlide = {url:slideImage.getAttribute('src'),alt:slideImage.alt};
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const motionEnabled = key => window.azhaMotion ? window.azhaMotion.isEnabled(key) : !reduceMotion.matches;
  let onHeroMotionChange = null;
  window.addEventListener('azha-motion-change', () => onHeroMotionChange?.());
  let fontRender = 0;
  const cardTimers = [];
  let fontFace;
  let settings = structuredClone(defaults);
  let revision = 0;
  let selected = null;
  let queue = 0;
  let signedIn = false;
  let slideTimer;
  let bellTimer;
  let bellContext;
  let bellMinutes = 60;
  let reminderEnabled = false;
  let catalogReady = false;

  const local = (key,fallback) => {
    try {return JSON.parse(localStorage.getItem(key)) ?? fallback;} catch {return fallback;}
  };

  function el(tag,text='',className='') {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function button(label,handle) {
    const item = el('button',label);
    item.type = 'button';
    item.className = 'button light';
    item.onclick = handle;
    return item;
  }

  function field(form,label,name,type='text',value='') {
    const wrapper = el('label',label);
    const input = el(type === 'textarea' ? 'textarea' : 'input');
    if (type !== 'textarea') input.type = type;
    input.name = name;
    if (type !== 'file') input.value = value ?? '';
    wrapper.append(input);
    form.append(wrapper);
    return input;
  }

  function selectField(form,label,name,options,value) {
    const wrapper = el('label',label);
    const input = el('select');
    input.name = name;
    for (const [key,title] of options) input.add(new Option(title,key));
    input.value = value ?? options[0]?.[0] ?? '';
    wrapper.append(input);
    form.append(wrapper);
    return input;
  }

  function can(permission) {
    return signedIn && canAdmin(permission);
  }

  function publicMedia(value) {
    if (!value) return '';
    if (!api.live && /^data:(image\/(png|webp|jpeg|gif)|video\/(mp4|webm));base64,/i.test(value)) return value;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }

  function previewMedia(url,kind,title) {
    const safe = publicMedia(url);
    if (!safe) return null;
    const media = el(kind === 'video' ? 'video' : 'img');
    media.src = safe;
    if (kind === 'video') {
      media.controls = true;
      media.preload = 'metadata';
      media.setAttribute('aria-label',title);
    } else {
      media.alt = title;
      media.loading = 'lazy';
    }
    return media;
  }

  function storeCategories(includeHidden = false) {
    const records = new Map(categories.map(category=>[category.id,category]));
    for (const category of settings.categories) records.set(category.id,category);
    return Array.from(records.values()).filter(category=>includeHidden || !settings.hiddenCategories.includes(category.id));
  }

  function family(item) {
    return storeCategories().find(category=>category.id === item.category);
  }

  function packagePrice(line) {
    const parts = [];
    if (line.price == null) return el('span','عرض سعر');
    if (line.old > line.price) {
      parts.push(el('del',money.format(line.old) + ' د.ل'));
      const percent = Math.round((1-line.price/line.old)*100);
      if (percent) parts.push(el('span','خصم ' + percent + '٪'));
    }
    parts.push(el('strong',money.format(line.price) + ' د.ل'));
    const result = el('span');
    result.className = 'studio-price';
    result.append(...parts);
    return result;
  }

  function drawBenefits() {
    const target = byId('vipBenefits');
    if (!target) return;
    const values = Array.isArray(settings.benefits) ? settings.benefits.filter(x=>typeof x==='string' && x.trim()) : [];
    const list = el('ul');
    list.append(...values.map(value=>el('li',value)));
    target.replaceChildren(list);
    target.hidden = !values.length;
  }

  const offerActive = item => !item.offerEnd || Date.parse(item.offerEnd)>Date.now();
  const available = id => {const item=settings.items.find(i=>i.id===id);return !id || Boolean(item && offerActive(item));};
  function applyAppearance(){
    for(const [key,css] of [['primary','--azha-primary'],['accent','--azha-accent']]){
      const value=settings.appearance?.[key];
      if(/^#[0-9a-f]{6}$/i.test(value||''))document.documentElement.style.setProperty(css,value);
      else document.documentElement.style.removeProperty(css);
    }
  }
  function editAppearance(){
    edit('ألوان المتجر',form=>{
      field(form,'لون العناوين والأزرار','primary','color',settings.appearance?.primary||'#7030A0');
      field(form,'لون التمييز','accent','color',settings.appearance?.accent||'#D60087');
      form.append(button('استعادة الألوان الأصلية',async()=>{try{await updateCatalog({...settings,appearance:{}});dialog.close();}catch(e){report.textContent=e.message;}}));
    },inputs=>updateCatalog({...settings,appearance:{primary:inputs.primary.value,accent:inputs.accent.value}}));
  }
  function drawCatalog() {
    applyAppearance();
    const all = storeCategories();
    const hasRamadan=all.some(category=>category.id==='ramadan');
    if(window.azhaSeasonalCampaign){
      const newHero=window.azhaSeasonalCampaign.sync(hasRamadan);
      Object.assign(defaultSlide,newHero);
    }else byId('ramadanSeason').hidden=!hasRamadan;
    document.querySelectorAll('[data-studio-section]').forEach(section=>section.remove());
    const staticIds = new Set(categories.map(category=>category.id));
    byId('studioPortfolio').hidden = !all.some(category=>!staticIds.has(category.id) || !byId(category.id));
    for (const category of categories) {
      const section = byId(category.id);
      if (!section) continue;
      const current = all.find(entry=>entry.id===category.id);
      section.hidden = !current || category.id === 'ramadan';
      const heading = section.querySelector('h2,h3');
      if (heading && current) {
        heading.dataset.originalTitle ||= heading.textContent;
        heading.textContent = settings.categories.some(entry=>entry.id===category.id) ? current.title : heading.dataset.originalTitle;
      }
    }
    for (const category of all) {
      const items = settings.items.filter(item=>item.category === category.id && offerActive(item));
      if (!items.length && staticIds.has(category.id) && category.id !== 'ramadan-offset') continue;
      const section = el('section');
      section.dataset.studioSection = 'true';
      section.className = 'wrap section studio-section';
      section.id = 'studio-' + category.id;
      section.append(el('h3',category.title));
      const cards = el('div');
      cards.className = 'studio-grid';
      cards.append(...items.map(item=>makeItemCard(item,category)));
      section.append(cards);
      if (category.id === 'ramadan-offset') {
        section.append(el('p','تصميم خاص وطباعة أوفست بكميات تبدأ من ألف نسخة ومضاعفاتها. يمكنك إرفاق أي صور أو شعار تريد إدخاله في التصميم.'));
        section.append(button('اطلب أوفست بتصميم خاص',()=>{
          clearSelection();
          byId('service').value = 'offset';
          changeService();
          jumpToOrder();
        }));
        byId('ramadan').after(section);
      } else {
        const target = byId(category.id);
        if (target) target.after(section);
        else catalogRoot.append(section);
      }
    }
    drawCategoryLinks();
    drawHero();
    drawBenefits();
    drawFont();
    byId('serviceSearch').dispatchEvent(new Event('input'));
  }

  function readyPriceTable(packages) {
    const scroll = el('div');
    scroll.className = 'ramadan-table-wrap';
    const table = el('table');
    table.className = 'ramadan-prices';
    const heading = table.createTHead().insertRow();
    ['الكمية','طباعة البيانات بالأسود','طباعة البيانات بالألوان'].forEach(label=>{
      const cell = el('th',label);
      cell.scope = 'col';
      heading.append(cell);
    });
    const body = table.createTBody();
    for (const amount of readyQuantities) {
      const row = body.insertRow();
      const count = el('th',money.format(amount));
      count.scope = 'row';
      row.append(count);
      for (const ink of ['black','color']) {
        const line = packages.find(entry=>entry.quantity === amount && entry.ink === ink);
        const cell = row.insertCell();
        cell.append(line ? packagePrice(line) : el('span','—'));
      }
    }
    scroll.append(table);
    return scroll;
  }

  function readyCardActions(card,item,closePreview) {
    const lines = item.packages.filter(line=>readyQuantities.includes(line.quantity) && line.price!=null);
    const book = button('اختيار هذه الإمساكية',()=>{
      if (!offerActive(item)) return;
      closePreview?.();
      window.azhaRamadan.choose(item,lines);
    });
    book.disabled = !lines.length;
    card.append(book);
    // The full price table is deliberately omitted from the customer card.
    window.azhaReadyAvailability?.mount(card,item.id,book,Boolean(item.designCode));
  }

  function showReadyDesign(item,source) {
    const dialog=byId('readyDesignPreview');
    const body=byId('readyDesignContents');
    byId('readyDesignTitle').textContent=item.title;
    body.replaceChildren();
    if (source) {
      const photo=el('img');
      photo.src=source;
      photo.alt=item.title;
      body.append(photo);
    }
    if (item.designCode) body.append(el('p','رقم الإمساكية '+item.designCode,'ready-design-code'));
    if (item.description) body.append(el('p',item.description));
    readyCardActions(body,item,()=>dialog.close());
    dialog.showModal();
  }

  function enableReadyPreview(media,item,wrap) {
    if (media.tagName!=='IMG') return;
    const open=button('',()=>showReadyDesign(item,media.src));
    open.className='ready-design-image';
    open.setAttribute('aria-label','عرض الإمساكية '+(item.designCode || item.title));
    open.append(media);
    wrap.append(open);
  }

  function updateClock(clock){const ms=Date.parse(clock.dataset.end)-Date.now();if(ms<=0){clock.closest('article').hidden=true;return;}const n=Math.ceil(ms/1000);clock.textContent=`ينتهي العرض خلال ${Math.floor(n/86400)} يوم · ${Math.floor(n%86400/3600)} ساعة · ${Math.floor(n%3600/60)} دقيقة · ${n%60} ثانية`;}
  setInterval(()=>document.querySelectorAll('.azha-offer-clock').forEach(updateClock),1000);
  function makeItemCard(item,category) {
    const card = el('article');
    card.className = 'panel studio-card';
    if(item.offerEnd){const clock=el('p','','azha-offer-clock');clock.dataset.end=item.offerEnd;card.dataset.offerId=item.id;card.append(clock);updateClock(clock);}
    const ready = item.kind==='product' && category.id==='ramadan';
    const media = previewMedia(item.media,item.mediaType,item.title);
    if (media) {
      const mediaWrap = el('div');
      mediaWrap.className = 'studio-media-wrap';
      if (ready && media.tagName==='IMG') enableReadyPreview(media,item,mediaWrap);
      else mediaWrap.append(media);
      const discounts = (item.packages || []).filter(line=>line.price != null && line.old > line.price)
        .map(line=>Math.round((1-line.price/line.old)*100)).filter(value=>value>0);
      if (discounts.length) mediaWrap.append(el('span','خصم يصل إلى ' + Math.max(...discounts) + '٪','studio-discount-badge'));
      card.append(mediaWrap);
    } else if (item.kind === 'product') {
      const mediaWrap = el('div');
      mediaWrap.className = 'studio-media-wrap';
      const photo = el('img');
      photo.src = byId(category.id)?.querySelector('img')?.getAttribute('src') || 'images/hero.webp';
      photo.alt = item.title;
      photo.loading = 'lazy';
      if (ready) enableReadyPreview(photo,item,mediaWrap);
      else mediaWrap.append(photo);
      const discounts = (item.packages || []).filter(line=>line.price != null && line.old > line.price)
        .map(line=>Math.round((1-line.price/line.old)*100)).filter(value=>value>0);
      if (discounts.length) mediaWrap.append(el('span','خصم يصل إلى ' + Math.max(...discounts) + '٪','studio-discount-badge'));
      card.append(mediaWrap);
    }
    card.append(el('h4',ready && item.designCode ? 'إمساكية رقم '+item.designCode : item.title));
    if (!ready && item.description) card.append(el('p',item.description));
    if (ready) readyCardActions(card,item);
    else if (item.kind === 'product') {
      const options = item.packages.length ? item.packages : [{quantity:0,ink:'',price:null}];
      for (const line of options) {
        const label = line.quantity
          ? money.format(line.quantity) + ' نسخة' + ({black:' · أسود',color:' · ألوان'}[line.ink] || '')
          : 'اطلب عرض سعر';
        const row = el('div');
        row.className = 'studio-package';
        row.append(button(label,()=>{
          choose(item,line);
        }),packagePrice(line));
        card.append(row);
      }
    }
    return card;
  }

  function gallerySlides(category) {
    const custom = settings.categoryGalleries[category.id];
    const configured = (custom?.photos || []).map(url=>publicMedia(url)).filter(Boolean);
    const existing = settings.items.filter(item=>item.category===category.id && item.mediaType==='image')
      .map(item=>publicMedia(item.media)).filter(Boolean);
    const sample = byId(category.id)?.querySelector('img')?.getAttribute('src');
    return { photos:[...new Set(configured.length ? configured : existing.length ? existing : sample ? [sample] : [])],
      seconds:custom?.seconds || 7 };
  }

  function drawCategoryLinks() {
    const list = document.querySelector('.services');
    const menu = byId('storeMenuCategories');
    for (const timer of cardTimers.splice(0)) clearInterval(timer);
    menu.replaceChildren();
    list.replaceChildren();
    for (const category of storeCategories()) {
      const href = category.id==='ramadan' ? '#ramadan' : '#gallery-' + category.id;
      const menuLink = el('a',category.title);
      menuLink.href = href;
      menu.append(menuLink);
      const card = el('a');
      card.href = href;
      card.dataset.category = category.id;
      card.className = 'service gallery-card';
      const title = el('strong',category.title);
      title.className = 'gallery-card-title';
      const {photos,seconds} = gallerySlides(category);
      if (photos.length) {
        const image = el('img');
        image.alt = '';
        image.loading = 'lazy';
        image.src = photos[0];
        card.append(image);
        if (photos.length > 1) {
          let index = 0;
          cardTimers.push(setInterval(()=>{
            if (!motionEnabled('cards') || document.hidden || card.closest('[hidden]')) return;
            index = (index + 1) % photos.length;
            image.src = photos[index];
          },seconds * 1000));
        }
      }
      card.append(title);
      list.append(card);
    }
    window.dispatchEvent(new Event('azha-catalog-rendered'));
  }

  function showGallery(id) {
    const root = byId('categoryBody');
    const booking = byId('ramadanBooking');
    const category = storeCategories().find(entry=>entry.id===id);
    const heading = el('h1',category?.title || 'القسم غير متاح');
    heading.id = 'categoryTitle';
    root.replaceChildren(heading);
    booking.hidden = category?.id !== 'ramadan';
    if (!category) return;
    if (category.id === 'ramadan') {
      const instructions = el('p','الإمساكيات الجاهزة مطبوعة مسبقًا بأربعة ألوان. نطبع بيانات المحل أو الشركة وأرقام الهواتف في الخانة المخصصة، بالأسود أو بالألوان.');
      root.append(instructions,el('p','اختر رقم الإمساكية من الصور. حدد الكمية وطباعة البيانات، وسيظهر السعر مباشرة. يمكنك إضافة أكثر من موديل إلى حجز واحد.'));
      const offset = el('a','شاهد أوفست الإمساكيات بتصميم خاص');
      offset.href = '#gallery-ramadan-offset';
      offset.className = 'button light';
      root.append(offset);
      const link = el('a','انتقل إلى نموذج الحجز');
      link.href = '#ramadan-booking';
      link.className = 'button';
      root.append(link);
    } else if (category.id === 'ramadan-offset') {
      root.append(el('p','إمساكية بتصميم خاص لك بالكامل. اختر الصور والألوان والشعار، وأرفق المواد التي تريد طباعتها. نطبع بالأوفست بدءًا من 1,000 نسخة وبمضاعفات الألف.'));
      const ready = el('a','شاهد الإمساكيات الجاهزة من 100 إلى 500 نسخة');
      ready.href = '#ramadan';
      ready.className = 'button light';
      root.append(ready);
    }
    const grid = el('div');
    grid.className = 'studio-grid category-media' + (id==='ramadan' ? ' ramadan-simple-grid' : '');
    const items = settings.items.filter(item=>item.category===id && offerActive(item));
    if(id==='ramadan') items.sort((a,b)=>Number(a.designCode||Infinity)-Number(b.designCode||Infinity));
    const shown = new Set(items.filter(item=>item.mediaType==='image').map(item=>publicMedia(item.media)));
    for (const src of (id==='ramadan' ? [] : gallerySlides(category).photos)) {
      if (shown.has(src)) continue;
      const card = el('article');
      card.className = 'panel studio-card';

      const image = el('img');
      image.src = src;
      image.alt = category.title;
      image.loading = 'lazy';
      card.append(image);
      grid.append(card);
    }
    grid.append(...items.map(item=>makeItemCard(item,category)));
    if (!items.length && !grid.children.length) {
      grid.append(el('p',id==='ramadan' ? 'لم تُضف تصاميم الإمساكيات بعد. ستظهر هنا الصور والأسعار التي يضيفها المدير.' : 'لا توجد أعمال مضافة في هذا القسم حتى الآن.'));
    }
    root.append(grid);
    if (id!=='ramadan') root.append(button('اطلب الأسعار أو المنتجات',()=>{
      clearSelection();
      chooseService(category.service);
      form.elements.specs.value = category.title + ' · ';
      jumpToOrder();
    }));
  }

  function drawHero() {
    clearTimeout(slideTimer);
    const words = settings.words.split(/[،,\n]+/).map(value=>value.trim()).filter(Boolean);
    const banner = byId('studioWords');
    banner.replaceChildren(...words.map(word=>el('span',word)));
    banner.hidden = !words.length;
    const configuredSlides = settings.slides.map(line=>{
      const [url,seconds] = line.split(/\s+\|\s+/);
      return {url:publicMedia(url),seconds:Number(seconds) || settings.slideSeconds};
    }).filter(slide=>slide.url);
    const slides = configuredSlides.length ? configuredSlides : [{url:defaultSlide.url,seconds:settings.slideSeconds}];
    slideImage.parentElement.classList.toggle('has-slides',Boolean(slides.length));
    byId('slideControls').hidden = slides.length < 2;
    let index = 0;
    let manualPaused = false;
    const pause = byId('pauseSlides');

    function show() {
      clearTimeout(slideTimer);
      const current = slides[index];
      slideImage.src = current?.url || defaultSlide.url;
      slideImage.alt = current ? 'صورة من معرض أزهى ' + (index + 1) : defaultSlide.alt;
      slideImage.classList.remove('is-changing');
      requestAnimationFrame(()=>slideImage.classList.add('is-changing'));
      schedule();
    }

    function schedule() {
      clearTimeout(slideTimer);
      const allowed = motionEnabled('decorations');
      const paused = manualPaused || !allowed;
      pause.textContent = paused ? 'تشغيل' : 'إيقاف';
      pause.setAttribute('aria-label',paused ? 'تشغيل تبديل الصور' : 'إيقاف تبديل الصور');
      pause.disabled = !allowed;
      pause.title = allowed ? '' : 'فعّل الزخارف المتحركة من إعدادات الحركات';
      if (slides.length > 1 && !paused) slideTimer = setTimeout(()=>{
        if (motionEnabled('decorations') && !manualPaused) move(1);
      },(slides[index]?.seconds || settings.slideSeconds)*1000);
    }

    function move(offset) {
      index = (index + offset + slides.length) % slides.length;
      show();
    }
    byId('previousSlide').onclick = ()=>move(-1);
    byId('nextSlide').onclick = ()=>move(1);
    pause.onclick = ()=>{if (motionEnabled('decorations')) { manualPaused = !manualPaused; schedule(); }};
    onHeroMotionChange = schedule;
    show();
  }

  async function drawFont() {
    const request = ++fontRender;
    const root = document.documentElement;
    root.style.removeProperty('--azha-font');
    delete root.dataset.fontWeight;
    if (fontFace) document.fonts.delete(fontFace);
    if (settings.font === 'bold') root.dataset.fontWeight = 'bold';
    else if (fonts.slice(2).some(([key])=>key===settings.font)) {
      let stylesheet = byId('azhaGoogleFont');
      if (!stylesheet) {
        stylesheet = el('link');
        stylesheet.id = 'azhaGoogleFont';
        stylesheet.rel = 'stylesheet';
        document.head.append(stylesheet);
      }
      stylesheet.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(settings.font) + ':wght@400;600;700;800&display=swap';
      root.style.setProperty('--azha-font',JSON.stringify(settings.font));
    } else {
      const font = settings.fonts.find(entry=>entry.id===settings.font);
      if (!font || !document.fonts || !window.FontFace) return;
      try {
        const url = safeFont(font.url);
        if (!url) return;
        const face = await new FontFace('AzhaUpload','url(' + JSON.stringify(url) + ')').load();
        if (request !== fontRender) return;
        document.fonts.add(face);
        fontFace = face;
        root.style.setProperty('--azha-font','AzhaUpload');
      } catch {}
    }
  }

  function choose(item,line) {
    const category = family(item);
    const service = category.service;
    if (!catalogReady || !offerActive(item)) return;
    clearSelection();
    byId('service').value = service;
    changeService();
    form.elements.requestType.value = 'purchase';
    showRequestType();
    form.elements.specs.value = '';
    if (!line.quantity) {
      form.elements.specs.value = item.title + ' · ';
    } else {
      for (const id of ['readyFields','quantityFields','quoteFields']) byId(id).hidden = true;
      form.elements.specs.required = false;
      form.elements.quoteQuantity.required = false;
    }
    selected = {productId:item.id,productTitle:item.title,service,quantity:line.quantity,
      ink:line.ink || '',design:'',price:line.price ?? null,oldPrice:line.old ?? null};
    if (!line.quantity && ['ready','offset'].includes(service)) {
      clearSelection();
      return;
    }
    selectionBox.replaceChildren(el('strong',item.title),button('إلغاء اختيار المنتج',clearSelection));
    selectionBox.hidden = false;
    updateSummary();
    jumpToOrder();
  }

  function clearSelection() {
    if (!selected) return;
    selected = null;
    selectionBox.hidden = true;
    changeService();
  }

  byId('service').addEventListener('change',clearSelection);
  byId('designs').addEventListener('click',()=>{if (selected) clearSelection();},true);
  document.querySelectorAll('[data-service]').forEach(link=>link.addEventListener('click',clearSelection,true));

  const dialog = el('dialog');
  const editor = el('form');
  const title = el('h3');
  const controls = el('div');
  controls.className = 'actions';
  const report = el('p');
  report.setAttribute('role','status');
  const save = el('button','حفظ');
  save.className = 'button';
  save.type = 'submit';
  controls.append(save,button('إغلاق',()=>dialog.close()));
  editor.append(title);
  dialog.append(editor);
  document.body.append(dialog);

  function edit(label,fill,commit) {
    editor.replaceChildren(title);
    title.textContent = label;
    report.textContent = '';
    fill(editor);
    editor.append(report,controls);
    editor.onsubmit = async event => {
      event.preventDefault();
      save.disabled = true;
      try {await commit(editor.elements);dialog.close();} catch (error) {report.textContent = error.message;}
      finally {save.disabled = false;}
    };
    dialog.showModal();
  }

  async function updateCatalog(next) {
    if (!can('catalog_manage')) throw Error('صلاحية إدارة المحتوى مطلوبة.');
    if (api.live) {
      const {readyPackages,...content} = next;
      content.readyPackages = readyPackages;
      revision = await api.adminRpc('azha_save_catalog',{p_revision:revision,p_content:content});
    }
    else localStorage.setItem('azha-studio-v1',JSON.stringify(next));
    settings = next;
    drawCatalog();
    drawAdmin();
  }

  function editCategory(existing) {
    edit(existing ? 'تعديل القسم' : 'إضافة قسم',form=>{
      const name = field(form,'اسم القسم','title','text',existing?.title);
      name.required = true;
      name.maxLength = 70;
      const service = selectField(form,'طريقة الطلب','service',categories.map(category=>[category.service,category.title]),existing?.service || 'print');
      service.disabled = categories.some(category=>category.id===existing?.id);
    },inputs=>{
      const title = inputs.title.value.trim();
      if (!title) throw Error('اكتب اسم القسم.');
      const category = {id:existing?.id || crypto.randomUUID(),title,service:inputs.service.value};
      const values = [...settings.categories.filter(item=>item.id!==category.id),category];
      return updateCatalog({...settings,categories:values});
    });
  }

  function editGallery(category) {
    const current = settings.categoryGalleries[category.id] || {photos:[],seconds:7};
    edit('صور قسم ' + category.title,form=>{
      field(form,'روابط الصور، رابط في كل سطر','photos','textarea',current.photos.join('\n'));
      const uploads = field(form,'أو ارفع صورًا من جهازك','upload','file');
      uploads.accept = 'image/jpeg,image/png,image/webp,image/gif';
      uploads.multiple = true;
      const timer = field(form,'مدة عرض كل صورة بالثواني','seconds','number',current.seconds);
      timer.required = true;
      timer.min = 3;
      timer.max = 300;
    },async inputs=>{
      const photos = inputs.photos.value.split('\n').map(line=>line.trim()).filter(Boolean);
      if (photos.some(url=>!publicMedia(url))) throw Error('ضع رابط HTTPS مباشرًا لكل صورة.');
      for (const file of inputs.upload.files) {
        if (!file.type.startsWith('image/')) throw Error('سلايدر القسم يقبل الصور، وأضف الفيديو من شاشة المنتجات والأعمال.');
        photos.push(await mediaValue({upload:{files:[file]}}));
      }
      const gallery = {photos:[...new Set(photos)],seconds:Number(inputs.seconds.value)};
      return updateCatalog({...settings,categoryGalleries:{...settings.categoryGalleries,[category.id]:gallery}});
    });
  }

  function parsePackages(value,service) {
    const lines = value.split('\n').map(line=>line.trim()).filter(Boolean);
    const western = value=>String(value ?? '').replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0))).trim();
    const packages = lines.map(line=>{
      const [count,rawInk,current,previous,...extra] = line.split(/\s*[|،,]\s*/);
      const quantity = Number(western(count));
      const ink = ({'أسود':'black','ألوان':'color',black:'black',color:'color','-':''})[rawInk];
      const price = current === '-' ? null : Number(western(current));
      const old = previous && previous !== '-' ? Number(western(previous)) : null;
      if (extra.length || !Number.isInteger(quantity) || quantity<1 || quantity>100000 || ink === undefined ||
          !current || (price !== null && (!Number.isFinite(price) || price<0 || price>1000000)) ||
          (old !== null && (!Number.isFinite(old) || price === null || old<=price || old>1000000)) ||
          (service==='ready' && (!ink || !readyQuantities.includes(quantity))) ||
          (service==='offset' && quantity % 1000 !== 0)) {
        throw Error('راجع الكمية واللون والسعر الجديد والقديم. الجاهزة من 100 إلى 500 بمضاعفات المئة، والأوفست بمضاعفات الألف.');
      }
      return {quantity,ink,price,old};
    });
    const maximum = service==='ready' ? 10 : 16;
    if (packages.length > maximum || new Set(packages.map(item=>item.quantity + '/' + item.ink)).size !== packages.length) {
      throw Error(service==='ready' ? 'يمكن إضافة حتى 10 باقات: خمس كميات، ولكل كمية أسود وألوان، دون تكرار.' : 'اكتب حتى 16 باقة بدون تكرار نفس الكمية واللون.');
    }
    return packages.sort((a,b)=>a.quantity-b.quantity || (a.ink==='black' ? -1 : 1));
  }

  async function mediaValue(inputs) {
    const file = inputs.upload.files[0];
    if (file) {
      if (!/^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm))$/.test(file.type)) throw Error('صيغة الوسائط غير مدعومة.');
      if (api.live) return api.uploadMedia(file);
      if (file.size > 600000) throw Error('في المعاينة استخدم رابط HTTPS أو ملفًا أصغر من 600 كيلوبايت.');
      return new Promise((resolve,reject)=>{
        const reader = new FileReader();
        reader.onload = ()=>resolve(reader.result);
        reader.onerror = ()=>reject(Error('تعذّرت قراءة الملف.'));
        reader.readAsDataURL(file);
      });
    }
    const value = inputs.media?.value.trim() || '';
    if (value && !publicMedia(value)) throw Error('استخدم رابط وسائط HTTPS مباشرًا.');
    return value;
  }

  function categoryService(id) {
    return storeCategories(true).find(category=>category.id===id)?.service || '';
  }

  function sharedReadyPrices() {
    return settings.readyPackages;
  }

  function readyPriceFields(form,stored) {
    form.append(el('p','السعر بالدينار الليبي. امسح خانات أي باقة لإخفائها عن الزبون.'));
    for (const quantity of readyQuantities) {
      const group = el('fieldset');
      group.append(el('legend',money.format(quantity) + ' نسخة'));
      for (const [ink,label] of [['black','أسود'],['color','ألوان']]) {
        const fields=[];
        const line = stored.find(entry=>entry.quantity === quantity && entry.ink === ink);
        for (const [key,caption,value] of [['price','الحالي',line?.price],['old','القديم',line?.old]]) {
          const input=field(group,label + ' · السعر ' + caption,key+'-'+quantity+'-'+ink,'number',value);
          input.step='0.01';
          input.min=0;
          fields.push(input);
        }
        group.append(button('مسح سعر '+label,()=>{for (const input of fields) input.value='';}));
      }
      form.append(group);
    }
  }

  function readReadyPrices(inputs) {
    const values=[];
    for (const quantity of readyQuantities) {
      for (const ink of ['black','color']) {
        const price=inputs.namedItem('price-'+quantity+'-'+ink).value;
        const old=inputs.namedItem('old-'+quantity+'-'+ink).value;
        if (price || old) values.push([quantity,ink,price,old || '-'].join(' | '));
      }
    }
    return parsePackages(values.join('\n'),'ready');
  }

  function editReadyPackages() {
    edit('جدول أسعار الإمساكيات الجاهزة لجميع التصاميم',form=>{
      const saved = sharedReadyPrices();
      readyPriceFields(form,saved.length || settings.items.some(item=>categoryService(item.category)==='ready' && item.kind==='product') ? saved : initialReadyPrices);
    },async inputs=>{
      const readyPackages = readReadyPrices(inputs);
      const items = settings.items.map(item=>categoryService(item.category)==='ready' &&
        item.kind==='product' && item.priceMode!=='custom' ? {...item,packages:readyPackages} : item);
      await updateCatalog({...settings,readyPackages,items});
    });
  }

  function editDesignPrices(item) {
    edit('تعديل أسعار '+item.title,form=>{
      const mode=selectField(form,'طريقة التسعير','designPriceMode',[
        ['shared','استخدم الأسعار الموحّدة'],['custom','سعر خاص بهذه الإمساكية']
      ],item.priceMode==='custom' ? 'custom' : 'shared');
      const fields=el('div');
      form.append(fields);
      readyPriceFields(fields,item.packages);
      const draw=()=>{
        fields.hidden=mode.value==='shared';
        for (const input of fields.querySelectorAll('input')) input.disabled=fields.hidden;
      };
      mode.onchange=draw;
      draw();
    },inputs=>{
      const custom=inputs.designPriceMode.value==='custom';
      const items=settings.items.map(current=>{
        if (current.id!==item.id) return current;
        const {priceMode,...rest}=current;
        return custom ? {...rest,priceMode:'custom',packages:readReadyPrices(inputs)}
          : {...rest,packages:sharedReadyPrices()};
      });
      return updateCatalog({...settings,items});
    });
  }

  function editItem(existing, readyShortcut = false) {
    edit(existing ? 'تعديل المنتج أو العمل' : readyShortcut ? 'إضافة إمساكية جاهزة' : 'إضافة منتج أو عمل',form=>{
      field(form,'الاسم','title','text',existing?.title).required = true;
      const designCode = field(form,'رقم الإمساكية','designCode','text',existing?.designCode);
      designCode.inputMode='numeric';
      designCode.maxLength=24;
      field(form,'الوصف','description','textarea',existing?.description).maxLength = 700;
      const end=existing?.offerEnd?new Date(Date.parse(existing.offerEnd)-new Date(existing.offerEnd).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
      field(form,'نهاية العرض (اختياري، توقيت جهازك؛ يختفي العنصر عند الانتهاء)','offerEnd','datetime-local',end);
      const categorySelect = selectField(form,'القسم','category',storeCategories().map(item=>[item.id,item.title]),existing?.category || (readyShortcut ? 'ramadan' : undefined));
      const kindSelect = selectField(form,'نوع العنصر','kind',[['product','منتج أو عمل مخفّض قابل للطلب'],['work','عمل أو إعلان للعرض فقط']],existing?.kind);
      selectField(form,'نوع الوسائط','mediaType',[['image','صورة'],['video','فيديو MP4 أو WebM']],existing?.mediaType);
      field(form,'رابط مباشر للصورة أو الفيديو','media','text',existing?.media);
      field(form,'أو ارفع ملف وسائط','upload','file').accept = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm';
      const isReady = () => categoryService(categorySelect.value)==='ready';
      const packageField = field(form,'الباقات: الكمية | أسود أو ألوان أو - | السعر الجديد أو - | السعر القديم أو -','packages','textarea',
        existing?.packages.map(line=>[line.quantity,line.ink || '-',line.price ?? '-',line.old ?? '-'].join(' | ')).join('\n'));
      packageField.rows = 12;
      const generalPlaceholder = '100 | أسود | 45 | -\n500 | ألوان | 300 | 325\n5000 | - | 550 | 650';
      const stored = sharedReadyPrices();
      const initial = existing?.packages || (stored.length || settings.items.some(item=>categoryService(item.category)==='ready' && item.kind==='product') ? stored : initialReadyPrices);
      const mode = selectField(form,'أسعار التصميم','priceMode',[['shared','الأسعار الموحّدة'],['custom','أسعار خاصة بهذه الإمساكية']],
        existing?.priceMode || (readyShortcut || (existing?.packages.length && !stored.length) ? 'custom' : 'shared'));
      const matrix = el('div');
      form.append(matrix);
      readyPriceFields(matrix,initial);
      function updatePackageHelp() {
        const ready = isReady();
        const product = kindSelect.value==='product';
        packageField.parentElement.hidden = ready || !product;
        packageField.placeholder = generalPlaceholder;
        const showCode = categorySelect.value==='ramadan' && product;
        designCode.parentElement.hidden = !showCode;
        designCode.disabled = !showCode;
        designCode.required = showCode;
        mode.parentElement.hidden = !ready || !product;
        matrix.hidden = !ready || !product || mode.value!=='custom';
        for (const input of matrix.querySelectorAll('input')) input.disabled=matrix.hidden;
      }
      for (const input of [categorySelect,kindSelect,mode]) input.addEventListener('change',updatePackageHelp);
      updatePackageHelp();
    },async inputs=>{
      const title = inputs.title.value.trim();
      if (!title || title.length>120) throw Error('اكتب اسمًا لا يزيد عن 120 حرفًا.');
      const category = storeCategories().find(item=>item.id===inputs.category.value);
      if (!category) throw Error('أضف قسمًا متاحًا للمنتج أولًا.');
      const kind = inputs.kind.value;
      const ready = category.service === 'ready' && kind === 'product';
      const custom = ready && inputs.priceMode.value === 'custom';
      const code = inputs.designCode.value.trim().replace(/[٠-٩۰-۹]/g,digit=>
        String(digit.charCodeAt(0)-(digit<='٩' ? 0x660 : 0x6f0)));
      if (category.id==='ramadan' && kind==='product' && !/^[0-9]{1,12}$/.test(code)) {
        throw Error('اكتب رقم الإمساكية، مثل 01.');
      }
      const firstReady = !settings.items.some(item=>categoryService(item.category)==='ready' && item.kind==='product');
      const readyPackages = ready && !custom && firstReady && !settings.readyPackages.length ? initialReadyPrices : settings.readyPackages;
      const packages = kind !== 'product' ? [] : ready
        ? custom ? readReadyPrices(inputs) : readyPackages : parsePackages(inputs.packages.value,category.service);
      if (kind==='product' && category.service==='offset' && !packages.length) throw Error('أضف باقة واحدة على الأقل.');
      const media = await mediaValue(inputs);
      const item = {id:existing?.id || crypto.randomUUID(),category:category.id,title,description:inputs.description.value.trim(),
        kind,mediaType:inputs.mediaType.value,media,packages};
      if (category.id==='ramadan' && kind==='product') {
        if (!existing && (!media || item.mediaType!=='image')) throw Error('ارفع صورة الإمساكية أو أدخل رابطًا لها.');
        item.designCode=code;
      }
      if (custom) item.priceMode='custom';
      if(inputs.offerEnd.value)item.offerEnd=new Date(inputs.offerEnd.value).toISOString();
      const items = existing ? settings.items.map(value=>value.id===item.id ? item : value) : [...settings.items,item];
      await updateCatalog({...settings,readyPackages,items});
    });
  }

  function editBenefits() {
    edit('امتيازات نادي أزهى VIP',form=>{
      const input = field(form,'كل امتياز في سطر مستقل','benefits','textarea',(settings.benefits || []).join('\n'));
      input.rows = 8;
      input.maxLength = 1800;
      form.append(el('p','حتى 12 امتيازًا، بحد أقصى 140 حرفًا لكل امتياز.'));
    },async inputs=>{
      const benefits = inputs.benefits.value.split('\n').map(value=>value.trim()).filter(Boolean);
      if (benefits.length>12 || benefits.some(value=>value.length>140)) throw Error('راجع عدد الامتيازات وطولها.');
      await updateCatalog({...settings,benefits});
    });
  }

  function editHero() {
    edit('خلفيات الواجهة والكلمات العائمة',form=>{
      field(form,'الكلمات العائمة، كل كلمة في سطر','words','textarea',settings.words).maxLength=300;
      const slideInput = field(form,'الخلفيات: رابط HTTPS في كل سطر، ويمكن إضافة | مدة بالثواني','slides','textarea',settings.slides.join('\n'));
      const list = el('div'); form.append(list);
      const read = () => slideInput.value.split('\n').map(s=>s.trim()).filter(Boolean);
      const render = () => {
        list.replaceChildren();
        read().forEach((line,i)=>{
          const row=el('div','','panel');const url=line.split(/\s+\|\s+/)[0];
          const image=previewMedia(url,'image','صورة العرض '+(i+1));
          if(image){image.style.cssText='width:100%;max-height:130px;object-fit:contain';row.append(image);}
          const change=(fn)=>{const a=read();fn(a);slideInput.value=a.join('\n');render();};
          const actions=el('div','','actions');
          actions.append(button('حذف الصورة',()=>{if(confirm('إزالة الصورة من العرض؟'))change(a=>a.splice(i,1));}),button('أعلى',()=>{if(i>0)change(a=>[a[i-1],a[i]]=[a[i],a[i-1]]);}),button('أسفل',()=>{if(i<read().length-1)change(a=>[a[i],a[i+1]]=[a[i+1],a[i]]);}));
          const pick=el('input');pick.type='file';pick.accept='image/jpeg,image/png,image/webp,image/gif';pick.hidden=true;
          const replaceButton=button('استبدال الصورة',()=>pick.click());
          pick.onchange=async()=>{if(!pick.files.length)return;replaceButton.disabled=true;save.disabled=true;try{const newUrl=await mediaValue({upload:{files:[pick.files[0]]}});const duration=line.split(/\s+\|\s+/)[1];const a=read();if(a[i]!==line)throw Error('تغير ترتيب الصور؛ حاول مجددًا');a[i]=newUrl+(duration?' | '+duration:'');slideInput.value=a.join('\n');render();}catch(err){report.textContent=err.message;}finally{replaceButton.disabled=false;save.disabled=false;}};
          actions.append(replaceButton,pick);row.append(actions);list.append(row);
        });
      };slideInput.addEventListener('change',render);render();
      const uploads = field(form,'أو أضف صورًا من جهازك','upload','file');
      uploads.accept = 'image/jpeg,image/png,image/webp,image/gif';
      uploads.multiple = true;
      const seconds = field(form,'مدة كل خلفية بالثواني','seconds','number',settings.slideSeconds);
      seconds.required = true;
      seconds.min = 3;
      seconds.max = 300;
    },async inputs=>{
      const slides = inputs.slides.value.split('\n').map(url=>url.trim()).filter(Boolean);
      if (slides.some(line=>{
        const [url,seconds,...extra] = line.split(/\s+\|\s+/);
        return !publicMedia(url) || extra.length || (seconds && (!/^\d+$/.test(seconds) || Number(seconds)<3 || Number(seconds)>300));
      })) {
        throw Error('استخدم رابط صورة مباشرًا ومدة من 3 إلى 300 ثانية.');
      }
      for (const file of inputs.upload.files) {
        if (!file.type.startsWith('image/')) throw Error('اختر صورة للخلفية.');
        slides.push(await mediaValue({upload:{files:[file]}}));
      }
      await updateCatalog({...settings,slides,slideSeconds:Number(inputs.seconds.value),words:inputs.words.value.trim()});
    });
  }

  function removeCategory(category) {
    if (categories.some(item=>item.id===category.id)) {
      return updateCatalog({...settings,hiddenCategories:[...settings.hiddenCategories,category.id]});
    }
    if (settings.items.some(item=>item.category===category.id)) throw Error('انقل أو احذف عناصر القسم أولًا.');
    const { [category.id]: removed, ...categoryGalleries } = settings.categoryGalleries;
    return updateCatalog({...settings,categoryGalleries,categories:settings.categories.filter(item=>item.id!==category.id)});
  }

  function safeFont(value) {
    if (!api.live && /^data:font\/(woff2|woff|ttf|otf);base64,[a-z0-9+/=]+$/i.test(value)) return value;
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    } catch {}
    return '';
  }

  async function readDemoFont(file) {
    const type = file.name.split('.').pop().toLowerCase();
    if (!['woff2','woff','ttf','otf'].includes(type) || file.size > 600000) {
      throw Error('في المعاينة اختر خط WOFF2 أو WOFF أو TTF أو OTF بحجم حتى 600 كيلوبايت.');
    }
    return new Promise((resolve,reject)=>{
      const reader = new FileReader();
      reader.onload = ()=>resolve('data:font/' + type + ';base64,' + reader.result.split(',')[1]);
      reader.onerror = ()=>reject(Error('تعذّرت قراءة الخط.'));
      reader.readAsDataURL(file);
    });
  }

  function fontSettings() {
    edit('خطوط المتجر',form=>{
      selectField(form,'خط الكتابة','font',[...fonts,...settings.fonts.map(font=>[font.id,font.title])],settings.font);
      field(form,'اسم الخط الجديد (مثلاً المهند)','fontTitle','text').maxLength=70;
      field(form,'رابط HTTPS مباشر للخط','fontUrl','url');
      field(form,'أو ارفع ملف الخط','fontUpload','file').accept='.woff2,.woff,.ttf,.otf';
      const list = form.appendChild(el('div'));
      for (const font of settings.fonts) {
        list.append(button('حذف خط ' + font.title,async ()=>{
          if (!window.confirm('حذف خط «' + font.title + '»؟')) return;
          try {
            await updateCatalog({...settings,font:settings.font===font.id ? 'system' : settings.font,
              fonts:settings.fonts.filter(item=>item.id!==font.id)});
            dialog.close();
          } catch(error) { report.textContent=error.message; }
        }));
      }
    },async inputs=>{
      const file = inputs.fontUpload.files[0];
      let url = inputs.fontUrl.value.trim();
      if (!file && !url) return updateCatalog({...settings,font:inputs.font.value});
      const title = inputs.fontTitle.value.trim();
      if (!title) throw Error('اكتب اسم الخط.');
      if (file) url = await (api.live ? api.uploadMedia(file) : readDemoFont(file));
      url = safeFont(url);
      if (!url) throw Error('اكتب رابط HTTPS مباشرًا.');
      const id = crypto.randomUUID();
      await updateCatalog({...settings,font:id,fonts:[...settings.fonts,{id,title,url}]});
    });
  }

  function drawAdmin() {
    admin.replaceChildren();
    admin.hidden = !signedIn;
    if (!signedIn) return;
    if (can('orders_read') && !ramadanCatalogView) {
      const group = el('div');
      group.className = 'actions studio-queues';
      (ramadanView ? ramadanStages : queues).forEach(([label],index)=>{
        const tab = button(label,()=>{
          if (ramadanView) ramadanStage=index;
          else queue=index;
          byId('filter').value='';
          drawAdmin();
          drawOrders();
        });
        tab.setAttribute('aria-pressed',String((ramadanView ? ramadanStage : queue)===index));
        if (ramadanView || label === 'حجوزات الإمساكيات') tab.dataset.orderQueue = 'ramadan';
        group.append(tab);
      });
      const section = el('div'); section.className='az2-queue-section'; section.append(el('h3','قوائم الطلبات'),group); admin.append(section);
    }
    if (can('catalog_manage')) {
      const actions = el('div');
      actions.className = 'actions';
      const catalogSection = el('div'); catalogSection.className = 'az2-catalog-section';
      if (ramadanCatalogView) {
        catalogSection.append(el('h3','إدارة الإمساكيات الجاهزة'),el('p','من هنا يمكنك إضافة إمساكية جديدة، تعديل الاسم والرقم والصورة والأسعار، أو حذف تصميم من الكتالوج. حذف التصميم لا يحذف الحجوزات السابقة.'),actions);
        actions.append(button('إضافة إمساكية جديدة',()=>editItem(undefined,true)),button('تعديل الأسعار الموحّدة لجميع الإمساكيات',editReadyPackages));
      } else {
        actions.append(button('إضافة قسم',()=>editCategory()),button('إضافة منتج أو عمل',()=>editItem()),button('صور الخلفيات ومدد التبديل',editHero),button('امتيازات نادي VIP',editBenefits),button('ألوان المتجر',editAppearance),button('خطوط المتجر',fontSettings),button('تعديل الأسعار الموحّدة للإمساكيات',editReadyPackages));
        catalogSection.append(el('h3','إدارة المتجر'),actions);
        if (storeCategories().some(category=>category.id==='ramadan')) {
          const quick = button('إضافة إمساكية جاهزة',()=>editItem(undefined,true));
          quick.className='button';
          catalogSection.prepend(quick);
        }
      }
      const feedback = el('p');
      feedback.setAttribute('role','status');
      const list = el('div');
      const adminLists = ramadanCatalogView
        ? [[settings.items.filter(item=>item.category==='ramadan' && item.kind==='product'),editItem,item=>updateCatalog({...settings,items:settings.items.filter(value=>value.id!==item.id)})]]
        : [[storeCategories(true),editCategory,removeCategory],[settings.items,editItem,item=>updateCatalog({...settings,items:settings.items.filter(value=>value.id!==item.id)})]];
      for (const [records,edit,remove] of adminLists) {
        for (const record of records) {
          const row = el('div');
          row.className = 'studio-package';
          const hidden = !ramadanCatalogView && settings.hiddenCategories.includes(record.id);
          if (hidden) {
            row.append(el('strong',record.title),button('استعادة القسم',async ()=>{
              try { await updateCatalog({...settings,hiddenCategories:settings.hiddenCategories.filter(id=>id!==record.id)}); }
              catch(error) { feedback.textContent=error.message; }
            }));
            list.append(row);
            continue;
          }
          const gallery = edit === editCategory ? [button('صور القسم والتوقيت',()=>editGallery(record))] : [];
          if (edit===editItem && record.category==='ramadan' && record.kind==='product') {
            gallery.push(button('تعديل الأسعار',()=>editDesignPrices(record)));
          }
          const label=record.title || record.name;
          row.append(el('strong',label),button('تعديل البيانات والصورة',()=>edit(record)),...gallery,button(ramadanCatalogView?'حذف الإمساكية':'إزالة من العرض',async ()=>{
            if (!window.confirm((ramadanCatalogView?'حذف الإمساكية «':'إزالة «') + label + '» من العرض؟')) return;
            try {await remove(record);} catch(error) {feedback.textContent=error.message;}
          }));
          list.append(row);
        }
      }
      catalogSection.append(list,feedback); admin.append(catalogSection);
    }
    if (can('alerts_manage')) { const section=el('div'); section.className='az2-alert-section'; section.append(button('🔔 إعداد التنبيهات',editAlerts)); admin.append(section); }
  }

  async function loadSettings() {
    try {
      const record = api.live ? await api.rpc('azha_public_catalog',{}) : {content:local('azha-studio-v1',defaults),revision:0};
      settings = {...defaults,...record.content};
      revision = record.revision;
      catalogReady = true;
      drawCatalog();
      drawAdmin();
    } catch {
      catalogReady = false;
      drawCatalog();
    }
  }

  function editAlerts() {
    edit('إعداد التنبيهات',form=>{
      const minutes = field(form,'المدة بين التنبيهات بالدقائق، مثل 30 أو 60','minutes','number',bellMinutes);
      minutes.required = true;
      minutes.min = 1;
      minutes.max = 1440;
      const enabled = field(form,'تفعيل التذكير الدوري','enabled','checkbox');
      enabled.checked = reminderEnabled;
      if (!api.live) form.append(el('p','في المعاينة يرن الجرس أثناء فتح لوحة الإدارة.'));
      if (api.live) form.append(el('p','تذكيرات تليجرام تتطلب تهيئة البوت وجدولة الفحص على الخادم.'));
    },async inputs=>{
      if (!can('alerts_manage')) throw Error('صلاحية التنبيهات مطلوبة.');
      const minutes = Number(inputs.minutes.value);
      const enabled = inputs.enabled.checked;
      if (api.live) await api.adminRpc('azha_set_alerts',{p_minutes:minutes,p_enabled:enabled});
      else localStorage.setItem('azha-alerts-v1',JSON.stringify({minutes,enabled}));
      bellMinutes = minutes;
      reminderEnabled = enabled;
      if (enabled && window.AudioContext) {
        bellContext ||= new AudioContext();
        await bellContext.resume().catch(()=>{});
      }
      scheduleBell();
      window.dispatchEvent(new Event('azha-ramadan-alert-refresh'));
    });
  }

  function scheduleBell() {
    clearInterval(bellTimer);
    if (!reminderEnabled || !can('orders_read') || !can('alerts_manage')) return;
    bellTimer = setInterval(async ()=>{
      try {
        const orders = api.live ? await api.listOrders() : await database('readonly',store=>store.getAll());
        if (!can('orders_read') || !can('alerts_manage')) return;
        const count = orders.filter(order=>!order.ramadanQueue && (pending.includes(order.status) || active.includes(order.status))).length;
        if (!count) return;
        message('dashboardError','🔔 عندك ' + count + ' طلبات في الانتظار أو قيد العمل.');
        if (bellContext?.state === 'running') {
          const tone = bellContext.createOscillator();
          const volume = bellContext.createGain();
          tone.frequency.value = 680;
          volume.gain.value = .15;
          tone.connect(volume).connect(bellContext.destination);
          tone.start();
          tone.stop(bellContext.currentTime + .35);
        }
      } catch {}
    },bellMinutes*60_000);
  }

  async function showFinance(order) {
    finance.replaceChildren();
    finance.hidden = !can('finance_manage');
    if (finance.hidden) return;
    const detail = el('div');
    finance.append(el('h3','الحسابات الداخلية'),detail);
    try {
      const values = api.live ? await api.adminRpc('azha_order_finance',{p_id:order.id}) : local('azha-finance-v1',{})[order.id];
      if (!can('finance_manage') || viewedOrder?.id !== order.id) return;
      const cost = field(detail,'رأس المال / التكلفة','cost','number',values?.cost);
      const sale = field(detail,'قيمة المبيعات','sale','number',values?.sale ?? order.price);
      for (const input of [cost,sale]) {input.min='0';input.max='10000000';input.step='.01';}
      if (values?.vip) detail.append(el('p','عضو VIP مسجل بهذا الرقم. تقدر تخصم له من سعر البيع.'));
      const profit = el('p');
      const reason = el('p');
      const refresh = ()=>{profit.textContent = cost.value && sale.value ? 'المكسب: ' + money.format(Number(sale.value)-Number(cost.value)) + ' د.ل' : 'أدخل التكلفة والمبيعات لحساب المكسب.';};
      cost.oninput = sale.oninput = refresh;
      refresh();
      detail.append(profit,button('حفظ الحسابات',async ()=>{
        if (!can('finance_manage') || !cost.value || !sale.value || !cost.checkValidity() || !sale.checkValidity()) {
          reason.textContent='راجع مبالغ التكلفة والمبيعات.';
          return;
        }
        const values = {cost:Number(cost.value),sale:Number(sale.value)};
        try {
          if (api.live) await api.adminRpc('azha_save_finance',{p_id:order.id,p_cost:values.cost,p_sale:values.sale});
          else localStorage.setItem('azha-finance-v1',JSON.stringify({...local('azha-finance-v1',{}),[order.id]:values}));
          reason.textContent='تم حفظ الحسابات.';
        } catch(error) {reason.textContent=error.message;}
      }),reason);
    } catch(error) {detail.textContent=error.message;}
  }

  async function adminChanged(value) {
    signedIn = value;
    queue = 0;
    ramadanView = false;
    drawAdmin();
    clearInterval(bellTimer);
    if (!value) {
      finance.replaceChildren();
      finance.hidden = true;
      if (dialog.open) dialog.close();
      return;
    }
    if (can('alerts_manage')) {
      try {
        const settings = api.live ? await api.adminRpc('azha_alert_settings',{}) : local('azha-alerts-v1',{minutes:60,enabled:false});
        if (!can('alerts_manage')) return;
        bellMinutes = settings.minutes;
        reminderEnabled = settings.enabled;
        scheduleBell();
      } catch {}
    }
  }

  function quickTiles() {
    const active=storeCategories();
    const photo=id=>{const c=active.find(x=>x.id===id);return c ? gallerySlides(c).photos[0] : '';};
    const visible=new Set(active.map(c=>c.id));
    const offers=settings.items.filter(i=>visible.has(i.category)&&i.offerEnd && offerActive(i));
    const works=settings.items.filter(i=>visible.has(i.category)&&i.kind==='work' && offerActive(i));
    const cover=items=>items.filter(i=>i.mediaType==='image').map(i=>publicMedia(i.media)).find(Boolean);
    return [...(active.some(c=>c.id==='ramadan')?[{title:'إمساكيات رمضان',href:'#ramadan',image:photo('ramadan')}]:[]),
      {title:'المنتجات والمطبوعات',href:'#purchases',image:photo('print')||'images/print.webp'},
      {title:'عروض الشركة',href:'#az4-offers',image:cover(offers)||'images/hero.webp'},
      {title:'معرض أعمالنا',href:'#az4-works',image:cover(works)||'images/signs.webp'},
      ...active.filter(c=>!['ramadan','print'].includes(c.id)).map(c=>({title:c.title,href:'#gallery-'+c.id,image:photo(c.id)||'images/hero.webp'})),
      {title:'نادي أزهى VIP',href:'#vip',image:'images/handmade.webp'}];
  }
  function showCollection(kind){
    const root=byId('categoryBody');byId('ramadanBooking').hidden=true;
    const title=el('h1',kind==='offers'?'عروض الشركة':'معرض أعمالنا');title.id='categoryTitle';root.replaceChildren(title);
    const back=el('a','العودة إلى واجهة الزبائن');back.href='#customer-app';back.className='button light';root.append(back);
    const visible=new Set(storeCategories().map(c=>c.id));
    const items=settings.items.filter(i=>visible.has(i.category)&&offerActive(i)&&(kind==='offers'?Boolean(i.offerEnd):i.kind==='work'));
    const grid=el('div','','studio-grid');for(const i of items)grid.append(makeItemCard(i,family(i)));
    root.append(items.length?grid:el('p','لا توجد عناصر منشورة في هذا القسم حاليًا.'));
  }
  function ramadanModels() {
    if (!storeCategories().some(category=>category.id==='ramadan')) return [];
    return settings.items.filter(item=>item.kind==='product' && item.category==='ramadan' && offerActive(item))
      .sort((a,b)=>Number(a.designCode||Infinity)-Number(b.designCode||Infinity))
      .map(item=>({item,lines:(item.packages||[]).filter(line=>readyQuantities.includes(line.quantity)&&line.price!=null),
        image:item.mediaType==='image' ? publicMedia(item.media) : ''}));
  }
  queueMicrotask(loadSettings);
  return {quickTiles,showCollection,ramadanModels,available,showGallery,clearSelection,matches:order=>ramadanView ? Boolean(order.ramadanQueue) && ramadanStages[ramadanStage][1](order) : queues[queue][1](order),adminChanged,showFinance,get selection() {
    if (!selected) return null;
    return {...selected,quantity:selected.quantity || Number(form.elements.quoteQuantity.value)};
  }};
})();

