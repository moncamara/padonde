import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/routing";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/Button";
import { AdminEventList, type EventoAdminItem } from "./AdminEventList";
import { AdminNav } from "./AdminNav";
import { TelegramNotificationsToggle } from "./TelegramNotificationsToggle";
import {
  getFechaYMDColombia,
  getFechaYMDDesdeISO,
  eventoCoincideConFiltroTiempo,
  extraerRecurrencia,
} from "@/lib/utils";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Panel de Control — PaDónde Admin",
};

export default async function AdminDashboardPage({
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

  // 1.1 Cargar configuración de notificaciones a Telegram
  const { data: configTelegram } = await supabase
    .from("configuraciones")
    .select("valor")
    .eq("clave", "notificaciones_telegram")
    .maybeSingle();

  // 1.2 Asegurar activación oficial de la zona Tayrona y saneamiento de Zirumake en Supabase (sesión autenticada admin)
  try {
    await supabase
      .from("zonas")
      .update({ activa: true })
      .in("slug", ["tayrona", "tairona"]);

    // Saneamiento de zona para el aliado Zirumake
    await supabase
      .from("negocios")
      .update({ zona_id: "21c8930c-5e37-44a2-b129-fe5f0e6d8899" })
      .ilike("nombre", "%zirumake%")
      .neq("zona_id", "21c8930c-5e37-44a2-b129-fe5f0e6d8899");

    // Saneamiento de título y zona para el hospedaje de Zirumake
    await supabase
      .from("eventos")
      .update({
        titulo: "Hostal Zirumake Tayrona 🌿🏊",
        zona_id: "21c8930c-5e37-44a2-b129-fe5f0e6d8899",
        descripcion:
          "Hospedaje ecológico y descanso en plena naturaleza a pocos minutos de la entrada El Zaino del Parque Nacional Natural Tayrona. Disfruta de piscina, cabañas privadas, ambiente selvático y tranquilidad absoluta.",
      })
      .eq("id", "33dcb70c-3ab7-459b-98d0-bf907e6755e2")
      .ilike("titulo", "%Minca%");
  } catch {}

  const telegramActivas = configTelegram?.valor?.activas ?? true;

  // 2. Cargar eventos y negocios desde Supabase
  let { data: rawEventos, error: errEventos } = await supabase
    .from("eventos")
    .select(`
      id,
      created_at,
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
      metadata_hospedaje,
      negocio:negocios (
        id,
        nombre,
        whatsapp,
        instagram,
        google_rating,
        google_total_reviews,
        google_maps_url,
        google_review_url
      )
    `)
    .order("fecha_inicio", { ascending: false });

  if (errEventos && errEventos.code === "42703") {
    const fallbackEventos = await supabase
      .from("eventos")
      .select(`
        id,
        created_at,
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
        metadata_hospedaje,
        negocio:negocios (
          id,
          nombre,
          whatsapp,
          instagram
        )
      `)
      .order("fecha_inicio", { ascending: false });
    rawEventos = fallbackEventos.data as any;
  }

  let { data: rawNegocios, error: errNegocios } = await supabase
    .from("negocios")
    .select("id, nombre, whatsapp, instagram, categoria, zona_id, google_rating, google_total_reviews, google_maps_url, google_review_url")
    .order("nombre");

  if (errNegocios && errNegocios.code === "42703") {
    const fallbackNegocios = await supabase
      .from("negocios")
      .select("id, nombre, whatsapp, instagram, categoria, zona_id")
      .order("nombre");
    rawNegocios = fallbackNegocios.data as any;
  }

  const { count: totalNegocios } = await supabase
    .from("negocios")
    .select("*", { count: "exact", head: true });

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

  const aliados = (rawNegocios || []).map((n: any) => ({
    id: n.id,
    nombre: n.nombre,
    whatsapp: n.whatsapp || "",
    instagram: n.instagram || "",
    categoria: n.categoria || "comida",
    zonaSlug: n.zona_id && mapaZonas[n.zona_id] ? mapaZonas[n.zona_id].slug : "minca",
    zonaNombre: n.zona_id && mapaZonas[n.zona_id] ? mapaZonas[n.zona_id].nombre : "Minca",
  }));

  // 2.1 Cargar conteos de clics de WhatsApp (con fail-safe para producción)
  const clicsPorEvento: Record<string, number> = {};
  let totalClicsGlobal = 0;
  try {
    const { data: rawClics, error: clicsError } = await supabase
      .from("clics_whatsapp")
      .select("evento_id");
    if (!clicsError && rawClics) {
      totalClicsGlobal = rawClics.length;
      for (const c of rawClics) {
        if (c.evento_id) {
          clicsPorEvento[c.evento_id] = (clicsPorEvento[c.evento_id] || 0) + 1;
        }
      }
    }
  } catch {
    // Silencioso para garantizar cero caídas en producción
  }

  const eventos: EventoAdminItem[] = (rawEventos || []).map((ev: any) => ({
    ...ev,
    zonaSlug: mapaZonas[ev.zona_id]?.slug || "minca",
    zonaNombre: mapaZonas[ev.zona_id]?.nombre || "Minca",
    clicsCount: clicsPorEvento[ev.id] || 0,
  }));

  // 3. Cálculos de métricas operativas en horario Colombia (UTC-5)
  const hoyYMD = getFechaYMDColombia(new Date());

  const eventosVigentes = eventos.filter((e) => {
    if (!e.activo) return false;
    if (e.tipo === "hospedaje") return true;
    const rec = extraerRecurrencia(e.descripcion, e.metadata_hospedaje, e.dias_recurrentes);
    if (rec.esRecurrente) {
      const ymdInicio = getFechaYMDDesdeISO(e.fecha_inicio);
      const ymdFin = e.fecha_fin ? getFechaYMDDesdeISO(e.fecha_fin) : null;
      const fechaLimite =
        (e.metadata_hospedaje as any)?.horario?.fecha_limite_vigencia ||
        (ymdFin && ymdFin > ymdInicio + 1 ? ymdFin : null);
      return fechaLimite ? fechaLimite >= hoyYMD : true;
    }
    const ymdInicio = getFechaYMDDesdeISO(e.fecha_inicio);
    const ymdFin = e.fecha_fin ? getFechaYMDDesdeISO(e.fecha_fin) : null;
    return ymdFin ? ymdFin >= hoyYMD : ymdInicio >= hoyYMD;
  });

  const eventosHoy = eventosVigentes.filter((e) =>
    eventoCoincideConFiltroTiempo(
      e.fecha_inicio,
      "hoy",
      new Date(),
      e.fecha_fin,
      e.descripcion,
      e.tipo,
      e.metadata_hospedaje,
      e.dias_recurrentes
    )
  ).length;
  const destacadosActivos = eventosVigentes.filter((e) => e.destacado).length;
  const eventosPausados = eventos.filter((e) => !e.activo).length;

  return (
    <div className="min-h-screen bg-cream pb-24">
      {/* Header unificado con navegación */}
      <AdminNav userEmail={user?.email} />

      {/* Contenido principal */}
      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-6">
        {/* Banner de bienvenida y botón de acción */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 sm:gap-4 bg-white/70 backdrop-blur-sm p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-stone-light/80 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-xl sm:text-2xl text-forest font-bold">Cartelera de Eventos y Experiencias</h1>
              <span className="text-[11px] bg-forest/10 text-forest px-2.5 py-0.5 rounded-full font-medium">
                Paso 1: Organización
              </span>
            </div>
            <p className="font-sans text-xs text-stone mt-1">
              Sesión activa: <strong className="text-forest">{user?.email}</strong>
            </p>
          </div>

          <Link href="/admin/nuevo" className="w-full sm:w-auto">
            <Button size="md" className="w-full sm:w-auto shadow-sm py-2 sm:py-2.5 text-xs sm:text-sm">
              <span>+</span> Publicar Nuevo Evento
            </Button>
          </Link>
        </div>

        {/* Notificaciones de Telegram para el Super Admin */}
        <TelegramNotificationsToggle initialActivas={telegramActivas} />

        {/* 5 Métricas Clave de Salud Operativa y Conversión */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white/70 border border-stone-light/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-stone font-sans uppercase tracking-wider">Vigentes</p>
            <p className="font-serif text-xl sm:text-2xl text-forest font-bold mt-0.5">
              {eventosVigentes.length}
            </p>
            <p className="text-[10px] text-emerald-700 font-medium mt-0.5 truncate">
              🟢 {eventosHoy} hoy
            </p>
          </div>

          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white/70 border border-stone-light/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-stone font-sans uppercase tracking-wider">Destacados</p>
            <p className="font-serif text-xl sm:text-2xl text-terra font-bold mt-0.5">
              {destacadosActivos}
            </p>
            <p className="text-[10px] text-stone mt-0.5 truncate">⭐ Visibilidad</p>
          </div>

          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white/70 border border-stone-light/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-stone font-sans uppercase tracking-wider">Pausados</p>
            <p className="font-serif text-xl sm:text-2xl text-stone font-bold mt-0.5">
              {eventosPausados}
            </p>
            <p className="text-[10px] text-stone mt-0.5 truncate">⏸️ Pausados</p>
          </div>

          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-white/70 border border-stone-light/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-stone font-sans uppercase tracking-wider">Aliados</p>
            <p className="font-serif text-xl sm:text-2xl text-forest font-bold mt-0.5">
              {totalNegocios || 0}
            </p>
            <p className="text-[10px] text-stone mt-0.5 truncate">🏛️ Comercios</p>
          </div>

          <div className="col-span-2 sm:col-span-1 p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-emerald-50/70 border border-emerald-200/80 shadow-xs">
            <p className="text-[10px] sm:text-[11px] text-emerald-800 font-sans uppercase tracking-wider font-semibold">
              Clics WhatsApp
            </p>
            <p className="font-serif text-xl sm:text-2xl text-emerald-900 font-bold mt-0.5">
              {totalClicsGlobal}
            </p>
            <p className="text-[10px] text-emerald-700 font-medium mt-0.5 truncate">
              📲 Reservas iniciadas
            </p>
          </div>
        </div>

        {/* Lista de Eventos con Pestañas de Vigencia y Buscador */}
        <div className="bg-white/40 p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border border-stone-light/60 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg sm:text-xl text-forest font-semibold">
              Gestión de Eventos y Planes
            </h2>
            <span className="text-[11px] sm:text-xs text-stone font-sans">
              Histórico: <strong>{eventos.length}</strong>
            </span>
          </div>

          <Suspense fallback={<div className="p-8 text-center text-xs text-stone">Cargando eventos...</div>}>
            <AdminEventList
              eventos={eventos}
              negocios={rawNegocios || []}
              aliados={aliados}
              zonas={rawZonas || []}
              locale={locale}
            />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
