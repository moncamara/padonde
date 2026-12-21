import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { CaracoliMicrositeClient } from "@/components/microsites/CaracoliMicrositeClient";
import { getEventoById } from "@/lib/supabase/queries";
import type { Metadata } from "next";

const CARACOLI_EVENTO_ID = "095f2e5e-c5d5-4acd-b9e1-84d4760df3ba";
const CARACOLI_NEGOCIO_ID = "f983e7a9-844c-475f-bd78-86fc7d9a56e0";
const CARACOLI_EVENTO_SLUG =
  "reserva-natural-caracoli-73-hectareas-de-bosque-jaguar-conservacion-en-minca";

const FALLBACK_IMAGEN =
  "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos/1797534657568-2kyn4ju.webp";
const FALLBACK_VIDEO =
  "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/videos/1797535306470-l205szi.mp4";
const FALLBACK_GALERIA = [
  "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos/1797534925907-osrhdq3.webp",
  "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos/1797534927184-afo585k.webp",
];
const FALLBACK_MAPS =
  "https://www.google.com/maps/place/Reserva+Natural+Caracol%C3%AD/@11.113305,-74.1287857,17z/data=!3m1!4b1!4m6!3m5!1s0x8ef4f74bf6a14be1:0x2c5da01be2cd4419!8m2!3d11.113305!4d-74.1287857!16s%2Fg%2F11hbqk8fmv?entry=ttu";
const FALLBACK_REVIEW =
  "https://search.google.com/local/writereview?placeid=ChIJ4Uuh9kv39I4RGUTN4hugXSw";

interface CaracoliPageProps {
  params: Promise<{ locale: string; zona: string }>;
}

export const revalidate = 3600;

export function generateStaticParams() {
  return [{ zona: "minca" }];
}

export async function generateMetadata({
  params,
}: CaracoliPageProps): Promise<Metadata> {
  const { locale, zona } = await params;
  const evento = await getEventoById(CARACOLI_EVENTO_ID);
  const imagen = evento?.imagen_url || FALLBACK_IMAGEN;

  return {
    metadataBase: new URL("https://padonde.lat"),
    title: "Reserva Natural Caracolí · 73 Hectáreas de Bosque y Jaguar en Minca | PaDónde",
    description:
      "Micrositio oficial de Reserva Natural Caracolí en Minca: 73 hectáreas de bosque húmedo tropical, conservación de jaguares, voluntariado, donaciones y tienda oficial.",
    openGraph: {
      siteName: "PaDónde",
      title: "Reserva Natural Caracolí · Minca | PaDónde",
      description:
        "73 hectáreas de bosque húmedo tropical en la Sierra Nevada de Santa Marta. Conservación, Educación e Inspiración.",
      url: `https://padonde.lat/${locale}/${zona}/caracoli`,
      type: "website",
      images: [
        {
          url: imagen,
          width: 1200,
          height: 630,
          alt: "Reserva Natural Caracolí — Minca",
        },
      ],
    },
  };
}

export default async function CaracoliPage({ params }: CaracoliPageProps) {
  const { locale, zona } = await params;
  setRequestLocale(locale);

  if (zona !== "minca") {
    notFound();
  }

  const evento = await getEventoById(CARACOLI_EVENTO_ID);
  const meta = (evento?.metadata_hospedaje || {}) as Record<string, any>;
  const googleRep = (meta.google_reputacion || {}) as Record<string, any>;

  const galeriaFotos: string[] = Array.isArray(meta.galeria_fotos) && meta.galeria_fotos.length > 0
    ? meta.galeria_fotos
    : FALLBACK_GALERIA;

  const backSlug = evento?.slug || CARACOLI_EVENTO_SLUG;

  return (
    <CaracoliMicrositeClient
      locale={locale}
      zonaSlug={zona}
      eventoId={evento?.id || CARACOLI_EVENTO_ID}
      negocioId={evento?.negocio_id || CARACOLI_NEGOCIO_ID}
      whatsapp={evento?.negocio?.whatsapp || "573132875698"}
      imagenPrincipal={evento?.imagen_url || FALLBACK_IMAGEN}
      videoUrl={evento?.video_url || FALLBACK_VIDEO}
      galeriaFotos={galeriaFotos}
      googleRating={Number(googleRep.rating || evento?.negocio?.google_rating || 4.5)}
      googleReviewsCount={Number(
        googleRep.total_reviews || evento?.negocio?.google_total_reviews || 33
      )}
      googleMapsUrl={String(googleRep.maps_url || evento?.negocio?.google_maps_url || FALLBACK_MAPS)}
      googleReviewUrl={String(
        meta.google_review_url || evento?.negocio?.google_review_url || FALLBACK_REVIEW
      )}
      backUrl={`/${zona}/${backSlug}`}
    />
  );
}
