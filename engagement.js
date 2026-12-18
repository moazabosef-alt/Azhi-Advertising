'use strict';
(() => {
  const get = id => document.getElementById(id);
  const api = window.azhaConnection;
  const display = new Intl.NumberFormat('ar-LY');
  const button = get('likeButton'), join = get('vipJoin'), dialog = get('vipDialog'), form = get('vipForm');
  if (!api || !button || !join || !dialog || !form) return;
  const submit = form.querySelector('button[type="submit"]');
  const key = 'azha-visitor-v1';
  let visitor = crypto.randomUUID();
  let demo = {liked:false,member:false}, busy = false, liked = false, ready = false, reading = false;
  const counterFrames = new WeakMap();
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const motionAllowed = () => window.azhaMotion ? window.azhaMotion.isEnabled('decorations') : !reducedMotion;
  try {
    const previous = localStorage.getItem(key);
    if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(previous || '')) visitor = previous;
    localStorage.setItem(key,visitor);
    demo = {...demo,...JSON.parse(localStorage.getItem('azha-engagement-demo-v1') || '{}')};
  } catch {}
  window.azhaVisitor = visitor;
  function feedback(id,text='') { const area=get(id); if(area){area.hidden=!text;area.textContent=text;} }
  function animateCounter(element, rawTarget) {
    if(!element)return;
    const target=Math.max(0,Math.trunc(Number(rawTarget)||0));
    const current=Math.max(0,Number(element.dataset.count)||0);
    const previousFrame=counterFrames.get(element);if(previousFrame)cancelAnimationFrame(previousFrame);
    if(!motionAllowed()||typeof requestAnimationFrame!=='function'||current===target){element.dataset.count=String(target);element.textContent=display.format(target);return;}
    const duration=Math.min(1200,Math.max(420,Math.abs(target-current)*28));let started=0;
    const tick=now=>{if(!motionAllowed()){element.dataset.count=String(target);element.textContent=display.format(target);counterFrames.delete(element);return;}if(!started)started=now;const progress=Math.min(1,(now-started)/duration);const eased=1-Math.pow(1-progress,3);element.textContent=display.format(Math.round(current+(target-current)*eased));if(progress<1)counterFrames.set(element,requestAnimationFrame(tick));else{element.dataset.count=String(target);element.textContent=display.format(target);counterFrames.delete(element);}};
    counterFrames.set(element,requestAnimationFrame(tick));
  }
  function update(state){
    liked=Boolean(state.liked);ready=true;
    button.setAttribute('aria-pressed',String(liked));button.textContent=liked?'♥ إزالة الإعجاب':'♡ أعجبني الموقع';
    animateCounter(get('likesCount'),state.likes);animateCounter(get('vipCount'),state.vip);animateCounter(get('communityTotal'),Number(state.likes||0)+Number(state.vip||0));
    join.textContent=state.member?'أنت عضو في VIP':'انضم إلى VIP';join.disabled=Boolean(state.member);
  }
  function saveDemo(){try{localStorage.setItem('azha-engagement-demo-v1',JSON.stringify(demo));}catch{}update({...demo,likes:Number(demo.liked),vip:Number(demo.member)});}
  async function refresh(){
    if(busy||reading)return;
    reading=true;button.disabled=true;
    try{if(api.live)update(await api.rpc('azha_engagement',{p_visitor:visitor}));else saveDemo();}
    finally{reading=false;button.disabled=busy||!ready;}
  }
  function refreshQuiet(){refresh().catch(()=>{if(!ready){feedback('communityNotice','تعذّر تحميل الإعجابات. ستتم إعادة المحاولة تلقائيًا.');join.disabled=false;}});}
  window.addEventListener('azha-order-vip',()=>{if(api.live)refreshQuiet();else{demo.member=true;saveDemo();}});
  button.onclick=async()=>{
    if(busy||reading||!ready)return;
    const desired=!liked;
    if(!desired&&!window.confirm('هل تريد إزالة إعجابك أنت بموقع أزهى؟'))return;
    busy=true;button.disabled=true;
    try{if(api.live)update(await api.rpc('azha_set_like',{p_visitor:visitor,p_liked:desired}));else{demo.liked=desired;saveDemo();}feedback('communityNotice');}
    catch{feedback('communityNotice','تعذّر تسجيل الإعجاب. حاول مرة ثانية.');}
    finally{busy=false;button.disabled=!ready;}
  };
  join.onclick=()=>{feedback('vipError');dialog.showModal();};
  form.onsubmit=async event=>{
    event.preventDefault();if(submit.disabled||busy||reading)return;
    const values=new FormData(form);const name=String(values.get('name')||'').trim();
    const phone=String(values.get('phone')||'').replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)-(digit<='٩'?0x660:0x6f0))).trim();
    if(name.length<2||!/^[+\d\s()\-]+$/.test(phone)||!/^\d{8,15}$/.test(phone.replace(/\D/g,''))){feedback('vipError','تحقّق من الاسم ورقم التواصل.');return;}
    busy=true;button.disabled=true;submit.disabled=true;feedback('vipError');
    try{if(api.live)update(await api.rpc('azha_join_vip',{p_visitor:visitor,p_name:name,p_phone:phone}));else{demo.member=true;saveDemo();}form.reset();dialog.close();feedback('communityNotice',api.live?'تم تسجيل عضويتك في نادي أزهى.':'تم تسجيل العضوية التجريبية في هذا المتصفح.');}
    catch(error){feedback('vipError',error.message||'تعذّر التسجيل. حاول مرة ثانية.');}
    finally{busy=false;button.disabled=!ready;submit.disabled=false;}
  };
  button.disabled=true;join.disabled=true;refreshQuiet();
  if(api.live){setInterval(()=>{if(!document.hidden)refreshQuiet();},10000);window.addEventListener('focus',refreshQuiet);window.addEventListener('pageshow',refreshQuiet);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshQuiet();});}
})();

