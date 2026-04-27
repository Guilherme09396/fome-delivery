-- ============== STORES: delivery mode + geocode ==============
alter table public.stores
  add column if not exists delivery_mode text not null default 'fixed' check (delivery_mode in ('fixed','zones')),
  add column if not exists geocode_lat numeric,
  add column if not exists geocode_lng numeric;

-- ============== ORDERS: distance + rating flag ==============
alter table public.orders
  add column if not exists distance_km numeric,
  add column if not exists rating_done boolean not null default false;

-- ============== DELIVERY ZONES ==============
create table if not exists public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  label text not null,
  max_km numeric not null,
  fee numeric not null default 0,
  est_minutes integer not null default 30,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.delivery_zones enable row level security;

drop policy if exists "public reads zones" on public.delivery_zones;
create policy "public reads zones" on public.delivery_zones for select using (true);

drop policy if exists "owners manage zones" on public.delivery_zones;
create policy "owners manage zones" on public.delivery_zones for all to authenticated
  using (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(),'admin'))
  with check (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(),'admin'));

drop trigger if exists trg_zones_updated on public.delivery_zones;
create trigger trg_zones_updated before update on public.delivery_zones
  for each row execute function public.set_updated_at();

create index if not exists idx_zones_store on public.delivery_zones(store_id, position);

-- ============== REVIEWS ==============
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique,
  store_id uuid not null,
  customer_user_id uuid,
  customer_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.reviews enable row level security;

drop policy if exists "public reads reviews" on public.reviews;
create policy "public reads reviews" on public.reviews for select using (true);

-- Logged customer can review their delivered order once
drop policy if exists "customer creates review" on public.reviews;
create policy "customer creates review" on public.reviews for insert to authenticated
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and o.store_id = reviews.store_id
        and o.status = 'delivered'
        and (o.customer_user_id = auth.uid())
    )
  );

-- Guest can review using the guest order
drop policy if exists "guest creates review" on public.reviews;
create policy "guest creates review" on public.reviews for insert to anon
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and o.store_id = reviews.store_id
        and o.status = 'delivered'
        and o.customer_user_id is null
    )
  );

-- Owner of the review (or store owner) can edit / delete
drop policy if exists "customer updates own review" on public.reviews;
create policy "customer updates own review" on public.reviews for update to authenticated
  using (customer_user_id = auth.uid())
  with check (customer_user_id = auth.uid());

drop policy if exists "store owner deletes review" on public.reviews;
create policy "store owner deletes review" on public.reviews for delete to authenticated
  using (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(),'admin'));

drop trigger if exists trg_reviews_updated on public.reviews;
create trigger trg_reviews_updated before update on public.reviews
  for each row execute function public.set_updated_at();

create index if not exists idx_reviews_store on public.reviews(store_id, created_at desc);

-- Mark order as rated when a review is inserted (avoid double review)
create or replace function public.mark_order_rated()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.orders set rating_done = true where id = new.order_id;
  return new;
end $$;

drop trigger if exists trg_mark_order_rated on public.reviews;
create trigger trg_mark_order_rated after insert on public.reviews
  for each row execute function public.mark_order_rated();

-- ============== AUTO-COMPLETE ORDERS (Fase C) ==============
-- Function that closes orders sitting in 'on_the_way' for 3h+
create or replace function public.auto_complete_orders()
returns integer language plpgsql security definer set search_path = public as $$
declare _n integer;
begin
  update public.orders
     set status = 'delivered'
   where status = 'on_the_way'
     and updated_at < now() - interval '3 hours';
  get diagnostics _n = row_count;
  return _n;
end $$;

-- Enable cron extension (safe if already enabled)
create extension if not exists pg_cron;

-- Schedule the auto-complete job every hour
do $$
begin
  perform cron.unschedule('auto-complete-orders-hourly');
exception when others then null;
end $$;

select cron.schedule(
  'auto-complete-orders-hourly',
  '0 * * * *',
  $$ select public.auto_complete_orders(); $$
);

-- ============== ORDER_ITEMS: allow updates by store owner (notes only edge case) ==============
-- Not needed for MVP, skip.

-- ============== Helpful view for store rating average (optional) ==============
create or replace view public.store_ratings as
  select store_id,
         count(*)::int as total,
         coalesce(round(avg(rating)::numeric, 2), 0) as average
  from public.reviews
  group by store_id;