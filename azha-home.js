'use strict';
/* أزهى: أزرار علوية واضحة، الأسعار قبل الحجز، وقسم الإمساكيات. */
(()=>{
  function init(){
    const actions=document.querySelector('.header-actions'),copy=document.querySelector('#homeView .hero-copy'),hero=document.querySelector('#homeView .hero');
    if(!actions||!copy||!hero||document.querySelector('.azh-top'))return;
    const bar=document.createElement('div');bar.className='azh-top';
    bar.innerHTML='<button type="button" class="azh-share">⤴ شارك أزهى</button><button type="button" class="azh-theme"></button><button type="button" class="azh-menu">☰ الأقسام</button><button type="button" class="azh-install">⬇ ثبّت تطبيق أزهى</button>';
    bar.querySelectorAll('button').forEach(b=>b.classList.add('luxury-button'));
    actions.append(bar);
    const motion=document.getElementById('azhaMotionButton');if(motion)bar.insertBefore(motion,bar.querySelector('.azh-install'));
    bar.querySelector('.azh-share').onclick=()=>window.azhaShare&&window.azhaShare();
    bar.querySelector('.azh-menu').onclick=()=>document.getElementById('openStoreMenu').click();
    const theme=bar.querySelector('.azh-theme'),choice=document.getElementById('appearanceMode');
    const dark=()=>{const m=choice&&choice.value;return m==='dark'||(m!=='light'&&(document.documentElement.dataset.theme||'').includes('dark'))||(m==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);};
    const label=()=>{theme.textContent=dark()?'☀ فاتح':'☾ داكن';};
    theme.onclick=()=>{choice.value=dark()?'light':'dark';choice.dispatchEvent(new Event('change',{bubbles:true}));label();};
    label();
    const install=document.getElementById('installApp'),mine=bar.querySelector('.azh-install');
    mine.onclick=()=>install.click();
    const standalone=matchMedia('(display-mode: standalone)');
    const sync=()=>{mine.hidden=standalone.matches||navigator.standalone===true;};
    window.addEventListener('appinstalled',()=>{mine.hidden=true;});standalone.addEventListener('change',sync);sync();
    copy.insertAdjacentHTML('beforeend','<div class="azh-cta"><a class="luxury-button" href="./ramadan-prices.html">▤ أسعار الإمساكيات</a><a class="azh-book luxury-button" href="#ramadan">احجز إمساكيتك ←</a></div>');
    hero.insertAdjacentHTML('afterend','<section class="wrap azh-section"><h2>إمساكيات 2027</h2><div class="azh-row"><a href="#ramadan"><img src="images/AZHA-06-Ready-Ramadan.webp" alt="" loading="lazy"><span>جاهزة باسمك</span></a><a href="#ramadan"><img src="images/AZHA-07-Offset-Ramadan.webp" alt="" loading="lazy"><span>تصميم خاص</span></a></div></section><section class="wrap azh-section"><div class="azh-points"><h2>🎁 نقاط أزهى (قريباً)</h2><p>شارك أزهى مع أصحابك، وانتظر الهدايا والتخفيضات.</p></div></section>');
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
