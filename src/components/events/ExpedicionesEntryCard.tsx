"use client";

import Link from "next/link";
import { TEMAS_MENU, type TemaMenuId } from "@/components/menu/menuThemes";

interface ExpedicionesEntryCardProps {
  href: string;
  businessName: string;
  totalExpediciones: number;
  locale: string;
  tema?: TemaMenuId | null;
}

/**
 * Tarjeta compacta de acceso al Catálogo Interactivo de Expediciones (1:1 con RestaurantMenuSection).
 */
export function ExpedicionesEntryCard({
  href,
  businessName,
  totalExpediciones,
  locale,
  tema = "sierra",
}: ExpedicionesEntryCardProps) {
  const th = TEMAS_MENU[tema || "sierra"] ?? TEMAS_MENU.sierra;
  const lang = (locale || "es").toLowerCase().slice(0, 2);

  const copy =
    lang === "en"
      ? {
          title: "Interactive Expeditions Catalog",
          subtitle: `${totalExpediciones} curated tours in 4 languages • Live group quote (1-4 pax)`,
          cta: "Explore Tours",
        }
      : lang === "fr"
      ? {
          title: "Catalogue Interactif d'Expéditions",
          subtitle: `${totalExpediciones} circuits en 4 langues • Devis en direct (1-4 pers.)`,
          cta: "Explorer",
        }
      : lang === "de"
      ? {
          title: "Interaktiver Expeditions-Katalog",
          subtitle: `${totalExpediciones} Touren in 4 Sprachen • Live-Gruppenpreis (1-4 Pers.)`,
          cta: "Entdecken",
        }
      : {
          title: "Catálogo Interactivo de Expediciones",
          subtitle: `${totalExpediciones} rutas en 4 idiomas • Cotizador en vivo (1-4 pax)`,
          cta: "Ver Expediciones",
        };

  return (
    <Link
      href={href}
      aria-label={`${copy.title} — ${businessName}`}
      className="w-full text-left p-4 rounded-2xl border hover:shadow-lg active:scale-[0.99] transition-all flex items-center justify-between gap-3 cursor-pointer group no-underline"
      style={{
        background: `linear-gradient(135deg, ${th.cardFrom}, ${th.cardTo})`,
        borderColor: th.borderStrong,
        boxShadow: th.cardShadow,
      }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0 shadow-md group-hover:scale-105 transition-transform"
          style={{ background: th.btnGradient, color: th.btnText }}
        >
          🧭
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3
              className="text-base font-bold truncate transition-colors"
              style={{ fontFamily: th.fontTitle, color: th.dishTitle }}
            >
              {copy.title}
            </h3>
            <span
              className="text-[10px] font-sans font-semibold px-2 py-0.5 rounded-full border shrink-0"
              style={{
                backgroundColor: th.badgeBg,
                borderColor: th.badgeBorder,
                color: th.badgeText,
              }}
            >
              {th.emoji} {th.nombre}
            </span>
          </div>
          <p
            className="text-xs line-clamp-1 mt-0.5 font-serif italic"
            style={{ color: th.textMuted }}
          >
            {copy.subtitle}
          </p>
        </div>
      </div>

      <span
        className="shrink-0 font-serif text-xs font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-md group-hover:scale-105 flex items-center gap-1.5 pointer-events-none"
        style={{ background: th.btnGradient, color: th.btnText }}
      >
        <span>{th.emoji}</span>
        <span>{copy.cta}</span>
      </span>
    </Link>
  );
}
