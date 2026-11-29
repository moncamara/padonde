import { revalidatePath } from "next/cache";
import { calcularEstadoCobroDinamico, esAliadoPausadoOInactivo } from "./cobros/cobrosUtils";
import type { FilaCobroAliado } from "@/lib/types";

/**
 * Sincroniza de forma segura hacia `configuraciones` (clave `ranking_publico_aliados`)
 * los IDs de aliados Al Día y con interacción reciente en seguimiento, para que la
 * cartelera pública SSG/ISR ordene sin consultar tablas privadas ni gastar CPU extra.
 */
export async function sincronizarRankingPublicoAliados(
  supabase: any,
  revalidarPublico = true
): Promise<void> {
  try {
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

    const alDiaSet = new Set<string>();
    for (const row of (cobrosRows || []) as FilaCobroAliado[]) {
      if (!row?.negocio_id) continue;
      if (esAliadoPausadoOInactivo(row)) continue;
      const { estadoCalculado } = calcularEstadoCobroDinamico({
        estadoGuardado: row.estado_pago,
        fechaPrimerMensaje: row.fecha_primer_mensaje,
        diasCortesia: row.dias_cortesia,
        proximoCobro: row.proximo_cobro,
        negocioActivo: row.negocio_activo,
      });
      if (estadoCalculado === "al_dia") {
        alDiaSet.add(row.negocio_id);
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
        alDiaIds: Array.from(alDiaSet),
        interaccionIds: Array.from(interaccionSet),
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
