create table profiles(id uuid primary key references auth.users on delete cascade, name text not null, role text not null default 'seller' check(role in('owner','seller')));
create table products(id uuid primary key default gen_random_uuid(), name text not null, unit text not null, price numeric not null default 0 check(price>=0), stock numeric not null default 0 check(stock>=0));
create table customers(id uuid primary key default gen_random_uuid(), name text not null, phone text);
create table sales(id uuid primary key default gen_random_uuid(), customer_id uuid references customers, pay text not null check(pay in('cash','momo','credit')), total numeric not null default 0, due_date date, seller uuid not null default auth.uid() references profiles, at timestamptz not null default now(), check(pay<>'credit' or customer_id is not null));
create table sale_items(id bigint generated always as identity primary key, sale_id uuid not null references sales on delete cascade, product_id uuid not null references products, qty numeric not null check(qty>0), price numeric not null);
create table payments(id uuid primary key default gen_random_uuid(), customer_id uuid not null references customers, amount numeric not null check(amount>0), pay text not null check(pay in('cash','momo')), seller uuid not null default auth.uid() references profiles, at timestamptz not null default now());
create table stock_moves(id bigint generated always as identity primary key, product_id uuid not null references products, qty numeric not null, reason text not null check(reason in('delivery','spoilage')), cost numeric not null default 0, seller uuid not null default auth.uid() references profiles, at timestamptz not null default now());

create function new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,name) values(new.id, split_part(new.email,'@',1)); return new; end $$;
create trigger on_user after insert on auth.users for each row execute function new_user();
create function is_owner() returns boolean language sql security definer set search_path=public as $$ select exists(select 1 from profiles where id=auth.uid() and role='owner') $$;

do $$ declare t text; begin
 foreach t in array array['profiles','products','customers','sales','sale_items','payments','stock_moves'] loop
  execute format('alter table %I enable row level security',t);
  execute format('create policy read on %I for select to authenticated using(true)',t);
 end loop; end $$;
create policy add on customers for insert to authenticated with check(true);
create policy add on payments for insert to authenticated with check(seller=auth.uid());
create policy owner_add on products for insert to authenticated with check(is_owner());
create policy owner_edit on products for update to authenticated using(is_owner());

create function record_sale(p_items jsonb, p_pay text, p_customer uuid default null, p_due date default null) returns uuid language plpgsql security definer set search_path=public as $$
declare sid uuid; i record; pr numeric; t numeric:=0;
begin
 insert into sales(customer_id,pay,due_date) values(p_customer,p_pay,p_due) returning id into sid;
 for i in select * from jsonb_to_recordset(p_items) as x(product_id uuid, qty numeric) loop
  update products set stock=stock-i.qty where id=i.product_id and stock>=i.qty and price>0 returning price into pr;
  if not found then raise exception 'Not enough stock, or price not set'; end if;
  insert into sale_items(sale_id,product_id,qty,price) values(sid,i.product_id,i.qty,pr);
  t:=t+i.qty*pr;
 end loop;
 update sales set total=t where id=sid; return sid;
end $$;
create function void_sale(p_sale uuid) returns void language plpgsql security definer set search_path=public as $$
begin
 if not is_owner() then raise exception 'Only the owner can cancel sales'; end if;
 update products p set stock=stock+x.q from (select product_id, sum(qty) q from sale_items where sale_id=p_sale group by 1) x where p.id=x.product_id;
 delete from sales where id=p_sale;
end $$;
create function move_stock(p_product uuid, p_qty numeric, p_reason text, p_cost numeric default 0) returns void language plpgsql security definer set search_path=public as $$
begin
 if p_qty<=0 then raise exception 'Quantity must be above zero'; end if;
 insert into stock_moves(product_id,qty,reason,cost) values(p_product,p_qty,p_reason,p_cost);
 update products set stock=stock+case when p_reason='delivery' then p_qty else -p_qty end where id=p_product;
end $$;
revoke execute on function record_sale, void_sale, move_stock from public, anon;
grant execute on function record_sale, void_sale, move_stock to authenticated;

create view balances with (security_invoker=true) as
select c.*, coalesce((select sum(total) from sales where customer_id=c.id and pay='credit'),0) - coalesce((select sum(amount) from payments where customer_id=c.id),0) as balance,
 (select min(due_date) from sales where customer_id=c.id) as due from customers c;

insert into products(name,unit) values ('Tomatoes','kg'),('Onions','kg'),('Yellow bananas','bunch'),('Green peppers','kg'),('Carrots','kg');
