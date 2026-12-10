-- Newer Supabase projects no longer grant new public tables to service_role
-- automatically. Only the Next.js server uses this role; anon and authenticated
-- stay without any grant (see the first migration).
grant usage on schema public to service_role;

grant select, insert, update, delete on
  public.warehouse_users,
  public.products,
  public.inventory_transactions,
  public.barcodes,
  public.product_photos
to service_role;

-- inventory_transactions.seq is an identity column.
grant usage, select on all sequences in schema public to service_role;
