import { NextResponse, type NextRequest } from "next/server";
import { getPublicSupabaseClient } from "@/lib/supabase/public";
import { esUuidValido } from "@/lib/utils/text";

const METODOS_VALIDOS = new Set([
  "efectivo",
  "nequi",
  "tarjeta_online",
  "datafono",
  "final_mesa",
]);

/**
 * Registra de forma silenciosa y no bloqueante un pedido enviado desde el Menú Digital
 * únicamente cuando el restaurante tiene activo Modo Pedido & Pago Directo.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const {
      eventoId,
      negocioId,
      ubicacion,
      items,
      subtotal_cop,
      propina_cop,
      total_cop,
      metodo_pago,
    } = body;

    if (!esUuidValido(eventoId) || !METODOS_VALIDOS.has(String(metodo_pago))) {
      return NextResponse.json({ ok: false, ignored: true }, { status: 200 });
    }

    const supabase = getPublicSupabaseClient();
    const { data: ev } = await supabase
      .from("eventos")
      .select("id, negocio_id, metadata_hospedaje")
      .eq("id", eventoId.trim())
      .maybeSingle();

    const habilitarPedidos = Boolean(ev?.metadata_hospedaje?.pedidos_config?.habilitarPedidos);
    if (!ev || !habilitarPedidos) {
      return NextResponse.json({ ok: false, ignored: true }, { status: 200 });
    }

    const itemsLimpios = Array.isArray(items)
      ? items.slice(0, 80).map((it: any) => ({
          nombre: String(it?.nombre || "Plato").slice(0, 140),
          variante: it?.variante ? String(it.variante).slice(0, 80) : null,
          cantidad: Math.max(1, Math.min(99, Math.round(Number(it?.cantidad) || 1))),
          precio_cop: Math.max(0, Math.round(Number(it?.precio_cop) || 0)),
        }))
      : [];

    const subtotal = Math.max(0, Math.round(Number(subtotal_cop) || 0));
    const propina = Math.max(0, Math.round(Number(propina_cop) || 0));
    const total = Math.max(0, Math.round(Number(total_cop) || subtotal + propina));

    const fechaColombia = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Bogota",
    }).format(new Date());

    const { error: insertErr } = await supabase.from("pedidos_restaurante").insert({
      evento_id: ev.id,
      negocio_id: ev.negocio_id || (esUuidValido(negocioId) ? negocioId.trim() : null),
      fecha_dia: fechaColombia,
      ubicacion: String(ubicacion || "").trim().slice(0, 120),
      items: itemsLimpios,
      subtotal_cop: subtotal,
      propina_cop: propina,
      total_cop: total,
      metodo_pago: String(metodo_pago),
      estado: "pendiente",
    });

    if (insertErr) {
      console.error("[API Caja Pedidos]", insertErr);
      return NextResponse.json(
        { ok: false, error: insertErr.message, code: insertErr.code },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
