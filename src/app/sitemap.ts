import type { MetadataRoute } from "next";
import { getPublicSupabaseClient } from "@/lib/supabase/public";
import { routing } from "@/i18n/routing";
import { ZONAS, getZona } from "@/constants";
import { esEventoVigente } from "@/lib/utils";
import { getMockEventos } from "@/lib/mock/eventos";

// Revalidar sitemap cada 1 hora en Edge CDN sin costo de CPU en Vercel
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://padonde.lat";
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [];

  // 1. Home / Raíz con enlaces cruzados exactos para los 4 idiomas activos
  entries.push({
    url: `${baseUrl}/es`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 1.0,
    alternates: {
      languages: {
        es: `${baseUrl}/es`,
        en: `${baseUrl}/en`,
        fr: `${baseUrl}/fr`,
        de: `${baseUrl}/de`,
      },
    },
  });

  // 2. Carteleras principales de Minca y Mendihuaca en los 4 idiomas (prioridad 1.0, daily)
  const zonasActivas = ZONAS.filter((z) => z.activa);
  for (const zona of zonasActivas) {
    for (const locale of routing.locales) {
      entries.push({
        url: `${baseUrl}/${locale}/${zona.slug}`,
        lastModified: now,
        changeFrequency: "daily",
        priority: 1.0,
        alternates: {
          languages: Object.fromEntries(
            routing.locales.map((l) => [l, `${baseUrl}/${l}/${zona.slug}`])
          ),
        },
      });
    }
  }

  // 2.5 Landing institucional y de captación de aliados B2B (/aliados) en los 4 idiomas
  for (const locale of routing.locales) {
    entries.push({
      url: `${baseUrl}/${locale}/aliados`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
      alternates: {
        languages: Object.fromEntries(
          routing.locales.map((l) => [l, `${baseUrl}/${l}/aliados`])
        ),
      },
    });
  }

  // 3. Fichas individuales públicas (hospedajes, comercios y eventos vigentes)
  try {
    const supabase = getPublicSupabaseClient();
    let { data: eventos, error } = await supabase
      .from("eventos")
      .select(`
        id,
        slug,
        tipo,
        fecha_inicio,
        fecha_fin,
        descripcion,
        metadata_hospedaje,
        dias_recurrentes,
        es_recurrente,
        fecha_limite_vigencia,
        created_at,
        updated_at,
        activo,
        zona_id,
        zonas (slug, activa),
        negocio:negocios (activo)
      `)
      .eq("activo", true);

    if (error && error.code === "42703") {
      const fallback = await supabase
        .from("eventos")
        .select(`
          id,
          tipo,
          fecha_inicio,
          fecha_fin,
          descripcion,
          metadata_hospedaje,
          dias_recurrentes,
          es_recurrente,
          fecha_limite_vigencia,
          created_at,
          updated_at,
          activo,
          zona_id,
          zonas (slug, activa),
          negocio:negocios (activo)
        `)
        .eq("activo", true);
      eventos = fallback.data as any;
      error = fallback.error;
    }

    const eventosAProcesar =
      !error && eventos && eventos.length > 0
        ? eventos
        : (getMockEventos() as any[]);

    for (const ev of eventosAProcesar) {
      // Descartar si el evento o su negocio están inactivos, o si es carta SaaS marca blanca (solo_menu)
      if (ev.activo === false) continue;
      if (ev.negocio && ev.negocio.activo === false) continue;
      if (ev.metadata_hospedaje?.solo_menu === true) continue;

      const zonaSlug =
        (ev.zonas as any)?.slug ||
        (ev.zona_id === "zona-mendihuaca" || ev.zona_id === "65c773d8-658a-492d-a759-b3292eb2d935"
          ? "mendihuaca"
          : ev.zona_id === "zona-tayrona" || ev.zona_id === "21c8930c-5e37-44a2-b129-fe5f0e6d8899"
          ? "tayrona"
          : "minca");

      // Validar que la zona esté activa para turistas
      const zonaConfig = getZona(zonaSlug);
      if (!zonaConfig || !zonaConfig.activa) continue;

      // Descartar eventos ya vencidos (hospedajes y experiencias recurrentes siempre vigentes)
      const vigente = esEventoVigente(ev, now);
      if (!vigente) continue;

      const lastModifiedDate = ev.updated_at
        ? new Date(ev.updated_at)
        : ev.created_at
        ? new Date(ev.created_at)
        : now;

      const rutaSegmento = ev.slug || ev.id;
      for (const locale of routing.locales) {
        entries.push({
          url: `${baseUrl}/${locale}/${zonaSlug}/${rutaSegmento}`,
          lastModified: lastModifiedDate,
          changeFrequency: "daily",
          priority: 0.8,
          alternates: {
            languages: Object.fromEntries(
              routing.locales.map((l) => [l, `${baseUrl}/${l}/${zonaSlug}/${rutaSegmento}`])
            ),
          },
        });
      }
    }
  } catch (err) {
    console.warn("[sitemap] No se pudieron cargar eventos dinámicos para el sitemap:", err);
  }

  return entries;
}
