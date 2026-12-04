import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getEventoById } from "@/lib/supabase/queries";
import { getZona } from "@/constants";
import { getFechaYMDColombia } from "@/lib/utils";
import type { ZonaSlug } from "@/lib/types";
import { CajaDashboardClient } from "./CajaDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Caja & Cierre Diario | PaDónde",
  robots: { index: false, follow: false },
};

interface CajaPageProps {
  params: Promise<{ locale: string; zona: ZonaSlug; id: string }>;
}

export default async function CajaRestaurantePage({ params }: CajaPageProps) {
  const { zona: zonaSlug, id } = await params;
  const zona = getZona(zonaSlug);
  const rawEvento = await getEventoById(id);

  if (!rawEvento) {
    notFound();
  }

  const negocioNombre = rawEvento.negocio?.nombre || rawEvento.titulo;
  const tienePinConfigurado = Boolean(
    rawEvento.metadata_hospedaje?.pedidos_config?.pinCaja?.trim()
  );

  return (
    <CajaDashboardClient
      eventoId={rawEvento.id}
      negocioNombre={negocioNombre}
      tituloEvento={rawEvento.titulo}
      zonaNombre={zona?.nombre || "Minca"}
      fechaHoy={getFechaYMDColombia()}
      tienePinConfigurado={tienePinConfigurado}
    />
  );
}
