import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendTelegramNotification } from "@/lib/telegram";
import crypto from "crypto";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const {
      eventoId,
      negocioId: inputNegocioId,
      ubicacion = "tarjeta",
      aliado_nombre,
      tipo_categoria,
      eventoTitulo,
      precio,
      detalles,
      region_destino,
    } = body;

    const esPruebaAdmin = Boolean(
      detalles?.esPruebaAdmin ||
        body?.esPruebaAdmin ||
        request.cookies.get("padonde_admin_device")?.value === "true"
    );

    // 1. Filtro Anti-Admin: Si es dispositivo admin y NO es prueba explícita de Carta Digital,
    // respondemos exitosamente pero omitimos inserción y alerta para no contaminar métricas reales.
    const isAdminCookie = request.cookies.get("padonde_admin_device")?.value === "true";
    let isAuthAdmin = false;

    const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.endsWith("-auth-token"));
    if (hasAuthCookie) {
      const supabaseAuth = await createClient();
      const {
        data: { user },
      } = await supabaseAuth.auth.getUser();
      if (user) isAuthAdmin = true;
    }

    const esAdmin = isAdminCookie || isAuthAdmin || esPruebaAdmin;
    const permitirAlertaPruebaCarta =
      esAdmin && (ubicacion === "carta_digital" || ubicacion === "ver_lista_mesa");

    if (esAdmin && !permitirAlertaPruebaCarta) {
      return NextResponse.json({
        success: true,
        recorded: false,
        reason: isAdminCookie ? "admin_cookie" : "admin_session",
      });
    }

    const supabase = await createClient();

    const resolvedRegion = (region_destino || request.cookies.get("padonde_zona")?.value || "minca").toLowerCase();
    const regionLabel = resolvedRegion.includes("tayrona")
      ? "🌴 Tayrona"
      : resolvedRegion.includes("mendihuaca")
      ? "🌊 Mendihuaca"
      : "🌿 Minca";

    let negocioId = inputNegocioId;
    let resolvedAliado = aliado_nombre;
    let resolvedTitulo = eventoTitulo;

    const esUuidValido = (v: unknown): v is string =>
      typeof v === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.trim());

    const eventoIdUuid = esUuidValido(eventoId) ? eventoId.trim() : null;
    const negocioIdUuid = esUuidValido(negocioId) ? negocioId.trim() : null;

    // Si no vino el negocioId directamente pero sí el eventoId, lo resolvemos
    if ((!negocioIdUuid || !resolvedAliado || !resolvedTitulo) && eventoIdUuid) {
      const { data: ev } = await supabase
        .from("eventos")
        .select("negocio_id, titulo, negocio:negocios(nombre)")
        .eq("id", eventoIdUuid)
        .maybeSingle();

      if (ev) {
        if (!negocioId && ev.negocio_id) negocioId = ev.negocio_id;
        if (!resolvedTitulo && ev.titulo) resolvedTitulo = ev.titulo;
        if (!resolvedAliado && (ev.negocio as any)?.nombre) resolvedAliado = (ev.negocio as any).nombre;
      }
    }

    const finalNegocioUuid = esUuidValido(negocioId) ? negocioId.trim() : null;

    if (!resolvedAliado && finalNegocioUuid) {
      const { data: neg } = await supabase
        .from("negocios")
        .select("nombre")
        .eq("id", finalNegocioUuid)
        .maybeSingle();
      if (neg?.nombre) resolvedAliado = neg.nombre;
    }

    // 2. Huella anónima de IP (SHA-256) y tipo de dispositivo para detectar pruebas vs turistas únicos
    const forwardedFor = request.headers.get("x-forwarded-for") || "";
    const rawIp = forwardedFor.split(",")[0]?.trim() || "127.0.0.1";
    const ipHash = crypto
      .createHash("sha256")
      .update(rawIp + "padonde_salt_2026")
      .digest("hex")
      .slice(0, 32);

    const userAgent = request.headers.get("user-agent") || "";
    const dispositivoTipo = /iphone|ipad|ipod/i.test(userAgent)
      ? "iphone"
      : /android/i.test(userAgent)
      ? "android"
      : /macintosh|windows|linux/i.test(userAgent)
      ? "desktop"
      : "otro";

    const codigoRefInsert =
      typeof detalles?.codigoRef === "string" && detalles.codigoRef.trim()
        ? detalles.codigoRef.trim().slice(0, 24)
        : null;
    const rawPrecioInsert = Number(precio || detalles?.precioTotal || 0);
    const valorEstimadoInsert =
      Number.isFinite(rawPrecioInsert) && rawPrecioInsert > 0
        ? Math.round(rawPrecioInsert)
        : null;

    // 3. Insertar en la tabla de clics_whatsapp (omitir si es prueba admin o vista en mesa sin WhatsApp)
    let insertError: any = null;
    if (!esAdmin && ubicacion !== "ver_lista_mesa") {
      const baseInsert = {
        evento_id: eventoIdUuid,
        negocio_id: finalNegocioUuid,
        ubicacion: typeof ubicacion === "string" ? ubicacion.slice(0, 30) : "tarjeta",
      };

      const resInsert = await supabase.from("clics_whatsapp").insert({
        ...baseInsert,
        ip_hash: ipHash,
        codigo_ref: codigoRefInsert,
        valor_estimado_cop: valorEstimadoInsert,
        dispositivo_tipo: dispositivoTipo,
      });
      insertError = resInsert.error;

      if (insertError && insertError.code === "42703") {
        const fallbackRes = await supabase.from("clics_whatsapp").insert(baseInsert);
        insertError = fallbackRes.error;
      }

      if (insertError) {
        console.warn("Métricas WhatsApp (clics_whatsapp insert fallback):", insertError.message);
      }
    }

    // 4. Despachar alerta instantánea a Telegram (no enviar duplicado para carta_pedido porque /api/caja/pedidos envía el detalle completo)
    if (ubicacion !== "carta_pedido") {
      try {
      const isHospedaje = tipo_categoria === "hospedaje" || ubicacion === "cotizador_hospedaje";
      const isServicio = tipo_categoria === "servicio_esencial" || ubicacion === "servicios_esenciales";
      const codigoRef = typeof detalles?.codigoRef === "string" ? detalles.codigoRef.trim() : "";

      let lines: string[] = [];

      if (isHospedaje) {
        const habitacion = detalles?.habitacion || "Habitación";
        const noches = detalles?.noches ? `${detalles.noches} noche${detalles.noches > 1 ? "s" : ""}` : "";
        const personas = detalles?.huespedes ? `${detalles.huespedes} persona${detalles.huespedes > 1 ? "s" : ""}` : "";
        const estadia = [noches, personas].filter(Boolean).join(" • ");
        const fechasRango =
          detalles?.checkIn && detalles?.checkOut
            ? `${detalles.checkIn} → ${detalles.checkOut}`
            : "";
        const precioTotalVal = precio || detalles?.precioTotal;
        const precioFormatted = (precioTotalVal && Number(precioTotalVal) > 0)
          ? `$${Number(precioTotalVal).toLocaleString("es-CO")} COP`
          : "";

        lines = [
          `🏡 <b>¡Nueva Consulta de Hospedaje!</b>`,
          `📍 <b>Lugar:</b> ${resolvedAliado || "Hospedaje PaDónde"}`,
          `🛏️ <b>Acomodación:</b> ${habitacion}`,
        ];
        if (fechasRango) lines.push(`📅 <b>Fechas:</b> ${fechasRango}`);
        if (estadia) lines.push(`🗓️ <b>Estadía:</b> ${estadia}`);
        if (precioFormatted) lines.push(`💰 <b>Cotización:</b> ${precioFormatted}`);
        if (codigoRef) lines.push(`🏷️ <b>Ref:</b> <code>${codigoRef}</code>`);
        lines.push(`🔗 <b>Origen:</b> ${ubicacion === "cotizador_hospedaje" ? "Cotizador Web" : "Ficha del Hospedaje"}`);
      } else if (isServicio) {
        lines = [
          `💡 <b>¡Contacto a Servicio Esencial!</b>`,
          `🏥 <b>Punto:</b> ${resolvedAliado || "Servicio Esencial"}`,
        ];
        if (resolvedTitulo) lines.push(`📌 <b>Detalle:</b> ${resolvedTitulo}`);
        lines.push(`🔗 <b>Origen:</b> Directorio de Servicios Esenciales`);
      } else if (ubicacion === "ver_lista_mesa") {
        const seleccionTxt =
          typeof detalles?.resumenSeleccion === "string" && detalles.resumenSeleccion.trim()
            ? detalles.resumenSeleccion.trim()
            : "Selección en carta";
        const totalEst = Number(precio || 0);
        lines = [
          `🍽️ <b>Cliente armó orden en mesa (Ver Lista)</b>`,
          `🏪 <b>Restaurante:</b> ${resolvedAliado || "Restaurante PaDónde"}`,
          `🧾 <b>Selección:</b> ${seleccionTxt}`,
          `💰 <b>Total est.:</b> $${Math.round(totalEst).toLocaleString("es-CO")} COP`,
          `📍 <b>Vista:</b> En mesa (Mostrando pantalla al mesero)`,
          `🧪 <b>Origen:</b> ${esAdmin ? "Prueba Admin" : "Cliente Real"}`,
        ];
      } else if (ubicacion === "carta_digital") {
        const tipoOrigenCliente = esAdmin ? "🧪 Prueba Admin" : "✅ Cliente Real";
        lines = [
          `🍽️ <b>¡Consulta en Carta Digital!</b>`,
          `🏪 <b>Restaurante:</b> ${resolvedAliado || "Restaurante PaDónde"}`,
          `🔗 <b>Origen:</b> Carta Digital Interactiva`,
          `🧪 <b>Cliente:</b> ${tipoOrigenCliente}`,
        ];
        if (codigoRef) lines.push(`🏷️ <b>Ref:</b> <code>${codigoRef}</code>`);
      } else {
        const origenDesc =
          ubicacion === "tarjeta" || ubicacion === "tarjeta_feed"
            ? "Cartelera principal (tarjeta)"
            : ubicacion === "detalle" || ubicacion === "detalle_evento"
            ? "Página de detalle del plan"
            : ubicacion;

        lines = [
          `🌿 <b>¡Nueva Reserva en PaDónde!</b>`,
          `🎉 <b>Plan:</b> ${resolvedTitulo || "Evento / Experiencia"}`,
          `📍 <b>Aliado:</b> ${resolvedAliado || "Organizador"}`,
        ];
        if (precio && Number(precio) > 0) {
          lines.push(`💰 <b>Valor ref:</b> $${Number(precio).toLocaleString("es-CO")} COP`);
        }
        if (codigoRef) lines.push(`🏷️ <b>Ref:</b> <code>${codigoRef}</code>`);
        lines.push(`🔗 <b>Origen:</b> ${origenDesc}`);
      }

      lines.push(`🗺️ <b>Destino:</b> ${regionLabel}`);

      // Esperar despacho a Telegram con timeout máximo de 2500ms
      await sendTelegramNotification(lines.join("\n"), 2500);
    } catch (notifErr) {
      console.warn("Error formateando notificación Telegram:", notifErr);
    }
    }

    return NextResponse.json({ success: true, recorded: !insertError });
  } catch (err: any) {
    console.warn("Excepción al registrar clic WhatsApp:", err?.message || err);
    return NextResponse.json({ success: true, recorded: false });
  }
}

