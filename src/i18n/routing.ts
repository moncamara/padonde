import { defineRouting } from "next-intl/routing";
import { createNavigation } from "next-intl/navigation";

export const routing = defineRouting({
  locales: ["es", "en", "fr", "de"],
  defaultLocale: "es",
  localePrefix: "always", // URLs tipo /es/minca, /en/minca, /fr/minca, /de/minca
  localeDetection: true, // Detecta idioma en la primera visita a / respetando URLs con prefijo y NEXT_LOCALE
});

export const { Link, redirect, usePathname, useRouter } = createNavigation(routing);
