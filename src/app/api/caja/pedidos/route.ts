import { NextResponse, type NextRequest } from "next/server";
import { getPublicSupabaseClient } from "@/lib/supabase/public";
import { esUuidValido } from "@/lib/utils/text";
import { sendTelegramNotification } from "@/lib/telegram";

const METODOS_VALIDOS = new Set([
  "efectivo",
  "nequi",
  "tarjeta_online",
  "datafono",
  "final_mesa",
]);

const METODOS_LABEL: Record<string, string> = {
  efectivo: "Efectivo",
  nequi: "Nequi / Transferencia",
  tarjeta_online: "Tarjeta Online",
  datafono: "Datáfono",
  final_mesa: "Pagar al final en mesa",
};

function escapeHtml(txt: string): string {
  return txt
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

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
      esPruebaAdmin,
    } = body;

    if (!esUuidValido(eventoId) || !METODOS_VALIDOS.has(String(metodo_pago))) {
      return NextResponse.json({ ok: false, ignored: true }, { status: 200 });
    }

    const supabase = getPublicSupabaseClient();
    const { data: ev } = await supabase
      .from("eventos")
      .select("id, negocio_id, titulo, metadata_hospedaje, negocio:negocios(nombre)")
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

    // Notificación en tiempo real a Telegram únicamente para clientes reales (silenciar pruebas admin)
    const isAdminCookie = request.cookies.get("padonde_admin_device")?.value === "true";
    if (!esPruebaAdmin && !isAdminCookie) {
      try {
        const nombreRestaurante =
          (ev.negocio as any)?.nombre || ev.titulo || "Restaurante PaDónde";
        const ubicacionTxt = String(ubicacion || "Sin especificar").trim() || "Sin especificar";
        const detalleItems = itemsLimpios
          .slice(0, 8)
          .map(
            (it) =>
              `${it.cantidad}x ${it.nombre}${it.variante ? ` (${it.variante})` : ""}`
          )
          .join(", ");
        const resumenDetalle =
          itemsLimpios.length > 8
            ? `${detalleItems} (+${itemsLimpios.length - 8} más)`
            : detalleItems || "Pedido desde carta";
        const pagoLabel = METODOS_LABEL[String(metodo_pago)] || String(metodo_pago);

        const htmlMsg = [
          `🍽️ <b>¡Nuevo Pedido en Menú Digital!</b>`,
          `🏪 <b>Restaurante:</b> ${escapeHtml(nombreRestaurante)}`,
          `📍 <b>Ubicación:</b> ${escapeHtml(ubicacionTxt)}`,
          `🧾 <b>Detalle:</b> ${escapeHtml(resumenDetalle)}`,
          `💰 <b>Total:</b> $${total.toLocaleString("es-CO")} COP (Propina: $${propina.toLocaleString("es-CO")})`,
          `💳 <b>Pago:</b> ${escapeHtml(pagoLabel)}`,
          `🧪 <b>Origen:</b> ✅ Cliente Real`,
        ].join("\n");

        await sendTelegramNotification(htmlMsg, 2500);
      } catch {
        // No bloquear respuesta si Telegram falla o excede 2500ms
      }
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
