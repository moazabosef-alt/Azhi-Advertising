'use strict';

window.azhaVipAdmin = (() => {
  const target = get('adminVipList');

  function field(label,name,type) {
    const wrapper = node('label',label);
    const input = node('input');
    input.name = name;
    input.type = type;
    input.required = true;
    wrapper.append(input);
    return wrapper;
  }

  function controls(phone,kind) {
    const form = node('form',undefined,'panel');
    const title = {points:'تعديل رصيد النقاط',gift:'تسجيل هدية',draw:'إجراء سحب عشوائي'}[kind];
    const label = field({points:'سبب تعديل النقاط',gift:'اسم الهدية',draw:'اسم السحب'}[kind],'label','text');
    label.firstElementChild.minLength = 2;
    label.firstElementChild.maxLength = 140;
    form.append(node('h4',title),label);
    if (kind === 'points') {
      const points = field('النقاط (اكتب رقمًا سالبًا للخصم)','points','number');
      Object.assign(points.firstElementChild,{min:-100000,max:100000,step:1});
      form.append(points);
    }
    const submit = node('button',kind === 'draw' ? 'اختيار فائز' : 'حفظ','button light');
    const feedback = node('p');
    feedback.setAttribute('role','status');
    form.append(submit,feedback);
    let attempt;
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const label = form.elements.label.value.trim();
      const points = Number(form.elements.points?.value || 0);
      const signature = JSON.stringify([label,points]);
      if (kind === 'draw' && !window.confirm('إجراء سحب «' + label + '» بين الأعضاء المسجّلين؟')) return;
      if (attempt?.signature !== signature) attempt = {signature,id:crypto.randomUUID()};
      submit.disabled = true;
      feedback.textContent = '';
      try {
        await connection.adminRpc('azha_record_vip_reward',{
          p_id:attempt.id,p_phone:phone,p_kind:kind,p_label:label,p_points:points
        });
        await refresh('تم الحفظ.');
        attempt = null;
      } catch (error) {
        feedback.textContent = error.message || 'تعذّر حفظ المكافأة.';
      } finally {
        submit.disabled = false;
      }
    };
    return form;
  }

  async function refresh(success = '') {
    let members, draws, rewards = true;
    try {
      ({members,draws} = await connection.adminRpc('azha_vip_rewards_list',{}));
    } catch {
      members = await connection.members();
      draws = [];
      rewards = false;
    }
    if (!canAdmin('vip_read') || get('adminVip').hidden) return;
    const owner = connection.isOwner();
    const cards = members.map(member=>{
      const card = node('details',undefined,'panel');
      card.append(node('summary',member.name + ' · ' + member.phone + (member.liked ? ' · ♥ أعجب بالموقع' : '')));
      if (rewards) {
        card.append(node('p','رصيد النقاط ' + number.format(member.points)));
        if (member.gifts.length) card.append(node('p','آخر الهدايا · ' + member.gifts.join('، ')));
        if (owner) card.append(controls(member.phone,'points'),controls(member.phone,'gift'));
      }
      return card;
    });
    const result = node('p',success);
    result.hidden = !success;
    result.setAttribute('role','status');
    target.replaceChildren(result,...(cards.length ? cards : [node('p','لا يوجد أعضاء مسجّلون حتى الآن.')]));
    if (!rewards && owner) target.append(node('p','لتفعيل إدارة النقاط والهدايا والسحوبات، طبّق ملف VIP الخاص بـ Supabase.'));
    if (rewards && owner && members.length) target.append(controls(null,'draw'));
    if (draws.length) {
      const list = node('ul');
      list.append(...draws.map(draw=>node('li',draw.label + ' · ' + draw.name + ' · ' + draw.phone)));
      target.append(node('h4','آخر نتائج السحوبات'),list);
    }
  }

  return {refresh};
})();
