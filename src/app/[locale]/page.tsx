import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { RootZoneRedirect } from "@/components/layout/RootZoneRedirect";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * Entrada raíz estática (SSG) con redirección inteligente 100% cliente
 * hacia la última zona preferida (`padonde_preferred_zone`), o Minca por defecto.
 */
export default async function LocalePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <RootZoneRedirect locale={locale} />;
}
