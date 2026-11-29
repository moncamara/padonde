import { revalidatePath } from "next/cache";
import {
  calcularEstadoCobroDinamico,
  esAliadoPausadoOInactivo,
  getHoyColombia,
} from "./cobros/cobrosUtils";
import type { FilaCobroAliado } from "@/lib/types";

export function extraerUltimaFechaPagoAcuerdo(row: {
  notas_acuerdo?: string | null;
  estado_pago?: string | null;
  updated_at?: string | null;
}): { fechaUltimoPago: string | null; esPuntual: boolean } {
  const notas = typeof row?.notas_acuerdo === "string" ? row.notas_acuerdo : "";
  const matches = Array.from(
    notas.matchAll(/\[Renovación\s+(\d{4}-\d{2}-\d{2})([^\]]*)\]/g)
  ) as RegExpMatchArray[];

  if (matches.length > 0) {
    const ordenadas = matches
      .map((m) => ({ fecha: m[1], detalle: (m[2] || "").toLowerCase() }))
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
    const ultima = ordenadas[ordenadas.length - 1];
    const tieneMoraEnNota =
      ultima.detalle.includes("mora") || ultima.detalle.includes("atras");
    return {
      fechaUltimoPago: ultima.fecha,
      esPuntual: !tieneMoraEnNota,
    };
  }

  if (row?.estado_pago === "al_dia") {
    const fechaUpd =
      typeof row?.updated_at === "string" && row.updated_at.length >= 10
        ? row.updated_at.slice(0, 10)
        : null;
    return {
      fechaUltimoPago: fechaUpd,
      esPuntual: true,
    };
  }

  return { fechaUltimoPago: null, esPuntual: false };
}

/**
 * Sincroniza de forma segura hacia `configuraciones` (clave `ranking_publico_aliados`)
 * los IDs de aliados Al Día puntual, Al Día / Cortesía vigente, con interacción en
 * seguimiento y su fecha de último pago, para que la cartelera SSG/ISR ordene sin CPU extra.
 */
export async function sincronizarRankingPublicoAliados(
  supabase: any,
  revalidarPublico = true
): Promise<void> {
  try {
    const hoy = getHoyColombia();
    const hace14Dias = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const [{ data: cobrosRows }, { data: segRows }] = await Promise.all([
      supabase.from("vista_cobros_aliados").select("*"),
      supabase
        .from("seguimiento_aliados")
        .select("negocio_id, interactuado_ig, revisado_redes, publicado_hoy")
        .gte("fecha", hace14Dias),
    ]);

    const alDiaPuntualSet = new Set<string>();
    const alDiaSet = new Set<string>();
    const cortesiaSet = new Set<string>();
    const fechaUltimoPagoPorAliado: Record<string, string> = {};

    for (const row of (cobrosRows || []) as FilaCobroAliado[]) {
      if (!row?.negocio_id) continue;
      if (esAliadoPausadoOInactivo(row)) continue;
      const { estadoCalculado } = calcularEstadoCobroDinamico({
        estadoGuardado: row.estado_pago,
        fechaPrimerMensaje: row.fecha_primer_mensaje,
        diasCortesia: row.dias_cortesia,
        proximoCobro: row.proximo_cobro,
        hoyColombia: hoy,
        negocioActivo: row.negocio_activo,
      });

      const { fechaUltimoPago, esPuntual } = extraerUltimaFechaPagoAcuerdo(row);
      if (fechaUltimoPago) {
        fechaUltimoPagoPorAliado[row.negocio_id] = fechaUltimoPago;
      }

      if (estadoCalculado === "al_dia") {
        alDiaSet.add(row.negocio_id);
        if (esPuntual && fechaUltimoPago) {
          alDiaPuntualSet.add(row.negocio_id);
        }
      } else if (estadoCalculado === "en_cortesia" || estadoCalculado === "por_vencer") {
        cortesiaSet.add(row.negocio_id);
      }
    }

    const interaccionSet = new Set<string>();
    for (const log of segRows || []) {
      if (!log?.negocio_id) continue;
      if (log.interactuado_ig || log.revisado_redes || log.publicado_hoy) {
        interaccionSet.add(log.negocio_id);
      }
    }

    await supabase.from("configuraciones").upsert({
      clave: "ranking_publico_aliados",
      valor: {
        alDiaPuntualIds: Array.from(alDiaPuntualSet),
        alDiaIds: Array.from(alDiaSet),
        cortesiaIds: Array.from(cortesiaSet),
        interaccionIds: Array.from(interaccionSet),
        fechaUltimoPagoPorAliado,
        updatedAt: new Date().toISOString(),
      },
      updated_at: new Date().toISOString(),
    });

    if (revalidarPublico) {
      for (const loc of ["es", "en", "fr", "de"]) {
        for (const z of ["minca", "mendihuaca", "tayrona", "taganga"]) {
          revalidatePath(`/${loc}/${z}`);
        }
      }
    }
  } catch {
    // Silencioso para no bloquear operaciones admin si alguna tabla opcional falta
  }
}
