import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ExpedicionesCatalog } from "@/components/events/ExpedicionesCatalog";
import { TEMAS_MENU, type TemaMenuId } from "@/components/menu/menuThemes";
import { getEventoById } from "@/lib/supabase/queries";
import type { Metadata } from "next";

interface ExpedicionesPageProps {
  params: Promise<{ locale: string; zona: string }>;
  searchParams?: Promise<{
    eventoId?: string;
    tema?: string;
    selector?: string;
  }>;
}

export const revalidate = 600;

export function generateStaticParams() {
  return [{ zona: "minca" }, { zona: "mendihuaca" }, { zona: "tayrona" }];
}

export async function generateMetadata({
  params,
  searchParams,
}: ExpedicionesPageProps): Promise<Metadata> {
  const { locale, zona } = await params;
  const search = searchParams ? await searchParams : {};

  let nombre = "Expediciones PaDónde";
  let description = "Catálogo interactivo de expediciones, birdwatching y trekking en 4 idiomas.";
  let fotoPrincipal = "https://padonde.lat/og-banner-padonde.jpg?v=2";

  if (search.eventoId) {
    const evento = await getEventoById(search.eventoId);
    if (evento) {
      nombre = evento.negocio?.nombre || evento.titulo;
      description = evento.descripcion || description;
      fotoPrincipal = evento.imagen_url || fotoPrincipal;
    }
  }

  return {
    metadataBase: new URL("https://padonde.lat"),
    title: `Expediciones & Tours · ${nombre} | PaDónde`,
    description,
    openGraph: {
      siteName: "PaDónde",
      title: `Expediciones & Tours · ${nombre} | PaDónde`,
      description,
      url: `https://padonde.lat/${locale}/${zona}/expediciones${
        search.eventoId ? `?eventoId=${encodeURIComponent(search.eventoId)}` : ""
      }`,
      type: "website",
      images: [{ url: fotoPrincipal, width: 1200, height: 630, alt: nombre }],
    },
  };
}

export default async function ExpedicionesPage({
  params,
  searchParams,
}: ExpedicionesPageProps) {
  const { locale, zona } = await params;
  const search = searchParams ? await searchParams : {};
  setRequestLocale(locale);

  if (!search.eventoId) {
    notFound();
  }

  const evento = await getEventoById(search.eventoId);
  const catalogData = evento?.metadata_hospedaje?.expediciones_data;

  if (!evento || !catalogData) {
    notFound();
  }

  const rawTema = (search.tema || evento.metadata_hospedaje?.menu_tema || "sierra") as TemaMenuId;
  const tema: TemaMenuId = TEMAS_MENU[rawTema] ? rawTema : "sierra";
  const mostrarSelectorTema = search.selector === "1" || search.selector === "true";

  return (
    <ExpedicionesCatalog
      data={catalogData}
      whatsapp={evento.negocio?.whatsapp || ""}
      nombreNegocio={evento.negocio?.nombre || evento.titulo}
      locale={locale}
      zonaSlug={zona}
      eventoId={evento.id}
      negocioId={evento.negocio_id}
      tema={tema}
      mostrarSelectorTema={mostrarSelectorTema}
      backUrl={`/${locale}/${zona}/${evento.id}`}
    />
  );
}
