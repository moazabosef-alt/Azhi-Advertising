'use strict';

(() => {
  const api = window.azhaConnection;
  const bell = document.getElementById('ramadanBell');
  const badge = document.getElementById('ramadanUnread');
  const tools = document.getElementById('ramadanAlertTools');
  const sound = document.getElementById('ramadanSound');
  const status = document.getElementById('ramadanSoundStatus');
  const countFormat = new Intl.NumberFormat('ar-LY');
  let epoch = 0;
  let timer;
  let busy = false;
  let queued = false;
  let audio;
  let soundEnabled = false;
  let nextReminder = null;
  let lastMinutes;
  let lastUnread=null;
  let currentView = '';
  let loadedSettings = null;

  function allowed() {
    return api.live && canAdmin('orders_read');
  }

  function updateSoundStatus() {
    if (!soundEnabled) return;
    status.textContent = loadedSettings?.enabled
      ? 'الصوت مفعّل في هذه الصفحة. يرن مع وجود حجز غير مقروء كل '+countFormat.format(loadedSettings.minutes)+' دقيقة.'
      : 'الصوت مفعّل للحجوزات الجديدة أثناء فتح لوحة الإدارة. يمكنك أيضًا تفعيل التذكير الدوري من قسم التنبيهات.';
  }

  function playTone() {
    if (audio?.state !== 'running') return;
    try {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.frequency.value = 660;
      gain.gain.value = .12;
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + .3);
    } catch {}
  }

  async function refresh() {
    if (!allowed()) return;
    if (busy) { queued = true; return; }
    busy = true;
    const request = epoch;
    try {
      const settings = await api.adminRpc('azha_ramadan_notifications',{});
      if (request !== epoch || !allowed()) return;
      const unread = Number(settings.unread);
      const minutes = Number(settings.minutes);
      if (!Number.isSafeInteger(unread) || unread < 0 || !Number.isInteger(minutes) || minutes < 1) return;
      bell.title = '';
      loadedSettings = {enabled:settings.enabled,minutes};
      badge.hidden = unread === 0;
      badge.textContent = countFormat.format(unread);
      bell.setAttribute('aria-label',unread ? 'حجوزات الإمساكيات، '+countFormat.format(unread)+' غير مقروءة' : 'حجوزات الإمساكيات');
      const now = Date.now();
      if(soundEnabled && lastUnread!==null && unread>lastUnread) playTone();
      lastUnread=unread;
      if (!unread || !settings.enabled || !soundEnabled) nextReminder = null;
      else if (nextReminder === null || lastMinutes !== minutes) nextReminder = now + minutes * 60000;
      else if (now >= nextReminder) {
        playTone();
        nextReminder = now + minutes * 60000;
      }
      lastMinutes = minutes;
      updateSoundStatus();
    } catch {
      if (request === epoch && allowed()) bell.title = 'تعذّر تحديث عدد الحجوزات.';
    } finally {
      busy = false;
      if (queued) { queued = false; refresh(); }
    }
  }

  bell.onclick = () => {
    if (allowed()) window.dispatchEvent(new Event('azha-open-ramadan'));
  };

  sound.onclick = async () => {
    if (!allowed()) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) { status.textContent = 'هذا المتصفح لا يدعم تشغيل صوت التذكير.'; return; }
    try {
      audio ||= new Audio();
      await audio.resume();
      if (!allowed()) return;
      soundEnabled = true;
      playTone();
      nextReminder = null;
      sound.textContent = 'اختبار صوت التذكير';
      updateSoundStatus();
      refresh();
    } catch {
      status.textContent = 'تعذّر تشغيل الصوت. جرّب الضغط مرة أخرى.';
    }
  };

  window.addEventListener('azha-admin-session', () => {
    clearInterval(timer);
    epoch++;
    nextReminder = null;
    lastUnread=null;
    soundEnabled = false;
    loadedSettings = null;
    badge.hidden = true;
    badge.textContent = '';
    bell.title = '';
    status.textContent = '';
    sound.textContent = 'تفعيل صوت التذكير على هذا الجهاز';
    bell.hidden = !allowed();
    tools.hidden = !allowed() || currentView !== 'ramadan';
    if (!bell.hidden) {
      refresh();
      timer = setInterval(refresh,30000);
    }
  });
  window.addEventListener('azha-admin-view', event => {
    currentView = event.detail;
    tools.hidden = !allowed() || currentView !== 'ramadan';
  });
  window.addEventListener('azha-order-open', async event => {
    if (!allowed() || !event.detail?.ramadanQueue) return;
    try {
      await api.adminRpc('azha_ramadan_mark_seen',{p_order_id:event.detail.id});
      refresh();
    } catch {}
  });
  window.addEventListener('azha-ramadan-alert-refresh',refresh);
  window.addEventListener('focus',refresh);
})();
