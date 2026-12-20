-- 1. Products get an expiry date (optional).
alter table public.products add column if not exists expiry_date date;

-- 2. Every withdrawal carries a photo of the expiry date on the box. An admin reviews it
--    and presses "รับทราบ" (acknowledged_at / acknowledged_by).
create table if not exists public.withdrawal_evidence (
  transaction_id text primary key references public.inventory_transactions (transaction_id) on delete cascade,
  -- Object path in the withdraw-evidence bucket.
  file_path text not null,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  acknowledged_by text references public.warehouse_users (line_user_id)
);
create index if not exists withdrawal_evidence_pending_idx on public.withdrawal_evidence (created_at desc) where acknowledged_at is null;

alter table public.withdrawal_evidence enable row level security;
revoke all on public.withdrawal_evidence from anon, authenticated;
grant select, insert, update, delete on public.withdrawal_evidence to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('withdraw-evidence', 'withdraw-evidence', false, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;
