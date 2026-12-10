-- Warehouse schema, moved from the Google Sheets tabs Users, Products,
-- Transactions, Barcodes and ProductPhotos.
--
-- Only the Next.js server reaches this data, with the service role key after it
-- has verified the LINE ID token. RLS is on with no policies and anon /
-- authenticated get no grants, so the public API keys can read nothing.

create table public.warehouse_users (
  line_user_id text primary key check (line_user_id ~ '^U[0-9a-f]{32}$'),
  display_name text not null,
  role text not null check (role in ('ADMIN', 'STAFF')),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.products (
  product_id text primary key default gen_random_uuid()::text,
  sku text not null unique,
  product_name text not null,
  category text not null,
  base_unit text not null,
  min_stock integer not null default 0 check (min_stock >= 0),
  active boolean not null default true,
  -- Kept equal to the balance_after of the product's latest movement.
  balance integer not null default 0 check (balance >= 0),
  request_id text unique,
  fingerprint text,
  created_at timestamptz not null default now()
);

create table public.inventory_transactions (
  seq bigint generated always as identity unique,
  transaction_id text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  type text not null check (type in ('IN', 'OUT', 'ADJUST')),
  product_id text not null references public.products (product_id),
  product_name text not null,
  quantity integer not null check (quantity > 0),
  balance_after integer not null check (balance_after >= 0),
  reference text not null default '',
  request_id text unique,
  fingerprint text,
  -- Null for rows migrated from Google Sheets, which did not record it.
  actor_line_user_id text references public.warehouse_users (line_user_id)
);
create index inventory_transactions_product_idx on public.inventory_transactions (product_id, seq);

create table public.barcodes (
  barcode text primary key,
  product_id text not null unique references public.products (product_id),
  -- Object path in the barcode-labels bucket, once a PNG label is saved.
  file_path text
);

create table public.product_photos (
  product_id text primary key references public.products (product_id),
  -- Object path in the product-photos bucket.
  file_path text not null
);

alter table public.warehouse_users enable row level security;
alter table public.products enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.barcodes enable row level security;
alter table public.product_photos enable row level security;

revoke all on public.warehouse_users, public.products, public.inventory_transactions,
  public.barcodes, public.product_photos from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-photos', 'product-photos', false, 1048576, array['image/jpeg']),
  ('barcode-labels', 'barcode-labels', false, 524288, array['image/png'])
on conflict (id) do nothing;

-- Movements -----------------------------------------------------------------

create or replace function public.warehouse_transaction_json(t public.inventory_transactions)
returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'transactionId', t.transaction_id,
    'timestamp', to_char(t.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'type', t.type,
    'productId', t.product_id,
    'productName', t.product_name,
    'quantity', t.quantity,
    'balanceAfter', t.balance_after,
    'reference', t.reference
  )
$$;

-- Records one IN or OUT movement. A retried request_id returns the saved
-- movement, or REQUEST_CONFLICT if the retry carries different data.
create or replace function public.warehouse_record_movement(
  p_request_id text,
  p_product_id text,
  p_type text,
  p_quantity integer,
  p_reference text,
  p_fingerprint text,
  p_actor text
) returns jsonb language plpgsql as $$
declare
  previous public.inventory_transactions;
  product public.products;
  next_balance integer;
  saved public.inventory_transactions;
begin
  if p_type not in ('IN', 'OUT') or p_quantity is null or p_quantity < 1 then
    raise exception using message = 'INVALID_QUANTITY', errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('warehouse-request:' || p_request_id));

  select * into previous from public.inventory_transactions where request_id = p_request_id;
  if found then
    if previous.fingerprint is distinct from p_fingerprint then
      raise exception using message = 'REQUEST_CONFLICT', errcode = 'P0001';
    end if;
    return public.warehouse_transaction_json(previous);
  end if;

  select * into product from public.products
    where product_id = p_product_id and active
    for update;
  if not found then
    raise exception using message = 'PRODUCT_NOT_FOUND', errcode = 'P0001';
  end if;
  if p_type = 'OUT' and p_quantity > product.balance then
    raise exception using message = 'INSUFFICIENT_STOCK', errcode = 'P0001';
  end if;

  next_balance := case when p_type = 'IN' then product.balance + p_quantity else product.balance - p_quantity end;
  update public.products set balance = next_balance where product_id = product.product_id;
  insert into public.inventory_transactions
    (type, product_id, product_name, quantity, balance_after, reference, request_id, fingerprint, actor_line_user_id)
    values (p_type, product.product_id, product.product_name, p_quantity, next_balance,
            coalesce(p_reference, ''), p_request_id, p_fingerprint, p_actor)
    returning * into saved;
  return public.warehouse_transaction_json(saved);
end
$$;

-- Products ------------------------------------------------------------------

create or replace function public.warehouse_product_json(p public.products)
returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'productId', p.product_id,
    'sku', p.sku,
    'productName', p.product_name,
    'category', p.category,
    'baseUnit', p.base_unit,
    'minStock', p.min_stock,
    'active', p.active,
    'quantity', p.balance
  )
$$;

-- Creates a product. With no SKU it takes the next free MTH-0001 style code.
create or replace function public.warehouse_create_product(
  p_request_id text,
  p_sku text,
  p_product_name text,
  p_category text,
  p_base_unit text,
  p_min_stock integer,
  p_fingerprint text
) returns jsonb language plpgsql as $$
declare
  previous public.products;
  next_sku text := nullif(p_sku, '');
  candidate_index integer;
  saved public.products;
begin
  perform pg_advisory_xact_lock(hashtext('warehouse-products'));

  select * into previous from public.products where request_id = p_request_id;
  if found then
    if previous.fingerprint is distinct from p_fingerprint then
      raise exception using message = 'REQUEST_CONFLICT', errcode = 'P0001';
    end if;
    return public.warehouse_product_json(previous);
  end if;

  if next_sku is null then
    select count(*) + 1 into candidate_index from public.products;
    next_sku := 'MTH-' || lpad(candidate_index::text, 4, '0');
    while exists (select 1 from public.products where sku = next_sku) loop
      candidate_index := candidate_index + 1;
      next_sku := 'MTH-' || lpad(candidate_index::text, 4, '0');
    end loop;
  elsif exists (select 1 from public.products where sku = next_sku) then
    raise exception using message = 'DUPLICATE_SKU', errcode = 'P0001';
  end if;

  insert into public.products (sku, product_name, category, base_unit, min_stock, request_id, fingerprint)
    values (next_sku, p_product_name, p_category, p_base_unit, p_min_stock, p_request_id, p_fingerprint)
    returning * into saved;
  return public.warehouse_product_json(saved);
end
$$;

-- Users ---------------------------------------------------------------------

-- createUser, updateUser and deleteUser (which deactivates). There must always
-- be at least one active ADMIN left.
create or replace function public.warehouse_change_user(
  p_action text,
  p_line_user_id text,
  p_display_name text,
  p_role text
) returns jsonb language plpgsql as $$
declare
  previous public.warehouse_users;
  deleting boolean := p_action = 'deleteUser';
  next_role text := p_role;
  next_name text := p_display_name;
  next_active boolean := p_action <> 'deleteUser';
begin
  perform pg_advisory_xact_lock(hashtext('warehouse-users'));

  select * into previous from public.warehouse_users where line_user_id = p_line_user_id;
  if p_action = 'createUser' and found and previous.active then
    raise exception using message = 'USER_ALREADY_EXISTS', errcode = 'P0001';
  end if;
  if p_action <> 'createUser' and not found then
    raise exception using message = 'USER_NOT_FOUND', errcode = 'P0001';
  end if;
  if deleting then
    next_role := previous.role;
    next_name := previous.display_name;
  end if;
  if next_role is null or next_role not in ('ADMIN', 'STAFF') then
    raise exception using message = 'INVALID_ROLE', errcode = 'P0001';
  end if;
  if (next_role <> 'ADMIN' or not next_active) and not exists (
    select 1 from public.warehouse_users
    where line_user_id <> p_line_user_id and active and role = 'ADMIN'
  ) then
    raise exception using message = 'LAST_ADMIN_REQUIRED', errcode = 'P0001';
  end if;

  insert into public.warehouse_users (line_user_id, display_name, role, active)
    values (p_line_user_id, next_name, next_role, next_active)
    on conflict (line_user_id) do update
      set display_name = excluded.display_name, role = excluded.role, active = excluded.active;
  return jsonb_build_object(
    'lineUserId', p_line_user_id, 'displayName', next_name, 'role', next_role, 'active', next_active
  );
end
$$;

revoke all on function
  public.warehouse_transaction_json(public.inventory_transactions),
  public.warehouse_record_movement(text, text, text, integer, text, text, text),
  public.warehouse_product_json(public.products),
  public.warehouse_create_product(text, text, text, text, text, integer, text),
  public.warehouse_change_user(text, text, text, text)
from public, anon, authenticated;
grant execute on function
  public.warehouse_transaction_json(public.inventory_transactions),
  public.warehouse_record_movement(text, text, text, integer, text, text, text),
  public.warehouse_product_json(public.products),
  public.warehouse_create_product(text, text, text, text, text, integer, text),
  public.warehouse_change_user(text, text, text, text)
to service_role;
