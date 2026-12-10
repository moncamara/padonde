"use client";

import { useState, useEffect, useRef } from "react";
import { useTranslations, useLocale } from "next-intl";
import type { CategoriaServicioEsencial, ServicioEsencial } from "@/lib/types";
import { CarouselWrapper } from "@/components/ui/CarouselWrapper";
import { getServicioEsencialTraducido } from "@/lib/translations/serviciosTraducciones";
import { EventVideoPlayer } from "@/components/events/EventVideoPlayer";
import { ShareButton } from "@/components/events/ShareButton";
import {
  trackServicioEsencialWhatsAppClick,
} from "@/lib/analytics";
import { DrawerTarifarioTransporte } from "./DrawerTarifarioTransporte";
import { ServicioDetalleModal } from "./ServicioDetalleModal";
import { EmergenciasModal } from "@/components/services/EmergenciasModal";
import { EMERGENCIAS_TEXTOS, resolverLocaleEmergencias } from "@/data/emergencias";
import { getTarifarioPorId } from "@/data/tarifas";
import type { TarifarioTransporte } from "@/data/tarifas/types";
import { SocialProofBadge } from "@/components/ui/SocialProofBadge";
import { getServicioGoogleInfo } from "@/lib/utils";

interface ServiciosListProps {
  servicios: ServicioEsencial[];
  zonaNombre: string;
  zonaSlug?: string;
  categoriaActiva?: string;
  onCategoriaChange?: (categoria: string) => void;
}

const CATEGORIAS_CONFIG: Array<{
  id: "todas" | CategoriaServicioEsencial;
  emoji: string;
  labelKey: string;
}> = [
  { id: "todas", emoji: "✨", labelKey: "filterAll" },
  { id: "efectivo", emoji: "🏧", labelKey: "categories.efectivo" },
  { id: "transporte", emoji: "🛵", labelKey: "categories.transporte" },
  { id: "salud", emoji: "💊", labelKey: "categories.salud" },
  { id: "comercio", emoji: "🛍️", labelKey: "categories.comercio" },
  { id: "general", emoji: "ℹ️", labelKey: "categories.general" },
];

/**
 * Carrusel Táctil Ultraliviano para Fichas de Servicios
 * Utiliza CSS Scroll-Snap nativo sin librerías externas (0 dependencias)
 */
export function ServicePhotoCarousel({
  fotos,
  nombreComercial,
  videoUrl,
  posicionPortada = "50%",
  watchReelLabel = "Ver Reel",
  onPlayVideo,
}: {
  fotos: string[];
  nombreComercial: string;
  videoUrl?: string | null;
  posicionPortada?: string;
  watchReelLabel?: string;
  onPlayVideo?: () => void;
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, clientWidth } = scrollRef.current;
    if (clientWidth > 0) {
      const idx = Math.round(scrollLeft / clientWidth);
      setCurrentIndex(Math.min(Math.max(0, idx), fotos.length - 1));
    }
  };

  const scrollPrev = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: -scrollRef.current.clientWidth, behavior: "smooth" });
    }
  };

  const scrollNext = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: scrollRef.current.clientWidth, behavior: "smooth" });
    }
  };

  if (fotos.length === 0) {
    return (
      <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-forest/90 to-stone/80 flex items-center justify-center text-4xl">
        🌿
      </div>
    );
  }

  return (
    <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-stone-100 group select-none">
      {/* Contenedor Scroll-Snap Nativo */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex w-full h-full overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
        style={{
          WebkitOverflowScrolling: "touch",
        }}
      >
        {fotos.map((foto, idx) => (
          <div
            key={idx}
            className="w-full h-full shrink-0 snap-start relative overflow-hidden"
            style={{ scrollSnapAlign: "start" }}
          >
            <img
              src={foto}
              alt={`${nombreComercial} - Foto ${idx + 1}`}
              width={640}
              height={400}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              style={idx === 0 ? { objectPosition: `center ${posicionPortada || "50%"}` } : undefined}
              loading={idx === 0 ? "eager" : "lazy"}
              decoding="async"
            />
          </div>
        ))}
      </div>

      {/* Flechas circulares oscuras de navegación (idénticas a la galería de detalle de eventos) */}
      {fotos.length > 1 && (
        <>
          {currentIndex > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                scrollPrev();
              }}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/75 text-white backdrop-blur-md border border-white/20 flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-md"
              aria-label="Foto anterior"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}
          {currentIndex < fotos.length - 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                scrollNext();
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/75 text-white backdrop-blur-md border border-white/20 flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-md"
              aria-label="Siguiente foto"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </>
      )}

      {/* Botón flotante para reproducir Reel si tiene video */}
      {videoUrl && onPlayVideo && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none group-hover:bg-black/35 transition-colors z-10">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPlayVideo();
            }}
            className="pointer-events-auto px-4 py-2 rounded-full bg-forest/90 hover:bg-forest text-cream text-xs font-semibold flex items-center gap-2 shadow-lg backdrop-blur-sm cursor-pointer active:scale-95 transition-all"
          >
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>🎬 {watchReelLabel}</span>
          </button>
        </div>
      )}

      {/* Indicadores y Contador superpuestos (sin restar altura a la tarjeta) */}
      {fotos.length > 1 && (
        <>
          {/* Indicadores Dots tenues centrados */}
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded-full bg-black/30 backdrop-blur-xs pointer-events-none z-10">
            {fotos.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  currentIndex === i ? "w-3 bg-white" : "w-1.5 bg-white/50"
                }`}
              />
            ))}
          </div>

          {/* Badge translúcido con conteo (ej. 📷 1/3) en la esquina inferior derecha */}
          <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-white text-[10px] font-sans font-medium pointer-events-none z-10 flex items-center gap-1">
            <span>📷</span>
            <span>
              {currentIndex + 1}/{fotos.length}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

export function ServiciosList({
  servicios,
  zonaNombre,
  zonaSlug,
  categoriaActiva: categoriaExterna,
  onCategoriaChange,
}: ServiciosListProps) {
  const t = useTranslations("essentialServices");
  const locale = useLocale();
  const [categoriaInterna, setCategoriaInterna] = useState<string>(categoriaExterna || "todas");
  const categoriaActiva = categoriaExterna !== undefined ? categoriaExterna : categoriaInterna;
  const setCategoriaActiva = (cat: string) => {
    setCategoriaInterna(cat);
    onCategoriaChange?.(cat);
  };
  const [videoActivoId, setVideoActivoId] = useState<string | null>(null);
  const [servicioDetalle, setServicioDetalle] = useState<{
    servicio: ServicioEsencial;
    tarifario: TarifarioTransporte | null;
  } | null>(null);
  const [emergenciasAbierto, setEmergenciasAbierto] = useState(false);
  const txtEmergencias = EMERGENCIAS_TEXTOS[resolverLocaleEmergencias(locale)];
  const [tarifarioActivo, setTarifarioActivo] = useState<TarifarioTransporte | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const wasOpen = sessionStorage.getItem("padonde_tarifario_open");
        const savedId = sessionStorage.getItem("padonde_tarifario_id");
        if (wasOpen === "true") {
          return getTarifarioPorId(savedId || "transporte-aventura-4x4-minca");
        }
      } catch {}
    }
    return null;
  });

  useEffect(() => {
    try {
      const wasOpen = sessionStorage.getItem("padonde_tarifario_open");
      const savedId = sessionStorage.getItem("padonde_tarifario_id");
      if (wasOpen === "true" && !tarifarioActivo) {
        setTarifarioActivo(getTarifarioPorId(savedId || "transporte-aventura-4x4-minca"));
      }
    } catch {}
  }, []);

  const serviciosActivos = servicios.filter((s) => s.activo);

  const esAliadoDestacado = (s: ServicioEsencial) => {
    const meta = s.metadata_comercial as Record<string, any> | undefined;
    return Boolean(
      s.destacado_patrocinado ||
        (s as any).destacado ||
        meta?.destacado ||
        meta?.tipo_acuerdo === "pago"
    );
  };

  const serviciosFiltrados = serviciosActivos
    .filter((s) => {
      if (categoriaActiva === "todas") return true;
      return s.categoria === categoriaActiva;
    })
    .sort((a, b) => {
      const destA = esAliadoDestacado(a) ? 1 : 0;
      const destB = esAliadoDestacado(b) ? 1 : 0;
      return destB - destA;
    });

  return (
    <div className="space-y-6">
      {/* Subtítulo explicativo */}
      <div className="text-center space-y-1">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-forest">
          {t("tabServicios")}
        </h2>
        <p className="font-sans text-xs text-stone max-w-sm mx-auto">
          {t("servicesSubtitle")} {zonaNombre}
        </p>
      </div>

      {/* Tarjeta destacada: Emergencias y Embajadas / Consulados */}
      <button
        type="button"
        onClick={() => setEmergenciasAbierto(true)}
        className="w-full text-left p-4 rounded-3xl bg-gradient-to-r from-red-50 via-white to-amber-50/60 border border-red-200/80 hover:border-red-300 shadow-xs hover:shadow-sm transition-all flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99]"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-10 h-10 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center text-xl shrink-0">
            🚨
          </span>
          <div className="min-w-0">
            <p className="font-serif text-sm sm:text-base font-bold text-forest leading-snug">
              {txtEmergencias.cardTitle}
            </p>
            <p className="font-sans text-xs text-stone mt-0.5 leading-snug">
              {txtEmergencias.cardSubtitle}
            </p>
            <span className="inline-block text-[11px] font-sans font-bold text-red-700 mt-1.5">
              {txtEmergencias.cardCta}
            </span>
          </div>
        </div>
      </button>

      {/* Carrusel horizontal de categorías de servicios con flechas semitransparentes */}
      <CarouselWrapper
        containerClassName="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 px-1"
        ariaLabel="categorías de servicios"
        step={200}
      >
        {CATEGORIAS_CONFIG.map(({ id, emoji, labelKey }) => {
          const isSelected = categoriaActiva === id;
          const label =
            id === "todas"
              ? t("filterAll")
              : t(`categories.${id as CategoriaServicioEsencial}`);

          return (
            <button
              key={id}
              onClick={() => setCategoriaActiva(id)}
              className={[
                "shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-sans transition-all duration-150 cursor-pointer shadow-2xs active:scale-95",
                isSelected
                  ? "bg-forest text-cream font-semibold shadow-xs"
                  : "bg-white/80 border border-stone-light/70 text-stone hover:text-forest hover:bg-white",
              ].join(" ")}
            >
              <span className="text-sm">{emoji}</span>
              <span className="tracking-tight whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </CarouselWrapper>

      {/* Lista de Tarjetas de Servicios */}
      {serviciosFiltrados.length === 0 ? (
        <div className="text-center py-14 px-4 rounded-3xl bg-white/40 border border-stone-light/60 text-stone">
          <p className="text-3xl mb-2">🌿</p>
          <p className="font-serif text-base text-forest font-semibold">
            {t("empty")}
          </p>
          <button
            onClick={() => setCategoriaActiva("todas")}
            className="mt-4 px-4 py-2 rounded-full bg-forest text-cream text-xs font-semibold cursor-pointer active:scale-95"
          >
            {t("filterAll")}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {serviciosFiltrados.map((rawServicio) => {
            const servicio = getServicioEsencialTraducido(rawServicio, locale);
            const lang = (locale || "es").toLowerCase().slice(0, 2);
            const uiCopy =
              lang === "en"
                ? {
                    openToday: "Open today",
                    officialSpot: "Official Spot",
                    officialRates: "Official Rates",
                    viewDetails: "View details ➔",
                  }
                : lang === "fr"
                ? {
                    openToday: "Ouvert aujourd'hui",
                    officialSpot: "Point Officiel",
                    officialRates: "Tarifs Officiels",
                    viewDetails: "Voir les détails ➔",
                  }
                : lang === "de"
                ? {
                    openToday: "Heute geöffnet",
                    officialSpot: "Offizieller Punkt",
                    officialRates: "Offizielle Preise",
                    viewDetails: "Details ansehen ➔",
                  }
                : {
                    openToday: "Abierto hoy",
                    officialSpot: "Punto Oficial",
                    officialRates: "Tarifario Oficial",
                    viewDetails: "Ver detalles ➔",
                  };

            const cleanPhone = (servicio.whatsapp || "").replace(/\D/g, "");
            const hasTranslatedWaMsg = Boolean(
              lang !== "es" &&
                ((rawServicio as any)?.traducciones?.[lang]?.mensaje_whatsapp_default ||
                  (rawServicio.metadata_comercial as any)?.traducciones?.[lang]
                    ?.mensaje_whatsapp_default)
            );
            const defaultMsg =
              lang === "es" || hasTranslatedWaMsg
                ? servicio.mensaje_whatsapp_default ||
                  t("defaultWhatsAppMessage", { zona: zonaNombre })
                : `${t("defaultWhatsAppMessage", { zona: zonaNombre })} (${servicio.nombre_comercial})`;
            const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(defaultMsg)}`;

            // Extracción normalizada y limpia del array de fotos
            const fotos: string[] = (
              servicio.fotos ||
              servicio.metadata_comercial?.fotos ||
              servicio.metadata_comercial?.imagenes ||
              (servicio.imagen_lugar_url ? [servicio.imagen_lugar_url] : null) ||
              (servicio.imagen_url ? [servicio.imagen_url] : []) ||
              []
            ).filter(Boolean);

            const videoUrl = servicio.metadata_comercial?.video_url || null;
            const tieneMedia = Boolean(fotos.length > 0 || videoUrl);

            const origin =
              typeof window !== "undefined"
                ? window.location.origin
                : "https://padonde.lat";
            const cardUrl = `${origin}/${locale}/${zonaSlug || "minca"}?tab=servicios#servicio-${servicio.id}`;
            const shareTitle = `${servicio.nombre_comercial} - PaDónde`;
            const shareText = `${servicio.nombre_comercial} (${t(`categories.${servicio.categoria}`)}): ${servicio.subtitulo || ""} en ${zonaNombre}. Consúltalo en PaDónde:`;

            const rawTarifarioId =
              (servicio.metadata_comercial as Record<string, any>)?.tarifario_id ||
              servicio.id;
            const tarifarioId =
              rawTarifarioId === "transporte-aventura-4x4-minca" ||
              servicio.nombre_comercial?.toLowerCase().includes("aventura 4x4")
                ? "transporte-aventura-4x4-minca"
                : rawTarifarioId === "transporte-minca-vip" ||
                  servicio.nombre_comercial?.toLowerCase().includes("minca vip")
                ? "transporte-minca-vip"
                : rawTarifarioId === "transporte-motominca" ||
                  servicio.nombre_comercial?.toLowerCase().includes("motominca")
                ? "transporte-motominca"
                : rawTarifarioId;
            const tarifario = getTarifarioPorId(tarifarioId);

            const destacado = esAliadoDestacado(rawServicio);
            const googleInfo = getServicioGoogleInfo(rawServicio);

            return (
              <article
                key={servicio.id}
                id={`servicio-${servicio.id}`}
                onClick={() => setServicioDetalle({ servicio: rawServicio, tarifario: tarifario ?? null })}
                className="group relative isolate w-full h-auto rounded-3xl overflow-hidden bg-white border border-stone-light/80 shadow-xs hover:shadow-md hover:border-stone/60 transition-all duration-300 flex flex-col cursor-pointer scroll-mt-24 target:ring-2 target:ring-terra target:border-terra/60"
              >
                {/* 1. Bloque Multimedia Superior 1:1 con EventCard.tsx (Solo imagen portada en listado; slider en detalle) */}
                <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-stone-100">
                  {fotos[0] ? (
                    <img
                      src={fotos[0]}
                      alt={servicio.nombre_comercial}
                      width={640}
                      height={400}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                      style={{
                        objectPosition: `center ${
                          servicio.metadata_comercial?.posicion_portada ||
                          (servicio.metadata_comercial as any)?.posicionPortada ||
                          "50%"
                        }`,
                      }}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-forest/90 to-stone/80 flex items-center justify-center text-4xl">
                      🌿
                    </div>
                  )}

                  {/* Badges superiores flotantes idénticos a EventCard.tsx */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-20 gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="bg-black/50 backdrop-blur-md text-white text-xs font-sans font-medium px-3 py-1 rounded-full border border-white/20 shadow-xs">
                        {t(`categories.${servicio.categoria}`)}
                      </span>

                      {videoUrl && (
                        <span className="bg-black/60 backdrop-blur-md text-amber-300 text-xs font-sans font-semibold px-2.5 py-1 rounded-full border border-amber-400/40 shadow-xs flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                          🎬 Reel
                        </span>
                      )}

                      {tarifario && (
                        <span className="bg-amber-400 text-amber-950 text-xs font-sans font-bold px-2.5 py-1 rounded-full border border-amber-300 shadow-xs flex items-center gap-1">
                          📋 {uiCopy.officialRates}
                        </span>
                      )}
                    </div>

                    {destacado && (
                      <span className="bg-terra text-white text-xs font-sans font-semibold px-3 py-1 rounded-full shadow-xs shrink-0">
                        ⭐ {uiCopy.officialSpot}
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. Portada Compacta (p-4 sm:p-5 idéntico a EventCard.tsx) */}
                <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 space-y-3 bg-white">
                  <div className="space-y-1.5">
                    {/* Línea superior: estado Abierto hoy + horario + compartir */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-stone text-xs font-sans font-medium tracking-wide flex items-center gap-1.5 flex-wrap min-w-0">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                        <span className="text-forest font-semibold">{uiCopy.openToday}</span>
                        <span>·</span>
                        <span className="text-stone truncate">{servicio.horario_apertura}</span>
                        {googleInfo.rating !== null && googleInfo.rating > 0 && (
                          <>
                            <span>·</span>
                            {googleInfo.mapsUrl ? (
                              <a
                                href={googleInfo.mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-0.5 text-amber-700 font-semibold bg-amber-50 hover:bg-amber-100 px-1.5 py-0.5 rounded-md border border-amber-200/80 text-[11px] transition-colors"
                              >
                                <span>★</span>
                                <span>{googleInfo.rating.toFixed(1)}</span>
                                {googleInfo.reviewsCount > 0 && (
                                  <span className="text-stone font-normal text-[10px]">
                                    ({googleInfo.reviewsCount})
                                  </span>
                                )}
                              </a>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200/80 text-[11px]">
                                <span>★</span>
                                <span>{googleInfo.rating.toFixed(1)}</span>
                                {googleInfo.reviewsCount > 0 && (
                                  <span className="text-stone font-normal text-[10px]">
                                    ({googleInfo.reviewsCount})
                                  </span>
                                )}
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ShareButton
                          title={shareTitle}
                          text={shareText}
                          url={cardUrl}
                          zonaNombre={zonaNombre}
                          variant="icon"
                          className="!w-8 !h-8 bg-stone-light/30 hover:bg-stone-light/70 text-forest"
                        />
                      </div>
                    </div>

                    {/* Título en tipografía serif + Subtítulo corto (2 líneas máx.) */}
                    <h3 className="font-serif text-forest text-lg sm:text-xl font-bold leading-snug tracking-tight group-hover:text-terra transition-colors">
                      {servicio.nombre_comercial}
                    </h3>

                    {servicio.subtitulo && (
                      <p className="font-sans text-xs sm:text-sm text-stone leading-relaxed line-clamp-2">
                        {servicio.subtitulo}
                      </p>
                    )}

                    <SocialProofBadge
                      locale={locale}
                      serviceId={servicio.id}
                      destacado={destacado}
                      realInteractions={(servicio as any).clicsCount ?? (servicio as any).realInteractions ?? 0}
                      tipo="servicio"
                      createdAt={(servicio as any).fecha_creacion || servicio.created_at}
                      className="text-[11px] sm:text-xs text-stone/85 font-sans flex items-center gap-1.5"
                    />
                  </div>

                  {/* 3. Pie compacto: WhatsApp directo + Ver detalles ➔ */}
                  <div className="pt-2.5 border-t border-stone-light/60 flex items-center justify-between gap-2.5">
                    {servicio.boton_whatsapp_activo !== false ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          trackServicioEsencialWhatsAppClick({
                            servicioId: rawServicio.id,
                            nombreComercial: rawServicio.nombre_comercial,
                            categoria: rawServicio.categoria,
                            zonaNombre,
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-2xl bg-forest hover:bg-forest/90 text-cream font-sans text-xs font-semibold shadow-xs active:scale-[0.98] transition-all"
                      >
                        <span>💬</span>
                        <span>WhatsApp</span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-stone-light/25 text-stone font-sans text-[11px] font-medium">
                        <span>🏪</span>
                        <span>{t("inPersonOnly")}</span>
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 text-xs font-sans font-bold text-forest group-hover:text-terra transition-colors shrink-0">
                      <span>{uiCopy.viewDetails}</span>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Vista de Detalle completa al hacer clic en cualquier tarjeta */}
      <ServicioDetalleModal
        servicio={servicioDetalle?.servicio ?? null}
        tarifario={servicioDetalle?.tarifario ?? null}
        zonaNombre={zonaNombre}
        zonaSlug={zonaSlug}
        onOpenTarifario={(t) => {
          try {
            sessionStorage.setItem("padonde_tarifario_open", "true");
            sessionStorage.setItem("padonde_tarifario_id", t.id);
          } catch {}
          setTarifarioActivo(t);
        }}
        onClose={() => setServicioDetalle(null)}
      />

      {/* Drawer / Modal de Tarifario de Transporte */}
      {tarifarioActivo && (
        <DrawerTarifarioTransporte
          tarifario={tarifarioActivo}
          isOpen={Boolean(tarifarioActivo)}
          onClose={() => {
            try {
              sessionStorage.removeItem("padonde_tarifario_open");
              sessionStorage.removeItem("padonde_tarifario_id");
            } catch {}
            setTarifarioActivo(null);
          }}
          zonaNombre={zonaNombre}
        />
      )}

      <EmergenciasModal
        isOpen={emergenciasAbierto}
        onClose={() => setEmergenciasAbierto(false)}
      />
    </div>
  );
}
