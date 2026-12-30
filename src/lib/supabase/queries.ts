import { createClient as createRawSupabaseClient } from "@supabase/supabase-js";
import { getPublicSupabaseClient } from "@/lib/supabase/public";
import { getMockEventos } from "@/lib/mock/eventos";
import { MOCK_SERVICIOS_ESENCIALES } from "@/lib/mock/serviciosEsenciales";
import { getZona } from "@/constants";
import { esUuidValido } from "@/lib/utils/text";
import type { EventoConNegocio, ZonaSlug, ServicioEsencial } from "@/lib/types";

const COLUMNAS_BASE = `
  id,
  negocio_id,
  zona_id,
  titulo,
  descripcion,
  tipo,
  categorias,
  precio,
  precio_moneda,
  fecha_inicio,
  fecha_fin,
  imagen_url,
  video_url,
  destacado,
  tiene_boleteria,
  activo,
  created_at,
  metadata_hospedaje,
  negocio:negocios (
    id,
    nombre,
    whatsapp,
    instagram,
    activo
  )
`;

const COLUMNAS_CON_TRADUCCIONES = `
  id,
  slug,
  negocio_id,
  zona_id,
  titulo,
  descripcion,
  tipo,
  categorias,
  precio,
  precio_moneda,
  fecha_inicio,
  fecha_fin,
  imagen_url,
  video_url,
  destacado,
  tiene_boleteria,
  activo,
  created_at,
  traducciones,
  metadata_hospedaje,
  negocio:negocios (
    id,
    nombre,
    whatsapp,
    instagram,
    activo
  )
`;

const COLUMNAS_CON_REPUTACION_Y_TRADUCCIONES = `
  id,
  slug,
  negocio_id,
  zona_id,
  titulo,
  descripcion,
  tipo,
  categorias,
  precio,
  precio_moneda,
  fecha_inicio,
  fecha_fin,
  imagen_url,
  video_url,
  destacado,
  tiene_boleteria,
  activo,
  created_at,
  traducciones,
  metadata_hospedaje,
  negocio:negocios (
    id,
    nombre,
    whatsapp,
    instagram,
    activo,
    google_rating,
    google_total_reviews,
    google_maps_url,
    google_review_url,
    plan,
    plan_expira_en
  )
`;

type OpcionesLectura = { preview?: boolean };

/**
 * Cliente de lectura: público (sin cookies, compatible con ISR) por defecto.
 * Solo en vista previa LOCAL (ver src/lib/preview.ts) usa la sesión del admin,
 * para que la política RLS "authenticated" permita leer zonas inactivas.
 */
async function getClienteLectura(preview?: boolean) {
  if (preview) {
    const { createClient } = await import("@/lib/supabase/server");
    return await createClient();
  }
  return getPublicSupabaseClient();
}

/**
 * Obtiene los eventos activos de una zona desde Supabase.
 * Realiza un JOIN relacional con la tabla de negocios.
 */
export async function getEventosByZona(
  zonaSlug: ZonaSlug,
  opciones: OpcionesLectura = {}
): Promise<EventoConNegocio[]> {
  try {
    const supabase = await getClienteLectura(opciones.preview);

    // 1. Obtener ID de la zona por su slug (en producción solo zonas activas)
    let zonaQuery = supabase.from("zonas").select("id").eq("slug", zonaSlug);
    if (!opciones.preview) zonaQuery = zonaQuery.eq("activa", true);
    const { data: zona, error: zonaError } = await zonaQuery.single();

    let zonaId = zona?.id;
    if (!zonaId) {
      if (zonaSlug === "tayrona" || (zonaSlug as string) === "tairona") {
        zonaId = "21c8930c-5e37-44a2-b129-fe5f0e6d8899";
      } else if (zonaSlug === "mendihuaca") {
        zonaId = "65c773d8-658a-492d-a759-b3292eb2d935";
      } else if (zonaSlug === "minca") {
        zonaId = "a801fc4b-a6cd-41ff-9a3c-e25a726b9b69";
      }
    }

    if (!zonaId) {
      console.warn(`Zona no encontrada en Supabase: ${zonaSlug}`);
      return getMockEventos(zonaSlug);
    }

    // 2. Obtener eventos activos con su negocio relacionado
    let eventosData: any[] | null = null;
    const resInicial = await supabase
      .from("eventos")
      .select(COLUMNAS_CON_REPUTACION_Y_TRADUCCIONES)
      .eq("zona_id", zonaId)
      .eq("activo", true)
      .order("destacado", { ascending: false })
      .order("fecha_inicio", { ascending: true });

    let eventosError = resInicial.error;
    eventosData = resInicial.data;

    // Fallback retrocompatible por si las nuevas columnas de reputación aún no existen en 'negocios'
    if (eventosError && eventosError.code === "42703") {
      const fallbackTraducciones = await supabase
        .from("eventos")
        .select(COLUMNAS_CON_TRADUCCIONES)
        .eq("zona_id", zonaId)
        .eq("activo", true)
        .order("destacado", { ascending: false })
        .order("fecha_inicio", { ascending: true });
      eventosData = fallbackTraducciones.data;
      eventosError = fallbackTraducciones.error;

      if (eventosError && eventosError.code === "42703") {
        const fallbackBase = await supabase
          .from("eventos")
          .select(COLUMNAS_BASE)
          .eq("zona_id", zonaId)
          .eq("activo", true)
          .order("destacado", { ascending: false })
          .order("fecha_inicio", { ascending: true });
        eventosData = fallbackBase.data;
        eventosError = fallbackBase.error;
      }
    }

    if (eventosError) {
      console.error("Error al obtener eventos de Supabase:", eventosError);
      return getMockEventos(zonaSlug);
    }

    const lista = (eventosData as unknown as (EventoConNegocio & { negocio?: { activo?: boolean } | null })[]) || [];
    // Solo eventos activos cuyo negocio exista y esté activo, excluyendo cartas SaaS marca blanca (solo_menu)
    const filtrados = lista.filter(
      (e) =>
        e.activo !== false &&
        Boolean(e.negocio) &&
        e.negocio?.activo !== false &&
        e.metadata_hospedaje?.solo_menu !== true
    );

    if (filtrados.length === 0) {
      return getMockEventos(zonaSlug);
    }
    return [...filtrados].sort((a, b) => {
      if (Boolean(a.destacado) !== Boolean(b.destacado)) {
        return a.destacado ? -1 : 1;
      }
      if (a.destacado && b.destacado) {
        const rawA = Number((a as any).orden_destacado ?? a.metadata_hospedaje?.orden_destacado);
        const rawB = Number((b as any).orden_destacado ?? b.metadata_hospedaje?.orden_destacado);
        const ordenA = Number.isFinite(rawA) && rawA > 0 ? rawA : 99;
        const ordenB = Number.isFinite(rawB) && rawB > 0 ? rawB : 99;
        if (ordenA !== ordenB) {
          return ordenA - ordenB;
        }
      }
      return 0;
    });
  } catch (err) {
    console.error("Excepción en getEventosByZona:", err);
    return getMockEventos(zonaSlug);
  }
}

/**
 * Obtiene el detalle de un evento por su ID con datos del negocio.
 * Si no está en Supabase, busca en el mock como fallback.
 */
export async function getEventoById(
  idOrSlug: string,
  opciones: OpcionesLectura = {}
): Promise<EventoConNegocio | null> {
  try {
    const supabase = await getClienteLectura(opciones.preview);
    const filtroColumna = esUuidValido(idOrSlug) ? "id" : "slug";
    const filtroValor = idOrSlug.trim();

    let eventoData: any = null;
    let queryInicial = supabase
      .from("eventos")
      .select(COLUMNAS_CON_REPUTACION_Y_TRADUCCIONES)
      .eq(filtroColumna, filtroValor);
    if (!opciones.preview) queryInicial = queryInicial.eq("activo", true);
    const resInicial = await queryInicial.single();

    let error = resInicial.error;
    eventoData = resInicial.data;

    // Fallback retrocompatible por si las nuevas columnas de reputación/slug aún no existen
    if (error && error.code === "42703") {
      let queryTrad = supabase
        .from("eventos")
        .select(COLUMNAS_CON_TRADUCCIONES)
        .eq(filtroColumna, filtroValor);
      if (!opciones.preview) queryTrad = queryTrad.eq("activo", true);
      const fallbackTraducciones = await queryTrad.single();
      eventoData = fallbackTraducciones.data;
      error = fallbackTraducciones.error;

      if (error && error.code === "42703" && filtroColumna === "id") {
        let queryBase = supabase
          .from("eventos")
          .select(COLUMNAS_BASE)
          .eq("id", filtroValor);
        if (!opciones.preview) queryBase = queryBase.eq("activo", true);
        const fallbackBase = await queryBase.single();
        eventoData = fallbackBase.data;
        error = fallbackBase.error;
      }
    }

    if (error || !eventoData) {
      // Buscar en mock como fallback
      const mockEventos = getMockEventos();
      return mockEventos.find((e) => e.id === filtroValor || e.slug === filtroValor) || null;
    }

    return eventoData as unknown as EventoConNegocio;
  } catch (err) {
    console.error("Excepción en getEventoById:", err);
    const mockEventos = getMockEventos();
    return mockEventos.find((e) => e.id === idOrSlug || e.slug === idOrSlug) || null;
  }
}

/**
 * Obtiene los servicios esenciales de infraestructura activos para una zona.
 * Si la tabla aún no existe en Supabase o da error, usa el mock como fallback seguro.
 */
export async function getServiciosEsencialesByZona(
  zonaSlug: ZonaSlug,
  opciones: OpcionesLectura = {}
): Promise<ServicioEsencial[]> {
  try {
    const supabase = await getClienteLectura(opciones.preview);

    // 1. Obtener ID de la zona por su slug (en producción solo zonas activas)
    let zonaQuery = supabase.from("zonas").select("id").eq("slug", zonaSlug);
    if (!opciones.preview) zonaQuery = zonaQuery.eq("activa", true);
    const { data: zona } = await zonaQuery.single();

    const zonaId =
      zona?.id ||
      (zonaSlug === "tayrona" || (zonaSlug as string) === "tairona"
        ? "21c8930c-5e37-44a2-b129-fe5f0e6d8899"
        : `zona-${zonaSlug}`);

    let queryEsenciales = supabase
      .from("servicios_esenciales")
      .select("*")
      .eq("zona_id", zonaId);
    if (!opciones.preview) queryEsenciales = queryEsenciales.eq("activo", true);
    const { data, error } = await queryEsenciales.order("orden_prioridad", { ascending: true });

    if (error || !data || data.length === 0) {
      const fallbackList = MOCK_SERVICIOS_ESENCIALES.filter((s) => {
        const matchesSlug = s.zona_id === `zona-${zonaSlug}`;
        return (s.zona_id === zonaId || matchesSlug) && s.activo;
      });
      return fallbackList.sort((a, b) => a.orden_prioridad - b.orden_prioridad);
    }

    const rawServicios = data as ServicioEsencial[];
    const negocioIds = Array.from(
      new Set(
        rawServicios
          .map((s) => s.negocio_id)
          .filter((id): id is string => Boolean(id))
      )
    );

    const negociosMap = new Map<
      string,
      {
        google_rating?: number | null;
        google_total_reviews?: number | null;
        google_review_url?: string | null;
        google_maps_url?: string | null;
      }
    >();

    if (negocioIds.length > 0) {
      const { data: negociosData } = await supabase
        .from("negocios")
        .select("id, google_rating, google_total_reviews, google_review_url, google_maps_url")
        .in("id", negocioIds);

      if (negociosData) {
        negociosData.forEach((n: any) => {
          negociosMap.set(n.id, n);
        });
      }
    }

    return rawServicios.map((s) => {
      const negocio = s.negocio_id ? negociosMap.get(s.negocio_id) || null : null;
      const meta = s.metadata_comercial || {};
      return {
        ...s,
        negocio,
        google_rating: s.google_rating ?? meta.google_rating ?? negocio?.google_rating ?? null,
        google_reviews_count:
          s.google_reviews_count ?? meta.google_reviews_count ?? negocio?.google_total_reviews ?? null,
        google_review_url:
          s.google_review_url ?? meta.google_review_url ?? negocio?.google_review_url ?? null,
        google_maps_url: s.google_maps_url || negocio?.google_maps_url || null,
      };
    });
  } catch (err) {
    console.warn("[getServiciosEsencialesByZona] Fallback a mock:", err);
    return MOCK_SERVICIOS_ESENCIALES.filter((s) => {
      const matchesSlug = s.zona_id === `zona-${zonaSlug}`;
      return matchesSlug && s.activo;
    });
  }
}

/**
 * Obtiene la configuración de UX territorial y la estrategia de posicionamiento público de aliados
 * desde Supabase (100% SSG con cliente público anónimo) con fallback seguro a CONFIG_TERRITORIAL.
 */
export async function getConfigTerritorialAsync(): Promise<Record<string, any>> {
  const { CONFIG_TERRITORIAL } = await import("@/constants");
  let baseConfig: Record<string, any> = { ...CONFIG_TERRITORIAL };

  try {
    const supabase = getPublicSupabaseClient();
    const { data } = await supabase
      .from("configuraciones")
      .select("clave, valor")
      .in("clave", [
        "config_territorial",
        "orden_publico_aliados",
        "fechas_edicion_aliados",
        "ranking_publico_aliados",
        "armador_rutas_visible",
      ]);

    if (Array.isArray(data)) {
      const rowTerritorial = data.find((r) => r.clave === "config_territorial");
      if (rowTerritorial?.valor && typeof rowTerritorial.valor === "object") {
        baseConfig = { ...baseConfig, ...rowTerritorial.valor };
      }

      const rowArmador = data.find((r) => r.clave === "armador_rutas_visible");
      baseConfig._armadorRutasVisible = Boolean(
        rowArmador?.valor &&
          typeof rowArmador.valor === "object" &&
          (rowArmador.valor as Record<string, any>).visible === true
      );

      const rowOrden = data.find((r) => r.clave === "orden_publico_aliados");
      const rowFechas = data.find((r) => r.clave === "fechas_edicion_aliados");
      const rowRanking = data.find((r) => r.clave === "ranking_publico_aliados");
      const valOrden =
        rowOrden?.valor && typeof rowOrden.valor === "object"
          ? (rowOrden.valor as Record<string, any>)
          : {};
      const valFechas =
        rowFechas?.valor && typeof rowFechas.valor === "object"
          ? (rowFechas.valor as Record<string, string>)
          : {};
      const valRanking =
        rowRanking?.valor && typeof rowRanking.valor === "object"
          ? (rowRanking.valor as Record<string, any>)
          : {};

      const estrategiaRaw = valOrden.estrategia;
      const estrategia =
        estrategiaRaw === "prioridad_aliados" ||
        estrategiaRaw === "actividad_reciente" ||
        estrategiaRaw === "curaduria_manual" ||
        estrategiaRaw === "rotacion_diaria"
          ? estrategiaRaw
          : "prioridad_aliados";

      let alDiaPuntualIds: string[] = Array.isArray(valRanking.alDiaPuntualIds)
        ? valRanking.alDiaPuntualIds
        : [];
      let alDiaIds: string[] = Array.isArray(valRanking.alDiaIds)
        ? valRanking.alDiaIds
        : [];
      let cortesiaIds: string[] = Array.isArray(valRanking.cortesiaIds)
        ? valRanking.cortesiaIds
        : [];
      let interaccionIds: string[] = Array.isArray(valRanking.interaccionIds)
        ? valRanking.interaccionIds
        : [];
      let fechaUltimoPagoPorAliado: Record<string, string> =
        valRanking.fechaUltimoPagoPorAliado &&
        typeof valRanking.fechaUltimoPagoPorAliado === "object"
          ? valRanking.fechaUltimoPagoPorAliado
          : {};

      // Resolución directa en servidor SSG/ISR si SUPABASE_SERVICE_ROLE_KEY está disponible (cero cookies, cero dependencia de /admin)
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (serviceKey && supabaseUrl) {
        try {
          const srv = createRawSupabaseClient(supabaseUrl, serviceKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          });
          const hoyCol = new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/Bogota",
          }).format(new Date());
          const hace14Dias = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10);

          const [{ data: cobrosRows }, { data: segRows }] = await Promise.all([
            srv.from("vista_cobros_aliados").select("negocio_id, negocio_activo, estado_pago, proximo_cobro, fecha_primer_mensaje, dias_cortesia, notas_acuerdo, updated_at"),
            srv
              .from("seguimiento_aliados")
              .select("negocio_id, interactuado_ig, revisado_redes, publicado_hoy")
              .gte("fecha", hace14Dias),
          ]);

          if (Array.isArray(cobrosRows) && cobrosRows.length > 0) {
            const pSet = new Set<string>();
            const aSet = new Set<string>();
            const cSet = new Set<string>();
            const fMap: Record<string, string> = {};

            for (const row of cobrosRows as any[]) {
              if (!row?.negocio_id || row.negocio_activo === false) continue;
              const prox = row.proximo_cobro ? String(row.proximo_cobro).slice(0, 10) : "";
              let est = row.estado_pago;
              if (est !== "pausado" && est !== "cancelado") {
                if (est === "en_cortesia") {
                  if (prox && prox < hoyCol) est = "vencido";
                } else if (prox && prox < hoyCol) {
                  est = "vencido";
                }
              }

              const notas = typeof row.notas_acuerdo === "string" ? row.notas_acuerdo : "";
              const matches = Array.from(
                notas.matchAll(/\[Renovación\s+(\d{4}-\d{2}-\d{2})([^\]]*)\]/g)
              ) as RegExpMatchArray[];
              let ultFecha: string | null = null;
              let puntual = false;
              if (matches.length > 0) {
                const ord = matches
                  .map((m) => ({ f: m[1], d: (m[2] || "").toLowerCase() }))
                  .sort((a, b) => a.f.localeCompare(b.f));
                const ult = ord[ord.length - 1];
                ultFecha = ult.f;
                puntual = !ult.d.includes("mora") && !ult.d.includes("atras");
              } else if (row.estado_pago === "al_dia") {
                ultFecha =
                  typeof row.updated_at === "string" && row.updated_at.length >= 10
                    ? row.updated_at.slice(0, 10)
                    : null;
                puntual = true;
              }

              if (ultFecha) fMap[row.negocio_id] = ultFecha;
              if (est === "al_dia") {
                aSet.add(row.negocio_id);
                if (puntual && ultFecha) pSet.add(row.negocio_id);
              } else if (est === "en_cortesia" || est === "por_vencer") {
                cSet.add(row.negocio_id);
              }
            }

            alDiaPuntualIds = Array.from(pSet);
            alDiaIds = Array.from(aSet);
            cortesiaIds = Array.from(cSet);
            fechaUltimoPagoPorAliado = fMap;
          }

          if (Array.isArray(segRows) && segRows.length > 0) {
            const iSet = new Set<string>();
            for (const log of segRows as any[]) {
              if (log?.negocio_id && (log.interactuado_ig || log.revisado_redes || log.publicado_hoy)) {
                iSet.add(log.negocio_id);
              }
            }
            interaccionIds = Array.from(iSet);
          }
        } catch {
          // Silencioso: mantiene fallback desde configuraciones.ranking_publico_aliados
        }
      }

      baseConfig._ordenPublicoAliados = {
        estrategia,
        posicionesManuales:
          valOrden.posicionesManuales && typeof valOrden.posicionesManuales === "object"
            ? valOrden.posicionesManuales
            : {},
        fechasEdicionAliados: valFechas,
        alDiaPuntualIds,
        alDiaIds,
        cortesiaIds,
        interaccionIds,
        fechaUltimoPagoPorAliado,
      };
    }
  } catch {
    // Silencioso
  }

  return baseConfig;
}

/**
 * Obtiene la configuración activa de Historias Efímeras ("Brújula-Sol") desde Supabase (100% SSG)
 * con fallback seguro al archivo local src/constants/stories_brujula_sol.json.
 */
export async function getStoriesConfigAsync(): Promise<{
  activa: boolean;
  versionId: string;
  slides: string[];
  mostrarDestacados: boolean;
  eventosEspecialesIds: string[];
}> {
  try {
    const supabase = getPublicSupabaseClient();
    const { data } = await supabase
      .from("configuraciones")
      .select("valor")
      .eq("clave", "stories_brujula_sol")
      .maybeSingle();

    if (data?.valor && typeof data.valor === "object") {
      const val = data.valor as Record<string, any>;
      return {
        activa: Boolean(val.activa),
        versionId: String(val.version_id || val.versionId || "v1"),
        slides: Array.isArray(val.slides) ? val.slides.filter(Boolean) : [],
        mostrarDestacados: val.mostrar_destacados ?? val.mostrarDestacados ?? true,
        eventosEspecialesIds: Array.isArray(val.eventos_especiales_ids)
          ? val.eventos_especiales_ids.filter(Boolean)
          : Array.isArray(val.eventosEspecialesIds)
          ? val.eventosEspecialesIds.filter(Boolean)
          : [],
      };
    }
  } catch {
    // Fallback silencioso a configuración local
  }

  try {
    const fallback = (await import("@/constants/stories_brujula_sol.json")).default as Record<string, any>;
    return {
      activa: Boolean(fallback?.activa),
      versionId: String(fallback?.version_id || "demo-v1"),
      slides: Array.isArray(fallback?.slides) ? fallback.slides.filter(Boolean) : [],
      mostrarDestacados: fallback?.mostrar_destacados ?? true,
      eventosEspecialesIds: Array.isArray(fallback?.eventos_especiales_ids)
        ? fallback.eventos_especiales_ids.filter(Boolean)
        : [],
    };
  } catch {
    return {
      activa: false,
      versionId: "v1",
      slides: [],
      mostrarDestacados: true,
      eventosEspecialesIds: [],
    };
  }
}

export interface MenuNegocioResuelto {
  menuEventoId: string;
  menuInteractivo: boolean;
  menuTema?: string;
  menuFotos?: string[];
  menuUrl?: string;
}

/**
 * Busca si un negocio tiene un menú digital (interactivo, fotos o PDF) en alguna
 * de sus publicaciones activas, para mostrarlo también cuando el usuario entra a
 * un evento puntual de ese mismo restaurante (100% SSG con cliente anónimo).
 */
export async function getMenuEventoDeNegocio(
  negocioId: string
): Promise<MenuNegocioResuelto | null> {
  if (!negocioId) return null;

  try {
    const supabase = getPublicSupabaseClient();
    const { data, error } = await supabase
      .from("eventos")
      .select("id, tipo, metadata_hospedaje")
      .eq("negocio_id", negocioId)
      .eq("activo", true)
      .order("destacado", { ascending: false })
      .limit(12);

    if (error || !data || data.length === 0) return null;

    // Prioridad: 1) ficha comida con menu_interactivo + menu_data, 2) cualquier menu_interactivo, 3) menu_fotos o menu_url
    const sorted = [...data].sort((a, b) => {
      const score = (row: any) => {
        const m = row.metadata_hospedaje || {};
        let s = row.tipo === "comida" ? 10 : 0;
        if (m.menu_interactivo && m.menu_data) s += 8;
        else if (m.menu_interactivo) s += 5;
        if (Array.isArray(m.menu_fotos) && m.menu_fotos.length > 0) s += 3;
        if (m.menu_url) s += 2;
        return s;
      };
      return score(b) - score(a);
    });

    for (const row of sorted) {
      const m = (row.metadata_hospedaje || {}) as Record<string, any>;
      const hasInteractivo = Boolean(m.menu_interactivo);
      const hasFotos = Array.isArray(m.menu_fotos) && m.menu_fotos.length > 0;
      const hasUrl = Boolean(m.menu_url);

      if (hasInteractivo || hasFotos || hasUrl) {
        return {
          menuEventoId: row.id,
          menuInteractivo: hasInteractivo,
          menuTema:
            (typeof m.menu_tema === "string" && m.menu_tema) ||
            (typeof m.menu_data?.tema === "string" && m.menu_data.tema) ||
            undefined,
          menuFotos: hasFotos ? m.menu_fotos : undefined,
          menuUrl: hasUrl ? String(m.menu_url) : undefined,
        };
      }
    }
  } catch {
    // Silencioso en caso de error transitorio
  }

  return null;
}

