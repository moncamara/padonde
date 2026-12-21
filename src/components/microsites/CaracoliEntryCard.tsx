"use client";

import { Link } from "@/i18n/routing";

interface CaracoliEntryCardProps {
  href: string;
  locale: string;
}

/**
 * Tarjeta editorial de acceso al Micrositio oficial de Reserva Natural Caracolí dentro de PaDónde.
 */
export function CaracoliEntryCard({ href, locale }: CaracoliEntryCardProps) {
  const lang = (locale || "es").toLowerCase().slice(0, 2);

  const copy =
    lang === "en"
      ? {
          badge: "Official Microsite",
          title: "Explore Reserva Natural Caracolí",
          subtitle: "81 ha of rainforest · Plant Memories, Camera Traps & Store",
          cta: "Open Microsite",
        }
      : lang === "fr"
      ? {
          badge: "Microsite Officiel",
          title: "Explorer la Réserve Naturelle Caracolí",
          subtitle: "81 ha de forêt · Souvenirs, Pièges Photo & Boutique",
          cta: "Voir le Microsite",
        }
      : lang === "de"
      ? {
          badge: "Offizielles Microsite",
          title: "Reserva Natural Caracolí entdecken",
          subtitle: "81 ha Regenwald · Erinnerungsbaum, Kamerafallen & Shop",
          cta: "Microsite öffnen",
        }
      : {
          badge: "Micrositio Oficial",
          title: "Explora el Micrositio de Reserva Caracolí",
          subtitle: "81 ha de bosque · Bono Siembra Memorias, Cámaras Trampa & Tienda",
          cta: "Abrir Micrositio",
        };

  return (
    <Link
      href={href}
      className="w-full text-left p-4 rounded-2xl border border-[#D4AF37]/45 bg-gradient-to-r from-[#0B1F16] via-[#132B20] to-[#1B382B] hover:shadow-lg hover:border-[#D4AF37]/80 active:scale-[0.99] transition-all flex items-center justify-between gap-3 group no-underline"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#B68D2C] text-[#0B1F16] flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform text-2xl">
          🌿
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-serif text-base font-bold text-[#F3F0E8] truncate">
              {copy.title}
            </h3>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#D4AF37] shrink-0">
              🐆 {copy.badge}
            </span>
          </div>
          <p className="text-xs text-[#F3F0E8]/75 line-clamp-1 mt-0.5">
            {copy.subtitle}
          </p>
        </div>
      </div>

      <span className="shrink-0 text-xs font-bold px-3.5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B1F16] shadow-md group-hover:scale-105 transition-transform flex items-center gap-1.5">
        <span>{copy.cta}</span>
        <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}
