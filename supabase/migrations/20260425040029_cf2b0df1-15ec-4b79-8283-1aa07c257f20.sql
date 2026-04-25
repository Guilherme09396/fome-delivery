-- Roles enum
create type public.app_role as enum ('admin', 'store_owner');

-- updated_at trigger function
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

-- user_roles table (separate, prevents privilege escalation)
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "users can view own roles" on public.user_roles
  for select to authenticated using (user_id = auth.uid());
create policy "admins manage roles" on public.user_roles
  for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

-- Stores
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text,
  cuisine text,
  logo_url text,
  banner_url text,
  accent_color text not null default '14 100% 57%',
  font_family text not null default 'Sora',
  theme_mode text not null default 'dark' check (theme_mode in ('dark','light')),
  menu_layout text not null default 'list' check (menu_layout in ('list','grid','featured')),
  hours jsonb not null default '{"mon":{"open":"10:00","close":"22:00","closed":false},"tue":{"open":"10:00","close":"22:00","closed":false},"wed":{"open":"10:00","close":"22:00","closed":false},"thu":{"open":"10:00","close":"22:00","closed":false},"fri":{"open":"10:00","close":"23:00","closed":false},"sat":{"open":"10:00","close":"23:00","closed":false},"sun":{"open":"10:00","close":"22:00","closed":false}}'::jsonb,
  delivery_radius_km numeric(5,2) not null default 5,
  delivery_fee numeric(10,2) not null default 0,
  min_order numeric(10,2) not null default 0,
  is_active boolean not null default true,
  is_paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.stores enable row level security;
create trigger stores_updated before update on public.stores for each row execute function public.set_updated_at();

-- Store owners link
create table public.store_owners (
  store_id uuid references public.stores(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamptz not null default now(),
  primary key (store_id, user_id)
);
alter table public.store_owners enable row level security;

-- Helper: is user owner of this store?
create or replace function public.is_store_owner(_user_id uuid, _store_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.store_owners where user_id = _user_id and store_id = _store_id)
$$;

-- Menu categories
create table public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.stores(id) on delete cascade not null,
  name text not null,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.menu_categories enable row level security;
create trigger cats_updated before update on public.menu_categories for each row execute function public.set_updated_at();

-- Menu items
create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.stores(id) on delete cascade not null,
  category_id uuid references public.menu_categories(id) on delete cascade not null,
  name text not null,
  description text,
  price numeric(10,2) not null default 0,
  image_url text,
  is_popular boolean not null default false,
  is_available boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.menu_items enable row level security;
create trigger items_updated before update on public.menu_items for each row execute function public.set_updated_at();

-- ===== RLS Policies =====

-- Stores: public read of active, owners manage their own
create policy "public reads active stores" on public.stores
  for select using (is_active = true or public.is_store_owner(auth.uid(), id) or public.has_role(auth.uid(),'admin'));
create policy "owners insert stores" on public.stores
  for insert to authenticated with check (auth.uid() is not null);
create policy "owners update own store" on public.stores
  for update to authenticated using (public.is_store_owner(auth.uid(), id) or public.has_role(auth.uid(),'admin'))
  with check (public.is_store_owner(auth.uid(), id) or public.has_role(auth.uid(),'admin'));
create policy "owners delete own store" on public.stores
  for delete to authenticated using (public.is_store_owner(auth.uid(), id) or public.has_role(auth.uid(),'admin'));

-- store_owners: visible to involved users; the creator inserts themselves
create policy "owners view own links" on public.store_owners
  for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "users link self as owner" on public.store_owners
  for insert to authenticated with check (user_id = auth.uid());
create policy "owners or admin remove link" on public.store_owners
  for delete to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

-- categories: public read, owners manage
create policy "public reads categories" on public.menu_categories
  for select using (true);
create policy "owners manage categories" on public.menu_categories
  for all to authenticated using (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(),'admin'))
  with check (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(),'admin'));

-- items: public read available, owners manage all
create policy "public reads available items" on public.menu_items
  for select using (is_available = true or public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(),'admin'));
create policy "owners manage items" on public.menu_items
  for all to authenticated using (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(),'admin'))
  with check (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(),'admin'));

-- Storage bucket for store assets (logos, banners, item images)
insert into storage.buckets (id, name, public) values ('store-assets', 'store-assets', true) on conflict do nothing;

create policy "public read store assets" on storage.objects
  for select using (bucket_id = 'store-assets');
create policy "authenticated upload store assets" on storage.objects
  for insert to authenticated with check (bucket_id = 'store-assets');
create policy "owners update own store assets" on storage.objects
  for update to authenticated using (bucket_id = 'store-assets' and owner = auth.uid());
create policy "owners delete own store assets" on storage.objects
  for delete to authenticated using (bucket_id = 'store-assets' and owner = auth.uid());