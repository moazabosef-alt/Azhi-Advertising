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

  function update(state) {
    liked = Boolean(state.liked);
    button.setAttribute('aria-pressed',String(liked));
    button.textContent = liked ? '♥ إزالة الإعجاب' : '♡ أعجبني الموقع';
    get('likesCount').textContent = display.format(state.likes);
    get('vipCount').textContent = display.format(state.vip);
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
    const phone = String(values.get('phone') || '').replace(/[٠-٩۰-۹]/g,digit => String(digit.charCodeAt(0) % 16)).trim();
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
    feedback('communityNotice','تعذّر تحميل العدادات حاليًا.');
  }).finally(() => {busy=false;button.disabled=false;});
})();
