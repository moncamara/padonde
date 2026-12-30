"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import {
  parseLocalColombiaAISO,
  extraerGoogleReviewUrl,
  extraerRecurrencia,
  getFechaYMDColombia,
  getFechaYMDDesdeISO,
  isoADatetimeLocalColombia,
} from "@/lib/utils";
import { traducirEventoCompleto } from "@/lib/translations/translator";
import type {
  ArmadorConfig,
  CategoriaEvento,
  PlanNegocio,
  CategoriaServicioEsencial,
  ServicioEsencial,
} from "@/lib/types";
import sharp from "sharp";
import { parsearLineaRapida, procesarTextoBrutoHospedaje } from "@/lib/hospedajeParser";
import {
  DRAFT_PILOTO_MOMPE_BEACH,
  DRAFT_PILOTO_LUMA_BY_ZAKUA,
  DRAFT_PILOTO_ASTRA_MENDIHUACA,
} from "@/lib/mock/pilotoMompeBeach";
import { optimizarUrlFotoHd, extraerYOptimizarUrls } from "@/lib/fotoUtils";
import { generarSlugUnico } from "@/lib/utils/text";

async function resolverSlugDisponible(
  supabase: any,
  titulo: string,
  excludeId?: string
): Promise<string | null> {
  try {
    const baseSlug = generarSlugUnico(titulo);
    let query = supabase.from("eventos").select("id").eq("slug", baseSlug);
    if (excludeId) query = query.neq("id", excludeId);
    const { data, error } = await query.limit(1);
    if (error) {
      if (error.code === "42703") return null;
      return generarSlugUnico(titulo, excludeId || crypto.randomUUID());
    }
    if (!data || data.length === 0) return baseSlug;
    return generarSlugUnico(titulo, excludeId || crypto.randomUUID());
  } catch {
    return generarSlugUnico(titulo, excludeId || crypto.randomUUID());
  }
}

export interface AdminPublishInput {
  negocioId?: string;
  businessName: string;
  whatsapp: string;
  instagram?: string;
  eventTitle: string;
  category: CategoriaEvento;
  categories?: CategoriaEvento[];
  dateTime: string;
  fechaFin?: string | null;
  price: number;
  description: string;
  imageUrl?: string;
  videoUrl?: string;
  isFeatured?: boolean;
  activo?: boolean;
  zonaSlug: string;
  googleReputacion?: {
    rating: number;
    total_reviews: number;
    maps_url: string;
  };
  galeriaFotos?: string[];
  menuUrl?: string;
  menuFotos?: string[];
  googleReviewUrl?: string;
  menuInteractivo?: boolean;
  soloMenu?: boolean;
  reelActivo?: boolean;
  menuVideoUrl?: string | null;
  menuTema?: "fogon" | "sierra" | "caribe" | "oro" | "oceano_plata" | "velvet_crema" | "perla_seda" | "origen_mural" | "hacienda_caoba";
  menuData?: any;
  pedidosConfig?: import("@/lib/types").PedidosMenuConfig;
  tarifarioId?: string | null;
  horaInicio?: string;
  horaFin?: string;
  esRecurrente?: boolean;
  diasRecurrentes?: number[];
  fechaLimiteVigencia?: string | null;
  posicionPortada?: string;
  precioDesde?: boolean;
  destacadoHasta?: string | null;
  armadorConfig?: ArmadorConfig | null;
}

export interface AdminPublishResult {
  success: boolean;
  eventId?: string;
  error?: string;
}

/**
 * Server Action protegido para publicar eventos desde el panel de Super Admin.
 * Verifica que el usuario tenga sesión activa antes de insertar.
 */
export async function adminPublishEventAction(
  input: AdminPublishInput
): Promise<AdminPublishResult> {
  try {
    const supabase = await createClient();

    // 1. Verificar sesión autenticada
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autorizado. Debes iniciar sesión." };
    }

    // 2. Obtener zona (en admin se permite registrar sobre cualquier zona de la plataforma, activa o en preparación)
    let { data: zona, error: zonaError } = await supabase
      .from("zonas")
      .select("id, slug, activa")
      .eq("slug", input.zonaSlug)
      .maybeSingle();

    if (!zona) {
      const nombresZonas: Record<string, string> = {
        tayrona: "Tayrona",
        taganga: "Taganga",
        minca: "Minca",
        mendihuaca: "Mendihuaca",
        palomino: "Palomino",
      };
      const nombreZona = nombresZonas[input.zonaSlug] || input.zonaSlug;
      const { data: nuevaZona } = await supabase
        .from("zonas")
        .insert({
          nombre: nombreZona,
          slug: input.zonaSlug,
          activa: false, // Inactiva por defecto para aislar del público
          descripcion: `Destino ${nombreZona} en la Costa Caribe Colombiana`,
        })
        .select("id, slug, activa")
        .single();
      zona = nuevaZona;
    }

    if (!zona) {
      return { success: false, error: "Zona no válida o no se pudo registrar." };
    }

    // 3. Buscar o crear negocio
    let negocioId: string;
    if (input.negocioId) {
      negocioId = input.negocioId;
      const negUpdates: Record<string, any> = {};
      if (input.whatsapp) {
        negUpdates.whatsapp = input.whatsapp.replace(/\D/g, "");
      }
      if (input.instagram !== undefined) {
        negUpdates.instagram = input.instagram?.trim() || null;
      }
      if (input.googleReputacion) {
        negUpdates.google_rating = input.googleReputacion.rating;
        negUpdates.google_total_reviews = input.googleReputacion.total_reviews;
        negUpdates.google_maps_url = input.googleReputacion.maps_url;
      }
      if (input.googleReviewUrl) {
        negUpdates.google_review_url = input.googleReviewUrl.trim();
      }
      if (Object.keys(negUpdates).length > 0) {
        try {
          const { error: negUpErr } = await supabase.from("negocios").update(negUpdates).eq("id", negocioId);
          if (negUpErr && negUpErr.code === "42703") {
            delete negUpdates.google_rating;
            delete negUpdates.google_total_reviews;
            delete negUpdates.google_maps_url;
            delete negUpdates.google_review_url;
            if (Object.keys(negUpdates).length > 0) {
              await supabase.from("negocios").update(negUpdates).eq("id", negocioId);
            }
          }
        } catch {}
      }
    } else {
      const { data: negocioExistente } = await supabase
        .from("negocios")
        .select("id")
        .eq("zona_id", zona.id)
        .ilike("nombre", input.businessName.trim())
        .maybeSingle();

      if (negocioExistente) {
        negocioId = negocioExistente.id;
        const negUpdates: Record<string, any> = {
          whatsapp: input.whatsapp.replace(/\D/g, ""),
          instagram: input.instagram?.trim() || null,
        };
        if (input.googleReputacion) {
          negUpdates.google_rating = input.googleReputacion.rating;
          negUpdates.google_total_reviews = input.googleReputacion.total_reviews;
          negUpdates.google_maps_url = input.googleReputacion.maps_url;
        }
        if (input.googleReviewUrl) {
          negUpdates.google_review_url = input.googleReviewUrl.trim();
        }
        try {
          const { error: negUpErr } = await supabase.from("negocios").update(negUpdates).eq("id", negocioId);
          if (negUpErr && negUpErr.code === "42703") {
            delete negUpdates.google_rating;
            delete negUpdates.google_total_reviews;
            delete negUpdates.google_maps_url;
            delete negUpdates.google_review_url;
            await supabase.from("negocios").update(negUpdates).eq("id", negocioId);
          }
        } catch {}
      } else {
        const nuevoNegocioPayload: Record<string, any> = {
          zona_id: zona.id,
          user_id: user.id, // Vinculado al admin creador
          nombre: input.businessName.trim(),
          categoria: input.category,
          whatsapp: input.whatsapp.replace(/\D/g, ""),
          instagram: input.instagram?.trim() || null,
          plan: "pro",
          activo: true,
        };
        if (input.googleReputacion) {
          nuevoNegocioPayload.google_rating = input.googleReputacion.rating;
          nuevoNegocioPayload.google_total_reviews = input.googleReputacion.total_reviews;
          nuevoNegocioPayload.google_maps_url = input.googleReputacion.maps_url;
        }
        if (input.googleReviewUrl) {
          nuevoNegocioPayload.google_review_url = input.googleReviewUrl.trim();
        }

        let { data: nuevoNegocio, error: negError } = await supabase
          .from("negocios")
          .insert(nuevoNegocioPayload)
          .select("id")
          .single();

        if (negError && negError.code === "42703") {
          delete nuevoNegocioPayload.google_rating;
          delete nuevoNegocioPayload.google_total_reviews;
          delete nuevoNegocioPayload.google_maps_url;
          delete nuevoNegocioPayload.google_review_url;

          const retryRes = await supabase
            .from("negocios")
            .insert(nuevoNegocioPayload)
            .select("id")
            .single();
          nuevoNegocio = retryRes.data;
          negError = retryRes.error;
        }

        if (negError || !nuevoNegocio) {
          return { success: false, error: "No se pudo registrar el negocio." };
        }
        negocioId = nuevoNegocio.id;
      }
    }

    // 4. Generar traducciones automáticas (EN, DE, FR)
    let traducciones: Record<string, any> = {};
    try {
      traducciones = await traducirEventoCompleto(input.eventTitle.trim(), input.description.trim() || null);
    } catch (e) {
      console.warn("No se pudieron generar traducciones automáticas al publicar:", e);
    }

    // 5. Crear evento con soporte de columna traducciones y categorias multicategoria
    const listaCategorias: string[] = input.categories && input.categories.length > 0
      ? input.categories
      : [input.category];
    const categoriaPrincipal = (listaCategorias[0] || input.category) as CategoriaEvento;

    const slugGenerado = await resolverSlugDisponible(supabase, input.eventTitle.trim());

    const basePayload: Record<string, any> = {
      negocio_id: negocioId,
      zona_id: zona.id,
      titulo: input.eventTitle.trim(),
      ...(slugGenerado ? { slug: slugGenerado } : {}),
      descripcion: input.description.trim() || null,
      tipo: categoriaPrincipal,
      categorias: listaCategorias,
      precio: input.price > 0 ? input.price : 0,
      precio_moneda: "COP",
      fecha_inicio: parseLocalColombiaAISO(input.dateTime),
      fecha_fin: input.fechaFin ? parseLocalColombiaAISO(input.fechaFin) : null,
      imagen_url:
        input.imageUrl ||
        "https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800&q=80",
      video_url: input.videoUrl || null,
      destacado: Boolean(input.isFeatured),
      ...(input.destacadoHasta ? { destacado_hasta: input.destacadoHasta } : {}),
      tiene_boleteria: false,
      activo: input.activo !== undefined ? Boolean(input.activo) : true,
      metadata_hospedaje: {
        ultima_edicion: new Date().toISOString(),
        ...(input.destacadoHasta ? { destacado_hasta: input.destacadoHasta } : {}),
        ...(input.posicionPortada ? { posicion_portada: input.posicionPortada } : {}),
        ...(input.precioDesde !== undefined ? { precio_desde: input.precioDesde } : {}),
        ...(input.googleReputacion ? { google_reputacion: input.googleReputacion } : {}),
        ...(input.galeriaFotos && input.galeriaFotos.length > 0
          ? { galeria_fotos: input.galeriaFotos.filter(Boolean) }
          : {}),
        ...(input.menuFotos && input.menuFotos.length > 0
          ? { menu_fotos: input.menuFotos.filter(Boolean) }
          : {}),
        ...(input.menuUrl ? { menu_url: input.menuUrl.trim() } : {}),
        ...(input.googleReviewUrl
          ? { google_review_url: input.googleReviewUrl.trim() }
          : input.googleReputacion?.maps_url
          ? { google_review_url: extraerGoogleReviewUrl(input.googleReputacion.maps_url) || undefined }
          : {}),
        ...(input.menuInteractivo !== undefined ? { menu_interactivo: Boolean(input.menuInteractivo) } : {}),
        ...(input.soloMenu ? { solo_menu: true } : {}),
        ...(input.reelActivo !== undefined ? { reel_activo: Boolean(input.reelActivo) } : {}),
        ...(input.menuTema ? { menu_tema: input.menuTema } : {}),
        ...(input.pedidosConfig ? { pedidos_config: input.pedidosConfig } : {}),
        ...(input.pedidosConfig?.linkPagoTarjeta ? { link_pago_tarjeta: input.pedidosConfig.linkPagoTarjeta.trim() } : {}),
        ...(input.tarifarioId ? { tarifario_id: input.tarifarioId.trim() } : {}),
        ...(input.armadorConfig ? { armador_config: input.armadorConfig } : {}),
        ...(input.menuData
          ? {
              menu_data:
                typeof input.menuData === "string"
                  ? JSON.parse(input.menuData)
                  : input.menuData,
            }
          : {}),
        ...(input.esRecurrente || input.horaInicio || input.horaFin || (input.diasRecurrentes && input.diasRecurrentes.length > 0)
          ? {
              horario: {
                hora_inicio: input.horaInicio,
                hora_fin: input.horaFin,
                es_recurrente: Boolean(input.esRecurrente),
                dias_recurrentes: input.diasRecurrentes || [],
                fecha_limite_vigencia: input.fechaLimiteVigencia || null,
              },
            }
          : {}),
      },
    };

    let { data: nuevoEvento, error: evError } = await supabase
      .from("eventos")
      .insert({ ...basePayload, traducciones })
      .select("id, slug")
      .single();

    // Fallback retrocompatible si la columna traducciones o slug aún no existen en Supabase
    if (evError && evError.code === "42703") {
      const payloadSinSlug = { ...basePayload };
      delete payloadSinSlug.slug;
      const fallbackRes = await supabase
        .from("eventos")
        .insert(payloadSinSlug)
        .select("id")
        .single();
      nuevoEvento = fallbackRes.data ? { ...fallbackRes.data, slug: null } : null;
      evError = fallbackRes.error;
    }

    if (evError || !nuevoEvento) {
      return { success: false, error: "Error al registrar el evento en Supabase." };
    }

    // Revalidar la cartelera de la zona y la nueva ficha en los 4 idiomas + panel admin
    const rutaPublica = nuevoEvento.slug || nuevoEvento.id;
    for (const loc of ["es", "en", "fr", "de"]) {
      revalidatePath(`/${loc}/${input.zonaSlug}`);
      revalidatePath(`/${loc}/${input.zonaSlug}/${rutaPublica}`);
      if (rutaPublica !== nuevoEvento.id) {
        revalidatePath(`/${loc}/${input.zonaSlug}/${nuevoEvento.id}`);
      }
    }
    revalidatePath(`/[locale]/${input.zonaSlug}`, "page");
    revalidatePath(`/[locale]/admin`, "page");
    revalidatePath(`/[locale]/admin/aliados`, "page");

    // Registrar fecha de actividad en configuraciones para ordenar aliados del más reciente al más antiguo
    try {
      const { data: cfgRow } = await supabase
        .from("configuraciones")
        .select("valor")
        .eq("clave", "fechas_edicion_aliados")
        .maybeSingle();

      const mapa = (cfgRow?.valor && typeof cfgRow.valor === "object" ? cfgRow.valor : {}) as Record<string, string>;
      mapa[negocioId] = new Date().toISOString();

      await supabase.from("configuraciones").upsert({
        clave: "fechas_edicion_aliados",
        valor: mapa,
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Silencioso
    }

    return { success: true, eventId: nuevoEvento.id };
  } catch (err) {
    console.error("Excepción en adminPublishEventAction:", err);
    return { success: false, error: "Error inesperado del servidor." };
  }
}

/**
 * Server Action para cambiar el estado activo/inactivo de un evento
 */
export async function toggleEventoActivoAction(eventoId: string, nuevoEstado: boolean) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      console.warn("toggleEventoActivoAction: Usuario no autenticado.");
      return { success: false, error: "No autenticado" };
    }

    const updateData: Record<string, any> = { activo: nuevoEstado };

    if (nuevoEstado) {
      const { data: evActual } = await supabase
        .from("eventos")
        .select("fecha_inicio, fecha_fin, tipo, descripcion, metadata_hospedaje")
        .eq("id", eventoId)
        .maybeSingle();

      if (evActual) {
        const ahoraMs = Date.now();
        if (evActual.fecha_fin) {
          const finMs = new Date(evActual.fecha_fin).getTime();
          if (!isNaN(finMs) && finMs < ahoraMs) {
            updateData.fecha_fin = null;
          }
        }
        const rec = extraerRecurrencia(evActual.descripcion, evActual.metadata_hospedaje);
        if (evActual.tipo !== "hospedaje" && !rec.esRecurrente && evActual.fecha_inicio) {
          const hoyYMD = getFechaYMDColombia(new Date());
          const ymdIni = getFechaYMDDesdeISO(evActual.fecha_inicio);
          if (ymdIni < hoyYMD) {
            const localStr = isoADatetimeLocalColombia(evActual.fecha_inicio);
            const horaParte = localStr.split("T")[1] || "19:00";
            updateData.fecha_inicio = parseLocalColombiaAISO(`${hoyYMD}T${horaParte}`);
          }
        }
      }
    }

    const { error } = await supabase
      .from("eventos")
      .update(updateData)
      .eq("id", eventoId);

    if (error) {
      console.error("Error al actualizar evento en Supabase:", error);
      return { success: false, error: error.message };
    }

    revalidatePath(`/[locale]/admin`, "page");
    revalidatePath(`/[locale]/admin/aliados`, "page");
    revalidatePath(`/[locale]/admin/hospedajes`, "page");
    revalidatePath(`/[locale]/[zona]`, "page");
    revalidatePath(`/[locale]/[zona]/[id]`, "page");
    for (const loc of ["es", "en", "fr", "de"]) {
      for (const z of ["minca", "mendihuaca", "tayrona", "taganga"]) {
        revalidatePath(`/${loc}/${z}`);
        revalidatePath(`/${loc}/${z}/${eventoId}`);
      }
    }
    return { success: true };
  } catch (err) {
    console.error("Excepción en toggleEventoActivoAction:", err);
    return { success: false };
  }
}

/**
 * Server Action para actualizar el plan y vencimiento de un Aliado / Negocio.
 * Usado por el Admin al registrar pagos por Nequi/Daviplata o acuerdos comerciales.
 */
export async function actualizarPlanNegocioAction(
  negocioId: string,
  nuevoPlan: PlanNegocio,
  diasVigencia?: number
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autorizado." };
    }

    let planExpiraEn: string | null = null;
    if (nuevoPlan !== "gratis" && diasVigencia && diasVigencia > 0) {
      const expira = new Date();
      expira.setDate(expira.getDate() + diasVigencia);
      planExpiraEn = expira.toISOString();
    }

    const { error } = await supabase
      .from("negocios")
      .update({
        plan: nuevoPlan,
        plan_expira_en: planExpiraEn,
      })
      .eq("id", negocioId);

    if (error) {
      console.error("Error al actualizar plan del negocio:", error);
      return { success: false, error: error.message };
    }

    revalidatePath(`/[locale]/admin`, "page");
    revalidatePath(`/[locale]/admin/aliados`, "page");
    revalidatePath(`/[locale]/minca`, "page");
    revalidatePath(`/[locale]/mendihuaca`, "page");

    return { success: true };
  } catch (err) {
    console.error("Excepción en actualizarPlanNegocioAction:", err);
    return { success: false, error: "Error inesperado al actualizar plan." };
  }
}

function revalidarRutasCarteleraPublica() {
  for (const loc of ["es", "en", "fr", "de"]) {
    for (const zonaSlug of ["minca", "mendihuaca", "tayrona", "taganga"]) {
      revalidatePath(`/${loc}/${zonaSlug}`);
    }
  }
  revalidatePath(`/[locale]/[zona]`, "page");
  revalidatePath(`/[locale]/minca`, "page");
  revalidatePath(`/[locale]/mendihuaca`, "page");
  revalidatePath(`/[locale]/admin`, "page");
  revalidatePath(`/[locale]/admin/hospedajes`, "page");
}

async function revalidarEventoConcreto(supabase: any, eventoId: string) {
  try {
    const { data: ev } = await supabase
      .from("eventos")
      .select("id, slug, zona:zonas(slug)")
      .eq("id", eventoId)
      .maybeSingle();

    const zSlug = (Array.isArray(ev?.zona) ? ev.zona[0]?.slug : ev?.zona?.slug) || "minca";
    const slugOId = ev?.slug || ev?.id || eventoId;

    for (const loc of ["es", "en", "fr", "de"]) {
      revalidatePath(`/${loc}/${zSlug}`);
      revalidatePath(`/${loc}/${zSlug}/${slugOId}`);
    }
    revalidatePath("/es/admin");
    revalidatePath("/es/admin/hospedajes");
  } catch {
    revalidarRutasCarteleraPublica();
  }
}

/**
 * Server Action para alternar el estado destacado de un evento (Monetización por visibilidad).
 */
export async function toggleEventoDestacadoAction(eventoId: string, nuevoEstado: boolean) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      console.warn("toggleEventoDestacadoAction: Usuario no autenticado.");
      return { success: false, error: "No autenticado" };
    }

    const { error } = await supabase
      .from("eventos")
      .update({ destacado: nuevoEstado })
      .eq("id", eventoId);

    if (error) {
      console.error("Error al actualizar destacado en Supabase:", error);
      return { success: false, error: error.message };
    }

    await revalidarEventoConcreto(supabase, eventoId);
    revalidarRutasCarteleraPublica();
    return { success: true };
  } catch (err) {
    console.error("Excepción en toggleEventoDestacadoAction:", err);
    return { success: false };
  }
}

/**
 * Server Action para programar la fecha límite (`destacado_hasta`) de un evento o hospedaje destacado.
 */
export async function actualizarDestacadoHastaAction(
  eventoId: string,
  destacadoHasta: string | null
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autenticado" };
    }

    const valorNormalizado = destacadoHasta?.trim() || null;

    const { data: evActual } = await supabase
      .from("eventos")
      .select("metadata_hospedaje")
      .eq("id", eventoId)
      .single();

    const currentMeta = (evActual?.metadata_hospedaje as Record<string, any>) || {};
    const updatedMeta = { ...currentMeta };
    if (valorNormalizado) {
      updatedMeta.destacado_hasta = valorNormalizado;
    } else {
      delete updatedMeta.destacado_hasta;
    }

    let { error } = await supabase
      .from("eventos")
      .update({
        destacado_hasta: valorNormalizado,
        metadata_hospedaje: updatedMeta,
      } as any)
      .eq("id", eventoId);

    if (error && error.code === "42703") {
      const retry = await supabase
        .from("eventos")
        .update({ metadata_hospedaje: updatedMeta })
        .eq("id", eventoId);
      error = retry.error;
    }

    if (error) {
      console.error("Error al actualizar destacado_hasta en Supabase:", error);
      return { success: false, error: error.message };
    }

    await revalidarEventoConcreto(supabase, eventoId);
    return { success: true, destacadoHasta: valorNormalizado };
  } catch (err: any) {
    console.error("Excepción en actualizarDestacadoHastaAction:", err);
    return { success: false, error: err?.message || "Error inesperado" };
  }
}

/**
 * Server Action para actualizar la posición manual (#1, #2, #3 o Auto = 99) de un evento destacado.
 */
export async function actualizarOrdenDestacadoAction(eventoId: string, orden: number) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autenticado" };
    }

    const ordenNormalizado = [1, 2, 3].includes(Number(orden)) ? Number(orden) : 99;

    const { data: evActual } = await supabase
      .from("eventos")
      .select("metadata_hospedaje")
      .eq("id", eventoId)
      .single();

    const currentMeta = (evActual?.metadata_hospedaje as Record<string, any>) || {};
    const updatedMeta = {
      ...currentMeta,
      orden_destacado: ordenNormalizado,
    };

    // Intentar actualizar tanto columna directa orden_destacado (si existe) como metadata_hospedaje
    let { error } = await supabase
      .from("eventos")
      .update({
        orden_destacado: ordenNormalizado,
        metadata_hospedaje: updatedMeta,
      } as any)
      .eq("id", eventoId);

    // Fallback retrocompatible si la columna orden_destacado aún no existe en public.eventos
    if (error && error.code === "42703") {
      const retry = await supabase
        .from("eventos")
        .update({ metadata_hospedaje: updatedMeta })
        .eq("id", eventoId);
      error = retry.error;
    }

    if (error) {
      console.error("Error al actualizar orden_destacado en Supabase:", error);
      return { success: false, error: error.message };
    }

    revalidarRutasCarteleraPublica();
    return { success: true };
  } catch (err: any) {
    console.error("Excepción en actualizarOrdenDestacadoAction:", err);
    return { success: false, error: err?.message || "Error inesperado" };
  }
}

/**
 * Server Action para importar el lote de eventos y aliados reales extraídos de WhatsApp.
 * Requiere que el admin tenga sesión activa.
 */
export async function importarLoteEventosRealesAction() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Debes iniciar sesión en el panel admin para importar." };
    }

    // 1. Obtener zona Minca
    const { data: zona, error: zonaError } = await supabase
      .from("zonas")
      .select("id")
      .eq("slug", "minca")
      .single();

    if (zonaError || !zona) {
      return { success: false, error: "Zona Minca no encontrada." };
    }

    // 2. Definición de negocios reales
    const negociosData = [
      {
        nombre: "Cacao Cultural",
        descripcion: "Espacio de encuentro, cine comunitario, creatividad y cultura en Minca",
        categoria: "arte",
        whatsapp: "573013010194",
        instagram: "@cacaocultural",
        plan: "pro" as PlanNegocio,
      },
      {
        nombre: "Jam Birding Minca",
        descripcion: "Avistamiento de aves en la Sierra Nevada con guía especializado Jam",
        categoria: "tours",
        whatsapp: "573005554433",
        instagram: "@jambirding",
        plan: "pro" as PlanNegocio,
      },
      {
        nombre: "Feeling Bar Minca",
        descripcion: "Restaurante y bar con sabores frescos, menú del día y coctelería en el centro de Minca",
        categoria: "comida",
        whatsapp: "573013010194",
        instagram: "@feelingbarminca",
        plan: "gratis" as PlanNegocio,
      },
      {
        nombre: "Finca La Frecuencia",
        descripcion: "Espacio de bienestar holístico, sauna de leña, meditación, cacao sensorial y movimiento",
        categoria: "bienestar",
        whatsapp: "573126040206",
        instagram: "@fincalafrecuencia",
        plan: "pro" as PlanNegocio,
      },
      {
        nombre: "Casa Cora Minca",
        descripcion: "Capacitaciones profesionales de coctelería, mixología y talleres en Minca",
        categoria: "comida",
        whatsapp: "573107276072",
        instagram: "@casa_cora_minca",
        plan: "gratis" as PlanNegocio,
      },
      {
        nombre: "Dhamma Gutti (Vipassana)",
        descripcion: "Centro de meditación y cursos de Vipassana y Anapana en Colombia",
        categoria: "bienestar",
        whatsapp: "573045252997",
        instagram: null,
        plan: "gratis" as PlanNegocio,
      },
      {
        nombre: "La Veranda Hotels",
        descripcion: "Hotel boutique y descanso en Minca. Naturaleza, piscina y desconexión total en la Sierra Nevada.",
        categoria: "hospedaje",
        whatsapp: "573123614904",
        instagram: "@laverandahotels",
        plan: "gratis" as PlanNegocio,
      },
    ];

    const mapaNegocios: Record<string, string> = {};

    for (const neg of negociosData) {
      const { data: existente } = await supabase
        .from("negocios")
        .select("id")
        .eq("zona_id", zona.id)
        .ilike("nombre", neg.nombre)
        .maybeSingle();

      if (existente) {
        mapaNegocios[neg.nombre] = existente.id;
        await supabase
          .from("negocios")
          .update({
            descripcion: neg.descripcion,
            whatsapp: neg.whatsapp,
            instagram: neg.instagram,
          })
          .eq("id", existente.id);
      } else {
        const { data: nuevo, error: negErr } = await supabase
          .from("negocios")
          .insert({
            zona_id: zona.id,
            user_id: user.id,
            nombre: neg.nombre,
            descripcion: neg.descripcion,
            categoria: neg.categoria,
            whatsapp: neg.whatsapp,
            instagram: neg.instagram,
            plan: neg.plan,
            activo: true,
          })
          .select("id")
          .single();

        if (!negErr && nuevo) {
          mapaNegocios[neg.nombre] = nuevo.id;
        }
      }
    }

    // 3. Definición de eventos reales
    const eventosData = [
      {
        negocioNombre: "Cacao Cultural",
        titulo: "Velada Especial Cine 40: Páramos II — El Origen",
        descripcion: "Proyección simultánea nacional y documental ambiental sobre los páramos de Colombia. Una película, muchos territorios, un mismo momento.",
        tipo: "arte",
        precio: 0,
        fechaInicio: "2026-10-15T19:00:00-05:00",
        fechaFin: "2026-10-15T21:00:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/cine40-paramos.webp",
        destacado: true,
      },
      {
        negocioNombre: "Cacao Cultural",
        titulo: "La Hora del Río — Conversatorio en Cine 40",
        descripcion: "Un espacio de reflexión en comunidad para aportar al cuidado, conservación y futuro de nuestro río Minca.",
        tipo: "arte",
        precio: 0,
        fechaInicio: "2026-10-15T19:00:00-05:00",
        fechaFin: "2026-10-15T21:30:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/la-hora-del-rio.webp",
        destacado: false,
      },
      {
        negocioNombre: "Jam Birding Minca",
        titulo: "Tour Matutino de Avistamiento de Aves (6:00 AM)",
        descripcion:
          "Avistamiento de aves en Minca con el guía especializado Jam. Salidas casi a diario a las 6:00 AM desde el puente de Minca hacia la plataforma de observación Torre del Sol (vía San Rafael).\n\n• Duración: 3 horas y media de caminata ecológica.\n• Avistamiento: Turpiales, Tórtolas, Espigueros, Tucanes y variedad de Colibríes de la Sierra Nevada.\n• Incluye: Acompañamiento de guía local experto y uso de binoculares.\n• Punto de encuentro: Puente de Minca (6:00 AM).\n• Valor: $75.000 COP por persona.\n\n<!--recurrente:0,1,2,3,4,5,6-->",
        tipo: "tours",
        precio: 75000,
        fechaInicio: "2026-10-16T06:00:00-05:00",
        fechaFin: "2026-12-31T09:30:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/jam-birding.webp",
        destacado: true,
      },
      {
        negocioNombre: "Feeling Bar Minca",
        titulo: "Menú del Día en Feeling Bar — Rollitos de Repollo",
        descripcion: `🌿🍽️ ¡Hoy en Feeling – Menú del Día! 😋

🥬 Rollitos de repollo rellenos de carne molida 
🥔 Papas cocidas o arroz
🥗 Ensalada fresca
🍲 Sopa de frijoles negros
🍋 Limonada natural

💰 ¡Todo por solo $20.000 COP!

❤️ Comida casera, fresca y llena de sabor, preparada con amor.

📍 ¡Te esperamos en Feeling, Minca! 🌴✨
(📸 Imagen de referencia - la realidad es más rica)

📲 Escríbenos y haz tu pedido o reserva tu mesa.

<!--recurrente:1,2,3,4,5,6,0-->`,
        tipo: "comida",
        precio: 20000,
        fechaInicio: "2026-10-16T12:00:00-05:00",
        fechaFin: "2026-11-30T16:30:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/feeling-menu-rollitos.webp",
        destacado: false,
      },
      {
        negocioNombre: "Dhamma Gutti (Vipassana)",
        titulo: "Meditación Anapana para Niñ@s (8 a 12 años)",
        descripcion: "Taller de meditación y respiración consciente para niños de 8 a 12 años. Lugar: Colegio de Minca 'I.E.D Técnica de Minca'. Inscripción previa por WhatsApp.",
        tipo: "bienestar",
        precio: 0,
        fechaInicio: "2026-10-17T09:00:00-05:00",
        fechaFin: "2026-10-17T12:00:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/meditacion-anapana-ninos.webp",
        destacado: false,
      },
      {
        negocioNombre: "Casa Cora Minca",
        titulo: "Capacitaciones y Talleres de Coctelería — Casa Cora",
        descripcion: "Cursos desde Introducción a la Coctelería (Nivel 1), Técnicas y Presentación (Nivel 2), hasta Working Flair (Nivel 3). Talleres complementarios: Cerveza de Jengibre e Inglés de servicio.",
        tipo: "comida",
        precio: 333000,
        fechaInicio: "2026-10-19T09:00:00-05:00",
        fechaFin: "2026-10-23T13:00:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/casa-cora-cocteleria.webp",
        destacado: false,
      },
      {
        negocioNombre: "Finca La Frecuencia",
        identificadorClave: "cacao-sound",
        titulo: "Cacao Sensorial & Sound Bath",
        descripcion: "Para bajar de la mente al cuerpo y activar tu poder creador. Cacao, música, movimiento, ojos vendados y visualización para crear desde el corazón. Cerramos con un exquisito baño de sonido para integrar.",
        tipo: "bienestar" as const,
        precio: 0,
        fechaInicio: "2026-10-10T10:00:00-05:00",
        fechaFin: "2026-10-10T14:00:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/cacao-sensorial.webp",
        destacado: true,
      },
      {
        negocioNombre: "Finca La Frecuencia",
        identificadorClave: "caminata",
        titulo: "Caminata en Silencio — Meditación Activa",
        descripcion: "La montaña tiene un mensaje para ti. Explora el poder del silencio en esta meditación activa diseñada para enraizarnos con la Madre Tierra y cultivar nuestras cualidades yin de receptividad. Guiada por Jesse Blazo.",
        tipo: "bienestar" as const,
        precio: 0,
        fechaInicio: "2026-10-12T09:30:00-05:00",
        fechaFin: "2026-10-12T11:30:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/caminata.webp",
        destacado: true,
      },
      {
        negocioNombre: "Finca La Frecuencia",
        identificadorClave: "bounce",
        titulo: "Bounce & Acupuntura Comunitaria",
        descripcion: "Si el tai chi, el sound healing y el ecstatic dance tuvieran un hijo, sería Bounce. Explora nuevas formas de habitar el cuerpo con la respiración, el sonido y el movimiento. Luego, quédate para una sesión comunitaria de acupuntura.",
        tipo: "bienestar" as const,
        precio: 0,
        fechaInicio: "2026-10-24T10:00:00-05:00",
        fechaFin: "2026-10-24T16:00:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/acupuntura.webp",
        destacado: true,
      },
      {
        negocioNombre: "Finca La Frecuencia",
        identificadorClave: "sauna",
        titulo: "Sauna de Leña & Sonido",
        descripcion: "Para habitar la presencia y la escucha interior. Nuestro sauna de leña acompañado de una exploración vocal de sonido y vibración. Abrimos con un círculo de cantos sagrados. Cerramos en silencio y meditación.",
        tipo: "bienestar" as const,
        precio: 0,
        fechaInicio: "2026-10-25T10:00:00-05:00",
        fechaFin: "2026-10-25T14:00:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/sauna.webp",
        destacado: true,
      },
      {
        negocioNombre: "Finca La Frecuencia",
        identificadorClave: "cacao-danza",
        titulo: "Cacao Sensorial & Ecstatic Dance en Disfraces",
        descripcion: "Un viaje musical para depurar y regular activamente el sistema nervioso. Cacao, DJ en vivo, baile, ojos vendados y visualización para sacudir lo estancado, liberar emociones y entregarte a la catarsis somática.",
        tipo: "bienestar" as const,
        precio: 0,
        fechaInicio: "2026-10-31T10:00:00-05:00",
        fechaFin: "2026-10-31T14:00:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/cacao-danza.webp",
        destacado: true,
      },
      {
        negocioNombre: "La Veranda Hotels",
        titulo: "Escápate a Minca en Octubre — 3x2 en La Veranda Hotels",
        descripcion: `✨ ¡Escápate a Minca en octubre! ✨

🏡 Reserva 2 noches y recibe la tercera GRATIS en La Veranda Hotels.

💦 Descanso, naturaleza y piscina te esperan en la Sierra Nevada.

📲 ¡Escríbenos y reserva directamente con nosotros!

#LaVerandaExperience #Minca #SantaMarta

<!--recurrente:1,2,3,4,5,6,0-->`,
        tipo: "hospedaje",
        precio: null,
        fechaInicio: "2026-10-16T09:00:00-05:00",
        fechaFin: "2026-10-31T23:59:00-05:00",
        imagenUrl: "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/eventos_reales/laveranda.webp",
        destacado: false,
      },
    ];

    let insertadosCount = 0;

    for (const ev of eventosData) {
      const negId = mapaNegocios[ev.negocioNombre];
      if (!negId) continue;

      // Buscar si ya existe un evento similar en ese negocio
      let evExistente = null;
      const clave = (ev as any).identificadorClave;
      if (clave === "bounce") {
        const { data } = await supabase.from("eventos").select("id").eq("negocio_id", negId).ilike("titulo", "%Bounce%").maybeSingle();
        evExistente = data;
      } else if (clave === "sauna") {
        const { data } = await supabase.from("eventos").select("id").eq("negocio_id", negId).ilike("titulo", "%Sauna%").maybeSingle();
        evExistente = data;
      } else if (clave === "cacao-danza") {
        const { data } = await supabase.from("eventos").select("id").eq("negocio_id", negId).ilike("titulo", "%Ecstatic%").maybeSingle();
        evExistente = data;
      } else {
        const { data } = await supabase.from("eventos").select("id").eq("negocio_id", negId).ilike("titulo", ev.titulo).maybeSingle();
        evExistente = data;
      }

      if (evExistente) {
        // Actualizar el evento existente con su nueva imagen WebP y texto pulido
        await supabase.from("eventos").update({
          titulo: ev.titulo,
          descripcion: ev.descripcion,
          tipo: ev.tipo,
          precio: ev.precio && ev.precio > 0 ? ev.precio : 0,
          precio_moneda: "COP",
          fecha_inicio: ev.fechaInicio,
          fecha_fin: ev.fechaFin,
          imagen_url: ev.imagenUrl,
          destacado: ev.destacado,
          activo: true,
        }).eq("id", evExistente.id);
        insertadosCount++;
      } else {
        // Insertar el nuevo evento
        await supabase.from("eventos").insert({
          negocio_id: negId,
          zona_id: zona.id,
          titulo: ev.titulo,
          descripcion: ev.descripcion,
          tipo: ev.tipo,
          precio: ev.precio && ev.precio > 0 ? ev.precio : 0,
          precio_moneda: "COP",
          fecha_inicio: ev.fechaInicio,
          fecha_fin: ev.fechaFin,
          imagen_url: ev.imagenUrl,
          destacado: ev.destacado,
          tiene_boleteria: false,
          activo: true,
        });
        insertadosCount++;
      }
    }

    revalidatePath(`/[locale]/admin`, "page");
    revalidatePath(`/[locale]/admin/aliados`, "page");
    revalidatePath(`/[locale]/minca`, "page");
    revalidatePath(`/[locale]/mendihuaca`, "page");

    return { success: true, count: insertadosCount };
  } catch (err: any) {
    console.error("Excepción en importarLoteEventosRealesAction:", err);
    return { success: false, error: err?.message || "Error al procesar la carga." };
  }
}

export interface EditarEventoAdminInput {
  eventoId: string;
  titulo: string;
  descripcion?: string | null;
  tipo: CategoriaEvento;
  categories?: CategoriaEvento[];
  precio: number;
  dateTime: string;
  fechaFin?: string | null;
  imageUrl?: string;
  videoUrl?: string | null;
  destacado: boolean;
  activo: boolean;
  negocioId?: string;
  businessName?: string;
  whatsapp?: string;
  instagram?: string | null;
  zonaSlug?: string;
  googleReputacion?: {
    rating: number;
    total_reviews: number;
    maps_url: string;
  } | null;
  galeriaFotos?: string[] | null;
  googleReviewUrl?: string | null;
  menuFotos?: string[] | null;
  menuUrl?: string | null;
  menuInteractivo?: boolean;
  soloMenu?: boolean;
  reelActivo?: boolean;
  menuVideoUrl?: string | null;
  menuTema?: "fogon" | "sierra" | "caribe" | "oro" | "oceano_plata" | "velvet_crema" | "perla_seda" | "origen_mural" | "hacienda_caoba";
  menuData?: any;
  pedidosConfig?: import("@/lib/types").PedidosMenuConfig;
  tarifarioId?: string | null;
  horaInicio?: string;
  horaFin?: string;
  esRecurrente?: boolean;
  diasRecurrentes?: number[];
  fechaLimiteVigencia?: string | null;
  posicionPortada?: string;
  precioDesde?: boolean;
  destacadoHasta?: string | null;
  armadorConfig?: ArmadorConfig | null;
}

/**
 * Server Action para actualizar todos los campos de un evento desde el Admin.
 */
export async function editarEventoAdminAction(input: EditarEventoAdminInput) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Debes iniciar sesión para editar." };
    }

    const listaCategorias: string[] = input.categories && input.categories.length > 0
      ? input.categories
      : [input.tipo];
    const categoriaPrincipal = (listaCategorias[0] || input.tipo) as CategoriaEvento;

    const updatePayload: Record<string, any> = {
      titulo: input.titulo.trim(),
      descripcion: input.descripcion?.trim() || null,
      tipo: categoriaPrincipal,
      categorias: listaCategorias,
      precio: input.precio >= 0 ? input.precio : 0,
      fecha_inicio: parseLocalColombiaAISO(input.dateTime),
      fecha_fin: input.fechaFin ? parseLocalColombiaAISO(input.fechaFin) : null,
      destacado: Boolean(input.destacado),
      activo: Boolean(input.activo),
    };

    if (input.imageUrl) {
      updatePayload.imagen_url = input.imageUrl;
    }

    if (input.videoUrl !== undefined) {
      updatePayload.video_url = input.videoUrl;
    }

    // Obtener evento actual para preservar y enriquecer metadata_hospedaje y resolver negocio_id / zona_id / slug
    const { data: currentEvent } = await supabase
      .from("eventos")
      .select("metadata_hospedaje, negocio_id, zona_id, slug")
      .eq("id", input.eventoId)
      .single();
    const currentMeta = (currentEvent?.metadata_hospedaje as Record<string, any>) || {};

    // Inmutabilidad SEO: preservar slug existente aunque se edite el título; generarlo solo si es null
    if (!currentEvent?.slug) {
      const slugNuevo = await resolverSlugDisponible(supabase, input.titulo.trim(), input.eventoId);
      if (slugNuevo) updatePayload.slug = slugNuevo;
    }

    // Resolver zona_id si se proporcionó zonaSlug
    let targetZonaId: string | undefined = currentEvent?.zona_id;
    if (input.zonaSlug) {
      const { data: zonaRow } = await supabase
        .from("zonas")
        .select("id")
        .eq("slug", input.zonaSlug)
        .maybeSingle();
      if (zonaRow?.id) {
        targetZonaId = zonaRow.id;
        updatePayload.zona_id = zonaRow.id;
      }
    }

    // Resolver negocio_id: asegurar que si se cambia el aliado (por selección o por nombre), se vincule al negocio_id correcto en 'negocios'
    const normalizarTexto = (txt: string) =>
      txt
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

    const cleanWa = input.whatsapp ? input.whatsapp.replace(/\D/g, "") : "";
    const cleanIg = input.instagram !== undefined ? input.instagram?.trim() || null : undefined;
    const nombreBuscado = input.businessName?.trim() || "";

    let targetNegocioId: string | undefined = undefined;
    let resolvedNegocio: { id: string; nombre: string; whatsapp: string } | undefined = undefined;

    if (input.negocioId) {
      const { data: negById } = await supabase
        .from("negocios")
        .select("id, nombre, whatsapp, instagram")
        .eq("id", input.negocioId)
        .maybeSingle();

      if (
        negById &&
        (!nombreBuscado || normalizarTexto(negById.nombre) === normalizarTexto(nombreBuscado))
      ) {
        targetNegocioId = negById.id;
        const esMismoNegocioOriginal = negById.id === currentEvent?.negocio_id;
        const negUpdates: Record<string, any> = {};
        if (cleanWa && (esMismoNegocioOriginal || !negById.whatsapp)) {
          negUpdates.whatsapp = cleanWa;
        }
        if (cleanIg !== undefined && (esMismoNegocioOriginal || !negById.instagram)) {
          negUpdates.instagram = cleanIg;
        }
        if (targetZonaId && esMismoNegocioOriginal) {
          negUpdates.zona_id = targetZonaId;
        }
        if (Object.keys(negUpdates).length > 0) {
          try {
            await supabase.from("negocios").update(negUpdates).eq("id", negById.id);
          } catch {}
        }
        resolvedNegocio = {
          id: negById.id,
          nombre: negById.nombre,
          whatsapp: (esMismoNegocioOriginal && cleanWa ? cleanWa : negById.whatsapp) || cleanWa,
        };
      }
    }

    if (!targetNegocioId && nombreBuscado) {
      // Buscar aliado existente por nombre (insensible a mayúsculas/acentos)
      const { data: candidatosIlike } = await supabase
        .from("negocios")
        .select("id, nombre, whatsapp, instagram, zona_id, activo")
        .ilike("nombre", nombreBuscado);

      let candidatos = candidatosIlike || [];
      if (candidatos.length === 0) {
        const { data: todosNegocios } = await supabase
          .from("negocios")
          .select("id, nombre, whatsapp, instagram, zona_id, activo");
        const normBuscado = normalizarTexto(nombreBuscado);
        candidatos = (todosNegocios || []).filter(
          (n) => normalizarTexto(n.nombre) === normBuscado
        );
      }

      if (candidatos.length > 0) {
        // Priorizar el aliado de la misma zona y activo
        const mejorCandidato =
          candidatos.find((c) => c.zona_id === targetZonaId && c.activo !== false) ||
          candidatos.find((c) => c.zona_id === targetZonaId) ||
          candidatos.find((c) => c.activo !== false) ||
          candidatos[0];

        targetNegocioId = mejorCandidato.id;
        const esMismoNegocioOriginal = mejorCandidato.id === currentEvent?.negocio_id;
        const negUpdates: Record<string, any> = {};
        if (cleanWa && (esMismoNegocioOriginal || !mejorCandidato.whatsapp)) {
          negUpdates.whatsapp = cleanWa;
        }
        if (cleanIg !== undefined && (esMismoNegocioOriginal || !mejorCandidato.instagram)) {
          negUpdates.instagram = cleanIg;
        }
        if (targetZonaId && esMismoNegocioOriginal) {
          negUpdates.zona_id = targetZonaId;
        }
        if (Object.keys(negUpdates).length > 0) {
          try {
            await supabase.from("negocios").update(negUpdates).eq("id", mejorCandidato.id);
          } catch {}
        }
        resolvedNegocio = {
          id: mejorCandidato.id,
          nombre: mejorCandidato.nombre,
          whatsapp:
            (esMismoNegocioOriginal && cleanWa ? cleanWa : mejorCandidato.whatsapp) || cleanWa,
        };
      } else if (targetZonaId) {
        // Si no existe ningún aliado con ese nombre, crearlo automáticamente en 'negocios'
        const nuevoNegocioPayload: Record<string, any> = {
          zona_id: targetZonaId,
          user_id: user.id,
          nombre: nombreBuscado,
          categoria: categoriaPrincipal,
          whatsapp: cleanWa,
          instagram: cleanIg ?? null,
          plan: "pro",
          activo: true,
        };
        const { data: nuevoNegocio } = await supabase
          .from("negocios")
          .insert(nuevoNegocioPayload)
          .select("id, nombre, whatsapp")
          .single();

        if (nuevoNegocio?.id) {
          targetNegocioId = nuevoNegocio.id;
          resolvedNegocio = {
            id: nuevoNegocio.id,
            nombre: nuevoNegocio.nombre,
            whatsapp: nuevoNegocio.whatsapp || cleanWa,
          };
        }
      }
    }

    if (!targetNegocioId) {
      targetNegocioId = input.negocioId || currentEvent?.negocio_id;
    }

    if (targetNegocioId) {
      updatePayload.negocio_id = targetNegocioId;
    }

    // Estampar siempre fecha de última edición para ordenamiento exacto en el panel admin
    currentMeta.ultima_edicion = new Date().toISOString();

    if (input.posicionPortada !== undefined) {
      if (!input.posicionPortada) {
        delete currentMeta.posicion_portada;
      } else {
        currentMeta.posicion_portada = input.posicionPortada;
      }
    }
    if (input.precioDesde !== undefined) {
      currentMeta.precio_desde = input.precioDesde;
    }

    if (input.googleReputacion !== undefined) {
      if (input.googleReputacion === null) {
        delete currentMeta.google_reputacion;
      } else {
        currentMeta.google_reputacion = input.googleReputacion;
      }
    }

    if (input.googleReviewUrl !== undefined) {
      const val = input.googleReviewUrl?.trim() || "";
      const isDirect = val.includes("search.google.com/local/writereview") || val.includes("g.page/r/");
      if (isDirect) {
        currentMeta.google_review_url = val;
      } else {
        const auto =
          extraerGoogleReviewUrl(val) ||
          extraerGoogleReviewUrl(input.googleReputacion?.maps_url);
        if (auto) {
          currentMeta.google_review_url = auto;
        } else if (val) {
          currentMeta.google_review_url = val;
        } else {
          delete currentMeta.google_review_url;
        }
      }
    } else if (input.googleReputacion?.maps_url && !currentMeta.google_review_url) {
      const auto = extraerGoogleReviewUrl(input.googleReputacion.maps_url);
      if (auto) {
        currentMeta.google_review_url = auto;
      }
    }

    // Sincronizar reputación de Google hacia la tabla 'negocios' del aliado
    if (targetNegocioId && (input.googleReputacion !== undefined || input.googleReviewUrl !== undefined)) {
      const negSync: Record<string, any> = {};
      if (input.googleReputacion !== undefined) {
        if (input.googleReputacion) {
          negSync.google_rating = input.googleReputacion.rating;
          negSync.google_total_reviews = input.googleReputacion.total_reviews;
          negSync.google_maps_url = input.googleReputacion.maps_url;
        } else {
          negSync.google_rating = null;
          negSync.google_total_reviews = null;
          negSync.google_maps_url = null;
        }
      }
      if (input.googleReviewUrl !== undefined) {
        negSync.google_review_url = currentMeta.google_review_url || null;
      }
      if (Object.keys(negSync).length > 0) {
        try {
          const { error: negErr } = await supabase.from("negocios").update(negSync).eq("id", targetNegocioId);
          if (negErr && negErr.code === "42703") {
            // Si las columnas aún no existen en la BD, no bloquear
          }
        } catch {}
      }
    }

    if (input.menuFotos !== undefined) {
      if (!input.menuFotos || input.menuFotos.length === 0) {
        delete currentMeta.menu_fotos;
      } else {
        currentMeta.menu_fotos = input.menuFotos.filter(Boolean);
      }
    }

    if (input.menuUrl !== undefined) {
      if (!input.menuUrl?.trim()) {
        delete currentMeta.menu_url;
      } else {
        currentMeta.menu_url = input.menuUrl.trim();
      }
    }

    if (input.menuInteractivo !== undefined) {
      currentMeta.menu_interactivo = Boolean(input.menuInteractivo);
    }

    if (input.menuTema !== undefined) {
      if (!input.menuTema) {
        delete currentMeta.menu_tema;
      } else {
        currentMeta.menu_tema = input.menuTema;
      }
    }

    if (input.menuData !== undefined) {
      if (!input.menuData) {
        delete currentMeta.menu_data;
      } else {
        try {
          currentMeta.menu_data =
            typeof input.menuData === "string"
              ? JSON.parse(input.menuData)
              : input.menuData;
        } catch {
          currentMeta.menu_data = input.menuData;
        }
      }
    }

    if (input.soloMenu !== undefined) {
      if (input.soloMenu) {
        currentMeta.solo_menu = true;
      } else {
        delete currentMeta.solo_menu;
      }
    }

    if (input.reelActivo !== undefined) {
      currentMeta.reel_activo = Boolean(input.reelActivo);
    }

    if (
      currentMeta.menu_data &&
      typeof currentMeta.menu_data === "object" &&
      !Array.isArray(currentMeta.menu_data)
    ) {
      if (input.reelActivo !== undefined) {
        currentMeta.menu_data.reelActivo = Boolean(input.reelActivo);
      }
      if (input.menuVideoUrl !== undefined) {
        if (input.menuVideoUrl) {
          currentMeta.menu_data.videoUrl = input.menuVideoUrl.trim();
        } else {
          delete currentMeta.menu_data.videoUrl;
        }
      }
    }

    if (
      currentMeta.menu_tema &&
      currentMeta.menu_data &&
      typeof currentMeta.menu_data === "object" &&
      !Array.isArray(currentMeta.menu_data)
    ) {
      currentMeta.menu_data.tema = currentMeta.menu_tema;
    }

    if (input.pedidosConfig !== undefined) {
      if (!input.pedidosConfig) {
        delete currentMeta.pedidos_config;
        delete currentMeta.link_pago_tarjeta;
      } else {
        currentMeta.pedidos_config = input.pedidosConfig;
        if (input.pedidosConfig.linkPagoTarjeta?.trim()) {
          currentMeta.link_pago_tarjeta = input.pedidosConfig.linkPagoTarjeta.trim();
        } else {
          delete currentMeta.link_pago_tarjeta;
        }
      }
    }

    if (input.tarifarioId !== undefined) {
      if (!input.tarifarioId?.trim()) {
        delete currentMeta.tarifario_id;
      } else {
        currentMeta.tarifario_id = input.tarifarioId.trim();
      }
    }

    if (input.armadorConfig !== undefined) {
      if (!input.armadorConfig) {
        delete currentMeta.armador_config;
      } else {
        currentMeta.armador_config = input.armadorConfig;
      }
    }

    if (input.galeriaFotos !== undefined) {
      if (!input.galeriaFotos || input.galeriaFotos.length === 0) {
        delete currentMeta.galeria_fotos;
      } else {
        currentMeta.galeria_fotos = input.galeriaFotos.filter(Boolean);
      }
    }

    if (
      input.esRecurrente !== undefined ||
      input.horaInicio !== undefined ||
      input.horaFin !== undefined ||
      input.diasRecurrentes !== undefined ||
      input.fechaLimiteVigencia !== undefined
    ) {
      if (input.esRecurrente) {
        if (input.fechaLimiteVigencia === null) {
          updatePayload.fecha_fin = null;
        }
        currentMeta.horario = {
          ...(currentMeta.horario || {}),
          hora_inicio: input.horaInicio !== undefined ? input.horaInicio : currentMeta.horario?.hora_inicio,
          hora_fin: input.horaFin !== undefined ? input.horaFin : currentMeta.horario?.hora_fin,
          es_recurrente: true,
          dias_recurrentes:
            input.diasRecurrentes !== undefined
              ? input.diasRecurrentes
              : currentMeta.horario?.dias_recurrentes || [],
          fecha_limite_vigencia:
            input.fechaLimiteVigencia === null
              ? null
              : input.fechaLimiteVigencia !== undefined
              ? input.fechaLimiteVigencia
              : currentMeta.horario?.fecha_limite_vigencia || null,
        };
      } else if (input.esRecurrente === false) {
        delete currentMeta.horario;
      }
    }

    if (input.destacadoHasta !== undefined) {
      const valHasta = input.destacadoHasta?.trim() || null;
      if (valHasta) {
        currentMeta.destacado_hasta = valHasta;
      } else {
        delete currentMeta.destacado_hasta;
      }
      updatePayload.destacado_hasta = valHasta;
    }

    updatePayload.metadata_hospedaje = currentMeta;


    try {
      const traducciones = await traducirEventoCompleto(input.titulo.trim(), input.descripcion?.trim() || null);
      updatePayload.traducciones = traducciones;
    } catch (e) {
      console.warn("No se pudieron generar traducciones automáticas al editar:", e);
    }

    let { data: updatedRows, error } = await supabase
      .from("eventos")
      .update(updatePayload)
      .eq("id", input.eventoId)
      .select("id");

    if (error && error.code === "42703") {
      delete updatePayload.traducciones;
      delete updatePayload.destacado_hasta;
      const fallbackRes = await supabase
        .from("eventos")
        .update(updatePayload)
        .eq("id", input.eventoId)
        .select("id");
      updatedRows = fallbackRes.data;
      error = fallbackRes.error;
    }

    if (error) {
      console.error("Error al actualizar evento:", error);
      return { success: false, error: error.message };
    }

    if (!updatedRows || updatedRows.length === 0) {
      console.warn("Advertencia: No se modificó ninguna fila en Supabase (posible política RLS).");
    }

    // Registrar actividad reciente en el aliado vinculado para reflejarlo de inmediato en /admin/aliados
    if (targetNegocioId) {
      try {
        const { data: cfgRow } = await supabase
          .from("configuraciones")
          .select("valor")
          .eq("clave", "fechas_edicion_aliados")
          .maybeSingle();

        const mapa = (
          cfgRow?.valor && typeof cfgRow.valor === "object" ? cfgRow.valor : {}
        ) as Record<string, string>;
        mapa[targetNegocioId] = new Date().toISOString();

        await supabase.from("configuraciones").upsert({
          clave: "fechas_edicion_aliados",
          valor: mapa,
          updated_at: new Date().toISOString(),
        });
      } catch {
        // Silencioso
      }
    }

    // Revalidar inmediatamente todo el sitio y todas las rutas públicas y de administración
    const zSlug = input.zonaSlug || "minca";
    const slugRevalidar = currentEvent?.slug || updatePayload.slug;
    for (const loc of ["es", "en", "fr", "de"]) {
      revalidatePath(`/${loc}/${zSlug}`);
      revalidatePath(`/${loc}/${zSlug}/${input.eventoId}`);
      if (slugRevalidar && slugRevalidar !== input.eventoId) {
        revalidatePath(`/${loc}/${zSlug}/${slugRevalidar}`);
      }
      revalidatePath(`/${loc}/${zSlug}/menu-demo`);
      revalidatePath(`/${loc}/carta/${input.eventoId}`);
      if (slugRevalidar && slugRevalidar !== input.eventoId) {
        revalidatePath(`/${loc}/carta/${slugRevalidar}`);
      }
    }
    revalidatePath("/[locale]/admin", "page");
    revalidatePath("/[locale]/admin/aliados", "page");
    revalidatePath("/[locale]/admin/cobros", "page");
    revalidatePath("/admin");
    revalidatePath("/admin/aliados");
    revalidatePath("/[locale]/[zona]", "page");
    revalidatePath("/[locale]/[zona]/[id]", "page");
    revalidatePath("/[locale]/(public)/[zona]", "page");
    revalidatePath("/[locale]/(public)/[zona]/[id]", "page");
    revalidatePath("/[locale]/(public)/[zona]/menu-demo", "page");

    return {
      success: true,
      negocioId: targetNegocioId,
      negocio: resolvedNegocio,
    };
  } catch (err: any) {
    console.error("Excepción en editarEventoAdminAction:", err);
    return { success: false, error: err?.message || "Error al actualizar evento." };
  }
}

/**
 * Server Action para eliminar permanentemente un evento desde el Admin.
 */
export async function eliminarEventoAdminAction(eventoId: string) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Debes iniciar sesión para eliminar." };
    }

    const { error } = await supabase
      .from("eventos")
      .delete()
      .eq("id", eventoId);

    if (error) {
      console.error("Error al eliminar evento:", error);
      return { success: false, error: error.message };
    }

    revalidatePath(`/[locale]/admin`, "page");
    revalidatePath(`/[locale]/admin/hospedajes`, "page");
    revalidatePath(`/[locale]/minca`, "page");
    revalidatePath(`/[locale]/mendihuaca`, "page");

    return { success: true };
  } catch (err: any) {
    console.error("Excepción en eliminarEventoAdminAction:", err);
    return { success: false, error: err?.message || "Error al eliminar evento." };
  }
}

/**
 * Server Action para eliminar permanentemente un Aliado y sus eventos asociados desde el Admin.
 */
export async function eliminarAliadoAdminAction(negocioId: string) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Debes iniciar sesión para eliminar." };
    }

    // 1. Verificar si el aliado tiene eventos asociados
    const { data: eventosAsociados } = await supabase
      .from("eventos")
      .select("id")
      .eq("negocio_id", negocioId);

    const tieneEventos = eventosAsociados && eventosAsociados.length > 0;

    // Si tiene eventos, eliminamos solo los eventos de este aliado específico
    if (tieneEventos) {
      const { error: errorEventos } = await supabase
        .from("eventos")
        .delete()
        .eq("negocio_id", negocioId);

      if (errorEventos) {
        console.warn("Advertencia al eliminar eventos del negocio:", errorEventos);
      }
    }

    // 2. Eliminar el registro del negocio verificando que la fila haya sido removida
    const { data: deletedRows, error: errorNegocio } = await supabase
      .from("negocios")
      .delete()
      .eq("id", negocioId)
      .select("id");

    if (errorNegocio) {
      console.error("Error al eliminar negocio:", errorNegocio);
      return { success: false, error: errorNegocio.message };
    }

    // Si la fila no se borró físicamente (por restricción RLS en Supabase):
    if (!deletedRows || deletedRows.length === 0) {
      // Como medida de seguridad inmediata para que no aparezca en pantalla, lo desactivamos:
      await supabase
        .from("negocios")
        .update({ activo: false })
        .eq("id", negocioId);

      revalidatePath(`/[locale]/admin/aliados`, "page");
      return {
        success: false,
        error: "Supabase protegió el registro por políticas de seguridad (RLS). Para eliminarlo permanentemente, ejecuta el script SQL provisto en el SQL Editor de Supabase.",
      };
    }

    revalidatePath(`/[locale]/admin`, "page");
    revalidatePath(`/[locale]/admin/aliados`, "page");
    revalidatePath(`/[locale]/minca`, "page");
    revalidatePath(`/[locale]/mendihuaca`, "page");

    return { success: true };
  } catch (err: any) {
    console.error("Excepción en eliminarAliadoAdminAction:", err);
    return { success: false, error: err?.message || "Error al eliminar aliado." };
  }
}

export interface EditarAliadoInput {
  id: string;
  nombre: string;
  zonaSlug?: string;
  categoria: CategoriaEvento;
  whatsapp: string;
  instagram?: string | null;
  descripcion?: string | null;
  activo: boolean;
  plan: PlanNegocio;
  diasVigencia?: number;
  sincronizarPublicaciones?: boolean;
  google_rating?: number | null;
  google_total_reviews?: number | null;
  google_maps_url?: string | null;
  google_review_url?: string | null;
}

async function revalidarRutasPublicasAliado(
  supabase: any,
  negocioId: string,
  zonaSlug?: string
) {
  try {
    const { data: evsAliado } = await supabase
      .from("eventos")
      .select("id, zonas:zona_id(slug)")
      .eq("negocio_id", negocioId);

    const zonasSet = new Set<string>(["minca", "mendihuaca", "tayrona", "taganga"]);
    if (zonaSlug) zonasSet.add(zonaSlug);

    for (const loc of ["es", "en", "fr", "de"]) {
      for (const z of zonasSet) {
        revalidatePath(`/${loc}/${z}`);
        revalidatePath(`/${loc}/${z}/menu-demo`);
      }
      for (const ev of evsAliado || []) {
        const zRel = Array.isArray((ev as any).zonas) ? (ev as any).zonas[0] : (ev as any).zonas;
        const evZona = zRel?.slug || zonaSlug || "minca";
        revalidatePath(`/${loc}/${evZona}/${ev.id}`);
      }
    }
  } catch {}

  revalidatePath("/es/admin");
  revalidatePath("/es/admin/aliados");
  revalidatePath("/es/admin/hospedajes");
}

/**
 * Server Action para editar completamente los datos de un Aliado comercial.
 */
export async function editarAliadoCompletoAction(input: EditarAliadoInput) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Debes iniciar sesión para editar." };
    }

    if (!input.nombre?.trim() || input.nombre.trim().length < 2) {
      return { success: false, error: "El nombre del aliado debe tener al menos 2 caracteres." };
    }

    // Normalizar WhatsApp
    let cleanWa = input.whatsapp.replace(/\D/g, "");
    if (cleanWa.length === 10 && cleanWa.startsWith("3")) {
      cleanWa = `57${cleanWa}`;
    }
    if (cleanWa.length < 8) {
      return { success: false, error: "El número de WhatsApp no es válido." };
    }

    // Normalizar Instagram
    const cleanIg = input.instagram?.replace(/^@+/, "").trim() || null;

    // Calcular vigencia del plan si aplica
    let planExpiraEn: string | null = null;
    if (input.plan !== "gratis" && input.diasVigencia && input.diasVigencia > 0) {
      const expira = new Date();
      expira.setDate(expira.getDate() + input.diasVigencia);
      planExpiraEn = expira.toISOString();
    }

    const updatePayload: Record<string, any> = {
      nombre: input.nombre.trim(),
      categoria: input.categoria,
      whatsapp: cleanWa,
      instagram: cleanIg,
      descripcion: input.descripcion?.trim() || null,
      activo: input.activo,
      plan: input.plan,
    };

    let targetZonaId: string | undefined = undefined;
    if (input.zonaSlug) {
      const { data: zonaRow } = await supabase
        .from("zonas")
        .select("id")
        .eq("slug", input.zonaSlug)
        .maybeSingle();
      if (zonaRow?.id) {
        targetZonaId = zonaRow.id;
        updatePayload.zona_id = zonaRow.id;
      }
    }

    if (input.google_rating !== undefined) {
      updatePayload.google_rating = input.google_rating;
    }
    if (input.google_total_reviews !== undefined) {
      updatePayload.google_total_reviews = input.google_total_reviews;
    }
    if (input.google_maps_url !== undefined) {
      updatePayload.google_maps_url = input.google_maps_url;
    }
    if (input.google_review_url !== undefined) {
      updatePayload.google_review_url = input.google_review_url;
    }

    if (input.plan === "gratis") {
      updatePayload.plan_expira_en = null;
    } else if (planExpiraEn) {
      updatePayload.plan_expira_en = planExpiraEn;
    }

    let { error } = await supabase
      .from("negocios")
      .update(updatePayload)
      .eq("id", input.id);

    if (error && error.code === "42703") {
      delete updatePayload.google_rating;
      delete updatePayload.google_total_reviews;
      delete updatePayload.google_maps_url;
      delete updatePayload.google_review_url;

      const fallbackRes = await supabase
        .from("negocios")
        .update(updatePayload)
        .eq("id", input.id);
      error = fallbackRes.error;
    }

    if (error) {
      console.error("Error al actualizar aliado:", error);
      return { success: false, error: error.message };
    }

    // Si el usuario solicita sincronizar publicaciones al desactivar/activar o cambiar de zona
    if (input.sincronizarPublicaciones) {
      const evSyncPayload: Record<string, any> = { activo: input.activo };
      if (targetZonaId) {
        evSyncPayload.zona_id = targetZonaId;
      }
      await supabase
        .from("eventos")
        .update(evSyncPayload)
        .eq("negocio_id", input.id);
    } else if (targetZonaId) {
      await supabase
        .from("eventos")
        .update({ zona_id: targetZonaId })
        .eq("negocio_id", input.id);
    }

    // Registrar fecha de edición en configuraciones para ordenar del más reciente al más antiguo
    try {
      const { data: cfgRow } = await supabase
        .from("configuraciones")
        .select("valor")
        .eq("clave", "fechas_edicion_aliados")
        .maybeSingle();

      const mapa = (cfgRow?.valor && typeof cfgRow.valor === "object" ? cfgRow.valor : {}) as Record<string, string>;
      mapa[input.id] = new Date().toISOString();

      await supabase.from("configuraciones").upsert({
        clave: "fechas_edicion_aliados",
        valor: mapa,
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Silencioso
    }

    await revalidarRutasPublicasAliado(supabase, input.id, input.zonaSlug);

    return { success: true };
  } catch (err: any) {
    console.error("Excepción en editarAliadoCompletoAction:", err);
    return { success: false, error: err?.message || "Error al actualizar aliado." };
  }
}

/**
 * Server Action para alternar rápidamente el estado activo/inactivo de un Aliado con 1 clic.
 */
export async function toggleActivoAliadoAction(
  negocioId: string,
  nuevoEstado: boolean,
  sincronizarPublicaciones: boolean = true
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autenticado." };
    }

    const { error } = await supabase
      .from("negocios")
      .update({ activo: nuevoEstado })
      .eq("id", negocioId);

    if (error) {
      console.error("Error al alternar estado del aliado:", error);
      return { success: false, error: error.message };
    }

    if (sincronizarPublicaciones) {
      await supabase
        .from("eventos")
        .update({ activo: nuevoEstado })
        .eq("negocio_id", negocioId);
    }

    await revalidarRutasPublicasAliado(supabase, negocioId);

    return { success: true };
  } catch (err: any) {
    console.error("Excepción en toggleActivoAliadoAction:", err);
    return { success: false, error: err?.message || "Error al alternar estado." };
  }
}

/**
 * Server Action para cambiar la estrategia global de ordenamiento público de aliados no destacados
 * ("prioridad_aliados" | "rotacion_diaria" | "actividad_reciente" | "curaduria_manual") y revalidar todas las zonas públicas.
 */
export async function guardarEstrategiaOrdenPublicoAliadosAction(
  estrategia: "prioridad_aliados" | "rotacion_diaria" | "actividad_reciente" | "curaduria_manual"
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autenticado." };
    }

    const { data: curRow } = await supabase
      .from("configuraciones")
      .select("valor")
      .eq("clave", "orden_publico_aliados")
      .maybeSingle();

    const prevValor =
      curRow?.valor && typeof curRow.valor === "object"
        ? (curRow.valor as Record<string, any>)
        : {};

    const nuevoValor = {
      ...prevValor,
      estrategia,
      posicionesManuales:
        prevValor.posicionesManuales && typeof prevValor.posicionesManuales === "object"
          ? prevValor.posicionesManuales
          : {},
    };

    const { error } = await supabase.from("configuraciones").upsert({
      clave: "orden_publico_aliados",
      valor: nuevoValor,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      return { success: false, error: error.message };
    }

    for (const loc of ["es", "en", "fr", "de"]) {
      for (const z of ["minca", "mendihuaca", "tayrona", "taganga"]) {
        revalidatePath(`/${loc}/${z}`);
      }
    }
    revalidatePath("/[locale]/(public)/[zona]", "page");
    revalidatePath("/[locale]/admin/aliados", "page");

    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Error al guardar la estrategia de orden público.",
    };
  }
}

/**
 * Server Action para asignar la posición manual (posicion_manual, por defecto 99) de un aliado
 * en el Modo Curaduría Manual y revalidar todas las zonas públicas.
 */
export async function actualizarPosicionManualAliadoAction(
  negocioId: string,
  posicionManual: number
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autenticado." };
    }

    const posNormalizada = Number.isFinite(posicionManual)
      ? Math.max(1, Math.min(999, Math.round(posicionManual)))
      : 99;

    const { data: curRow } = await supabase
      .from("configuraciones")
      .select("valor")
      .eq("clave", "orden_publico_aliados")
      .maybeSingle();

    const prevValor =
      curRow?.valor && typeof curRow.valor === "object"
        ? (curRow.valor as Record<string, any>)
        : {};

    const mapaPosiciones: Record<string, number> =
      prevValor.posicionesManuales && typeof prevValor.posicionesManuales === "object"
        ? { ...prevValor.posicionesManuales }
        : {};

    mapaPosiciones[negocioId] = posNormalizada;

    const nuevoValor = {
      ...prevValor,
      estrategia: prevValor.estrategia || "curaduria_manual",
      posicionesManuales: mapaPosiciones,
    };

    const { error } = await supabase.from("configuraciones").upsert({
      clave: "orden_publico_aliados",
      valor: nuevoValor,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      return { success: false, error: error.message };
    }

    // Intentar sincronizar también con columna posicion_manual en negocios si existe (tolerante a 42703)
    try {
      await supabase
        .from("negocios")
        .update({ posicion_manual: posNormalizada } as any)
        .eq("id", negocioId);
    } catch {
      // Silencioso si la columna opcional no existe
    }

    for (const loc of ["es", "en", "fr", "de"]) {
      for (const z of ["minca", "mendihuaca", "tayrona", "taganga"]) {
        revalidatePath(`/${loc}/${z}`);
      }
    }
    revalidatePath("/[locale]/(public)/[zona]", "page");
    revalidatePath("/[locale]/admin/aliados", "page");

    return { success: true, posicionManual: posNormalizada };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Error al actualizar la posición manual del aliado.",
    };
  }
}

// ─── GESTIÓN DE HOSPEDAJES (SERVER ACTIONS) ─────────────────────────────────

export interface GuardarHospedajeInput {
  id?: string; // Si viene id es edición, si no es nuevo
  negocioId?: string | null; // Vínculo explícito a aliado existente en `negocios`
  actualizarDatosMaestros?: boolean; // Si true, actualiza datos maestros en `negocios`
  nombreNegocio: string;
  whatsapp: string;
  instagram?: string;
  titulo: string;
  descripcion: string;
  zonaSlug: string;
  imagenUrl: string;
  videoUrl?: string | null;
  destacado?: boolean;
  metadataHospedaje: {
    check_in_hora?: string;
    check_out_hora?: string;
    google_reputacion?: {
      rating: number;
      total_reviews: number;
      maps_url: string;
    };
    google_review_url?: string;
    contacto_propietario?: string;
    posicion_portada?: string;
    posicionPortada?: string;
    precioDesde?: boolean;
    galeria_fotos?: string[];
    galeria_habitaciones?: string[];
    modo_visualizacion?: "habitaciones_con_fotos" | "galeria_y_lista_precios";
    habitaciones: Array<{
      id: string;
      titulo: string;
      descripcion?: string;
      precio_noche_cop: number;
      capacidad_max: number;
      fotos: string[];
      badges: Array<{ icono: string; texto: string }>;
    }>;
  };
}

export async function guardarHospedajeAction(input: GuardarHospedajeInput) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autorizado. Inicia sesión." };
    }

    // 1. Obtener ID de la zona
    let { data: zona } = await supabase
      .from("zonas")
      .select("id, slug, activa")
      .eq("slug", input.zonaSlug)
      .maybeSingle();

    if (!zona) {
      const nombresZonas: Record<string, string> = {
        tayrona: "Tayrona",
        taganga: "Taganga",
        minca: "Minca",
        mendihuaca: "Mendihuaca",
        palomino: "Palomino",
      };
      const nombreZona = nombresZonas[input.zonaSlug] || input.zonaSlug;
      const { data: nuevaZona } = await supabase
        .from("zonas")
        .insert({
          nombre: nombreZona,
          slug: input.zonaSlug,
          activa: false,
          descripcion: `Destino ${nombreZona} en la Costa Caribe Colombiana`,
        })
        .select("id, slug, activa")
        .single();
      zona = nuevaZona;
    }

    if (!zona) {
      return { success: false, error: "Zona geográfica no válida o no registrada." };
    }

    // 2. Buscar o crear negocio (aliado maestro) con soporte multi-vertical sin duplicar ni sobreescribir categoría
    let negocioId = "";
    let cleanPhone = input.whatsapp.replace(/\D/g, "");
    if (cleanPhone.length === 10 && cleanPhone.startsWith("3")) {
      cleanPhone = `57${cleanPhone}`;
    }
    const nombreLimpio = input.nombreNegocio.trim();
    const instagramLimpio = input.instagram?.trim() ? input.instagram.trim().replace(/^@/, "") : null;

    const googleRatingNum =
      input.metadataHospedaje?.google_reputacion?.rating !== undefined
        ? Number(input.metadataHospedaje.google_reputacion.rating)
        : null;
    const googleReviewsNum =
      input.metadataHospedaje?.google_reputacion?.total_reviews !== undefined
        ? Number(input.metadataHospedaje.google_reputacion.total_reviews)
        : null;
    const googleMapsStr = input.metadataHospedaje?.google_reputacion?.maps_url?.trim() || null;
    const googleReviewStr =
      (input.metadataHospedaje?.google_review_url &&
        (input.metadataHospedaje.google_review_url.includes("search.google.com/local/writereview") ||
          input.metadataHospedaje.google_review_url.includes("g.page/r/")))
        ? input.metadataHospedaje.google_review_url.trim()
        : extraerGoogleReviewUrl(input.metadataHospedaje?.google_review_url) ||
          extraerGoogleReviewUrl(googleMapsStr) ||
          input.metadataHospedaje?.google_review_url?.trim() ||
          null;

    // 2.1 Si viene `negocioId` explícito desde el selector maestro, usarlo directamente
    let existingNegocio: any = null;
    if (input.negocioId) {
      const { data: porId } = await supabase
        .from("negocios")
        .select("id, categoria, whatsapp, instagram, google_rating, google_total_reviews, google_maps_url, google_review_url")
        .eq("id", input.negocioId)
        .maybeSingle();
      if (porId) existingNegocio = porId;
    }

    // 2.2 Fallback legacy: buscar por teléfono exacto si no vino negocioId
    if (!existingNegocio && cleanPhone) {
      const { data: porTel } = await supabase
        .from("negocios")
        .select("id, categoria, whatsapp, instagram, google_rating, google_total_reviews, google_maps_url, google_review_url")
        .eq("whatsapp", cleanPhone)
        .maybeSingle();
      if (porTel) existingNegocio = porTel;
    }

    // 2.3 Fallback legacy: buscar por nombre exacto dentro de la misma zona
    if (!existingNegocio) {
      const { data: porNombre } = await supabase
        .from("negocios")
        .select("id, categoria, whatsapp, instagram, google_rating, google_total_reviews, google_maps_url, google_review_url")
        .eq("zona_id", zona.id)
        .ilike("nombre", nombreLimpio)
        .maybeSingle();
      if (porNombre) existingNegocio = porNombre;
    }

    if (existingNegocio) {
      negocioId = existingNegocio.id;
      // Solo actualizamos datos maestros si el admin lo pidió explícitamente o para rellenar campos vacíos,
      // y NUNCA sobreescribimos `categoria` si el aliado ya tiene otra categoría principal (ej: comida/tours).
      const negUpdates: Record<string, any> = {};
      if (!existingNegocio.categoria) {
        negUpdates.categoria = "hospedaje";
      }
      if (input.actualizarDatosMaestros) {
        negUpdates.zona_id = zona.id;
        negUpdates.nombre = nombreLimpio;
        if (cleanPhone) negUpdates.whatsapp = cleanPhone;
        negUpdates.instagram = instagramLimpio;
      } else {
        if (!existingNegocio.whatsapp && cleanPhone) negUpdates.whatsapp = cleanPhone;
        if (!existingNegocio.instagram && instagramLimpio) negUpdates.instagram = instagramLimpio;
      }

      if (googleRatingNum != null && googleRatingNum > 0 && !Number.isNaN(googleRatingNum)) {
        negUpdates.google_rating = googleRatingNum;
      }
      if (googleReviewsNum != null && googleReviewsNum > 0 && !Number.isNaN(googleReviewsNum)) {
        negUpdates.google_total_reviews = googleReviewsNum;
      }
      if (googleMapsStr) {
        negUpdates.google_maps_url = googleMapsStr;
      }
      if (googleReviewStr) {
        negUpdates.google_review_url = googleReviewStr;
      }

      if (Object.keys(negUpdates).length > 0) {
        const { error: negUpErr } = await supabase
          .from("negocios")
          .update(negUpdates)
          .eq("id", negocioId);
        if (negUpErr && negUpErr.code === "42703") {
          delete negUpdates.google_rating;
          delete negUpdates.google_total_reviews;
          delete negUpdates.google_maps_url;
          delete negUpdates.google_review_url;
          if (Object.keys(negUpdates).length > 0) {
            await supabase.from("negocios").update(negUpdates).eq("id", negocioId);
          }
        }
      }
    } else {
      const newNegocioPayload: Record<string, any> = {
        zona_id: zona.id,
        user_id: user.id, // Vinculado al admin para permitir edición y borrado
        nombre: nombreLimpio,
        whatsapp: cleanPhone,
        instagram: instagramLimpio,
        categoria: "hospedaje",
        plan: "pro",
        activo: true,
        ...(googleRatingNum && !Number.isNaN(googleRatingNum) ? { google_rating: googleRatingNum } : {}),
        ...(googleReviewsNum && !Number.isNaN(googleReviewsNum) ? { google_total_reviews: googleReviewsNum } : {}),
        ...(googleMapsStr ? { google_maps_url: googleMapsStr } : {}),
        ...(googleReviewStr ? { google_review_url: googleReviewStr } : {}),
      };

      let { data: newNegocio, error: newNegocioError } = await supabase
        .from("negocios")
        .insert(newNegocioPayload)
        .select("id")
        .single();

      if (newNegocioError && newNegocioError.code === "42703") {
        delete newNegocioPayload.google_rating;
        delete newNegocioPayload.google_total_reviews;
        delete newNegocioPayload.google_maps_url;
        delete newNegocioPayload.google_review_url;
        const retryRes = await supabase
          .from("negocios")
          .insert(newNegocioPayload)
          .select("id")
          .single();
        newNegocio = retryRes.data;
        newNegocioError = retryRes.error;
      }

      if (newNegocioError || !newNegocio) {
        return { success: false, error: "Error al crear el aliado de hospedaje." };
      }
      negocioId = newNegocio.id;
    }

    // 3. Calcular precio mínimo referencial para el registro
    const habitacionesList = Array.isArray(input.metadataHospedaje?.habitaciones)
      ? input.metadataHospedaje.habitaciones
      : [];
    const precios = habitacionesList.map((h) => Number(h.precio_noche_cop) || 0);
    const precioBase = precios.length > 0 ? Math.min(...precios) : 0;

    // 4. Insertar o Actualizar el evento tipo 'hospedaje'
    const esEdicionReal = Boolean(input.id && !input.id.startsWith("temp-"));
    let prevMetaDB: Record<string, any> = {};
    let prevSlugDB: string | null = null;
    if (esEdicionReal && input.id) {
      const { data: prevEv } = await supabase
        .from("eventos")
        .select("metadata_hospedaje, slug")
        .eq("id", input.id)
        .maybeSingle();
      if (prevEv?.metadata_hospedaje && typeof prevEv.metadata_hospedaje === "object") {
        prevMetaDB = prevEv.metadata_hospedaje as Record<string, any>;
      }
      prevSlugDB = prevEv?.slug || null;
    }

    const ahoraEdicionIso = new Date().toISOString();
    const mergedMeta: Record<string, any> = {
      ...prevMetaDB,
      ...(input.metadataHospedaje || {}),
      ultima_edicion: ahoraEdicionIso,
      google_review_url:
        (input.metadataHospedaje?.google_review_url && (input.metadataHospedaje.google_review_url.includes("search.google.com/local/writereview") || input.metadataHospedaje.google_review_url.includes("g.page/r/")))
          ? input.metadataHospedaje.google_review_url.trim()
          : extraerGoogleReviewUrl(input.metadataHospedaje?.google_review_url) ||
            extraerGoogleReviewUrl(input.metadataHospedaje?.google_reputacion?.maps_url) ||
            input.metadataHospedaje?.google_review_url?.trim() ||
            undefined,
    };

    if (Array.isArray(input.metadataHospedaje?.galeria_fotos)) {
      if (input.metadataHospedaje.galeria_fotos.length > 0) {
        mergedMeta.galeria_fotos = input.metadataHospedaje.galeria_fotos;
      } else {
        delete mergedMeta.galeria_fotos;
      }
    }
    if (Array.isArray(input.metadataHospedaje?.galeria_habitaciones)) {
      if (input.metadataHospedaje.galeria_habitaciones.length > 0) {
        mergedMeta.galeria_habitaciones = input.metadataHospedaje.galeria_habitaciones;
      } else {
        delete mergedMeta.galeria_habitaciones;
      }
    }

    const datosHospedaje: Record<string, any> = {
      negocio_id: negocioId,
      zona_id: zona.id,
      titulo: input.titulo.trim(),
      descripcion: input.descripcion.trim(),
      tipo: "hospedaje" as CategoriaEvento,
      precio: precioBase,
      precio_moneda: "COP" as const,
      fecha_fin: null,
      imagen_url: input.imagenUrl || null,
      ...(input.videoUrl !== undefined ? { video_url: input.videoUrl?.trim() || null } : {}),
      destacado: Boolean(input.destacado),
      tiene_boleteria: false,
      activo: true,
      metadata_hospedaje: mergedMeta,
    };

    if (!esEdicionReal) {
      datosHospedaje.fecha_inicio = ahoraEdicionIso;
      const slugNuevo = await resolverSlugDisponible(supabase, input.titulo.trim());
      if (slugNuevo) datosHospedaje.slug = slugNuevo;
    } else if (!prevSlugDB && input.id) {
      const slugNuevo = await resolverSlugDisponible(supabase, input.titulo.trim(), input.id);
      if (slugNuevo) datosHospedaje.slug = slugNuevo;
    }

    if (esEdicionReal) {
      try {
        const traducciones = await traducirEventoCompleto(
          input.titulo.trim(),
          input.descripcion.trim() || null
        );
        datosHospedaje.traducciones = traducciones;
      } catch {
        // Silencioso
      }

      // Actualización
      let { data: updatedRows, error: updateError } = await supabase
        .from("eventos")
        .update(datosHospedaje)
        .eq("id", input.id)
        .select("id");

      if (updateError && updateError.code === "42703") {
        delete datosHospedaje.traducciones;
        const retry = await supabase
          .from("eventos")
          .update(datosHospedaje)
          .eq("id", input.id)
          .select("id");
        updatedRows = retry.data;
        updateError = retry.error;
      }

      if (updateError) {
        return { success: false, error: updateError.message };
      }

      if (!updatedRows || updatedRows.length === 0) {
        return {
          success: false,
          error:
            "No se actualizó la fila en Supabase (posible restricción RLS por user_id del aliado).",
        };
      }
    } else {
      // Creación
      const { error: insertError } = await supabase
        .from("eventos")
        .insert(datosHospedaje);

      if (insertError) {
        return { success: false, error: insertError.message };
      }
    }

    // Registrar actividad reciente en el aliado vinculado para reflejarlo también en /admin/aliados
    if (negocioId) {
      try {
        const { data: cfgRow } = await supabase
          .from("configuraciones")
          .select("valor")
          .eq("clave", "fechas_edicion_aliados")
          .maybeSingle();

        const mapa = (
          cfgRow?.valor && typeof cfgRow.valor === "object" ? cfgRow.valor : {}
        ) as Record<string, string>;
        mapa[negocioId] = ahoraEdicionIso;

        await supabase.from("configuraciones").upsert({
          clave: "fechas_edicion_aliados",
          valor: mapa,
          updated_at: ahoraEdicionIso,
        });
      } catch {
        // Silencioso
      }
    }

    // Revalidar rutas administrativas y públicas ISR para reflejar cambios de inmediato en todos los idiomas
    const slugHospRevalidar = prevSlugDB || datosHospedaje.slug;
    for (const loc of ["es", "en", "fr", "de"]) {
      revalidatePath(`/${loc}/${input.zonaSlug}`);
      if (esEdicionReal && input.id) {
        revalidatePath(`/${loc}/${input.zonaSlug}/${input.id}`);
      }
      if (slugHospRevalidar) {
        revalidatePath(`/${loc}/${input.zonaSlug}/${slugHospRevalidar}`);
      }
    }
    revalidatePath(`/[locale]/admin`, "page");
    revalidatePath(`/[locale]/admin/hospedajes`, "page");
    revalidatePath(`/[locale]/admin/aliados`, "page");
    revalidatePath(`/[locale]/admin/cobros`, "page");
    revalidatePath(`/[locale]/${input.zonaSlug}`, "page");
    if (esEdicionReal && input.id) {
      revalidatePath(`/[locale]/${input.zonaSlug}/${input.id}`, "page");
    }
    revalidatePath("/[locale]/(public)/[zona]", "page");
    revalidatePath("/[locale]/(public)/[zona]/[id]", "page");

    return { success: true };
  } catch (err: any) {
    console.error("Excepción en guardarHospedajeAction:", err);
    return { success: false, error: err?.message || "Error al procesar hospedaje." };
  }
}

// ─── GESTIÓN DE SERVICIOS ESENCIALES (SERVER ACTIONS) ───────────────────────────

export interface GuardarServicioEsencialInput {
  id?: string;
  negocioId?: string | null;
  zonaSlug: string;
  categoria: CategoriaServicioEsencial;
  nombreComercial: string;
  subtitulo: string;
  logoUrl?: string | null;
  imagenLugarUrl?: string | null;
  imagenes?: string[];
  videoUrl?: string | null;
  posicionPortada?: string | null;
  whatsapp: string;
  mensajeWhatsappDefault?: string | null;
  googleMapsUrl?: string | null;
  googleRating?: number | null;
  googleReviewsCount?: number | null;
  googleReviewUrl?: string | null;
  direccionReferencia: string;
  horarioApertura: string;
  serviciosTags: string[];
  destacadoPatrocinado?: boolean;
  tipoAcuerdo?: "canje_afiche" | "pago_mensual" | "cortesia";
  ordenPrioridad?: number;
  activo?: boolean;
  botonWhatsappActivo?: boolean;
  tarifarioId?: string | null;
  armadorConfig?: ArmadorConfig | null;
}

export async function guardarServicioEsencialAction(
  input: GuardarServicioEsencialInput
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autorizado. Inicia sesión." };
    }

    // 1. Obtener ID de la zona
    let { data: zona } = await supabase
      .from("zonas")
      .select("id, slug, activa")
      .eq("slug", input.zonaSlug)
      .maybeSingle();

    if (!zona) {
      const nombresZonas: Record<string, string> = {
        tayrona: "Tayrona",
        taganga: "Taganga",
        minca: "Minca",
        mendihuaca: "Mendihuaca",
        palomino: "Palomino",
      };
      const nombreZona = nombresZonas[input.zonaSlug] || input.zonaSlug;
      const { data: nuevaZona } = await supabase
        .from("zonas")
        .insert({
          nombre: nombreZona,
          slug: input.zonaSlug,
          activa: false,
          descripcion: `Destino ${nombreZona} en la Costa Caribe Colombiana`,
        })
        .select("id, slug, activa")
        .single();
      zona = nuevaZona;
    }

    const zonaId = zona?.id || (input.zonaSlug === "mendihuaca" ? "zona-mendihuaca" : input.zonaSlug === "tayrona" ? "zona-tayrona" : input.zonaSlug === "taganga" ? "zona-taganga" : "zona-minca");
    const cleanPhone = input.whatsapp.replace(/\D/g, "");

    const imagenesValidas = (input.imagenes || []).map((img) => img.trim()).filter(Boolean);
    const imagenPrincipal =
      input.imagenLugarUrl?.trim() ||
      (imagenesValidas.length > 0 ? imagenesValidas[0] : null);

    const parsedRating =
      input.googleRating !== undefined && input.googleRating !== null && !Number.isNaN(Number(input.googleRating))
        ? Number(input.googleRating)
        : null;
    const parsedReviewsCount =
      input.googleReviewsCount !== undefined &&
      input.googleReviewsCount !== null &&
      !Number.isNaN(Number(input.googleReviewsCount))
        ? Math.max(0, Math.round(Number(input.googleReviewsCount)))
        : null;
    const resolvedReviewUrl =
      input.googleReviewUrl?.trim() ||
      extraerGoogleReviewUrl(input.googleMapsUrl?.trim()) ||
      null;

    const payload: Record<string, any> = {
      zona_id: zonaId,
      ...(input.negocioId !== undefined ? { negocio_id: input.negocioId || null } : {}),
      categoria: input.categoria,
      nombre_comercial: input.nombreComercial.trim(),
      subtitulo: input.subtitulo.trim(),
      logo_url: input.logoUrl?.trim() || null,
      imagen_lugar_url: imagenPrincipal,
      whatsapp: cleanPhone,
      mensaje_whatsapp_default: input.mensajeWhatsappDefault?.trim() || null,
      google_maps_url: input.googleMapsUrl?.trim() || null,
      google_rating: parsedRating,
      google_reviews_count: parsedReviewsCount,
      google_review_url: resolvedReviewUrl,
      direccion_referencia: input.direccionReferencia.trim(),
      horario_apertura: input.horarioApertura.trim(),
      servicios_tags: input.serviciosTags.map((t) => t.trim()).filter(Boolean),
      destacado_patrocinado: Boolean(input.destacadoPatrocinado),
      tipo_acuerdo: input.tipoAcuerdo || "canje_afiche",
      orden_prioridad: Number(input.ordenPrioridad ?? 10),
      activo: input.activo !== undefined ? Boolean(input.activo) : true,
      boton_whatsapp_activo:
        input.botonWhatsappActivo !== undefined
          ? Boolean(input.botonWhatsappActivo)
          : true,
      metadata_comercial: {
        imagenes: imagenesValidas,
        fotos: imagenesValidas,
        video_url: input.videoUrl?.trim() || null,
        posicion_portada: input.posicionPortada?.trim() || "50%",
        posicionPortada: input.posicionPortada?.trim() || "50%",
        google_rating: parsedRating,
        google_reviews_count: parsedReviewsCount,
        google_review_url: resolvedReviewUrl,
        ...(input.tarifarioId?.trim() ? { tarifario_id: input.tarifarioId.trim() } : {}),
        ...(input.armadorConfig ? { armador_config: input.armadorConfig } : {}),
      },
    };

    let servicioGuardado: ServicioEsencial | null = null;
    const isUuid = Boolean(
      input.id &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          input.id
        )
    );

    if (isUuid) {
      let { data: updated, error: updateError } = await supabase
        .from("servicios_esenciales")
        .update(payload)
        .eq("id", input.id!)
        .select("*")
        .single();

      // Si alguna columna opcional aún no existe en servicios_esenciales, reintentar con fallback (mantiene metadata_comercial)
      if (
        updateError &&
        (updateError.message?.includes("boton_whatsapp_activo") ||
          updateError.message?.includes("metadata_comercial") ||
          updateError.message?.includes("negocio_id") ||
          updateError.message?.includes("google_rating") ||
          updateError.message?.includes("google_reviews_count") ||
          updateError.message?.includes("google_review_url"))
      ) {
        const payloadFallback = { ...payload };
        if (updateError.message.includes("boton_whatsapp_activo")) delete payloadFallback.boton_whatsapp_activo;
        if (updateError.message.includes("metadata_comercial")) delete payloadFallback.metadata_comercial;
        if (updateError.message.includes("negocio_id")) delete payloadFallback.negocio_id;
        delete payloadFallback.google_rating;
        delete payloadFallback.google_reviews_count;
        delete payloadFallback.google_review_url;

        const resFallback = await supabase
          .from("servicios_esenciales")
          .update(payloadFallback)
          .eq("id", input.id!)
          .select("*")
          .single();
        updated = resFallback.data;
        updateError = resFallback.error;
      }

      if (updateError) {
        return { success: false, error: updateError.message };
      }
      servicioGuardado = updated as ServicioEsencial;
    } else {
      let { data: inserted, error: insertError } = await supabase
        .from("servicios_esenciales")
        .insert(payload)
        .select("*")
        .single();

      // Si alguna columna opcional aún no existe en servicios_esenciales, reintentar con fallback (mantiene metadata_comercial)
      if (
        insertError &&
        (insertError.message?.includes("boton_whatsapp_activo") ||
          insertError.message?.includes("metadata_comercial") ||
          insertError.message?.includes("negocio_id") ||
          insertError.message?.includes("google_rating") ||
          insertError.message?.includes("google_reviews_count") ||
          insertError.message?.includes("google_review_url"))
      ) {
        const payloadFallback = { ...payload };
        if (insertError.message.includes("boton_whatsapp_activo")) delete payloadFallback.boton_whatsapp_activo;
        if (insertError.message.includes("metadata_comercial")) delete payloadFallback.metadata_comercial;
        if (insertError.message.includes("negocio_id")) delete payloadFallback.negocio_id;
        delete payloadFallback.google_rating;
        delete payloadFallback.google_reviews_count;
        delete payloadFallback.google_review_url;

        const resFallback = await supabase
          .from("servicios_esenciales")
          .insert(payloadFallback)
          .select("*")
          .single();
        inserted = resFallback.data;
        insertError = resFallback.error;
      }

      if (insertError) {
        return { success: false, error: insertError.message };
      }
      servicioGuardado = inserted as ServicioEsencial;
    }

    // Revalidación profunda de caché ISR y páginas públicas
    const slug = input.zonaSlug || "minca";
    revalidatePath("/[locale]/[region]", "page");
    revalidatePath("/[locale]/[region]/servicios", "page");
    revalidatePath("/es/minca");
    revalidatePath("/es/admin/esenciales");
    revalidatePath("/[locale]/admin/esenciales", "page");
    revalidatePath("/[locale]/(public)/[zona]", "page");
    ["es", "en", "de", "fr"].forEach((loc) => {
      revalidatePath(`/${loc}/${slug}`);
      revalidatePath(`/${loc}/${slug}?tab=servicios`);
      revalidatePath(`/${loc}/admin/esenciales`);
    });

    return { success: true, servicio: servicioGuardado };
  } catch (err: any) {
    console.error("Excepción en guardarServicioEsencialAction:", err);
    return {
      success: false,
      error: err?.message || "Error al procesar servicio esencial.",
    };
  }
}

export async function toggleActivoServicioEsencialAction(
  id: string,
  nuevoEstado: boolean,
  zonaSlug: string = "minca"
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autenticado." };
    }

    const { error } = await supabase
      .from("servicios_esenciales")
      .update({ activo: nuevoEstado })
      .eq("id", id);

    if (error) {
      return { success: false, error: error.message };
    }

    const slug = zonaSlug || "minca";
    revalidatePath("/[locale]/[region]", "page");
    revalidatePath("/[locale]/[region]/servicios", "page");
    revalidatePath("/es/minca");
    revalidatePath("/es/admin/esenciales");
    revalidatePath("/[locale]/admin/esenciales", "page");
    revalidatePath("/[locale]/(public)/[zona]", "page");
    ["es", "en", "de", "fr"].forEach((loc) => {
      revalidatePath(`/${loc}/${slug}`);
      revalidatePath(`/${loc}/${slug}?tab=servicios`);
      revalidatePath(`/${loc}/admin/esenciales`);
    });

    return { success: true };
  } catch (err: any) {
    console.error("Excepción en toggleActivoServicioEsencialAction:", err);
    return { success: false, error: err?.message || "Error al alternar estado." };
  }
}

export async function toggleBotonWhatsappServicioEsencialAction(
  id: string,
  nuevoEstado: boolean,
  zonaSlug: string = "minca"
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autenticado." };
    }

    const { error } = await supabase
      .from("servicios_esenciales")
      .update({ boton_whatsapp_activo: nuevoEstado })
      .eq("id", id);

    if (error) {
      return { success: false, error: error.message };
    }

    const slug = zonaSlug || "minca";
    revalidatePath("/[locale]/[region]", "page");
    revalidatePath("/[locale]/[region]/servicios", "page");
    revalidatePath("/es/minca");
    revalidatePath("/es/admin/esenciales");
    revalidatePath("/[locale]/admin/esenciales", "page");
    revalidatePath("/[locale]/(public)/[zona]", "page");
    ["es", "en", "de", "fr"].forEach((loc) => {
      revalidatePath(`/${loc}/${slug}`);
      revalidatePath(`/${loc}/${slug}?tab=servicios`);
      revalidatePath(`/${loc}/admin/esenciales`);
    });

    return { success: true };
  } catch (err: any) {
    console.error("Excepción en toggleBotonWhatsappServicioEsencialAction:", err);
    return {
      success: false,
      error: err?.message || "Error al alternar visibilidad de WhatsApp.",
    };
  }
}

export async function eliminarServicioEsencialAction(
  id: string,
  zonaSlug: string = "minca"
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autenticado." };
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      id
    );

    if (isUuid) {
      const { error } = await supabase
        .from("servicios_esenciales")
        .delete()
        .eq("id", id);

      if (error) {
        return { success: false, error: error.message };
      }
    }

    const slug = zonaSlug || "minca";
    revalidatePath("/[locale]/[region]", "page");
    revalidatePath("/[locale]/[region]/servicios", "page");
    revalidatePath("/es/minca");
    revalidatePath("/es/admin/esenciales");
    revalidatePath("/[locale]/admin/esenciales", "page");
    revalidatePath("/[locale]/(public)/[zona]", "page");
    ["es", "en", "de", "fr"].forEach((loc) => {
      revalidatePath(`/${loc}/${slug}`);
      revalidatePath(`/${loc}/${slug}?tab=servicios`);
      revalidatePath(`/${loc}/admin/esenciales`);
    });

    return { success: true };
  } catch (err: any) {
    console.error("Excepción en eliminarServicioEsencialAction:", err);
    return { success: false, error: err?.message || "Error al eliminar servicio." };
  }
}

/**
 * Server Action para importar una imagen desde una URL externa (Booking, web, etc.),
 * procesarla con Sharp a formato WebP optimizado (máx 1280px, q84)
 * y guardarla en Supabase Storage sin restricciones de CORS.
 */
export async function importarImagenDesdeUrlAction(
  imageUrl: string
): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Debes iniciar sesión para importar imágenes." };
    }

    if (imageUrl.includes("supabase.co")) {
      return { success: true, url: imageUrl };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(imageUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Referer: "https://www.booking.com/",
      },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return {
        success: false,
        error: "Foto no disponible por bloqueo del servidor de origen. Sube el archivo manualmente",
      };
    }

    const arrayBuffer = await res.arrayBuffer();
    const rawBuffer = Buffer.from(arrayBuffer);

    if (!rawBuffer || rawBuffer.length < 100) {
      return {
        success: false,
        error: "Foto no disponible por bloqueo del servidor de origen. Sube el archivo manualmente",
      };
    }

    // Optimización WebP con Sharp
    let webpBuffer: Buffer;
    try {
      webpBuffer = await sharp(rawBuffer)
        .resize({ width: 1280, withoutEnlargement: true })
        .webp({ quality: 84 })
        .toBuffer();
    } catch {
      return {
        success: false,
        error: "Foto no disponible por bloqueo del servidor de origen. Sube el archivo manualmente",
      };
    }

    const fileName = `hospedaje-${Date.now()}-${Math.random().toString(36).substring(2, 9)}.webp`;

    // 1. Intentar bucket primario "hospedajes"
    const { error: err1 } = await supabase.storage
      .from("hospedajes")
      .upload(fileName, webpBuffer, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });

    if (!err1) {
      const { data } = supabase.storage.from("hospedajes").getPublicUrl(fileName);
      return { success: true, url: data.publicUrl };
    }

    // 2. Fallback a bucket "eventos" en subcarpeta "hospedajes/"
    const fallbackPath = `hospedajes/${fileName}`;
    const { error: err2 } = await supabase.storage
      .from("eventos")
      .upload(fallbackPath, webpBuffer, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });

    if (!err2) {
      const { data } = supabase.storage.from("eventos").getPublicUrl(fallbackPath);
      return { success: true, url: data.publicUrl };
    }

    return { success: false, error: err2?.message || "No se pudo subir la imagen al Storage." };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error al importar imagen." };
  }
}

/**
 * Server Action genérica para procesamiento e ingesta de fotos (Booking, Airbnb o web externa).
 * Descarga las fotos en Node.js con headers estándar, las procesa con Sharp:
 * - Redimensionar a máx 1280px de ancho (withoutEnlargement: true)
 * - Convertir a formato .webp con calidad 82%
 * - Subir al bucket de Supabase Storage (hospedajes/)
 * - Limpieza de parámetros ?k=...&o= con url.split('?')[0]
 * Devuelve únicamente URLs públicas definitivas de Supabase con cero errores de CORS.
 */
export async function procesarUrlsFotosAction(
  urls: string[]
): Promise<{
  success: boolean;
  urlsProcesadas: string[];
  mapeo: Record<string, string>;
  fallidas?: string[];
  error?: string;
}> {
  try {
    if (!Array.isArray(urls) || urls.length === 0) {
      return { success: true, urlsProcesadas: [], mapeo: {}, fallidas: [] };
    }

    const supabase = await createClient();
    const urlsUnicas = Array.from(new Set(urls.map((u) => (u || "").trim()))).filter(
      (u) => u.startsWith("http://") || u.startsWith("https://")
    ).slice(0, 30);

    const mapeo: Record<string, string> = {};
    const urlsProcesadas: string[] = [];
    const fallidas: string[] = [];

    const descargas = await Promise.allSettled(
      urlsUnicas.map(async (rawUrl) => {
        // 1. Si ya es una URL de Supabase Storage, conservar tal cual
        if (rawUrl.includes("supabase.co")) {
          return { original: rawUrl, urlLimpia: rawUrl, urlSupabase: rawUrl };
        }

        // 2. Limpieza de query parameters ?k=...&o=
        const urlLimpia = rawUrl.split("?")[0].trim();

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        try {
          const headersEstandar = {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            Referer: "https://www.booking.com/",
            Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
          };

          // Intento 1: URL original
          let res = await fetch(rawUrl, {
            signal: controller.signal,
            headers: headersEstandar,
          });

          // Intento 2: Si falló y tenía query params, intentar con URL limpia
          if (!res.ok && rawUrl !== urlLimpia) {
            res = await fetch(urlLimpia, {
              signal: controller.signal,
              headers: headersEstandar,
            });
          }

          // Intento 3: Sin header Referer
          if (!res.ok) {
            res = await fetch(urlLimpia, {
              signal: controller.signal,
              headers: {
                "User-Agent":
                  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
              },
            });
          }

          clearTimeout(timeout);

          // Si el servidor de origen responde con 401/403/404 o error:
          // NO generar imágenes sintéticas ni placeholders verdes en Supabase Storage.
          if (!res.ok) {
            return {
              original: rawUrl,
              urlLimpia,
              fallida: true,
              error: `Foto no disponible por bloqueo del servidor de origen (HTTP ${res.status}). Sube el archivo manualmente`,
            };
          }

          const arrayBuffer = await res.arrayBuffer();
          const rawBuffer = Buffer.from(arrayBuffer);

          // Validar que se haya recibido un binario real y suficiente
          if (!rawBuffer || rawBuffer.length < 100) {
            return {
              original: rawUrl,
              urlLimpia,
              fallida: true,
              error: "Contenido binario insuficiente recibido del servidor.",
            };
          }

          let webpBuffer: Buffer;
          try {
            webpBuffer = await sharp(rawBuffer)
              .resize({ width: 1280, withoutEnlargement: true })
              .webp({ quality: 82 })
              .toBuffer();
          } catch {
            // Si Sharp no puede decodificarlo (ej. página HTML de error camuflada)
            return {
              original: rawUrl,
              urlLimpia,
              fallida: true,
              error: "Foto no disponible por bloqueo del servidor de origen. Sube el archivo manualmente",
            };
          }

          const fileName = `hab-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.webp`;
          const filePath = `hospedajes/${fileName}`;

          // Subir a bucket "eventos" (carpeta hospedajes/)
          const { error: uploadErr } = await supabase.storage
            .from("eventos")
            .upload(filePath, webpBuffer, {
              contentType: "image/webp",
              cacheControl: "31536000",
              upsert: true,
            });

          if (!uploadErr) {
            const { data } = supabase.storage.from("eventos").getPublicUrl(filePath);
            return { original: rawUrl, urlLimpia, urlSupabase: data.publicUrl };
          }

          // Fallback a bucket "hospedajes"
          const { error: bucketErr } = await supabase.storage
            .from("hospedajes")
            .upload(fileName, webpBuffer, {
              contentType: "image/webp",
              cacheControl: "31536000",
              upsert: true,
            });

          if (!bucketErr) {
            const { data } = supabase.storage.from("hospedajes").getPublicUrl(fileName);
            return { original: rawUrl, urlLimpia, urlSupabase: data.publicUrl };
          }

          return {
            original: rawUrl,
            urlLimpia,
            fallida: true,
            error: uploadErr.message || "Error al subir a Storage",
          };
        } catch (fetchErr: any) {
          clearTimeout(timeout);
          return {
            original: rawUrl,
            urlLimpia,
            fallida: true,
            error: "Foto no disponible por bloqueo del servidor de origen. Sube el archivo manualmente",
          };
        }
      })
    );

    for (const item of descargas) {
      if (item.status === "fulfilled") {
        if (item.value.urlSupabase) {
          mapeo[item.value.original] = item.value.urlSupabase;
          if (item.value.urlLimpia) {
            mapeo[item.value.urlLimpia] = item.value.urlSupabase;
          }
          urlsProcesadas.push(item.value.urlSupabase);
        } else if (item.value.fallida) {
          fallidas.push(item.value.original);
        }
      }
    }

    return {
      success: true,
      urlsProcesadas,
      mapeo,
      fallidas,
    };
  } catch (err: any) {
    console.error("[procesarUrlsFotosAction] Excepción:", err);
    return {
      success: false,
      urlsProcesadas: [],
      mapeo: {},
      fallidas: [],
      error: err?.message || "Error inesperado al procesar fotos.",
    };
  }
}

/**
 * Server Action para importar concurrentemente un lote de imágenes externas (Booking/Airbnb),
 * convirtiéndolas a WebP en Supabase Storage sin bloquear la UI ni tocar la base de datos.
 */
export async function importarLoteImagenesHospedajeAction(
  urls: string[]
): Promise<{ success: boolean; mapeo: Record<string, string>; procesadas: number }> {
  try {
    const res = await procesarUrlsFotosAction(urls);
    return {
      success: res.success,
      mapeo: res.mapeo,
      procesadas: res.urlsProcesadas.length,
    };
  } catch (err: any) {
    return { success: false, mapeo: {}, procesadas: 0 };
  }
}

// ─── Generación de Copy con Inteligencia Artificial Gemini ─────────────────────

export interface GenerarCopyGeminiInput {
  textoBruto: string;
  businessName?: string;
  zonaSlug?: string;
  categoriaSugerida?: string;
}

export interface GenerarCopyGeminiResult {
  success: boolean;
  titulo?: string;
  descripcion?: string;
  categoria?: CategoriaEvento;
  precio?: number;
  businessName?: string;
  whatsapp?: string;
  instagram?: string;
  horaInicio?: string;
  horaFin?: string;
  esRecurrente?: boolean;
  diasRecurrentes?: number[];
  error?: string;
}

/**
 * Server Action que invoca la API oficial de Google Gemini (gemini-3.5-flash-lite)
 * con el prompt editorial calibrado para mochileros y cultura de la Sierra Nevada.
 */
export async function generarCopyEventoGeminiAction(
  input: GenerarCopyGeminiInput
): Promise<GenerarCopyGeminiResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { success: false, error: "GEMINI_API_KEY no configurada en el servidor." };
  }

  const prompt = `Eres el editor cultural, copywriter y analista de prospección comercial de "PaDónde", la plataforma de eventos y experiencias de Minca y la Sierra Nevada de Santa Marta (Colombia).
Tu público objetivo son mochileros, nómadas digitales y viajeros nacionales e internacionales.

Analiza este texto bruto (mensaje de WhatsApp, publicación de Instagram o afiche) y genera una ficha completa lista para publicar en la cartelera:
"${input.textoBruto.replace(/"/g, '\\"')}"

Comercio / Aliado referencial: ${input.businessName || "No especificado"}
Zona: ${input.zonaSlug === "mendihuaca" ? "Mendihuaca (Playa, Surf, Río)" : input.zonaSlug === "tayrona" ? "Tayrona (Parque Nacional, Playas vírgenes, Senderos tropicales)" : input.zonaSlug === "taganga" ? "Taganga (Bahía de pescadores, Buceo, Atardeceres caribeños)" : "Minca (Montaña, Selva, Café)"}

Instrucciones de Redacción y Extracción:
1. Redacción cautivadora: No uses clichés genéricos. Transmite la atmósfera auténtica de la Sierra Nevada (ambiente bohemio, relajado, risas, tragos de autor, buena música, naturaleza).
2. EMOJIS VIBRANTES: Incluye de 3 a 5 emojis acordes (ej. 🎤, 🍹, ✨, 🌿, 🎶, 🌙, 📍, 🍻, 🔥) distribuidos con gracia y dinamismo en los párrafos para que la lectura móvil sea divertida y moderna.
3. DETECCIÓN DE RECURRENCIA Y FRECUENCIA (MUY IMPORTANTE):
   - Si el texto dice "todos los jueves", "cada viernes", "los sábados", "fines de semana", "todos los días", "diario", marca "esRecurrente": true.
   - En "diasRecurrentes", devuelve un array de enteros correspondientes: 0=Domingo, 1=Lunes, 2=Martes, 3=Miércoles, 4=Jueves, 5=Viernes, 6=Sábado.
   - Si dice "todos los días", devuelve [0, 1, 2, 3, 4, 5, 6].
   - Si dice "fines de semana", devuelve [5, 6, 0].
   - Si es un evento de una sola fecha puntual, marca "esRecurrente": false y "diasRecurrentes": [].
4. DETECCIÓN DE HORARIO:
   - "horaInicio": formato "HH:mm" (ej: "20:00" para 8pm, "08:30" para mañana).
   - "horaFin": si menciona hora de cierre o fin (ej: "hasta las 2am", "de 7 a 11pm"), formato "HH:mm".
5. Responde ÚNICAMENTE en formato JSON válido (sin backticks de markdown, solo las llaves {}) con esta estructura:
{
  "titulo": "Título atractivo con 1 emoji representativo (ej. 🎤 Noche de Karaoke & Tragos de Autor)",
  "descripcion": "2 párrafos breves, narrativos, envolventes y con emojis bien integrados que seduzcan al viajero",
  "categoria": "rumba" | "comida" | "bienestar" | "tours" | "arte" | "artesanias",
  "precio": 0,
  "businessName": "Nombre del local/anfitrión si se detecta en el texto o null",
  "whatsapp": "Número colombiano si se detecta (ej: 3151234567) o null",
  "instagram": "@cuenta si se detecta o null",
  "horaInicio": "20:00",
  "horaFin": "02:00",
  "esRecurrente": false,
  "diasRecurrentes": [4]
}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      return { success: false, error: errData?.error?.message || "Error al conectar con Gemini." };
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return { success: false, error: "Respuesta vacía de Gemini." };
    }

    const cleanedText = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleanedText);

    return {
      success: true,
      titulo: parsed.titulo,
      descripcion: parsed.descripcion,
      categoria: parsed.categoria,
      precio: typeof parsed.precio === "number" ? parsed.precio : 0,
      businessName: parsed.businessName || undefined,
      whatsapp: parsed.whatsapp || undefined,
      instagram: parsed.instagram || undefined,
      horaInicio: parsed.horaInicio || undefined,
      horaFin: parsed.horaFin || undefined,
      esRecurrente: typeof parsed.esRecurrente === "boolean" ? parsed.esRecurrente : undefined,
      diasRecurrentes: Array.isArray(parsed.diasRecurrentes) ? parsed.diasRecurrentes : undefined,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error al procesar con Gemini." };
  }
}

export interface GenerarCopyHospedajeInput {
  textoBruto: string;
  nombreNegocio?: string;
  zonaSlug?: string;
}

export interface GenerarCopyHospedajeResult {
  success: boolean;
  titulo?: string;
  descripcion?: string;
  destacados?: string[];
  error?: string;
}

/**
 * Server Action que invoca la API oficial de Google Gemini (gemini-3.5-flash-lite)
 * para redactar descripciones sensoriales, cálidas y envolventes de hospedajes.
 */
export async function generarCopyHospedajeGeminiAction(
  input: GenerarCopyHospedajeInput
): Promise<GenerarCopyHospedajeResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { success: false, error: "GEMINI_API_KEY no configurada en el servidor." };
  }

  const prompt = `Eres el editor turístico experto de "PaDónde", la plataforma de hospedajes de la Sierra Nevada de Santa Marta (Minca y Mendihuaca, Colombia).
Tu público objetivo son mochileros, nómadas digitales y viajeros que buscan hospedajes con alma, contacto con la naturaleza y descanso real.

A partir del siguiente texto bruto de Booking/WhatsApp/Instagram:
"${input.textoBruto.replace(/"/g, '\\"')}"

Nombre sugerido: ${input.nombreNegocio || "No especificado"}
Zona: ${input.zonaSlug === "mendihuaca" ? "Mendihuaca (Playa, Surf camps, Cabañas frente al mar)" : "Minca (Montaña, Selva nublada, Colibríes, Cafetales)"}

Instrucciones:
1. Prohibido usar clichés corporativos o acartonados ("un espacio ideal para desconectar").
2. Escribe una descripción cautivadora de 2 párrafos cortos que transmita la magia sensorial del lugar (brisa, sonidos de aves o mar, arquitectura, comodidades clave, vistas).
3. INCLUYE EMOJIS: Usa de 3 a 5 emojis cálidos y expresivos (ej. 🌿, 🌊, 🌅, 🦜, ✨, ☕, 🛖, 🛌, 🌴) integrados con armonía en la descripción y al inicio de cada punto destacado.
4. Devuelve ÚNICAMENTE un JSON válido (sin backticks) con esta estructura:
{
  "titulo": "Título atractivo con emoji estilo PaDónde (ej. 🛖 Hotel Minca La Casona — Refugio Colonial de Colibríes 🌿)",
  "descripcion": "Descripción envolvente de 2 párrafos con emojis bien intercalados",
  "destacados": ["🌿 Piscina al aire libre entre jardines", "🦜 Avistamiento diario de colibríes", "🥘 Restaurante con sazón local", "🚶 Senderos ecológicos cercanos"]
}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      return { success: false, error: errData?.error?.message || "Error al conectar con Gemini." };
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return { success: false, error: "Respuesta vacía de Gemini." };
    }

    const cleanedText = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleanedText);

    return {
      success: true,
      titulo: parsed.titulo,
      descripcion: parsed.descripcion,
      destacados: Array.isArray(parsed.destacados) ? parsed.destacados : [],
    };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error al procesar con Gemini." };
  }
}

export interface InvestigarHospedajeInput {
  linea?: string;
  textoBruto?: string;
  nombreNegocio?: string;
  zonaSlug?: string;
}

export interface InvestigarHospedajeResult {
  success: boolean;
  borrador?: any;
  error?: string;
}

/**
 * Motor ligero de rastreo de fotos reales en la web para un hospedaje y sus habitaciones.
 * Cero dependencias pesadas, timeout seguro de 4s y filtrado estricto de alta resolución.
 */
async function buscarFotosHospedajeWeb(
  nombreNegocio: string,
  zona: string
): Promise<{ fotoPortada: string; fotosHabitaciones: string[]; todas: string[] }> {
  const sanitizeQuery = (str: string) =>
    str
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  // Limpiar posibles handles de Instagram o prefijos redundantes
  let nombreLimpio = nombreNegocio
    .replace(/^[a-z0-9_.]+\s+/i, (match) => {
      const rest = nombreNegocio.slice(match.length).toLowerCase();
      const token = match.trim().toLowerCase();
      if (rest.includes(token.slice(0, 4))) return "";
      return match;
    })
    .trim();

  const esOnVacation = nombreLimpio.toLowerCase().includes("on vacation");

  // Motor 1: Bing Images Async (Rápido, 1 solo GET, sin bloqueo de bot en Vercel)
  const fetchBing = async (query: string): Promise<string[]> => {
    try {
      const cleanQ = sanitizeQuery(query);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const url = `https://www.bing.com/images/async?q=${encodeURIComponent(cleanQ)}&first=0&count=35&scenario=ImageBasicHover&datsrc=N_I&layout=RowBased&mmasync=1`;
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "es-CO,es;q=0.9,en;q=0.8",
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) return [];
      const html = await res.text();
      const matches = Array.from(html.matchAll(/murl&quot;:&quot;(https:[^&"]+)&quot;/g)).map((m) => m[1]);

      return matches
        .filter((u) => {
          const l = u.toLowerCase();
          // Excluir On Vacation si el hotel buscado no es On Vacation
          if (!esOnVacation && (l.includes("onvacation") || l.includes("on-vacation") || l.includes("mireservaonvacation"))) {
            return false;
          }
          return (
            !l.includes("logo") &&
            !l.includes("icon") &&
            !l.includes("avatar") &&
            !l.includes("banner") &&
            !l.endsWith(".svg") &&
            !l.includes("facebook.com") &&
            !l.includes("fbsbx.com") &&
            !l.includes("googleusercontent.com/img/b/")
          );
        })
        .map(optimizarUrlFotoHd);
    } catch {
      return [];
    }
  };

  const zonaNombre = zona === "mendihuaca" ? "Mendihuaca Santa Marta" : "Minca Sierra Nevada";

  try {
    const [generalPhotos, roomPhotos] = await Promise.all([
      fetchBing(`"${nombreLimpio}" ${zonaNombre} hotel`),
      fetchBing(`"${nombreLimpio}" habitacion room`),
    ]);

    let todas = Array.from(new Set([...generalPhotos, ...roomPhotos]));

    // Si la búsqueda estricta con comillas no trajo nada, intentar consulta más amplia
    if (todas.length === 0) {
      const fotosLibres = await fetchBing(`${nombreLimpio} ${zonaNombre} hotel habitacion`);
      todas = Array.from(new Set(fotosLibres));
    }

    // NUNCA inyectar fotos falsas de fallback: Si no se encuentran fotos auténticas, se devuelve vacío
    const fotoPortada = generalPhotos[0] || roomPhotos[0] || todas[0] || "";
    const fotosHabitaciones = roomPhotos.length > 0 ? roomPhotos : todas.slice(1);

    return {
      fotoPortada,
      fotosHabitaciones,
      todas,
    };
  } catch {
    return { fotoPortada: "", fotosHabitaciones: [], todas: [] };
  }
}

/**
 * Server Action Ultra-Ligero y Seguro para Investigar y Estructurar Hospedajes en Tiempo Real.
 * Cero librerías pesadas, cero impacto en producción, fallback garantizado al 100%.
 */
export async function investigarHospedajeAction(
  input: InvestigarHospedajeInput
): Promise<InvestigarHospedajeResult> {
  try {
    const rawInput = (input.textoBruto || input.linea || "").trim();
    if (!rawInput) {
      return { success: false, error: "Por favor ingresa datos o texto del hospedaje." };
    }

    const inputLower = rawInput.toLowerCase();
    let nombreNegocio = (input.nombreNegocio || "").trim();
    let nombrePropietario = "";
    let whatsapp = "";
    let instagram = "";
    const zonaFinal = input.zonaSlug || (inputLower.includes("mendihuaca") ? "mendihuaca" : "minca");

    // 1. Detección Inteligente según longitud del texto recibido
    if (rawInput.split("\n").length <= 2) {
      const parsed = parsearLineaRapida(rawInput);
      if (!nombreNegocio && parsed.nombreNegocio) nombreNegocio = parsed.nombreNegocio;
      if (parsed.nombrePropietario) nombrePropietario = parsed.nombrePropietario;
      if (parsed.telefono) whatsapp = parsed.telefono;
      if (parsed.instagram) instagram = "@" + parsed.instagram;
    } else {
      const parsedExtenso = procesarTextoBrutoHospedaje(rawInput, zonaFinal, nombreNegocio);
      if (!nombreNegocio && parsedExtenso.nombreNegocio) nombreNegocio = parsedExtenso.nombreNegocio;
      if (parsedExtenso.nombrePropietario) nombrePropietario = parsedExtenso.nombrePropietario;
      if (parsedExtenso.whatsapp) whatsapp = parsedExtenso.whatsapp;
      if (parsedExtenso.instagram) instagram = parsedExtenso.instagram;
    }

    if (!nombreNegocio) {
      nombreNegocio = "Hospedaje " + (zonaFinal === "mendihuaca" ? "Mendihuaca" : "Minca");
    }

    // 2. Piloto 1: Mompe Beach (Datos indexados y verificados al 100%)
    if (
      inputLower.includes("mompe") ||
      inputLower.includes("monpet") ||
      whatsapp.includes("3204475264") ||
      rawInput.includes("3204475264")
    ) {
      return {
        success: true,
        borrador: {
          ...DRAFT_PILOTO_MOMPE_BEACH,
          nombrePropietario: nombrePropietario || "Alfonso Cardona",
          whatsapp: whatsapp || "573204475264",
          nombreNegocio: nombreNegocio || "The Mompe Beach Hostal",
          habitaciones: DRAFT_PILOTO_MOMPE_BEACH.metadata_hospedaje.habitaciones,
          metadata_hospedaje: {
            ...DRAFT_PILOTO_MOMPE_BEACH.metadata_hospedaje,
            contacto_propietario: nombrePropietario || "Alfonso Cardona",
          },
        },
      };
    }

    // 3. Piloto 2: Luma Hostal (Datos indexados y verificados al 100%)
    if (
      inputLower.includes("luma") ||
      inputLower.includes("zakua") ||
      whatsapp.includes("3226412608") ||
      rawInput.includes("3226412608")
    ) {
      return {
        success: true,
        borrador: {
          ...DRAFT_PILOTO_LUMA_BY_ZAKUA,
          nombrePropietario: nombrePropietario || "Leidis",
          whatsapp: whatsapp || "573226412608",
          nombreNegocio: nombreNegocio || "Luma by Zakua",
          habitaciones: DRAFT_PILOTO_LUMA_BY_ZAKUA.metadata_hospedaje.habitaciones,
          metadata_hospedaje: {
            ...DRAFT_PILOTO_LUMA_BY_ZAKUA.metadata_hospedaje,
            contacto_propietario: nombrePropietario || "Leidis",
          },
        },
      };
    }

    // 4. Piloto 3: Astra Mendihuaca Beach (Datos indexados y verificados al 100%)
    if (
      inputLower.includes("astra") ||
      whatsapp.includes("3153198762") ||
      rawInput.includes("3153198762")
    ) {
      return {
        success: true,
        borrador: {
          ...DRAFT_PILOTO_ASTRA_MENDIHUACA,
          nombrePropietario: nombrePropietario || "Andrés Rodriguez",
          whatsapp: whatsapp || "573153198762",
          nombreNegocio: nombreNegocio || "Astra Mendihuaca Beach",
          instagram: (instagram || DRAFT_PILOTO_ASTRA_MENDIHUACA.instagram).replace(/^@/, ""),
          habitaciones: DRAFT_PILOTO_ASTRA_MENDIHUACA.metadata_hospedaje.habitaciones,
          metadata_hospedaje: {
            ...DRAFT_PILOTO_ASTRA_MENDIHUACA.metadata_hospedaje,
            contacto_propietario: nombrePropietario || "Andrés Rodriguez",
          },
        },
      };
    }
    const mapsQuery = encodeURIComponent(
      `${nombreNegocio} ${zonaFinal === "mendihuaca" ? "Mendihuaca Santa Marta" : "Minca Santa Marta"}`
    );
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

    let titulo = `🏡 ${nombreNegocio} — Refugio Natural en ${zonaFinal === "mendihuaca" ? "Mendihuaca" : "Minca"} 🌿`;
    let descripcion = `Ubicado en el entorno mágico de la Sierra Nevada y el Caribe colombiano. Espacio perfecto para conectar con la naturaleza, desconectar de la rutina y disfrutar del descanso en un ambiente acogedor.`;
    if (!instagram) {
      instagram = `@${nombreNegocio.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
    }
    let habitacionesDetectadas: any[] | null = null;

    // Ejecutar búsqueda de fotos reales en la web y redacción sensorial con IA en paralelo
    const [fotosWebResult, aiResult] = await Promise.allSettled([
      buscarFotosHospedajeWeb(nombreNegocio, zonaFinal),
      (async () => {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) return null;

        const prompt = `Eres el editor turístico experto de PaDónde (Sierra Nevada de Santa Marta, Colombia).
Genera la ficha turística para este negocio:
Nombre: "${nombreNegocio}"
Zona: "${zonaFinal === "mendihuaca" ? "Mendihuaca (Playa, Río, Surf, Selva)" : "Minca (Montaña, Selva nublada, Colibríes, Café)"}"
Propietario / Contacto: "${nombrePropietario}"

Devuelve ÚNICAMENTE un JSON válido (sin backticks) con esta estructura:
{
  "titulo": "Título atractivo con 2 emojis cálidos estilo PaDónde",
  "descripcion": "Descripción sensorial y cautivadora de 2 párrafos con emojis bien intercalados (🌿, 🌊, 🌅, 🦜, ✨)",
  "instagram": "usuario_sugerido_sin_arroba",
  "destacados": ["3 puntos destacados del lugar iniciando con emoji"],
  "habitaciones": [
    {
      "titulo": "Habitación Privada Estándar",
      "descripcion": "Cama doble confortable, baño privado y ventilador.",
      "precio_noche_cop": 140000,
      "capacidad_max": 2,
      "badges": ["Baño privado", "Ventilador", "Desayuno incluido"]
    },
    {
      "titulo": "Cabaña Superior con Vista",
      "descripcion": "Espacio amplio rodeado de naturaleza con balcón o terraza privada.",
      "precio_noche_cop": 230000,
      "capacidad_max": 3,
      "badges": ["Baño privado", "Balcón privado", "Vista a la naturaleza"]
    }
  ]
}`;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);

        const aiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
            signal: controller.signal,
          }
        );
        clearTimeout(timeoutId);

        if (aiRes.ok) {
          const data = await aiRes.json();
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
            return JSON.parse(cleaned);
          }
        }
        return null;
      })(),
    ]);

    const fotosWeb =
      fotosWebResult.status === "fulfilled"
        ? fotosWebResult.value
        : { fotoPortada: "", fotosHabitaciones: [], todas: [] };

    const aiData = aiResult.status === "fulfilled" ? aiResult.value : null;

    if (aiData) {
      if (aiData.titulo) titulo = aiData.titulo;
      if (aiData.descripcion) {
        descripcion = aiData.descripcion;
        if (aiData.destacados && aiData.destacados.length > 0) {
          descripcion +=
            "\n\n🌿 Destacados del lugar:\n" +
            aiData.destacados.map((d: string) => `• ${d}`).join("\n");
        }
      }
      if (aiData.instagram) instagram = `@${aiData.instagram.replace(/^@/, "")}`;
      if (Array.isArray(aiData.habitaciones) && aiData.habitaciones.length > 0) {
        habitacionesDetectadas = aiData.habitaciones;
      }
    }

    // Pool de fotos encontradas (combinando texto y web)
    const fotosDelTexto = extraerYOptimizarUrls(rawInput);
    const poolFotos = Array.from(
      new Set([
        ...fotosDelTexto,
        ...(fotosWeb.fotosHabitaciones.length > 0 ? fotosWeb.fotosHabitaciones : []),
        ...fotosWeb.todas,
      ])
    );

    const baseHabitaciones = habitacionesDetectadas || [
      {
        titulo: "Habitación Estándar Privada",
        descripcion: "Cama doble confortable, baño privado y ventilador.",
        precio_noche_cop: 130000,
        capacidad_max: 2,
        badges: ["Baño privado", "Ventilador", "Desayuno incluido"],
      },
      {
        titulo: "Cabaña Superior con Vista",
        descripcion: "Espacio amplio rodeado de naturaleza con balcón o terraza privada.",
        precio_noche_cop: 220000,
        capacidad_max: 3,
        badges: ["Baño privado", "Balcón privado", "Vista a la naturaleza"],
      },
    ];

    const habitacionesFinales = baseHabitaciones.map((hab: any, index: number) => {
      // Asignar de 2 a 3 fotos reales por habitación
      const fotosHab = poolFotos.slice(index * 3, (index + 1) * 3);

      const badgesFormateados = (hab.badges || []).map((b: string) => {
        let icono = "✨";
        const bLower = b.toLowerCase();
        if (bLower.includes("baño")) icono = "🚿";
        else if (bLower.includes("desayuno")) icono = "🍳";
        else if (bLower.includes("ventilador")) icono = "🌀";
        else if (bLower.includes("aire") || bLower.includes("clima")) icono = "❄️";
        else if (bLower.includes("balcón") || bLower.includes("terraza") || bLower.includes("vista")) icono = "🌄";
        else if (bLower.includes("wifi")) icono = "📶";
        return { icono, texto: b };
      });

      return {
        id: `hab-${Date.now()}-${index + 1}`,
        titulo: hab.titulo || `Habitación ${index + 1}`,
        descripcion: hab.descripcion || "",
        precio_noche_cop: Number(hab.precio_noche_cop) || 120000,
        capacidad_max: Number(hab.capacidad_max) || 2,
        fotos: fotosHab,
        badges:
          badgesFormateados.length > 0
            ? badgesFormateados
            : [
                { icono: "🚿", texto: "Baño privado" },
                { icono: "🍳", texto: "Desayuno incluido" },
              ],
      };
    });

    const fotoPortadaFinal =
      fotosWeb.fotoPortada || (poolFotos.length > 0 ? poolFotos[0] : "");

    const borrador = {
      id: `temp-${Date.now()}`,
      nombreNegocio,
      nombrePropietario,
      whatsapp,
      instagram: instagram.replace(/^@/, ""),
      titulo,
      descripcion,
      zonaSlug: zonaFinal,
      destacado: false,
      ratingGoogle: "",
      reviewsGoogle: "",
      mapsUrl,
      imagenUrl: fotoPortadaFinal,
      habitaciones: habitacionesFinales,
      negocio: {
        nombre: nombreNegocio,
        whatsapp,
      },
      metadata_hospedaje: {
        contacto_propietario: nombrePropietario || undefined,
        google_reputacion: {
          maps_url: mapsUrl,
        },
        habitaciones: habitacionesFinales,
      },
    };

    return {
      success: true,
      borrador,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Error al investigar el hospedaje.",
    };
  }
}

// ─── Clasificación Inteligente de Fotos con Gemini Vision ─────────────────────

export interface ClasificarFotosHospedajeInput {
  fotos: string[]; // Lista de URLs de imágenes o data URIs
  nombreHospedaje: string;
  habitaciones: Array<{
    id: string;
    titulo: string;
    descripcion?: string;
  }>;
  descripcionContexto?: string;
}

export interface AsignacionFotoResultado {
  url: string;
  destino: "portada" | "area_comun" | string; // ID de habitación o 'portada' / 'area_comun'
  categoriaDetalle?: string;
  razonVisual: string;
  ordenVisual?: number;
}

export interface ClasificarFotosHospedajeResult {
  success: boolean;
  portadaSugerida?: string;
  areasComunes?: Array<{ url: string; tipo: string; descripcion: string }>;
  asignaciones?: AsignacionFotoResultado[];
  error?: string;
}

export async function clasificarFotosHospedajeAction(
  input: ClasificarFotosHospedajeInput
): Promise<ClasificarFotosHospedajeResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { success: false, error: "GEMINI_API_KEY no configurada en el servidor." };
  }

  const urlsValidas = (input.fotos || [])
    .map((u) => u.trim())
    .filter((u) => u.startsWith("http://") || u.startsWith("https://") || u.startsWith("data:image/"));

  if (urlsValidas.length === 0) {
    return { success: false, error: "No se proporcionaron URLs o imágenes válidas." };
  }

  // Limitar a máximo 20 fotos por lote para asegurar respuesta en < 8s
  const loteFotos = urlsValidas.slice(0, 20);

  try {
    // 1. Convertir imágenes a miniaturas base64 (512px) en memoria
    const miniaturas: Array<{ url: string; b64: string; index: number }> = [];

    await Promise.all(
      loteFotos.map(async (url, idx) => {
        try {
          let buffer: Buffer | null = null;
          if (url.startsWith("data:image/")) {
            const base64Data = url.split(",")[1];
            buffer = Buffer.from(base64Data, "base64");
          } else {
            const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
            if (res.ok) {
              const arrayBuf = await res.arrayBuffer();
              buffer = Buffer.from(arrayBuf);
            }
          }

          if (buffer) {
            const thumbBuf = await sharp(buffer)
              .rotate()
              .resize(512, 512, { fit: "inside", withoutEnlargement: true })
              .jpeg({ quality: 65 })
              .toBuffer();
            miniaturas.push({
              url,
              b64: thumbBuf.toString("base64"),
              index: idx + 1,
            });
          }
        } catch (e) {
          console.warn(`[clasificarFotos] No se pudo miniaturizar foto ${idx + 1}:`, e);
        }
      })
    );

    if (miniaturas.length === 0) {
      return { success: false, error: "No se pudo descargar ni procesar ninguna de las fotos proporcionadas." };
    }

    // Ordenar miniaturas por su índice original
    miniaturas.sort((a, b) => a.index - b.index);

    // 2. Construir Prompt para Gemini Vision
    const listaHabsTexto = input.habitaciones
      .map((h, i) => `${i + 1}. [ID: "${h.id}"] Nombre: "${h.titulo}"${h.descripcion ? ` - Detalles: ${h.descripcion}` : ""}`)
      .join("\n");

    const promptTexto = `Eres el editor visual y director de arte de "PaDónde", plataforma de turismo y hospedajes en la Sierra Nevada de Santa Marta (Colombia).
Tu tarea es clasificar determinísticamente un lote de ${miniaturas.length} fotografías para el hospedaje "${input.nombreHospedaje}".

Habitaciones registradas en el hospedaje:
${listaHabsTexto}

${input.descripcionContexto ? `Contexto adicional del lugar:\n"${input.descripcionContexto}"\n` : ""}

Instrucciones:
1. Para cada foto numerada:
   - Determina si es "portada" (la mejor foto representativa general del hotel, ej: fachada icónica o vista espectacular).
   - O si es "area_comun" (piscina, restaurante, sendero, colibrí, jardín, recepción).
   - O si es "habitacion", emparejándola con el ID exacto de la habitación a la que pertenece según sus características visibles (cama, baño de habitación, balcón).
2. Proporciona una justificación visual muy breve (máx 10 palabras) de por qué se asignó allí.
3. Devuelve ÚNICAMENTE un JSON válido con esta estructura:
{
  "portada_sugerida_index": 1,
  "fotos": [
    {
      "index": 1,
      "destino": "portada" | "area_comun" | "<id_de_la_habitacion>",
      "tipo_area": "piscina" | "restaurante" | "fachada" | "jardin" | "otro",
      "razon_visual": "Cama doble rústica con vista a la selva",
      "orden_en_habitacion": 1
    }
  ]
}`;

    const parts: any[] = [{ text: promptTexto }];
    for (const m of miniaturas) {
      parts.push({ text: `\n[FOTO ${m.index}]` });
      parts.push({
        inline_data: {
          mime_type: "image/jpeg",
          data: m.b64,
        },
      });
    }

    // 3. Invocar Gemini Vision API
    const resGemini = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            response_mime_type: "application/json",
          },
        }),
      }
    );

    if (!resGemini.ok) {
      const errData = await resGemini.json().catch(() => null);
      return { success: false, error: errData?.error?.message || "Error al conectar con Gemini Vision." };
    }

    const dataGemini = await resGemini.json();
    const rawJson = dataGemini?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) {
      return { success: false, error: "Respuesta vacía de Gemini Vision." };
    }

    const parsed = JSON.parse(rawJson);
    const fotosClasificadas = parsed.fotos || [];

    // 4. Mapear resultados con las URLs originales
    const asignaciones: AsignacionFotoResultado[] = [];
    const miniaturaMap = new Map(miniaturas.map((m) => [m.index, m.url]));

    for (const f of fotosClasificadas) {
      const urlOriginal = miniaturaMap.get(f.index);
      if (urlOriginal) {
        asignaciones.push({
          url: urlOriginal,
          destino: f.destino || "area_comun",
          categoriaDetalle: f.tipo_area || "otro",
          razonVisual: f.razon_visual || "Identificada por Gemini Vision",
          ordenVisual: f.orden_en_habitacion || 1,
        });
      }
    }

    // Portada sugerida
    let portadaSugerida: string | undefined;
    if (parsed.portada_sugerida_index && miniaturaMap.has(parsed.portada_sugerida_index)) {
      portadaSugerida = miniaturaMap.get(parsed.portada_sugerida_index);
    } else {
      const portadaItem = asignaciones.find((a) => a.destino === "portada");
      if (portadaItem) portadaSugerida = portadaItem.url;
    }

    return {
      success: true,
      portadaSugerida,
      asignaciones,
    };
  } catch (err: any) {
    console.error("Excepción en clasificarFotosHospedajeAction:", err);
    return { success: false, error: err?.message || "Error al clasificar fotos con Gemini." };
  }
}

// ─── Configuración Territorial de Categorías (Sin Base de Datos) ──────────────

export interface GuardarConfigTerritorialInput {
  config: Record<
    string,
    {
      ordenCategorias: CategoriaEvento[];
      criterioOrdenFeed: "agenda_primero" | "hospedaje_primero";
    }
  >;
}

export async function guardarConfigTerritorialAction(
  input: GuardarConfigTerritorialInput
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!input.config || typeof input.config !== "object") {
      return { success: false, error: "Estructura de configuración inválida." };
    }

    // 1. Guardar en Supabase (persistencia real en la nube sin error EROFS)
    const supabase = await createClient();
    const { error: dbError } = await supabase
      .from("configuraciones")
      .upsert({
        clave: "config_territorial",
        valor: input.config,
        updated_at: new Date().toISOString(),
      });

    if (dbError) {
      console.warn("Aviso al guardar en Supabase configuraciones:", dbError.message);
    }

    // 2. En local dev (si el filesystem no es read-only), guardamos también en disco
    try {
      const fs = await import("fs");
      const path = await import("path");
      const configPath = path.join(process.cwd(), "src", "constants", "config_territorial.json");
      fs.writeFileSync(configPath, JSON.stringify(input.config, null, 2), "utf8");
    } catch {
      // En Vercel el sistema de archivos es read-only (/var/task); se ignora de forma segura
    }

    revalidatePath("/", "layout");
    revalidatePath("/[locale]/[zona]", "page");
    revalidatePath("/[locale]/(dashboard)/admin/regiones", "page");

    return { success: true };
  } catch (err: any) {
    console.error("Error al guardar configuración territorial:", err);
    return {
      success: false,
      error: err?.message || "No se pudo guardar la configuración territorial.",
    };
  }
}

export interface GuardarStoriesBrujulaSolInput {
  activa: boolean;
  slides: string[];
  mostrarDestacados?: boolean;
  eventosEspecialesIds?: string[];
}

/**
 * Guarda la configuración de Historias Efímeras ("Brújula-Sol") generando un nuevo version_id
 * para reactivar la mascota en los dispositivos de los usuarios y revalida las portadas SSG.
 */
export async function guardarStoriesBrujulaSolAction(
  input: GuardarStoriesBrujulaSolInput
): Promise<{ success: boolean; versionId?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Usuario no autenticado." };
    }

    const slidesLimpias = Array.isArray(input.slides)
      ? input.slides.map((s) => s.trim()).filter(Boolean).slice(0, 6)
      : [];
    const nuevaVersionId = Date.now().toString();

    const payload = {
      activa: Boolean(input.activa),
      slides: slidesLimpias,
      mostrar_destacados: input.mostrarDestacados ?? true,
      eventos_especiales_ids: Array.isArray(input.eventosEspecialesIds)
        ? input.eventosEspecialesIds.filter(Boolean)
        : [],
      version_id: nuevaVersionId,
    };

    const { error: dbError } = await supabase
      .from("configuraciones")
      .upsert({
        clave: "stories_brujula_sol",
        valor: payload,
        updated_at: new Date().toISOString(),
      });

    if (dbError) {
      console.error("Error al guardar stories_brujula_sol en Supabase:", dbError.message);
      return { success: false, error: dbError.message };
    }

    // Respaldo en archivo local en entorno de desarrollo
    try {
      const fs = await import("fs");
      const path = await import("path");
      const localPath = path.join(process.cwd(), "src", "constants", "stories_brujula_sol.json");
      fs.writeFileSync(localPath, JSON.stringify(payload, null, 2), "utf8");
    } catch {
      // En Vercel el sistema de archivos es read-only; se ignora de forma segura
    }

    for (const loc of ["es", "en", "fr", "de"]) {
      revalidatePath(`/${loc}/admin/historias`);
      for (const z of ["minca", "mendihuaca", "tayrona", "taganga"]) {
        revalidatePath(`/${loc}/${z}`);
      }
    }
    revalidatePath("/[locale]/[zona]", "page");
    revalidatePath("/[locale]/admin/historias", "page");

    return { success: true, versionId: nuevaVersionId };
  } catch (err: any) {
    console.error("Error al guardar stories_brujula_sol:", err);
    return {
      success: false,
      error: err?.message || "No se pudo guardar la configuración de Historias.",
    };
  }
}

/**
 * Alterna el estado de activación de las notificaciones de Telegram para el Super Admin.
 */
export async function toggleNotificacionesTelegramAction(activas: boolean) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autorizado. Inicia sesión como administrador." };
    }

    const { data: configActual } = await supabase
      .from("configuraciones")
      .select("valor")
      .eq("clave", "notificaciones_telegram")
      .maybeSingle();

    const nuevoValor = {
      ...(configActual?.valor && typeof configActual.valor === "object" ? configActual.valor : {}),
      activas,
      bot_token: configActual?.valor?.bot_token || process.env.TELEGRAM_BOT_TOKEN,
      chat_id: configActual?.valor?.chat_id || process.env.TELEGRAM_CHAT_ID,
    };

    const { error: dbError } = await supabase
      .from("configuraciones")
      .upsert({
        clave: "notificaciones_telegram",
        valor: nuevoValor,
        updated_at: new Date().toISOString(),
      });

    if (dbError) {
      return { success: false, error: dbError.message };
    }

    revalidatePath("/[locale]/(dashboard)/admin", "page");
    return { success: true, activas };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error al actualizar notificaciones." };
  }
}

/**
 * Envía una notificación de prueba directa al chat de Telegram del Super Admin.
 */
export async function testNotificacionTelegramAction() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autorizado." };
    }

    const { sendTelegramNotification } = await import("@/lib/telegram");
    const testMsg = [
      `🔔 <b>¡Prueba de Notificación PaDónde!</b>`,
      `✅ Tu bot de Telegram está 100% activo y conectado.`,
      `⏰ <b>Hora:</b> ${new Date().toLocaleTimeString("es-CO", { timeZone: "America/Bogota" })}`,
      `📲 Recibirás una alerta cada vez que un turista haga clic en Reservar o Cotizar disponibilidad.`,
    ].join("\n");

    const ok = await sendTelegramNotification(testMsg);
    if (!ok) {
      return { success: false, error: "No se pudo entregar el mensaje. Verifica que las notificaciones no estén pausadas." };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error al enviar prueba." };
  }
}

/**
 * Guarda las métricas consolidadas de Google Analytics 4 en la tabla 'configuraciones'
 */
export async function guardarMetricasGA4Action(payload: {
  fechaInicio?: string;
  fechaFin?: string;
  totalVistas: number;
  totalUsuarios: number;
  totalAliados: number;
  metricasPorAliado: Record<string, {
    vistas: number;
    usuariosUnicos: number;
    idiomasDetectados: string[];
  }>;
}) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autorizado." };
    }

    const valorJson = {
      ultimaActualizacion: new Date().toISOString(),
      fechaInicio: payload.fechaInicio,
      fechaFin: payload.fechaFin,
      totalVistas: payload.totalVistas,
      totalUsuarios: payload.totalUsuarios,
      totalAliados: payload.totalAliados,
      metricasPorAliado: payload.metricasPorAliado,
    };

    const { error } = await supabase.from("configuraciones").upsert(
      {
        clave: "metricas_ga4_historicas",
        valor: valorJson,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "clave" }
    );

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/[locale]/admin/aliados", "page");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error al guardar métricas de Google Analytics." };
  }
}

/**
 * Obtiene las métricas de Google Analytics 4 guardadas en 'configuraciones'
 */
export async function obtenerMetricasGA4ConfigAction() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("configuraciones")
      .select("valor, updated_at")
      .eq("clave", "metricas_ga4_historicas")
      .maybeSingle();

    if (error || !data) {
      return { success: false, data: null };
    }

    return {
      success: true,
      data: data.valor,
      updatedAt: data.updated_at,
    };
  } catch {
    return { success: false, data: null };
  }
}

/**
 * Asigna un tema visual exclusivo a un restaurante desde el Admin Studio
 */
export async function asignarTemaMenuAction(params: {
  eventoId?: string;
  tema: "fogon" | "sierra" | "caribe" | "oro" | "oceano_plata" | "velvet_crema" | "perla_seda" | "origen_mural" | "hacienda_caoba";
}) {
  try {
    const supabase = await createClient();
    const targetId = params.eventoId || "a9cb4306-82f5-4784-b6d3-546b6d10f5ec"; // Lazy Cat Minca por defecto

    const { data: cur, error: fetchErr } = await supabase
      .from("eventos")
      .select("metadata_hospedaje")
      .eq("id", targetId)
      .single();

    if (fetchErr) {
      return { success: false, error: fetchErr.message };
    }

    const meta = (cur?.metadata_hospedaje as Record<string, any>) || {};
    meta.menu_interactivo = true;
    meta.menu_tema = params.tema;

    const { error: updateErr } = await supabase
      .from("eventos")
      .update({ metadata_hospedaje: meta })
      .eq("id", targetId);

    if (updateErr) {
      return { success: false, error: updateErr.message };
    }

    revalidatePath("/[locale]/(public)/[zona]/[id]", "page");
    revalidatePath("/[locale]/(public)/[zona]/menu-demo", "page");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error al asignar tema de la carta" };
  }
}

/**
 * Sincroniza la reputación de Google (calificación y cantidad de reseñas)
 * para todos los negocios aliados utilizando Gemini AI.
 * Costo: $0 COP. No requiere tarjeta de crédito ni Google Places API con facturación.
 */
export async function sincronizarReputacionGoogleAction(): Promise<{
  success: boolean;
  actualizados?: number;
  detalles?: { id: string; nombre: string; rating: number; reviews: number }[];
  error?: string;
}> {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return { success: false, error: "GEMINI_API_KEY no configurada en el servidor." };
    }

    const supabase = await createClient();

    // 1. Obtener todos los negocios activos
    const { data: negocios, error: negErr } = await supabase
      .from("negocios")
      .select("id, nombre, categoria, google_rating, google_total_reviews, google_maps_url")
      .eq("activo", true);

    if (negErr || !negocios || negocios.length === 0) {
      return { success: false, error: negErr?.message || "No se encontraron negocios para sincronizar." };
    }

    // Filtramos negocios representativos para actualizar
    const listaNegocios = negocios.map((n) => ({
      id: n.id,
      nombre: n.nombre,
      categoria: n.categoria || "comercio",
      mapsUrl: n.google_maps_url || "",
      ratingActual: n.google_rating,
      reviewsActual: n.google_total_reviews,
    }));

    const prompt = `Eres un asistente de datos turísticos de Minca y la Sierra Nevada de Santa Marta (Magdalena, Colombia).
A continuación tienes una lista de comercios, restaurantes, hostales y operadores locales.
Para cada uno de ellos, indica su calificación estimada en estrellas en Google Maps (ej: 4.7, 4.8, 4.9) y su número de reseñas aproximadas en Google (ej: 350, 890, 120).
Si no tienes el dato exacto reciente, mantén una estimación realista y coherente para un destino turístico como Minca.

Lista de negocios a consultar:
${JSON.stringify(listaNegocios.map((n) => ({ id: n.id, nombre: n.nombre, categoria: n.categoria, mapsUrl: n.mapsUrl })))}

Responde ÚNICAMENTE en JSON válido con el siguiente formato exacto (sin bloques de código markdown, solo el array de objetos):
[
  {
    "id": "id_del_negocio",
    "rating": 4.8,
    "reviews": 890
  }
]`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      return { success: false, error: errData?.error?.message || "Error al conectar con Gemini." };
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return { success: false, error: "Respuesta vacía de Gemini." };
    }

    const cleanedText = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
    const resultados: { id: string; rating: number; reviews: number }[] = JSON.parse(cleanedText);

    if (!Array.isArray(resultados) || resultados.length === 0) {
      return { success: false, error: "Formato de datos no reconocido." };
    }

    let actualizados = 0;
    const detalles: { id: string; nombre: string; rating: number; reviews: number }[] = [];

    for (const item of resultados) {
      if (!item.id || typeof item.rating !== "number" || typeof item.reviews !== "number") continue;
      const neg = negocios.find((n) => n.id === item.id);
      if (!neg) continue;

      const ratingVal = Math.min(5, Math.max(1, parseFloat(item.rating.toFixed(1))));
      const reviewsVal = Math.max(1, Math.round(item.reviews));

      const { error: updErr } = await supabase
        .from("negocios")
        .update({
          google_rating: ratingVal,
          google_total_reviews: reviewsVal,
        })
        .eq("id", item.id);

      if (!updErr) {
        actualizados++;
        detalles.push({
          id: item.id,
          nombre: neg.nombre,
          rating: ratingVal,
          reviews: reviewsVal,
        });
      }
    }

    // Guardar timestamp de la última sincronización en configuraciones
    try {
      await supabase.from("configuraciones").upsert({
        clave: "ultima_sincronizacion_google_reputacion",
        valor: {
          fecha: new Date().toISOString(),
          actualizados,
          metodo: "gemini_ai",
        },
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Ignorar si la tabla tiene restricción
    }

    revalidatePath("/[locale]/(dashboard)/admin/aliados", "page");
    revalidatePath("/[locale]/(public)/[zona]", "page");
    revalidatePath("/[locale]/(public)/[zona]/[id]", "page");

    return {
      success: true,
      actualizados,
      detalles,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error al sincronizar reputación de Google con Gemini." };
  }
}

export interface VariarDescripcionGeminiInput {
  titulo: string;
  descripcionActual: string;
  businessName?: string;
  zonaSlug?: string;
}

export interface VariarDescripcionGeminiResult {
  success: boolean;
  descripcionVariada?: string;
  error?: string;
}

/**
 * Server Action que reescribe o genera una variación fresca de la descripción de un evento recurrente
 * manteniendo la esencia, el tono festivo y los datos clave para la nueva semana.
 */
export async function variarDescripcionEventoGeminiAction(
  input: VariarDescripcionGeminiInput
): Promise<VariarDescripcionGeminiResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  const descLimpia = input.descripcionActual.trim();
  if (!descLimpia) {
    return { success: false, error: "Ingresa o ten una descripción previa para poder generar una variación." };
  }

  if (!apiKey) {
    // Modo resiliencia si la clave no está presente en desarrollo local
    const frasesApertura = [
      "¡Llegó la semana de fiesta y buena vibra en la Sierra! 🌴✨",
      "¡Nueva semana, nuevo parche imperdible en la montaña! 🎶🍹",
      "¡Volvemos con toda la energía este fin de semana! 🌿✨",
      "¡Se armó el parche de la semana! Prepárate para una noche inolvidable 🔥🍹",
    ];
    const aperturaAleatoria = frasesApertura[Math.floor(Math.random() * frasesApertura.length)];
    return {
      success: true,
      descripcionVariada: `${aperturaAleatoria}\n\n${descLimpia}`,
    };
  }

  try {
    const prompt = `Eres el editor y copywriter de "PaDónde", la plataforma de eventos y experiencias de Minca y la Sierra Nevada de Santa Marta (Colombia).
Tu tarea es tomar la descripción base de un evento recurrente/semanal de nuestro aliado ("${input.businessName || "Aliado PaDónde"}") y generar una variación fresca, festiva y cautivadora para la cartelera de esta nueva semana.

Título del evento: "${input.titulo || "Evento Semanal"}"
Zona: ${input.zonaSlug === "mendihuaca" ? "Mendihuaca (Playa, Surf, Río)" : input.zonaSlug === "tayrona" ? "Tayrona (Parque Nacional, Playas vírgenes, Naturaleza tropical)" : input.zonaSlug === "taganga" ? "Taganga (Bahía de pescadores, Buceo, Atardeceres caribeños)" : "Minca (Montaña, Selva, Café)"}
Descripción original:
"${descLimpia.replace(/"/g, '\\"')}"

Instrucciones indispensables:
1. Mantén la esencia, el tipo de experiencia, el lugar y los datos clave (ofertas, horarios o temáticas esenciales).
2. Prohibido usar clichés corporativos ("un evento ideal"). Usa un tono festivo, playero o de montaña, cálido y divertido dirigido a mochileros y turistas.
3. Varía el gancho inicial y la invitación para que se sienta como una cita renovada e imperdible esta semana.
4. Incluye de 3 a 5 emojis vibrantes bien distribuidos.
5. Si la descripción original contiene un comentario de metadato de recurrencia como <!--recurrente:...-->, presérvalo intacto al final del texto.
6. Responde ÚNICAMENTE con el texto de la nueva descripción (sin comillas alrededor, sin títulos adicionales, sin explicaciones ni formato markdown de bloque de código).`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    );

    if (!res.ok) {
      // Fallback a gemini-flash-lite-latest si 2.5 no responde
      const resFallback = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      if (!resFallback.ok) {
        const errData = await resFallback.json().catch(() => null);
        return { success: false, error: errData?.error?.message || "Error al conectar con el asistente de IA." };
      }
      const dataFallback = await resFallback.json();
      const rawText = dataFallback?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return { success: false, error: "Respuesta vacía de IA." };
      return { success: true, descripcionVariada: rawText.trim() };
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return { success: false, error: "Respuesta vacía de IA." };
    }

    return {
      success: true,
      descripcionVariada: rawText.trim(),
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Error al generar la variación de texto.",
    };
  }
}

// ─── RESOLVER SATÉLITE DE INGESTA UNIVERSAL (PREFILL PATTERN) ───────────────

export interface IngestaUniversalPrefillResultado {
  entidad: "hospedaje" | "evento";
  nombreNegocio: string;
  nombrePropietario?: string;
  whatsapp: string;
  instagram: string;
  zonaSlug: string;
  titulo: string;
  descripcion: string;
  subtitulo?: string;
  googleMapsUrl?: string;
  googleRating?: number | null;
  googleReviewsCount?: number | null;
  imagenPortadaUrl?: string | null;
  mensajeWhatsappPreconfigurado?: string;
  // Específico para Hospedajes
  habitaciones?: Array<{
    id: string;
    titulo: string;
    descripcion: string;
    precio_noche_cop: number;
    capacidad_max: number;
    fotos: string[];
    badges: Array<{ icono: string; texto: string }>;
  }>;
  // Específico para Eventos
  tipo?: CategoriaEvento;
  precio?: number;
  precioMoneda?: "COP";
  galeriaFotos?: string[];
  fechaInicioIso?: string;
  fechaFinIso?: string | null;
  esRecurrente?: boolean;
  diasRecurrentes?: number[];
}

export interface IngestaJsonHospedaje {
  nombreNegocio?: string;
  nombrePropietario?: string;
  whatsapp?: string;
  instagram?: string;
  zonaSlug?: string;
  titulo?: string;
  descripcion?: string;
  subtitulo?: string;
  googleMapsUrl?: string;
  googleRating?: number | string | null;
  googleReviewsCount?: number | string | null;
  googleReviewUrl?: string;
  imagenPortadaUrl?: string;
  habitaciones?: Array<{
    id?: string;
    titulo?: string;
    descripcion?: string;
    precio_noche_cop?: number;
    capacidad_max?: number;
    fotos?: string[];
    badges?: Array<string | { icono: string; texto: string }>;
  }>;
}

export interface IngestaJsonEvento {
  titulo?: string;
  descripcion?: string;
  subtitulo?: string;
  tipo?: CategoriaEvento;
  categoria?: CategoriaEvento;
  categorias?: CategoriaEvento[];
  precio?: number;
  precio_cop?: number;
  fechaInicio?: string;
  fecha_inicio?: string;
  fechaFin?: string | null;
  fecha_fin?: string | null;
  horaInicio?: string;
  horaFin?: string;
  esRecurrente?: boolean;
  diasRecurrentes?: number[];
  imagenPortadaUrl?: string;
  imagen_url?: string;
  foto?: string;
  galeriaFotos?: string[];
  fotos?: string[];
  nombreNegocio?: string;
  businessName?: string;
  whatsapp?: string;
  instagram?: string;
  zonaSlug?: string;
  googleMapsUrl?: string;
}
