import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { LuxuryRestaurantMenu } from "@/components/menu/LuxuryRestaurantMenu";
import { getTasaUsdCopAsync } from "@/lib/utils/trm";
import { TEMAS_MENU, type TemaMenuId } from "@/components/menu/menuThemes";
import { LAZY_CAT_MENU } from "@/data/menus/lazyCatMenu";
import { SILOCIBE_MENU } from "@/data/menus/silocibeMenu";
import { MAMO_MENU } from "@/data/menus/mamoMenu";
import { getEventoById } from "@/lib/supabase/queries";
import { extraerGoogleReviewUrl } from "@/lib/utils";
import type { PedidosMenuConfig } from "@/lib/types";

interface CartaPublicaPageProps {
  params: Promise<{ locale: string; id: string }>;
}

export const revalidate = 600;
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: CartaPublicaPageProps): Promise<Metadata> {
  const { locale, id } = await params;
  const evento = await getEventoById(id);

  if (!evento) {
    return {
      title: "Carta Digital | PaDónde",
    };
  }

  const dbMenu = evento.metadata_hospedaje?.menu_data as any;
  const nombre =
    dbMenu?.negocioNombre || evento.negocio?.nombre || evento.titulo;
  const subtitulo =
    dbMenu?.subtitulo?.[locale] ||
    dbMenu?.subtitulo?.es ||
    evento.descripcion ||
    `Carta Digital de ${nombre}`;
  const fotoPrincipal = evento.imagen_url
    ? evento.imagen_url.startsWith("http")
      ? evento.imagen_url
      : `https://padonde.lat${evento.imagen_url.startsWith("/") ? "" : "/"}${evento.imagen_url}`
    : "https://padonde.lat/og-banner-padonde.jpg?v=2";

  const segmento = evento.slug || evento.id;
  const canonicalUrl = `https://padonde.lat/${locale}/carta/${segmento}`;
  const title = `${nombre} · Carta Digital`;
  const description = String(subtitulo).slice(0, 160);

  return {
    metadataBase: new URL("https://padonde.lat"),
    title,
    description,
    openGraph: {
      siteName: nombre,
      title,
      description,
      url: canonicalUrl,
      type: "website",
      images: [
        {
          url: fotoPrincipal,
          width: 1200,
          height: 630,
          alt: `${nombre} — Carta Digital`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [fotoPrincipal],
    },
    alternates: {
      canonical: canonicalUrl,
      languages: {
        es: `https://padonde.lat/es/carta/${segmento}`,
        en: `https://padonde.lat/en/carta/${segmento}`,
        fr: `https://padonde.lat/fr/carta/${segmento}`,
        de: `https://padonde.lat/de/carta/${segmento}`,
      },
    },
  };
}

export default async function CartaPublicaPage({ params }: CartaPublicaPageProps) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  const evento = await getEventoById(id);
  if (!evento) {
    notFound();
  }

  const meta = evento.metadata_hospedaje;
  const rawPedidos = meta?.pedidos_config;
  const pedidosConfig: PedidosMenuConfig | undefined = rawPedidos
    ? {
        ...rawPedidos,
        linkPagoTarjeta: rawPedidos.linkPagoTarjeta || meta?.link_pago_tarjeta || undefined,
      }
    : undefined;

  const isSilocibe = evento.id === "08e4bfe7-8b1c-45a0-9efb-9cb0932b8d09";
  const isMamo = evento.id === "379566b8-036e-4b39-aaad-7a9fb8b7ae8e";
  const dbMenu = meta?.menu_data as any;

  let menuData = LAZY_CAT_MENU;
  if (dbMenu && Array.isArray(dbMenu.categorias) && dbMenu.categorias.length > 0) {
    menuData = {
      ...dbMenu,
      negocioNombre: dbMenu.negocioNombre || evento.negocio?.nombre || evento.titulo,
      whatsapp: dbMenu.whatsapp || evento.negocio?.whatsapp || "573218507204",
      googleMapsUrl:
        (evento.negocio as any)?.google_review_url ||
        meta?.google_review_url ||
        extraerGoogleReviewUrl((meta?.google_reputacion as any)?.maps_url) ||
        extraerGoogleReviewUrl((evento.negocio as any)?.google_maps_url) ||
        extraerGoogleReviewUrl(dbMenu.googleMapsUrl) ||
        (dbMenu.googleMapsUrl?.includes("writereview") ? dbMenu.googleMapsUrl : undefined) ||
        "",
      pdfOriginalUrl: dbMenu.pdfOriginalUrl || meta?.menu_url || "",
    };
  } else if (isSilocibe) {
    menuData = SILOCIBE_MENU;
  } else if (isMamo) {
    menuData = MAMO_MENU;
  } else {
    const nombreNegocio = evento.negocio?.nombre || evento.titulo || "Restaurante";
    menuData = {
      ...LAZY_CAT_MENU,
      id: `menu-${evento.id}`,
      negocioNombre: nombreNegocio,
      whatsapp: evento.negocio?.whatsapp || LAZY_CAT_MENU.whatsapp,
      googleMapsUrl:
        (evento.negocio as any)?.google_review_url ||
        meta?.google_review_url ||
        extraerGoogleReviewUrl((meta?.google_reputacion as any)?.maps_url) ||
        extraerGoogleReviewUrl((evento.negocio as any)?.google_maps_url) ||
        "",
      subtitulo: {
        es: `Carta Digital · ${nombreNegocio}`,
        en: `Digital Menu · ${nombreNegocio}`,
        fr: `Menu Digital · ${nombreNegocio}`,
        de: `Digitale Speisekarte · ${nombreNegocio}`,
      },
    };
  }

  const rawTema = meta?.menu_tema || dbMenu?.tema;
  const temaFinal: TemaMenuId =
    rawTema && rawTema in TEMAS_MENU ? (rawTema as TemaMenuId) : "fogon";
  const tasaUsdCop = await getTasaUsdCopAsync();

  return (
    <div className="w-full min-h-screen">
      <LuxuryRestaurantMenu
        key={temaFinal}
        initialLocale={locale}
        menu={menuData}
        tema={temaFinal}
        mostrarSelectorTema={false}
        embebido={false}
        soloMenu={true}
        zonaSlug="minca"
        eventoId={evento.id}
        pedidosConfig={pedidosConfig}
        tasaUsdCop={tasaUsdCop}
      />
    </div>
  );
}
