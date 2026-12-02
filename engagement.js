'use strict';

(() => {
  const get = id => document.getElementById(id);
  const api = window.azhaConnection;
  const display = new Intl.NumberFormat('ar-LY');
  const button = get('likeButton');
  const join = get('vipJoin');
  const dialog = get('vipDialog');
  const form = get('vipForm');
  const submit = form.querySelector('button[type="submit"]');
  const key = 'azha-visitor-v1';
  let visitor = crypto.randomUUID();
  let demo = {liked:false,member:false};
  let busy = false;
  let liked = false;
  const counterFrames = new WeakMap();
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  try {
    const previous = localStorage.getItem(key);
    if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(previous || '')) visitor = previous;
    localStorage.setItem(key,visitor);
    demo = {...demo,...JSON.parse(localStorage.getItem('azha-engagement-demo-v1') || '{}')};
  } catch {}

  window.azhaVisitor = visitor;
  window.addEventListener('azha-order-vip',() => {
    if (api.live) refresh().catch(() => {});
    else { demo.member = true; saveDemo(); }
  });

  function feedback(id,text='') {
    const area = get(id);
    area.hidden = !text;
    area.textContent = text;
  }

  function animateCounter(element, rawTarget) {
    const target = Math.max(0, Math.trunc(Number(rawTarget) || 0));
    const current = Math.max(0, Number(element.dataset.count) || 0);
    const previousFrame = counterFrames.get(element);
    if (previousFrame) cancelAnimationFrame(previousFrame);
    if (reducedMotion || typeof requestAnimationFrame !== 'function' || current === target) {
      element.dataset.count = String(target);
      element.textContent = display.format(target);
      return;
    }
    const duration = Math.min(1200, Math.max(420, Math.abs(target - current) * 28));
    let started = 0;
    const tick = now => {
      if (!started) started = now;
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = display.format(Math.round(current + (target - current) * eased));
      if (progress < 1) {
        counterFrames.set(element, requestAnimationFrame(tick));
      } else {
        element.dataset.count = String(target);
        element.textContent = display.format(target);
        counterFrames.delete(element);
      }
    };
    counterFrames.set(element, requestAnimationFrame(tick));
  }

  function update(state) {
    liked = Boolean(state.liked);
    button.setAttribute('aria-pressed',String(liked));
    button.textContent = liked ? '♥ إزالة الإعجاب' : '♡ أعجبني الموقع';
    animateCounter(get('likesCount'),state.likes);
    animateCounter(get('vipCount'),state.vip);
    animateCounter(get('communityTotal'),Number(state.likes || 0) + Number(state.vip || 0));
    join.textContent = state.member ? 'أنت عضو في VIP' : 'انضم إلى VIP';
    join.disabled = Boolean(state.member);
  }

  function saveDemo() {
    try { localStorage.setItem('azha-engagement-demo-v1',JSON.stringify(demo)); } catch {}
    update({...demo,likes:Number(demo.liked),vip:Number(demo.member)});
  }

  async function refresh() {
    if (api.live) update(await api.rpc('azha_engagement',{p_visitor:visitor}));
    else saveDemo();
  }

  button.onclick = async () => {
    if (busy) return;
    busy = true;
    button.disabled = true;
    try {
      if (api.live) update(await api.rpc('azha_set_like',{p_visitor:visitor,p_liked:!liked}));
      else { demo.liked = !demo.liked; saveDemo(); }
      feedback('communityNotice');
    } catch {
      feedback('communityNotice','تعذّر تسجيل الإعجاب. حاول مرة ثانية.');
    } finally {
      busy = false;
      button.disabled = false;
    }
  };

  join.onclick = () => {feedback('vipError');dialog.showModal();};
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled || busy) return;
    const values = new FormData(form);
    const name = String(values.get('name') || '').trim();
    const phone = String(values.get('phone') || '').replace(/[٠-٩۰-۹]/g,digit => String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0))).trim();
    if (name.length < 2 || !/^[+\d\s()\-]+$/.test(phone) || !/^\d{8,15}$/.test(phone.replace(/\D/g,''))) {
      feedback('vipError','تحقّق من الاسم ورقم التواصل.');
      return;
    }
    busy = true;
    button.disabled = true;
    submit.disabled = true;
    feedback('vipError');
    try {
      if (api.live) update(await api.rpc('azha_join_vip',{p_visitor:visitor,p_name:name,p_phone:phone}));
      else { demo.member = true; saveDemo(); }
      form.reset();
      dialog.close();
      feedback('communityNotice',api.live ? 'تم تسجيل عضويتك في نادي أزهى.' : 'تم تسجيل العضوية التجريبية في هذا المتصفح.');
    } catch (error) {
      feedback('vipError',error.message || 'تعذّر التسجيل. حاول مرة ثانية.');
    } finally {
      busy = false;
      button.disabled = false;
      submit.disabled = false;
    }
  };

  busy = true;
  button.disabled = true;
  join.disabled = true;
  refresh().catch(() => {
    join.disabled = false;
    get('likesCount').textContent = '—';
    get('vipCount').textContent = '—';
    get('communityTotal').textContent = '—';
    feedback('communityNotice','تعذّر تحميل العدادات حاليًا.');
  }).finally(() => {busy=false;button.disabled=false;});
})();
