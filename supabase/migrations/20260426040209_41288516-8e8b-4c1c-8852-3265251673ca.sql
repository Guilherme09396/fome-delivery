create policy "guests read own guest orders"
on public.orders for select
to anon
using (customer_user_id is null);

create policy "guests read items of guest orders"
on public.order_items for select
to anon
using (exists (
  select 1 from public.orders o
  where o.id = order_items.order_id and o.customer_user_id is null
));

create policy "guests read chat of guest orders"
on public.chat_messages for select
to anon
using (exists (
  select 1 from public.orders o
  where o.id = chat_messages.order_id and o.customer_user_id is null
));

create policy "guests send chat on guest orders"
on public.chat_messages for insert
to anon
with check (
  sender = 'customer' and exists (
    select 1 from public.orders o
    where o.id = chat_messages.order_id and o.customer_user_id is null
  )
);