"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { getCategoria } from "@/constants";
import {
  formatPrecio,
  getEtiquetaHorario,
  obtenerFotoPortada,
  extraerGoogleReviewUrl,
  extraerRecurrencia,
  esDestacadoVigente,
} from "@/lib/utils";
import { getEventoTraducido } from "@/lib/translations/eventosTraducciones";
import { formatApproxUsd, TASA_USD_COP_FALLBACK } from "@/lib/utils/trm";
import type { EventoConNegocio } from "@/lib/types";
import { trackEvent } from "@/lib/analytics";
import {
  calcularVisualizacionesDiarias,
  type SocialProofResult,
} from "@/utils/socialProofTracker";

interface EventCardProps {
  evento: EventoConNegocio;
  zona: string;
  priority?: boolean;
  tasaUsdCop?: number;
}

/**
 * Tarjeta principal de evento para el feed público con soporte i18n.
 * Toda la tarjeta es clickeable para abrir el detalle del plan,
 * manteniendo el botón de WhatsApp como acción directa de reserva.
 */
export function EventCard({
  evento: rawEvento,
  zona,
  priority = false,
  tasaUsdCop = TASA_USD_COP_FALLBACK,
}: EventCardProps) {
  const locale = useLocale();
  const evento = rawEvento.traducciones?.[locale]?.titulo
    ? {
        ...rawEvento,
        titulo: rawEvento.traducciones[locale].titulo,
        descripcion: rawEvento.traducciones[locale].descripcion ?? rawEvento.descripcion,
      }
    : getEventoTraducido(rawEvento, locale);

  const tCard = useTranslations("eventCard");
  const tCat = useTranslations("categories");
  const tPrice = useTranslations("price");

  const categoria = getCategoria(evento.tipo);
  
  // Si es 0 o null, mostramos precio a consultar
  const precioDisplay =
    evento.precio === null || evento.precio === 0
      ? tPrice("consult")
      : formatPrecio(evento.precio, evento.precio_moneda);

  const posicionPortada =
    evento.metadata_hospedaje?.posicion_portada ||
    (evento.metadata_hospedaje as any)?.posicionPortada ||
    "50%";

  const esHospedaje =
    evento.tipo === "hospedaje" ||
    (evento.categorias?.length ? evento.categorias.includes("hospedaje") : false);

  // Foto de portada: configurable mediante ROTACION_PORTADAS_CONFIG (estática fija por defecto)
  const fotoPortada = obtenerFotoPortada(evento);

  const esDestacado = esDestacadoVigente(evento);

  // 1. Insignia Estática Null-Safe "🌿 Recomendado por locales"
  const esRecomendadoLocal = Boolean(
    evento.es_recomendado_local ||
    evento.badge_local ||
    evento.metadata_hospedaje?.es_recomendado_local ||
    evento.metadata_hospedaje?.badge_local ||
    (Array.isArray((evento as any).badges) &&
      (evento as any).badges.some((b: any) => {
        const txt = typeof b === "string" ? b : b?.texto || b?.label || "";
        return /recomendado.*local|local.*recomendado/i.test(txt);
      })) ||
    (Array.isArray(evento.metadata_hospedaje?.badges) &&
      evento.metadata_hospedaje?.badges.some((b: any) => {
        const txt = typeof b === "string" ? b : b?.texto || b?.label || "";
        return /recomendado.*local|local.*recomendado/i.test(txt);
      }))
  );

  const rec = extraerRecurrencia(
    evento.descripcion,
    evento.metadata_hospedaje,
    evento.dias_recurrentes
  );
  const esRecurrente = Boolean(evento.es_recurrente ?? rec.esRecurrente);

  const [socialProof, setSocialProof] = useState<SocialProofResult | null>(null);

  useEffect(() => {
    const baseAyer = ((evento.id?.charCodeAt(0) || 1) % 2) + 2;
    const createdAt = (evento as any).fecha_creacion || evento.created_at;
    setSocialProof(
      calcularVisualizacionesDiarias(evento.id, baseAyer, createdAt, {
        esRecurrente,
        fechaInicio: evento.fecha_inicio,
      })
    );
  }, [evento.id, evento.created_at, esRecurrente, evento.fecha_inicio]);

  return (
    <article
      id={`card-evento-${evento.id}`}
      className="group relative isolate w-full rounded-3xl overflow-hidden bg-white border border-stone-light/80 shadow-xs hover:shadow-md hover:border-stone/60 active:scale-[0.985] transition-all duration-200 flex flex-col"
    >
      {/* 1. Enlace global clickeable que cubre toda la tarjeta */}
      <Link
        href={`/${zona}/${evento.slug || evento.id}`}
        draggable={false}
        onClick={() => {
          if (typeof window !== "undefined") {
            try {
              sessionStorage.setItem("padonde_scroll_pos", window.scrollY.toString());
              sessionStorage.setItem("padonde_last_card", `card-evento-${evento.id}`);
            } catch {
              // Silencioso
            }
          }
        }}
        className="absolute inset-0 z-10 focus:outline-none focus:ring-2 focus:ring-terra focus:ring-offset-2 rounded-3xl"
        aria-label={`${evento.titulo} - ${evento.negocio?.nombre || "PaDónde"}`}
      >
        <span className="sr-only">{evento.titulo}</span>
      </Link>

      {/* 2. Contenedor de Imagen / Flyer 100% limpio y visible */}
      <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-stone-100">
        {fotoPortada ? (
          <Image
            src={fotoPortada}
            alt={evento.titulo}
            fill
            sizes="(max-width: 640px) 100vw, 640px"
            className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
            style={{
              objectPosition: `center ${posicionPortada || "50%"}`,
            }}
            priority={priority}
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-forest/90 to-stone/80 flex items-center justify-center text-4xl">
            🌿
          </div>
        )}

        {/* Badges superiores flotantes (Categoría, Video y Destacado) */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-20">
          <div className="flex items-center gap-1.5 flex-wrap">
            {categoria ? (
              <span className="bg-black/50 backdrop-blur-md text-white text-xs font-sans font-medium px-3 py-1 rounded-full border border-white/20 shadow-xs">
                {categoria.emoji} {tCat(evento.tipo)}
              </span>
            ) : null}

            {/* Insignia Estática: Recomendado por locales con backdrop-blur y contraste solar */}
            {esRecomendadoLocal && (
              <span className="bg-emerald-950/80 backdrop-blur-md text-emerald-100 text-xs font-sans font-semibold px-2.5 py-1 rounded-full border border-emerald-400/40 shadow-xs flex items-center gap-1">
                <span>🌿</span>
                <span>{tCard("recommendedByLocals")}</span>
              </span>
            )}

            {/* Badges secundarios sutiles */}
            {evento.categorias &&
              evento.categorias
                .filter((c) => c !== evento.tipo)
                .slice(0, 2)
                .map((secCatKey) => {
                  const secObj = getCategoria(secCatKey);
                  if (!secObj) return null;
                  return (
                    <span
                      key={secCatKey}
                      className="bg-black/35 backdrop-blur-md text-white/90 text-[11px] font-sans font-normal px-2 py-0.5 rounded-full border border-white/10 shadow-2xs inline-flex items-center gap-1"
                    >
                      <span>{secObj.emoji}</span>
                      <span className="hidden sm:inline">{tCat(secCatKey)}</span>
                    </span>
                  );
                })}

            {evento.video_url && (
              <span className="bg-black/60 backdrop-blur-md text-white text-xs font-sans font-semibold px-2.5 py-1 rounded-full border border-amber-400/40 shadow-xs flex items-center gap-1 text-amber-300">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                🎬 Reel
              </span>
            )}

            {Boolean(
              (evento.metadata_hospedaje as Record<string, any>)?.tarifario_id ||
              evento.negocio?.nombre?.toLowerCase().includes("aventura 4x4") ||
              evento.titulo?.toLowerCase().includes("aventura 4x4") ||
              evento.negocio?.nombre?.toLowerCase().includes("minca vip") ||
              evento.titulo?.toLowerCase().includes("minca vip")
            ) && (
              <span className="bg-amber-400 text-amber-950 text-xs font-sans font-bold px-2.5 py-1 rounded-full border border-amber-300 shadow-xs flex items-center gap-1">
                📋 {evento.negocio?.nombre?.toLowerCase().includes("aventura 4x4") || evento.titulo?.toLowerCase().includes("aventura 4x4") ? "Tarifas 4x4" : "Tarifario Oficial"}
              </span>
            )}
          </div>

          {esDestacado && (
            <span className="bg-terra text-white text-xs font-sans font-semibold px-3 py-1 rounded-full shadow-xs">
              ⭐ {tCard("featured")}
            </span>
          )}
        </div>
      </div>

      {/* 3. Cuerpo de la tarjeta (Debajo de la foto con legibilidad 100% garantizada) */}
      <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 space-y-3 bg-white">
        <div className="space-y-1.5">
          {/* Nombre del Aliado, Horario Inteligente y Calificación Google */}
          <div className="text-stone text-xs font-sans font-medium tracking-wide flex items-center gap-1.5 flex-wrap">
            <span className="text-forest font-semibold">{evento.negocio?.nombre || "PaDónde"}</span>
            <span>·</span>
            <span className="text-stone">{getEtiquetaHorario(evento, locale)}</span>
            {(() => {
              const rating = evento.negocio?.google_rating ?? evento.metadata_hospedaje?.google_reputacion?.rating;
              const totalReviews = evento.negocio?.google_total_reviews ?? evento.metadata_hospedaje?.google_reputacion?.total_reviews;
              const tieneUbicacionReal = Boolean(
                extraerGoogleReviewUrl(evento.negocio?.google_review_url) ||
                  extraerGoogleReviewUrl(evento.negocio?.google_maps_url) ||
                  extraerGoogleReviewUrl(evento.metadata_hospedaje?.google_review_url) ||
                  extraerGoogleReviewUrl(evento.metadata_hospedaje?.google_reputacion?.maps_url)
              );
              if (!rating || !totalReviews || Number(totalReviews) <= 0 || !tieneUbicacionReal) {
                return null;
              }
              return (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200/80 text-[11px]">
                    <span>★</span>
                    <span>{Number(rating).toFixed(1)}</span>
                    <span className="text-stone font-normal text-[10px]">
                      ({totalReviews})
                    </span>
                  </span>
                </>
              );
            })()}
            {(() => {
              const igHandle = String(evento.negocio?.instagram || "").replace(/^@/, "").trim();
              if (!igHandle) return null;
              return (
                <>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      window.open(`https://instagram.com/${igHandle}`, "_blank", "noopener,noreferrer");
                    }}
                    className="text-terra hover:text-terra-dark font-medium hover:underline cursor-pointer text-[11px]"
                  >
                    @{igHandle}
                  </button>
                </>
              );
            })()}
          </div>

          {/* Título de la Experiencia en Tipografía Serif */}
          <h2 className="font-serif text-forest text-lg sm:text-xl font-bold leading-snug tracking-tight group-hover:text-terra transition-colors line-clamp-2">
            {evento.titulo}
          </h2>

          {/* Micro-indicador de prueba social / Nuevo en PaDónde (Blindaje de Layout CLS = 0) */}
          <div className="h-5 flex items-center" aria-live="polite">
            {socialProof !== null ? (
              socialProof.esNuevoBadge ? (
                <p className="text-[11px] sm:text-xs text-forest/90 font-sans font-medium flex items-center gap-1.5">
                  <span className="text-xs">✨</span>
                  <span>{tCard("newOnPadonde")}</span>
                </p>
              ) : (
                <p className="text-[11px] sm:text-xs text-stone/85 font-sans flex items-center gap-1.5">
                  <span className="text-xs">👁️</span>
                  <span>{tCard("travelersViewedToday", { count: socialProof.viajerosHoy })}</span>
                </p>
              )
            ) : (
              <span className="invisible text-[11px] select-none" aria-hidden="true">
                &nbsp;
              </span>
            )}
          </div>
        </div>

        {/* Fila inferior: Precio a la izquierda, Botón de WhatsApp a la derecha */}
        <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-stone-light/60">
          <div className="flex flex-col">
            {Boolean(
              (evento.metadata_hospedaje as Record<string, any>)?.tarifario_id ||
              evento.negocio?.nombre?.toLowerCase().includes("aventura 4x4") ||
              evento.titulo?.toLowerCase().includes("aventura 4x4") ||
              evento.negocio?.nombre?.toLowerCase().includes("minca vip") ||
              evento.titulo?.toLowerCase().includes("minca vip")
            ) && (!evento.precio || evento.precio === 0) ? (
              <>
                <span className="text-forest font-sans font-bold text-base tracking-tight">
                  Tarifario Oficial
                </span>
                <span className="text-stone text-[10px] font-sans">
                  {evento.negocio?.nombre?.toLowerCase().includes("minca vip") || evento.titulo?.toLowerCase().includes("minca vip")
                    ? "22 destinos • 1 a 4 personas"
                    : "69 rutas • 1 a 4 personas"}
                </span>
              </>
            ) : (
              <>
                <span className="text-forest font-sans font-bold text-base tracking-tight">
                  {evento.tipo === "hospedaje" && evento.precio ? `Desde ${precioDisplay}` : precioDisplay}
                  {evento.precio !== null && evento.precio > 0 && (
                    <span className="text-[10px] font-normal text-stone ml-1">
                      {evento.precio_moneda === "USD" ? "USD" : "COP"}
                    </span>
                  )}
                </span>
                {evento.precio !== null && evento.precio > 0 && (
                  <span className="text-stone text-[10px] font-sans whitespace-nowrap">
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
                  </span>
                )}
              </>
            )}
          </div>

          {/* Botón Ver más hacia la ficha completa */}
          <div className="flex items-center z-20">
            <Link
              href={`/${zona}/${evento.slug || evento.id}`}
              onClick={(e) => {
                e.stopPropagation();
                if (typeof window !== "undefined") {
                  try {
                    sessionStorage.setItem("padonde_scroll_pos", window.scrollY.toString());
                    sessionStorage.setItem("padonde_last_card", `card-evento-${evento.id}`);
                  } catch {
                    // Silencioso
                  }
                }
                trackEvent("click_ver_mas_tarjeta", {
                  aliado_nombre: rawEvento.negocio?.nombre || "Organizador",
                  tipo_categoria: rawEvento.tipo === "hospedaje" ? "hospedaje" : "evento",
                  region_destino: zona,
                  eventoId: rawEvento.id,
                  eventoTitulo: rawEvento.titulo,
                  negocioNombre: rawEvento.negocio?.nombre,
                  negocioId: rawEvento.negocio_id,
                });
              }}
              className="inline-flex items-center gap-1.5 bg-forest/5 hover:bg-forest text-forest hover:text-cream font-medium text-xs px-3.5 py-2 rounded-xl border border-forest/15 hover:border-forest shadow-2xs transition-all active:scale-95 group/btn cursor-pointer"
            >
              <span>{tCard("seeMore")}</span>
              <span className="group-hover/btn:translate-x-0.5 transition-transform">→</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
