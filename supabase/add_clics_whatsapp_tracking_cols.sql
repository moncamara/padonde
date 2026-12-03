-- Columnas opcionales (nullables) para trazabilidad de leads en clics_whatsapp
-- 100% seguro y no bloqueante para producción
ALTER TABLE public.clics_whatsapp
  ADD COLUMN IF NOT EXISTS ip_hash TEXT,
  ADD COLUMN IF NOT EXISTS codigo_ref TEXT,
  ADD COLUMN IF NOT EXISTS valor_estimado_cop INTEGER,
  ADD COLUMN IF NOT EXISTS dispositivo_tipo TEXT;

CREATE INDEX IF NOT EXISTS idx_clics_whatsapp_codigo_ref
  ON public.clics_whatsapp (codigo_ref)
  WHERE codigo_ref IS NOT NULL;
