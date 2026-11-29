-- Migración: Cambiar el plan por defecto de comercios aliados nuevos a 'pro'
ALTER TABLE public.negocios ALTER COLUMN plan SET DEFAULT 'pro';
