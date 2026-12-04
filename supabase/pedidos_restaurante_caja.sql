-- Módulo de Contabilidad Básica y Cierre de Caja para Menú Digital PaDónde
-- Ejecutar en Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.pedidos_restaurante (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evento_id uuid NOT NULL REFERENCES public.eventos(id) ON DELETE CASCADE,
  negocio_id uuid NULL,
  fecha_dia date NOT NULL DEFAULT (now() AT TIME ZONE 'America/Bogota')::date,
  created_at timestamptz NOT NULL DEFAULT now(),
  ubicacion text NOT NULL DEFAULT '',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal_cop integer NOT NULL DEFAULT 0,
  propina_cop integer NOT NULL DEFAULT 0,
  total_cop integer NOT NULL DEFAULT 0,
  metodo_pago text NOT NULL CHECK (
    metodo_pago IN ('efectivo', 'nequi', 'tarjeta_online', 'datafono', 'final_mesa')
  ),
  estado text NOT NULL DEFAULT 'pendiente' CHECK (
    estado IN ('pendiente', 'pagado', 'cancelado')
  )
);

-- Índice compuesto para consultas instantáneas por restaurante y fecha
CREATE INDEX IF NOT EXISTS idx_pedidos_restaurante_evento_fecha
  ON public.pedidos_restaurante (evento_id, fecha_dia, created_at DESC);

ALTER TABLE public.pedidos_restaurante ENABLE ROW LEVEL SECURITY;

-- 1. El menú público solo puede insertar nuevos pedidos en estado 'pendiente'
DROP POLICY IF EXISTS "Permitir insertar pedido pendiente desde menu publico" ON public.pedidos_restaurante;
CREATE POLICY "Permitir insertar pedido pendiente desde menu publico"
  ON public.pedidos_restaurante
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (estado = 'pendiente');

-- 2. RPC seguro para leer pedidos de un día validando el PIN configurado en pedidos_config.pinCaja
CREATE OR REPLACE FUNCTION public.caja_listar_pedidos(
  p_evento_id uuid,
  p_fecha date,
  p_pin text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pin_config text;
  v_pedidos jsonb;
BEGIN
  SELECT NULLIF(trim(COALESCE(metadata_hospedaje->'pedidos_config'->>'pinCaja', '')), '')
  INTO v_pin_config
  FROM public.eventos
  WHERE id = p_evento_id;

  IF v_pin_config IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'pin_no_configurado');
  END IF;

  IF trim(COALESCE(p_pin, '')) <> v_pin_config THEN
    RETURN jsonb_build_object('ok', false, 'error', 'pin_invalido');
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(p) ORDER BY p.created_at DESC), '[]'::jsonb)
  INTO v_pedidos
  FROM (
    SELECT
      id,
      evento_id,
      negocio_id,
      fecha_dia,
      created_at,
      ubicacion,
      items,
      subtotal_cop,
      propina_cop,
      total_cop,
      metodo_pago,
      estado
    FROM public.pedidos_restaurante
    WHERE evento_id = p_evento_id
      AND fecha_dia = p_fecha
    ORDER BY created_at DESC
  ) p;

  RETURN jsonb_build_object('ok', true, 'pedidos', v_pedidos);
END;
$$;

-- 3. RPC seguro para actualizar el estado de un pedido validando el PIN configurado
CREATE OR REPLACE FUNCTION public.caja_actualizar_estado_pedido(
  p_evento_id uuid,
  p_pedido_id uuid,
  p_pin text,
  p_estado text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pin_config text;
BEGIN
  IF p_estado NOT IN ('pendiente', 'pagado', 'cancelado') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'estado_invalido');
  END IF;

  SELECT NULLIF(trim(COALESCE(metadata_hospedaje->'pedidos_config'->>'pinCaja', '')), '')
  INTO v_pin_config
  FROM public.eventos
  WHERE id = p_evento_id;

  IF v_pin_config IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'pin_no_configurado');
  END IF;

  IF trim(COALESCE(p_pin, '')) <> v_pin_config THEN
    RETURN jsonb_build_object('ok', false, 'error', 'pin_invalido');
  END IF;

  UPDATE public.pedidos_restaurante
  SET estado = p_estado
  WHERE id = p_pedido_id
    AND evento_id = p_evento_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'pedido_no_encontrado');
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.caja_listar_pedidos(uuid, date, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.caja_actualizar_estado_pedido(uuid, uuid, text, text) TO anon, authenticated;
