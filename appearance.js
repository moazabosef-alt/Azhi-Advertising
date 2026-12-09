'use strict';

(() => {
  const preferenceKey = 'azha-appearance';
  const welcomeKey = 'azha-welcome';
  const modes = ['auto', 'light', 'dark'];
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let mode = 'auto';
  let nextUpdate;

  function readMode() {
    try {
      const saved = localStorage.getItem(preferenceKey);
      return modes.includes(saved) ? saved : 'auto';
    } catch {
      return mode;
    }
  }

  function applyMode() {
    clearTimeout(nextUpdate);
    const now = new Date();
    const hour = now.getHours();
    const isNight = hour < 6 || hour >= 18;
    const theme = mode === 'auto' ? (isNight ? 'dark' : 'light') : mode;

    root.dataset.theme = theme;
    themeColor.content = theme === 'dark' ? '#392F42' : '#E4DDE8';
    if (mode === 'auto') {
      const nextBoundary = new Date(now);
      if (hour >= 18) nextBoundary.setDate(now.getDate() + 1);
      nextBoundary.setHours(hour < 6 || hour >= 18 ? 6 : 18, 0, 0, 0);
      nextUpdate = setTimeout(applyMode, nextBoundary - now);
    }
  }

  mode = readMode();
  applyMode();

  document.addEventListener('DOMContentLoaded', () => {
    const control = document.getElementById('appearanceControl');
    const choice = document.getElementById('appearanceMode');
    choice.value = mode;
    control.hidden = false;

    choice.addEventListener('change', () => {
      mode = choice.value;
      try { localStorage.setItem(preferenceKey, mode); } catch {}
      applyMode();
    });

    window.addEventListener('storage', event => {
      if (event.key === preferenceKey || event.key === null) {
        mode = readMode();
        choice.value = mode;
        applyMode();
      }
    });
    window.addEventListener('pageshow', applyMode);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) applyMode();
    });

    const intro = document.getElementById('intro');
    if (new URLSearchParams(location.search).get('admin') === '1') return;
    if (location.hash && location.hash !== '#home') return;
    if (typeof intro.showModal !== 'function') return;
    try {
      if (sessionStorage.getItem(welcomeKey)) return;
    } catch {}

    intro.showModal();
    try { sessionStorage.setItem(welcomeKey, '1'); } catch {}
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dismissTimer = setTimeout(() => intro.close(), reducedMotion ? 1500 : 2900);
    intro.addEventListener('close', () => clearTimeout(dismissTimer), { once: true });
  }, { once: true });
})();

/* AZHA LIVE — presentation layer only. No storage, API or order changes. */
(()=>{'use strict';
function init(){
const home=document.getElementById('homeView'), hero=home?.querySelector('.hero'), services=document.getElementById('services'), vip=document.getElementById('vip');
if(!home||!hero||!services||!vip||document.getElementById('azliveWelcome'))return;
const admin=new URLSearchParams(location.search).get('admin')==='1';if(admin)return;
document.body.classList.add('azlive-public');
const css=document.createElement('style');css.textContent=`
.azlive-public{--live-bg:#f1f0f5;--live-paper:#fff;--live-ink:#484351;--live-sub:#756e80;--live-line:#e2dce9;--live-accent:var(--azha-primary,#a238a6);background:var(--live-bg);color:var(--live-ink);padding-bottom:82px}
[data-theme=dark] .azlive-public{--live-bg:#302e37;--live-paper:#403c49;--live-ink:#f8f2fa;--live-sub:#d4c5da;--live-line:#60566a}
.azlive-public .header{background:var(--live-paper)!important;box-shadow:0 4px 20px #4832530a}.azlive-public .header .bar{flex-wrap:wrap;gap:8px;padding-block:10px}.azlive-public .header .button{border-radius:12px}.azlive-public .header .brand-logo{object-fit:contain;background:transparent}
.azlive-public #homeView .wrap{width:min(1160px,calc(100% - 30px))}.azlive-welcome{padding:24px 0 10px}.azlive-welcome h2{font-size:clamp(25px,4vw,40px);margin:4px 0;color:var(--live-ink)}.azlive-welcome p,.azlive-welcome small{color:var(--live-sub)}
.azlive-search{display:flex;gap:8px;align-items:center;background:var(--live-paper);padding:8px 12px;border-radius:16px;margin:12px 0 18px;border:1px solid var(--live-line)}.azlive-search input{border:0;background:transparent;flex:1;color:var(--live-ink)}.azlive-search button,.azlive-action{background:var(--live-accent);color:white;border:0;border-radius:12px;padding:10px 16px;font-weight:700}
.azlive-quick{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:15px 0 22px}.azlive-quick :is(a,button){display:flex;flex-direction:column;align-items:center;gap:7px;background:none;border:0;color:var(--live-ink);font-size:clamp(10px,2.5vw,14px);text-align:center}.azlive-quick i{display:grid;place-items:center;width:56px;height:56px;border-radius:18px;background:#e8dcf5;color:#8854ae;font-style:normal;font-size:26px;transition:transform .2s}.azlive-quick :nth-child(2) i{background:#f4dcea;color:#b43b8b}.azlive-quick :nth-child(3) i{background:#dce6f3;color:#607eaa}.azlive-quick :nth-child(4) i{background:#f2e5ce;color:#85632e}.azlive-quick :is(a,button):active i{transform:scale(.85)}
.azlive-public #homeView .hero{width:min(1160px,calc(100% - 30px));margin:12px auto;border-radius:24px;position:relative;overflow:hidden;isolation:isolate}.azlive-public #homeView .hero-content{width:100%;padding:24px;min-height:260px;gap:20px}.azlive-public #homeView .hero h1{font-size:clamp(28px,4.8vw,54px);letter-spacing:-.04em}.azlive-public #homeView .hero-photo{height:clamp(160px,25vw,320px);border-radius:18px}.azlive-public #homeView .hero .button{border-radius:12px}.azlive-public #homeView .hero:after{content:'';position:absolute;inset:-80px auto auto -50px;width:230px;height:230px;border:1px solid #ffffff60;border-radius:50%;box-shadow:0 0 0 20px #ffffff12;animation:azlivePulse 5s ease-in-out infinite;pointer-events:none;z-index:-1}@keyframes azlivePulse{50%{transform:scale(1.2);opacity:.4}}
.azlive-ticker{overflow:hidden;background:#e6dced;color:#694a7b;margin:16px 0;padding:10px;font-size:13px;white-space:nowrap;text-align:center}.azlive-ticker span{display:inline-block;animation:azliveTicker 12s ease-in-out infinite alternate}@keyframes azliveTicker{from{transform:translateX(-12%)}to{transform:translateX(12%)}}
.azlive-public #homeView .section{padding-block:24px}.azlive-public #homeView .services{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.azlive-public #homeView .services .service{border-radius:20px;min-height:155px;overflow:hidden;transition:transform .2s,box-shadow .2s}.azlive-public #homeView .services .service:hover{transform:translateY(-3px);box-shadow:0 8px 20px #6d477b20}.azlive-public #homeView .services .service:not(.gallery-card){background:var(--live-paper);color:var(--live-ink);border-color:var(--live-line)}.azlive-public #homeView .services .service.featured{grid-column:span 2}.azlive-public #homeView .service-icon{font-size:2rem}.azlive-public #homeView .ramadan-season-link{border-radius:20px}
.azlive-assist{display:flex;align-items:center;gap:15px;background:var(--live-paper);border:1px solid var(--live-line);padding:18px;border-radius:20px;margin:12px auto}.azlive-assist i{display:grid;place-items:center;background:#e8d9f6;color:#864da7;width:56px;height:56px;border-radius:18px;font-style:normal;font-size:30px;flex:none}.azlive-assist p{font-size:13px;color:var(--live-sub)}.azlive-assist div{flex:1}
.azlive-public #vip .community{background:var(--live-paper);color:var(--live-ink);border:1px solid var(--live-line);border-radius:22px;padding:20px;gap:18px}.azlive-public #vip .community>div:first-child{background:linear-gradient(115deg,#6a567f,#ac79b1);padding:20px;border-radius:16px;color:white}.azlive-public #vip .community>div:first-child :is(h2,p,.muted){color:white}.azlive-public #vip .community-stat{border-radius:14px}.azlive-public #vip .button{border-radius:12px}
.azlive-nav{position:fixed;bottom:0;left:0;right:0;z-index:6;background:var(--live-paper);border-top:1px solid var(--live-line);display:flex;justify-content:space-around;gap:3px;padding:9px max(6px,env(safe-area-inset-right)) calc(9px + env(safe-area-inset-bottom));box-shadow:0 -5px 24px #3b254a12}.azlive-nav :is(a,button){display:flex;flex-direction:column;align-items:center;gap:3px;min-width:48px;background:none;border:0;color:var(--live-sub);font-size:11px;line-height:1.4}.azlive-nav i{font-size:23px;font-style:normal}.azlive-nav .azlive-center i{background:var(--live-accent);color:white;padding:6px 15px;border-radius:15px;margin-top:-20px}.azlive-nav [aria-current=page]{color:var(--azha-highlight,#a80069);font-weight:800}
#azliveHelp,#azliveNews{background:var(--live-paper);color:var(--live-ink);border-radius:20px;border:1px solid var(--live-line)}.azlive-options{display:grid;gap:9px;margin-top:14px}.azlive-options :is(a,button){background:var(--live-bg);color:var(--live-ink);border:1px solid var(--live-line);border-radius:12px;padding:13px;text-align:right;font:inherit}.azlive-close{background:none;color:inherit;border:0;font-size:25px}.azlive-public .azlive-news{border:0;background:var(--live-bg);color:var(--live-ink);border-radius:12px;padding:9px;position:relative}.azlive-news:after{content:'';position:absolute;top:5px;left:5px;width:6px;height:6px;background:#d60087;border-radius:50%}
.azlive-public #intro[open]{overflow:hidden;background:radial-gradient(ellipse at center,#f5eff9,#d9d3e1);animation:azliveIntroFade 2.9s linear both}.azlive-public #intro::backdrop{background:#e2dce8;animation:azliveIntroFade 2.9s linear both}.azlive-public #intro .intro-brand{animation:none}.azlive-public #intro .intro-emblem{animation:azliveLogo 2.8s cubic-bezier(.45,0,.25,1) both}.azlive-public #intro :is(#introTitle,.intro-caption,form){animation:azliveWords 2.8s linear both}@keyframes azliveLogo{0%{transform:scale(.4);opacity:0}25%{transform:scale(1.22);opacity:1}43%{transform:scale(.96)}59%{transform:scale(1.12)}72%{transform:scale(1)}100%{transform:translate(var(--azlive-dx,0px),var(--azlive-dy,-30vh)) scale(var(--azlive-scale,.3));opacity:1}}@keyframes azliveIntroFade{0%,72%{background-color:#e2dce8;opacity:1}100%{opacity:0}}@keyframes azliveWords{0%{opacity:0}20%,65%{opacity:1}90%,100%{opacity:0}}
@media(max-width:600px){.azlive-public #homeView .hero-content{grid-template-columns:1fr;gap:12px;padding:18px}.azlive-public #homeView .hero-photo{height:170px}.azlive-public #homeView .services{grid-template-columns:repeat(2,minmax(0,1fr))}.azlive-public #homeView .services .service{min-height:125px}.azlive-public .header .header-actions{gap:5px}.azlive-public .header .button.compact{font-size:11px;padding:7px;min-height:34px}.azlive-public .header .brand strong{font-size:20px}.azlive-public .header .brand small{font-size:10px}.azlive-assist{flex-wrap:wrap}.azlive-public #vip .community{display:grid;grid-template-columns:1fr}.azlive-public .appearance-control{font-size:11px}}
@media(prefers-reduced-motion:reduce){.azlive-public :is(.azlive-ticker span,.azlive-quick i,#intro .intro-emblem,#intro .intro-brand,#intro #introTitle,#intro .intro-caption,#intro form,#intro), .azlive-public #intro::backdrop{animation:none!important;transition:none!important}}
`;document.head.append(css);
const welcome=document.createElement('section');welcome.className='wrap azlive-welcome';welcome.id='azliveWelcome';welcome.innerHTML=`<small>أهلًا بك في عالم أزهى ✦</small><h2>شنو نقدروا نديرولك اليوم؟</h2><p>خدماتك المفضلة، أقرب إليك.</p><form class="azlive-search" role="search"><span aria-hidden="true">⌕</span><input type="search" aria-label="ابحث عن خدمة" placeholder="ابحث عن منتج أو خدمة"><button type="submit">بحث</button></form><div class="azlive-quick"><a href="#ramadan"><i>☾</i>حجز إمساكية</a><button type="button" data-live-help><i>✧</i>ساعدني نختار</button><a href="#purchases"><i>▤</i>مشترياتي</a><a href="#vip"><i>♛</i>عضوية VIP</a></div>`;home.prepend(welcome);
welcome.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const original=document.getElementById('serviceSearch');if(original){original.value=welcome.querySelector('input').value;original.dispatchEvent(new Event('input',{bubbles:true}));}location.hash='services';services.scrollIntoView({block:'start'});});
const ticker=document.createElement('div');ticker.className='azlive-ticker';ticker.innerHTML='<span>✦ حجز إمساكيات رمضان • اكتشف خدمات أزهى • انضم إلى نادي VIP ✦</span>';hero.after(ticker);
const assist=document.createElement('section');assist.className='wrap azlive-assist';assist.innerHTML='<i>✧</i><div><strong>مش عارف شنو تختار؟</strong><p>نساعدك توصل للخدمة المناسبة.</p></div><button class="azlive-action" type="button" data-live-help>ابدأ مع المساعد</button>';vip.before(assist);
const nav=document.createElement('nav');nav.className='azlive-nav';nav.setAttribute('aria-label','التنقل السريع');nav.innerHTML='<a href="#home"><i>⌂</i>الرئيسية</a><a href="#services"><i>▦</i>الأقسام</a><button type="button" class="azlive-center" data-live-help><i>✧</i>ساعدني</button><a href="#purchases"><i>▤</i>مشترياتي</a><a href="#vip"><i>♙</i>عضويتي</a>';document.body.append(nav);
function active(){const h=location.hash||'#home';nav.querySelectorAll('a').forEach(a=>{if(a.hash===h)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});}window.addEventListener('hashchange',active);active();
const help=document.createElement('dialog');help.id='azliveHelp';help.setAttribute('aria-label','مساعد أزهى');document.body.append(help);
const news=document.createElement('dialog');news.id='azliveNews';news.setAttribute('aria-label','مستجدات أزهى');news.innerHTML='<div class="dialog-head"><h2>مستجدات أزهى</h2><button class="azlive-close" type="button" aria-label="إغلاق">×</button></div><div class="azlive-options"><a href="#ramadan">☾ تصفح حجز إمساكيات رمضان</a><a href="#vip">♛ اكتشف عضوية أزهى VIP</a></div>';document.body.append(news);
const bell=document.createElement('button');bell.type='button';bell.className='azlive-news';bell.textContent='♧';bell.setAttribute('aria-label','مستجدات أزهى');document.querySelector('.header-actions')?.append(bell);bell.addEventListener('click',()=>news.showModal());news.addEventListener('click',e=>{if(e.target.closest('a,.azlive-close'))news.close();});
function choose(key){const fallback={print:'#print',offset:'#offset',signs:'#signs',handmade:'#handmade',advertising:'#advertising',ramadan:'#ramadan'};const links=[...services.querySelectorAll('a[href]')];const words={print:'المطبوعات',offset:'أوفست',signs:'اللافتات',handmade:'الأشغال اليدوية',advertising:'التصميم والدعاية',ramadan:'إمساكيات رمضان'};const link=links.find(a=>a.textContent.includes(words[key]));help.close();if(link){link.click();}else location.hash=fallback[key];}
function helpPage(step=0){const options=step===1?[['advertising','تصميم هوية بصرية'],['print','بطاقات ومطبوعات'],['signs','لافتات وإعلانات']]:step===2?[['handmade','هدايا وتوزيعات'],['print','بطاقات ومطبوعات']]:[['1','عندي شركة ونبي دعاية وإعلان'],['2','عندي مناسبة ونبي تجهيزات'],['ramadan','نبي إمساكيات رمضان'],['offset','نبي طباعة بكميات كبيرة']];help.innerHTML='<div class="dialog-head"><h2>✧ مساعد أزهى</h2><button class="azlive-close" type="button" aria-label="إغلاق">×</button></div><p>اختار الخدمة المناسبة ليك.</p><div class="azlive-options">'+options.map(([k,v])=>`<button type="button" data-live-choice="${k}">${v} ←</button>`).join('')+(step?'<button type="button" data-live-choice="0">البدء من جديد</button>':'')+'</div>';}
help.addEventListener('click',e=>{if(e.target.closest('.azlive-close'))help.close();const b=e.target.closest('[data-live-choice]');if(b){const k=b.dataset.liveChoice;if(/^[012]$/.test(k))helpPage(+k);else choose(k);}});document.addEventListener('click',e=>{if(e.target.closest('[data-live-help]')){helpPage();help.showModal();}});
const intro=document.getElementById('intro'), emblem=intro?.querySelector('.intro-emblem'), logo=document.querySelector('.header .brand-logo');function position(){if(!intro?.open||!emblem||!logo)return;const a=emblem.getBoundingClientRect(),b=logo.getBoundingClientRect();if(!a.width||!b.width)return;intro.style.setProperty('--azlive-dx',`${b.left+b.width/2-a.left-a.width/2}px`);intro.style.setProperty('--azlive-dy',`${b.top+b.height/2-a.top-a.height/2}px`);intro.style.setProperty('--azlive-scale',String(b.width/emblem.offsetWidth));}if(intro?.open)position();else if(intro)new MutationObserver(position).observe(intro,{attributes:true,attributeFilter:['open']});window.addEventListener('resize',position);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

/* AZHA SHARE V2 — independent public sharing UI; no database writes. */
(()=>{'use strict';
function initShare(){
 if(new URLSearchParams(location.search).get('admin')==='1'||document.getElementById('azShareFloat'))return;
 const url='https://moazabosef-alt.github.io/Azhi-Advertising/';
 const title='أزهى للدعاية والإعلان', message='اكتشف خدمات أزهى للدعاية والإعلان والمطبوعات وإمساكيات رمضان';
 const enc=encodeURIComponent, full=message+'\n'+url;
 const style=document.createElement('style');style.textContent=`
 #azShareFloat{position:fixed!important;left:14px!important;bottom:calc(90px + env(safe-area-inset-bottom,0px))!important;z-index:1000!important;display:flex!important;align-items:center;gap:8px;background:#7030a0!important;color:white!important;border:2px solid white;border-radius:999px;padding:12px 17px;font:700 14px system-ui;box-shadow:0 5px 20px #50306555;cursor:pointer;direction:rtl}#azShareFloat svg{width:21px;height:21px}#azSharePanel{box-sizing:border-box;width:min(94vw,460px);max-height:85dvh;overflow:auto;padding:20px;border:0;border-radius:24px;background:#fff;color:#45404b;direction:rtl;font-family:system-ui}#azSharePanel::backdrop{background:#211b2b99}#azSharePanel h2{margin:0;font-size:21px}#azSharePanel p{font-size:13px;margin:10px 0}#azSharePanel .azs-top{display:flex;align-items:center;justify-content:space-between}#azSharePanel .azs-close{border:0;background:#eee9f1;color:#45404b;border-radius:50%;width:34px;height:34px;font-size:22px;cursor:pointer}#azSharePanel .azs-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}#azSharePanel .azs-grid a,#azSharePanel .azs-grid button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;text-align:center;padding:10px 4px;min-height:76px;border:1px solid #e7e0eb;border-radius:14px;background:#faf8fc;color:#45404b;text-decoration:none;font:600 12px system-ui;cursor:pointer}#azSharePanel .azs-grid b{display:grid;place-items:center;border-radius:50%;width:34px;height:34px;background:var(--brand,#7030a0);color:white;font-size:17px}#azSharePanel .azs-native{display:block;width:100%;padding:13px;border:0;border-radius:12px;background:#7030a0;color:white;font:700 14px system-ui;cursor:pointer}#azSharePanel .azs-native[hidden]{display:none!important}#azSharePanel input{box-sizing:border-box;width:100%;direction:ltr;border:1px solid #ddd;border-radius:9px;padding:9px;font-size:12px;color:#45404b;background:white}#azSharePanel [role=status]{min-height:18px;color:#7030a0} [data-theme=dark] #azSharePanel{background:#403c49;color:#fff}[data-theme=dark] #azSharePanel .azs-grid a,[data-theme=dark] #azSharePanel .azs-grid button{background:#50495b;color:#fff;border-color:#665d71}
 `;document.head.append(style);
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-4m-6 8 6 4"/></svg>';
 const button=document.createElement('button');button.id='azShareFloat';button.type='button';button.innerHTML=icon+' مشاركة الموقع';document.body.append(button);
 const panel=document.createElement('dialog');panel.id='azSharePanel';panel.setAttribute('aria-labelledby','azsTitle');panel.innerHTML='<div class="azs-top"><h2 id="azsTitle">شارك أزهى مع أصحابك</h2><button type="button" class="azs-close" aria-label="إغلاق">×</button></div><p>اختار المنصة اللي تبي تبعت عليها رابط الشركة.</p><button type="button" class="azs-native">مشاركة عبر جميع تطبيقات الهاتف</button><div class="azs-grid"></div><input readonly aria-label="رابط الموقع"><p role="status" aria-live="polite"></p><p>برنامج نقاط الدعوات قيد التجهيز.</p>';document.body.append(panel);
 const grid=panel.querySelector('.azs-grid'),status=panel.querySelector('[role=status]'),input=panel.querySelector('input'),native=panel.querySelector('.azs-native');input.value=url;
 const links=[['واتساب','WA','#128c7e','https://wa.me/?text='+enc(full)],['تيليجرام','➤','#229ed9','https://t.me/share/url?url='+enc(url)+'&text='+enc(message)],['فيسبوك','f','#1877f2','https://www.facebook.com/sharer/sharer.php?u='+enc(url)],['X','X','#333','https://twitter.com/intent/tweet?text='+enc(message)+'&url='+enc(url)],['لينكدإن','in','#0a66c2','https://www.linkedin.com/sharing/share-offsite/?url='+enc(url)],['البريد','@','#a238a6','mailto:?subject='+enc(title)+'&body='+enc(full)],['الرسائل','✉','#477c65','sms:?body='+enc(full)]];
 for(const [name,mark,color,href] of links){const a=document.createElement('a');a.href=href;if(href.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}const b=document.createElement('b');b.textContent=mark;b.style.setProperty('--brand',color);a.append(b,document.createTextNode(name));grid.append(a);}
 function action(name,mark,fn){const b=document.createElement('button');b.type='button';const i=document.createElement('b');i.textContent=mark;b.append(i,document.createTextNode(name));b.addEventListener('click',fn);grid.append(b);}
 async function copy(){try{await navigator.clipboard.writeText(url);status.textContent='تم نسخ الرابط.';}catch{input.focus();input.select();status.textContent='انسخ الرابط المحدد يدويًا.';}}
 async function share(){if(typeof navigator.share!=='function'){await copy();status.textContent='انسخ الرابط وأرسله في التطبيق الذي تختاره.';return;}try{await navigator.share({title,text:message,url});status.textContent='شكرًا لمشاركتك أزهى!';}catch(e){if(e.name!=='AbortError')status.textContent='اختر منصة من القائمة أو انسخ الرابط.';}}
 action('تطبيقات أخرى','↗',share);action('نسخ الرابط','⧉',copy);native.hidden=typeof navigator.share!=='function';native.addEventListener('click',share);
 function open(){status.textContent='';if(!panel.open){if(typeof panel.showModal==='function')panel.showModal();else panel.setAttribute('open','');}}button.addEventListener('click',open);panel.querySelector('.azs-close').addEventListener('click',()=>{if(typeof panel.close==='function')panel.close();else panel.removeAttribute('open');});
 const header=document.querySelector('.header-actions');if(header){const h=document.createElement('button');h.type='button';h.className='button light compact';h.textContent='مشاركة';h.addEventListener('click',open);header.append(h);}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initShare,{once:true});else initShare();
})();
