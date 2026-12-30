"use client";

import { useState, useEffect, useRef } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Link } from "@/i18n/routing";
import { EventFeed } from "@/components/events/EventFeed";
import { ServiciosList } from "@/components/services/ServiciosList";
import { TabsDestinos } from "@/components/layout/TabsDestinos";
import type { EventoConNegocio, ServicioEsencial } from "@/lib/types";
import type { TerritorialUXConfig } from "@/constants";
import { trackEvent, trackTabChange } from "@/lib/analytics";

interface FeedTabsContainerProps {
  eventos: EventoConNegocio[];
  servicios: ServicioEsencial[];
  zona: string;
  zonaNombre: string;
  configTerritorial?: Record<string, TerritorialUXConfig>;
  tasaUsdCop?: number;
}

export function FeedTabsContainer({
  eventos,
  servicios,
  zona,
  zonaNombre,
  configTerritorial,
  tasaUsdCop,
}: FeedTabsContainerProps) {
  const t = useTranslations("essentialServices");
  const locale = useLocale();
  const [tabActiva, setTabActiva] = useState<"eventos" | "servicios">("eventos");
  const [categoriaServicios, setCategoriaServicios] = useState<string>("todas");
  const tabsRef = useRef<HTMLDivElement | null>(null);

  const scrollAlInicioServicios = () => {
    if (typeof window === "undefined") return;
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (tabsRef.current) {
          tabsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }, 40);
    });
  };

  useEffect(() => {
    const urlTab = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") : null;
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    const isServicioHash = hash.startsWith("#servicio-");

    if (urlTab === "servicios" || isServicioHash) {
      setTabActiva("servicios");
      try {
        sessionStorage.setItem("padonde_tab_activa", "servicios");
      } catch {}
      if (urlTab === "servicios" && !isServicioHash) {
        scrollAlInicioServicios();
      }
    } else if (urlTab === "eventos") {
      setTabActiva("eventos");
      try {
        sessionStorage.setItem("padonde_tab_activa", "eventos");
      } catch {}
    } else {
      try {
        const saved = sessionStorage.getItem("padonde_tab_activa");
        if (saved === "eventos" || saved === "servicios") {
          setTabActiva(saved);
        }
      } catch {}
    }

    if (isServicioHash) {
      setTimeout(() => {
        const elId = hash.slice(1);
        const el = document.getElementById(elId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 400);
    }
  }, [locale, zona]);

  const handleSwitchTab = (nuevaTab: "eventos" | "servicios") => {
    if (nuevaTab !== tabActiva) {
      setTabActiva(nuevaTab);
      try {
        sessionStorage.setItem("padonde_tab_activa", nuevaTab);
        if (typeof window !== "undefined") {
          const url = new URL(window.location.href);
          if (nuevaTab === "servicios") {
            url.searchParams.set("tab", "servicios");
          } else {
            url.searchParams.delete("tab");
          }
          window.history.replaceState(null, "", url.toString());
        }
      } catch {}
      trackTabChange(nuevaTab, zonaNombre);
    }
    if (nuevaTab === "servicios") {
      scrollAlInicioServicios();
    }
  };

  const handleIrATransporte = () => {
    setCategoriaServicios("transporte");
    handleSwitchTab("servicios");
    scrollAlInicioServicios();
  };

  const mostrarArmadorEnLocalOConfig =
    process.env.NODE_ENV === "development" ||
    Boolean((configTerritorial as any)?._armadorRutasVisible === true);

  const labelTabArmador =
    locale === "en"
      ? "Build Plan"
      : locale === "fr"
      ? "Créer Plan"
      : locale === "de"
      ? "Route Planen"
      : "Armar Plan";

  return (
    <div ref={tabsRef} className="scroll-mt-4 space-y-4 sm:space-y-5">
      {/* 1. Selector Multizona Horizontal (Minca, Mendihuaca, etc.) */}
      <TabsDestinos zonaActiva={zona} locale={locale} />

      {/* 2. Switcher Superior de Pestañas (Cartelera vs. Info Útil + Tab Lujo Armar Plan) */}
      <div className="flex items-center gap-1.5 p-1.5 bg-stone-light/50 rounded-2xl border border-stone-light/70 max-w-md mx-auto shadow-2xs">
        <button
          id="tab-btn-cartelera"
          type="button"
          onClick={() => handleSwitchTab("eventos")}
          className={[
            "flex-1 py-2 px-2.5 rounded-xl font-sans text-[11px] sm:text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center justify-center gap-1 min-w-0",
            tabActiva === "eventos"
              ? "bg-forest text-white font-bold shadow-xs"
              : "bg-white text-stone-dark hover:text-forest font-medium shadow-2xs",
          ].join(" ")}
          aria-selected={tabActiva === "eventos"}
          role="tab"
        >
          <span className="shrink-0">{zona === "mendihuaca" ? "🌊" : "🌿"}</span>
          <span className="truncate">{t("tabCartelera")}</span>
        </button>

        <button
          id="tab-btn-servicios"
          type="button"
          onClick={() => handleSwitchTab("servicios")}
          className={[
            "flex-1 py-2 px-2.5 rounded-xl font-sans text-[11px] sm:text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center justify-center gap-1 min-w-0",
            tabActiva === "servicios"
              ? "bg-forest text-white font-bold shadow-xs"
              : "bg-white text-stone-dark hover:text-forest font-medium shadow-2xs",
          ].join(" ")}
          aria-selected={tabActiva === "servicios"}
          role="tab"
        >
          <span className="shrink-0">💡</span>
          <span className="truncate">{t("tabServicios")}</span>
        </button>

        {mostrarArmadorEnLocalOConfig && (
          <Link
            id="tab-btn-armador"
            href={`/armar-plan?zona=${encodeURIComponent(zona)}`}
            onClick={() =>
              trackEvent("armador_ruta_open", {
                origen: "tab_superior",
                region_destino: zona,
              })
            }
            className="relative flex-1 py-2 px-2.5 rounded-xl font-sans text-[11px] sm:text-xs font-bold transition-all duration-200 cursor-pointer flex items-center justify-center gap-1 min-w-0 bg-gradient-to-br from-[#1A1D26] via-[#0E1016] to-[#08090C] text-[#F6E27A] border border-[#D4AF37]/70 shadow-[0_2px_14px_rgba(212,175,55,0.28)] hover:border-[#F6E27A] hover:shadow-[0_4px_20px_rgba(212,175,55,0.4)] active:scale-[0.98]"
          >
            <span className="shrink-0">✨</span>
            <span className="truncate bg-gradient-to-r from-[#FFFFFF] via-[#F6E27A] to-[#D4AF37] bg-clip-text text-transparent">
              {labelTabArmador}
            </span>
          </Link>
        )}
      </div>

      {/* Contenido según la pestaña activa */}
      {tabActiva === "eventos" ? (
        <EventFeed
          eventos={eventos}
          zona={zona}
          configTerritorial={configTerritorial}
          onIrATransporte={handleIrATransporte}
          tasaUsdCop={tasaUsdCop}
        />
      ) : (
        <ServiciosList
          servicios={servicios}
          zonaNombre={zonaNombre}
          zonaSlug={zona}
          categoriaActiva={categoriaServicios}
          onCategoriaChange={setCategoriaServicios}
        />
      )}
    </div>
  );
}
