-- Stock by lot: boxes of one product can have different expiry dates. Receiving adds lots;
-- withdrawing takes from the lot that expires first (FEFO), and the app tells staff which box to pick.
-- Stock received before this has no lot; it counts as "no expiry date recorded".

create table if not exists public.stock_lots (
  lot_id text primary key default gen_random_uuid()::text,
  product_id text not null references public.products (product_id) on delete cascade,
  expiry_date date,
  quantity integer not null check (quantity >= 0),
  created_at timestamptz not null default now()
);
create index if not exists stock_lots_product_idx on public.stock_lots (product_id, expiry_date) where quantity > 0;

-- Which lots each movement touched; also makes a retried movement apply only once.
create table if not exists public.lot_movements (
  transaction_id text not null references public.inventory_transactions (transaction_id) on delete cascade,
  lot_id text not null references public.stock_lots (lot_id) on delete cascade,
  quantity integer not null check (quantity > 0),
  primary key (transaction_id, lot_id)
);

alter table public.stock_lots enable row level security;
alter table public.lot_movements enable row level security;
revoke all on public.stock_lots, public.lot_movements from anon, authenticated;
grant select, insert, update, delete on public.stock_lots, public.lot_movements to service_role;

-- After a movement is recorded: IN adds its lots (any amount without a date becomes an undated lot);
-- OUT takes from the earliest-expiring lots first. Returns the lots used: [{expiryDate, quantity}].
create or replace function public.warehouse_apply_lots(
  p_transaction_id text, p_product_id text, p_type text, p_quantity integer, p_lots jsonb
) returns jsonb language plpgsql as $$
declare
  lot public.stock_lots;
  item jsonb;
  remaining integer := p_quantity;
  take integer;
  total integer := 0;
  new_id text;
  picks jsonb := '[]'::jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('warehouse-lots:' || p_product_id));
  if exists (select 1 from public.lot_movements where transaction_id = p_transaction_id) then
    select coalesce(jsonb_agg(jsonb_build_object('expiryDate', l.expiry_date, 'quantity', m.quantity)
      order by l.expiry_date asc nulls last), '[]'::jsonb)
    into picks
    from public.lot_movements m join public.stock_lots l on l.lot_id = m.lot_id
    where m.transaction_id = p_transaction_id;
    return picks;
  end if;

  if p_type = 'IN' then
    for item in select value from jsonb_array_elements(coalesce(p_lots, '[]'::jsonb)) loop
      take := (item ->> 'quantity')::integer;
      if take is null or take < 1 or total + take > p_quantity then
        raise exception using message = 'INVALID_LOTS', errcode = 'P0001';
      end if;
      total := total + take;
      insert into public.stock_lots (product_id, expiry_date, quantity)
        values (p_product_id, nullif(item ->> 'expiryDate', '')::date, take) returning lot_id into new_id;
      insert into public.lot_movements values (p_transaction_id, new_id, take);
      picks := picks || jsonb_build_object('expiryDate', nullif(item ->> 'expiryDate', ''), 'quantity', take);
    end loop;
    if total < p_quantity then
      insert into public.stock_lots (product_id, expiry_date, quantity)
        values (p_product_id, null, p_quantity - total) returning lot_id into new_id;
      insert into public.lot_movements values (p_transaction_id, new_id, p_quantity - total);
      picks := picks || jsonb_build_object('expiryDate', null, 'quantity', p_quantity - total);
    end if;
    return picks;
  end if;

  for lot in select * from public.stock_lots
    where product_id = p_product_id and quantity > 0
    order by expiry_date asc nulls last, created_at
    for update
  loop
    exit when remaining <= 0;
    take := least(remaining, lot.quantity);
    update public.stock_lots set quantity = quantity - take where lot_id = lot.lot_id;
    insert into public.lot_movements values (p_transaction_id, lot.lot_id, take);
    picks := picks || jsonb_build_object('expiryDate', lot.expiry_date, 'quantity', take);
    remaining := remaining - take;
  end loop;
  return picks;
end $$;

-- Sets a product's lots by hand (e.g. expiry dates for stock already on the shelf).
-- p_lots: [{expiryDate, quantity}]; together they may not exceed the product's balance.
create or replace function public.warehouse_set_lots(p_product_id text, p_lots jsonb) returns jsonb language plpgsql as $$
declare
  product public.products;
  item jsonb;
  total integer := 0;
  take integer;
begin
  perform pg_advisory_xact_lock(hashtext('warehouse-lots:' || p_product_id));
  select * into product from public.products where product_id = p_product_id and active for update;
  if not found then
    raise exception using message = 'PRODUCT_NOT_FOUND', errcode = 'P0001';
  end if;
  for item in select value from jsonb_array_elements(coalesce(p_lots, '[]'::jsonb)) loop
    take := (item ->> 'quantity')::integer;
    if take is null or take < 1 then
      raise exception using message = 'INVALID_LOTS', errcode = 'P0001';
    end if;
    total := total + take;
  end loop;
  if total > product.balance then
    raise exception using message = 'LOTS_EXCEED_STOCK', errcode = 'P0001';
  end if;
  delete from public.stock_lots where product_id = p_product_id;
  insert into public.stock_lots (product_id, expiry_date, quantity)
    select p_product_id, nullif(value ->> 'expiryDate', '')::date, (value ->> 'quantity')::integer
    from jsonb_array_elements(coalesce(p_lots, '[]'::jsonb));
  return jsonb_build_object('total', total);
end $$;

revoke execute on function public.warehouse_apply_lots(text, text, text, integer, jsonb), public.warehouse_set_lots(text, jsonb)
  from public, anon, authenticated;
grant execute on function public.warehouse_apply_lots(text, text, text, integer, jsonb), public.warehouse_set_lots(text, jsonb)
  to service_role;
