ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS driver_user_id uuid,
  ADD COLUMN IF NOT EXISTS picked_up_at timestamptz;

CREATE TABLE IF NOT EXISTS public.store_drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  user_id uuid NOT NULL,
  name text NOT NULL,
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(store_id, user_id)
);

ALTER TABLE public.store_drivers ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_store_driver(_user_id uuid, _store_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.store_drivers
    WHERE user_id = _user_id AND store_id = _store_id AND is_active = true
  )
$$;

CREATE POLICY "owners manage drivers" ON public.store_drivers
  FOR ALL TO authenticated
  USING (public.is_store_owner(auth.uid(), store_id) OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.is_store_owner(auth.uid(), store_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "driver reads own link" ON public.store_drivers
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE TRIGGER update_store_drivers_updated_at
  BEFORE UPDATE ON public.store_drivers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "driver reads relevant orders" ON public.orders
  FOR SELECT TO authenticated
  USING (
    public.is_store_driver(auth.uid(), store_id)
    AND status IN ('ready'::order_status, 'picked_up'::order_status, 'on_the_way'::order_status, 'delivered'::order_status)
  );

CREATE POLICY "driver updates assigned orders" ON public.orders
  FOR UPDATE TO authenticated
  USING (
    public.is_store_driver(auth.uid(), store_id)
    AND (driver_user_id IS NULL OR driver_user_id = auth.uid())
  )
  WITH CHECK (
    public.is_store_driver(auth.uid(), store_id)
    AND driver_user_id = auth.uid()
  );

CREATE OR REPLACE FUNCTION public.can_read_order(_order_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = _order_id
      AND (
        o.customer_user_id = _user_id
        OR public.is_store_owner(_user_id, o.store_id)
        OR public.has_role(_user_id, 'admin')
        OR (public.is_store_driver(_user_id, o.store_id)
            AND o.status IN ('ready'::order_status,'picked_up'::order_status,'on_the_way'::order_status,'delivered'::order_status))
      )
  )
$$;