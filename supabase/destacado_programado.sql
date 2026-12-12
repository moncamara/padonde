-- ==============================================================================
-- ⭐ PaDónde: Programación de Vigencia para Eventos Destacados (destacado_hasta)
-- ==============================================================================
-- Permite definir hasta qué fecha/hora un evento o hospedaje se mantiene como
-- Destacado en la cartelera pública, caducando automáticamente sin cron jobs.
-- Idempotente y 100% no destructivo.
-- ==============================================================================

ALTER TABLE public.eventos
  ADD COLUMN IF NOT EXISTS destacado_hasta TIMESTAMPTZ NULL;
