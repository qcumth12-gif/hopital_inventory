-- Deleting a product removes it from the database.
-- History keeps the product's name (product_name); its link to the product becomes empty.
-- The product's barcode and photo record go with it.

-- Drop whatever foreign keys point these columns at products, whatever they are named.
do $$
declare fk record;
begin
  for fk in
    select c.conrelid::regclass as tbl, c.conname
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.contype = 'f' and c.confrelid = 'public.products'::regclass and a.attname = 'product_id'
      and c.conrelid in ('public.inventory_transactions'::regclass, 'public.barcodes'::regclass, 'public.product_photos'::regclass)
  loop
    execute format('alter table %s drop constraint %I', fk.tbl, fk.conname);
  end loop;
end $$;

alter table public.inventory_transactions alter column product_id drop not null;

alter table public.inventory_transactions add constraint inventory_transactions_product_id_fkey
  foreign key (product_id) references public.products (product_id) on delete set null;
alter table public.barcodes add constraint barcodes_product_id_fkey
  foreign key (product_id) references public.products (product_id) on delete cascade;
alter table public.product_photos add constraint product_photos_product_id_fkey
  foreign key (product_id) references public.products (product_id) on delete cascade;

-- Products deleted earlier were only hidden; remove them now so their barcodes and SKUs are free.
delete from public.products where active = false and balance = 0;
