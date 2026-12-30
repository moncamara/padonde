import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FeedTabsContainer } from "@/components/layout/FeedTabsContainer";
import { ZonaHeader } from "@/components/layout/ZonaHeader";
import { SearchProvider } from "@/context/SearchContext";
import { InstallPrompt } from "@/components/layout/InstallPrompt";
import { InstallAppButton } from "@/components/layout/InstallAppButton";
import { EmergenciasFooterLink } from "@/components/services/EmergenciasModal";
import { QRScanTracker } from "@/components/layout/QRScanTracker";
import { PullToRefreshTracker } from "@/components/layout/PullToRefreshTracker";
import { ZonaPersistence } from "@/components/layout/ZonaPersistence";
import { ProximoDestinoCard } from "@/components/events/ProximoDestinoCard";
import { TouristStories, type FeaturedStoryGroup } from "@/components/events/TouristStories";
import {
  getEventosByZona,
  getServiciosEsencialesByZona,
  getConfigTerritorialAsync,
  getStoriesConfigAsync,
} from "@/lib/supabase/queries";
import { getCategoria, getZona, whatsappLink, WHATSAPP_CONTACTO } from "@/constants";
import { esDestacadoVigente, esEventoVigente } from "@/lib/utils";
import { esZonaEnPreview } from "@/lib/preview";
import { getEventoTraducidoAsync } from "@/lib/translations/eventosTraducciones";
import { getTasaUsdCopAsync } from "@/lib/utils/trm";
import type { ZonaSlug } from "@/lib/types";
import type { Metadata } from "next";

interface ZonaPageProps {
  params: Promise<{ locale: string; zona: ZonaSlug }>;
}

// Revalidación ISR cada 1 hora (3600s) en el Edge CDN de Vercel con purga instantánea en publicaciones
export const revalidate = 3600;

export function generateStaticParams() {
  const zonas: ZonaSlug[] = ["minca", "mendihuaca", "tayrona"];
  return zonas.map((zona) => ({ zona }));
}

/** Metadata dinámica por zona e idioma — optimizada para búsquedas turísticas en Google */
export async function generateMetadata({ params }: ZonaPageProps): Promise<Metadata> {
  const { locale, zona: zonaSlug } = await params;
  const zona = getZona(zonaSlug);
  if (!zona) return {};

  const titles: Record<string, string> = {
    es: `PaDónde 🌿 Cartelera de ${zona.nombre} | Live Events & Tours`,
    en: `PaDónde 🌿 Things to do in ${zona.nombre} today — Live Events & Tours`,
    fr: `PaDónde 🌿 Agenda Touristique à ${zona.nombre} — Événements et Sorties`,
    de: `PaDónde 🌿 Live-Tourismus-Kalender in ${zona.nombre} — Events & Touren`,
  };

  const descriptions: Record<string, string> = {
    es: `Qué hacer hoy en ${zona.nombre}: eventos, música en vivo, talleres y tours. / Live tourist board: daily events, live music, workshops, wellness & local dining.`,
    en: `Discover what to do today in ${zona.nombre}, Sierra Nevada. Live tourist board: live music, workshops, wellness, tours, and authentic dining.`,
    fr: `Découvrez quoi faire aujourd'hui à ${zona.nombre}, Sierra Nevada. Agenda touristique en direct : musique live, ateliers, yoga, visites et restaurants.`,
    de: `Entdecke Aktivitäten heute in ${zona.nombre}, Sierra Nevada. Live-Tourismus-Kalender: Live-Musik, Workshops, Yoga, Touren und Restaurants.`,
  };

  const title = titles[locale] || titles.es;
  const description = descriptions[locale] || descriptions.es;
  const canonicalUrl = `https://padonde.lat/${locale}/${zonaSlug}`;
  const ogImageUrl = "https://padonde.lat/og-banner-padonde.jpg?v=2";

  return {
    metadataBase: new URL("https://padonde.lat"),
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        es: `https://padonde.lat/es/${zonaSlug}`,
        en: `https://padonde.lat/en/${zonaSlug}`,
        fr: `https://padonde.lat/fr/${zonaSlug}`,
        de: `https://padonde.lat/de/${zonaSlug}`,
      },
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
      locale: locale === "en" ? "en_US" : locale === "fr" ? "fr_FR" : locale === "de" ? "de_DE" : "es_CO",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 628,
          alt: "PaDónde — Cartelera turística - Live Events & Tours | Minca, Mendihuaca, Tayrona",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

/**
 * Página principal del feed por zona con soporte multi-idioma.
 * Consulta primero la base de datos de Supabase; si aún no está conectada
 * o no tiene registros, usa los datos mock como fallback transparente.
 */
export default async function ZonaPage({ params }: ZonaPageProps) {
  const { locale, zona: zonaSlug } = await params;
  const zona = getZona(zonaSlug);

  // Zonas inactivas (Tayrona, Taganga) → 404 para turistas.
  // Solo se abren en vista previa LOCAL (npm run dev + PREVIEW_ZONAS + sesión admin).
  const preview = Boolean(zona && !zona.activa && esZonaEnPreview(zona.slug));
  if (!zona || (!zona.activa && !preview)) notFound();

  setRequestLocale(locale);

  const tHeader = await getTranslations("header");
  const tFooter = await getTranslations("footer");
  const tWa = await getTranslations("whatsapp");

  // Obtener eventos, servicios esenciales, configuración territorial, historias y TRM 24h (100% SSG)
  const [eventosRaw, servicios, configTerritorial, storiesConfig, tasaUsdCop] = await Promise.all([
    getEventosByZona(zona.slug as ZonaSlug, { preview }),
    getServiciosEsencialesByZona(zona.slug as ZonaSlug, { preview }),
    getConfigTerritorialAsync(),
    getStoriesConfigAsync(),
    getTasaUsdCopAsync(),
  ]);
  let eventos = eventosRaw;

  // Si el idioma no es español, traducir dinámicamente títulos y descripciones
  if (locale !== "es" && eventos.length > 0) {
    eventos = await Promise.all(
      eventos.map((ev) => getEventoTraducidoAsync(ev, locale))
    );
  }

  const mensajeComercial = tWa("businessMessage", { zona: zona.nombre });
  const waComercialLink = whatsappLink(WHATSAPP_CONTACTO, mensajeComercial);

  // Datos estructurados Schema.org para indexación rica en Google
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TouristDestination",
        name: zona.nombre,
        description: zona.descripcion,
        touristType: ["Eco-tourism", "Adventure", "Culture", "Gastronomy"],
        containedInPlace: {
          "@type": "Place",
          name: "Sierra Nevada de Santa Marta",
          address: {
            "@type": "PostalAddress",
            addressRegion: "Magdalena",
            addressCountry: "CO",
          },
        },
      },
      {
        "@type": "ItemList",
        name: `Eventos y planes en ${zona.nombre}`,
        itemListElement: eventos.map((e, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: e.titulo,
          url: `https://padonde.lat/${locale}/${zonaSlug}/${e.id}`,
        })),
      },
    ],
  };

  // Construir historias agrupadas por comercio destacado o especial vigente (cada ficha con su propia galería)
  const especialesSet = new Set(storiesConfig.eventosEspecialesIds || []);
  const featuredStoryGroups: FeaturedStoryGroup[] = [];
  for (const ev of eventos) {
    if (!esEventoVigente(ev) || (!esDestacadoVigente(ev) && !especialesSet.has(ev.id))) {
      continue;
    }

    const fotos = new Set<string>();
    if (ev.imagen_url) fotos.add(ev.imagen_url);
    if (Array.isArray(ev.metadata_hospedaje?.galeria_fotos)) {
      for (const g of ev.metadata_hospedaje.galeria_fotos) {
        if (typeof g === "string" && g.trim()) fotos.add(g.trim());
      }
    }

    if (fotos.size === 0) continue;

    const catInfo = getCategoria(ev.tipo);
    const categoriaLabel =
      (locale === "en" ? catInfo?.labelEn : catInfo?.label) || ev.tipo;

    featuredStoryGroups.push({
      id: ev.id,
      href: `/${zonaSlug}/${ev.slug || ev.id}?utm_source=padonde&utm_medium=brujula_stories`,
      negocioNombre: ev.negocio?.nombre || ev.titulo,
      titulo: ev.titulo,
      categoriaLabel,
      fotos: Array.from(fotos),
    });
  }

  return (
    <main data-zona={zonaSlug} className="min-h-screen bg-cream page-enter">
      {/* Datos estructurados JSON-LD para Google Search */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Persistencia silenciosa de la última zona visitada para acceso directo PWA y retorno */}
      <ZonaPersistence zonaSlug={zonaSlug} />

      <SearchProvider>
        {/* Header fijo superior interactivo con selector de destino Minca/Mendihuaca, buscador colapsable, selector de idioma y compartir */}
        <ZonaHeader
          zonaNombre={zona.nombre}
          zonaSlug={zonaSlug}
          locale={locale}
        />

        {/* Feed principal y Servicios Esenciales con padding-top generoso para que el header fijo no monte las pestañas */}
        <div className="max-w-lg mx-auto px-4 pt-24 sm:pt-28 pb-6">
          <FeedTabsContainer
            eventos={eventos}
            servicios={servicios}
            zona={zonaSlug}
            zonaNombre={zona.nombre}
            configTerritorial={configTerritorial}
            tasaUsdCop={tasaUsdCop}
          />
        </div>
      </SearchProvider>

      {/* Footer — Módulo fijo de tránsito entre destinos + invitación a negocios */}
      <footer className="text-center py-6 px-4 pb-24 max-w-lg mx-auto">
        {/* Módulo de Tránsito Fijo ("Próximo Destino" / Cross-Selling Minca <-> Mendihuaca) */}
        <ProximoDestinoCard zonaActual={zonaSlug} />

        <div className="pt-4 space-y-2.5">
          <p className="font-sans text-sm text-stone-dark inline-flex items-center justify-center gap-1.5 flex-wrap">
            <span className="text-base select-none">
              {zonaSlug === "mendihuaca" ? "🌊" : zonaSlug === "tayrona" ? "🌴" : "🌿"}
            </span>
            <span className="font-medium">{tFooter("cta", { zona: zona.nombre })}</span>
            <a
              href={waComercialLink}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-terra hover:text-terra-dark underline underline-offset-4 decoration-terra/60 hover:decoration-terra transition-colors ml-0.5"
            >
              {tFooter("ctaLink")}
            </a>
          </p>

          {/* Acceso manual permanente a la instalación de la app */}
          <div className="mt-3 flex flex-col items-center gap-2.5">
            <InstallAppButton />
            <EmergenciasFooterLink />
          </div>
        </div>
      </footer>

      {/* Historias Efímeras con Mascota Animada Brújula-Sol (Zero-Noise UX) */}
      <TouristStories
        config={storiesConfig}
        featuredGroups={featuredStoryGroups}
        locale={locale}
      />

      {/* Acceso directo PWA discreto (sólo en móviles) */}
      <InstallPrompt />

      {/* Actualización al volver a la app y Pull-to-Refresh en móviles */}
      <PullToRefreshTracker />

      {/* Rastreador de escaneo físico QR con antifraude */}
      <Suspense fallback={null}>
        <QRScanTracker zonaSlug={zonaSlug} />
      </Suspense>
    </main>
  );
}
