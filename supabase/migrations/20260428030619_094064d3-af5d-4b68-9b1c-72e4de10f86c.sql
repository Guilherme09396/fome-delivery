ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS auto_print boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS printer_name text,
  ADD COLUMN IF NOT EXISTS printer_mode text NOT NULL DEFAULT 'browser';
-- printer_mode: 'browser' (window.print 80mm) | 'qz' (agente QZ Tray)