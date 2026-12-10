"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getZona } from "@/constants";

interface RootZoneRedirectProps {
  locale: string;
}

/**
 * Redirección inteligente 100% cliente desde la raíz (/[locale]) hacia la última
 * zona preferida guardada en localStorage (`padonde_preferred_zone`), sin permisos GPS
 * y manteniendo la página raíz 100% estática (SSG).
 */
export function RootZoneRedirect({ locale }: RootZoneRedirectProps) {
  const router = useRouter();

  useEffect(() => {
    let targetSlug = "minca";
    try {
      const params = new URLSearchParams(window.location.search);
      const zonaUrl = params.get("zona")?.trim().toLowerCase();

      if (zonaUrl === "minca" || zonaUrl === "mendihuaca") {
        targetSlug = zonaUrl;
        localStorage.setItem("padonde_last_zone", targetSlug);
        localStorage.setItem("padonde_preferred_zone", targetSlug);
        localStorage.setItem("padonde_zona", targetSlug);
      } else {
        const saved =
          localStorage.getItem("padonde_last_zone") ||
          localStorage.getItem("padonde_preferred_zone") ||
          localStorage.getItem("padonde_zona");
        if (saved) {
          const normalized = saved.trim().toLowerCase();
          const zonaInfo = getZona(normalized);
          if (zonaInfo && zonaInfo.activa) {
            targetSlug = zonaInfo.slug;
          }
        }
      }
    } catch {
      // Fallback seguro a minca si localStorage está restringido
    }

    router.replace(`/${locale}/${targetSlug}`);
  }, [locale, router]);

  return (
    <main className="min-h-screen bg-cream flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="space-y-2 animate-pulse">
        <span className="text-3xl block">🌿</span>
        <p className="font-serif text-xl font-bold text-forest tracking-tight">
          PaDónde
        </p>
      </div>
    </main>
  );
}
