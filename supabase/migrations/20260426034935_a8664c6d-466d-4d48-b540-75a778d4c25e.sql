create or replace function public.generate_order_code()
returns text language plpgsql
security definer set search_path = public as $$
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

create or replace function public.set_order_status_timestamps()
returns trigger language plpgsql
security definer set search_path = public as $$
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