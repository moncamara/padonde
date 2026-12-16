import { createClient } from "@/lib/supabase/server";
import { Link, redirect } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { AdminNav } from "../AdminNav";
import { obtenerCobrosAliadosAction } from "../cobros/actions";
import { esEventoVigente } from "@/lib/utils";
import { AdminAliadosList, type AliadoItem } from "./AdminAliadosList";
import { ModalKitProspeccion } from "./ModalKitProspeccion";
import { ModalDifusionWhatsApp } from "./ModalDifusionWhatsApp";
import { ModalActualizarAnalytics } from "./ModalActualizarAnalytics";
import { ModalReporteGeneralPaDonde } from "./ModalReporteGeneralPaDonde";
import { ModalSincronizarGoogle } from "./ModalSincronizarGoogle";
import type { MetricaHistoricaAliado } from "@/lib/constants/vistasAnalyticsHistoricas";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Aliados y Planes — PaDónde Admin",
};

export const dynamic = "force-dynamic";

export default async function AdminAliadosPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  // 1. Proteger ruta: verificar autenticación
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/admin/login", locale });
  }

  // Asegurar asignación de zona Tayrona para Zirumake si estaba en Mendihuaca
  try {
    await supabase
      .from("negocios")
      .update({ zona_id: "21c8930c-5e37-44a2-b129-fe5f0e6d8899" })
      .ilike("nombre", "%zirumake%")
      .neq("zona_id", "21c8930c-5e37-44a2-b129-fe5f0e6d8899");
  } catch {}

  // 2. Cargar negocios con sus eventos asociados
  let { data: rawNegocios, error: errNegocios } = await supabase
    .from("negocios")
    .select(`
      id,
      nombre,
      descripcion,
      categoria,
      zona_id,
      whatsapp,
      instagram,
      plan,
      plan_expira_en,
      activo,
      qr_disenado,
      google_rating,
      google_total_reviews,
      google_maps_url,
      google_review_url,
      created_at,
      eventos (
        id,
        slug,
        titulo,
        tipo,
        categorias,
        precio,
        precio_moneda,
        fecha_inicio,
        fecha_fin,
        activo,
        destacado,
        imagen_url,
        video_url,
        metadata_hospedaje,
        zona_id,
        descripcion,
        created_at
      )
    `)
    .order("nombre", { ascending: true });

  if (errNegocios && errNegocios.code === "42703") {
    const fallbackNeg = await supabase
      .from("negocios")
      .select(`
        id,
        nombre,
        descripcion,
        categoria,
        zona_id,
        whatsapp,
        instagram,
        plan,
        plan_expira_en,
        activo,
        created_at,
        eventos (
          id,
          titulo,
          tipo,
          categorias,
          precio,
          precio_moneda,
          fecha_inicio,
          fecha_fin,
          activo,
          destacado,
          imagen_url,
          video_url,
          metadata_hospedaje,
          zona_id,
          descripcion,
          created_at
        )
      `)
      .order("nombre", { ascending: true });
    rawNegocios = fallbackNeg.data as any;
  }

  const { data: rawZonas } = await supabase
    .from("zonas")
    .select("id, nombre, slug, activa");

  const mapaZonas: Record<string, { nombre: string; slug: string }> = {
    "zona-minca": { nombre: "Minca", slug: "minca" },
    "zona-mendihuaca": { nombre: "Mendihuaca", slug: "mendihuaca" },
    "zona-tayrona": { nombre: "Tayrona", slug: "tayrona" },
    "zona-taganga": { nombre: "Taganga", slug: "taganga" },
  };
  for (const z of rawZonas || []) {
    mapaZonas[z.id] = { nombre: z.nombre, slug: z.slug };
  }

  const ahora = new Date();
  const hace7Dias = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000);

  // 2.1 Cargar clics de WhatsApp (fail-safe para producción)
  let rawClics: { evento_id: string | null; negocio_id: string | null; created_at: string }[] = [];
  try {
    const { data: clicsData, error: clicsErr } = await supabase
      .from("clics_whatsapp")
      .select("evento_id, negocio_id, created_at");
    if (!clicsErr && clicsData) {
      rawClics = clicsData;
    }
  } catch {
    // Silencioso para garantizar cero caídas en producción
  }

  const totalClicsGlobal = rawClics.length;
  const totalClics7DiasGlobal = rawClics.filter(
    (c) => new Date(c.created_at) >= hace7Dias
  ).length;

  // 2.2 Cargar mapa de fechas de edición manual y configuración de orden público (guardadas en configuraciones)
  let mapaFechasEdicion: Record<string, string> = {};
  let estrategiaOrdenPublico:
    | "prioridad_aliados"
    | "rotacion_diaria"
    | "actividad_reciente"
    | "curaduria_manual" = "prioridad_aliados";
  let mapaPosicionesManuales: Record<string, number> = {};
  let armadorRutasVisible = false;

  try {
    const { data: cfgRows } = await supabase
      .from("configuraciones")
      .select("clave, valor")
      .in("clave", ["fechas_edicion_aliados", "orden_publico_aliados", "armador_rutas_visible"]);

    if (Array.isArray(cfgRows)) {
      const cfgArmador = cfgRows.find((r) => r.clave === "armador_rutas_visible");
      if (cfgArmador?.valor && typeof cfgArmador.valor === "object") {
        armadorRutasVisible = (cfgArmador.valor as Record<string, any>).visible === true;
      }
      const cfgEdiciones = cfgRows.find((r) => r.clave === "fechas_edicion_aliados");
      if (cfgEdiciones?.valor && typeof cfgEdiciones.valor === "object") {
        mapaFechasEdicion = cfgEdiciones.valor as Record<string, string>;
      }

      const cfgOrden = cfgRows.find((r) => r.clave === "orden_publico_aliados");
      if (cfgOrden?.valor && typeof cfgOrden.valor === "object") {
        const val = cfgOrden.valor as Record<string, any>;
        if (
          val.estrategia === "prioridad_aliados" ||
          val.estrategia === "rotacion_diaria" ||
          val.estrategia === "actividad_reciente" ||
          val.estrategia === "curaduria_manual"
        ) {
          estrategiaOrdenPublico = val.estrategia;
        }
        if (val.posicionesManuales && typeof val.posicionesManuales === "object") {
          mapaPosicionesManuales = val.posicionesManuales as Record<string, number>;
        }
      }
    }
  } catch {
    // Silencioso para producción
  }

  // 2.2b Cargar estado real de pagos desde /admin/cobros (acuerdos_comerciales / vista_cobros_aliados)
  const mapaEstadoPagoReal = new Map<string, string>();
  const mapaCobroAliado = new Map<string, any>();
  const mapaFechaUltimoPago = new Map<string, string>();

  const extraerUltimaFechaPago = (c: any): string | null => {
    const notas = typeof c?.notas_acuerdo === "string" ? c.notas_acuerdo : "";
    const matches = Array.from(notas.matchAll(/\[Renovación\s+(\d{4}-\d{2}-\d{2})/g)) as RegExpMatchArray[];
    if (matches.length > 0) {
      const fechas = matches.map((m) => m[1]).sort();
      return fechas[fechas.length - 1] || null;
    }
    if (c?.estado_pago === "al_dia" || c?.estado_calculado === "al_dia") {
      if (typeof c?.updated_at === "string" && c.updated_at.length >= 10) {
        return c.updated_at.slice(0, 10);
      }
    }
    return null;
  };

  try {
    const cobrosRes = await obtenerCobrosAliadosAction();
    if (cobrosRes.success && Array.isArray(cobrosRes.aliados)) {
      for (const c of cobrosRes.aliados) {
        if (c.negocio_id) {
          mapaEstadoPagoReal.set(c.negocio_id, c.estado_calculado);
          mapaCobroAliado.set(c.negocio_id, c);
          const ultFecha = extraerUltimaFechaPago(c);
          if (ultFecha) {
            mapaFechaUltimoPago.set(c.negocio_id, ultFecha);
          }
        }
      }
    }
  } catch {
    // Silencioso para producción
  }

  // 3. Normalizar datos
  const todosLosAliados: AliadoItem[] = (rawNegocios || []).map((n: any) => {
    const evList = Array.isArray(n.eventos) ? n.eventos : [];
    const evIds = new Set(evList.map((e: any) => e.id));
    const clicsAliado = rawClics.filter(
      (c) => (c.negocio_id && c.negocio_id === n.id) || (c.evento_id && evIds.has(c.evento_id))
    );

    const eventosOrdenados = [...evList].sort(
      (a: any, b: any) => new Date(b.fecha_inicio).getTime() - new Date(a.fecha_inicio).getTime()
    );

    // Calcular la fecha más reciente de actividad (creación de negocio, edición manual o creación de eventos)
    const fechaEdicionManual = mapaFechasEdicion[n.id] ? new Date(mapaFechasEdicion[n.id]).getTime() : 0;
    let maxTime = n.created_at ? new Date(n.created_at).getTime() : 0;
    if (fechaEdicionManual > maxTime) maxTime = fechaEdicionManual;

    for (const ev of evList) {
      if (ev.created_at) {
        const t = new Date(ev.created_at).getTime();
        if (t > maxTime) maxTime = t;
      }
      const ultimaEd = (ev.metadata_hospedaje as any)?.ultima_edicion;
      if (ultimaEd) {
        const tEd = new Date(ultimaEd).getTime();
        if (!isNaN(tEd) && tEd > maxTime) maxTime = tEd;
      }
    }

    return {
      id: n.id,
      nombre: n.nombre,
      descripcion: n.descripcion || null,
      categoria: n.categoria,
      zona_id: n.zona_id,
      zonaSlug: mapaZonas[n.zona_id]?.slug || "minca",
      zonaNombre: mapaZonas[n.zona_id]?.nombre || "Minca",
      whatsapp: n.whatsapp,
      instagram: n.instagram,
      plan: n.plan,
      plan_expira_en: n.plan_expira_en,
      activo: n.activo,
      qr_disenado: Boolean(n.qr_disenado),
      estadoPagoReal: mapaEstadoPagoReal.get(n.id) ?? null,
      fechaUltimoPago: mapaFechaUltimoPago.get(n.id) ?? null,
      cobroInfo: mapaCobroAliado.get(n.id) ?? null,
      google_rating: n.google_rating ?? null,
      google_total_reviews: n.google_total_reviews ?? null,
      google_maps_url: n.google_maps_url ?? null,
      google_review_url: n.google_review_url ?? null,
      created_at: n.created_at,
      totalEventos: evList.length,
      eventosActivos: evList.filter((e: any) => Boolean(e.activo) && esEventoVigente(e)).length,
      totalClics: clicsAliado.length,
      clics7Dias: clicsAliado.filter((c) => new Date(c.created_at) >= hace7Dias).length,
      eventos: eventosOrdenados,
      ultimaActividad: maxTime,
      posicion_manual:
        typeof mapaPosicionesManuales[n.id] === "number"
          ? mapaPosicionesManuales[n.id]
          : 99,
    };
  });

  // 3.1 Detección inteligente de duplicados (Cero impacto en BD):
  // Si existen registros con el mismo nombre y zona, se consolidan sus eventos/clics en el registro principal y se oculta el duplicado
  const mapaUnicos = new Map<string, AliadoItem>();
  for (const a of todosLosAliados) {
    const clave = `${a.zona_id}_${a.nombre.trim().toLowerCase()}`;
    const existente = mapaUnicos.get(clave);
    if (!existente) {
      mapaUnicos.set(clave, a);
    } else {
      const esMejorNuevo =
        a.totalEventos > existente.totalEventos ||
        (a.totalClics || 0) > (existente.totalClics || 0);
      const base = esMejorNuevo ? a : existente;
      const secundario = esMejorNuevo ? existente : a;

      const evMap = new Map<string, any>();
      for (const ev of base.eventos || []) evMap.set(ev.id, ev);
      for (const ev of secundario.eventos || []) {
        if (!evMap.has(ev.id)) evMap.set(ev.id, ev);
      }
      const evCombinados = Array.from(evMap.values()).sort(
        (x: any, y: any) => new Date(y.fecha_inicio).getTime() - new Date(x.fecha_inicio).getTime()
      );

      mapaUnicos.set(clave, {
        ...base,
        eventos: evCombinados,
        totalEventos: evCombinados.length,
        eventosActivos: evCombinados.filter((e: any) => e.activo).length,
        totalClics: (base.totalClics || 0) + (secundario.totalClics || 0),
        clics7Dias: (base.clics7Dias || 0) + (secundario.clics7Dias || 0),
        ultimaActividad: Math.max(base.ultimaActividad || 0, secundario.ultimaActividad || 0),
      });
    }
  }

  const aliados = Array.from(mapaUnicos.values());

  // 3.2 Ordenar por defecto del más reciente al más antiguo (última fecha de creación o edición)
  aliados.sort((a, b) => (b.ultimaActividad || 0) - (a.ultimaActividad || 0));

  const negociosList = aliados.map((a) => ({
    id: a.id,
    nombre: a.nombre,
    whatsapp: a.whatsapp,
    instagram: a.instagram,
    categoria: a.categoria,
    zonaSlug: a.zonaSlug,
    zonaNombre: a.zonaNombre,
  }));

  // 4. Métricas de Monetización B2B
  const totalAliados = aliados.length;
  const planesDePago = aliados.filter((a) => a.plan !== "gratis").length;
  const planesGratis = aliados.filter((a) => a.plan === "gratis").length;

  const porVencerOVencidos = aliados.filter((a) => {
    if (!a.plan_expira_en || a.plan === "gratis") return false;
    const diffDias = Math.ceil(
      (new Date(a.plan_expira_en).getTime() - ahora.getTime()) / (1000 * 60 * 60 * 24)
    );
    return diffDias <= 5; // Vencidos o por vencer en 5 días
  }).length;

  // 5. Cargar métricas dinámicas de Google Analytics guardadas en configuraciones
  const { data: ga4ConfigRow } = await supabase
    .from("configuraciones")
    .select("valor, updated_at")
    .eq("clave", "metricas_ga4_historicas")
    .maybeSingle();

  const ga4Config = ga4ConfigRow?.valor as {
    ultimaActualizacion?: string;
    fechaInicio?: string;
    fechaFin?: string;
    metricasPorAliado?: Record<string, MetricaHistoricaAliado>;
  } | null;

  // 6. Cargar fecha de última sincronización de Google Reputación
  const { data: googleSyncRow } = await supabase
    .from("configuraciones")
    .select("valor, updated_at")
    .eq("clave", "ultima_sincronizacion_google_reputacion")
    .maybeSingle();

  const ultimaSyncGoogle =
    (googleSyncRow?.valor as any)?.fecha || googleSyncRow?.updated_at || null;

  return (
    <div className="min-h-screen bg-cream pb-24">
      {/* Header unificado con navegación */}
      <AdminNav userEmail={user?.email} />

      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-6">
        {/* Banner principal con Kit de Prospección y Acciones Estratégicas */}
        <div className="bg-white/80 backdrop-blur-sm p-4 sm:p-6 lg:p-7 rounded-2xl sm:rounded-3xl border border-stone-light/80 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-1.5 xl:max-w-md 2xl:max-w-lg shrink-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-serif text-xl sm:text-2xl lg:text-3xl text-forest font-bold">
                Aliados Comerciales y Planes B2B
              </h1>
              <span className="text-[11px] bg-forest/10 text-forest px-2.5 py-0.5 rounded-full font-medium shrink-0">
                Paso 2: Monetización
              </span>
            </div>
            <p className="font-sans text-xs sm:text-sm text-stone leading-relaxed">
              Gestiona acuerdos con hostales, restaurantes, guías y aliados turísticos en cada destino.
              Controla renovaciones y genera mensajes de cobro por WhatsApp en 1 clic.
            </p>
          </div>

          {/* Cuadrícula balanceada para botones de acción: 1 col móvil, 2 cols tablet, 3 cols desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 w-full xl:w-auto xl:min-w-[580px] 2xl:min-w-[660px]">
            <ModalActualizarAnalytics
              negociosRegistrados={negociosList}
              ultimaActualizacion={ga4Config?.ultimaActualizacion || ga4ConfigRow?.updated_at}
            />
            <ModalReporteGeneralPaDonde
              aliados={aliados}
              ga4Config={ga4Config}
            />
            <ModalSincronizarGoogle ultimaSincronizacion={ultimaSyncGoogle} />
            <ModalDifusionWhatsApp aliados={aliados} />
            <ModalKitProspeccion />
            <Link href="/admin/nuevo" className="w-full min-w-0">
              <Button size="sm" className="w-full h-10 shadow-xs py-2 px-3 text-xs flex items-center justify-center gap-1.5 cursor-pointer min-w-0">
                <span className="shrink-0 text-base font-bold leading-none">+</span>
                <span className="truncate">Publicar Plan / Nuevo Aliado</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* 5 KPIs de Monetización B2B y Conversión */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white/70 border border-stone-light/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-stone font-sans uppercase tracking-wider">
              Total Aliados
            </p>
            <p className="font-serif text-xl sm:text-2xl text-forest font-bold mt-0.5">
              {totalAliados}
            </p>
            <p className="text-[10px] text-stone mt-0.5 truncate">🏛️ Comercios</p>
          </div>

          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white/70 border border-stone-light/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-stone font-sans uppercase tracking-wider">
              Suscripciones Pro
            </p>
            <p className="font-serif text-xl sm:text-2xl text-emerald-800 font-bold mt-0.5">
              {planesDePago}
            </p>
            <p className="text-[10px] text-emerald-700 font-medium mt-0.5 truncate">
              ⭐ Planes activos
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1 p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-emerald-50/70 border border-emerald-200/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-emerald-800 font-sans uppercase tracking-wider font-semibold">
              Clics WhatsApp
            </p>
            <p className="font-serif text-xl sm:text-2xl text-emerald-900 font-bold mt-0.5">
              {totalClicsGlobal}
            </p>
            <p className="text-[10px] text-emerald-700 font-medium mt-0.5 truncate">
              📲 +{totalClics7DiasGlobal} en 7 días
            </p>
          </div>

          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white/70 border border-stone-light/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-stone font-sans uppercase tracking-wider">
              Atención / Cobros
            </p>
            <p className="font-serif text-xl sm:text-2xl text-amber-700 font-bold mt-0.5">
              {porVencerOVencidos}
            </p>
            <p className="text-[10px] text-amber-800 font-medium mt-0.5 truncate">
              ⚠️ Por vencer
            </p>
          </div>

          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white/70 border border-stone-light/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-stone font-sans uppercase tracking-wider">
              Planes Gratis
            </p>
            <p className="font-serif text-xl sm:text-2xl text-stone font-bold mt-0.5">
              {planesGratis}
            </p>
            <p className="text-[10px] text-stone mt-0.5 truncate">💡 Para upgrade</p>
          </div>
        </div>

        {/* Directorio con búsqueda, filtros y acciones */}
        <div className="bg-white/40 p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border border-stone-light/60 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg sm:text-xl text-forest font-semibold">
              Directorio de Comercios y Acuerdos
            </h2>
            <span className="text-[11px] sm:text-xs text-stone font-sans">
              <strong>{totalAliados}</strong> registrados
            </span>
          </div>

          <AdminAliadosList
            aliados={aliados}
            negociosList={negociosList}
            locale={locale}
            metricasDinamicas={ga4Config?.metricasPorAliado || null}
            fechaInicioGA4={ga4Config?.fechaInicio || null}
            fechaCorteGA4={ga4Config?.fechaFin || "2026-10-27"}
            estrategiaOrdenPublicoInicial={estrategiaOrdenPublico}
            posicionesManualesIniciales={mapaPosicionesManuales}
            armadorRutasVisibleInicial={armadorRutasVisible}
          />
        </div>
      </main>
    </div>
  );
}
