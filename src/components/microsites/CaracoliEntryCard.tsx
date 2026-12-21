"use client";

import { Link } from "@/i18n/routing";

interface CaracoliEntryCardProps {
  href: string;
  locale: string;
}

/**
 * Tarjeta editorial de acceso al micrositio de Reserva Natural Caracolí dentro de PaDónde.
 */
export function CaracoliEntryCard({ href, locale }: CaracoliEntryCardProps) {
  const lang = (locale || "es").toLowerCase().slice(0, 2);

  const copy =
    lang === "en"
      ? {
          title: "Reserva Natural Caracolí",
          subtitle: "81 ha of rainforest · Plant Memories, Camera Traps & Store",
          cta: "Explore",
        }
      : lang === "fr"
      ? {
          title: "Réserve Naturelle Caracolí",
          subtitle: "81 ha de forêt · Souvenirs, Pièges Photo & Boutique",
          cta: "Explorer",
        }
      : lang === "de"
      ? {
          title: "Reserva Natural Caracolí",
          subtitle: "81 ha Regenwald · Erinnerungsbaum, Kamerafallen & Shop",
          cta: "Entdecken",
        }
      : {
          title: "Reserva Natural Caracolí",
          subtitle: "81 ha de bosque · Siembra Memorias, Cámaras Trampa & Tienda",
          cta: "Explorar",
        };

  return (
    <Link
      href={href}
      className="w-full text-left p-4 rounded-2xl border border-[#D4AF37]/45 bg-gradient-to-r from-[#0B1F16] via-[#132B20] to-[#1B382B] hover:shadow-lg hover:border-[#D4AF37]/80 active:scale-[0.99] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 group no-underline"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#B68D2C] text-[#0B1F16] flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform text-xl">
          🌿
        </div>
        <div className="min-w-0">
          <h3 className="font-serif text-base font-bold text-[#F3F0E8] leading-snug">
            {copy.title}
          </h3>
          <p className="text-xs text-[#F3F0E8]/80 mt-0.5 leading-relaxed">
            {copy.subtitle}
          </p>
        </div>
      </div>

      <span className="shrink-0 w-full sm:w-auto justify-center text-xs font-bold px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B1F16] shadow-md group-hover:scale-[1.02] transition-transform flex items-center gap-1.5">
        <span>{copy.cta}</span>
        <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}
