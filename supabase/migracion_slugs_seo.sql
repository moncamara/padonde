-- Migración No Destructiva: Slugs legibles SEO para public.eventos
-- Mantiene intacta la columna id (UUID) para retrocompatibilidad 301 de QRs e indexación.

-- 1. Respaldo completo previo a la migración
CREATE TABLE IF NOT EXISTS public.eventos_backup_pre_slugs AS
SELECT * FROM public.eventos;

-- 2. Columna slug única e índice de búsqueda rápida
ALTER TABLE public.eventos
  ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE;

CREATE INDEX IF NOT EXISTS idx_eventos_slug
  ON public.eventos (slug);

-- 3. Backfill seguro desde titulo (minúsculas, sin tildes, emojis ni caracteres especiales)
--    Agrega los primeros 4 caracteres del id únicamente si existe colisión de nombres duplicados.
WITH base AS (
  SELECT
    id,
    created_at,
    NULLIF(
      trim(
        both '-' FROM left(
          regexp_replace(
            translate(
              lower(COALESCE(titulo, '')),
              'áéíóúüñàèìòùâêîôûäëïöüçãõ',
              'aeiouunaeiouaeiouaeioucao'
            ),
            '[^a-z0-9]+',
            '-',
            'g'
          ),
          80
        )
      ),
      ''
    ) AS slug_limpio
  FROM public.eventos
  WHERE slug IS NULL
),
normalizados AS (
  SELECT
    id,
    created_at,
    COALESCE(slug_limpio, 'evento') AS base_slug
  FROM base
),
deduplicados AS (
  SELECT
    id,
    base_slug,
    ROW_NUMBER() OVER (PARTITION BY base_slug ORDER BY created_at ASC, id ASC) AS rn
  FROM normalizados
)
UPDATE public.eventos AS e
SET slug = CASE
  WHEN d.rn = 1 AND NOT EXISTS (
    SELECT 1 FROM public.eventos ex WHERE ex.slug = d.base_slug AND ex.id <> e.id
  )
    THEN d.base_slug
  ELSE d.base_slug || '-' || left(e.id::text, 4)
END
FROM deduplicados AS d
WHERE e.id = d.id
  AND e.slug IS NULL;
