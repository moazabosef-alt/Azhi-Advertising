from pathlib import Path
import sys
p=Path(sys.argv[1] if len(sys.argv)>1 else '.')/'ramadan.js'
s=p.read_text(encoding='utf-8')
changes=[("selected?'✓ مضافة بالفعل'","selected?'✓ تم الاختيار — اضغط للإلغاء'"),("choose.disabled=selected||!lines.length;","choose.disabled=!selected&&!lines.length;\n      if(selected){card.style.outline='2px solid #c9a24e';card.style.borderRadius='12px';}"),("choose.onclick=()=>{if(!window.azhaStudio.available(item.id)||send.disabled)return;picker.close();window.azhaRamadan.choose(item,lines);};","choose.onclick=()=>{if(send.disabled)return;if(selections.has(item.id)){selections.delete(item.id);invalidate();drawSelection();openPicker();return;}if(!window.azhaStudio.available(item.id))return;window.azhaRamadan.choose(item,lines);openPicker();};"),("else target.textContent='إجمالي سعر الإمساكيات ' + priceLabel(totalPrice(lines))","else target.textContent='إجمالي '+number.format(lines.reduce((sum,line)=>sum+line.quantity,0))+' قطعة — إجمالي السعر: ' + priceLabel(totalPrice(lines))"),("هذا السعر غير شامل للتوصيل.","قيمة الفاتورة لا تشمل رسوم التوصيل. (بعد موافقتك، سيتم إحالة رقم هاتفك إلى شركة التوصيل ليتواصل معك السائق للاتفاق على تكلفة التوصيل.)"),("['سعر الباقة',priceLabel(item.price)]","['سعر القطعة',item.price==null?'غير محدد':priceLabel(item.price/item.quantity)], ['سعر الباقة',priceLabel(item.price)]"),("['إجمالي سعر الإمساكيات',priceLabel(totalPrice(reservation.items))]","['إجمالي الكمية',number.format(reservation.items.reduce((sum,item)=>sum+item.quantity,0))+' قطعة'], ['إجمالي سعر الإمساكيات',priceLabel(totalPrice(reservation.items))]"),("contacts);\n    const amounts", "node('p','شكراً لثقتكم بنا، سعداء بخدمتكم. أزهى... لإبداع يصنع الفرق.','ramadan-confirmation-instruction'),contacts);\n    const amounts")]
for a,b in changes:
 if s.count(a)!=1: raise SystemExit('Source mismatch; no files changed: '+a)
 s=s.replace(a,b,1)
backup=p.with_suffix('.js.backup')
if backup.exists(): raise SystemExit('Backup already exists; no files changed')
backup.write_bytes(p.read_bytes());p.write_text(s,encoding='utf-8');print('Updated:',p)
