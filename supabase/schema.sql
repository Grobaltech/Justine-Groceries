-- Additive grocery schema for the existing Chef Godwin Supabase project.
-- Project ref: tkhavvmijmwajtcyqklm. Existing Chef Godwin tables are untouched.
create table if not exists public.grocery_profiles(id uuid primary key references auth.users(id) on delete cascade,name text not null,role text not null default 'seller' check(role in('owner','seller')),created_at timestamptz not null default now());
create table if not exists public.grocery_products(id uuid primary key default gen_random_uuid(),name text not null,unit text not null,price numeric not null default 0 check(price>=0),stock numeric not null default 0 check(stock>=0),created_at timestamptz not null default now());
create table if not exists public.grocery_customers(id uuid primary key default gen_random_uuid(),name text not null,phone text,created_at timestamptz not null default now());
create table if not exists public.grocery_sales(id uuid primary key default gen_random_uuid(),customer_id uuid references public.grocery_customers(id),pay text not null check(pay in('cash','momo','credit')),total numeric not null default 0 check(total>=0),due_date date,seller uuid not null default auth.uid() references public.grocery_profiles(id),at timestamptz not null default now(),check(pay<>'credit' or customer_id is not null));
create table if not exists public.grocery_sale_items(id bigint generated always as identity primary key,sale_id uuid not null references public.grocery_sales(id) on delete cascade,product_id uuid not null references public.grocery_products(id),qty numeric not null check(qty>0),price numeric not null check(price>=0));
create table if not exists public.grocery_payments(id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.grocery_customers(id),amount numeric not null check(amount>0),pay text not null check(pay in('cash','momo')),seller uuid not null default auth.uid() references public.grocery_profiles(id),at timestamptz not null default now());
create table if not exists public.grocery_stock_moves(id bigint generated always as identity primary key,product_id uuid not null references public.grocery_products(id),qty numeric not null check(qty>0),reason text not null check(reason in('delivery','spoilage')),cost numeric not null default 0 check(cost>=0),seller uuid not null default auth.uid() references public.grocery_profiles(id),at timestamptz not null default now());
create index if not exists grocery_sales_at_idx on public.grocery_sales(at desc);
create index if not exists grocery_items_sale_idx on public.grocery_sale_items(sale_id);
create index if not exists grocery_payments_customer_idx on public.grocery_payments(customer_id);
create index if not exists grocery_stock_product_idx on public.grocery_stock_moves(product_id);

create or replace function public.grocery_is_owner() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.grocery_profiles where id=(select auth.uid()) and role='owner') $$;
revoke all on function public.grocery_is_owner() from public,anon;
grant execute on function public.grocery_is_owner() to authenticated;

do $$ declare t text; begin foreach t in array array['grocery_profiles','grocery_products','grocery_customers','grocery_sales','grocery_sale_items','grocery_payments','grocery_stock_moves'] loop execute format('alter table public.%I enable row level security',t); end loop; end $$;
drop policy if exists grocery_profile_self on public.grocery_profiles;
create policy grocery_profile_self on public.grocery_profiles for select to authenticated using(id=(select auth.uid()));
drop policy if exists grocery_products_read on public.grocery_products;
create policy grocery_products_read on public.grocery_products for select to authenticated using(exists(select 1 from public.grocery_profiles where id=(select auth.uid())));
drop policy if exists grocery_products_owner_insert on public.grocery_products;
create policy grocery_products_owner_insert on public.grocery_products for insert to authenticated with check(public.grocery_is_owner());
drop policy if exists grocery_products_owner_update on public.grocery_products;
create policy grocery_products_owner_update on public.grocery_products for update to authenticated using(public.grocery_is_owner()) with check(public.grocery_is_owner());
drop policy if exists grocery_customers_staff on public.grocery_customers;
create policy grocery_customers_staff on public.grocery_customers for all to authenticated using(exists(select 1 from public.grocery_profiles where id=(select auth.uid()))) with check(exists(select 1 from public.grocery_profiles where id=(select auth.uid())));
drop policy if exists grocery_sales_read on public.grocery_sales;
create policy grocery_sales_read on public.grocery_sales for select to authenticated using(exists(select 1 from public.grocery_profiles where id=(select auth.uid())));
drop policy if exists grocery_items_read on public.grocery_sale_items;
create policy grocery_items_read on public.grocery_sale_items for select to authenticated using(exists(select 1 from public.grocery_profiles where id=(select auth.uid())));
drop policy if exists grocery_payments_staff on public.grocery_payments;
create policy grocery_payments_staff on public.grocery_payments for all to authenticated using(exists(select 1 from public.grocery_profiles where id=(select auth.uid()))) with check(exists(select 1 from public.grocery_profiles where id=(select auth.uid())));
drop policy if exists grocery_stock_read on public.grocery_stock_moves;
create policy grocery_stock_read on public.grocery_stock_moves for select to authenticated using(exists(select 1 from public.grocery_profiles where id=(select auth.uid())));

create or replace function public.grocery_record_sale(p_items jsonb,p_pay text,p_customer uuid default null,p_due date default null) returns uuid language plpgsql security definer set search_path='' as $$
declare sid uuid; i record; pr numeric; total_amount numeric:=0;
begin
 if auth.uid() is null or not exists(select 1 from public.grocery_profiles where id=auth.uid()) then raise exception 'Shop access required'; end if;
 if p_pay not in('cash','momo','credit') then raise exception 'Invalid payment method'; end if;
 if p_pay='credit' and p_customer is null then raise exception 'Choose a customer for credit sales'; end if;
 insert into public.grocery_sales(customer_id,pay,due_date) values(p_customer,p_pay,p_due) returning id into sid;
 for i in select * from jsonb_to_recordset(p_items) as x(product_id uuid,qty numeric) loop
  if i.qty is null or i.qty<=0 then raise exception 'Quantity must be above zero'; end if;
  update public.grocery_products set stock=stock-i.qty where id=i.product_id and stock>=i.qty returning price into pr;
  if not found then raise exception 'Not enough stock or product missing'; end if;
  insert into public.grocery_sale_items(sale_id,product_id,qty,price) values(sid,i.product_id,i.qty,pr);
  total_amount:=total_amount+i.qty*pr;
 end loop;
 if total_amount<=0 then raise exception 'Sale total must be above zero'; end if;
 update public.grocery_sales set total=total_amount where id=sid;
 return sid;
end $$;

create or replace function public.grocery_move_stock(p_product uuid,p_qty numeric,p_reason text,p_cost numeric default 0) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.grocery_profiles where id=auth.uid()) then raise exception 'Shop access required'; end if;
 if p_qty is null or p_qty<=0 or p_reason not in('delivery','spoilage') then raise exception 'Invalid stock movement'; end if;
 if p_reason='spoilage' and not exists(select 1 from public.grocery_products where id=p_product and stock>=p_qty) then raise exception 'Not enough stock'; end if;
 insert into public.grocery_stock_moves(product_id,qty,reason,cost) values(p_product,p_qty,p_reason,coalesce(p_cost,0));
 update public.grocery_products set stock=stock+case when p_reason='delivery' then p_qty else -p_qty end where id=p_product;
 if not found then raise exception 'Product not found'; end if;
end $$;

create or replace function public.grocery_void_sale(p_sale uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.grocery_is_owner() then raise exception 'Only the shop owner can cancel sales'; end if;
 update public.grocery_products p set stock=p.stock+x.qty from(select product_id,sum(qty) qty from public.grocery_sale_items where sale_id=p_sale group by product_id) x where p.id=x.product_id;
 delete from public.grocery_sales where id=p_sale;
end $$;

revoke all on function public.grocery_record_sale(jsonb,text,uuid,date),public.grocery_move_stock(uuid,numeric,text,numeric),public.grocery_void_sale(uuid) from public,anon;
grant execute on function public.grocery_record_sale(jsonb,text,uuid,date),public.grocery_move_stock(uuid,numeric,text,numeric),public.grocery_void_sale(uuid) to authenticated;

drop view if exists public.grocery_balances;
create view public.grocery_balances with(security_invoker=true) as
select c.id,c.name,c.phone,
 coalesce((select sum(s.total) from public.grocery_sales s where s.customer_id=c.id and s.pay='credit'),0)-coalesce((select sum(p.amount) from public.grocery_payments p where p.customer_id=c.id),0) balance,
 (select min(s.due_date) from public.grocery_sales s where s.customer_id=c.id and s.pay='credit' and s.due_date is not null) due
from public.grocery_customers c;
grant select,insert,update,delete on public.grocery_profiles,public.grocery_products,public.grocery_customers,public.grocery_sales,public.grocery_sale_items,public.grocery_payments,public.grocery_stock_moves to authenticated;
grant select on public.grocery_balances to authenticated;
grant usage,select on sequence public.grocery_sale_items_id_seq to authenticated;
