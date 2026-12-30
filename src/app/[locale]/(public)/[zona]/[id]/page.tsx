import { cache } from "react";
import Image from "next/image";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { getEventoById, getMenuEventoDeNegocio } from "@/lib/supabase/queries";
import { getCategoria, getCategoriaCTA, getZona, whatsappLink } from "@/constants";
import { esZonaEnPreview } from "@/lib/preview";
import {
  formatFecha,
  formatHora,
  formatPrecio,
  extraerRecurrencia,
  formatearDiasRecurrencia,
  limpiarDescripcionRecurrencia,
  getFechaYMDDesdeISO,
  getFechaYMDColombia,
  extraerGoogleReviewUrl,
} from "@/lib/utils";
import { esUuidValido } from "@/lib/utils/text";

import { getEventoTraducido, getEventoTraducidoAsync } from "@/lib/translations/eventosTraducciones";
import { formatApproxUsd, getTasaUsdCopAsync } from "@/lib/utils/trm";
import { Button } from "@/components/ui/Button";
import { ShareButton } from "@/components/events/ShareButton";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { WhatsAppBookingButton } from "@/components/events/WhatsAppBookingButton";
import { StayCalculator } from "@/components/events/StayCalculator";
import { resolverModoVisualizacion } from "@/lib/types";
import { GoogleRatingBadge } from "@/components/events/GoogleRatingBadge";
import { DetailBackButton } from "@/components/events/DetailBackButton";
import { DetailSlideWrapper } from "@/components/events/DetailSlideWrapper";
import { EventVideoPlayer } from "@/components/events/EventVideoPlayer";
import { ZonaPersistence } from "@/components/layout/ZonaPersistence";
import { EventHeroGallery } from "@/components/events/EventHeroGallery";
import { RestaurantMenuSection } from "@/components/events/RestaurantMenuSection";
import { SeccionTarifarioEvento } from "@/components/events/SeccionTarifarioEvento";
import { ExpedicionesEntryCard } from "@/components/events/ExpedicionesEntryCard";
import { CaracoliEntryCard } from "@/components/microsites/CaracoliEntryCard";
import type { TemaMenuId } from "@/components/menu/menuThemes";
import { SocialProofBadge } from "@/components/ui/SocialProofBadge";
import { getTarifarioPorId } from "@/data/tarifas";
import { SILOCIBE_FOTOS_MENU } from "@/data/menus/silocibeMenu";
import type { ZonaSlug } from "@/lib/types";
import type { Metadata } from "next";

interface EventoDetailPageProps {
  params: Promise<{ locale: string; zona: ZonaSlug; id: string }>;
}

// Revalidación cada 1 hora (3600s) en el Edge CDN de Vercel con purga on-demand al editar
export const revalidate = 3600;
export const dynamicParams = true;

const getCachedEventoById = cache(async (id: string, preview?: boolean) => {
  return getEventoById(id, preview ? { preview: true } : undefined);
});

export async function generateStaticParams() {
  try {
    const { getPublicSupabaseClient } = await import("@/lib/supabase/public");
    const supabase = getPublicSupabaseClient();
    let { data: eventos, error } = await supabase
      .from("eventos")
      .select("id, slug, zona_id, zonas(slug)")
      .eq("activo", true)
      .limit(150);

    if (error && error.code === "42703") {
      const fallback = await supabase
        .from("eventos")
        .select("id, zona_id, zonas(slug)")
        .eq("activo", true)
        .limit(150);
      eventos = fallback.data as any;
    }

    if (!eventos || eventos.length === 0) return [];

    return eventos
      .filter((ev: any) => {
        const slug =
          ev.zonas?.slug ||
          (ev.zona_id === "zona-mendihuaca" || ev.zona_id === "65c773d8-658a-492d-a759-b3292eb2d935"
            ? "mendihuaca"
            : ev.zona_id === "zona-tayrona" || ev.zona_id === "21c8930c-5e37-44a2-b129-fe5f0e6d8899"
            ? "tayrona"
            : "minca");
        const zona = getZona(slug);
        return Boolean(zona?.activa);
      })
      .map((ev: any) => {
        const slug =
          ev.zonas?.slug ||
          (ev.zona_id === "zona-mendihuaca" || ev.zona_id === "65c773d8-658a-492d-a759-b3292eb2d935"
            ? "mendihuaca"
            : ev.zona_id === "zona-tayrona" || ev.zona_id === "21c8930c-5e37-44a2-b129-fe5f0e6d8899"
            ? "tayrona"
            : "minca");
        return {
          zona: slug,
          id: ev.slug || ev.id,
        };
      });
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: EventoDetailPageProps): Promise<Metadata> {
  const { locale, zona: zonaSlug, id } = await params;
  const rawEvento = await getCachedEventoById(id);
  if (!rawEvento) return {};
  const evento = await getEventoTraducidoAsync(rawEvento, locale);

  const zona = getZona(zonaSlug);
  const nombreZona = zona?.nombre || "Minca";
  const descripcionLimpia = limpiarDescripcionRecurrencia(evento.descripcion) ||
    `${evento.titulo} en ${evento.negocio.nombre}, ${nombreZona}. Consulta horarios y reserva directa por WhatsApp.`;

  const rutaSegmento = rawEvento.slug || rawEvento.id;
  const canonicalUrl = `https://padonde.lat/${locale}/${zonaSlug}/${rutaSegmento}`;
  const title = `${evento.titulo} — ${evento.negocio.nombre} (${nombreZona})`;

  const absoluteImageUrl = evento.imagen_url
    ? evento.imagen_url.startsWith("http")
      ? evento.imagen_url
      : `https://padonde.lat${evento.imagen_url.startsWith("/") ? "" : "/"}${evento.imagen_url}`
    : "https://padonde.lat/og-banner-padonde.jpg?v=2";

  return {
    metadataBase: new URL("https://padonde.lat"),
    title,
    description: descripcionLimpia.slice(0, 160),
    alternates: {
      canonical: canonicalUrl,
      languages: {
        es: `https://padonde.lat/es/${zonaSlug}/${rutaSegmento}`,
        en: `https://padonde.lat/en/${zonaSlug}/${rutaSegmento}`,
        fr: `https://padonde.lat/fr/${zonaSlug}/${rutaSegmento}`,
        de: `https://padonde.lat/de/${zonaSlug}/${rutaSegmento}`,
      },
    },
    openGraph: {
      title,
      description: descripcionLimpia.slice(0, 160),
      url: canonicalUrl,
      type: "website",
      locale: locale === "en" ? "en_US" : locale === "fr" ? "fr_FR" : locale === "de" ? "de_DE" : "es_CO",
      images: [
        {
          url: absoluteImageUrl,
          width: 1200,
          height: 630,
          alt: evento.titulo,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: descripcionLimpia.slice(0, 160),
      images: [absoluteImageUrl],
    },
  };
}

export default async function EventoDetailPage({ params }: EventoDetailPageProps) {
  const { locale, zona: zonaSlug, id } = await params;
  const zona = getZona(zonaSlug);
  const preview = Boolean(zona && !zona.activa && esZonaEnPreview(zona.slug));
  if (!zona || (!zona.activa && !preview)) notFound();

  setRequestLocale(locale);

  const hoyYmd = getFechaYMDColombia();
  const esEventoVigenteHoy = (ev: {
    activo?: boolean | null;
    tipo?: string | null;
    descripcion?: string | null;
    fecha_inicio?: string | null;
    fecha_fin?: string | null;
    metadata_hospedaje?: any;
  }) => {
    if (ev.activo === false) return false;
    const esRecurrente = Boolean(
      ev.metadata_hospedaje?.horario?.es_recurrente ||
        extraerRecurrencia(ev.descripcion || "") ||
        ev.tipo === "hospedaje"
    );
    if (esRecurrente) return true;
    const fechaRef = ev.fecha_fin
      ? getFechaYMDDesdeISO(ev.fecha_fin)
      : ev.fecha_inicio
      ? getFechaYMDDesdeISO(ev.fecha_inicio)
      : null;
    return !fechaRef || fechaRef >= hoyYmd;
  };

  const [rawEvento, tasaUsdCop] = await Promise.all([
    getCachedEventoById(id, preview || undefined),
    getTasaUsdCopAsync(),
  ]);

  // Si el evento no existe/está inactivo o ya venció, redirigir al evento vigente del mismo aliado (protección de QR físicos)
  if (!preview && (!rawEvento || !esEventoVigenteHoy(rawEvento))) {
    const { getPublicSupabaseClient } = await import("@/lib/supabase/public");
    const publicSb = getPublicSupabaseClient();

    let negocioIdDestino = rawEvento?.negocio_id || null;
    if (!negocioIdDestino) {
      const filtroCol = esUuidValido(id) ? "id" : "slug";
      const { data: evInactivo } = await publicSb
        .from("eventos")
        .select("id, negocio_id")
        .eq(filtroCol, id)
        .maybeSingle();
      negocioIdDestino = evInactivo?.negocio_id || null;
      if (!evInactivo) notFound();
    }

    if (negocioIdDestino) {
      const { data: candidatos } = await publicSb
        .from("eventos")
        .select("id, slug, tipo, fecha_inicio, fecha_fin, descripcion, metadata_hospedaje, destacado, activo")
        .eq("negocio_id", negocioIdDestino)
        .eq("activo", true);

      const vigentes = (candidatos || []).filter((c: any) => c.id !== rawEvento?.id && c.id !== id && esEventoVigenteHoy(c));
      if (vigentes.length > 0) {
        vigentes.sort((a: any, b: any) => {
          const recA = Boolean(a.metadata_hospedaje?.horario?.es_recurrente || extraerRecurrencia(a.descripcion || "") || a.tipo === "hospedaje");
          const recB = Boolean(b.metadata_hospedaje?.horario?.es_recurrente || extraerRecurrencia(b.descripcion || "") || b.tipo === "hospedaje");
          if (recA !== recB) return recA ? -1 : 1;
          if (Boolean(a.destacado) !== Boolean(b.destacado)) return a.destacado ? -1 : 1;
          return new Date(a.fecha_inicio || 0).getTime() - new Date(b.fecha_inicio || 0).getTime();
        });
        redirect(`/${locale}/${zonaSlug}/${vigentes[0].slug || vigentes[0].id}`);
      }
      redirect(`/${locale}/${zonaSlug}`);
    }

    notFound();
  }

  if (!rawEvento) notFound();

  // Redirección permanente 301/308 si se accede por UUID antiguo y el registro ya tiene slug SEO
  if (!preview && rawEvento.slug && id !== rawEvento.slug) {
    permanentRedirect(`/${locale}/${zonaSlug}/${rawEvento.slug}`);
  }

  const evento = await getEventoTraducidoAsync(rawEvento, locale);

  const tDetail = await getTranslations("eventDetail");
  const tCat = await getTranslations("categories");
  const tPrice = await getTranslations("price");
  const tWa = await getTranslations("whatsapp");
  const tStay = await getTranslations("stayCalculator");

  const categoria = getCategoria(evento.tipo);
  const rec = extraerRecurrencia(evento.descripcion);
  const fecha = formatFecha(evento.fecha_inicio, locale);
  const hora = formatHora(evento.fecha_inicio);
  const ymdInicio = getFechaYMDDesdeISO(evento.fecha_inicio);
  const ymdFin = evento.fecha_fin ? getFechaYMDDesdeISO(evento.fecha_fin) : null;
  const esMultiDia = Boolean(ymdFin && ymdFin > ymdInicio && evento.fecha_fin);
  const esUltimoDia = Boolean(ymdFin && ymdFin === hoyYmd);
  const fechaFinTexto = evento.fecha_fin ? formatFecha(evento.fecha_fin, locale) : "";

  const precioDisplay =
    evento.precio === null || evento.precio === 0
      ? tPrice("consult")
      : formatPrecio(evento.precio, evento.precio_moneda);

  const tienePrecioNumerico = evento.precio !== null && evento.precio > 0;
  const esPrecioDesde =
    tienePrecioNumerico && (evento.metadata_hospedaje as any)?.precio_desde !== false;
  const monedaCodigo = evento.precio_moneda || "COP";
  const precioConMoneda = tienePrecioNumerico ? `${precioDisplay} ${monedaCodigo}` : precioDisplay;
  const desdeLabel =
    locale === "en" ? "From" : locale === "fr" ? "À partir de" : locale === "de" ? "Ab" : "Desde";

  const refCode = evento.id.slice(0, 5).toUpperCase();
  const ctaConfig = getCategoriaCTA(evento.tipo, locale);
  const plantillaMensaje = ctaConfig.mensajeTemplate || tWa("message", { titulo: evento.titulo });
  const waMensaje = `${plantillaMensaje.replace("{titulo}", evento.titulo)} [Ref #${refCode}]`;

  const waLink = whatsappLink(evento.negocio.whatsapp, waMensaje);

  const descripcionLimpia =
    limpiarDescripcionRecurrencia(evento.descripcion) ||
    `${evento.titulo} en ${evento.negocio.nombre}, ${zona.nombre}.`;

  // Reputación de Google: cascada segura (negocio aliado -> metadata_hospedaje evento)
  const googleReputacion =
    evento.negocio?.google_rating && evento.negocio?.google_maps_url
      ? {
          rating: Number(evento.negocio.google_rating),
          total_reviews: Number(evento.negocio.google_total_reviews || 0),
          maps_url: evento.negocio.google_maps_url,
        }
      : evento.metadata_hospedaje?.google_reputacion;

  // Extracción segura de coordenadas geográficas desde Google Maps URL (si existen)
  const mapsUrlForGeo = googleReputacion?.maps_url || evento.negocio?.google_maps_url || "";
  let geoCoordinates: { latitude: number; longitude: number } | null = null;
  const geoMatch =
    mapsUrlForGeo.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ||
    mapsUrlForGeo.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/) ||
    mapsUrlForGeo.match(/[?&]ll=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (geoMatch && geoMatch[1] && geoMatch[2]) {
    const lat = parseFloat(geoMatch[1]);
    const lng = parseFloat(geoMatch[2]);
    if (!isNaN(lat) && !isNaN(lng)) {
      geoCoordinates = { latitude: lat, longitude: lng };
    }
  }

  // Rango de precios para hospedajes
  let priceRangeLodging = "$$";
  if (evento.metadata_hospedaje?.habitaciones && evento.metadata_hospedaje.habitaciones.length > 0) {
    const preciosHab = evento.metadata_hospedaje.habitaciones
      .map((h) => h.precio_noche_cop)
      .filter((p) => typeof p === "number" && p > 0);
    if (preciosHab.length > 0) {
      const min = Math.min(...preciosHab);
      const max = Math.max(...preciosHab);
      priceRangeLodging = min === max ? `${min} COP` : `${min} - ${max} COP`;
    }
  } else if (evento.precio) {
    priceRangeLodging = `${evento.precio} COP`;
  }

  // Datos estructurados Schema.org para Google (LodgingBusiness / Restaurant / Event)
  const isHospedaje = evento.tipo === "hospedaje";
  const isRestaurante = evento.tipo === "comida";

  let structuredData: Record<string, any>;

  const rutaSegmento = evento.slug || evento.id;

  if (isHospedaje) {
    structuredData = {
      "@context": "https://schema.org",
      "@type": "LodgingBusiness",
      name: evento.negocio?.nombre || evento.titulo,
      description: descripcionLimpia,
      image: evento.imagen_url ? [evento.imagen_url] : [],
      url: `https://padonde.lat/${locale}/${zonaSlug}/${rutaSegmento}`,
      telephone: `+${evento.negocio.whatsapp.replace(/\D/g, "")}`,
      priceRange: priceRangeLodging,
      address: {
        "@type": "PostalAddress",
        addressLocality: zona.nombre,
        addressRegion: "Magdalena",
        addressCountry: "CO",
      },
      ...(geoCoordinates
        ? {
            geo: {
              "@type": "GeoCoordinates",
              latitude: geoCoordinates.latitude,
              longitude: geoCoordinates.longitude,
            },
          }
        : {}),
      ...(evento.metadata_hospedaje?.check_in_hora
        ? { checkinTime: evento.metadata_hospedaje.check_in_hora }
        : {}),
      ...(evento.metadata_hospedaje?.check_out_hora
        ? { checkoutTime: evento.metadata_hospedaje.check_out_hora }
        : {}),
      ...(googleReputacion?.rating
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: googleReputacion.rating,
              reviewCount: googleReputacion.total_reviews || 1,
            },
          }
        : {}),
    };
  } else if (isRestaurante) {
    structuredData = {
      "@context": "https://schema.org",
      "@type": "Restaurant",
      name: evento.negocio.nombre,
      description: descripcionLimpia,
      image: evento.imagen_url ? [evento.imagen_url] : [],
      url: `https://padonde.lat/${locale}/${zonaSlug}/${rutaSegmento}`,
      telephone: `+${evento.negocio.whatsapp.replace(/\D/g, "")}`,
      address: {
        "@type": "PostalAddress",
        addressLocality: zona.nombre,
        addressRegion: "Magdalena",
        addressCountry: "CO",
      },
      priceRange: evento.precio ? `${evento.precio} COP` : "$$",
      ...(evento.metadata_hospedaje?.menu_url || (evento.metadata_hospedaje?.menu_fotos && evento.metadata_hospedaje.menu_fotos.length > 0)
        ? { hasMenu: evento.metadata_hospedaje?.menu_url || `https://padonde.lat/${locale}/${zonaSlug}/${rutaSegmento}` }
        : {}),
      ...(googleReputacion?.rating
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: googleReputacion.rating,
              reviewCount: googleReputacion.total_reviews || 1,
            },
          }
        : {}),
      ...(geoCoordinates
        ? {
            geo: {
              "@type": "GeoCoordinates",
              latitude: geoCoordinates.latitude,
              longitude: geoCoordinates.longitude,
            },
          }
        : {}),
    };
  } else {
    structuredData = {
      "@context": "https://schema.org",
      "@type": "Event",
      name: evento.titulo,
      description: descripcionLimpia,
      startDate: evento.fecha_inicio,
      endDate: evento.fecha_fin || evento.fecha_inicio,
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      eventStatus: "https://schema.org/EventScheduled",
      image: evento.imagen_url ? [evento.imagen_url] : [],
      location: {
        "@type": "Place",
        name: evento.negocio.nombre,
        address: {
          "@type": "PostalAddress",
          addressLocality: zona.nombre,
          addressRegion: "Magdalena",
          addressCountry: "CO",
        },
        ...(geoCoordinates
          ? {
              geo: {
                "@type": "GeoCoordinates",
                latitude: geoCoordinates.latitude,
                longitude: geoCoordinates.longitude,
              },
            }
          : {}),
      },
      organizer: {
        "@type": "Organization",
        name: evento.negocio.nombre,
        url: `https://wa.me/${evento.negocio.whatsapp.replace(/\D/g, "")}`,
      },
      offers: {
        "@type": "Offer",
        price: evento.precio ?? 0,
        priceCurrency: evento.precio_moneda || "COP",
        url: `https://padonde.lat/${locale}/${zonaSlug}/${rutaSegmento}`,
        availability: "https://schema.org/InStock",
      },
      ...(evento.metadata_hospedaje?.menu_url ? { hasMenu: evento.metadata_hospedaje.menu_url } : {}),
    };
  }

  return (
    <DetailSlideWrapper zonaSlug={zonaSlug}>
      {/* Datos estructurados JSON-LD Schema.org para indexación estática inmediata */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* 1. Header flotante sobre la foto con botón atrás, selector de idioma y compartir */}
      <nav className="fixed top-0 left-0 right-0 z-40 px-4 py-3 bg-gradient-to-b from-black/40 via-black/10 to-transparent pointer-events-none">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2 pointer-events-auto">
          <DetailBackButton
            fallbackUrl={`/${locale}/${zonaSlug}`}
            ariaLabel={tDetail("back")}
            eventoId={evento.id}
          />

          <div className="flex items-center gap-2">
            <LanguageSwitcher className="bg-cream/90 backdrop-blur-md shadow-xs" />
            <ShareButton
              title={evento.titulo}
              text={`${evento.titulo} en ${evento.negocio.nombre} (${zona.nombre}) — PaDónde 🌿`}
              url={`https://padonde.lat/${locale}/${zonaSlug}/${rutaSegmento}`}
              zonaNombre={zona.nombre}
              variant="detail"
            />
          </div>
        </div>
      </nav>

      {/* 2. Hero Image / Gallery con aspect ratio generoso y scroll-snap nativo */}
      <EventHeroGallery
        imagenUrl={evento.imagen_url}
        titulo={evento.titulo}
        galeriaFotos={evento.metadata_hospedaje?.galeria_fotos}
        posicionPortada={
          evento.metadata_hospedaje?.posicion_portada ||
          (evento.metadata_hospedaje as any)?.posicionPortada
        }
        categoriaBadge={
          <div className="flex items-center gap-1.5 flex-wrap">
            {categoria ? (
              <span className="bg-white/20 backdrop-blur-md text-white text-xs font-sans font-medium px-3 py-1 rounded-full border border-white/20">
                {categoria.emoji} {tCat(evento.tipo)}
              </span>
            ) : null}
            {(evento.categorias || [])
              .filter((c) => c !== evento.tipo)
              .map((secCatKey) => {
                const secCat = getCategoria(secCatKey);
                if (!secCat) return null;
                return (
                  <span
                    key={secCatKey}
                    className="bg-black/30 backdrop-blur-md text-white/95 text-xs font-sans font-normal px-2.5 py-1 rounded-full border border-white/15"
                  >
                    {secCat.emoji} {tCat(secCatKey)}
                  </span>
                );
              })}
          </div>
        }
        destacadoBadge={
          evento.destacado ? (
            <span className="bg-terra text-white text-xs font-sans font-semibold px-3 py-1 rounded-full shadow-xs">
              ⭐ {tDetail("featured") || "Destacado"}
            </span>
          ) : null
        }
      />

      {/* 3. Contenedor principal de detalles */}
      <main className="max-w-lg mx-auto px-4 -mt-3 relative z-10">
        <div className="bg-cream rounded-t-3xl pt-6 space-y-6">
          {/* Título y Organizador */}
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl text-forest leading-tight tracking-tight">
              {evento.titulo}
            </h1>

            <SocialProofBadge
              locale={locale}
              realInteractions={(evento as any).clicsCount ?? (evento as any).realInteractions ?? 0}
              tipo={evento.tipo}
              categorias={evento.categorias}
              esRecurrente={Boolean(evento.es_recurrente ?? rec.esRecurrente)}
              fechaInicio={evento.fecha_inicio}
              fechaFin={evento.fecha_fin}
              createdAt={(evento as any).fecha_creacion || evento.created_at}
              className="mt-2 inline-flex items-center gap-1.5 text-xs text-stone-dark font-sans font-medium"
            />

            {/* Info del negocio / anfitrión */}
            <div className="mt-3 flex items-center justify-between p-3 rounded-2xl bg-stone-light/50 border border-stone-light">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-forest text-cream flex items-center justify-center font-serif text-lg font-bold">
                  {evento.negocio.nombre.charAt(0)}
                </div>
                <div>
                  <p className="text-xs text-stone uppercase tracking-wider font-semibold">
                    {tDetail("organizedBy")}
                  </p>
                  <p className="font-sans font-medium text-sm text-forest">
                    {evento.negocio.nombre}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                {googleReputacion && (
                  <GoogleRatingBadge reputacion={googleReputacion} />
                )}

                {evento.negocio.instagram?.replace(/^@/, "").trim() && (
                  <a
                    href={`https://instagram.com/${evento.negocio.instagram.replace(/^@/, "").trim()}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-terra hover:text-terra-dark font-medium underline underline-offset-2"
                  >
                    @{evento.negocio.instagram.replace(/^@/, "").trim()}
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Tarjetas de metadata rápida: Fecha, Hora y Precio */}
          <div className="grid grid-cols-2 gap-3">
            {evento.tipo === "hospedaje" ? (
              <div className="p-3.5 rounded-2xl bg-white/60 border border-stone-light/70 shadow-xs">
                <span className="text-base">🕒</span>
                <p className="text-xs text-stone mt-1">
                  {locale === "en" ? "Check-in / Out" : "Disponibilidad"}
                </p>
                <p className="font-sans font-semibold text-sm text-forest capitalize">
                  {evento.metadata_hospedaje?.check_in_hora
                    ? `In: ${evento.metadata_hospedaje.check_in_hora} · Out: ${evento.metadata_hospedaje.check_out_hora || "11:00"}`
                    : (locale === "en" ? "Daily check-in" : "Check-in diario")}
                </p>
                <p className="text-xs text-stone mt-0.5">
                  {locale === "en" ? "Year-round availability" : "Disponible todo el año"}
                </p>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-white/60 border border-stone-light/70 shadow-xs">
                <span className="text-base">{rec.esRecurrente ? "🔄" : "📅"}</span>
                <p className="text-xs text-stone mt-1">{tDetail("dateTime")}</p>
                <p className="font-sans font-semibold text-sm text-forest capitalize">
                  {rec.esRecurrente
                    ? formatearDiasRecurrencia(rec.dias, locale)
                    : esMultiDia
                    ? `${fecha} — ${fechaFinTexto}`
                    : fecha}
                </p>
                <p className="text-xs text-stone mt-0.5">
                  {rec.esRecurrente ? (
                    <>
                      {hora}
                      {evento.fecha_fin ? ` · ${tDetail("until")} ${fechaFinTexto}` : ""}
                    </>
                  ) : esMultiDia ? (
                    <>
                      {hora}
                      {esUltimoDia ? (
                        <span className="ml-1 text-terra font-semibold">
                          · {locale === "en" ? "Ends today!" : locale === "fr" ? "Se termine aujourd'hui !" : locale === "de" ? "Endet heute!" : "¡Finaliza hoy!"}
                        </span>
                      ) : (
                        ` · ${tDetail("until")} ${fechaFinTexto}`
                      )}
                    </>
                  ) : (
                    hora
                  )}
                </p>
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-white/60 border border-stone-light/70 shadow-xs">
              <span className="text-base">🏷️</span>
              <p className="text-xs text-stone mt-1">
                {tDetail("price")}
                {esPrecioDesde ? ` | ${desdeLabel}` : ""}
              </p>
              <p className="font-sans font-semibold text-base text-forest">
                {precioConMoneda}
              </p>
              {evento.precio !== null && evento.precio > 0 && (
                <p className="text-[10px] text-stone">
                  {evento.tipo === "hospedaje" ? (
                    <>
                      {locale === "en" ? "per night" : "por noche"}
                      {evento.precio_moneda !== "USD" && (
                        <span className="ml-1 text-stone/80">
                          · {formatApproxUsd(evento.precio, tasaUsdCop)}
                        </span>
                      )}
                    </>
                  ) : (
                    evento.precio_moneda !== "USD" && (
                      <span className="text-stone/85">
                        {formatApproxUsd(evento.precio, tasaUsdCop)}
                      </span>
                    )
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Menú Digital de Restaurante & Solicitud de Reseña Google */}
          {(await (async () => {
            const isPepeMojito =
              evento.id === "0274476c-aa64-42d9-9cbc-1e0a41940c2d" ||
              evento.negocio.nombre.toLowerCase().includes("pepe mojito");

            const isSilocibe =
              evento.id === "08e4bfe7-8b1c-45a0-9efb-9cb0932b8d09" ||
              (evento.negocio?.nombre || "").toLowerCase().includes("silocibe") ||
              (evento.titulo || "").toLowerCase().includes("silocibe");

            const meta = evento.metadata_hospedaje;
            const tieneMenuPropio =
              Boolean(meta?.menu_interactivo) ||
              (Array.isArray(meta?.menu_fotos) && meta.menu_fotos.length > 0) ||
              Boolean(meta?.menu_url);

            const menuHermano =
              !tieneMenuPropio && evento.negocio_id
                ? await getMenuEventoDeNegocio(evento.negocio_id)
                : null;

            const menuFotos =
              meta?.menu_fotos && meta.menu_fotos.length > 0
                ? meta.menu_fotos
                : menuHermano?.menuFotos && menuHermano.menuFotos.length > 0
                ? menuHermano.menuFotos
                : isSilocibe
                ? SILOCIBE_FOTOS_MENU
                : isPepeMojito
                ? ["/menus/menupepe1.webp", "/menus/menupepe2.webp"]
                : undefined;

            const menuUrl =
              meta?.menu_url ||
              menuHermano?.menuUrl ||
              (isSilocibe
                ? "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos/silocibe-menu-oficial-minca.pdf"
                : isPepeMojito
                ? "/menus/menupepe1.webp"
                : undefined);

            const isJungleJoe =
              evento.id === "6817d5de-d00a-4514-b505-fa2c10608749" ||
              (evento.negocio?.nombre || "").toLowerCase().includes("jungle joe") ||
              (evento.titulo || "").toLowerCase().includes("jungle joe");

            const googleReviewUrl =
              evento.negocio?.google_review_url ||
              meta?.google_review_url ||
              extraerGoogleReviewUrl(googleReputacion?.maps_url) ||
              (isSilocibe
                ? "https://search.google.com/local/writereview?placeid=ChIJKy680-Lx9I4Rk89-h79nh9s"
                : isPepeMojito
                ? "https://search.google.com/local/writereview?placeid=ChIJiQTfKLuV9I4R3E86eG2jG6w"
                : isJungleJoe
                ? "https://search.google.com/local/writereview?placeid=ChIJ6S1R3yvx9I4RZovuGgHEzBs"
                : undefined);

            const googleMapsUrl =
              googleReputacion?.maps_url ||
              (isSilocibe
                ? "https://www.google.com/maps/place/Silocibe+Bar/@11.1451904,-74.1192181,17z/data=!3m1!4b1!4m6!3m5!1s0x8ef4f1e2d3bc2e2b:0xdb8767bf877ecf93!8m2!3d11.1451904!4d-74.1192181!16s%2Fg%2F11t653sb35"
                : isPepeMojito
                ? "https://maps.google.com/?cid=12401671911910625244"
                : undefined);

            const isLazyCat =
              evento.negocio.nombre.toLowerCase().includes("lazy cat") ||
              evento.titulo.toLowerCase().includes("lazy cat");

            const tieneMenuInteractivo =
              Boolean(meta?.menu_interactivo) ||
              Boolean(menuHermano?.menuInteractivo) ||
              (meta?.menu_interactivo === undefined && (isSilocibe || isLazyCat));

            type MenuTemaAllowed = "fogon" | "sierra" | "caribe" | "oro" | "oceano_plata" | "velvet_crema" | "perla_seda" | "origen_mural" | "hacienda_caoba";
            const menuTema =
              (meta?.menu_tema as MenuTemaAllowed) ||
              ((meta?.menu_data as any)?.tema as MenuTemaAllowed) ||
              (menuHermano?.menuTema as MenuTemaAllowed) ||
              (isSilocibe ? "oro" : isLazyCat ? "fogon" : "fogon");

            const menuEventoIdDestino = meta?.menu_interactivo
              ? evento.id
              : menuHermano?.menuEventoId || evento.id;

            const luxuryMenuUrl = tieneMenuInteractivo
              ? `/${locale}/${zonaSlug}/menu-demo?eventoId=${menuEventoIdDestino}`
              : undefined;

            return (
              <RestaurantMenuSection
                businessName={evento.negocio.nombre}
                menuUrl={menuUrl}
                menuFotos={menuFotos}
                googleReviewUrl={googleReviewUrl}
                googleMapsUrl={googleMapsUrl}
                zonaNombre={zona.nombre}
                locale={locale}
                whatsappNumber={evento.negocio.whatsapp}
                luxuryMenuUrl={luxuryMenuUrl}
                menuTema={menuTema}
              />
            );
          })())}

          {/* Tarifario Oficial de Rutas y Excursiones (ej. Aventura 4X4, Minca VIP) */}
          {(() => {
            const tarifarioId =
              (evento.metadata_hospedaje as Record<string, any>)?.tarifario_id ||
              (evento.negocio?.nombre?.toLowerCase().includes("aventura 4x4") ||
               evento.titulo?.toLowerCase().includes("aventura 4x4")
                ? "transporte-aventura-4x4-minca"
                : evento.negocio?.nombre?.toLowerCase().includes("minca vip") ||
                  evento.titulo?.toLowerCase().includes("minca vip")
                ? "transporte-minca-vip"
                : undefined);
            const tarifario = tarifarioId ? getTarifarioPorId(tarifarioId) : null;
            if (!tarifario) return null;

            return (
              <SeccionTarifarioEvento
                tarifario={tarifario}
                zonaNombre={zona.nombre}
              />
            );
          })()}

          {/* Catálogo Interactivo de Expediciones & Tours (acceso dedicado con temas de autor) */}
          {evento.metadata_hospedaje?.expediciones_data && (
            <ExpedicionesEntryCard
              href={`/${locale}/${zona.slug}/expediciones?eventoId=${evento.id}`}
              businessName={evento.negocio?.nombre || evento.titulo}
              totalExpediciones={
                evento.metadata_hospedaje.expediciones_data.expediciones?.length || 0
              }
              locale={locale}
              tema={(evento.metadata_hospedaje?.menu_tema as TemaMenuId) || "sierra"}
            />
          )}

          {/* Micrositio Oficial Reserva Natural Caracolí */}
          {evento.negocio_id === "f983e7a9-844c-475f-bd78-86fc7d9a56e0" && (
            <CaracoliEntryCard
              href={`/${zona.slug}/caracoli`}
              locale={locale}
            />
          )}

          {/* Descripción detallada */}
          <section className="space-y-2">
            <h2 className="font-serif text-lg text-forest">
              {tDetail("about")}
            </h2>
            <div className="font-sans text-sm text-stone leading-relaxed whitespace-pre-line">
              {limpiarDescripcionRecurrencia(evento.descripcion) || tDetail("noDescription")}
            </div>
          </section>

          {/* Video / Reel de la Experiencia (Bajo demanda, cero consumo inicial) */}
          {evento.video_url && (
            <EventVideoPlayer
              videoUrl={evento.video_url}
              posterUrl={evento.imagen_url}
              title={evento.titulo}
            />
          )}

          {/* Módulo de Hospedaje: Habitaciones y Pre-cotizador reactivo */}
          {evento.tipo === "hospedaje" &&
            evento.metadata_hospedaje?.habitaciones &&
            evento.metadata_hospedaje.habitaciones.length > 0 && (
              <StayCalculator
                habitaciones={evento.metadata_hospedaje.habitaciones}
                hostalNombre={evento.negocio.nombre}
                whatsapp={evento.negocio.whatsapp}
                locale={locale}
                eventoId={evento.id}
                negocioId={evento.negocio_id}
                zonaSlug={zonaSlug}
                modoVisualizacion={resolverModoVisualizacion(
                  evento.metadata_hospedaje?.modo_visualizacion
                )}
                galeriaHabitaciones={evento.metadata_hospedaje?.galeria_habitaciones}
                tasaUsdCop={tasaUsdCop}
                labels={{
                  sectionTitle: tStay("sectionTitle"),
                  sectionSubtitle: tStay("sectionSubtitle"),
                  checkIn: tStay("checkIn"),
                  checkOut: tStay("checkOut"),
                  guests: tStay("guests"),
                  nights: tStay("nights"),
                  nightSingular: tStay("nightSingular"),
                  estimatedTotal: tStay("estimatedTotal"),
                  consultWhatsApp: tStay("consultWhatsApp"),
                  disclaimer: tStay("disclaimer"),
                  selectRoom: tStay("selectRoom"),
                  selectedRoom: tStay("selectedRoom"),
                  perNight: tStay("perNight"),
                  chooseRoomHint: tStay("chooseRoomHint"),
                }}
              />
            )}

          {/* Información de ayuda o tips para la zona */}
          <div className="p-4 rounded-2xl bg-stone-light/40 border border-stone-light/60 text-xs text-stone space-y-1">
            <p className="font-semibold text-forest flex items-center gap-1.5">
              <span>🌿</span> {tDetail("tipTitle")}:
            </p>
            <p>
              {tDetail("tipContent", { zona: zona.nombre })}
            </p>
          </div>
        </div>
      </main>

      {/* 4. Barra Fija Inferior (Sticky Bottom CTA con margen para barra gestual) */}
      <aside className="fixed bottom-0 left-0 right-0 z-40 bg-cream/95 backdrop-blur-md border-t border-stone-light pt-3 pb-6 sm:pb-3 px-4 shadow-lg">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] text-stone uppercase tracking-wider font-semibold">
              {tDetail("price")}
              {esPrecioDesde ? ` | ${desdeLabel}` : ""}
            </p>
            <p className="font-serif text-lg font-bold text-forest flex items-baseline flex-wrap gap-x-1.5">
              <span>{precioConMoneda}</span>
              {evento.precio !== null &&
                evento.precio > 0 &&
                evento.precio_moneda !== "USD" && (
                  <span className="text-[11px] font-sans font-normal text-stone whitespace-nowrap">
                    {formatApproxUsd(evento.precio, tasaUsdCop)}
                  </span>
                )}
            </p>
          </div>

          <WhatsAppBookingButton
            href={waLink}
            label={ctaConfig.label}
            icon={ctaConfig.icon}
            eventoId={rawEvento.id}
            eventoTitulo={rawEvento.titulo}
            negocioNombre={rawEvento.negocio.nombre}
            negocioId={rawEvento.negocio_id}
            precio={rawEvento.precio}
            tipoCategoria={evento.tipo || "evento"}
            seccionOrigen="detalle_evento"
            zonaSlug={zonaSlug}
          />
        </div>
      </aside>
      <ZonaPersistence zonaSlug={zonaSlug} />
    </DetailSlideWrapper>
  );
}
