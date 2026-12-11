import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/routing";
import { AdminNav } from "../AdminNav";
import { AdminHistoriasView } from "./AdminHistoriasView";
import { getStoriesConfigAsync } from "@/lib/supabase/queries";
import type { KitRedesEvento } from "./KitRedesStoriesGenerator";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Historias Efímeras & Brújula-Sol — PaDónde Admin",
  description: "Panel de control de historias efímeras y mascota animada Brújula-Sol.",
};

export default async function AdminHistoriasPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/admin/login", locale });
  }

  const [initialConfig, { data: eventosRaw }] = await Promise.all([
    getStoriesConfigAsync(),
    supabase
      .from("eventos")
      .select(`
        id,
        slug,
        titulo,
        descripcion,
        tipo,
        categorias,
        precio,
        precio_moneda,
        fecha_inicio,
        fecha_fin,
        imagen_url,
        destacado,
        metadata_hospedaje,
        negocio:negocios (
          id,
          nombre
        ),
        zona:zonas (
          slug,
          nombre
        )
      `)
      .eq("activo", true)
      .order("destacado", { ascending: false })
      .order("fecha_inicio", { ascending: true })
      .limit(150),
  ]);

  const eventos: KitRedesEvento[] = (eventosRaw || []).map((e: any) => ({
    id: e.id,
    slug: e.slug ?? null,
    titulo: e.titulo,
    descripcion: e.descripcion ?? null,
    tipo: e.tipo || "tours",
    categorias: e.categorias ?? null,
    precio: Number(e.precio || 0),
    precio_moneda: e.precio_moneda ?? "COP",
    fecha_inicio: e.fecha_inicio,
    fecha_fin: e.fecha_fin ?? null,
    imagen_url: e.imagen_url ?? null,
    destacado: Boolean(e.destacado),
    es_recurrente: e.metadata_hospedaje?.horario?.es_recurrente ?? null,
    dias_recurrentes: e.metadata_hospedaje?.horario?.dias_semana ?? null,
    metadata_hospedaje: e.metadata_hospedaje ?? null,
    negocio: Array.isArray(e.negocio) ? e.negocio[0] ?? null : e.negocio ?? null,
    zona: Array.isArray(e.zona) ? e.zona[0] ?? null : e.zona ?? null,
  }));

  return (
    <div className="min-h-screen bg-cream pb-20">
      <AdminNav userEmail={user?.email} />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <AdminHistoriasView
          initialConfig={initialConfig}
          locale={locale}
          eventos={eventos}
        />
      </main>
    </div>
  );
}
