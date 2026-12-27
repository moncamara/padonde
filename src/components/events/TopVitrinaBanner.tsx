"use client";

import { Link } from "@/i18n/routing";
import { trackEvent } from "@/lib/analytics";

export interface TopVitrinaItem {
  id: string;
  href: string;
  nombre: string;
  categoriaLabel: string;
  titulo: string;
}

interface TopVitrinaBannerProps {
  region: string;
  locale: string;
  items: TopVitrinaItem[];
}

/**
 * Cintillo editorial inferior fijo (sticky bottom) en verde casi negro con acentos dorado y plateado.
 * Se activa automáticamente en cualquier región cuando existan destacados vigentes.
 * 100% CSS GPU-accelerated (cero timers JS, cero layout shift).
 */
export function TopVitrinaBanner({ region, locale, items }: TopVitrinaBannerProps) {
  if (!items || items.length === 0) return null;

  const lang = (locale || "es").toLowerCase().slice(0, 2);

  const renderTrack = (isDuplicate: boolean) => (
    <div
      className="flex flex-row flex-nowrap items-center shrink-0 whitespace-nowrap"
      aria-hidden={isDuplicate ? "true" : undefined}
    >
      {items.map((item) => (
        <Link
          key={`${isDuplicate ? "dup-" : ""}${item.id}`}
          href={item.href}
          tabIndex={isDuplicate ? -1 : undefined}
          onClick={() =>
            trackEvent("click_cintillo_destacado", {
              aliado_nombre: item.nombre,
              categoria: item.categoriaLabel,
              evento_id: item.id,
              region_destino: region,
              locale: lang,
            })
          }
          className="inline-flex items-center gap-2 px-5 h-9 text-[11px] sm:text-xs text-[#E2E8F0] hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0 no-underline"
        >
          <span className="text-[#D4AF37] text-[10px]" aria-hidden="true">
            ✦
          </span>
          <span className="font-semibold uppercase tracking-wider text-[10px] text-[#D4AF37]">
            {item.categoriaLabel}
          </span>
          <span className="text-[#94A3B8]/50" aria-hidden="true">
            ·
          </span>
          <span className="font-serif font-bold text-[#F1F5F9]">
            {item.nombre}
          </span>
          <span className="text-[#CBD5E1]/75 hidden sm:inline">
            — {item.titulo}
          </span>
          <span className="text-[#D4AF37] text-[11px]" aria-hidden="true">
            →
          </span>
        </Link>
      ))}
    </div>
  );

  return (
    <aside
      aria-label="Destacados en la región"
      className="group fixed bottom-0 left-0 right-0 z-40 h-9 bg-gradient-to-r from-[#060E0A] via-[#0B1711] to-[#060E0A] backdrop-blur-md border-t border-[#D4AF37]/50 overflow-hidden flex items-center shadow-[0_-6px_20px_rgba(0,0,0,0.28)]"
    >
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-[#060E0A] to-transparent z-10" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#060E0A] to-transparent z-10" />

      <div className="animate-padonde-marquee">
        {renderTrack(false)}
        {renderTrack(true)}
      </div>
    </aside>
  );
}
