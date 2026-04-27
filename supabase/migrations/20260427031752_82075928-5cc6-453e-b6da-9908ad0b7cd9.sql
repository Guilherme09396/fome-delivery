drop view if exists public.store_ratings;
create view public.store_ratings
with (security_invoker = true) as
  select store_id,
         count(*)::int as total,
         coalesce(round(avg(rating)::numeric, 2), 0) as average
  from public.reviews
  group by store_id;