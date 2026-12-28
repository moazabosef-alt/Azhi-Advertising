/* AZHA seasonal campaign + Libya clock.
   Update only CAMPAIGN in this file after the season.
   No subscriptions, external libraries, requests or database writes. */
(() => {
  'use strict';
  const CAMPAIGN = {
    enabled: true, // false restores the general AZHA homepage and hides the seasonal promotion
    label: 'عروض مميزة لفترة محدودة',
    title: 'حجز إمساكيات شهر رمضان المبارك 2027',
    text: 'احجز إلكترونياً وخذ رقم حجزك حسب ترتيب التسجيل.',
    button: 'احجز إمساكيتك الآن ←',
    link: '#ramadan',
    symbol: '☾',
    hero: {
      label: 'رمضان 2027 مع أزهى',
      title: 'رمضان يزهو',
      accent: 'بطباعة اسمك.',
      text: 'إمساكيات رمضان بتصاميم مميزة تحمل هوية نشاطك. اختار التصميم والكمية واحجز مباشرة، ورقم حجزك يصلك فوراً بعد الإرسال.',
      image: 'azha-2027-hero.jpg',
      imageAlt: 'صورة توضيحية لإمساكيات ومطبوعات بألوان أزهى'
    }
  };
  const GENERAL = {
    label: 'شركة أزهى للدعاية والإعلان',
    title: 'تصاميم تُرى.',
    accent: 'مطبوعات تبقى.',
    text: 'تصميم وإعلان، مطبوعات وأوفست، لافتات وأشغال يدوية لنشاطك ومناسباتك. اختار الخدمة وابعث تفاصيل طلبك.',
    button: 'تصفّح الخدمات ←',
    link: '#services',
    image: 'images/hero.webp',
    imageAlt: 'نماذج توضيحية لخدمات ومطبوعات أزهى'
  };
  function byId(id) { return document.getElementById(id); }
  function setText(id, text) { const el = byId(id); if (el) el.textContent = text; }
  function applyCampaign(hasRamadan = true) {
    const needsRamadan = ['#ramadan','#ramadan-booking'].includes(CAMPAIGN.link);
    const active = CAMPAIGN.enabled && (!needsRamadan || hasRamadan);
    const panel = byId('ramadanSeason');
    if (panel) panel.hidden = !active;
    const hero = active ? CAMPAIGN.hero : GENERAL;
    setText('az27HeroLabel', hero.label);
    setText('az27HeroTitle', hero.title);
    setText('az27HeroAccent', hero.accent);
    setText('az27HeroText', hero.text);
    setText('az27HeroCta', active ? CAMPAIGN.button : GENERAL.button);
    const heroCta = byId('az27HeroCta');
    if (heroCta) heroCta.href = active ? CAMPAIGN.link : GENERAL.link;
    const heroImage = byId('storeSlide');
    if (heroImage) { heroImage.src = hero.image; heroImage.alt = hero.imageAlt; }
    if (!active) return {url:hero.image,alt:hero.imageAlt};
    setText('az27CampaignLabel', CAMPAIGN.label);
    setText('az27CampaignTitle', CAMPAIGN.title);
    setText('az27CampaignText', CAMPAIGN.text);
    setText('az27CampaignCta', CAMPAIGN.button);
    setText('az27CampaignSymbol', CAMPAIGN.symbol);
    const campaignLink = byId('az27CampaignLink');
    if (campaignLink) campaignLink.href = CAMPAIGN.link;
    return {url:hero.image,alt:hero.imageAlt};
  }
  // Both parts use the same time zone and instant, even while visiting from abroad.
  const timeZone = 'Africa/Tripoli';
  const timeFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone, hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  const dateFormat = new Intl.DateTimeFormat('ar-LY', {
    timeZone, calendar: 'gregory', numberingSystem: 'latn',
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
  const isoDate = new Intl.DateTimeFormat('en-CA', {timeZone, year:'numeric',month:'2-digit',day:'2-digit'});
  function updateClock(now = new Date()) {
    const time = byId('az27ClockTime'), date = byId('az27ClockDate');
    if (time) { time.textContent = timeFormat.format(now); time.dateTime = now.toISOString(); }
    if (date) {
      date.textContent = dateFormat.format(now);
      // A date-only datetime does not need a time zone offset.
      const fields = isoDate.formatToParts(now);
      const read = type => fields.find(p=>p.type===type)?.value;
      date.dateTime = [read('year'), read('month'), read('day')].join('-');
    }
  }
  // Called again when the existing Studio catalog loads or changes.
  window.azhaSeasonalCampaign = Object.freeze({sync:applyCampaign});
  applyCampaign();
  updateClock();
  // No countdown or forced animation: plain, quiet automatic time updates.
  window.setInterval(updateClock, 1000);
  window.addEventListener('pageshow', () => updateClock());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateClock(); });
})();
