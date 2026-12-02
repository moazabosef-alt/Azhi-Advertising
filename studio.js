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
  const pending = ['جديد','قيد الانتظار'];
  const active = ['مقبول','قيد الإنجاز','قيد التجهيز','بانتظار الموافقة على البروفة','معتمد للطباعة'];
  const done = ['تم الإنجاز','جاهز للتسليم'];
  const queues = [
    ['كل الطلبات',order=>!order.archivedAt && !['مؤرشف','تم التسليم'].includes(order.status)],
    ['قيد الإنشاء',order=>pending.includes(order.status)],
    ['قيد التنفيذ',order=>active.includes(order.status)],
    ['تم التنفيذ',order=>done.includes(order.status) && !order.archivedAt],
    ['تم الاستلام',order=>order.status === 'تم التسليم'],
    ['المؤرشف',order=>Boolean(order.archivedAt) || ['مؤرشف','تم التسليم'].includes(order.status)],
    ['غير المقبول',order=>order.status === 'غير مقبول']
  ];
  const defaults = {categories:[],items:[],slides:[],words:'',slideSeconds:7,hiddenCategories:[],fonts:[],font:'system'};
  const fonts = [['system','خط المتجر الحالي'],['bold','بولد'],['Cairo','القاهرة'],['Tajawal','تجوال'],
    ['Noto Sans Arabic','نوتو سانس عربي'],['Noto Kufi Arabic','نوتو كوفي عربي']];
  const slideImage = byId('storeSlide');
  const defaultSlide = {url:slideImage.getAttribute('src'),alt:slideImage.alt};
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let fontRender = 0;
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

  function el(tag,text='') {
    const element = document.createElement(tag);
    element.textContent = text;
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

  function drawCatalog() {
    const all = storeCategories();
    document.querySelectorAll('[data-studio-section]').forEach(section=>section.remove());
    const staticIds = new Set(categories.map(category=>category.id));
    byId('studioPortfolio').hidden = !all.some(category=>!staticIds.has(category.id) || !byId(category.id));
    for (const category of categories) {
      const section = byId(category.id);
      if (!section) continue;
      const current = all.find(entry=>entry.id===category.id);
      section.hidden = !current;
      const heading = section.querySelector('h2,h3');
      if (heading && current) {
        heading.dataset.originalTitle ||= heading.textContent;
        heading.textContent = settings.categories.some(entry=>entry.id===category.id) ? current.title : heading.dataset.originalTitle;
      }
    }
    for (const category of all) {
      const items = settings.items.filter(item=>item.category === category.id);
      if (!items.length && staticIds.has(category.id) && category.id !== 'ramadan-offset') continue;
      const section = el('section');
      section.dataset.studioSection = 'true';
      section.className = 'wrap section studio-section';
      section.id = 'studio-' + category.id;
      section.append(el('h3',category.title));
      const cards = el('div');
      cards.className = 'studio-grid';
      for (const item of items) {
        const card = el('article');
        card.className = 'panel studio-card';
        const media = previewMedia(item.media,item.mediaType,item.title);
        if (media) card.append(media);
        else if (item.kind === 'product') {
          const photo = el('img');
          photo.src = byId(category.id)?.querySelector('img')?.getAttribute('src') || 'images/hero.webp';
          photo.alt = '';
          photo.loading = 'lazy';
          card.append(photo);
        }
        card.append(el('h4',item.title));
        if (item.description) card.append(el('p',item.description));
        if (item.kind === 'product') {
          const options = item.packages.length ? item.packages : [{quantity:0,ink:'',price:null}];
          for (const line of options) {
            const label = line.quantity
              ? money.format(line.quantity) + ' نسخة' + ({black:' · أسود',color:' · ألوان'}[line.ink] || '')
              : 'اطلب عرض سعر';
            const row = el('div');
            row.className = 'studio-package';
            row.append(button(label,()=>choose(item,line)),packagePrice(line));
            card.append(row);
          }
        }
        cards.append(card);
      }
      section.append(cards);
      if (category.id === 'ramadan-offset') {
        section.append(el('p','تصميم كامل وطباعة خاصة لكميات 1,000 أو 2,000 أو 3,000 نسخة.'));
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
    drawFont();
    byId('serviceSearch').dispatchEvent(new Event('input'));
  }

  function drawCategoryLinks() {
    const list = document.querySelector('.services');
    const menu = byId('storeMenuCategories');
    const active = storeCategories();
    menu.replaceChildren();
    list.querySelectorAll('[data-studio-link]').forEach(link=>link.remove());
    for (const card of list.querySelectorAll('a')) {
      const category = active.find(entry=>entry.id===card.hash.slice(1));
      card.dataset.removed = String(!category);
      card.hidden = !category;
      if (category) card.querySelector('strong').textContent = category.title;
    }
    for (const category of active) {
      const target = byId(category.id) || byId('studio-' + category.id);
      if (!target) continue;
      const menuLink = el('a',category.title);
      menuLink.href = '#' + target.id;
      menu.append(menuLink);
      if (byId(category.id)) continue;
      const link = el('a',category.title);
      link.className = 'service';
      link.dataset.studioLink = 'true';
      link.href = menuLink.getAttribute('href');
      list.append(link);
    }
    window.dispatchEvent(new Event('azha-catalog-rendered'));
  }

  function drawHero() {
    clearTimeout(slideTimer);
    const words = settings.words.split(/[،,\n]+/).map(value=>value.trim()).filter(Boolean);
    const banner = byId('studioWords');
    banner.replaceChildren(...words.map(word=>el('span',word)));
    banner.hidden = !words.length;
    const slides = settings.slides.map(line=>{
      const [url,seconds] = line.split(/\s+\|\s+/);
      return {url:publicMedia(url),seconds:Number(seconds) || settings.slideSeconds};
    }).filter(slide=>slide.url);
    slideImage.parentElement.classList.toggle('has-slides',Boolean(slides.length));
    byId('slideControls').hidden = slides.length < 2;
    let index = 0;
    let paused = reduceMotion.matches;
    const pause = byId('pauseSlides');

    function show() {
      clearTimeout(slideTimer);
      const current = slides[index];
      slideImage.src = current?.url || defaultSlide.url;
      slideImage.alt = current ? 'صورة من معرض أزهى ' + (index + 1) : defaultSlide.alt;
      slideImage.classList.remove('is-changing');
      requestAnimationFrame(()=>slideImage.classList.add('is-changing'));
      pause.textContent = paused ? 'تشغيل' : 'إيقاف';
      pause.setAttribute('aria-label',paused ? 'تشغيل تبديل الصور' : 'إيقاف تبديل الصور');
      if (slides.length > 1 && !paused) slideTimer = setTimeout(()=>move(1),current.seconds*1000);
    }

    function move(offset) {
      index = (index + offset + slides.length) % slides.length;
      show();
    }
    byId('previousSlide').onclick = ()=>move(-1);
    byId('nextSlide').onclick = ()=>move(1);
    pause.onclick = ()=>{paused = !paused; show();};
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
    if (!catalogReady) return;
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
      ink:line.ink || '',design:'',price:line.price ?? null};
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
    if (api.live) revision = await api.adminRpc('azha_save_catalog',{p_revision:revision,p_content:next});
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

  function parsePackages(value,service) {
    const lines = value.split('\n').map(line=>line.trim()).filter(Boolean);
    const packages = lines.map(line=>{
      const [count,rawInk,current,previous,...extra] = line.split(/\s*[|،,]\s*/);
      const quantity = Number(count);
      const ink = ({'أسود':'black','ألوان':'color',black:'black',color:'color','-':''})[rawInk];
      const price = current === '-' ? null : Number(current);
      const old = previous && previous !== '-' ? Number(previous) : null;
      if (extra.length || !Number.isInteger(quantity) || quantity<1 || quantity>100000 || ink === undefined ||
          !current || (price !== null && (!Number.isFinite(price) || price<0 || price>1000000)) ||
          (old !== null && (!Number.isFinite(old) || price === null || old<=price || old>1000000)) ||
          (service==='ready' && !ink) || (service==='offset' && ![1000,2000,3000].includes(quantity))) {
        throw Error('راجع الكمية واللون والسعر القديم والجديد في كل سطر.');
      }
      return {quantity,ink,price,old};
    });
    if (packages.length > 16 || new Set(packages.map(item=>item.quantity + '/' + item.ink)).size !== packages.length) {
      throw Error('اكتب حتى 16 باقة بدون تكرار نفس الكمية واللون.');
    }
    return packages;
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

  function editItem(existing) {
    edit(existing ? 'تعديل المنتج أو العمل' : 'إضافة منتج أو عمل',form=>{
      field(form,'الاسم','title','text',existing?.title).required = true;
      field(form,'الوصف','description','textarea',existing?.description).maxLength = 700;
      selectField(form,'القسم','category',storeCategories().map(item=>[item.id,item.title]),existing?.category);
      selectField(form,'نوع العنصر','kind',[['product','منتج قابل للطلب'],['work','عمل أو إعلان للعرض']],existing?.kind);
      selectField(form,'نوع الوسائط','mediaType',[['image','صورة'],['video','فيديو MP4 أو WebM']],existing?.mediaType);
      field(form,'رابط مباشر للصورة أو الفيديو','media','text',existing?.media);
      field(form,'أو ارفع ملف وسائط','upload','file').accept = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm';
      field(form,'الباقات: الكمية | أسود أو ألوان أو - | السعر الجديد أو - | السعر القديم أو -','packages','textarea',
        existing?.packages.map(line=>[line.quantity,line.ink || '-',line.price ?? '-',line.old ?? '-'].join(' | ')).join('\n')).placeholder =
        '100 | أسود | 45 | -\n500 | ألوان | 300 | 325\n1000 | - | 550 | 650';
    },async inputs=>{
      const title = inputs.title.value.trim();
      if (!title || title.length>120) throw Error('اكتب اسمًا لا يزيد عن 120 حرفًا.');
      const category = storeCategories().find(item=>item.id===inputs.category.value);
      if (!category) throw Error('أضف قسمًا متاحًا للمنتج أولًا.');
      const kind = inputs.kind.value;
      const packages = kind==='product' ? parsePackages(inputs.packages.value,category.service) : [];
      if (kind==='product' && ['ready','offset'].includes(category.service) && !packages.length) throw Error('أضف باقة واحدة على الأقل.');
      const media = await mediaValue(inputs);
      const item = {id:existing?.id || crypto.randomUUID(),category:category.id,title,description:inputs.description.value.trim(),
        kind,mediaType:inputs.mediaType.value,media,packages};
      const items = existing ? settings.items.map(value=>value.id===item.id ? item : value) : [...settings.items,item];
      await updateCatalog({...settings,items});
    });
  }

  function editHero() {
    edit('خلفيات الواجهة والكلمات العائمة',form=>{
      field(form,'الكلمات العائمة، كل كلمة في سطر','words','textarea',settings.words).maxLength=300;
      field(form,'الخلفيات: رابط HTTPS في كل سطر، ويمكن إضافة | مدة بالثواني','slides','textarea',settings.slides.join('\n'));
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
    return updateCatalog({...settings,categories:settings.categories.filter(item=>item.id!==category.id)});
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
    if (can('orders_read')) {
      const group = el('div');
      group.className = 'actions studio-queues';
      queues.forEach(([label],index)=>{
        const tab = button(label,()=>{queue=index;byId('filter').value='';drawAdmin();drawOrders();});
        tab.setAttribute('aria-pressed',String(queue===index));
        group.append(tab);
      });
      admin.append(el('h3','قوائم الطلبات'),group);
    }
    if (can('catalog_manage')) {
      const actions = el('div');
      actions.className = 'actions';
      actions.append(button('إضافة قسم',()=>editCategory()),button('إضافة منتج أو عمل',()=>editItem()),button('صور السلايدر ومدد التبديل',editHero),button('خطوط المتجر',fontSettings));
      admin.append(el('h3','إدارة المتجر'),actions);
      const feedback = el('p');
      feedback.setAttribute('role','status');
      const list = el('div');
      for (const [records,edit,remove] of [
        [storeCategories(true),editCategory,removeCategory],
        [settings.items,editItem,item=>updateCatalog({...settings,items:settings.items.filter(value=>value.id!==item.id)})]
      ]) {
        for (const record of records) {
          const row = el('div');
          row.className = 'studio-package';
          const hidden = settings.hiddenCategories.includes(record.id);
          if (hidden) {
            row.append(el('strong',record.title),button('استعادة القسم',async ()=>{
              try { await updateCatalog({...settings,hiddenCategories:settings.hiddenCategories.filter(id=>id!==record.id)}); }
              catch(error) { feedback.textContent=error.message; }
            }));
            list.append(row);
            continue;
          }
          row.append(el('strong',record.title),button('تعديل',()=>edit(record)),button('إزالة من العرض',async ()=>{
            if (!window.confirm('إزالة «' + record.title + '» من العرض؟')) return;
            try {await remove(record);} catch(error) {feedback.textContent=error.message;}
          }));
          list.append(row);
        }
      }
      admin.append(list,feedback);
    }
    if (can('alerts_manage')) admin.append(button('🔔 إعداد التنبيهات',editAlerts));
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
      const minutes = field(form,'المدة بين التنبيهات بالدقائق','minutes','number',bellMinutes);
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
    });
  }

  function scheduleBell() {
    clearInterval(bellTimer);
    if (!reminderEnabled || !can('orders_read') || !can('alerts_manage')) return;
    bellTimer = setInterval(async ()=>{
      try {
        const orders = api.live ? await api.listOrders() : await database('readonly',store=>store.getAll());
        if (!can('orders_read') || !can('alerts_manage')) return;
        const count = orders.filter(order=>pending.includes(order.status) || active.includes(order.status)).length;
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

  loadSettings();
  return {clearSelection,matches:order=>queues[queue][1](order),adminChanged,showFinance,get selection() {
    if (!selected) return null;
    return {...selected,quantity:selected.quantity || Number(form.elements.quoteQuantity.value)};
  }};
})();
