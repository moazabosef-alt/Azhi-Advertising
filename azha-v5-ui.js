/* AZHA V5 — visual theme controller and collapsible admin navigation.
   Include after appearance.js and admin-v2.js. */
(() => {
 'use strict';
 const body=document.body;
 const key='azha-v5-theme';
 const saved=localStorage.getItem(key);
 body.classList.add('azha-luxury');
 if(saved==='light')body.classList.add('azha-light');
 function addToggle(){
  if(document.getElementById('azhaV5ThemeToggle'))return;
  const target=document.querySelector('header .wrap,header')||document.querySelector('main');
  if(!target)return;
  const b=document.createElement('button');b.id='azhaV5ThemeToggle';b.type='button';b.className='button light';
  b.textContent=body.classList.contains('azha-light')?'الوضع الداكن':'الوضع الفاتح';
  b.addEventListener('click',()=>{
   body.classList.toggle('azha-light');
   const mode=body.classList.contains('azha-light')?'light':'dark';
   localStorage.setItem(key,mode);b.textContent=mode==='light'?'الوضع الداكن':'الوضع الفاتح';
  });
  target.append(b);
 }
 addToggle();
 const root=document.getElementById('azhaV2');
 if(root){
  const nav=root.querySelector('.az2-nav');
  if(nav&&!nav.dataset.azhaGrouped){
   nav.dataset.azhaGrouped='1';
   const groups=[
    ['إدارة الطلبات',['orders','ramadan','stock','quick_tasks','reminders']],
    ['الزبائن والتواصل',['crm','vip','alerts']],
    ['المنتجات والموقع',['catalog']],
    ['الحسابات والمالية',['jobs','debts','personal','invoices','finance']],
    ['إدارة النظام',['staff','backup','audit']]
   ];
   const buttons=[...nav.querySelectorAll('button')];
   groups.forEach(([title,ids])=>{
    const matched=buttons.filter(b=>ids.includes(b.dataset.view));
    if(!matched.length)return;
    const d=document.createElement('details');d.className='azha-admin-group';
    const s=document.createElement('summary');s.textContent=title;
    const body=document.createElement('div');body.className='azha-admin-group-body';
    matched.forEach(b=>body.append(b));d.append(s,body);nav.append(d);
   });
  }
 }
})();
