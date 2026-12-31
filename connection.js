'use strict';

window.azhaConnection = (() => {
  const {supabaseUrl = '',publishableKey = ''} = window.AZHA_CONFIG || {};
  const url = supabaseUrl.trim().replace(/\/$/,'');
  const key = publishableKey.trim();
  const live = Boolean(url || key);
  let token = '';
  let actor = null;
  const sessionKey = 'azha-admin-session-v1';
  function persistSession(refreshToken) {
    try { sessionStorage.setItem(sessionKey, JSON.stringify({access_token:token,refresh_token:refreshToken||''})); } catch (_) {}
  }
  function clearStoredSession() { try { sessionStorage.removeItem(sessionKey); } catch (_) {} }
  async function identifyActor() {
    const owners = await request('/rest/v1/azha_admins?select=user_id&limit=1',{admin:true});
    if (owners.length) { actor={owner:true,permissions:[]}; return; }
    const [staff] = await request('/rest/v1/azha_staff?select=active,permissions&active=eq.true&limit=1',{admin:true});
    if (!staff) throw Error('الحساب غير مفعّل.');
    actor={owner:false,permissions:staff.permissions||[]};
  }

  async function request(path,{method='GET',data,admin=false,prefer}={}) {
    if (!/^https:\/\/[a-z0-9.-]+$/i.test(url) || !key.startsWith('sb_publishable_')) {
      throw Error('راجع رابط Supabase ومفتاح Publishable في ملف config.js.');
    }
    if (admin && !token) throw Error('سجّل دخول الإدارة.');
    const headers = {apikey:key};
    if (admin) headers.Authorization = 'Bearer ' + token;
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    if (prefer) headers.Prefer = prefer;
    const response = await fetch(url + path,{method,headers,
      body:data === undefined ? undefined : JSON.stringify(data), signal:AbortSignal.timeout(30000)});
    const payload = await response.json().catch(() => null);
    if (response.status === 401 && admin) signOut();
    if (!response.ok) throw Error(payload?.message || payload?.msg || 'تعذّر الاتصال. حاول مرة ثانية.');
    return payload;
  }

  function rpc(name,data) {
    return request('/rest/v1/rpc/' + name,{method:'POST',data});
  }

  async function signIn(username,password) {
    const response = username.includes('@')
      ? await request('/auth/v1/token?grant_type=password',{method:'POST',data:{email:username,password}})
      : await request('/functions/v1/azha-staff',{method:'POST',data:{action:'login',username:username || 'azha-owner',pin:password}});
    token = response.access_token;
    if (!token) throw Error('لم يتم استلام جلسة دخول صالحة.');
    try { await identifyActor(); persistSession(response.refresh_token); }
    catch (error) { signOut(); throw error; }
  }

  async function restoreSession() {
    let saved;
    try { saved=JSON.parse(sessionStorage.getItem(sessionKey)||'null'); } catch (_) { saved=null; }
    if (!saved?.access_token) return false;
    token=saved.access_token;
    try { await identifyActor(); return true; }
    catch (firstError) {
      if (saved.refresh_token) {
        try {
          const refreshed=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',data:{refresh_token:saved.refresh_token}});
          if (!refreshed?.access_token) throw firstError;
          token=refreshed.access_token;
          await identifyActor();
          persistSession(refreshed.refresh_token||saved.refresh_token);
          return true;
        } catch (_) {}
      }
      signOut(); return false;
    }
  }
  function signOut() { token=''; actor=null; clearStoredSession(); }

  function serializeFile(file) {
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({name:file.name,type:file.type,data:reader.result.split(',')[1]});
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  function decodeFile(file) {
    const bytes = Uint8Array.from(atob(file.data),char => char.charCodeAt(0));
    return new File([bytes],file.name,{type:file.type});
  }

  function orderFields(order) {
    const {files,status,createdAt,price,id,...fields} = order;
    return {...fields,expectedPrice:price};
  }

  async function saveOrder(order) {
    const attachments = await Promise.all(order.files.map(serializeFile));
    await request('/rest/v1/rpc/azha_submit_order',{method:'POST',
      admin:order.source === 'إدخال يدوي', data:{p_id:order.id,p_fields:orderFields(order),p_files:attachments}});
  }

  async function saveCart(orders) {
    const attachments = await Promise.all(orders[0].files.map(serializeFile));
    await rpc('azha_submit_cart',{p_orders:orders.map(order=>({id:order.id,fields:orderFields(order)})),p_files:attachments});
  }

  // Where the visitor came from (?src=messenger|whatsapp), kept for this visit only.
  const channel = (() => {
    const src = new URLSearchParams(location.search).get('src');
    try {
      if (src === 'messenger' || src === 'whatsapp') sessionStorage.setItem('azha-src',src);
      return sessionStorage.getItem('azha-src') || 'website';
    } catch (_) { return src || 'website'; }
  })();

  function botReplies(method='GET',data,id) {
    const path = '/rest/v1/azha_bot_replies' + (id ? '?id=eq.' + encodeURIComponent(id) : method === 'GET' ? '?select=*&order=position,title' : '');
    return request(path,{method,data,admin:true,prefer:method === 'GET' ? undefined : 'return=representation'});
  }

  async function bookRamadan(orders, reference) {
    const attachments = await Promise.all(orders[0].files.map(serializeFile));
    return rpc('azha_book_ramadan_channel',{p_channel:channel,p_reference:reference,p_orders:orders.map(order=>({id:order.id,fields:orderFields(order)})),p_files:attachments});
  }

  async function readAdminPages(path) {
    const size = 200;
    const rows = [];
    for (let offset = 0; ; offset += size) {
      const page = await request(path + '&limit=' + size + '&offset=' + offset,{admin:true});
      rows.push(...page);
      if (page.length < size) return rows;
    }
  }

  async function listOrders() {
    const rows = await readAdminPages('/rest/v1/azha_orders?select=id,created_at,status,details,archived_at&order=created_at.desc,id.desc');
    return rows.map(row => ({...row.details,id:row.id,status:row.status,archivedAt:row.archived_at,createdAt:Date.parse(row.created_at)}));
  }

  async function loadFiles(id) {
    const rows = await request('/rest/v1/azha_orders?select=attachments&id=eq.' + encodeURIComponent(id),{admin:true});
    return (rows[0]?.attachments || []).map(decodeFile);
  }

  async function saveStatus(id,status) {
    return adminRpc('azha_order_state',{p_id:id,p_status:status});
  }

  async function uploadMedia(file) {
    if (!token) throw Error('سجّل دخول الإدارة.');
    const types = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','video/mp4':'mp4','video/webm':'webm'};
    const fontTypes = {woff2:'font/woff2',woff:'font/woff',ttf:'font/ttf',otf:'font/otf'};
    const suffix = file.name.split('.').pop().toLowerCase();
    const extension = types[file.type] || (Object.hasOwn(fontTypes,suffix) ? suffix : '');
    const contentType = types[file.type] ? file.type : fontTypes[extension];
    if (!extension || file.size > 20 * 1024 * 1024) throw Error('اختر صورة أو فيديو أو ملف خط صالحًا بحجم حتى 20 ميغابايت.');
    const path = 'gallery/' + crypto.randomUUID() + '.' + extension;
    const response = await fetch(url + '/storage/v1/object/azha-gallery/' + path,{method:'POST',
      headers:{apikey:key,Authorization:'Bearer ' + token,'Content-Type':contentType},body:file,signal:AbortSignal.timeout(60000)});
    if (!response.ok) throw Error('تعذّر رفع الوسائط. راجع صلاحية المعرض وحجم الملف.');
    return url + '/storage/v1/object/public/azha-gallery/' + path;
  }

  function adminRpc(name,data) {
    return request('/rest/v1/rpc/' + name,{method:'POST',data,admin:true});
  }

  function businessWrite(table,data,id) {
    if (!actor?.owner || !['jobs','payments','expenses'].includes(table)) throw Error('صلاحية المدير مطلوبة');
    if (id && !/^[0-9a-f-]{36}$/i.test(id)) throw Error('مرجع غير صالح');
    return request('/rest/v1/azha_v3_'+table+(id?'?id=eq.'+encodeURIComponent(id):''),{method:id?'PATCH':'POST',data,admin:true,prefer:'return=representation'}).then(rows=>{if(!Array.isArray(rows)||rows.length!==1)throw Error('لم يتم حفظ السجل');return rows[0]});
  }
  return {businessWrite,live,rpc,adminRpc,uploadMedia,signIn,restoreSession,signOut,isAdmin:()=>Boolean(actor),isOwner:()=>Boolean(actor?.owner),
    can:permission=>Boolean(actor?.owner || actor?.permissions.includes(permission) ||
      (permission === 'orders_read' && actor?.permissions.some(value=>['orders_update','finance_manage'].includes(value)))),
    staff:()=>readAdminPages('/rest/v1/azha_staff?select=user_id,username,name,active,permissions&order=username'),
    changeStaff:data=>request('/functions/v1/azha-staff',{method:'POST',data,admin:true}),
    saveOrder,saveCart,bookRamadan,botReplies,listOrders,loadFiles,saveStatus,
    members:()=>adminRpc('azha_member_list',{})};
})();
