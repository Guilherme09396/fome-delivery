-- =========================================================
-- ENUMS
-- =========================================================
create type public.order_status as enum (
  'pending',      -- aguardando aceite da loja
  'accepted',     -- loja aceitou
  'preparing',    -- em preparo
  'ready',        -- pronto para retirada/entrega
  'on_the_way',   -- saiu para entrega
  'delivered',    -- entregue / concluído
  'canceled',     -- cancelado
  'rejected'      -- recusado pela loja
);

create type public.payment_method as enum (
  'cash', 'pix', 'card_on_delivery', 'online'
);

create type public.payment_status as enum (
  'pending', 'paid', 'refunded', 'failed'
);

create type public.chat_sender as enum ('customer', 'store', 'system');

-- =========================================================
-- STORES: novos campos operacionais
-- =========================================================
alter table public.stores
  add column if not exists auto_accept boolean not null default false,
  add column if not exists default_prep_minutes integer not null default 30,
  add column if not exists accepted_payment_methods text[] not null
    default array['cash','pix','card_on_delivery']::text[],
  add column if not exists phone text,
  add column if not exists address text;

-- =========================================================
-- MENU_ITEMS: promo, pause, agenda
-- =========================================================
alter table public.menu_items
  add column if not exists promo_price numeric,
  add column if not exists is_paused boolean not null default false,
  add column if not exists schedule jsonb;
  -- schedule format (Fase 2): { "mon": [{from:"18:00", to:"23:00"}], ... }

-- =========================================================
-- MENU_CATEGORIES: agenda
-- =========================================================
alter table public.menu_categories
  add column if not exists is_paused boolean not null default false,
  add column if not exists schedule jsonb;

-- =========================================================
-- COMPLEMENTOS (estrutura pronta para Fase 2)
-- =========================================================
create table if not exists public.modifier_groups (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  item_id uuid not null references public.menu_items(id) on delete cascade,
  name text not null,
  min_select integer not null default 0,
  max_select integer not null default 1,
  is_required boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.modifiers (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.modifier_groups(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  price_delta numeric not null default 0,
  is_paused boolean not null default false,
  is_available boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.modifier_groups enable row level security;
alter table public.modifiers enable row level security;

create policy "public reads modifier_groups"
  on public.modifier_groups for select using (true);
create policy "owners manage modifier_groups"
  on public.modifier_groups for all to authenticated
  using (is_store_owner(auth.uid(), store_id) or has_role(auth.uid(), 'admin'))
  with check (is_store_owner(auth.uid(), store_id) or has_role(auth.uid(), 'admin'));

create policy "public reads modifiers"
  on public.modifiers for select using (true);
create policy "owners manage modifiers"
  on public.modifiers for all to authenticated
  using (is_store_owner(auth.uid(), store_id) or has_role(auth.uid(), 'admin'))
  with check (is_store_owner(auth.uid(), store_id) or has_role(auth.uid(), 'admin'));

-- =========================================================
-- ORDER CODE GENERATOR (curto, legível)
-- =========================================================
create or replace function public.generate_order_code()
returns text language plpgsql as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
begin
  for i in 1..5 loop
    result := result || substr(chars, 1 + floor(random()*length(chars))::int, 1);
  end loop;
  return result;
end $$;

-- =========================================================
-- ORDERS
-- =========================================================
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default public.generate_order_code(),
  store_id uuid not null references public.stores(id) on delete restrict,
  customer_user_id uuid, -- pode ser null (guest)
  customer_name text not null,
  customer_phone text not null,
  delivery_address text not null,
  delivery_complement text,
  delivery_notes text,

  status public.order_status not null default 'pending',

  subtotal numeric not null default 0,
  delivery_fee numeric not null default 0,
  discount numeric not null default 0,
  total numeric not null default 0,

  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'pending',
  change_for numeric, -- troco para (cash)

  estimated_minutes integer,
  accepted_at timestamptz,
  ready_at timestamptz,
  delivered_at timestamptz,
  canceled_at timestamptz,
  cancel_reason text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_store on public.orders(store_id, created_at desc);
create index if not exists idx_orders_customer on public.orders(customer_user_id);
create index if not exists idx_orders_status on public.orders(store_id, status);

-- =========================================================
-- ORDER_ITEMS (snapshot)
-- =========================================================
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_id uuid references public.menu_items(id) on delete set null,
  name text not null,
  unit_price numeric not null,
  quantity integer not null check (quantity > 0),
  notes text,
  modifiers jsonb, -- snapshot dos complementos (Fase 2)
  line_total numeric not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_items_order on public.order_items(order_id);

-- =========================================================
-- ORDER_STATUS_HISTORY
-- =========================================================
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  changed_by uuid,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_status_history_order on public.order_status_history(order_id, created_at);

-- Trigger: registra histórico em INSERT e quando status muda
create or replace function public.log_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT') then
    insert into public.order_status_history(order_id, status, changed_by)
    values (new.id, new.status, new.customer_user_id);
  elsif (tg_op = 'UPDATE' and new.status is distinct from old.status) then
    insert into public.order_status_history(order_id, status, changed_by)
    values (new.id, new.status, auth.uid());
  end if;
  return new;
end $$;

create trigger trg_log_order_status
  after insert or update on public.orders
  for each row execute function public.log_order_status();

-- Trigger: atualiza timestamps específicos por status
create or replace function public.set_order_status_timestamps()
returns trigger language plpgsql as $$
begin
  if (new.status is distinct from old.status) then
    if (new.status = 'accepted') then new.accepted_at := now(); end if;
    if (new.status = 'ready') then new.ready_at := now(); end if;
    if (new.status = 'delivered') then new.delivered_at := now(); end if;
    if (new.status in ('canceled','rejected')) then new.canceled_at := now(); end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger trg_order_timestamps
  before update on public.orders
  for each row execute function public.set_order_status_timestamps();

create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- =========================================================
-- CHAT_MESSAGES
-- =========================================================
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  sender public.chat_sender not null,
  sender_user_id uuid,
  content text not null,
  read_by_customer boolean not null default false,
  read_by_store boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_order on public.chat_messages(order_id, created_at);

-- =========================================================
-- PUSH SUBSCRIPTIONS (Web Push)
-- =========================================================
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_push_store on public.push_subscriptions(store_id);

-- =========================================================
-- HELPER: pode ler pedido?
-- =========================================================
create or replace function public.can_read_order(_order_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o
    where o.id = _order_id
      and (
        o.customer_user_id = _user_id
        or public.is_store_owner(_user_id, o.store_id)
        or public.has_role(_user_id, 'admin')
      )
  )
$$;

-- =========================================================
-- RLS
-- =========================================================
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.chat_messages enable row level security;
alter table public.push_subscriptions enable row level security;

-- ORDERS: cliente vê os seus, loja vê os dela
create policy "customer reads own orders"
  on public.orders for select to authenticated
  using (
    customer_user_id = auth.uid()
    or is_store_owner(auth.uid(), store_id)
    or has_role(auth.uid(), 'admin')
  );

-- Permite leitura pública por código (para guest acompanhar via link com o code)
-- Mantemos restrito a authenticated; guest tracking via código será resolvido por edge function se necessário.

create policy "anyone authenticated creates order"
  on public.orders for insert to authenticated
  with check (
    customer_user_id is null or customer_user_id = auth.uid()
  );

create policy "guests create order"
  on public.orders for insert to anon
  with check (customer_user_id is null);

create policy "store owner updates order"
  on public.orders for update to authenticated
  using (is_store_owner(auth.uid(), store_id) or has_role(auth.uid(), 'admin'))
  with check (is_store_owner(auth.uid(), store_id) or has_role(auth.uid(), 'admin'));

create policy "customer cancels own pending order"
  on public.orders for update to authenticated
  using (customer_user_id = auth.uid() and status = 'pending')
  with check (customer_user_id = auth.uid() and status in ('pending','canceled'));

-- ORDER_ITEMS
create policy "read items via order access"
  on public.order_items for select to authenticated
  using (can_read_order(order_id, auth.uid()));

create policy "insert items with order"
  on public.order_items for insert to authenticated
  with check (
    exists (select 1 from public.orders o where o.id = order_id
      and (o.customer_user_id = auth.uid() or is_store_owner(auth.uid(), o.store_id)))
  );

create policy "guests insert items"
  on public.order_items for insert to anon
  with check (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_user_id is null)
  );

-- STATUS HISTORY (somente leitura via app)
create policy "read status history via order"
  on public.order_status_history for select to authenticated
  using (can_read_order(order_id, auth.uid()));

-- CHAT
create policy "read chat via order"
  on public.chat_messages for select to authenticated
  using (can_read_order(order_id, auth.uid()));

create policy "send chat via order"
  on public.chat_messages for insert to authenticated
  with check (
    can_read_order(order_id, auth.uid())
    and (
      (sender = 'customer' and exists (
        select 1 from public.orders o where o.id = order_id and o.customer_user_id = auth.uid()
      ))
      or (sender = 'store' and is_store_owner(auth.uid(), store_id))
    )
  );

create policy "update chat read flags"
  on public.chat_messages for update to authenticated
  using (can_read_order(order_id, auth.uid()))
  with check (can_read_order(order_id, auth.uid()));

-- PUSH
create policy "owner reads own push subs"
  on public.push_subscriptions for select to authenticated
  using (user_id = auth.uid() and is_store_owner(auth.uid(), store_id));

create policy "owner inserts own push sub"
  on public.push_subscriptions for insert to authenticated
  with check (user_id = auth.uid() and is_store_owner(auth.uid(), store_id));

create policy "owner removes own push sub"
  on public.push_subscriptions for delete to authenticated
  using (user_id = auth.uid());

-- =========================================================
-- REALTIME
-- =========================================================
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_status_history;
alter publication supabase_realtime add table public.chat_messages;
