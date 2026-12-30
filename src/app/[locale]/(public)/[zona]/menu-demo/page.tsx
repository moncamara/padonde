import { setRequestLocale } from "next-intl/server";
import { LuxuryRestaurantMenu } from "@/components/menu/LuxuryRestaurantMenu";
import { getTasaUsdCopAsync } from "@/lib/utils/trm";
import { LAZY_CAT_MENU } from "@/data/menus/lazyCatMenu";
import { SILOCIBE_MENU } from "@/data/menus/silocibeMenu";
import { MAMO_MENU } from "@/data/menus/mamoMenu";
import { TEMAS_MENU, type TemaMenuId } from "@/components/menu/menuThemes";
import { getEventoById } from "@/lib/supabase/queries";
import { extraerGoogleReviewUrl } from "@/lib/utils";
import type { Metadata } from "next";

interface MenuDemoPageProps {
  params: Promise<{ locale: string; zona: string }>;
  searchParams?: Promise<{
    tema?: string;
    selector?: string;
    embebido?: string;
    eventoId?: string;
  }>;
}

export const revalidate = 600;

export function generateStaticParams() {
  return [{ zona: "minca" }, { zona: "mendihuaca" }, { zona: "tayrona" }];
}

export async function generateMetadata({
  params,
  searchParams,
}: MenuDemoPageProps): Promise<Metadata> {
  const { locale, zona } = await params;
  const search = searchParams ? await searchParams : {};

  let nombre = "Lazy Cat Minca";
  let subtitulo = "Hamburguesas de autor, cortes premium y coctelería.";
  let fotoPrincipal = "https://padonde.lat/og-banner-padonde.jpg?v=2";

  if (search.eventoId) {
    const evento = await getEventoById(search.eventoId);
    if (evento) {
      const dbMenu = evento.metadata_hospedaje?.menu_data as any;
      nombre =
        dbMenu?.negocioNombre ||
        evento.negocio?.nombre ||
        evento.titulo;
      subtitulo =
        dbMenu?.subtitulo?.[locale] ||
        dbMenu?.subtitulo?.es ||
        evento.descripcion ||
        subtitulo;
      fotoPrincipal =
        evento.imagen_url ||
        fotoPrincipal;
    }
    if (search.eventoId === "08e4bfe7-8b1c-45a0-9efb-9cb0932b8d09") {
      nombre = "Silocibe Gastro Bar y Mirador";
      subtitulo = "Mirador Panorámico, Sushi Bar, Hamburguesas de Autor y Coctelería en Minca.";
    }
  }

  const titles: Record<string, string> = {
    es: `Carta Digital Gastronómica · ${nombre} | PaDónde`,
    en: `Digital Gastronomic Menu · ${nombre} | PaDónde`,
    fr: `Menu Gastronomique Digital · ${nombre} | PaDónde`,
    de: `Digitale Speisekarte · ${nombre} | PaDónde`,
  };

  const title = titles[locale] || titles.es;
  const description = `Descubre la carta gastronómica de ${nombre}. ${subtitulo}`;
  const querySuffix = search.eventoId ? `?eventoId=${encodeURIComponent(search.eventoId)}` : "";
  const canonicalUrl = `https://padonde.lat/${locale}/${zona}/menu-demo${querySuffix}`;

  return {
    metadataBase: new URL("https://padonde.lat"),
    title,
    description,
    openGraph: {
      siteName: "PaDónde",
      title,
      description,
      url: canonicalUrl,
      type: "website",
      images: [
        {
          url: fotoPrincipal,
          width: 1200,
          height: 630,
          alt: `${nombre} — Carta Digital PaDónde`,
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
        es: `https://padonde.lat/es/${zona}/menu-demo${querySuffix}`,
        en: `https://padonde.lat/en/${zona}/menu-demo${querySuffix}`,
        fr: `https://padonde.lat/fr/${zona}/menu-demo${querySuffix}`,
        de: `https://padonde.lat/de/${zona}/menu-demo${querySuffix}`,
      },
    },
  };
}

export default async function MenuDemoPage({
  params,
  searchParams,
}: MenuDemoPageProps) {
  const { locale, zona } = await params;
  const search = searchParams ? await searchParams : {};
  setRequestLocale(locale);

  // 1. Obtener la carta y el tema configurado por el admin en la base de datos
  let temaAsignado: TemaMenuId | undefined = undefined;
  let menuData = LAZY_CAT_MENU;
  let pedidosConfig = undefined as import("@/lib/types").PedidosMenuConfig | undefined;
  let esSoloMenu = false;
  let targetEventoId = search.eventoId || "a9cb4306-82f5-4784-b6d3-546b6d10f5ec";
  let targetZonaSlug = zona || "minca";

  // A) Si viene un eventoId específico en el enlace
  if (search.eventoId) {
    const isSilocibe =
      search.eventoId === "08e4bfe7-8b1c-45a0-9efb-9cb0932b8d09";
    const isMamo =
      search.eventoId === "379566b8-036e-4b39-aaad-7a9fb8b7ae8e";
    const evento = await getEventoById(search.eventoId);
    if (evento?.metadata_hospedaje?.solo_menu) {
      esSoloMenu = true;
    }
    const rawPedidos = evento?.metadata_hospedaje?.pedidos_config;
    const linkTarjetaMeta = evento?.metadata_hospedaje?.link_pago_tarjeta;
    pedidosConfig = rawPedidos
      ? {
          ...rawPedidos,
          linkPagoTarjeta: rawPedidos.linkPagoTarjeta || linkTarjetaMeta || undefined,
        }
      : undefined;
    const dbMenu = evento?.metadata_hospedaje?.menu_data as any;
    const esMenuSilocibeIncompleto =
      isSilocibe && (!dbMenu?.categorias || dbMenu.categorias.length < 12);
    const esMenuMamoDesactualizado =
      isMamo &&
      (!dbMenu?.categorias ||
        JSON.stringify(dbMenu).includes("olaclick.app") ||
        JSON.stringify(dbMenu).includes("ChIJjSNaqonx9I4RdLlrzzu3aBs"));

    if (evento && dbMenu && !esMenuSilocibeIncompleto && !esMenuMamoDesactualizado) {
      menuData = {
        ...(dbMenu as any),
        negocioNombre:
          (dbMenu as any)?.negocioNombre ||
          evento.negocio?.nombre ||
          evento.titulo,
        whatsapp:
          (dbMenu as any)?.whatsapp ||
          evento.negocio?.whatsapp ||
          "573218507204",
        googleMapsUrl:
          (evento.negocio as any)?.google_review_url ||
          evento.metadata_hospedaje?.google_review_url ||
          extraerGoogleReviewUrl((evento.metadata_hospedaje?.google_reputacion as any)?.maps_url) ||
          extraerGoogleReviewUrl((evento.negocio as any)?.google_maps_url) ||
          extraerGoogleReviewUrl((dbMenu as any)?.googleMapsUrl) ||
          ((dbMenu as any)?.googleMapsUrl?.includes("writereview")
            ? (dbMenu as any).googleMapsUrl
            : undefined) ||
          (isSilocibe
            ? "https://search.google.com/local/writereview?placeid=ChIJKy680-Lx9I4Rk89-h79nh9s"
            : ""),
        pdfOriginalUrl:
          (dbMenu as any)?.pdfOriginalUrl ||
          evento.metadata_hospedaje?.menu_url ||
          (isSilocibe
            ? "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos/silocibe-menu-oficial-minca.pdf"
            : isMamo
            ? "https://mamo.ola.click/"
            : ""),
      };
    } else if (isSilocibe) {
      menuData = SILOCIBE_MENU;
    } else if (isMamo) {
      menuData = MAMO_MENU;
    } else if (evento) {
      // Si el restaurante existe pero aún está pendiente de guardar su JSON personalizado
      const nombreNegocio = evento.negocio?.nombre || evento.titulo || "Restaurante";
      menuData = {
        ...LAZY_CAT_MENU,
        id: "menu-" + nombreNegocio.toLowerCase().replace(/\s+/g, "-"),
        negocioNombre: nombreNegocio,
        googleMapsUrl:
          (evento.negocio as any)?.google_review_url ||
          evento.metadata_hospedaje?.google_review_url ||
          extraerGoogleReviewUrl((evento.metadata_hospedaje?.google_reputacion as any)?.maps_url) ||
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
    const metaTema =
      evento?.metadata_hospedaje?.menu_tema ||
      (evento?.metadata_hospedaje?.menu_data as any)?.tema ||
      (isSilocibe ? "oro" : undefined);
    if (metaTema && metaTema in TEMAS_MENU) {
      temaAsignado = metaTema as TemaMenuId;
    }
  }

  // B) Si no hay tema definido por eventoId en la BD (o estamos en el estudio general sin eventoId), usar ?tema= de la URL
  if ((!temaAsignado || !search.eventoId) && search.tema && search.tema in TEMAS_MENU) {
    temaAsignado = search.tema as TemaMenuId;
  }

  // C) Consultar el evento oficial de Lazy Cat Minca en la base de datos
  if (!temaAsignado) {
    const eventoLazy = await getEventoById("a9cb4306-82f5-4784-b6d3-546b6d10f5ec");
    if (eventoLazy?.metadata_hospedaje?.menu_data) {
      menuData = eventoLazy.metadata_hospedaje.menu_data as any;
    }
    const metaTemaLazy = eventoLazy?.metadata_hospedaje?.menu_tema;
    if (metaTemaLazy && metaTemaLazy in TEMAS_MENU) {
      temaAsignado = metaTemaLazy as TemaMenuId;
    }
  }

  // D) Fallback por defecto si aún no tuviera tema guardado
  const temaFinal: TemaMenuId = temaAsignado || "fogon";

  const esEmbebido = search.embebido === "true" || search.embebido === "1";

  // El selector de temas flotante NUNCA se muestra al comensal o cliente público.
  // Solo se activa si el administrador lo solicita expresamente con ?selector=true para pruebas.
  const mostrarSelector = search.selector === "true";
  const tasaUsdCop = await getTasaUsdCopAsync();

  return (
    <div className="w-full min-h-screen">
      <LuxuryRestaurantMenu
        key={temaFinal}
        initialLocale={locale}
        menu={menuData}
        tema={temaFinal}
        mostrarSelectorTema={!esEmbebido && mostrarSelector}
        embebido={esEmbebido}
        soloMenu={esSoloMenu}
        zonaSlug={targetZonaSlug}
        eventoId={targetEventoId}
        pedidosConfig={pedidosConfig}
        tasaUsdCop={tasaUsdCop}
      />
    </div>
  );
}
