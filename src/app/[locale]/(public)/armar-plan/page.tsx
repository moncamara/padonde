import { setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import {
  getConfigTerritorialAsync,
  getEventosByZona,
  getServiciosEsencialesByZona,
} from "@/lib/supabase/queries";
import { ArmadorPlanClient } from "@/components/plan/ArmadorPlanClient";

export const revalidate = 600;

export function generateStaticParams() {
  return [{ locale: "es" }, { locale: "en" }, { locale: "fr" }, { locale: "de" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const titles: Record<string, string> = {
    es: "Arma tu Plan & Ruta Ideal | PaDónde",
    en: "Build Your Ideal Route & Budget | PaDónde",
    fr: "Créez Votre Itinéraire Idéal | PaDónde",
    de: "Plane Deine Ideale Route | PaDónde",
  };
  return {
    title: titles[locale] || titles.es,
    description:
      "Planificador interactivo por presupuesto para Minca, Mendihuaca y Tayrona. Precios reales, cero comisiones y reserva directa por WhatsApp.",
  };
}

export default async function ArmarPlanPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [
    evMinca,
    evMendihuaca,
    evTayrona,
    servMinca,
    servMendihuaca,
    servTayrona,
    configTerritorial,
  ] = await Promise.all([
    getEventosByZona("minca"),
    getEventosByZona("mendihuaca"),
    getEventosByZona("tayrona"),
    getServiciosEsencialesByZona("minca"),
    getServiciosEsencialesByZona("mendihuaca"),
    getServiciosEsencialesByZona("tayrona"),
    getConfigTerritorialAsync(),
  ]);

  const ordenObj = (configTerritorial as any)?._ordenPublicoAliados || {};
  const alDiaIds: string[] = Array.from(
    new Set([
      ...(Array.isArray(ordenObj.alDiaIds) ? ordenObj.alDiaIds : []),
      ...(Array.isArray(ordenObj.alDiaPuntualIds) ? ordenObj.alDiaPuntualIds : []),
    ])
  );

  return (
    <ArmadorPlanClient
      initialLocale={locale}
      eventosPorZona={{
        minca: evMinca,
        mendihuaca: evMendihuaca,
        tayrona: evTayrona,
      }}
      serviciosPorZona={{
        minca: servMinca,
        mendihuaca: servMendihuaca,
        tayrona: servTayrona,
      }}
      alDiaIds={alDiaIds}
    />
  );
}
