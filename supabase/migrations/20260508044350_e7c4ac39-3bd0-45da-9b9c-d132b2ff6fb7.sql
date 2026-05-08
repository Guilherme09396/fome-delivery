-- Driver can read chat of orders he/she is the driver for (already covered by can_read_order via is_store_driver),
-- but ensure driver can INSERT messages as 'driver' on those orders.
CREATE POLICY "driver sends chat"
ON public.chat_messages
FOR INSERT
TO authenticated
WITH CHECK (
  sender = 'driver'::chat_sender
  AND EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = chat_messages.order_id
      AND o.driver_user_id = auth.uid()
  )
);