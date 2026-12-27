"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Link } from "@/i18n/routing";
import { EventCard } from "@/components/events/EventCard";
import { EventFilters } from "@/components/events/EventFilters";
import { TopVitrinaBanner, type TopVitrinaItem } from "@/components/events/TopVitrinaBanner";
import { CapsulaTerritorial } from "@/components/layout/CapsulaTerritorial";
import type { CategoriaEvento, EventoConNegocio, FiltroTiempo } from "@/lib/types";
import {
  getCategoria,
  getTerritorialConfig,
  getCategoriasParaZona,
  type TerritorialUXConfig,
} from "@/constants";
import { useSwipeCategoryNav } from "@/hooks/useSwipeCategoryNav";
import {
  eventoCoincideConFiltroTiempo,
  esEventoVigente,
  esDestacadoVigente,
  getFechaYMDColombia,
  getFechaYMDDesdeISO,
  getMinutosDelDiaColombia,
} from "@/lib/utils";
import { trackEvent, trackSearch } from "@/lib/analytics";
import { useZonaSearch } from "@/context/SearchContext";
import { normalizarTextoBusqueda } from "@/lib/utils/text";

interface EventFeedProps {
  eventos: EventoConNegocio[];
  zona: string;
  configTerritorial?: Record<string, TerritorialUXConfig>;
  onIrATransporte?: () => void;
}

/**
 * Hash determinístico FNV-1a de 32 bits para rotación diaria equitativa (100% compatible con SSG/ISR sin desajuste de hidratación).
 */
function hashDeterministicoDiario(seedStr: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Calcula el timestamp de última actividad o vigencia más reciente de una publicación/aliado.
 */
function getTimestampActividadPublica(
  e: EventoConNegocio,
  fechasEdicionAliados?: Record<string, string>
): number {
  let maxTs = 0;

  const checkDate = (val?: string | null) => {
    if (!val) return;
    const t = new Date(val).getTime();
    if (!Number.isNaN(t) && t > maxTs) maxTs = t;
  };

  const checkUrlTs = (url?: string | null) => {
    if (!url || typeof url !== "string") return;
    const m = url.match(/(?:^|\/|-)((?:17|18)\d{11})(?:-|\.)/);
    if (m && m[1]) {
      const ts = Number(m[1]);
      if (Number.isFinite(ts) && ts > maxTs) maxTs = ts;
    }
  };

  checkDate((e.metadata_hospedaje as any)?.ultima_edicion);
  checkDate((e as any).updated_at);
  checkDate(e.created_at);
  if (e.negocio_id && fechasEdicionAliados?.[e.negocio_id]) {
    checkDate(fechasEdicionAliados[e.negocio_id]);
  }
  checkUrlTs(e.imagen_url);
  if (Array.isArray(e.metadata_hospedaje?.galeria_fotos)) {
    e.metadata_hospedaje.galeria_fotos.forEach(checkUrlTs);
  }

  return maxTs;
}

function eventoCoincideConBusqueda(e: EventoConNegocio, queryNorm: string): boolean {
  if (!queryNorm) return true;
  if (normalizarTextoBusqueda(e.titulo).includes(queryNorm)) return true;
  if (e.descripcion && normalizarTextoBusqueda(e.descripcion).includes(queryNorm)) return true;
  if (e.negocio?.nombre && normalizarTextoBusqueda(e.negocio.nombre).includes(queryNorm)) return true;
  if (normalizarTextoBusqueda(e.tipo).includes(queryNorm)) return true;
  if (e.categorias?.some((c) => normalizarTextoBusqueda(c).includes(queryNorm))) return true;
  if (
    e.metadata_hospedaje?.habitaciones?.some(
      (h) =>
        normalizarTextoBusqueda(h.titulo).includes(queryNorm) ||
        (h.descripcion && normalizarTextoBusqueda(h.descripcion).includes(queryNorm)) ||
        h.badges?.some((b) =>
          normalizarTextoBusqueda(typeof b === "object" ? b?.texto || "" : String(b || "")).includes(queryNorm)
        )
    )
  ) {
    return true;
  }
  return false;
}

/**
 * Feed de eventos con filtrado client-side, persistencia y restauración de scroll.
 */
export function EventFeed({
  eventos,
  zona,
  configTerritorial,
  onIrATransporte,
}: EventFeedProps) {
  const tFeed = useTranslations("feed");
  const tFilters = useTranslations("filters");
  const locale = useLocale();

  const { busqueda, setBusqueda, filtroTiempo, setFiltroTiempo } = useZonaSearch();

  const [filtroCategoria, setFiltroCategoriaState] = useState<CategoriaEvento | null>(null);
  const prevZonaRef = useRef(zona);

  // Restaurar categoría previamente seleccionada tras la hidratación en el cliente
  useEffect(() => {
    try {
      const savedCat = sessionStorage.getItem("padonde_filtro_categoria");
      const lastCardId = sessionStorage.getItem("padonde_last_card");
      if (savedCat) {
        // Si venimos de regreso a una ficha específica y esa ficha no pertenece a savedCat, mostrar "Todos" para que la ficha sea visible
        if (lastCardId && lastCardId.startsWith("card-evento-")) {
          const targetId = lastCardId.replace("card-evento-", "");
          const targetEv = eventos.find((e) => e.id === targetId);
          const matchesSavedCat = targetEv
            ? targetEv.categorias?.length
              ? targetEv.categorias.includes(savedCat as CategoriaEvento)
              : targetEv.tipo === savedCat
            : true;
          if (!matchesSavedCat) {
            setFiltroCategoriaState(null);
            sessionStorage.removeItem("padonde_filtro_categoria");
            return;
          }
        }
        setFiltroCategoriaState(savedCat as CategoriaEvento);
      }
    } catch {}
  }, [eventos]);

  // Al cambiar de destino (Mendihuaca <-> Minca), reiniciar la categoría a "Todos"
  useEffect(() => {
    if (prevZonaRef.current !== zona) {
      prevZonaRef.current = zona;
      setFiltroCategoriaState(null);
      try {
        sessionStorage.removeItem("padonde_filtro_categoria");
      } catch {}
    }
  }, [zona]);

  const setFiltroCategoria = (c: CategoriaEvento | null) => {
    setFiltroCategoriaState(c);
    if (typeof window !== "undefined") {
      try {
        if (c) sessionStorage.setItem("padonde_filtro_categoria", c);
        else sessionStorage.removeItem("padonde_filtro_categoria");
      } catch {}
    }
  };

  // Restauración de scroll precisa al volver atrás desde un detalle
  useEffect(() => {
    if (typeof window === "undefined") return;

    let cleanupTimer: NodeJS.Timeout | null = null;

    try {
      const lastCardId = sessionStorage.getItem("padonde_last_card");
      const savedPos = sessionStorage.getItem("padonde_scroll_pos");

      if (!lastCardId && !savedPos) return;

      const performScroll = () => {
        if (lastCardId) {
          const el = document.getElementById(lastCardId);
          if (el) {
            el.scrollIntoView({ block: "center", behavior: "instant" });
            return;
          }
        }
        if (savedPos) {
          const top = parseInt(savedPos, 10);
          if (!isNaN(top)) {
            window.scrollTo({ top, behavior: "instant" });
          }
        }
      };

      // 1. Inmediato en el render
      performScroll();

      // 2. En el siguiente frame de animación
      requestAnimationFrame(performScroll);

      // 3. Pequeño timeout (60ms) para neutralizar reseteos del router de Next.js
      setTimeout(performScroll, 60);

      // 4. Limpieza final tras estabilización (300ms)
      cleanupTimer = setTimeout(() => {
        performScroll();
        try {
          sessionStorage.removeItem("padonde_last_card");
          sessionStorage.removeItem("padonde_scroll_pos");
        } catch {}
      }, 300);
    } catch {}

    return () => {
      if (cleanupTimer) clearTimeout(cleanupTimer);
    };
  }, []);

  const nowRef = useRef(new Date());
  const queryNorm = normalizarTextoBusqueda(busqueda);

  // Filtrado de eventos por categoría, búsqueda y fecha con fallback inteligente a otras fechas
  const { eventosFiltrados, esEnOtrasFechas } = useMemo(() => {
    const now = nowRef.current;

    // 1. Regla Mandatoria de Estado (Pre-Filtro Inmediato):
    // Ningún evento inactivo entra al array público ni a la búsqueda
    const eventosDisponibles = eventos.filter((e) => e.activo !== false);

    // 2. Lógica Unificada de Vigencia Temporal (!eventoHaCaducado):
    // Restringir estrictamente a eventos vigentes evaluados en hora de Colombia (America/Bogota)
    const eventosBuscables = eventosDisponibles.filter((e) => esEventoVigente(e, now));

    // 3. Filtrar por categoría seleccionada
    const porCategoria =
      filtroCategoria === null
        ? eventosBuscables
        : eventosBuscables.filter((e) =>
            e.categorias?.length
              ? e.categorias.includes(filtroCategoria)
              : e.tipo === filtroCategoria
          );

    // 4. Pipeline de Búsqueda Textual sobre eventos activos y vigentes:
    const coincidentesBusqueda = !queryNorm
      ? porCategoria
      : porCategoria.filter((e) => eventoCoincideConBusqueda(e, queryNorm));

    // 5. Filtrar por fecha con validación null-safe de recurrencia y huso horario Colombia
    const coincidentesEnFecha = coincidentesBusqueda.filter((e) => {
      if (filtroCategoria === "hospedaje") {
        return e.categorias?.length ? e.categorias.includes("hospedaje") : e.tipo === "hospedaje";
      }

      return eventoCoincideConFiltroTiempo(
        e.fecha_inicio,
        filtroTiempo,
        now,
        e.fecha_fin,
        e.descripcion,
        e.tipo,
        e.metadata_hospedaje,
        e.dias_recurrentes,
        e.es_recurrente
      );
    });

    // 6. Fallback inteligente: si hay búsqueda activa pero no hay eventos en esta fecha puntual,
    // pero sí en otras fechas vigentes/futuras, mostramos los de otras fechas con aviso amigable
    let listaAFiltrar = coincidentesEnFecha;
    let fallbackOtrasFechas = false;

    if (queryNorm && coincidentesEnFecha.length === 0 && coincidentesBusqueda.length > 0) {
      listaAFiltrar = coincidentesBusqueda;
      fallbackOtrasFechas = true;
    }

    const territorialConfig = getTerritorialConfig(zona, configTerritorial);
    const ordenPublicoConfig = (configTerritorial as any)?._ordenPublicoAliados as
      | {
          estrategia?:
            | "prioridad_aliados"
            | "rotacion_diaria"
            | "actividad_reciente"
            | "curaduria_manual";
          posicionesManuales?: Record<string, number>;
          fechasEdicionAliados?: Record<string, string>;
          alDiaPuntualIds?: string[];
          alDiaIds?: string[];
          cortesiaIds?: string[];
          interaccionIds?: string[];
          fechaUltimoPagoPorAliado?: Record<string, string>;
        }
      | undefined;
    const estrategiaActiva = ordenPublicoConfig?.estrategia || "prioridad_aliados";
    const posicionesManuales = ordenPublicoConfig?.posicionesManuales || {};
    const fechasEdicionAliados = ordenPublicoConfig?.fechasEdicionAliados || {};
    const alDiaPuntualSet = new Set<string>(ordenPublicoConfig?.alDiaPuntualIds || []);
    const alDiaSet = new Set<string>(ordenPublicoConfig?.alDiaIds || []);
    const cortesiaSet = new Set<string>(ordenPublicoConfig?.cortesiaIds || []);
    const interaccionSet = new Set<string>(ordenPublicoConfig?.interaccionIds || []);
    const fechaUltimoPagoMap = ordenPublicoConfig?.fechaUltimoPagoPorAliado || {};
    const semillaFechaColombia = getFechaYMDColombia(now);
    const ahoraMs = now.getTime();

    // Conteo de publicaciones vigentes por aliado para desempate en Nivel 3 (Publicación Constante)
    const conteoVigentesPorAliado = new Map<string, number>();
    for (const ev of eventosBuscables) {
      if (ev.negocio_id) {
        conteoVigentesPorAliado.set(
          ev.negocio_id,
          (conteoVigentesPorAliado.get(ev.negocio_id) || 0) + 1
        );
      }
    }

    // Solo las fichas cuyo tipo principal es "hospedaje" pertenecen al bloque de Hospedajes al final de "Todos";
    // eventos de música/cultura/rumba que también etiqueten "hospedaje" siguen ordenándose en Eventos.
    const esHospedajeItem = (e: EventoConNegocio) => e.tipo === "hospedaje";

    const getNivelJerarquia4 = (e: EventoConNegocio): number => {
      const negId = e.negocio_id || "";
      const plan = e.negocio?.plan;
      const expira = e.negocio?.plan_expira_en;
      // Solo cuenta como plan pago vigente si tiene fecha de expiración explícita vigente (>= hoy),
      // nunca si plan_expira_en es null (para no colar aliados que aún no han pagado).
      const planPagoVigente = Boolean(
        plan &&
          plan !== "gratis" &&
          expira &&
          new Date(expira).getTime() >= ahoraMs
      );

      // Nivel 2: Aliados Al Día que pagaron puntual (con pago registrado en fecha)
      if ((negId && alDiaPuntualSet.has(negId)) || (planPagoVigente && negId && Boolean(fechaUltimoPagoMap[negId]))) {
        return 2;
      }

      // Nivel 3: Resto de Aliados Al Día / Vigentes (acuerdo vigente, cortesía activa o plan pago con vigencia)
      if (
        (negId && (alDiaSet.has(negId) || cortesiaSet.has(negId))) ||
        planPagoVigente
      ) {
        return 3;
      }

      // Nivel 4: Resto de publicaciones activas (pendientes/sin pago registrado) -> created_at DESC
      return 4;
    };

    const ordenados = [...listaAFiltrar].sort((a, b) => {
      // 0. En pestaña "Todos" (estrategia prioridad_aliados): primero todo el bloque de Eventos y al final todo el bloque de Hospedajes
      //    (así un hospedaje destacado sube al inicio del bloque de Hospedajes, sin mezclarse arriba con los Eventos).
      if (estrategiaActiva === "prioridad_aliados" && filtroCategoria === null) {
        const esHospA = esHospedajeItem(a);
        const esHospB = esHospedajeItem(b);
        if (esHospA !== esHospB) {
          return esHospA ? 1 : -1;
        }
      }

      // 1. Nivel 1 — Destacados Pactados (Inamovible dentro de su bloque en "Todos" y en cada Categoría):
      const esDestacadoA = esDestacadoVigente(a, now);
      const esDestacadoB = esDestacadoVigente(b, now);
      if (esDestacadoA !== esDestacadoB) {
        return esDestacadoA ? -1 : 1;
      }
      if (esDestacadoA && esDestacadoB) {
        const rawA = Number((a as any).orden_destacado ?? a.metadata_hospedaje?.orden_destacado);
        const rawB = Number((b as any).orden_destacado ?? b.metadata_hospedaje?.orden_destacado);
        const ordenA = Number.isFinite(rawA) && rawA > 0 ? rawA : 99;
        const ordenB = Number.isFinite(rawB) && rawB > 0 ? rawB : 99;
        if (ordenA !== ordenB) {
          return ordenA - ordenB;
        }
      }

      // 2. Estrategia por defecto: "prioridad_aliados" (Escalera de 4 Niveles)
      if (!esDestacadoA && !esDestacadoB && estrategiaActiva === "prioridad_aliados") {
        const nivelA = getNivelJerarquia4(a);
        const nivelB = getNivelJerarquia4(b);
        if (nivelA !== nivelB) {
          return nivelA - nivelB;
        }

        // Desempate Nivel 2: pago más reciente DESC -> fecha de evento más próxima ASC
        if (nivelA === 2) {
          const pagoA = (a.negocio_id && fechaUltimoPagoMap[a.negocio_id]) || "";
          const pagoB = (b.negocio_id && fechaUltimoPagoMap[b.negocio_id]) || "";
          if (pagoA !== pagoB) {
            return pagoB.localeCompare(pagoA);
          }
          const iniA = new Date(a.fecha_inicio).getTime() || 0;
          const iniB = new Date(b.fecha_inicio).getTime() || 0;
          if (iniA !== iniB) {
            return iniA - iniB;
          }
        }

        // Desempate Nivel 3: a) interacción reciente en seguimiento -> b) publicación constante (mayor cantidad vigentes)
        if (nivelA === 3) {
          const intA = a.negocio_id && interaccionSet.has(a.negocio_id) ? 1 : 0;
          const intB = b.negocio_id && interaccionSet.has(b.negocio_id) ? 1 : 0;
          if (intA !== intB) {
            return intB - intA;
          }
          const pubA = a.negocio_id ? conteoVigentesPorAliado.get(a.negocio_id) || 0 : 0;
          const pubB = b.negocio_id ? conteoVigentesPorAliado.get(b.negocio_id) || 0 : 0;
          if (pubA !== pubB) {
            return pubB - pubA;
          }
        }

        // Desempate Nivel 4: estrictamente de más reciente a más antiguo (created_at DESC)
        if (nivelA === 4) {
          const cA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const cB = b.created_at ? new Date(b.created_at).getTime() : 0;
          if (cA !== cB) {
            return cB - cA;
          }
        }
      }

      // 3. Si estamos mostrando otras fechas o es filtro "proximos" o "todos", orden cronológico por día
      if (
        estrategiaActiva !== "prioridad_aliados" &&
        (fallbackOtrasFechas || filtroTiempo === "proximos" || filtroTiempo === "todos")
      ) {
        const ymdA = getFechaYMDDesdeISO(a.fecha_inicio);
        const ymdB = getFechaYMDDesdeISO(b.fecha_inicio);
        if (ymdA !== ymdB) {
          return ymdA.localeCompare(ymdB);
        }
      }

      // 4. Prioridad territorial de categoría (para estrategias heredadas)
      const esHospedajeA = a.tipo === "hospedaje";
      const esHospedajeB = b.tipo === "hospedaje";
      if (estrategiaActiva !== "prioridad_aliados" && esHospedajeA !== esHospedajeB) {
        if (territorialConfig.criterioOrdenFeed === "hospedaje_primero") {
          return esHospedajeA ? -1 : 1;
        } else {
          return esHospedajeA ? 1 : -1;
        }
      }

      // 5. Estrategia configurable para Espacios No Destacados:
      if (!esDestacadoA && !esDestacadoB) {
        if (estrategiaActiva === "curaduria_manual") {
          const rawPosA = Number(
            (a.negocio_id ? posicionesManuales[a.negocio_id] : undefined) ??
              (a.negocio as any)?.posicion_manual ??
              (a.metadata_hospedaje as any)?.posicion_manual ??
              99
          );
          const rawPosB = Number(
            (b.negocio_id ? posicionesManuales[b.negocio_id] : undefined) ??
              (b.negocio as any)?.posicion_manual ??
              (b.metadata_hospedaje as any)?.posicion_manual ??
              99
          );
          const posA = Number.isFinite(rawPosA) && rawPosA > 0 ? rawPosA : 99;
          const posB = Number.isFinite(rawPosB) && rawPosB > 0 ? rawPosB : 99;
          if (posA !== posB) {
            return posA - posB;
          }
        } else if (estrategiaActiva === "actividad_reciente") {
          const actA = getTimestampActividadPublica(a, fechasEdicionAliados);
          const actB = getTimestampActividadPublica(b, fechasEdicionAliados);
          if (actA !== actB) {
            return actB - actA;
          }
        }

        // Modo Equitativo / Rotación Diaria (Por defecto y desempate determinístico cada 24h en hora de Colombia):
        const hashA = hashDeterministicoDiario(
          `${semillaFechaColombia}_${zona}_${a.negocio_id || a.id}_${a.id}`
        );
        const hashB = hashDeterministicoDiario(
          `${semillaFechaColombia}_${zona}_${b.negocio_id || b.id}_${b.id}`
        );
        if (hashA !== hashB) {
          return hashA - hashB;
        }
      }

      // 5. Fallback final determinista
      const minA = getMinutosDelDiaColombia(a.fecha_inicio);
      const minB = getMinutosDelDiaColombia(b.fecha_inicio);
      if (minA !== minB) {
        return minA - minB;
      }

      return a.titulo.localeCompare(b.titulo);
    });

    return { eventosFiltrados: ordenados, esEnOtrasFechas: fallbackOtrasFechas };
  }, [eventos, filtroTiempo, filtroCategoria, zona, configTerritorial, queryNorm]);

  // Telemetría debounced en Google Analytics para registrar intenciones de búsqueda
  useEffect(() => {
    const q = busqueda.trim();
    if (q.length < 2) return;
    const timer = setTimeout(() => {
      trackSearch(q, zona, eventosFiltrados.length);
    }, 800);
    return () => clearTimeout(timer);
  }, [busqueda, zona, eventosFiltrados.length]);

  // Lista ordenada de categorías para navegación por swipe horizontal (incluyendo null = "Todos")
  const listaCategorias = useMemo(() => {
    const catsZona = getCategoriasParaZona(zona, configTerritorial);
    return [null, ...catsZona.map((c) => c.id)] as (CategoriaEvento | null)[];
  }, [zona, configTerritorial]);

  // Hook desacoplado de gestos táctiles para cambio de categorías con swipe horizontal
  const { containerRef, animClass } = useSwipeCategoryNav({
    categorias: listaCategorias,
    categoriaActiva: filtroCategoria,
    onCategoriaChange: setFiltroCategoria,
  });

  const topVitrinaItems = useMemo<TopVitrinaItem[]>(() => {
    const items: TopVitrinaItem[] = [];
    const seenNegocios = new Set<string>();

    // Toma todos los destacados vigentes de la región (respetando el filtro de categoría si hay uno activo)
    const destacados = eventosFiltrados.filter((e) => esDestacadoVigente(e));

    for (const ev of destacados) {
      if (ev.negocio_id && seenNegocios.has(ev.negocio_id)) continue;
      if (ev.negocio_id) seenNegocios.add(ev.negocio_id);

      const catInfo = getCategoria(ev.tipo);
      const catLabel =
        (locale === "en" ? catInfo?.labelEn : catInfo?.label) ||
        (ev.tipo ? ev.tipo.charAt(0).toUpperCase() + ev.tipo.slice(1) : "Destacado");

      items.push({
        id: ev.id,
        href: `/${zona}/${ev.slug || ev.id}?utm_source=padonde&utm_medium=cintillo_${zona}`,
        nombre: ev.negocio?.nombre || ev.titulo,
        categoriaLabel: catLabel,
        titulo: ev.titulo,
      });
    }

    return items;
  }, [zona, eventosFiltrados]);

  return (
    <div className="space-y-6">
      {/* Cápsula de Vibra Territorial (bajo demanda, no invasiva) */}
      <CapsulaTerritorial
        zonaSlug={zona}
        configTerritorial={configTerritorial}
      />

      <EventFilters
        tiempoActivo={filtroTiempo}
        categoriaActiva={filtroCategoria}
        zonaSlug={zona}
        configTerritorial={configTerritorial}
        onTiempoChange={setFiltroTiempo}
        onCategoriaChange={setFiltroCategoria}
      />

      {/* Cintillo editorial animado debajo de categorías, habilitado automáticamente si hay destacados en la región */}
      {!busqueda.trim() && topVitrinaItems.length > 0 && (
        <TopVitrinaBanner
          region={zona}
          locale={locale}
          items={topVitrinaItems}
        />
      )}



      {/* Indicador de resultados de búsqueda si hay texto activo */}
      {busqueda.trim() && eventosFiltrados.length > 0 && (
        esEnOtrasFechas ? (
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-forest/5 border border-forest/15 text-forest text-xs font-sans shadow-2xs">
            <div className="flex items-center gap-2">
              <span className="text-sm select-none">💡</span>
              <span>{tFilters("otherDaysResults", { query: busqueda })}</span>
            </div>
            <button
              onClick={() => setBusqueda("")}
              className="font-bold underline ml-2 shrink-0 cursor-pointer text-terra hover:text-terra-dark"
            >
              {tFilters("clear")}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs text-stone font-sans px-1">
            <span>{tFilters("searchResultsCount", { count: eventosFiltrados.length, query: busqueda })}</span>
            <button
              onClick={() => setBusqueda("")}
              className="text-terra hover:text-terra-dark font-semibold underline cursor-pointer"
            >
              {tFilters("clear")}
            </button>
          </div>
        )
      )}

      {/* Contenedor del feed con navegación táctil swipe fluida */}
      <div ref={containerRef} className={`space-y-4 touch-pan-y select-none ${animClass}`}>
        {eventosFiltrados.length === 0 ? (
          <div className="text-center py-14 px-4 rounded-3xl bg-white/40 border border-stone-light/60 text-stone">
            {busqueda.trim() ? (
              <>
                <p className="text-4xl mb-3">🔍</p>
                <p className="font-serif text-lg text-forest font-medium">
                  {tFeed("noSearchResults", { query: busqueda })}
                </p>
                <p className="font-sans text-xs text-stone mt-1 max-w-xs mx-auto">
                  {tFeed("noSearchResultsHint")}
                </p>
                <button
                  onClick={() => setBusqueda("")}
                  className="mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-forest text-cream font-sans text-xs font-semibold shadow-xs hover:bg-forest/90 active:scale-95 transition-all cursor-pointer"
                >
                  <span>✕</span>
                  <span>{tFilters("clearSearch")}</span>
                </button>
              </>
            ) : (
              <>
                <p className="text-4xl mb-3">🌿</p>
                <p className="font-serif text-lg text-forest font-medium">{tFeed("empty")}</p>
                <p className="font-sans text-xs text-stone mt-1 max-w-xs mx-auto">
                  {tFeed("emptyHint")}
                </p>

                {(filtroTiempo !== "hoy" || filtroCategoria !== null) && (
                  <button
                    onClick={() => {
                      setFiltroTiempo("hoy");
                      setFiltroCategoria(null);
                    }}
                    className="mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-forest text-cream font-sans text-xs font-semibold shadow-xs hover:bg-forest/90 active:scale-95 transition-all cursor-pointer"
                  >
                    <span>✨</span>
                    <span>{tFeed("reset")}</span>
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          (() => {
            const armadorRutasVisible =
              process.env.NODE_ENV === "development" ||
              Boolean((configTerritorial as any)?._armadorRutasVisible === true);
            const mostrarArmadorRuta = armadorRutasVisible && filtroCategoria === null;
            const indiceArmador =
              eventosFiltrados.length >= 4 ? 3 : eventosFiltrados.length - 1;
            const badgeArmador =
              locale === "en"
                ? "✨ SMART TRIP PLANNER · 0% FEES"
                : locale === "fr"
                ? "✨ PLANIFICATEUR INTELLIGENT · 0% FRAIS"
                : locale === "de"
                ? "✨ SMARTER REISEPLANER · 0% GEBÜHREN"
                : "✨ PLANIFICADOR INTELIGENTE · 0% COMISIONES";
            const textoArmador =
              locale === "en"
                ? "Not sure how to organize your trip? Build your ideal route"
                : locale === "fr"
                ? "Vous ne savez pas comment organiser votre séjour ? Créez votre itinéraire"
                : locale === "de"
                ? "Unsicher bei der Reiseplanung? Stelle deine ideale Route zusammen"
                : "¿No sabes cómo organizar tu viaje? Arma tu ruta ideal";
            const subtextoArmador =
              locale === "en"
                ? "Choose your days, budget and style — we match real prices from verified spots instantly."
                : locale === "fr"
                ? "Choisissez vos jours, votre budget et votre style : itinéraire instantané avec nos alliés."
                : locale === "de"
                ? "Wähle Tage, Budget und Stil — wir kombinieren sofort echte Preise vor Ort."
                : "Elige tus días, presupuesto y estilo — cruzamos precios reales de aliados al instante.";
            const ctaArmador =
              locale === "en"
                ? "Build My Route"
                : locale === "fr"
                ? "Créer Ma Route"
                : locale === "de"
                ? "Route Planen"
                : "Armar mi Ruta";

            const mostrarPuenteTransporte =
              Boolean(onIrATransporte) && filtroCategoria === null;
            const indicePuente =
              eventosFiltrados.length >= 5 ? 4 : eventosFiltrados.length - 1;

            const textoPuente =
              locale === "en"
                ? "🚐 Need an airport transfer or a ride along the corridor? See official transport & rates here ➔"
                : locale === "fr"
                ? "🚐 Besoin d'un transfert aéroport ou de vous déplacer ? Voir les transports officiels et tarifs ici ➔"
                : locale === "de"
                ? "🚐 Flughafentransfer oder Fahrt vor Ort benötigt? Offizielle Transporte & Tarife hier ansehen ➔"
                : "🚐 ¿Necesitas traslado al aeropuerto o moverte por el corredor? Mira los transportes oficiales y tarifarios aquí ➔";

            return eventosFiltrados.map((evento, index) => (
              <div key={evento.id} className="space-y-4">
                <EventCard
                  evento={evento}
                  zona={zona}
                  priority={index === 0}
                />
                {mostrarArmadorRuta && index === indiceArmador && (
                  <Link
                    href={`/armar-plan?zona=${encodeURIComponent(zona)}`}
                    onClick={() =>
                      trackEvent("armador_ruta_open", {
                        origen: "tarjeta_feed",
                        region_destino: zona,
                      })
                    }
                    className="group relative block w-full text-left rounded-3xl bg-gradient-to-br from-[#181B24] via-[#0E1016] to-[#08090C] text-[#F5F2EB] border border-[#D4AF37]/55 hover:border-[#F6E27A]/80 p-5 shadow-[0_14px_40px_rgba(0,0,0,0.45)] hover:shadow-[0_18px_48px_rgba(212,175,55,0.2)] transition-all active:scale-[0.99] overflow-hidden"
                  >
                    <div
                      className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full opacity-25 blur-2xl"
                      style={{
                        background:
                          "radial-gradient(circle, rgba(246,226,122,0.7) 0%, rgba(201,206,216,0.2) 60%, transparent 100%)",
                      }}
                    />
                    <div className="relative space-y-3">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1C202B] border border-[#D4AF37]/45 text-[10px] font-bold tracking-wider uppercase text-[#F3D98B]">
                        {badgeArmador}
                      </span>

                      <div className="space-y-1">
                        <p className="font-serif text-base sm:text-lg font-bold leading-snug bg-gradient-to-r from-[#FFFFFF] via-[#F6E27A] to-[#E5E7EB] bg-clip-text text-transparent">
                          {textoArmador}
                        </p>
                        <p className="font-sans text-xs text-[#C9CED8] leading-relaxed">
                          {subtextoArmador}
                        </p>
                      </div>

                      <div className="pt-1 flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-[#F6E27A] via-[#D4AF37] to-[#B38922] text-[#0B0C10] text-xs font-extrabold shadow-[0_0_20px_rgba(212,175,55,0.3)] group-hover:brightness-105 transition-all">
                          <span>{ctaArmador}</span>
                          <span>➔</span>
                        </span>
                        <span className="text-[11px] font-semibold text-[#C9CED8]/80">
                          {zona === "mendihuaca" ? "🌊 Mendihuaca" : zona === "tayrona" ? "🌴 Tayrona" : "🏔️ Minca"}
                        </span>
                      </div>
                    </div>
                  </Link>
                )}
                {mostrarPuenteTransporte && index === indicePuente && (
                  <button
                    type="button"
                    onClick={onIrATransporte}
                    className="w-full text-left rounded-3xl bg-[#1B382B] hover:bg-[#152D22] text-[#FBF9F5] border border-amber-300/35 px-5 py-4 shadow-sm hover:shadow-md transition-all cursor-pointer active:scale-[0.99] flex items-center justify-between gap-3"
                  >
                    <p className="font-sans text-xs sm:text-sm font-semibold leading-snug">
                      {textoPuente}
                    </p>
                    <span className="shrink-0 w-8 h-8 rounded-full bg-[#FBF9F5]/15 border border-[#FBF9F5]/25 flex items-center justify-center text-sm font-bold">
                      ➔
                    </span>
                  </button>
                )}
              </div>
            ));
          })()
        )}
      </div>
    </div>
  );
}
