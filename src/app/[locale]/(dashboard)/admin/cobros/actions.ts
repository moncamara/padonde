"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type {
  FilaCobroAliado,
  FilaCobroCalculada,
  KpisCobros,
  ObtenerCobrosResult,
  UpsertAcuerdoComercialPayload,
  RegistrarRenovacionInput,
  ActionCobroResult,
  EstadoPago,
  AcuerdoComercial,
} from "@/lib/types";
import {
  getHoyColombia,
  sumarMesesAFecha,
  calcularEstadoCobroDinamico,
  esAliadoPausadoOInactivo,
  extraerTotalPagosDeNotas,
  extraerInfoMenuDeNotas,
  aplicarTagMenuANotas,
} from "./cobrosUtils";
import { sincronizarRankingPublicoAliados } from "../rankingSync";

function revalidarRutasCobrosYPlanificador() {
  revalidatePath("/admin/cobros");
  revalidatePath("/[locale]/(dashboard)/admin/cobros", "page");
  revalidatePath("/admin/aliados");
  for (const loc of ["es", "en", "fr", "de"] as const) {
    revalidatePath(`/${loc}/armar-plan`);
  }
}

// ─── Server Action: Obtener Cobros y KPIs ────────────────────────────────────

/**
 * Consulta la vista `vista_cobros_aliados`, computa en tiempo real los estados y
 * genera los KPIs consolidados de tesorería y cartera para el módulo /admin/cobros.
 * Excluye del 'Total por Cobrar' y cartera activa a los aliados inactivos o pausados.
 */
export async function obtenerCobrosAliadosAction(): Promise<ObtenerCobrosResult> {
  try {
    const supabase = await createClient();

    // 1. Verificar sesión autenticada de Super Admin
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        success: false,
        kpis: {
          totalPorCobrarCop: 0,
          totalRecaudadoCop: 0,
          totalCarteraActivaCop: 0,
          aliadosEnCortesia: 0,
          aliadosPorVencer: 0,
          aliadosVencidos: 0,
          aliadosAlDia: 0,
          aliadosPausados: 0,
          totalAliadosActivos: 0,
          totalAliados: 0,
        },
        aliados: [],
        error: "No autorizado. Debes iniciar sesión como administrador.",
      };
    }

    // 2. Consultar vista consolidada
    const { data, error } = await supabase
      .from("vista_cobros_aliados")
      .select("*")
      .order("proximo_cobro", { ascending: true });

    if (error) {
      console.error("[obtenerCobrosAliadosAction] Error al consultar vista_cobros_aliados:", error);
      return {
        success: false,
        kpis: {
          totalPorCobrarCop: 0,
          totalRecaudadoCop: 0,
          totalCarteraActivaCop: 0,
          aliadosEnCortesia: 0,
          aliadosPorVencer: 0,
          aliadosVencidos: 0,
          aliadosAlDia: 0,
          aliadosPausados: 0,
          totalAliadosActivos: 0,
          totalAliados: 0,
        },
        aliados: [],
        error: `Error en base de datos: ${error.message}`,
      };
    }

    const hoy = getHoyColombia();
    const filas = (data || []) as FilaCobroAliado[];

    // 3. Evaluar estados dinámicos y acumular KPIs
    let totalPorCobrarCop = 0;
    let totalRecaudadoCop = 0;
    let totalCarteraActivaCop = 0;
    let aliadosEnCortesia = 0;
    let aliadosPorVencer = 0;
    let aliadosVencidos = 0;
    let aliadosAlDia = 0;
    let aliadosPausados = 0;

    const aliadosCalculados: FilaCobroCalculada[] = filas.map((aliado) => {
      const tarifa = Number(aliado.tarifa_pactada_cop) || 0;
      const esPausado = esAliadoPausadoOInactivo(aliado);

      const { estadoCalculado, diasRestantes, diasTranscurridos } = calcularEstadoCobroDinamico({
        estadoGuardado: aliado.estado_pago,
        fechaPrimerMensaje: aliado.fecha_primer_mensaje,
        diasCortesia: aliado.dias_cortesia,
        proximoCobro: aliado.proximo_cobro,
        hoyColombia: hoy,
        negocioActivo: aliado.negocio_activo,
      });

      // Contadores de KPIs: EXCLUIR pausados o inactivos de la cartera a cobrar y recaudos
      if (esPausado || estadoCalculado === "pausado" || estadoCalculado === "cancelado") {
        aliadosPausados++;
      } else {
        totalCarteraActivaCop += tarifa;

        const montoEnNotas = extraerTotalPagosDeNotas(aliado.notas_acuerdo);
        if (montoEnNotas > 0) {
          totalRecaudadoCop += montoEnNotas;
        } else if (estadoCalculado === "al_dia") {
          totalRecaudadoCop += tarifa;
        }

        switch (estadoCalculado) {
          case "vencido":
            aliadosVencidos++;
            totalPorCobrarCop += tarifa;
            break;
          case "por_vencer":
            aliadosPorVencer++;
            totalPorCobrarCop += tarifa;
            break;
          case "en_cortesia":
            aliadosEnCortesia++;
            break;
          case "al_dia":
            aliadosAlDia++;
            break;
        }
      }

      return {
        ...aliado,
        estado_calculado: estadoCalculado,
        dias_restantes: diasRestantes,
        dias_transcurridos: diasTranscurridos,
      };
    });

    // 4. Ordenamiento inteligente: Urgencias activas primero, pausados al final
    const prioridadEstado: Record<EstadoPago, number> = {
      vencido: 1,
      por_vencer: 2,
      en_cortesia: 3,
      al_dia: 4,
      pausado: 5,
      cancelado: 6,
    };

    aliadosCalculados.sort((a, b) => {
      const diffPrioridad =
        (prioridadEstado[a.estado_calculado] || 99) - (prioridadEstado[b.estado_calculado] || 99);
      if (diffPrioridad !== 0) return diffPrioridad;
      return a.dias_restantes - b.dias_restantes;
    });

    const totalAliadosActivos = Math.max(0, aliadosCalculados.length - aliadosPausados);

    const kpis: KpisCobros = {
      totalPorCobrarCop,
      totalRecaudadoCop,
      totalCarteraActivaCop,
      aliadosEnCortesia,
      aliadosPorVencer,
      aliadosVencidos,
      aliadosAlDia,
      aliadosPausados,
      totalAliadosActivos,
      totalAliados: aliadosCalculados.length,
    };

    return {
      success: true,
      kpis,
      aliados: aliadosCalculados,
    };
  } catch (err: any) {
    console.error("[obtenerCobrosAliadosAction] Error inesperado:", err);
    return {
      success: false,
      kpis: {
        totalPorCobrarCop: 0,
        totalRecaudadoCop: 0,
        totalCarteraActivaCop: 0,
        aliadosEnCortesia: 0,
        aliadosPorVencer: 0,
        aliadosVencidos: 0,
        aliadosAlDia: 0,
        aliadosPausados: 0,
        totalAliadosActivos: 0,
        totalAliados: 0,
      },
      aliados: [],
      error: err?.message || "Ocurrió un error inesperado al calcular cobros.",
    };
  }
}

// ─── Server Action: Actualizar Acuerdo Comercial ────────────────────────────

/**
 * Modifica o inserta los parámetros comerciales de un aliado (tarifa, modalidad, cortesía, etc.).
 * También permite alternar el estado activo/pausado del negocio en PaDónde.
 */
export async function actualizarAcuerdoComercialAction(
  payload: UpsertAcuerdoComercialPayload
): Promise<ActionCobroResult> {
  try {
    const supabase = await createClient();

    // 1. Verificar sesión de Super Admin
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "No autorizado. Inicia sesión en el panel." };
    }

    if (!payload.negocio_id) {
      return { success: false, error: "El ID del negocio aliado es obligatorio." };
    }

    // 2. Si se solicitó pausar o cambiar negocio_activo, actualizar tabla negocios
    if (payload.negocio_activo !== undefined) {
      const { error: negError } = await supabase
        .from("negocios")
        .update({ activo: payload.negocio_activo })
        .eq("id", payload.negocio_id);

      if (negError) {
        console.error("[actualizarAcuerdoComercialAction] Error al actualizar negocios.activo:", negError);
      }
    } else if (payload.estado_pago === "pausado" || payload.estado_pago === "cancelado") {
      // Si se marca pausado y no se envió negocio_activo, pausar el negocio
      await supabase
        .from("negocios")
        .update({ activo: false })
        .eq("id", payload.negocio_id);
    }

    // 3. Preparar campos de actualización de acuerdos_comerciales
    const updateData: Record<string, any> = {
      negocio_id: payload.negocio_id,
      updated_at: new Date().toISOString(),
    };

    if (payload.tarifa_pactada_cop !== undefined) {
      updateData.tarifa_pactada_cop = Math.max(0, Number(payload.tarifa_pactada_cop));
    }
    if (payload.modalidad !== undefined) {
      updateData.modalidad = payload.modalidad;
    }
    if (payload.dias_cortesia !== undefined) {
      updateData.dias_cortesia = Math.max(0, Number(payload.dias_cortesia));
    }
    if (payload.fecha_primer_mensaje !== undefined) {
      updateData.fecha_primer_mensaje = payload.fecha_primer_mensaje.split("T")[0];
    }
    if (payload.estado_pago !== undefined) {
      updateData.estado_pago = payload.estado_pago;
    }
    if (payload.notas_acuerdo !== undefined) {
      updateData.notas_acuerdo = payload.notas_acuerdo;
    }
    if (payload.proximo_cobro !== undefined && payload.proximo_cobro) {
      updateData.proximo_cobro = payload.proximo_cobro.split("T")[0];
    } else if (payload.dias_cortesia !== undefined && payload.fecha_primer_mensaje !== undefined) {
      // Recalcular proximo_cobro si se especifican cortesía y fecha primer mensaje
      const fechaBase = payload.fecha_primer_mensaje.split("T")[0];
      const match = fechaBase.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (match) {
        const [y, m, d] = fechaBase.split("-").map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        dt.setUTCDate(dt.getUTCDate() + updateData.dias_cortesia);
        updateData.proximo_cobro = dt.toISOString().split("T")[0];
      }
    }

    // 4. Ejecutar upsert en acuerdos_comerciales con manejo seguro de constraint
    let savedData: any = null;
    const { data, error } = await supabase
      .from("acuerdos_comerciales")
      .upsert(updateData, { onConflict: "negocio_id" })
      .select()
      .single();

    if (error) {
      // Si la BD tiene el constraint original sin 'pausado', guardar sin modificar estado_pago
      if (error.message.includes("check constraint") && updateData.estado_pago === "pausado") {
        delete updateData.estado_pago;
        const fallbackRes = await supabase
          .from("acuerdos_comerciales")
          .upsert(updateData, { onConflict: "negocio_id" })
          .select()
          .single();

        if (fallbackRes.error) {
          return { success: false, error: fallbackRes.error.message };
        }
        savedData = fallbackRes.data;
      } else {
        console.error("[actualizarAcuerdoComercialAction] Error en upsert:", error);
        return { success: false, error: `Error al actualizar acuerdo: ${error.message}` };
      }
    } else {
      savedData = data;
    }

    // 5. Revalidar rutas administrativas y planificador
    await sincronizarRankingPublicoAliados(supabase, true);
    revalidarRutasCobrosYPlanificador();

    return {
      success: true,
      acuerdo: savedData as AcuerdoComercial,
    };
  } catch (err: any) {
    console.error("[actualizarAcuerdoComercialAction] Error inesperado:", err);
    return { success: false, error: err?.message || "Error al actualizar acuerdo comercial." };
  }
}

// ─── Server Action: Alternar Estado Activo / Pausado ────────────────────────

/**
 * Alterna rápidamente el estado activo/pausado de un aliado (para reactivación rápida o pausar).
 */
export async function alternarEstadoActivoAliadoAction(
  negocioId: string,
  activo: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    // 1. Verificar sesión
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "No autorizado. Inicia sesión en el panel." };
    }

    // 2. Actualizar estado en negocios
    const { error: negError } = await supabase
      .from("negocios")
      .update({ activo })
      .eq("id", negocioId);

    if (negError) {
      return { success: false, error: `Error al actualizar aliado: ${negError.message}` };
    }

    // 3. Si se reactiva, actualizar estado del acuerdo si estaba en 'pausado'
    if (activo) {
      await supabase
        .from("acuerdos_comerciales")
        .update({
          estado_pago: "al_dia",
          updated_at: new Date().toISOString(),
        })
        .eq("negocio_id", negocioId)
        .eq("estado_pago", "pausado");
    } else {
      // Si se pausa, intentar poner 'pausado'
      try {
        await supabase
          .from("acuerdos_comerciales")
          .update({
            estado_pago: "pausado",
            updated_at: new Date().toISOString(),
          })
          .eq("negocio_id", negocioId);
      } catch {
        // Ignorar si el constraint aún no tiene el enum
      }
    }

    // 4. Revalidar rutas administrativas y planificador
    await sincronizarRankingPublicoAliados(supabase, true);
    revalidarRutasCobrosYPlanificador();

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error inesperado al alternar estado." };
  }
}

// ─── Server Action: Registrar Renovación de Pago ─────────────────────────────

/**
 * Registra un pago recibido de un aliado, traslada la fecha de proximo_cobro
 * (1 mes si es mensual, 3 meses si es trimestral) y pone el estado en 'al_dia'.
 */
export async function registrarRenovacionPagoAction(
  input: RegistrarRenovacionInput
): Promise<ActionCobroResult> {
  try {
    const supabase = await createClient();

    // 1. Verificar sesión de Super Admin
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "No autorizado. Inicia sesión en el panel." };
    }

    if (!input.acuerdoId && !input.negocioId) {
      return { success: false, error: "Debes especificar el acuerdoId o el negocioId." };
    }

    // 2. Obtener acuerdo actual
    let query = supabase.from("acuerdos_comerciales").select("*");
    if (input.acuerdoId) {
      query = query.eq("id", input.acuerdoId);
    } else if (input.negocioId) {
      query = query.eq("negocio_id", input.negocioId);
    }

    const { data: acuerdoActual, error: fetchError } = await query.single();

    if (fetchError || !acuerdoActual) {
      return {
        success: false,
        error: `No se encontró el acuerdo comercial: ${fetchError?.message || "No existe registro"}`,
      };
    }

    const modalidad = acuerdoActual.modalidad || "trimestral";
    const mesesPorDefecto = modalidad === "mensual" ? 1 : 3;
    const mesesASumar =
      input.mesesVigencia !== undefined && Number.isFinite(Number(input.mesesVigencia))
        ? Math.max(0, Number(input.mesesVigencia))
        : mesesPorDefecto;

    // 3. Determinar fecha base para el nuevo ciclo
    const hoy = getHoyColombia();
    const fechaPago = input.fechaPago ? input.fechaPago.split("T")[0] : hoy;
    const proximoCobroActual = acuerdoActual.proximo_cobro ? acuerdoActual.proximo_cobro.split("T")[0] : hoy;

    const fechaBase = proximoCobroActual > fechaPago ? proximoCobroActual : fechaPago;
    const nuevoProximoCobro =
      input.proximoCobroManual && /^\d{4}-\d{2}-\d{2}$/.test(input.proximoCobroManual)
        ? input.proximoCobroManual
        : mesesASumar > 0
        ? sumarMesesAFecha(fechaBase, mesesASumar)
        : proximoCobroActual;

    // 4. Generar nota de auditoría del pago
    const monto = input.montoCobrado !== undefined ? input.montoCobrado : acuerdoActual.tarifa_pactada_cop;
    const conceptoTag = input.concepto ? ` | ${input.concepto}` : "";
    const notaPago = `[Renovación ${fechaPago} | ${input.metodoPago.toUpperCase()}${conceptoTag} | $${Number(monto).toLocaleString("es-CO")} COP]${
      input.notas ? ` - ${input.notas}` : ""
    }`;

    let notasActualizadas = acuerdoActual.notas_acuerdo
      ? `${notaPago}\n${acuerdoActual.notas_acuerdo}`
      : notaPago;

    // Si el pago corresponde a Menú Digital, aseguramos el tag [MENU_DIGITAL:...] en el acuerdo
    if (input.concepto && /men[uú]\s*digital/i.test(input.concepto)) {
      const infoActual = extraerInfoMenuDeNotas(notasActualizadas);
      if (!infoActual.tieneMenu) {
        const planDetectado = /pro/i.test(input.concepto)
          ? "pro"
          : /est[aá]ndar/i.test(input.concepto)
          ? "estandar"
          : "personalizado";
        notasActualizadas =
          aplicarTagMenuANotas(notasActualizadas, true, planDetectado) || notasActualizadas;
      }
    }

    // 5. Actualizar registro en acuerdos_comerciales y reactivar negocio si estaba inactivo
    const { data: acuerdoActualizado, error: updateError } = await supabase
      .from("acuerdos_comerciales")
      .update({
        estado_pago: mesesASumar > 0 ? "al_dia" : acuerdoActual.estado_pago,
        proximo_cobro: nuevoProximoCobro,
        notas_acuerdo: notasActualizadas,
        updated_at: new Date().toISOString(),
      })
      .eq("id", acuerdoActual.id)
      .select()
      .single();

    if (updateError) {
      console.error("[registrarRenovacionPagoAction] Error al actualizar pago:", updateError);
      return { success: false, error: `Error al registrar pago: ${updateError.message}` };
    }

    // Asegurar que el negocio quede activo
    await supabase
      .from("negocios")
      .update({ activo: true })
      .eq("id", acuerdoActual.negocio_id);

    // 6. Revalidar caché administrativa y planificador
    await sincronizarRankingPublicoAliados(supabase, true);
    revalidarRutasCobrosYPlanificador();

    return {
      success: true,
      acuerdo: acuerdoActualizado as AcuerdoComercial,
    };
  } catch (err: any) {
    console.error("[registrarRenovacionPagoAction] Error inesperado:", err);
    return { success: false, error: err?.message || "Error al registrar renovación de pago." };
  }
}

export async function corregirPagoEnHistorialAction(input: {
  acuerdoId: string;
  lineaOriginal: string;
  nuevaLinea: string | null;
}): Promise<ActionCobroResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "No autorizado. Inicia sesión en el panel." };
    }

    const { data: acuerdoActual, error: fetchError } = await supabase
      .from("acuerdos_comerciales")
      .select("id, notas_acuerdo")
      .eq("id", input.acuerdoId)
      .single();

    if (fetchError || !acuerdoActual) {
      return { success: false, error: "No se encontró el acuerdo comercial." };
    }

    const lineas = (acuerdoActual.notas_acuerdo || "")
      .split(/\r?\n/)
      .map((l: string) => l.trim())
      .filter(Boolean);

    let replaced = false;
    const actualizadas: string[] = [];
    for (const l of lineas) {
      if (!replaced && l === input.lineaOriginal.trim()) {
        replaced = true;
        if (input.nuevaLinea && input.nuevaLinea.trim()) {
          actualizadas.push(input.nuevaLinea.trim());
        }
      } else {
        actualizadas.push(l);
      }
    }

    if (!replaced) {
      return { success: false, error: "No se encontró esa línea de pago en el historial." };
    }

    const { data: acuerdoActualizado, error: updateError } = await supabase
      .from("acuerdos_comerciales")
      .update({
        notas_acuerdo: actualizadas.join("\n") || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", acuerdoActual.id)
      .select()
      .single();

    if (updateError) {
      return { success: false, error: updateError.message };
    }

    await sincronizarRankingPublicoAliados(supabase, true);
    revalidarRutasCobrosYPlanificador();

    return {
      success: true,
      acuerdo: acuerdoActualizado as AcuerdoComercial,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "No se pudo actualizar el historial de pagos.",
    };
  }
}
