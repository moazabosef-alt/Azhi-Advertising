-- AZHA V5.0: Draft phone enquiries and pricing
-- REVIEW BEFORE APPLYING. This is a migration proposal, not applied to production.
-- Existing legacy rows remain intact. Do not run until backup + staging test.
begin;

alter table public.azha_followup_requests
  add column if not exists job_name text,
  add column if not exists job_owner_name text,
  add column if not exists unit_sale_price numeric(14,3),
  add column if not exists total_sale_price numeric(14,3),
  add column if not exists unit_cost numeric(14,3),
  add column if not exists total_cost numeric(14,3),
  add column if not exists pricing_mode text not null default 'unit',
  add column if not exists completeness jsonb not null default '{}'::jsonb;

-- Partial phone-intake records are permitted. Required fields are validated
-- only by the conversion function, not when saving a draft.
alter table public.azha_followup_requests
  alter column customer drop not null,
  alter column phone drop not null,
  alter column service drop not null,
  alter column quantity drop not null,
  alter column details drop not null;

alter table public.azha_followup_requests
  drop constraint if exists azha_followup_requests_customer_check,
  drop constraint if exists azha_followup_requests_phone_check;

alter table public.azha_followup_requests
  add constraint azha_followup_requests_customer_check
    check (customer is null or char_length(btrim(customer)) between 2 and 90),
  add constraint azha_followup_requests_phone_check
    check (phone is null or phone ~ '^[0-9]{8,15}$'),
  add constraint azha_followup_requests_pricing_mode_check
    check (pricing_mode in ('unit','total')),
  add constraint azha_followup_requests_nonnegative_prices
    check (
      coalesce(unit_sale_price,0)>=0 and coalesce(total_sale_price,0)>=0
      and coalesce(unit_cost,0)>=0 and coalesce(total_cost,0)>=0
    );

create or replace function public.azha_followup_save_draft(
 p_id uuid,
 p_job_name text,
 p_company text,
 p_job_owner_name text,
 p_phone text,
 p_service text,
 p_quantity integer,
 p_details text,
 p_notes text,
 p_pricing_mode text,
 p_unit_sale numeric,
 p_total_sale numeric,
 p_unit_cost numeric,
 p_total_cost numeric,
 p_status text
) returns uuid
language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
 if not azha_private.can('followup_manage') then
   raise exception 'صلاحية إدارة الطلبات الهاتفية مطلوبة.';
 end if;
 if length(coalesce(p_job_name,''))>160 or length(coalesce(p_company,''))>120
   or length(coalesce(p_job_owner_name,''))>90 or length(coalesce(p_details,''))>3000
   or length(coalesce(p_notes,''))>2000 then
   raise exception 'بعض الحقول تجاوزت الحد المسموح.';
 end if;
 if p_phone is not null and p_phone<>'' and p_phone !~ '^[0-9]{8,15}$' then
   raise exception 'رقم الهاتف غير صالح.';
 end if;
 if p_quantity is not null and p_quantity<1 then raise exception 'الكمية يجب أن تكون أكبر من صفر.'; end if;
 if p_pricing_mode not in ('unit','total') then raise exception 'طريقة التسعير غير صحيحة.'; end if;
 if p_status not in ('pending','contacted','waiting_details','ready','cancelled') then
   raise exception 'حالة المسودة غير صحيحة.';
 end if;
 if p_id is null then
   insert into public.azha_followup_requests(
     customer,phone,company,service,quantity,details,notes,status,
     job_name,job_owner_name,unit_sale_price,total_sale_price,unit_cost,total_cost,pricing_mode
   ) values (
     nullif(btrim(p_job_owner_name),''),nullif(p_phone,''),coalesce(p_company,''),nullif(p_service,''),
     p_quantity,nullif(btrim(p_details),''),coalesce(p_notes,''),p_status,
     nullif(btrim(p_job_name),''),nullif(btrim(p_job_owner_name),''),p_unit_sale,p_total_sale,p_unit_cost,p_total_cost,p_pricing_mode
   ) returning id into v_id;
 else
   update public.azha_followup_requests set
     customer=nullif(btrim(p_job_owner_name),''),
     phone=nullif(p_phone,''),
     company=coalesce(p_company,''),
     service=nullif(p_service,''),
     quantity=p_quantity,
     details=nullif(btrim(p_details),''),
     notes=coalesce(p_notes,''),
     status=p_status,
     job_name=nullif(btrim(p_job_name),''),
     job_owner_name=nullif(btrim(p_job_owner_name),''),
     unit_sale_price=p_unit_sale,total_sale_price=p_total_sale,
     unit_cost=p_unit_cost,total_cost=p_total_cost,
     pricing_mode=p_pricing_mode,updated_at=now()
   where id=p_id and status<>'converted'
   returning id into v_id;
   if v_id is null then raise exception 'المسودة غير موجودة أو سبق تحويلها.'; end if;
 end if;
 return v_id;
end $$;

create or replace function public.azha_followup_convert_v5(p_id uuid,p_order_id text)
returns text language plpgsql security definer set search_path=''
as $$
declare r public.azha_followup_requests%rowtype; v_sale numeric; v_cost numeric;
begin
 if not azha_private.can('followup_convert') then raise exception 'صلاحية التحويل إلى الإنتاج مطلوبة.'; end if;
 select * into r from public.azha_followup_requests where id=p_id for update;
 if not found or r.status='converted' then raise exception 'المسودة غير متاحة أو سبق تحويلها.'; end if;
 if nullif(btrim(r.job_name),'') is null or nullif(btrim(r.job_owner_name),'') is null
   or nullif(r.phone,'') is null or r.service is null or r.quantity is null
   or nullif(btrim(r.details),'') is null then
   raise exception 'أكمل اسم العمل وصاحبه والهاتف ونوع العمل والكمية والوصف قبل التحويل.';
 end if;
 if r.pricing_mode='unit' then
   if r.unit_sale_price is null then raise exception 'أدخل سعر البيع للقطعة.'; end if;
   v_sale:=r.unit_sale_price*r.quantity;
 else
   if r.total_sale_price is null then raise exception 'أدخل إجمالي سعر البيع.'; end if;
   v_sale:=r.total_sale_price;
 end if;
 if r.unit_cost is not null then v_cost:=r.unit_cost*r.quantity; else v_cost:=r.total_cost; end if;
 if p_order_id is null or p_order_id !~ '^AZ-[0-9A-F]{12}$' then raise exception 'رقم الطلب غير صالح.'; end if;
 insert into public.azha_orders(id,details,attachments,status)
 values(p_order_id,jsonb_build_object(
   'service',r.service,'quantity',r.quantity,'customer',r.job_owner_name,
   'business',coalesce(nullif(r.company,''),r.job_owner_name),'whatsapp',r.phone,
   'specs',r.details,'notes',r.notes,'source','إدخال يدوي',
   'price',v_sale,'unitSalePrice',r.unit_sale_price,'unitCost',r.unit_cost,
   'totalCost',v_cost,'expectedProfit',case when v_cost is null then null else v_sale-v_cost end,
   'jobName',r.job_name,'followupRequestId',r.id::text
 ),'[]'::jsonb,'جديد');
 update public.azha_followup_requests set status='converted',converted_order_id=p_order_id,updated_at=now() where id=p_id;
 return p_order_id;
end $$;

revoke all on function public.azha_followup_save_draft(uuid,text,text,text,text,text,integer,text,text,text,numeric,numeric,numeric,numeric,text) from public,anon;
revoke all on function public.azha_followup_convert_v5(uuid,text) from public,anon;
grant execute on function public.azha_followup_save_draft(uuid,text,text,text,text,text,integer,text,text,text,numeric,numeric,numeric,numeric,text) to authenticated;
grant execute on function public.azha_followup_convert_v5(uuid,text) to authenticated;

commit;
