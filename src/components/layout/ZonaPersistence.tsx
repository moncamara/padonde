"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

interface ZonaPersistenceProps {
  zonaSlug: string;
}

const VALID_ZONES = new Set(["minca", "mendihuaca", "tayrona"]);

function readZoneFromCookie(): string | null {
  try {
    const match = document.cookie.match(/(?:^|;\s*)padonde_last_zone=([^;]+)/);
    return match && match[1] ? decodeURIComponent(match[1]).trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

/**
 * Componente cliente para persistencia de la última zona visitada
 * en localStorage y cookie, y redirección al arrancar desde PWA / acceso directo
 * instalado con start_url legado (sin interferir con navegación manual ni enlaces profundos).
 */
export function ZonaPersistence({ zonaSlug }: ZonaPersistenceProps) {
  const router = useRouter();

  useEffect(() => {
    try {
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as any).standalone === true;
      const pathname = window.location.pathname;
      const zoneRootMatch = pathname.match(
        /^\/(es|en|fr|de)\/(minca|mendihuaca|tayrona)\/?$/i
      );
      const alreadyBooted = sessionStorage.getItem("padonde_pwa_booted") === "1";

      // En arranque frío de PWA/acceso directo sobre la portada de una zona (nunca en enlaces profundos):
      if (isStandalone && !alreadyBooted && zoneRootMatch) {
        sessionStorage.setItem("padonde_pwa_booted", "1");
        const savedZone = (
          localStorage.getItem("padonde_last_zone") ||
          readZoneFromCookie() ||
          ""
        )
          .trim()
          .toLowerCase();

        if (savedZone && VALID_ZONES.has(savedZone) && savedZone !== zonaSlug) {
          const locale = zoneRootMatch[1].toLowerCase();
          router.replace(`/${locale}/${savedZone}`);
          return;
        }
      } else if (!alreadyBooted) {
        sessionStorage.setItem("padonde_pwa_booted", "1");
      }

      localStorage.setItem("padonde_last_zone", zonaSlug);
      localStorage.setItem("padonde_preferred_zone", zonaSlug);
      localStorage.setItem("padonde_zona", zonaSlug);
      document.cookie = `padonde_last_zone=${zonaSlug}; path=/; max-age=31536000; SameSite=Lax`;
      document.cookie = `padonde_zona=${zonaSlug}; path=/; max-age=31536000; SameSite=Lax`;
      if (typeof document !== "undefined") {
        document.documentElement.setAttribute("data-zona", zonaSlug);
      }
    } catch {
      // Ignorar fallos de almacenamiento en modos restringidos
    }
  }, [zonaSlug, router]);

  return null;
}
