from pathlib import Path
import sys, shutil
base=Path(sys.argv[1] if len(sys.argv)>1 else '.').resolve()
source=Path(__file__).resolve().parent
names=['index.html','connection.js','studio.js','storefront.css']
files={n:(base/n).read_text(encoding='utf-8') for n in names}
if 'azha-business.js' in files['index.html']: raise SystemExit('V3 already installed')
def replace(name,old,new):
    if files[name].count(old)!=1: raise SystemExit('Unexpected source version: '+name+'; no changes made')
    files[name]=files[name].replace(old,new,1)
replace('index.html','<script src="admin-v2.js" defer></script>','<script src="admin-v2.js" defer></script><script src="azha-business.js" defer></script>')
replace('connection.js','return {live,rpc,adminRpc,uploadMedia,signIn,signOut,','''function businessWrite(table,data,id) {
    if (!actor?.owner || !['jobs','payments','expenses'].includes(table)) throw Error('صلاحية المدير مطلوبة');
    if (id && !/^[0-9a-f-]{36}$/i.test(id)) throw Error('مرجع غير صالح');
    return request('/rest/v1/azha_v3_'+table+(id?'?id=eq.'+encodeURIComponent(id):''),{method:id?'PATCH':'POST',data,admin:true,prefer:'return=representation'}).then(rows=>{if(!Array.isArray(rows)||rows.length!==1)throw Error('لم يتم حفظ السجل');return rows[0]});
  }
  return {businessWrite,live,rpc,adminRpc,uploadMedia,signIn,signOut,''')
replace('studio.js',"field(form,'الخلفيات: رابط HTTPS في كل سطر، ويمكن إضافة | مدة بالثواني','slides','textarea',settings.slides.join('\\n'));",'''const slideInput = field(form,'الخلفيات: رابط HTTPS في كل سطر، ويمكن إضافة | مدة بالثواني','slides','textarea',settings.slides.join('\\n'));
      const list = el('div'); form.append(list);
      const read = () => slideInput.value.split('\\n').map(s=>s.trim()).filter(Boolean);
      const render = () => {
        list.replaceChildren();
        read().forEach((line,i)=>{
          const row=el('div','','panel');const url=line.split(/\\s+\\|\\s+/)[0];
          const image=previewMedia(url,'image','صورة العرض '+(i+1));
          if(image){image.style.cssText='width:100%;max-height:130px;object-fit:contain';row.append(image);}
          const change=(fn)=>{const a=read();fn(a);slideInput.value=a.join('\\n');render();};
          const actions=el('div','','actions');
          actions.append(button('حذف الصورة',()=>{if(confirm('إزالة الصورة من العرض؟'))change(a=>a.splice(i,1));}),button('أعلى',()=>{if(i>0)change(a=>[a[i-1],a[i]]=[a[i],a[i-1]]);}),button('أسفل',()=>{if(i<read().length-1)change(a=>[a[i],a[i+1]]=[a[i+1],a[i]]);}));
          const pick=el('input');pick.type='file';pick.accept='image/jpeg,image/png,image/webp,image/gif';pick.hidden=true;
          const replaceButton=button('استبدال الصورة',()=>pick.click());
          pick.onchange=async()=>{if(!pick.files.length)return;replaceButton.disabled=true;save.disabled=true;try{const newUrl=await mediaValue({upload:{files:[pick.files[0]]}});const duration=line.split(/\\s+\\|\\s+/)[1];const a=read();if(a[i]!==line)throw Error('تغير ترتيب الصور؛ حاول مجددًا');a[i]=newUrl+(duration?' | '+duration:'');slideInput.value=a.join('\\n');render();}catch(err){report.textContent=err.message;}finally{replaceButton.disabled=false;save.disabled=false;}};
          actions.append(replaceButton,pick);row.append(actions);list.append(row);
        });
      };slideInput.addEventListener('change',render);render();''')
files['storefront.css']+='''\n/* AZHA V3 responsive slideshow and private business */
.store-slider #slideControls{opacity:0;transition:opacity .2s}
.store-slider:focus-within #slideControls{opacity:1}
.store-slider .hero-photo{width:100%;height:auto;aspect-ratio:4/3;object-fit:contain;max-height:480px}
.azha-business{display:grid;gap:12px;margin-block:16px;overflow-wrap:anywhere}
.azha-business .panel{padding:12px}.azha-business-dialog{max-height:85dvh;overflow:auto}
@media(max-width:780px){.hero-content{grid-template-columns:minmax(0,1fr);gap:20px}.store-slider .hero-photo{max-height:60vh;aspect-ratio:4/3}.azha-business .actions{gap:6px}.azha-business .button{padding:8px 12px}}
'''
backup=base.parent/(base.name+'-before-v3')
if backup.exists():raise SystemExit('Backup folder exists; rename it before continuing')
backup.mkdir()
for n in names:shutil.copy2(base/n,backup/n)
for n,c in files.items():(base/n).write_text(c,encoding='utf-8')
shutil.copy2(source/'azha-business.js',base/'azha-business.js')
print('Updated 5 files. Backup:',backup)
