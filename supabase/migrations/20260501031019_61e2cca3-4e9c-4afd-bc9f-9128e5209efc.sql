-- 1) Precisão da localização do pedido
alter table public.orders
  add column if not exists geocode_accuracy text;

-- 2) Biblioteca de complementos: templates reutilizáveis
create table if not exists public.modifier_group_templates (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  name text not null,
  min_select int not null default 0,
  max_select int not null default 1,
  is_required boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.modifier_templates (
  id uuid primary key default gen_random_uuid(),
  group_template_id uuid not null references public.modifier_group_templates(id) on delete cascade,
  store_id uuid not null,
  name text not null,
  price_delta numeric not null default 0,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.modifier_groups
  add column if not exists template_id uuid;

-- RLS
alter table public.modifier_group_templates enable row level security;
alter table public.modifier_templates enable row level security;

-- Policies: owners manage, public reads
drop policy if exists "owners manage modifier_group_templates" on public.modifier_group_templates;
create policy "owners manage modifier_group_templates"
  on public.modifier_group_templates
  for all
  to authenticated
  using (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(), 'admin'::app_role))
  with check (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(), 'admin'::app_role));

drop policy if exists "public reads modifier_group_templates" on public.modifier_group_templates;
create policy "public reads modifier_group_templates"
  on public.modifier_group_templates
  for select
  to public
  using (true);

drop policy if exists "owners manage modifier_templates" on public.modifier_templates;
create policy "owners manage modifier_templates"
  on public.modifier_templates
  for all
  to authenticated
  using (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(), 'admin'::app_role))
  with check (public.is_store_owner(auth.uid(), store_id) or public.has_role(auth.uid(), 'admin'::app_role));

drop policy if exists "public reads modifier_templates" on public.modifier_templates;
create policy "public reads modifier_templates"
  on public.modifier_templates
  for select
  to public
  using (true);

-- Triggers updated_at
drop trigger if exists set_updated_at_modifier_group_templates on public.modifier_group_templates;
create trigger set_updated_at_modifier_group_templates
  before update on public.modifier_group_templates
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_modifier_templates on public.modifier_templates;
create trigger set_updated_at_modifier_templates
  before update on public.modifier_templates
  for each row execute function public.set_updated_at();

-- 3) Índices de performance
create index if not exists idx_orders_store_status_created
  on public.orders(store_id, status, created_at desc);

create index if not exists idx_chat_order_created
  on public.chat_messages(order_id, created_at);

create index if not exists idx_menu_items_store_cat_pos
  on public.menu_items(store_id, category_id, position);

create index if not exists idx_modifier_templates_group
  on public.modifier_templates(group_template_id, position);

create index if not exists idx_modifier_group_templates_store
  on public.modifier_group_templates(store_id, position);