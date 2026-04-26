create or replace function public.create_order_with_items(
  _store_id uuid,
  _customer_name text,
  _customer_phone text,
  _delivery_address text,
  _delivery_complement text,
  _delivery_notes text,
  _subtotal numeric,
  _delivery_fee numeric,
  _discount numeric,
  _total numeric,
  _payment_method text,
  _change_for numeric,
  _estimated_minutes int,
  _auto_accept boolean,
  _items jsonb
) returns table(id uuid, code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  _order_id uuid;
  _order_code text;
  _user uuid := auth.uid();
begin
  insert into public.orders(
    store_id, customer_user_id, customer_name, customer_phone,
    delivery_address, delivery_complement, delivery_notes,
    subtotal, delivery_fee, discount, total,
    payment_method, change_for, estimated_minutes, status, code
  ) values (
    _store_id, _user, _customer_name, _customer_phone,
    _delivery_address, nullif(_delivery_complement,''), nullif(_delivery_notes,''),
    _subtotal, _delivery_fee, _discount, _total,
    _payment_method::payment_method, _change_for, _estimated_minutes,
    case when _auto_accept then 'accepted'::order_status else 'pending'::order_status end,
    public.generate_order_code()
  )
  returning orders.id, orders.code into _order_id, _order_code;

  insert into public.order_items(order_id, item_id, name, unit_price, quantity, line_total)
  select _order_id,
         (it->>'item_id')::uuid,
         it->>'name',
         (it->>'unit_price')::numeric,
         (it->>'quantity')::int,
         (it->>'line_total')::numeric
  from jsonb_array_elements(_items) as it;

  return query select _order_id, _order_code;
end;
$$;

grant execute on function public.create_order_with_items(
  uuid, text, text, text, text, text, numeric, numeric, numeric, numeric, text, numeric, int, boolean, jsonb
) to anon, authenticated;