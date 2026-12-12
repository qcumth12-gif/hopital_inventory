-- A product may have more than one barcode (another pack size or maker). Each barcode still
-- belongs to one product only (it stays the primary key).

-- Drop the one-barcode-per-product rule, whatever it is named.
do $$
declare uq record;
begin
  for uq in
    select c.conname
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.contype = 'u' and c.conrelid = 'public.barcodes'::regclass and a.attname = 'product_id'
      and array_length(c.conkey, 1) = 1
  loop
    execute format('alter table public.barcodes drop constraint %I', uq.conname);
  end loop;
end $$;

create index if not exists barcodes_product_idx on public.barcodes (product_id);
