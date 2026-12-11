"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import type {
  ExpedicionesCatalogData,
  ExpedicionItem,
  ExpedicionLocale,
  ExpedicionTextoI18n,
  ExpedicionListaI18n,
} from "@/lib/types";
import { TEMAS_MENU, LISTA_TEMAS, type TemaMenuId } from "@/components/menu/menuThemes";
import { trackWhatsAppClick } from "@/lib/analytics";
import "@/components/menu/luxury-menu.css";

interface ExpedicionesCatalogProps {
  data: ExpedicionesCatalogData;
  whatsapp: string;
  nombreNegocio: string;
  locale: string;
  zonaSlug?: string;
  eventoId?: string;
  negocioId?: string;
  tema?: TemaMenuId;
  mostrarSelectorTema?: boolean;
  backUrl?: string;
}

type Moneda = "COP" | "USD";
type PaxCount = 1 | 2 | 3 | 4;

const UI_COPY: Record<
  ExpedicionLocale,
  {
    backLabel: string;
    featuredTab: string;
    allTab: string;
    travelers: string;
    currency: string;
    recommended: string;
    totalGroup: string;
    perPerson: string;
    included: string;
    whatToBring: string;
    itineraryTitle: string;
    exploreRoute: string;
    bookShort: string;
    bookCta: string;
    noResults: string;
    difficulty: Record<string, string>;
    paxWord: (n: number) => string;
  }
> = {
  es: {
    backLabel: "Volver a la ficha",
    featuredTab: "⭐ Destacados",
    allTab: "Todas",
    travelers: "Viajeros",
    currency: "Moneda",
    recommended: "⭐ Recomendado",
    totalGroup: "Total grupo",
    perPerson: "/ persona",
    included: "Todo incluido",
    whatToBring: "🎒 Qué llevar",
    itineraryTitle: "Itinerario Paso a Paso",
    exploreRoute: "Ver ruta paso a paso",
    bookShort: "Reservar",
    bookCta: "Reservar esta Expedición por WhatsApp",
    noResults: "No hay expediciones disponibles en esta categoría.",
    difficulty: { baja: "Baja", media: "Media", alta: "Alta" },
    paxWord: (n) => (n === 1 ? "1 persona" : `${n} personas`),
  },
  en: {
    backLabel: "Back to profile",
    featuredTab: "⭐ Top Picks",
    allTab: "All",
    travelers: "Travelers",
    currency: "Currency",
    recommended: "⭐ Recommended",
    totalGroup: "Group total",
    perPerson: "/ person",
    included: "All included",
    whatToBring: "🎒 What to bring",
    itineraryTitle: "Step-by-Step Itinerary",
    exploreRoute: "View step-by-step route",
    bookShort: "Book",
    bookCta: "Book this Expedition via WhatsApp",
    noResults: "No expeditions available in this category.",
    difficulty: { baja: "Easy", media: "Moderate", alta: "Challenging" },
    paxWord: (n) => (n === 1 ? "1 traveler" : `${n} travelers`),
  },
  fr: {
    backLabel: "Retour à la fiche",
    featuredTab: "⭐ Coups de cœur",
    allTab: "Toutes",
    travelers: "Voyageurs",
    currency: "Devise",
    recommended: "⭐ Recommandé",
    totalGroup: "Total groupe",
    perPerson: "/ personne",
    included: "Tout compris",
    whatToBring: "🎒 À emporter",
    itineraryTitle: "Itinéraire Étape par Étape",
    exploreRoute: "Voir l'itinéraire",
    bookShort: "Réserver",
    bookCta: "Réserver cette Expédition sur WhatsApp",
    noResults: "Aucune expédition disponible dans cette catégorie.",
    difficulty: { baja: "Facile", media: "Modérée", alta: "Difficile" },
    paxWord: (n) => (n === 1 ? "1 voyageur" : `${n} voyageurs`),
  },
  de: {
    backLabel: "Zurück zum Profil",
    featuredTab: "⭐ Empfehlungen",
    allTab: "Alle",
    travelers: "Reisende",
    currency: "Währung",
    recommended: "⭐ Empfohlen",
    totalGroup: "Gruppengesamtpreis",
    perPerson: "/ Person",
    included: "Alles inklusive",
    whatToBring: "🎒 Mitbringen",
    itineraryTitle: "Ablauf Schritt für Schritt",
    exploreRoute: "Route Schritt für Schritt",
    bookShort: "Buchen",
    bookCta: "Expedition per WhatsApp buchen",
    noResults: "Keine Expeditionen in dieser Kategorie verfügbar.",
    difficulty: { baja: "Leicht", media: "Mittel", alta: "Anspruchsvoll" },
    paxWord: (n) => (n === 1 ? "1 Reisender" : `${n} Reisende`),
  },
};

function normalizeLocale(loc: string): ExpedicionLocale {
  const short = (loc || "es").toLowerCase().slice(0, 2);
  if (short === "en" || short === "fr" || short === "de") return short;
  return "es";
}

function getTxt(obj: ExpedicionTextoI18n | undefined, lang: ExpedicionLocale): string {
  if (!obj) return "";
  return obj[lang] || obj.es || obj.en || Object.values(obj).find(Boolean) || "";
}

function getList(obj: ExpedicionListaI18n | undefined, lang: ExpedicionLocale): string[] {
  if (!obj) return [];
  return obj[lang] || obj.es || obj.en || [];
}

function formatMoney(amount: number, moneda: Moneda): string {
  if (moneda === "USD") {
    return `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(
      Math.round(amount)
    )} USD`;
  }
  return `$${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(
    Math.round(amount)
  )} COP`;
}

function calcularTarifa(
  exp: ExpedicionItem,
  pax: PaxCount,
  moneda: Moneda
): { total: number; porPersona: number } {
  const tabla = moneda === "USD" ? exp.preciosUSD : exp.preciosCOP;
  if (exp.tipoTarifa === "por_persona") {
    const unitario = Number(tabla?.pax1 ?? 0);
    return {
      total: unitario * pax,
      porPersona: unitario,
    };
  }
  const key = `pax${pax}` as keyof typeof tabla;
  const total = Number(tabla?.[key] ?? (tabla?.pax1 ?? 0) * pax);
  return {
    total,
    porPersona: Math.round(total / pax),
  };
}

/**
 * Catálogo Interactivo de Expediciones a pantalla completa con los 9 temas de autor PaDónde.
 * 100% Client-Side, cero librerías pesadas, cero consumo de CPU en Vercel.
 */
export function ExpedicionesCatalog({
  data,
  whatsapp,
  nombreNegocio,
  locale,
  zonaSlug = "minca",
  eventoId,
  negocioId,
  tema = "sierra",
  mostrarSelectorTema = false,
  backUrl,
}: ExpedicionesCatalogProps) {
  const [lang, setLang] = useState<ExpedicionLocale>(() => normalizeLocale(locale));
  const [temaId, setTemaId] = useState<TemaMenuId>(tema);
  const [pax, setPax] = useState<PaxCount>(2);
  const [moneda, setMoneda] = useState<Moneda>("COP");
  const [expedicionModal, setExpedicionModal] = useState<ExpedicionItem | null>(null);
  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateTabsScrollState = useCallback(() => {
    const el = tabsScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateTabsScrollState();
    window.addEventListener("resize", updateTabsScrollState);
    return () => window.removeEventListener("resize", updateTabsScrollState);
  }, [updateTabsScrollState, lang]);

  const scrollTabs = (dir: "left" | "right") => {
    const el = tabsScrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: dir === "left" ? -180 : 180,
      behavior: "smooth",
    });
  };

  useEffect(() => {
    setLang(normalizeLocale(locale));
  }, [locale]);

  useEffect(() => {
    if (tema) setTemaId(tema);
  }, [tema]);

  const th = TEMAS_MENU[temaId] ?? TEMAS_MENU.sierra;
  const copy = UI_COPY[lang];

  const categorias = data?.categorias || [];
  const expediciones = data?.expediciones || [];
  const hasFeatured = useMemo(
    () => expediciones.some((e) => Boolean(e.destacado)),
    [expediciones]
  );

  const [categoriaActiva, setCategoriaActiva] = useState<string>(() =>
    hasFeatured ? "destacados" : categorias[0]?.id || "todas"
  );

  const conteosPorCategoria = useMemo(() => {
    const counts: Record<string, number> = {
      todas: expediciones.length,
      destacados: expediciones.filter((e) => e.destacado).length,
    };
    expediciones.forEach((e) => {
      counts[e.categoriaId] = (counts[e.categoriaId] || 0) + 1;
    });
    return counts;
  }, [expediciones]);

  const expedicionesFiltradas = useMemo(() => {
    if (categoriaActiva === "destacados") {
      return expediciones.filter((e) => Boolean(e.destacado));
    }
    if (categoriaActiva === "todas") return expediciones;
    return expediciones.filter((e) => e.categoriaId === categoriaActiva);
  }, [expediciones, categoriaActiva]);

  useEffect(() => {
    if (!expedicionModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpedicionModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expedicionModal]);

  if (!expediciones.length) return null;

  const buildWhatsAppUrl = (exp: ExpedicionItem, totalFormatted: string) => {
    const cleanPhone = (whatsapp || "").replace(/\D/g, "");
    const tourTitle = getTxt(exp.titulos, lang);
    const paxText = copy.paxWord(pax);

    const msg =
      lang === "en"
        ? `Hello ${nombreNegocio}! I'd like to book the expedition "${tourTitle}" for ${paxText} (${totalFormatted}) seen on PaDónde.`
        : lang === "fr"
        ? `Bonjour ${nombreNegocio} ! Je souhaite réserver l'expédition « ${tourTitle} » pour ${paxText} (${totalFormatted}) vue sur PaDónde.`
        : lang === "de"
        ? `Hallo ${nombreNegocio}! Ich möchte die Expedition „${tourTitle}“ für ${paxText} (${totalFormatted}) von PaDónde buchen.`
        : `¡Hola ${nombreNegocio}! Quiero reservar la expedición "${tourTitle}" para ${paxText} (${totalFormatted}) vista en PaDónde.`;

    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  };

  const trackAndOpen = (exp: ExpedicionItem, total: number) => {
    trackWhatsAppClick({
      aliado_nombre: nombreNegocio,
      tipo_categoria: "evento",
      seccion_origen: "detalle_evento",
      region_destino: zonaSlug,
      eventoId,
      eventoTitulo: getTxt(exp.titulos, lang),
      negocioNombre: nombreNegocio,
      negocioId,
      ubicacion: "detalle",
      precio: total,
      detalles: {
        expedicion_id: exp.id,
        pax,
        moneda,
      },
    });
  };

  return (
    <div
      className="min-h-screen relative overflow-x-hidden pb-16"
      style={{ backgroundColor: th.bg, color: th.text }}
    >
      {/* Halos decorativos idénticos a LuxuryRestaurantMenu */}
      <div
        className="pointer-events-none fixed -top-32 -left-32 w-[420px] h-[420px] rounded-full blur-3xl opacity-70"
        style={{ background: th.halo1 }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed -bottom-32 -right-32 w-[420px] h-[420px] rounded-full blur-3xl opacity-70"
        style={{ background: th.halo2 }}
        aria-hidden="true"
      />

      {/* Barra superior sticky con botón volver, selector de idiomas y moneda */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md border-b"
        style={{ backgroundColor: th.navBg, borderColor: th.border }}
      >
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            {backUrl && (
              <Link
                href={backUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: th.secondaryBg,
                  borderColor: th.secondaryBorder,
                  color: th.secondaryText,
                }}
              >
                <span>←</span>
                <span className="hidden sm:inline">{copy.backLabel}</span>
              </Link>
            )}
            <span
              className="text-xs font-bold uppercase tracking-widest truncate"
              style={{ color: th.heading }}
            >
              {th.emoji} {nombreNegocio}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Selector de Idioma */}
            <div
              className="inline-flex items-center p-0.5 rounded-full border"
              style={{ backgroundColor: th.chipBg, borderColor: th.border }}
            >
              {(["es", "en", "fr", "de"] as ExpedicionLocale[]).map((code) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase transition-all cursor-pointer"
                    style={{
                      backgroundColor: active ? th.chipActiveBg : "transparent",
                      color: active ? th.chipActiveText : th.chipText,
                    }}
                  >
                    {code}
                  </button>
                );
              })}
            </div>

            {/* Switch Moneda */}
            <div
              className="inline-flex items-center p-0.5 rounded-full border"
              style={{ backgroundColor: th.chipBg, borderColor: th.border }}
            >
              {(["COP", "USD"] as Moneda[]).map((m) => {
                const active = moneda === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMoneda(m)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer"
                    style={{
                      backgroundColor: active ? th.chipActiveBg : "transparent",
                      color: active ? th.chipActiveText : th.chipText,
                    }}
                  >
                    {m} $
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Selector de Tema opcional (?selector=1) igual a menu-demo */}
        {mostrarSelectorTema && (
          <div
            className="border-t px-4 py-2 overflow-x-auto no-scrollbar"
            style={{ borderColor: th.border }}
          >
            <div className="max-w-5xl mx-auto flex items-center gap-1.5">
              {LISTA_TEMAS.map((item) => {
                const active = temaId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTemaId(item.id)}
                    className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer"
                    style={{
                      background: active ? th.pillActiveGradient : th.pillBg,
                      color: active ? th.pillActiveText : th.pillText,
                      borderColor: active ? th.borderStrong : th.border,
                    }}
                  >
                    {item.emoji} {item.nombre}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-4 pt-6 sm:pt-8 space-y-6">
        {/* Cabecera Editorial */}
        <section className="text-center space-y-2.5 max-w-2xl mx-auto">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest border"
            style={{
              backgroundColor: th.badgeBg,
              borderColor: th.badgeBorder,
              color: th.badgeText,
            }}
          >
            <span>🧭</span>
            <span>{nombreNegocio}</span>
          </span>

          <h1
            className="text-2xl sm:text-4xl font-bold leading-tight bg-clip-text text-transparent"
            style={{
              fontFamily: th.fontTitle,
              backgroundImage: th.titleGradient,
            }}
          >
            {getTxt(data.tituloSeccion, lang)}
          </h1>

          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: th.textSoft }}>
            {getTxt(data.subtituloSeccion, lang)}
          </p>
        </section>

        {/* Controles: Cotizador 1-4 Pax + Pestañas de Categoría */}
        <section
          className="rounded-3xl p-3.5 sm:p-4 border backdrop-blur-xs space-y-3"
          style={{
            background: `linear-gradient(135deg, ${th.cardFrom}, ${th.cardTo})`,
            borderColor: th.border,
            boxShadow: th.cardShadow,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: th.heading }}
              >
                👥 {copy.travelers}:
              </span>
              <div
                className="inline-flex items-center p-0.5 rounded-xl border"
                style={{ backgroundColor: th.chipBg, borderColor: th.border }}
              >
                {([1, 2, 3, 4] as PaxCount[]).map((n) => {
                  const selected = pax === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setPax(n)}
                      className="px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer"
                      style={{
                        backgroundColor: selected ? th.chipActiveBg : "transparent",
                        color: selected ? th.chipActiveText : th.chipText,
                      }}
                    >
                      {n} Pax
                    </button>
                  );
                })}
              </div>
            </div>

            <span className="text-[11px] font-medium" style={{ color: th.textMuted }}>
              {expedicionesFiltradas.length}{" "}
              {expedicionesFiltradas.length === 1 ? "expedición" : "expediciones"}
            </span>
          </div>

          {/* Pestañas de Categoría con flechas tipo slider */}
          <div className="relative pt-2.5 border-t" style={{ borderColor: th.border }}>
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollTabs("left")}
                aria-label="Categorías anteriores"
                className="absolute left-0 top-1/2 -translate-y-1/2 mt-1 z-10 w-7 h-7 rounded-full border shadow-md flex items-center justify-center text-sm font-bold cursor-pointer transition-transform active:scale-90"
                style={{
                  backgroundColor: th.chipBg,
                  borderColor: th.borderStrong,
                  color: th.accent,
                }}
              >
                ‹
              </button>
            )}

            <div
              ref={tabsScrollRef}
              onScroll={updateTabsScrollState}
              className={`flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth ${
                canScrollLeft ? "pl-8" : ""
              } ${canScrollRight ? "pr-8" : ""}`}
            >
              {hasFeatured && (
                <button
                  type="button"
                  onClick={() => setCategoriaActiva("destacados")}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border"
                  style={{
                    background:
                      categoriaActiva === "destacados" ? th.pillActiveGradient : th.pillBg,
                    color:
                      categoriaActiva === "destacados" ? th.pillActiveText : th.pillText,
                    borderColor:
                      categoriaActiva === "destacados" ? th.borderStrong : th.border,
                  }}
                >
                  <span>{copy.featuredTab}</span>
                  <span className="text-[10px] opacity-80">
                    ({conteosPorCategoria.destacados})
                  </span>
                </button>
              )}

              {categorias.map((cat) => {
                const active = categoriaActiva === cat.id;
                const count = conteosPorCategoria[cat.id] || 0;
                if (count === 0) return null;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoriaActiva(cat.id)}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border"
                    style={{
                      background: active ? th.pillActiveGradient : th.pillBg,
                      color: active ? th.pillActiveText : th.pillText,
                      borderColor: active ? th.borderStrong : th.border,
                    }}
                  >
                    <span>{cat.icono}</span>
                    <span>{getTxt(cat.titulos, lang)}</span>
                    <span className="text-[10px] opacity-80">({count})</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setCategoriaActiva("todas")}
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border"
                style={{
                  background: categoriaActiva === "todas" ? th.pillActiveGradient : th.pillBg,
                  color: categoriaActiva === "todas" ? th.pillActiveText : th.pillText,
                  borderColor: categoriaActiva === "todas" ? th.borderStrong : th.border,
                }}
              >
                <span>✨ {copy.allTab}</span>
                <span className="text-[10px] opacity-80">({conteosPorCategoria.todas})</span>
              </button>
            </div>

            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollTabs("right")}
                aria-label="Más categorías"
                className="absolute right-0 top-1/2 -translate-y-1/2 mt-1 z-10 w-7 h-7 rounded-full border shadow-md flex items-center justify-center text-sm font-bold cursor-pointer transition-transform active:scale-90"
                style={{
                  backgroundColor: th.chipBg,
                  borderColor: th.borderStrong,
                  color: th.accent,
                }}
              >
                ›
              </button>
            )}
          </div>
        </section>

        {/* Grid Elegante de Tarjetas */}
        {expedicionesFiltradas.length === 0 ? (
          <div
            className="p-8 text-center rounded-3xl border text-sm"
            style={{
              background: `linear-gradient(135deg, ${th.cardFrom}, ${th.cardTo})`,
              borderColor: th.border,
              color: th.textMuted,
            }}
          >
            {copy.noResults}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {expedicionesFiltradas.map((exp) => {
              const { total, porPersona } = calcularTarifa(exp, pax, moneda);
              const totalFormatted = formatMoney(total, moneda);
              const perPersonFormatted = formatMoney(porPersona, moneda);
              const incluyeList = getList(exp.incluye, lang);
              const diffKey = (exp.dificultad || "media").toLowerCase();
              const diffLabel = copy.difficulty[diffKey] || exp.dificultad;
              const tourTitle = getTxt(exp.titulos, lang);
              const waHref = buildWhatsAppUrl(exp, totalFormatted);

              return (
                <article
                  key={exp.id}
                  onClick={() => setExpedicionModal(exp)}
                  className="rounded-3xl border p-5 flex flex-col justify-between gap-4 transition-all duration-300 cursor-pointer hover:-translate-y-0.5"
                  style={{
                    background: `linear-gradient(145deg, ${th.cardFrom}, ${th.cardTo})`,
                    borderColor: exp.destacado ? th.borderStrong : th.border,
                    boxShadow: th.cardShadow,
                  }}
                >
                  <div className="space-y-3">
                    {/* Badges */}
                    <div className="flex items-center flex-wrap gap-1.5">
                      {exp.destacado && (
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border"
                          style={{
                            backgroundColor: th.badgeBg,
                            borderColor: th.badgeBorder,
                            color: th.badgeText,
                          }}
                        >
                          {copy.recommended}
                        </span>
                      )}
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold border"
                        style={{
                          backgroundColor: th.pillBg,
                          borderColor: th.border,
                          color: th.textSoft,
                        }}
                      >
                        ⏱️ {getTxt(exp.duracion, lang)}
                      </span>
                      {exp.altitud && (
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold border"
                          style={{
                            backgroundColor: th.pillBg,
                            borderColor: th.border,
                            color: th.textSoft,
                          }}
                        >
                          ⛰️ {exp.altitud}
                        </span>
                      )}
                      {diffLabel && (
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold border"
                          style={{
                            backgroundColor: th.pillBg,
                            borderColor: th.border,
                            color: th.textMuted,
                          }}
                        >
                          {diffLabel}
                        </span>
                      )}
                    </div>

                    <h2
                      className="text-lg sm:text-xl font-bold leading-snug"
                      style={{ fontFamily: th.fontTitle, color: th.dishTitle }}
                    >
                      {tourTitle}
                    </h2>

                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: th.textMuted }}>
                      {getTxt(exp.resumen, lang)}
                    </p>

                    {incluyeList.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {incluyeList.slice(0, 4).map((inc, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium border"
                            style={{
                              backgroundColor: th.surface,
                              borderColor: th.border,
                              color: th.textSoft,
                            }}
                          >
                            <span style={{ color: th.accent }}>✓</span>
                            <span>{inc}</span>
                          </span>
                        ))}
                        {incluyeList.length > 4 && (
                          <span className="text-[11px] font-semibold px-1.5 py-0.5" style={{ color: th.textMuted }}>
                            +{incluyeList.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Tarifa y Acciones */}
                  <div
                    className="pt-3.5 border-t space-y-3"
                    style={{ borderColor: th.border }}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <span
                          className="block text-[10px] font-bold uppercase tracking-wider"
                          style={{ color: th.textMuted }}
                        >
                          {copy.totalGroup} ({pax} Pax)
                        </span>
                        <span
                          className="text-xl font-bold tabular-nums bg-clip-text text-transparent"
                          style={{
                            fontFamily: th.fontTitle,
                            backgroundImage: th.priceGradient,
                          }}
                        >
                          {totalFormatted}
                        </span>
                      </div>
                      <span
                        className="text-xs font-semibold px-2.5 py-1 rounded-xl border tabular-nums"
                        style={{
                          backgroundColor: th.surface,
                          borderColor: th.border,
                          color: th.accent,
                        }}
                      >
                        {perPersonFormatted} {copy.perPerson}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpedicionModal(exp);
                        }}
                        className="flex-1 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer hover:opacity-90"
                        style={{
                          backgroundColor: th.secondaryBg,
                          borderColor: th.secondaryBorder,
                          color: th.secondaryText,
                        }}
                      >
                        🗺️ {copy.exploreRoute}
                      </button>

                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          trackAndOpen(exp, total);
                        }}
                        className="py-2.5 px-4 rounded-xl text-xs font-bold transition-all shrink-0"
                        style={{
                          background: th.btnGradient,
                          color: th.btnText,
                          boxShadow: th.btnShadow,
                        }}
                      >
                        💬 {copy.bookShort}
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal Editorial Paso a Paso con el mismo Tema de Autor */}
      {expedicionModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
          onClick={() => setExpedicionModal(null)}
          role="dialog"
          aria-modal="true"
          aria-label={getTxt(expedicionModal.titulos, lang)}
        >
          {(() => {
            const exp = expedicionModal;
            const { total, porPersona } = calcularTarifa(exp, pax, moneda);
            const totalFormatted = formatMoney(total, moneda);
            const perPersonFormatted = formatMoney(porPersona, moneda);
            const incluyeList = getList(exp.incluye, lang);
            const llevarList = getList(exp.queLlevar, lang);
            const diffKey = (exp.dificultad || "media").toLowerCase();
            const diffLabel = copy.difficulty[diffKey] || exp.dificultad;
            const tourTitle = getTxt(exp.titulos, lang);
            const waHref = buildWhatsAppUrl(exp, totalFormatted);

            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className="rounded-t-3xl sm:rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border animate-in zoom-in-95 duration-150"
                style={{
                  backgroundColor: th.bg,
                  color: th.text,
                  borderColor: th.borderStrong,
                }}
              >
                {/* Header del Modal */}
                <div
                  className="p-4 sm:p-5 border-b flex items-start justify-between gap-3 shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${th.cardFrom}, ${th.cardTo})`,
                    borderColor: th.border,
                  }}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center flex-wrap gap-1.5">
                      {exp.destacado && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                          style={{
                            backgroundColor: th.badgeBg,
                            borderColor: th.badgeBorder,
                            color: th.badgeText,
                          }}
                        >
                          {copy.recommended}
                        </span>
                      )}
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                        style={{
                          backgroundColor: th.pillBg,
                          borderColor: th.border,
                          color: th.textSoft,
                        }}
                      >
                        ⏱️ {getTxt(exp.duracion, lang)}
                      </span>
                      {exp.altitud && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                          style={{
                            backgroundColor: th.pillBg,
                            borderColor: th.border,
                            color: th.textSoft,
                          }}
                        >
                          ⛰️ {exp.altitud}
                        </span>
                      )}
                      {diffLabel && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                          style={{
                            backgroundColor: th.pillBg,
                            borderColor: th.border,
                            color: th.textMuted,
                          }}
                        >
                          {diffLabel}
                        </span>
                      )}
                    </div>
                    <h3
                      className="text-lg sm:text-xl font-bold leading-snug"
                      style={{ fontFamily: th.fontTitle, color: th.dishTitle }}
                    >
                      {tourTitle}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpedicionModal(null)}
                    aria-label="Cerrar"
                    className="w-8 h-8 rounded-full border flex items-center justify-center text-sm font-bold shrink-0 cursor-pointer transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: th.secondaryBg,
                      borderColor: th.secondaryBorder,
                      color: th.secondaryText,
                    }}
                  >
                    ✕
                  </button>
                </div>

                {/* Cuerpo Scrollable */}
                <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
                  {/* Cotizador vivo dentro del modal */}
                  <div
                    className="p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5"
                    style={{ backgroundColor: th.surface, borderColor: th.border }}
                  >
                    <div
                      className="inline-flex items-center p-0.5 rounded-xl border"
                      style={{ backgroundColor: th.chipBg, borderColor: th.border }}
                    >
                      {([1, 2, 3, 4] as PaxCount[]).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setPax(n)}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          style={{
                            backgroundColor: pax === n ? th.chipActiveBg : "transparent",
                            color: pax === n ? th.chipActiveText : th.chipText,
                          }}
                        >
                          {n} Pax
                        </button>
                      ))}
                    </div>

                    <div
                      className="inline-flex items-center p-0.5 rounded-xl border"
                      style={{ backgroundColor: th.chipBg, borderColor: th.border }}
                    >
                      {(["COP", "USD"] as Moneda[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMoneda(m)}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          style={{
                            backgroundColor: moneda === m ? th.chipActiveBg : "transparent",
                            color: moneda === m ? th.chipActiveText : th.chipText,
                          }}
                        >
                          {m} $
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: th.textSoft }}>
                    {getTxt(exp.resumen, lang)}
                  </p>

                  {incluyeList.length > 0 && (
                    <div className="space-y-1.5">
                      <span
                        className="text-[11px] font-bold uppercase tracking-wider block"
                        style={{ color: th.heading }}
                      >
                        {copy.included}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {incluyeList.map((inc, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border"
                            style={{
                              backgroundColor: th.surface,
                              borderColor: th.border,
                              color: th.textSoft,
                            }}
                          >
                            <span style={{ color: th.accent }}>✓</span>
                            <span>{inc}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Línea de Tiempo Vertical */}
                  {exp.itinerario && exp.itinerario.length > 0 && (
                    <div
                      className="p-4 rounded-2xl border space-y-3"
                      style={{
                        background: `linear-gradient(135deg, ${th.cardFrom}, ${th.cardTo})`,
                        borderColor: th.border,
                      }}
                    >
                      <h4
                        className="text-sm font-bold flex items-center gap-1.5"
                        style={{ fontFamily: th.fontTitle, color: th.heading }}
                      >
                        <span>🗺️</span>
                        <span>{copy.itineraryTitle}</span>
                      </h4>
                      <ol
                        className="relative border-l-2 ml-2 space-y-4 py-1"
                        style={{ borderColor: th.borderStrong }}
                      >
                        {exp.itinerario.map((paso, idx) => (
                          <li key={idx} className="pl-5 relative">
                            <span
                              className="absolute -left-[9px] top-1 w-4 h-4 rounded-full border-2"
                              style={{
                                backgroundColor: th.bg,
                                borderColor: th.accent,
                              }}
                              aria-hidden="true"
                            />
                            <div className="space-y-0.5">
                              <span
                                className="inline-block text-[11px] font-mono font-bold px-2 py-0.5 rounded-md border"
                                style={{
                                  backgroundColor: th.badgeBg,
                                  borderColor: th.badgeBorder,
                                  color: th.badgeText,
                                }}
                              >
                                {paso.hora}
                              </span>
                              <h5
                                className="text-sm font-bold pt-0.5"
                                style={{ fontFamily: th.fontTitle, color: th.dishTitle }}
                              >
                                {getTxt(paso.titulo, lang)}
                              </h5>
                              <p className="text-xs leading-relaxed" style={{ color: th.textMuted }}>
                                {getTxt(paso.detalle, lang)}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {llevarList.length > 0 && (
                    <div
                      className="p-3.5 rounded-2xl border space-y-1.5"
                      style={{ backgroundColor: th.surface, borderColor: th.border }}
                    >
                      <span className="text-[11px] font-bold block" style={{ color: th.heading }}>
                        {copy.whatToBring}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {llevarList.map((item, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-lg border text-xs"
                            style={{
                              backgroundColor: th.pillBg,
                              borderColor: th.border,
                              color: th.textSoft,
                            }}
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Barra Fija Inferior */}
                <div
                  className="p-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
                  style={{ backgroundColor: th.navBg, borderColor: th.border }}
                >
                  <div>
                    <span
                      className="block text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: th.textMuted }}
                    >
                      {copy.totalGroup} ({pax} Pax)
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span
                        className="text-xl font-bold tabular-nums bg-clip-text text-transparent"
                        style={{
                          fontFamily: th.fontTitle,
                          backgroundImage: th.priceGradient,
                        }}
                      >
                        {totalFormatted}
                      </span>
                      <span
                        className="text-xs font-semibold tabular-nums"
                        style={{ color: th.accent }}
                      >
                        ({perPersonFormatted} {copy.perPerson})
                      </span>
                    </div>
                  </div>

                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackAndOpen(exp, total)}
                    className="inline-flex items-center justify-center gap-2 py-3 px-5 rounded-2xl text-xs sm:text-sm font-bold active:scale-[0.99] transition-all"
                    style={{
                      background: th.btnGradient,
                      color: th.btnText,
                      boxShadow: th.btnShadow,
                    }}
                  >
                    <span>💬</span>
                    <span>{copy.bookCta}</span>
                  </a>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
