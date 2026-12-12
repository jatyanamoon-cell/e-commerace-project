-- ============================================================
-- WM COLLECTIONS - DATABASE SCHEMA (PostgreSQL / Supabase)
-- ------------------------------------------------------------
-- Run this whole file once in Supabase:
--   Supabase Dashboard -> SQL Editor -> New query ->
--   paste this file -> Run.
-- It creates all tables, indexes and the store category
-- (Islamic Decor Lamps), plus the order-tracking function.
-- Order flow: pending -> confirmed -> out_for_delivery
--             -> delivered (admin moves it in /admin;
--             customer follows it on track-order.html).
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Categories (the 5 store categories) ----------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique
              check (slug in ('islamic-decor-lamps')),
  name        text not null,
  description text not null default '',
  image_url   text not null default '',   -- general category picture
  sort_order  int  not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- Products (starts empty) ----------
create table if not exists public.products (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories(id) on delete restrict,
  slug         text not null unique,
  name         text not null,
  details      text not null default '',
  price        numeric(12,2) not null check (price >= 0),
  old_price    numeric(12,2) check (old_price is null or old_price >= 0),
  rating       numeric(2,1) not null default 0 check (rating >= 0 and rating <= 5),
  badge        text not null default '',  -- e.g. New, Sale, Best Seller
  image_url    text not null default '',  -- this item's own picture (WebP)
  stock        int not null default 0 check (stock >= 0),
  is_active    boolean not null default true,
  is_featured  boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists idx_products_category   on public.products(category_id);
create index if not exists idx_products_active     on public.products(is_active);
create index if not exists idx_products_created    on public.products(created_at desc);
create index if not exists idx_products_featured   on public.products(is_featured) where is_featured;

-- ---------- Articles (daily updates) ----------
create table if not exists public.articles (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  title       text not null,
  category    text not null default 'General',
  excerpt     text not null default '',
  body        text not null default '',
  image_url   text not null default '',
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_articles_published on public.articles(is_published, published_at desc);

-- ---------- Customers ----------
create table if not exists public.customers (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null,
  phone       text not null,
  email       text,
  city        text not null default '',
  address     text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists idx_customers_phone on public.customers(phone);
create unique index if not exists idx_customers_email_unique
  on public.customers(lower(email)) where email is not null and email <> '';

-- ---------- Orders ----------
create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  order_code     text not null unique,  -- e.g. WM-12345678 shown to customer
  customer_id    uuid references public.customers(id) on delete set null,
  customer_name  text not null,
  customer_phone text not null,
  customer_city  text not null default '',
  customer_address text not null default '',
  payment_method text not null default 'Cash on Delivery'
                 check (payment_method in ('Cash on Delivery','JazzCash Online Transfer','Easypaisa Online Transfer')),
  status         text not null default 'pending'
                 check (status in ('pending','confirmed','out_for_delivery','delivered','cancelled')),
  subtotal       numeric(12,2) not null default 0 check (subtotal >= 0),
  shipping       numeric(12,2) not null default 0 check (shipping >= 0),
  total          numeric(12,2) not null default 0 check (total >= 0),
  notes          text not null default '',
  delivery_area  text not null default '',  -- 'uaf' (free) or 'faisalabad' (Rs 200)
  status_history jsonb not null default '[]'::jsonb,  -- [{status, at}, ...]
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists idx_orders_status  on public.orders(status);
create index if not exists idx_orders_created on public.orders(created_at desc);
create index if not exists idx_orders_phone   on public.orders(customer_phone);

-- ---------- Order items ----------
create table if not exists public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  product_id   uuid references public.products(id) on delete set null,
  product_name text not null,               -- saved copy, safe if product changes
  unit_price   numeric(12,2) not null check (unit_price >= 0),
  quantity     int not null check (quantity > 0),
  line_total   numeric(12,2) generated always as (unit_price * quantity) stored,
  created_at   timestamptz not null default now()
);
create index if not exists idx_order_items_order   on public.order_items(order_id);
create index if not exists idx_order_items_product on public.order_items(product_id);

-- ---------- Contact messages ----------
create table if not exists public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text not null default '',
  phone       text not null default '',
  subject     text not null default '',
  message     text not null,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists idx_contact_created on public.contact_messages(created_at desc);
create index if not exists idx_contact_unread  on public.contact_messages(is_read) where not is_read;

-- ---------- Newsletter subscribers ----------
create table if not exists public.newsletter_subscribers (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
create unique index if not exists idx_newsletter_email_unique
  on public.newsletter_subscribers(lower(email));

-- ---------- updated_at auto-touch ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['categories','products','articles','customers','orders']
  loop
    execute format('drop trigger if exists trg_%s_updated on public.%I', t, t);
    execute format('create trigger trg_%s_updated before update on public.%I
                    for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------- Seed: the one store category ----------
insert into public.categories (slug, name, description, image_url, sort_order) values
  ('islamic-decor-lamps', 'Islamic Decor Lamps',
   'Islamic calligraphy and floral decor lamps, Rs 1,499 per piece.',
   'images/cat-islamic-decor-lamps.webp', 1)
on conflict (slug) do nothing;

-- ---------- Row Level Security (Supabase) ----------
-- Public visitors can READ active categories/products/articles
-- and can INSERT orders, customers, messages and newsletter
-- signups. Only logged-in admin (authenticated) can manage
-- everything. Review these policies before going live.
alter table public.categories            enable row level security;
alter table public.products              enable row level security;
alter table public.articles              enable row level security;
alter table public.customers             enable row level security;
alter table public.orders                enable row level security;
alter table public.order_items           enable row level security;
alter table public.contact_messages      enable row level security;
alter table public.newsletter_subscribers enable row level security;

drop policy if exists "public read categories" on public.categories;
create policy "public read categories" on public.categories
  for select using (is_active);

drop policy if exists "public read products" on public.products;
create policy "public read products" on public.products
  for select using (is_active);

drop policy if exists "public read articles" on public.articles;
create policy "public read articles" on public.articles
  for select using (is_published);

drop policy if exists "public create customers" on public.customers;
create policy "public create customers" on public.customers
  for insert with check (true);

-- No public insert policy on orders/order_items on purpose:
-- customers place orders only through place_order() below,
-- which validates the order and inserts order + items in
-- one transaction. Direct anonymous inserts stay closed.
drop policy if exists "public create orders" on public.orders;
drop policy if exists "public create order items" on public.order_items;

drop policy if exists "public create contact messages" on public.contact_messages;
create policy "public create contact messages" on public.contact_messages
  for insert with check (true);

drop policy if exists "public subscribe newsletter" on public.newsletter_subscribers;
create policy "public subscribe newsletter" on public.newsletter_subscribers
  for insert with check (true);

-- Admin (any authenticated Supabase user) full access.
-- Create ONE admin user in Supabase Authentication and do
-- not allow public sign-ups.
do $$
declare t text;
begin
  foreach t in array array['categories','products','articles','customers',
                           'orders','order_items','contact_messages',
                           'newsletter_subscribers']
  loop
    execute format('drop policy if exists "admin full access" on public.%I', t);
    execute format('create policy "admin full access" on public.%I
                    for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ---------- Customer order tracking (public, safe) ----------
-- Customer enters Order ID + phone on track-order.html.
-- This function returns ONLY that one order (with its items
-- and status history) and only when the phone matches.
-- The orders table itself stays closed to the public.
create or replace function public.track_order(p_order_code text, p_phone text)
returns table (
  id uuid, order_code text, customer_name text, customer_phone text,
  customer_city text, customer_address text, delivery_area text,
  payment_method text, status text, status_history jsonb,
  subtotal numeric, shipping numeric, total numeric,
  created_at timestamptz, order_items jsonb
)
language sql security definer set search_path = public, extensions as $$
  select o.id, o.order_code, o.customer_name, o.customer_phone,
         o.customer_city, o.customer_address, o.delivery_area,
         o.payment_method, o.status, o.status_history,
         o.subtotal, o.shipping, o.total, o.created_at,
         coalesce(jsonb_agg(jsonb_build_object(
           'product_name', i.product_name,
           'unit_price', i.unit_price,
           'quantity', i.quantity)) filter (where i.id is not null), '[]'::jsonb)
  from public.orders o
  left join public.order_items i on i.order_id = o.id
  where upper(o.order_code) = upper(trim(p_order_code))
    and right(regexp_replace(o.customer_phone, '\D', '', 'g'), 10)
        = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
  group by o.id;
$$;
revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- ---------- Place an order (public, atomic) ----------
-- Checkout calls this one function. It forces status
-- "pending", derives shipping from the delivery area
-- (UAF free, elsewhere in Faisalabad Rs 200), computes
-- subtotal/total from the items, and inserts the order
-- and its items together -- so a failed item insert can
-- never leave an empty order behind, and a customer can
-- never create an already-confirmed/delivered order.
create or replace function public.place_order(p_order jsonb, p_items jsonb)
returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id uuid;
  v_shipping numeric(12,2);
  v_subtotal numeric(12,2);
  v_item jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 50 then
    raise exception 'Order must contain 1 to 50 items';
  end if;
  if coalesce(trim(p_order->>'order_code'), '') = ''
     or coalesce(trim(p_order->>'customer_name'), '') = ''
     or coalesce(trim(p_order->>'customer_phone'), '') = ''
     or coalesce(trim(p_order->>'customer_city'), '') = ''
     or coalesce(trim(p_order->>'customer_address'), '') = ''
     or coalesce(trim(p_order->>'payment_method'), '') = '' then
    raise exception 'Name, phone, city, address and payment method are required';
  end if;
  if length(regexp_replace(p_order->>'customer_phone', '\D', '', 'g')) < 10 then
    raise exception 'A valid phone / WhatsApp number is required';
  end if;
  if coalesce(p_order->>'payment_method', 'Cash on Delivery') not in
     ('Cash on Delivery','JazzCash Online Transfer','Easypaisa Online Transfer') then
    raise exception 'Invalid payment method';
  end if;

  v_shipping := case when p_order->>'delivery_area' = 'uaf' then 0 else 200 end;

  select coalesce(sum((i->>'unit_price')::numeric * (i->>'quantity')::int), 0)
    into v_subtotal
    from jsonb_array_elements(p_items) as i
   where coalesce(trim(i->>'product_name'), '') <> ''
     and (i->>'unit_price')::numeric >= 0
     and (i->>'quantity')::int between 1 and 100;
  if v_subtotal is null or v_subtotal <= 0 then
    raise exception 'Invalid order items';
  end if;

  insert into public.orders (
    order_code, customer_name, customer_phone, customer_city,
    customer_address, delivery_area, payment_method, status,
    status_history, subtotal, shipping, total)
  values (
    trim(p_order->>'order_code'),
    trim(p_order->>'customer_name'),
    trim(p_order->>'customer_phone'),
    coalesce(nullif(trim(p_order->>'customer_city'), ''), 'Faisalabad'),
    trim(p_order->>'customer_address'),
    coalesce(p_order->>'delivery_area', ''),
    coalesce(p_order->>'payment_method', 'Cash on Delivery'),
    'pending',
    jsonb_build_array(jsonb_build_object(
      'status', 'pending', 'at', now())),
    v_subtotal, v_shipping, v_subtotal + v_shipping)
  returning id into v_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.order_items (order_id, product_name, unit_price, quantity)
    values (v_id, trim(v_item->>'product_name'),
            (v_item->>'unit_price')::numeric,
            (v_item->>'quantity')::int);
  end loop;

  return trim(p_order->>'order_code');
end;
$$;
revoke all on function public.place_order(jsonb, jsonb) from public;
grant execute on function public.place_order(jsonb, jsonb) to anon, authenticated;

-- ============================================================
-- ADMIN PASSWORD (owner sets it himself, first visit)
-- ------------------------------------------------------------
-- No Supabase Auth user is needed for the admin panel.
-- First visit to /admin shows "New Password" +
-- "Retype New Password". admin_setup_password() stores ONLY
-- a bcrypt hash (pgcrypto crypt) - never plain text - and
-- refuses if a password is already set. Login checks the
-- bcrypt hash and returns a random session token; only the
-- token's SHA-256 hash is stored (12-hour expiry). Orders
-- are read/updated only through token-checked functions
-- below; the credential/session tables have RLS on and no
-- public policies, so anon cannot read them directly.
-- Forgot password? Owner deletes the row in Supabase SQL
-- Editor:  delete from public.admin_credentials;
-- then /admin shows the set-password form again.
-- ============================================================
create table if not exists public.admin_credentials (
  id            int primary key check (id = 1),
  username      text,           -- chosen by owner on first /admin visit
  password_hash text not null,  -- bcrypt via crypt()
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create table if not exists public.admin_sessions (
  token_hash text primary key,  -- sha256 hex of the token
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
-- for databases created before the username login existed:
alter table public.admin_credentials
  add column if not exists username text;
alter table public.admin_credentials enable row level security;
alter table public.admin_sessions    enable row level security;
-- (no policies on purpose: only the security-definer
--  functions below may touch these tables)

create or replace function public.admin_password_is_set()
returns boolean language sql security definer
set search_path = public, extensions as $$
  select exists (select 1 from public.admin_credentials where id = 1 and username is not null);
$$;

create or replace function public.admin_new_session()
returns text language plpgsql security definer
set search_path = public, extensions as $$
declare v_token text;
begin
  delete from public.admin_sessions where expires_at < now();
  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.admin_sessions (token_hash, expires_at)
  values (encode(digest(v_token, 'sha256'), 'hex'),
          now() + interval '12 hours');
  return v_token;
end;
$$;

create or replace function public.admin_setup_password(p_password text)
returns text language plpgsql security definer
set search_path = public, extensions as $$
begin
  if p_password is null or length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters';
  end if;
  if exists (select 1 from public.admin_credentials where id = 1) then
    raise exception 'Admin password is already set. Please log in.';
  end if;
  insert into public.admin_credentials (id, password_hash)
  values (1, crypt(p_password, gen_salt('bf', 10)));
  return public.admin_new_session();
end;
$$;

create or replace function public.admin_login_password(p_password text)
returns text language plpgsql security definer
set search_path = public, extensions as $$
declare v_hash text;
begin
  select password_hash into v_hash
    from public.admin_credentials where id = 1;
  if v_hash is null then
    raise exception 'Set your admin password first';
  end if;
  if crypt(coalesce(p_password,''), v_hash) <> v_hash then
    raise exception 'Wrong password';
  end if;
  return public.admin_new_session();
end;
$$;

create or replace function public.admin_check_session(p_token text)
returns boolean language sql security definer
set search_path = public, extensions as $$
  select exists (
    select 1 from public.admin_sessions
    where token_hash = encode(digest(coalesce(p_token,''), 'sha256'), 'hex')
      and expires_at > now());
$$;

create or replace function public.admin_logout(p_token text)
returns void language sql security definer
set search_path = public, extensions as $$
  delete from public.admin_sessions
  where token_hash = encode(digest(coalesce(p_token,''), 'sha256'), 'hex');
$$;

create or replace function public.admin_list_orders(p_token text)
returns setof jsonb language plpgsql security definer
set search_path = public, extensions as $$
begin
  if not public.admin_check_session(p_token) then
    raise exception 'Admin session expired. Please log in again.';
  end if;
  return query
    select to_jsonb(o) || jsonb_build_object('order_items',
      coalesce((select jsonb_agg(jsonb_build_object(
          'product_name', i.product_name,
          'unit_price', i.unit_price,
          'quantity', i.quantity) order by i.created_at)
        from public.order_items i where i.order_id = o.id),
        '[]'::jsonb))
    from public.orders o
    order by o.created_at desc
    limit 200;
end;
$$;

create or replace function public.admin_update_order_status(
  p_token text, p_order_code text, p_status text)
returns void language plpgsql security definer
set search_path = public, extensions as $$
begin
  if not public.admin_check_session(p_token) then
    raise exception 'Admin session expired. Please log in again.';
  end if;
  if p_status not in ('confirmed','out_for_delivery','delivered','cancelled') then
    raise exception 'Invalid status';
  end if;
  update public.orders
     set status = p_status,
         status_history = coalesce(status_history,'[]'::jsonb)
           || jsonb_build_array(jsonb_build_object(
                'status', p_status, 'at', now()))
   where order_code = p_order_code;
  if not found then raise exception 'Order not found'; end if;
end;
$$;


-- Username + password login (owner chooses both on first
-- visit to /admin; no admin link exists on the public site).
create or replace function public.admin_setup_credentials(
  p_username text, p_password text)
returns text language plpgsql security definer
set search_path = public, extensions as $$
begin
  if p_username is null or length(trim(p_username)) < 3 then
    raise exception 'Username must be at least 3 characters';
  end if;
  if p_password is null or length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters';
  end if;
  if exists (select 1 from public.admin_credentials
             where id = 1 and username is not null) then
    raise exception 'Admin username is already set. Please log in.';
  end if;
  insert into public.admin_credentials (id, username, password_hash)
  values (1, trim(p_username), crypt(p_password, gen_salt('bf', 10)))
  on conflict (id) do update
    set username = excluded.username,
        password_hash = excluded.password_hash,
        updated_at = now();
  return public.admin_new_session();
end;
$$;

create or replace function public.admin_login_credentials(
  p_username text, p_password text)
returns text language plpgsql security definer
set search_path = public, extensions as $$
declare v_user text; v_hash text;
begin
  select username, password_hash into v_user, v_hash
    from public.admin_credentials where id = 1;
  if v_user is null then
    raise exception 'Set your admin username and password first';
  end if;
  if v_user <> trim(coalesce(p_username,''))
     or crypt(coalesce(p_password,''), v_hash) <> v_hash then
    raise exception 'Wrong username or password';
  end if;
  return public.admin_new_session();
end;
$$;

create or replace function public.admin_change_password(
  p_token text, p_current_password text, p_new_password text)
returns void language plpgsql security definer
set search_path = public, extensions as $$
declare v_hash text;
begin
  if not public.admin_check_session(p_token) then
    raise exception 'Admin session expired. Please log in again.';
  end if;
  if p_new_password is null or length(p_new_password) < 8 then
    raise exception 'New password must be at least 8 characters';
  end if;
  select password_hash into v_hash
    from public.admin_credentials where id = 1;
  if v_hash is null
     or crypt(coalesce(p_current_password,''), v_hash) <> v_hash then
    raise exception 'Current password is wrong';
  end if;
  update public.admin_credentials
     set password_hash = crypt(p_new_password, gen_salt('bf', 10)),
         updated_at = now()
   where id = 1;
end;
$$;

revoke all on function public.admin_password_is_set() from public;
revoke all on function public.admin_new_session() from public;
revoke all on function public.admin_setup_password(text) from public;
revoke all on function public.admin_login_password(text) from public;
revoke all on function public.admin_check_session(text) from public;
revoke all on function public.admin_logout(text) from public;
revoke all on function public.admin_list_orders(text) from public;
revoke all on function public.admin_update_order_status(text,text,text) from public;
revoke all on function public.admin_setup_credentials(text,text) from public;
revoke all on function public.admin_login_credentials(text,text) from public;
revoke all on function public.admin_change_password(text,text,text) from public;
grant execute on function public.admin_password_is_set() to anon, authenticated;
grant execute on function public.admin_setup_credentials(text,text) to anon, authenticated;
grant execute on function public.admin_login_credentials(text,text) to anon, authenticated;
grant execute on function public.admin_change_password(text,text,text) to anon, authenticated;
grant execute on function public.admin_setup_password(text) to anon, authenticated;
grant execute on function public.admin_login_password(text) to anon, authenticated;
grant execute on function public.admin_logout(text) to anon, authenticated;
grant execute on function public.admin_list_orders(text) to anon, authenticated;
grant execute on function public.admin_update_order_status(text,text,text) to anon, authenticated;
-- admin_new_session / admin_check_session stay internal only.

-- ============================================================
-- ORDER EMAIL NOTIFICATION (activation required - see README)
-- ------------------------------------------------------------
-- The email itself is sent by the Supabase Edge Function in
-- supabase/functions/order-email/index.ts (Resend API).
-- It does NOT send by itself: owner must (1) deploy the
-- function, (2) set RESEND_API_KEY + webhook secret, and
-- (3) create a Database Webhook on INSERT into orders
-- pointing at the function. Full steps: README.txt section
-- "ORDER EMAIL ALERTS" and database/README-database.txt.
-- Until then: admin panel badge/beep + customer WhatsApp
-- button are the alerts. No email is claimed without setup.
-- ============================================================
