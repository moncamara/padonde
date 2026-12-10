"use client";

import { useEffect, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import type { ServicioEsencial } from "@/lib/types";
import type { TarifarioTransporte } from "@/data/tarifas/types";
import { getServicioEsencialTraducido } from "@/lib/translations/serviciosTraducciones";
import { EventVideoPlayer } from "@/components/events/EventVideoPlayer";
import { ShareButton } from "@/components/events/ShareButton";
import { SocialProofBadge } from "@/components/ui/SocialProofBadge";
import {
  trackServicioEsencialWhatsAppClick,
  trackServicioEsencialMapsClick,
} from "@/lib/analytics";
import { ServicePhotoCarousel } from "./ServiciosList";
import { getServicioGoogleInfo } from "@/lib/utils";

interface ServicioDetalleModalProps {
  servicio: ServicioEsencial | null;
  zonaNombre: string;
  zonaSlug?: string;
  tarifario?: TarifarioTransporte | null;
  onOpenTarifario?: (tarifario: TarifarioTransporte) => void;
  onClose: () => void;
}

type ModalLocale = "es" | "en" | "fr" | "de";

const MODAL_LOCALES: Array<{ code: ModalLocale; label: string }> = [
  { code: "es", label: "ES" },
  { code: "en", label: "EN" },
  { code: "fr", label: "FR" },
  { code: "de", label: "DE" },
];

function normalizeModalLocale(v: string): ModalLocale {
  const short = (v || "es").toLowerCase().slice(0, 2);
  if (short === "en" || short === "fr" || short === "de") return short;
  return "es";
}

const CATEGORY_LABELS: Record<ModalLocale, Record<string, string>> = {
  es: {
    efectivo: "Efectivo & Cambios",
    transporte: "Motos & Transporte",
    salud: "Salud & Farmacia",
    comercio: "Comercio & Víveres",
    general: "Info Útil",
  },
  en: {
    efectivo: "Cash & Exchange",
    transporte: "Transport & Rides",
    salud: "Health & Pharmacy",
    comercio: "Shops & Groceries",
    general: "Useful Info",
  },
  fr: {
    efectivo: "Espèces & Change",
    transporte: "Transport & Trajets",
    salud: "Santé & Pharmacie",
    comercio: "Commerces & Épicerie",
    general: "Infos Utiles",
  },
  de: {
    efectivo: "Bargeld & Wechsel",
    transporte: "Transport & Fahrten",
    salud: "Gesundheit & Apotheke",
    comercio: "Geschäfte & Einkauf",
    general: "Nützliche Infos",
  },
};

export function ServicioDetalleModal({
  servicio,
  zonaNombre,
  zonaSlug,
  tarifario,
  onOpenTarifario,
  onClose,
}: ServicioDetalleModalProps) {
  const t = useTranslations("essentialServices");
  const locale = useLocale();
  const [selectedLocale, setSelectedLocale] = useState<ModalLocale>(() =>
    normalizeModalLocale(locale)
  );
  const [mostrarVideo, setMostrarVideo] = useState(false);

  useEffect(() => {
    setSelectedLocale(normalizeModalLocale(locale));
    setMostrarVideo(false);
  }, [locale, servicio?.id]);

  useEffect(() => {
    if (!servicio) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [servicio, onClose]);

  if (!servicio) return null;

  const trad = getServicioEsencialTraducido(servicio, selectedLocale);
  const lang = selectedLocale;
  const uiCopy =
    lang === "en"
      ? {
          openToday: "Open today",
          availableServices: "AVAILABLE SERVICES:",
          inquireWhatsApp: "Inquire via WhatsApp",
          directions: "Directions",
          officialRates: "Official Rates",
          officialSpot: "Official Spot",
          watchReel: "Watch Reel",
          closeVideo: "Close",
          inPersonOnly: "In-person service only",
          rateOnGoogle: "⭐ Rate on Google",
          defaultWa: `Hi! I saw your service on PaDónde (${zonaNombre}) and would like more information.`,
        }
      : lang === "fr"
      ? {
          openToday: "Ouvert aujourd'hui",
          availableServices: "SERVICES DISPONIBLES :",
          inquireWhatsApp: "Contacter sur WhatsApp",
          directions: "Itinéraire",
          officialRates: "Tarifs Officiels",
          officialSpot: "Point Officiel",
          watchReel: "Voir le Reel",
          closeVideo: "Fermer",
          inPersonOnly: "Service sur place uniquement",
          rateOnGoogle: "⭐ Noter sur Google",
          defaultWa: `Bonjour ! J'ai vu votre service sur PaDónde (${zonaNombre}) et je souhaite plus d'informations.`,
        }
      : lang === "de"
      ? {
          openToday: "Heute geöffnet",
          availableServices: "VERFÜGBARE LEISTUNGEN:",
          inquireWhatsApp: "Per WhatsApp anfragen",
          directions: "Route",
          officialRates: "Offizielle Preise",
          officialSpot: "Offizieller Punkt",
          watchReel: "Reel ansehen",
          closeVideo: "Schließen",
          inPersonOnly: "Nur vor Ort verfügbar",
          rateOnGoogle: "⭐ Auf Google bewerten",
          defaultWa: `Hallo! Ich habe Ihren Service auf PaDónde (${zonaNombre}) gesehen und hätte gerne mehr Informationen.`,
        }
      : {
          openToday: "Abierto hoy",
          availableServices: "SERVICIOS DISPONIBLES:",
          inquireWhatsApp: "Consultar por WhatsApp",
          directions: "Cómo llegar",
          officialRates: "Tarifario Oficial",
          officialSpot: "Punto Oficial",
          watchReel: "Ver Reel",
          closeVideo: "Cerrar",
          inPersonOnly: "Atención únicamente presencial",
          rateOnGoogle: "⭐ Calificar en Google",
          defaultWa: t("defaultWhatsAppMessage", { zona: zonaNombre }),
        };

  const categoryLabel =
    CATEGORY_LABELS[lang]?.[trad.categoria] || t(`categories.${trad.categoria}`);

  const cleanPhone = (trad.whatsapp || "").replace(/\D/g, "");
  const hasTranslatedWaMsg = Boolean(
    lang !== "es" &&
      ((servicio as any)?.traducciones?.[lang]?.mensaje_whatsapp_default ||
        (servicio.metadata_comercial as any)?.traducciones?.[lang]
          ?.mensaje_whatsapp_default)
  );
  const defaultMsg =
    lang === "es" || hasTranslatedWaMsg
      ? trad.mensaje_whatsapp_default || uiCopy.defaultWa
      : `${uiCopy.defaultWa} (${trad.nombre_comercial})`;
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(defaultMsg)}`;

  const fotos: string[] = (
    trad.fotos ||
    trad.metadata_comercial?.fotos ||
    trad.metadata_comercial?.imagenes ||
    (trad.imagen_lugar_url ? [trad.imagen_lugar_url] : null) ||
    (trad.imagen_url ? [trad.imagen_url] : []) ||
    []
  ).filter(Boolean);

  const videoUrl = trad.metadata_comercial?.video_url || null;
  const meta = trad.metadata_comercial as Record<string, any> | undefined;
  const destacado = Boolean(
    trad.destacado_patrocinado ||
      (trad as any).destacado ||
      meta?.destacado ||
      trad.tipo_acuerdo === "pago_mensual" ||
      meta?.tipo_acuerdo === "pago"
  );

  const descripcionCompleta: string =
    (trad as any).descripcion ||
    meta?.descripcion ||
    "";

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://padonde.lat";
  const cardUrl = `${origin}/${locale}/${zonaSlug || "minca"}?tab=servicios#servicio-${trad.id}`;
  const shareTitle = `${trad.nombre_comercial} - PaDónde`;
  const shareText = `${trad.nombre_comercial} (${t(`categories.${trad.categoria}`)}): ${trad.subtitulo || ""} en ${zonaNombre}. Consúltalo en PaDónde:`;
  const googleInfo = getServicioGoogleInfo(servicio);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={trad.nombre_comercial}
    >
      <div
        className="bg-cream rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-stone-light/70"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera multimedia en grande + botones flotantes */}
        <div className="relative w-full shrink-0 bg-stone-100">
          {mostrarVideo && videoUrl ? (
            <div className="p-3.5 bg-white space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold text-terra flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-terra animate-pulse" />
                  🎬 Reel de {trad.nombre_comercial}
                </span>
                <button
                  type="button"
                  onClick={() => setMostrarVideo(false)}
                  className="text-stone hover:text-forest text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-light/40 hover:bg-stone-light cursor-pointer transition-colors"
                >
                  ✕ {uiCopy.closeVideo}
                </button>
              </div>
              <EventVideoPlayer
                videoUrl={videoUrl}
                posterUrl={fotos[0] || null}
                title={trad.nombre_comercial}
              />
            </div>
          ) : (
            <>
              <ServicePhotoCarousel
                fotos={fotos}
                nombreComercial={trad.nombre_comercial}
                videoUrl={videoUrl}
                posicionPortada={
                  meta?.posicion_portada || meta?.posicionPortada || "50%"
                }
                watchReelLabel={uiCopy.watchReel}
                onPlayVideo={() => setMostrarVideo(true)}
              />

              {/* Controles superiores flotantes (Categoría/Oficial + Compartir/Cerrar) */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none z-20">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="bg-black/50 backdrop-blur-md text-white text-xs font-sans font-medium px-3 py-1 rounded-full border border-white/20 shadow-xs">
                    {categoryLabel}
                  </span>
                  {destacado && (
                    <span className="bg-terra text-white text-xs font-sans font-semibold px-3 py-1 rounded-full shadow-xs">
                      ⭐ {uiCopy.officialSpot}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pointer-events-auto">
                  <ShareButton
                    title={shareTitle}
                    text={shareText}
                    url={cardUrl}
                    zonaNombre={zonaNombre}
                    variant="icon"
                    className="!w-9 !h-9 bg-black/50 hover:bg-black/75 text-white border-white/20 backdrop-blur-md"
                  />
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Cerrar detalle"
                    className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-md border border-white/20 flex items-center justify-center text-sm font-bold cursor-pointer shadow-md transition-colors"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Contenido completo scrollable */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1 bg-cream">
          {/* Selector de idioma instantáneo (0 ms, sin navegación ni loading) */}
          <div className="flex items-center justify-end">
            <div className="inline-flex items-center gap-1 bg-white border border-stone-light/80 rounded-full p-0.5 shadow-2xs">
              {MODAL_LOCALES.map((item) => {
                const active = selectedLocale === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setSelectedLocale(item.code)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-sans font-bold transition-all cursor-pointer ${
                      active
                        ? "bg-forest text-white shadow-2xs"
                        : "text-stone hover:text-forest"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Título, logo y subtítulo */}
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0 flex-1">
              <h2 className="font-serif text-2xl font-bold text-forest leading-tight">
                {trad.nombre_comercial}
              </h2>
              {trad.subtitulo && (
                <p className="font-sans text-sm text-stone-dark leading-relaxed">
                  {trad.subtitulo}
                </p>
              )}
              <div className="flex items-center flex-wrap gap-2 pt-0.5">
                {googleInfo.rating !== null && googleInfo.rating > 0 && (
                  googleInfo.mapsUrl || googleInfo.reviewUrl ? (
                    <a
                      href={(googleInfo.mapsUrl || googleInfo.reviewUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-amber-700 font-semibold bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200/80 text-xs transition-colors shadow-2xs"
                    >
                      <span>★</span>
                      <span>{googleInfo.rating.toFixed(1)}</span>
                      {googleInfo.reviewsCount > 0 && (
                        <span className="text-stone font-normal text-[11px]">
                          ({googleInfo.reviewsCount})
                        </span>
                      )}
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/80 text-xs shadow-2xs">
                      <span>★</span>
                      <span>{googleInfo.rating.toFixed(1)}</span>
                      {googleInfo.reviewsCount > 0 && (
                        <span className="text-stone font-normal text-[11px]">
                          ({googleInfo.reviewsCount})
                        </span>
                      )}
                    </span>
                  )
                )}
                <SocialProofBadge
                  locale={selectedLocale}
                  serviceId={trad.id}
                  destacado={destacado}
                  realInteractions={
                    (trad as any).clicsCount ?? (trad as any).realInteractions ?? 0
                  }
                  tipo="servicio"
                  createdAt={(trad as any).fecha_creacion || trad.created_at}
                  className="text-xs text-stone/85 font-sans flex items-center gap-1.5"
                />
              </div>
            </div>

            {trad.logo_url && (
              <div className="w-14 h-14 rounded-2xl bg-white border border-stone-light/70 overflow-hidden shrink-0 flex items-center justify-center p-1 shadow-2xs">
                <img
                  src={trad.logo_url}
                  alt={trad.nombre_comercial}
                  width={56}
                  height={56}
                  className="w-full h-full object-contain"
                />
              </div>
            )}
          </div>

          {/* Estado y horario completo */}
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white border border-forest/15 font-sans shadow-2xs">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-forest text-xs font-bold">{uiCopy.openToday}</span>
            <span className="text-stone text-xs">• {trad.horario_apertura}</span>
          </div>

          {/* Descripción enriquecida íntegra */}
          {descripcionCompleta && (
            <div className="p-4 rounded-2xl bg-white border border-stone-light/70 space-y-1.5">
              <p className="font-sans text-xs sm:text-sm text-stone-dark leading-relaxed whitespace-pre-line">
                {descripcionCompleta}
              </p>
            </div>
          )}

          {/* Todos los Servicios / Características sin cortes */}
          {trad.servicios_tags && trad.servicios_tags.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-sans font-bold uppercase tracking-wider text-stone">
                {uiCopy.availableServices}
              </p>
              <div className="flex flex-wrap gap-2 w-full h-auto">
                {trad.servicios_tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center py-1.5 px-3 rounded-xl bg-white border border-stone-light/70 text-forest text-xs font-medium leading-normal shadow-2xs"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Tarifario Oficial si existe */}
          {tarifario && onOpenTarifario && (
            <button
              type="button"
              onClick={() => onOpenTarifario(tarifario)}
              className="w-full py-3 px-4 rounded-2xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-300/80 text-amber-950 font-sans text-xs font-semibold flex items-center justify-between gap-2 shadow-2xs active:scale-[0.99] transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-2.5 text-left min-w-0">
                <span className="text-lg shrink-0">📋</span>
                <div className="min-w-0">
                  <span className="block font-bold truncate text-forest">
                    {`${uiCopy.officialRates} (${Object.values(tarifario.tarifas).flat().length})`}
                  </span>
                  <span className="text-[10px] text-stone truncate block">
                    {lang === "en"
                      ? "Fixed rates to hostels, waterfalls & High Sierra"
                      : lang === "fr"
                      ? "Tarifs fixes vers auberges, cascades & Haute Sierra"
                      : lang === "de"
                      ? "Festpreise zu Hostels, Wasserfällen & Hohe Sierra"
                      : "Precios fijos a hostales, cascadas y Sierra Alta"}
                  </span>
                </div>
              </div>
              <span className="shrink-0 text-[11px] font-bold bg-white text-amber-900 border border-amber-300 px-2.5 py-1 rounded-xl shadow-2xs">
                {lang === "en" ? "View Rates ↗" : lang === "fr" ? "Voir Tarifs ↗" : lang === "de" ? "Tarife ↗" : "Ver Tarifas ↗"}
              </span>
            </button>
          )}

          {/* Dirección, Google Maps y botón Calificar en Google */}
          {(trad.direccion_referencia || googleInfo.mapsUrl || googleInfo.reviewUrl) && (
            <div className="p-3.5 rounded-2xl bg-white border border-stone-light/70 space-y-2.5">
              {(trad.direccion_referencia || googleInfo.mapsUrl) && (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2 text-xs font-sans text-stone min-w-0">
                    <span className="text-terra shrink-0">📍</span>
                    <span className="leading-snug">
                      {trad.direccion_referencia || zonaNombre}
                    </span>
                  </div>
                  {googleInfo.mapsUrl && (
                    <a
                      href={googleInfo.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        trackServicioEsencialMapsClick({
                          servicioId: servicio.id,
                          nombreComercial: servicio.nombre_comercial,
                          categoria: servicio.categoria,
                        });
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-light hover:border-forest/40 bg-cream text-forest text-xs font-semibold transition-colors"
                    >
                      <span>🗺️</span>
                      <span>{uiCopy.directions}</span>
                    </a>
                  )}
                </div>
              )}

              {googleInfo.reviewUrl && (
                <a
                  href={googleInfo.reviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/90 text-xs font-sans font-semibold transition-colors"
                >
                  <span>{uiCopy.rateOnGoogle}</span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Barra fija inferior: CTA protagonista WhatsApp */}
        <div className="p-4 bg-white border-t border-stone-light/70 shrink-0">
          {trad.boton_whatsapp_activo !== false ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackServicioEsencialWhatsAppClick({
                  servicioId: servicio.id,
                  nombreComercial: servicio.nombre_comercial,
                  categoria: servicio.categoria,
                  zonaNombre,
                });
              }}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-forest hover:bg-forest/90 text-cream font-sans text-sm font-bold tracking-wide shadow-sm active:scale-[0.99] transition-all"
            >
              <span className="text-base">💬</span>
              <span>{uiCopy.inquireWhatsApp}</span>
            </a>
          ) : (
            <div className="w-full py-3 px-4 rounded-2xl bg-stone-light/20 border border-stone-light/60 text-stone text-center font-sans text-xs flex items-center justify-center gap-2">
              <span>🏪</span>
              <span>{uiCopy.inPersonOnly}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
