-- Logistics Control Tower — Supabase Schema & Storage Setup
-- Run in the Supabase SQL Editor for a fresh project.
-- Note: This schema configures an open shared workspace (anon + authenticated)
-- with RLS enabled. Add Supabase Auth policies if you later require login.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Shipments
create table if not exists public.shipments (
  id text primary key,
  reference text not null,
  direction text not null check (direction in ('Inbound', 'Outbound')),
  partner text not null,
  items_summary text not null,
  category text not null check (category in ('Consumables', 'Merchandise', 'Display Fixtures')),
  carrier text not null,
  origin text not null,
  destination text not null,
  planned_arrival date not null,
  actual_or_eta date not null,
  display_date date,
  status text not null check (status in ('Scheduled', 'In Transit', 'Delayed', 'Customs Hold', 'Delivered')),
  planned_cost numeric(12, 2) not null default 0 check (planned_cost >= 0),
  actual_cost numeric(12, 2) not null default 0 check (actual_cost >= 0),
  delay_reason text,
  is_urgent_purchase boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_shipments_created_at on public.shipments (created_at desc);
create index if not exists idx_shipments_status on public.shipments (status);
create index if not exists idx_shipments_direction on public.shipments (direction);

drop trigger if exists trg_shipments_updated_at on public.shipments;
create trigger trg_shipments_updated_at
  before update on public.shipments
  for each row
  execute function public.set_updated_at();

-- 2. Consumables
create table if not exists public.consumables (
  id text primary key,
  sku text not null,
  name text not null,
  supplier text not null,
  image_url text,
  current_stock numeric(12, 2) not null default 0 check (current_stock >= 0),
  daily_burn_rate numeric(12, 2) not null default 0 check (daily_burn_rate >= 0),
  lead_time_days integer not null default 0 check (lead_time_days >= 0),
  safety_buffer_days integer not null default 0 check (safety_buffer_days >= 0),
  unit_cost_sar numeric(12, 2) not null default 0 check (unit_cost_sar >= 0),
  urgent_freight_premium_sar numeric(12, 2) not null default 0 check (urgent_freight_premium_sar >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_consumables_created_at on public.consumables (created_at desc);
create index if not exists idx_consumables_sku on public.consumables (sku);
create index if not exists idx_consumables_supplier on public.consumables (supplier);

drop trigger if exists trg_consumables_updated_at on public.consumables;
create trigger trg_consumables_updated_at
  before update on public.consumables
  for each row
  execute function public.set_updated_at();

-- Data API grants & RLS
grant select, insert, update, delete on table public.shipments to anon, authenticated;
grant select, insert, update, delete on table public.consumables to anon, authenticated;

alter table public.shipments enable row level security;
alter table public.consumables enable row level security;

create policy "Shared workspace can read shipments"
  on public.shipments for select to anon, authenticated using (true);
create policy "Shared workspace can insert shipments"
  on public.shipments for insert to anon, authenticated with check (true);
create policy "Shared workspace can update shipments"
  on public.shipments for update to anon, authenticated using (true) with check (true);
create policy "Shared workspace can delete shipments"
  on public.shipments for delete to anon, authenticated using (true);

create policy "Shared workspace can read consumables"
  on public.consumables for select to anon, authenticated using (true);
create policy "Shared workspace can insert consumables"
  on public.consumables for insert to anon, authenticated with check (true);
create policy "Shared workspace can update consumables"
  on public.consumables for update to anon, authenticated using (true) with check (true);
create policy "Shared workspace can delete consumables"
  on public.consumables for delete to anon, authenticated using (true);

-- Realtime replication
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shipments'
    ) then
      alter publication supabase_realtime add table public.shipments;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'consumables'
    ) then
      alter publication supabase_realtime add table public.consumables;
    end if;
  end if;
end $$;

-- Storage bucket for consumable SKU images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'consumable-images',
  'consumable-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Shared workspace can upload consumable images" on storage.objects;
create policy "Shared workspace can upload consumable images"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'consumable-images');

drop policy if exists "Shared workspace can read uploaded consumable images" on storage.objects;
create policy "Shared workspace can read uploaded consumable images"
  on storage.objects for select
  to anon, authenticated
  using (
    bucket_id = 'consumable-images'
    and (storage.foldername(name))[1] = 'uploads'
  );

drop policy if exists "Shared workspace can delete consumable images" on storage.objects;
create policy "Shared workspace can delete consumable images"
  on storage.objects for delete
  to anon, authenticated
  using (
    bucket_id = 'consumable-images'
    and (storage.foldername(name))[1] = 'uploads'
  );
