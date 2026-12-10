"use client";

import { useTransition } from "react";
import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/routing";

const IDIOMAS = [
  { code: "es", label: "ES", flag: "🇨🇴" },
  { code: "en", label: "EN", flag: "🇬🇧" },
  { code: "fr", label: "FR", flag: "🇫🇷" },
  { code: "de", label: "DE", flag: "🇩🇪" },
];

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const currentLocale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function switchLocale(nextLocale: string) {
    if (nextLocale === currentLocale || isPending) return;
    let targetPath = pathname;
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("padonde_locale_switching", "true");
        sessionStorage.setItem("padonde_detail_lang_switched", "true");
        const search = window.location.search || "";
        const hash = window.location.hash || "";
        targetPath = `${pathname}${search}${hash}`;
      } catch {}
    }

    startTransition(() => {
      router.replace(targetPath, { locale: nextLocale, scroll: false });
    });
  }

  return (
    <div
      className={`flex items-center gap-1 bg-stone-light/60 p-1 rounded-full text-xs font-sans transition-opacity ${
        isPending ? "opacity-75" : ""
      } ${className}`.trim()}
    >
      {IDIOMAS.map(({ code, label }) => {
        const isActive = currentLocale === code;
        return (
          <button
            key={code}
            type="button"
            disabled={isPending}
            onClick={() => switchLocale(code)}
            className={[
              "px-2.5 py-1 rounded-full transition-all duration-150 font-medium cursor-pointer",
              isActive
                ? "bg-forest text-white shadow-sm"
                : "text-stone hover:text-forest",
            ].join(" ")}
            aria-label={`Cambiar a ${label}`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
