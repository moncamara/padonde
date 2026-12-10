"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "@/i18n/routing";
import {
  guardarHospedajeAction,
  eliminarEventoAdminAction,
  importarImagenDesdeUrlAction,
  importarLoteImagenesHospedajeAction,
  procesarUrlsFotosAction,
  generarCopyHospedajeGeminiAction,
  type IngestaJsonHospedaje,
} from "../actions";
import { ModalCargarJson } from "../ModalCargarJson";
import { uploadEventImage, uploadEventVideo } from "@/lib/supabase/storage";
import type { BadgeHabitacion } from "@/lib/types";
import { ModalClasificadorFotosIA } from "./ModalClasificadorFotosIA";
import {
  extraerYOptimizarUrls,
  SCRIPT_EXTRACCION_BOOKING_AIRBNB,
  BOOKMARKLET_URI,
} from "@/lib/fotoUtils";
import { buscarCoincidenciaHospedaje } from "@/lib/hospedajeParser";
import { extraerGoogleReviewUrl } from "@/lib/utils";
import { AliadoSelectorField, type AliadoConVerticales } from "../AliadoSelectorField";


interface ModalEditarHospedajeProps {
  hospedaje?: any | null;
  zonas: Array<{ id: string; nombre: string; slug: string }>;
  aliados?: AliadoConVerticales[];
  hospedajesExistentes?: any[];
  abrirConModalJson?: boolean;
  onClose: () => void;
  onSaved?: (updated: any) => void;
  onDeleted?: (id: string) => void;
}

import { COMODIDADES_ADMIN } from "@/lib/constants/comodidadesHabitacion";

const BADGES_DISPONIBLES: BadgeHabitacion[] = COMODIDADES_ADMIN;

export function ModalEditarHospedaje({
  hospedaje,
  zonas,
  aliados = [],
  hospedajesExistentes = [],
  abrirConModalJson = false,
  onClose,
  onSaved,
  onDeleted,
}: ModalEditarHospedajeProps) {
  const router = useRouter();
  const isEdicion = Boolean(hospedaje?.id && !hospedaje?.id.startsWith("temp-"));

  // Vínculo explícito con la tabla maestra `negocios`
  const [selectedNegocioId, setSelectedNegocioId] = useState<string | null>(
    hospedaje?.negocio_id || hospedaje?.negocio?.id || null
  );
  const [actualizarDatosMaestros, setActualizarDatosMaestros] = useState(false);

  // Estados Datos Generales (Soporta registros existentes de BD o borradores del Asistente)
  const [nombreNegocio, setNombreNegocio] = useState(
    hospedaje?.negocio?.nombre || hospedaje?.nombreNegocio || ""
  );
  const [whatsapp, setWhatsapp] = useState(
    hospedaje?.negocio?.whatsapp || hospedaje?.whatsapp || ""
  );
  const [nombrePropietario, setNombrePropietario] = useState(
    hospedaje?.metadata_hospedaje?.contacto_propietario ||
      hospedaje?.nombrePropietario ||
      ""
  );
  const [instagram, setInstagram] = useState(
    hospedaje?.negocio?.instagram || hospedaje?.instagram || ""
  );
  const [titulo, setTitulo] = useState(hospedaje?.titulo || "");
  const [descripcion, setDescripcion] = useState(hospedaje?.descripcion || "");
  const [zonaSlug, setZonaSlug] = useState(
    hospedaje?.zonas?.slug || hospedaje?.zonaSlug || zonas[0]?.slug || "minca"
  );
  const [imagenUrl, setImagenUrl] = useState(hospedaje?.imagen_url || hospedaje?.imagenUrl || "");
  const [galeriaFotos, setGaleriaFotos] = useState<string[]>(() => {
    const raw =
      hospedaje?.metadata_hospedaje?.galeria_fotos ||
      hospedaje?.galeriaFotos;
    return Array.isArray(raw)
      ? raw.filter((u: any) => typeof u === "string" && u.trim().length > 0)
      : [];
  });
  const [urlGaleriaInput, setUrlGaleriaInput] = useState("");
  // Modo de visualización (null-safe ⇒ "habitaciones_con_fotos"). Cambiarlo NO borra fotos.
  const [modoVisualizacion, setModoVisualizacion] = useState<
    "habitaciones_con_fotos" | "galeria_y_lista_precios"
  >(
    hospedaje?.metadata_hospedaje?.modo_visualizacion === "galeria_y_lista_precios"
      ? "galeria_y_lista_precios"
      : "habitaciones_con_fotos"
  );
  const [galeriaHabitaciones, setGaleriaHabitaciones] = useState<string[]>(() => {
    const raw = hospedaje?.metadata_hospedaje?.galeria_habitaciones;
    return Array.isArray(raw)
      ? raw.filter((u: any) => typeof u === "string" && u.trim().length > 0)
      : [];
  });
  const [destacado, setDestacado] = useState(Boolean(hospedaje?.destacado));
  const [videoUrl, setVideoUrl] = useState<string>(
    hospedaje?.video_url || (hospedaje?.metadata_hospedaje as any)?.video_url || ""
  );
  const [subiendoVideo, setSubiendoVideo] = useState(false);
  const [mostrarUrlVideoDirecta, setMostrarUrlVideoDirecta] = useState(false);

  // Control de Encuadre Vertical Dinámico (Focal Point) de la Portada
  const [posicionPortada, setPosicionPortada] = useState<string>(() => {
    const raw =
      hospedaje?.metadata_hospedaje?.posicion_portada ||
      (hospedaje?.metadata_hospedaje as any)?.posicionPortada;
    if (!raw) return "50%";
    if (typeof raw === "number") return `${raw}%`;
    if (typeof raw === "string") {
      if (raw === "top" || raw === "arriba") return "20%";
      if (raw === "center" || raw === "centro") return "50%";
      if (raw === "bottom" || raw === "abajo") return "80%";
      return raw.includes("%") ? raw : `${raw}%`;
    }
    return "50%";
  });

  // Estados Google Rating (con fallback directo desde negocio.* para no perder datos guardados en Aliados)
  const [ratingGoogle, setRatingGoogle] = useState(() => {
    const val =
      hospedaje?.metadata_hospedaje?.google_reputacion?.rating ??
      hospedaje?.negocio?.google_rating ??
      hospedaje?.ratingGoogle;
    return val !== undefined && val !== null && Number(val) > 0 ? String(val) : "";
  });
  const [reviewsGoogle, setReviewsGoogle] = useState(() => {
    const val =
      hospedaje?.metadata_hospedaje?.google_reputacion?.total_reviews ??
      hospedaje?.negocio?.google_total_reviews ??
      hospedaje?.reviewsGoogle;
    return val !== undefined && val !== null && Number(val) > 0 ? String(val) : "";
  });
  const [mapsUrl, setMapsUrl] = useState(
    hospedaje?.metadata_hospedaje?.google_reputacion?.maps_url ||
      hospedaje?.negocio?.google_maps_url ||
      hospedaje?.mapsUrl ||
      ""
  );
  const [googleReviewUrl, setGoogleReviewUrl] = useState<string>(() => {
    const raw =
      hospedaje?.metadata_hospedaje?.google_review_url ||
      hospedaje?.negocio?.google_review_url ||
      hospedaje?.googleReviewUrl;
    if (raw && (raw.includes("search.google.com/local/writereview") || raw.includes("g.page/r/"))) {
      return raw;
    }
    const auto =
      extraerGoogleReviewUrl(raw) ||
      extraerGoogleReviewUrl(
        hospedaje?.metadata_hospedaje?.google_reputacion?.maps_url ||
          hospedaje?.negocio?.google_maps_url ||
          hospedaje?.mapsUrl
      );
    if (auto) return auto;
    const nom = ((hospedaje?.titulo || "") + " " + (hospedaje?.negocio?.nombre || "") + " " + (hospedaje?.nombreNegocio || "")).toLowerCase();
    if (nom.includes("velero")) {
      return "https://search.google.com/local/writereview?placeid=ChIJk8ryXc6V9I4RecrT8ADg0SE";
    }
    if (nom.includes("almendr")) {
      return "https://search.google.com/local/writereview?placeid=ChIJiwR53JiV9I4RuLUXsKSFFzw";
    }
    if (nom.includes("mompe")) {
      return "https://search.google.com/local/writereview?placeid=ChIJaSJS53H19I4RqVvLCT4BGfQ";
    }
    if (nom.includes("marley")) {
      return "https://search.google.com/local/writereview?placeid=ChIJpSe4a_319I4RvXXlynR0mMc";
    }
    return raw || "";
  });

  // Estados Habitaciones
  const [habitaciones, setHabitaciones] = useState<any[]>(
    hospedaje?.metadata_hospedaje?.habitaciones ||
      hospedaje?.habitaciones || [
        {
          id: "hab-1",
          titulo: "Habitación Privada",
          descripcion: "",
          precio_noche_cop: 120000,
          capacidad_max: 2,
          fotos: [],
          badges: [
            { icono: "🚿", texto: "Baño privado" },
            { icono: "🍳", texto: "Desayuno incluido" },
          ],
        },
      ]
  );

  // Estados Importador Rápido de Fotos (Booking, Airbnb o URLs Masivas)
  const [urlsImportador, setUrlsImportador] = useState("");
  const [fotosImportadas, setFotosImportadas] = useState<string[]>(() => {
    const urls: string[] = [];
    const portVal = hospedaje?.imagen_url || hospedaje?.imagenUrl;
    if (portVal) urls.push(portVal);
    const galVal =
      hospedaje?.metadata_hospedaje?.galeria_fotos ||
      hospedaje?.galeriaFotos ||
      [];
    if (Array.isArray(galVal)) {
      galVal.forEach((f: string) => {
        if (f) urls.push(f);
      });
    }
    const habsVal = hospedaje?.metadata_hospedaje?.habitaciones || hospedaje?.habitaciones || [];
    habsVal.forEach((h: any) => {
      (h.fotos || []).forEach((f: string) => {
        if (f) urls.push(f);
      });
    });
    return Array.from(new Set(urls));
  });
  const [mostrarGuiaBookmarklet, setMostrarGuiaBookmarklet] = useState(false);
  const [copiadoBookmarklet, setCopiadoBookmarklet] = useState(false);
  const [habitacionDestinoId, setHabitacionDestinoId] = useState<string>("todas");
  const [mensajeImportacion, setMensajeImportacion] = useState<string | null>(null);

  const [isSubiendoFoto, setIsSubiendoFoto] = useState(false);
  const [isGuardando, setIsGuardando] = useState(false);
  const [isRegenerandoAI, setIsRegenerandoAI] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mostrarModalJson, setMostrarModalJson] = useState(abrirConModalJson);
  const [mensajeExitoJson, setMensajeExitoJson] = useState<string | null>(null);
  const [avisoFotosBloqueadas, setAvisoFotosBloqueadas] = useState<string | null>(null);
  const [isMigrandoFotosWebP, setIsMigrandoFotosWebP] = useState(false);
  const [isProcesandoFotos, setIsProcesandoFotos] = useState(false);
  const [progresoMigracion, setProgresoMigracion] = useState<string | null>(null);

  // Sincronizar concurrentemente fotos externas hacia Supabase Storage (Sharp WebP)
  const sincronizarFotosAStorage = async (habsInput?: any[], portInput?: string) => {
    const port = portInput ?? imagenUrl;
    const habs = habsInput ?? habitaciones;
    const urlsExternas: string[] = [];

    if (port && !port.includes("supabase.co") && !port.startsWith("blob:")) {
      urlsExternas.push(port);
    }
    galeriaFotos.forEach((f: string) => {
      if (f && !f.includes("supabase.co") && !f.startsWith("blob:")) {
        urlsExternas.push(f);
      }
    });
    habs.forEach((h: any) => {
      (h.fotos || []).forEach((f: string) => {
        if (f && !f.includes("supabase.co") && !f.startsWith("blob:")) {
          urlsExternas.push(f);
        }
      });
    });

    const unicas = Array.from(new Set(urlsExternas));
    if (unicas.length === 0) return;

    setIsMigrandoFotosWebP(true);
    setProgresoMigracion(`☁️ Optimizando ${unicas.length} fotos a WebP en PaDónde Storage...`);

    try {
      const res = await procesarUrlsFotosAction(unicas);
      if (res.success && res.mapeo && Object.keys(res.mapeo).length > 0) {
        if (port && res.mapeo[port]) {
          setImagenUrl(res.mapeo[port]);
        }
        setGaleriaFotos((prev) =>
          prev.map((f: string) => res.mapeo[f] || f)
        );
        setHabitaciones((prev) =>
          prev.map((h) => ({
            ...h,
            fotos: (h.fotos || []).map((f: string) => res.mapeo[f] || f),
          }))
        );
        setFotosImportadas((prev) => {
          const reemplazadas = prev.map((f) => res.mapeo[f] || f);
          const mapeadas = Object.values(res.mapeo);
          return Array.from(new Set([...reemplazadas, ...mapeadas]));
        });
        if (res.fallidas && res.fallidas.length > 0) {
          setAvisoFotosBloqueadas(
            `Foto no disponible por bloqueo del servidor de origen (${res.fallidas.length} foto(s)). Sube el archivo manualmente.`
          );
        }
        setProgresoMigracion(`🎉 ¡${res.urlsProcesadas.length} fotos optimizadas a WebP y alojadas en PaDónde!`);
      } else {
        if (res.fallidas && res.fallidas.length > 0) {
          setAvisoFotosBloqueadas(
            `Foto no disponible por bloqueo del servidor de origen (${res.fallidas.length} foto(s)). Sube el archivo manualmente.`
          );
        }
        setProgresoMigracion(null);
      }
    } catch {
      setProgresoMigracion(null);
    } finally {
      setIsMigrandoFotosWebP(false);
      setTimeout(() => setProgresoMigracion(null), 4000);
    }
  };

  const modalScrollRef = useRef<HTMLDivElement>(null);
  const outerScrollRef = useRef<HTMLDivElement>(null);
  const timeoutsRef = useRef<NodeJS.Timeout[]>([]);

  const safeTimeout = (fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timeoutsRef.current.push(t);
    return t;
  };

  // Asegurar que el modal abra desde arriba en una sola pasada estable y limpiar timers activos
  useEffect(() => {
    if (modalScrollRef.current) modalScrollRef.current.scrollTop = 0;
    if (outerScrollRef.current) outerScrollRef.current.scrollTop = 0;
    return () => {
      timeoutsRef.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  const handleAplicarJsonHospedaje = async (parsed: any) => {
    // 1. Pre-poblar estado local (null-safe: no sobrescribe campos ausentes)
    if (parsed.nombreNegocio !== undefined) setNombreNegocio(parsed.nombreNegocio);
    if (parsed.nombrePropietario !== undefined) setNombrePropietario(parsed.nombrePropietario);
    if (parsed.whatsapp !== undefined) {
      let clean = String(parsed.whatsapp).replace(/\D/g, "");
      if (clean.length === 10 && clean.startsWith("3")) clean = `57${clean}`;
      setWhatsapp(clean || parsed.whatsapp);
    }
    if (parsed.instagram !== undefined) setInstagram(String(parsed.instagram).replace(/^@/, ""));
    if (parsed.zonaSlug !== undefined) setZonaSlug(parsed.zonaSlug);
    if (parsed.titulo !== undefined) setTitulo(parsed.titulo);
    if (parsed.descripcion !== undefined) setDescripcion(parsed.descripcion);
    if (parsed.googleMapsUrl !== undefined) setMapsUrl(parsed.googleMapsUrl);
    if (parsed.googleRating !== undefined && parsed.googleRating !== null) {
      setRatingGoogle(parsed.googleRating.toString());
    }
    if (parsed.googleReviewsCount !== undefined && parsed.googleReviewsCount !== null) {
      setReviewsGoogle(parsed.googleReviewsCount.toString());
    }
    if (parsed.googleReviewUrl !== undefined) setGoogleReviewUrl(parsed.googleReviewUrl);
    if (parsed.imagenPortadaUrl !== undefined) setImagenUrl(parsed.imagenPortadaUrl);

    // 2. Inyectar habitaciones dinámicamente con sus fotos ya optimizadas en Supabase Storage
    let habsMapeadas: any[] = habitaciones;
    if (Array.isArray(parsed.habitaciones) && parsed.habitaciones.length > 0) {
      habsMapeadas = parsed.habitaciones.map((hab: any, idx: number) => {
        const badgesNormalizados = Array.isArray(hab.badges)
          ? hab.badges.map((b: any) => {
              if (typeof b === "string") {
                const textoLimpio = b.trim();
                const encontrado = BADGES_DISPONIBLES.find(
                  (bd) => bd.texto.toLowerCase() === textoLimpio.toLowerCase()
                );
                return encontrado || { icono: "✨", texto: textoLimpio };
              }
              return {
                icono: b.icono || "✨",
                texto: b.texto || "Incluido",
              };
            })
          : [
              { icono: "🚿", texto: "Baño privado" },
              { icono: "✨", texto: "Confort" },
            ];

        const fotosHab = Array.isArray(hab.fotos)
          ? hab.fotos.filter((f: any) => typeof f === "string" && f.trim())
          : [];

        return {
          id: hab.id || `hab-${Date.now()}-${idx}`,
          titulo: hab.titulo || `Habitación ${idx + 1}`,
          descripcion: hab.descripcion || "",
          precio_noche_cop: Number(hab.precio_noche_cop) || 0,
          capacidad_max: Number(hab.capacidad_max) || 2,
          fotos: fotosHab,
          badges: badgesNormalizados,
        };
      });
      setHabitaciones(habsMapeadas);
    }

    // 3. Registrar fotos importadas en el pool del hospedaje
    const fotosNuevas: string[] = [];
    if (parsed.imagenPortadaUrl) fotosNuevas.push(parsed.imagenPortadaUrl);
    habsMapeadas.forEach((h: any) => {
      (h.fotos || []).forEach((f: string) => {
        if (f) fotosNuevas.push(f);
      });
    });
    const fallidasCount = parsed.__fotosFallidasCount || 0;
    if (fallidasCount > 0) {
      setAvisoFotosBloqueadas(
        `Foto no disponible por bloqueo del servidor de origen (${fallidasCount} foto(s)). Sube el archivo manualmente.`
      );
      setMensajeExitoJson(
        `🎉 Datos cargados desde JSON. ${fallidasCount} foto(s) protegidas por el servidor externo; puedes subirlas manualmente.`
      );
    } else {
      setAvisoFotosBloqueadas(null);
      setMensajeExitoJson("🎉 Datos y habitaciones cargados desde JSON con fotos listas en Supabase.");
    }
    safeTimeout(() => setMensajeExitoJson(null), 8000);
  };

  const coincidenciaDuplicado =
    !isEdicion &&
    hospedajesExistentes.length > 0 &&
    (nombreNegocio.trim().length >= 3 || whatsapp.trim().length >= 7)
      ? buscarCoincidenciaHospedaje(
          { nombre: nombreNegocio, telefono: whatsapp },
          hospedajesExistentes,
          hospedaje?.id
        )
      : null;

  // Regenerar copy de hospedaje con Gemini AI
  const handleRegenerarCopyGemini = async () => {
    setIsRegenerandoAI(true);
    try {
      const res = await generarCopyHospedajeGeminiAction({
        textoBruto: `${nombreNegocio}. ${descripcion}`,
        nombreNegocio,
        zonaSlug,
      });
      if (res.success) {
        if (res.titulo) setTitulo(res.titulo);
        if (res.descripcion) {
          let descConDestacados = res.descripcion;
          if (res.destacados && res.destacados.length > 0) {
            descConDestacados += "\n\n🌿 Destacados del lugar:\n" + res.destacados.map((d) => `• ${d}`).join("\n");
          }
          setDescripcion(descConDestacados);
        }
      } else {
        alert(res.error || "No se pudo regenerar con Gemini.");
      }
    } catch {
      alert("Error al conectar con Gemini AI.");
    } finally {
      setIsRegenerandoAI(false);
    }
  };

  // Manejador de pegado de URLs en el importador (Procesamiento Server-Side obligatorio)
  const handlePegarUrlsImportador = async (texto: string) => {
    setUrlsImportador(texto);
    const urlsExtraidas = extraerYOptimizarUrls(texto);
    if (urlsExtraidas.length === 0) return;

    setIsProcesandoFotos(true);
    setMensajeImportacion(`⚡ Optimizando y subiendo ${urlsExtraidas.length} foto(s) a PaDónde Storage...`);

    try {
      const res = await procesarUrlsFotosAction(urlsExtraidas);
      if (res.success && res.urlsProcesadas && res.urlsProcesadas.length > 0) {
        setFotosImportadas((prev) => {
          const nuevas = res.urlsProcesadas.filter((u) => !prev.includes(u));
          return [...prev, ...nuevas];
        });
        setMensajeImportacion(`🎉 ${res.urlsProcesadas.length} foto(s) WebP alojadas en PaDónde Storage listas.`);
      } else {
        setMensajeImportacion("⚠️ No se pudieron procesar algunas fotos.");
      }
    } catch (err) {
      console.error("Error al procesar fotos:", err);
      setMensajeImportacion("⚠️ Error al conectar con el servidor.");
    } finally {
      setIsProcesandoFotos(false);
      safeTimeout(() => setMensajeImportacion(null), 4000);
    }
  };

  const handleEliminarFotoImportada = (idx: number) => {
    setFotosImportadas((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleLimpiarFotosImportadas = () => {
    setFotosImportadas([]);
    setUrlsImportador("");
    setMensajeImportacion(null);
  };

  // Distribuir fotos importadas entre las habitaciones, galería superior o portada
  const handleDistribuirFotos = () => {
    if (fotosImportadas.length === 0) return;

    // Si aún no hay portada, fijamos la primera foto como portada por defecto
    if (!imagenUrl && fotosImportadas[0]) {
      setImagenUrl(fotosImportadas[0]);
    }

    if (habitacionDestinoId === "galeria_superior") {
      setGaleriaFotos((prev) => {
        const nuevas = fotosImportadas.filter(
          (f) => f && f !== imagenUrl && !prev.includes(f)
        );
        return [...prev, ...nuevas].slice(0, 12);
      });
      setMensajeImportacion(
        `✅ Fotos agregadas a la Galería Superior del Hospedaje (carrusel arriba en el detalle).`
      );
      safeTimeout(() => setMensajeImportacion(null), 4000);
      return;
    }

    if (habitaciones.length === 0) {
      alert("Por favor crea al menos una habitación antes de distribuir las fotos.");
      return;
    }

    if (habitacionDestinoId === "todas") {
      // Distribuir equitativamente en round-robin entre todas las habitaciones
      setHabitaciones((prev) => {
        const copy = prev.map((h) => ({ ...h, fotos: [...(h.fotos || [])] }));
        fotosImportadas.forEach((foto, i) => {
          const indexHab = i % copy.length;
          if (!copy[indexHab].fotos.includes(foto)) {
            copy[indexHab].fotos.push(foto);
          }
        });
        return copy;
      });
      setMensajeImportacion(
        `✅ ${fotosImportadas.length} fotos distribuidas equitativamente entre las ${habitaciones.length} habitaciones.`
      );
    } else {
      // Asignar todas a la habitación seleccionada
      setHabitaciones((prev) => {
        return prev.map((hab, idx) => {
          const idActual = hab.id || `hab-${idx}`;
          if (idActual === habitacionDestinoId) {
            const fotosActuales = hab.fotos || [];
            const nuevas = fotosImportadas.filter((f) => !fotosActuales.includes(f));
            return {
              ...hab,
              fotos: [...fotosActuales, ...nuevas],
            };
          }
          return hab;
        });
      });
      const habEncontrada = habitaciones.find(
        (h, i) => (h.id || `hab-${i}`) === habitacionDestinoId
      );
      const habNombre = habEncontrada?.titulo || "la habitación seleccionada";
      setMensajeImportacion(`✅ ${fotosImportadas.length} fotos asignadas a "${habNombre}".`);
    }

    safeTimeout(() => setMensajeImportacion(null), 4000);
  };

  // Modal de Clasificación Mágica de Fotos con IA
  const [mostrarClasificadorFotos, setMostrarClasificadorFotos] = useState(false);

  const handleAplicarFotosClasificadas = (data: {
    portadaUrl?: string;
    asignacionesPorHabitacion: Record<string, string[]>;
  }) => {
    if (data.portadaUrl) {
      setImagenUrl(data.portadaUrl);
    }
    setHabitaciones((prev) => {
      return prev.map((hab, idx) => {
        const habId = hab.id || `hab-${idx}`;
        const nuevasFotos = data.asignacionesPorHabitacion[habId];
        if (nuevasFotos && nuevasFotos.length > 0) {
          const fotosActuales = hab.fotos || [];
          const agregadas = nuevasFotos.filter((f) => !fotosActuales.includes(f));
          return {
            ...hab,
            id: habId,
            fotos: [...fotosActuales, ...agregadas],
          };
        }
        return hab.id ? hab : { ...hab, id: habId };
      });
    });
  };

  // Estados de eliminación segura con 2 pasos
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [isEliminando, setIsEliminando] = useState(false);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);

  async function handleEliminar() {
    if (!hospedaje?.id) return;
    setIsEliminando(true);
    setErrorEliminar(null);
    try {
      const res = await eliminarEventoAdminAction(hospedaje.id);
      if (!res.success) {
        setErrorEliminar(res.error || "No se pudo eliminar el hospedaje.");
        setIsEliminando(false);
        return;
      }
      onDeleted?.(hospedaje.id);
      router.refresh();
      onClose();
    } catch (err: any) {
      setErrorEliminar(err?.message || "Error al eliminar el hospedaje.");
      setIsEliminando(false);
    }
  }

  // Manejo de Habitaciones dinámicas
  const agregarHabitacion = () => {
    setHabitaciones((prev) => [
      ...prev,
      {
        id: `hab-${Date.now()}`,
        titulo: `Habitación ${prev.length + 1}`,
        descripcion: "",
        precio_noche_cop: 90000,
        capacidad_max: 2,
        fotos: [],
        badges: [{ icono: "🚿", texto: "Baño privado" }],
      },
    ]);
  };

  const eliminarHabitacion = (index: number) => {
    setHabitaciones((prev) => prev.filter((_, i) => i !== index));
  };

  const actualizarHabitacion = (index: number, campo: string, valor: any) => {
    setHabitaciones((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [campo]: valor };
      return copy;
    });
  };

  const toggleBadge = (indexHab: number, badge: BadgeHabitacion) => {
    setHabitaciones((prev) => {
      const copy = [...prev];
      const badgesActuales = copy[indexHab].badges || [];
      const existe = badgesActuales.some((b: any) => b.texto === badge.texto);

      if (existe) {
        copy[indexHab].badges = badgesActuales.filter((b: any) => b.texto !== badge.texto);
      } else {
        copy[indexHab].badges = [...badgesActuales, badge];
      }
      return copy;
    });
  };

  // Subida de imagen de portada
  const handleUploadPortada = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsSubiendoFoto(true);
    try {
      const url = await uploadEventImage(file);
      if (url) setImagenUrl(url);
    } catch {
      setErrorMsg("Error al subir imagen de portada");
    } finally {
      setIsSubiendoFoto(false);
    }
  };

  // Subida de múltiples fotos para la Galería Superior del Hospedaje (Áreas comunes / Carrusel de arriba)
  const handleUploadGaleriaSuperior = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsSubiendoFoto(true);
    try {
      const nuevasUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const url = await uploadEventImage(files[i]);
        if (url) nuevasUrls.push(url);
      }
      if (nuevasUrls.length > 0) {
        setGaleriaFotos((prev) => {
          const limpias = nuevasUrls.filter((u) => !prev.includes(u));
          return [...prev, ...limpias].slice(0, 12);
        });
      }
    } catch {
      setErrorMsg("Error al subir fotos a la galería superior del hospedaje");
    } finally {
      setIsSubiendoFoto(false);
      e.target.value = "";
    }
  };

  const handleAgregarUrlGaleriaSuperior = async () => {
    const raw = urlGaleriaInput.trim();
    if (!raw) return;
    const extraidas = extraerYOptimizarUrls(raw);
    const candidatas = extraidas.length > 0 ? extraidas : [raw];
    setUrlGaleriaInput("");

    const externas = candidatas.filter(
      (u) => !u.includes("supabase.co") && !u.startsWith("blob:")
    );
    if (externas.length > 0) {
      setIsSubiendoFoto(true);
      try {
        const res = await procesarUrlsFotosAction(externas);
        const procesadas = candidatas.map((u) => res.mapeo?.[u] || u);
        setGaleriaFotos((prev) => {
          const nuevas = procesadas.filter((u) => u && !prev.includes(u));
          return [...prev, ...nuevas].slice(0, 12);
        });
      } catch {
        setGaleriaFotos((prev) => {
          const nuevas = candidatas.filter((u) => u && !prev.includes(u));
          return [...prev, ...nuevas].slice(0, 12);
        });
      } finally {
        setIsSubiendoFoto(false);
      }
    } else {
      setGaleriaFotos((prev) => {
        const nuevas = candidatas.filter((u) => u && !prev.includes(u));
        return [...prev, ...nuevas].slice(0, 12);
      });
    }
  };

  const eliminarFotoGaleriaSuperior = (idx: number) => {
    setGaleriaFotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const moverFotoGaleriaSuperior = (fromIdx: number, toIdx: number) => {
    setGaleriaFotos((prev) => {
      if (toIdx < 0 || toIdx >= prev.length) return prev;
      const copy = [...prev];
      const [movida] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, movida);
      return copy;
    });
  };

  const promoverFotoGaleriaAPortada = (idx: number) => {
    const elegida = galeriaFotos[idx];
    if (!elegida) return;
    const portadaAnterior = imagenUrl;
    setImagenUrl(elegida);
    setGaleriaFotos((prev) => {
      const sinElegida = prev.filter((_, i) => i !== idx);
      return portadaAnterior && !sinElegida.includes(portadaAnterior)
        ? [portadaAnterior, ...sinElegida]
        : sinElegida;
    });
  };

  // Subida de fotos para habitaciones
  const handleUploadFotoHabitacion = async (
    indexHab: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsSubiendoFoto(true);
    try {
      const urls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const url = await uploadEventImage(files[i]);
        if (url) urls.push(url);
      }

      setHabitaciones((prev) => {
        const copy = [...prev];
        const fotosActuales = copy[indexHab]?.fotos || [];
        copy[indexHab] = {
          ...copy[indexHab],
          fotos: [...fotosActuales, ...urls],
        };
        return copy;
      });
    } catch {
      setErrorMsg("Error al subir fotos de la habitación");
    } finally {
      setIsSubiendoFoto(false);
    }
  };

  // Eliminar una foto individual de la habitación
  const eliminarFotoHabitacion = (indexHab: number, fotoIndex: number) => {
    setHabitaciones((prev) => {
      const copy = [...prev];
      const fotosActuales = copy[indexHab]?.fotos || [];
      copy[indexHab] = {
        ...copy[indexHab],
        fotos: fotosActuales.filter((_: string, i: number) => i !== fotoIndex),
      };
      return copy;
    });
  };

  // Reordenar foto para colocarla como portada (índice 0)
  const hacerFotoPortadaHabitacion = (indexHab: number, fotoIndex: number) => {
    setHabitaciones((prev) => {
      const copy = [...prev];
      const fotosActuales = [...(copy[indexHab]?.fotos || [])];
      if (fotoIndex > 0 && fotoIndex < fotosActuales.length) {
        const [foto] = fotosActuales.splice(fotoIndex, 1);
        fotosActuales.unshift(foto);
        copy[indexHab] = {
          ...copy[indexHab],
          fotos: fotosActuales,
        };
      }
      return copy;
    });
  };

  // Reordenar fotos mediante Drag and Drop nativo
  const reordenarFotosHabitacion = (indexHab: number, fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    setHabitaciones((prev) => {
      const copy = [...prev];
      const fotosActuales = [...(copy[indexHab]?.fotos || [])];
      if (
        fromIndex < 0 ||
        fromIndex >= fotosActuales.length ||
        toIndex < 0 ||
        toIndex >= fotosActuales.length
      ) {
        return copy;
      }
      const [fotoMovida] = fotosActuales.splice(fromIndex, 1);
      fotosActuales.splice(toIndex, 0, fotoMovida);
      copy[indexHab] = {
        ...copy[indexHab],
        fotos: fotosActuales,
      };
      return copy;
    });
  };

  // Agregar foto mediante URL externa o ruta local (admite una o varias URLs separadas por coma o salto de línea)
  const agregarFotoPorUrl = (indexHab: number, urlOrUrls: string) => {
    const urls = extraerYOptimizarUrls(urlOrUrls);
    if (urls.length === 0) return;
    setHabitaciones((prev) => {
      const copy = [...prev];
      const fotosActuales = copy[indexHab]?.fotos || [];
      const nuevas = urls.filter((u) => !fotosActuales.includes(u));
      copy[indexHab] = {
        ...copy[indexHab],
        fotos: [...fotosActuales, ...nuevas],
      };
      return copy;
    });
  };

  // Reemplazar la URL de una foto (ej: al convertir una URL externa a Supabase Storage)
  const reemplazarFotoHabitacion = (
    indexHab: number,
    fotoIndex: number,
    nuevaUrl: string
  ) => {
    setHabitaciones((prev) => {
      const copy = [...prev];
      const fotosActuales = [...(copy[indexHab]?.fotos || [])];
      fotosActuales[fotoIndex] = nuevaUrl;
      copy[indexHab] = {
        ...copy[indexHab],
        fotos: fotosActuales,
      };
      return copy;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsGuardando(true);

    try {
      const galeriaLimpia = galeriaFotos
        .map((f) => f.trim())
        .filter((f) => Boolean(f) && f !== imagenUrl.trim());

      const ahoraIso = new Date().toISOString();
      const metadataHospedaje = {
        ...(hospedaje?.metadata_hospedaje || {}),
        ultima_edicion: ahoraIso,
        check_in_hora: hospedaje?.metadata_hospedaje?.check_in_hora || "14:00",
        check_out_hora: hospedaje?.metadata_hospedaje?.check_out_hora || "11:00",
        contacto_propietario: nombrePropietario.trim() || undefined,
        posicion_portada: posicionPortada || "50%",
        posicionPortada: posicionPortada || "50%",
        galeria_fotos: galeriaLimpia.length > 0 ? galeriaLimpia : undefined,
        galeria_habitaciones: galeriaHabitaciones,
        modo_visualizacion: modoVisualizacion,
        google_reputacion:
          ratingGoogle.trim() || reviewsGoogle.trim() || mapsUrl.trim()
            ? {
                rating: ratingGoogle.trim() ? parseFloat(ratingGoogle) || 0 : 0,
                total_reviews: reviewsGoogle.trim() ? parseInt(reviewsGoogle, 10) || 0 : 0,
                maps_url: mapsUrl.trim(),
              }
            : undefined,
        google_review_url:
          (googleReviewUrl && (googleReviewUrl.includes("search.google.com/local/writereview") || googleReviewUrl.includes("g.page/r/")))
            ? googleReviewUrl.trim()
            : extraerGoogleReviewUrl(googleReviewUrl) ||
              extraerGoogleReviewUrl(mapsUrl) ||
              googleReviewUrl.trim() ||
              undefined,

        habitaciones: habitaciones.map((h, idx) => ({
          ...h,
          id: h.id || `hab-${idx + 1}`,
          precio_noche_cop: Number(h.precio_noche_cop),
          capacidad_max: Number(h.capacidad_max),
        })),
      };

      const res = await guardarHospedajeAction({
        id: isEdicion ? hospedaje?.id : undefined,
        negocioId: selectedNegocioId,
        actualizarDatosMaestros,
        nombreNegocio,
        whatsapp,
        instagram,
        titulo,
        descripcion,
        zonaSlug,
        imagenUrl,
        videoUrl: videoUrl.trim() || null,
        destacado,
        metadataHospedaje,
      });

      if (!res.success) {
        setErrorMsg(res.error || "Ocurrió un error al guardar");
        setIsGuardando(false);
        return;
      }

      if (isEdicion && hospedaje?.id) {
        onSaved?.({
          id: hospedaje.id,
          titulo: titulo.trim(),
          descripcion: descripcion.trim(),
          imagen_url: imagenUrl || null,
          video_url: videoUrl.trim() || null,
          destacado,
          metadata_hospedaje: metadataHospedaje,
          negocio: {
            ...(hospedaje.negocio || {}),
            nombre: nombreNegocio.trim(),
            whatsapp,
            instagram,
          },
        });
      }

      router.refresh();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Error al procesar el formulario");
      setIsGuardando(false);
    }
  };

  return (
    <div
      ref={outerScrollRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <div
        ref={modalScrollRef}
        className="w-full max-w-2xl bg-cream text-forest rounded-3xl p-5 sm:p-7 shadow-2xl border border-stone-light/80 my-8 space-y-6 max-h-[90vh] overflow-y-auto"
      >
        {/* Encabezado Modal */}
        <div className="flex items-center justify-between border-b border-stone-light/60 pb-3">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-forest">
              {isEdicion ? "✏️ Editar Hospedaje y Tarifas" : "🏡 Registrar Nuevo Hospedaje"}
            </h2>
            <p className="font-sans text-xs text-stone mt-0.5">
              Configura la información visible y las habitaciones para el pre-cotizador
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMostrarModalJson(true)}
              className="px-3.5 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-950 border border-amber-500/40 rounded-xl font-sans text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Cargar datos y habitaciones estructuradas desde un JSON"
            >
              <span>📥</span>
              <span>Cargar desde JSON</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-stone-light/40 hover:bg-stone-light text-stone hover:text-forest flex items-center justify-center text-sm transition-colors cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-100 border border-red-200 text-red-700 text-xs rounded-xl font-sans">
            ⚠️ {errorMsg}
          </div>
        )}

        {mensajeExitoJson && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-sans flex items-center gap-2 animate-in fade-in">
            <span className="text-base shrink-0">🎉</span>
            <span className="font-medium">{mensajeExitoJson}</span>
          </div>
        )}

        {avisoFotosBloqueadas && (
          <div className="p-3.5 bg-amber-50 border-2 border-amber-300 rounded-2xl flex items-start justify-between gap-3 text-xs text-amber-950 animate-in fade-in duration-200 shadow-xs">
            <div className="flex items-start gap-2.5">
              <span className="text-base leading-none shrink-0 mt-0.5">⚠️</span>
              <div className="space-y-0.5">
                <span className="font-bold block text-amber-950">
                  Aviso en Ingesta de Fotos:
                </span>
                <p className="text-amber-900 leading-relaxed font-sans">
                  {avisoFotosBloqueadas} Sube el archivo manualmente usando el botón{" "}
                  <strong>"Subir desde dispositivo (Descargas)"</strong> en la habitación correspondiente.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAvisoFotosBloqueadas(null)}
              className="text-stone-500 hover:text-black font-bold p-1 cursor-pointer shrink-0"
              title="Cerrar aviso"
            >
              ✕
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* SECCIÓN 1: DATOS GENERALES */}
          <div className="space-y-4 bg-white/70 p-4 sm:p-5 rounded-2xl border border-stone-light/60">
            <h3 className="font-serif text-sm font-bold text-forest flex items-center gap-1.5">
              <span>📍</span> 1. Información General del Alojamiento
            </h3>

            {coincidenciaDuplicado && (
              <div className="p-3.5 bg-amber-50 border-2 border-amber-300 rounded-2xl flex items-start gap-2.5 text-xs text-amber-950 animate-in fade-in duration-200">
                <span className="text-lg leading-none">⚠️</span>
                <div className="flex-1 space-y-0.5">
                  <span className="font-bold block text-amber-950">
                    Posible coincidencia con hospedaje existente:
                  </span>
                  <p className="text-amber-900 leading-relaxed">
                    Ya existe registrado <strong>"{coincidenciaDuplicado.negocio?.nombre || coincidenciaDuplicado.titulo}"</strong>
                    {coincidenciaDuplicado.negocio?.whatsapp ? ` (tel: +${coincidenciaDuplicado.negocio.whatsapp})` : ""}
                    {" "}en {coincidenciaDuplicado.zonas?.nombre || "el directorio"}. Asegúrate de no crear un registro repetido.
                  </p>
                </div>
              </div>
            )}

            {aliados.length > 0 && (
              <AliadoSelectorField
                aliados={aliados}
                selectedNegocioId={selectedNegocioId}
                nombreActual={nombreNegocio}
                whatsappActual={whatsapp}
                actualizarDatosMaestros={actualizarDatosMaestros}
                onToggleActualizarDatosMaestros={setActualizarDatosMaestros}
                etiquetaContexto="hospedaje"
                onSelectAliado={(aliado) => {
                  setSelectedNegocioId(aliado.id);
                  setNombreNegocio(aliado.nombre);
                  if (aliado.whatsapp) setWhatsapp(aliado.whatsapp);
                  setInstagram(aliado.instagram || "");
                  if (aliado.zonaSlug) setZonaSlug(aliado.zonaSlug);
                  if (aliado.google_rating != null) {
                    setRatingGoogle(aliado.google_rating.toString());
                  }
                  if (aliado.google_total_reviews != null) {
                    setReviewsGoogle(aliado.google_total_reviews.toString());
                  }
                  if (aliado.google_maps_url) {
                    setMapsUrl(aliado.google_maps_url);
                  }
                  if (aliado.google_review_url) {
                    setGoogleReviewUrl(aliado.google_review_url);
                  }
                }}
                onClearAliado={() => {
                  setSelectedNegocioId(null);
                  setActualizarDatosMaestros(false);
                }}
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-sans text-xs">
              <div>
                <label className="block text-stone font-medium mb-1">
                  Nombre del Hostal / Eco-Lodge *
                </label>
                <input
                  type="text"
                  required
                  value={nombreNegocio}
                  onChange={(e) => setNombreNegocio(e.target.value)}
                  placeholder="Ej: The Mompe Beach Hostal"
                  className="w-full bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                />
              </div>

              <div>
                <label className="block text-stone font-medium mb-1">
                  Propietario / Contacto (opcional)
                </label>
                <input
                  type="text"
                  value={nombrePropietario}
                  onChange={(e) => setNombrePropietario(e.target.value)}
                  placeholder="Ej: Alfonso Cardona"
                  className="w-full bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                />
              </div>

              <div>
                <label className="block text-stone font-medium mb-1 flex items-center justify-between">
                  <span>WhatsApp de Contacto / Reservas *</span>
                </label>
                <input
                  type="text"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="573204475264"
                  className="w-full bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                />
              </div>

              <div>
                <label className="block text-stone font-medium mb-1">Zona</label>
                <select
                  value={zonaSlug}
                  onChange={(e) => setZonaSlug(e.target.value)}
                  className="w-full bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                >
                  {zonas.map((z) => (
                    <option key={z.slug} value={z.slug}>
                      {z.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-stone font-medium mb-1">
                  Instagram (opcional)
                </label>
                <input
                  type="text"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="@hostal.minca"
                  className="w-full bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                />
              </div>
            </div>

            <div className="font-sans text-xs space-y-3">
              <div>
                <label className="block text-stone font-medium mb-1">
                  Título de la Ficha Turística *
                </label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ej: Cabañas Panorámicas & Eco-Habitaciones en Minca"
                  className="w-full bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-stone font-medium">
                    Descripción del Hospedaje *
                  </label>
                  <button
                    type="button"
                    disabled={isRegenerandoAI}
                    onClick={handleRegenerarCopyGemini}
                    className="text-[11px] font-bold text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-2.5 py-1 rounded-xl transition-all flex items-center gap-1 cursor-pointer active:scale-95 disabled:opacity-50"
                    title="Pedir a Gemini que redacte una descripción sensorial y envolvente"
                  >
                    <span>{isRegenerandoAI ? "⏳" : "🪄"}</span>
                    <span>{isRegenerandoAI ? "Redactando..." : "Regenerar con Gemini AI"}</span>
                  </button>
                </div>
                <textarea
                  required
                  rows={4}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Describe la experiencia, vista, clima y atractivos del lugar..."
                  className="w-full bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                />
              </div>

              <div>
                <label className="block text-stone font-medium mb-1">
                  Foto de Portada Principal
                </label>
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadPortada}
                      className="text-xs font-sans text-stone cursor-pointer"
                    />
                    {imagenUrl && (
                      <span className="text-green-600 font-medium text-[11px] flex items-center gap-1">
                        ✓ Foto lista
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-stone shrink-0">O pega URL:</span>
                    <input
                      type="url"
                      value={imagenUrl}
                      onChange={(e) => setImagenUrl(e.target.value)}
                      placeholder="https://cf.bstatic.com/... o https://..."
                      className="flex-1 bg-cream/70 border border-stone-light rounded-xl px-2.5 py-1 text-forest focus:outline-none focus:border-forest font-mono text-[11px]"
                    />
                  </div>
                  {imagenUrl && (
                    <div className="p-3 rounded-2xl bg-forest/5 border border-forest/15 space-y-3 mt-1.5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <label className="text-xs font-semibold text-forest flex items-center gap-1.5">
                            <span>🎯</span> Encuadre Vertical de Portada (Focal Point)
                          </label>
                          <p className="text-[11px] text-stone">
                            Ajusta el foco de corte de la foto en las tarjetas horizontales de la plataforma.
                          </p>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-forest bg-white px-2 py-0.5 rounded-full border border-forest/20 shadow-2xs">
                          {posicionPortada}
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row items-center gap-3.5">
                        {/* Mini Previsualización Horizontal en Tiempo Real */}
                        <div className="relative w-full sm:w-52 aspect-[16/10] rounded-xl overflow-hidden border-2 border-forest/30 shadow-xs bg-stone-100 shrink-0 group">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imagenUrl}
                            alt="Vista previa portada"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-all duration-200"
                            style={{ objectPosition: `center ${posicionPortada}` }}
                          />
                          <div className="absolute top-1.5 left-1.5 bg-black/60 backdrop-blur-xs text-white text-[9px] font-semibold px-2 py-0.5 rounded-full pointer-events-none">
                            Vista Tarjeta
                          </div>
                          <button
                            type="button"
                            onClick={() => setImagenUrl("")}
                            title="Quitar foto de portada"
                            className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700 cursor-pointer shadow-xs"
                          >
                            ✕
                          </button>
                          <div className="absolute bottom-1.5 right-1.5 bg-forest/90 text-cream text-[9px] font-mono px-1.5 py-0.5 rounded pointer-events-none">
                            {posicionPortada}
                          </div>
                        </div>

                        {/* Controles: Slider + Botones Rápidos */}
                        <div className="w-full flex-1 space-y-2">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] text-stone font-medium">
                              <span>⬆️ Arriba (0%)</span>
                              <span>⏺️ Centro (50%)</span>
                              <span>⬇️ Abajo (100%)</span>
                            </div>
                            <input
                              type="range"
                              min="0"
                              max="100"
                              step="5"
                              value={parseInt(posicionPortada.replace("%", ""), 10) || 50}
                              onChange={(e) => setPosicionPortada(`${e.target.value}%`)}
                              className="w-full accent-forest cursor-pointer h-2 bg-stone-200 rounded-lg"
                            />
                          </div>

                          {/* Botones de Selección Rápida */}
                          <div className="flex items-center gap-1.5">
                            {[
                              { label: "⬆️ Arriba", value: "20%" },
                              { label: "⏺️ Centro", value: "50%" },
                              { label: "⬇️ Abajo", value: "80%" },
                            ].map((btn) => {
                              const isSelected = posicionPortada === btn.value;
                              return (
                                <button
                                  key={btn.value}
                                  type="button"
                                  onClick={() => setPosicionPortada(btn.value)}
                                  className={`flex-1 py-1 px-1.5 rounded-xl text-[11px] font-medium transition-all cursor-pointer text-center ${
                                    isSelected
                                      ? "bg-forest text-cream shadow-2xs font-bold"
                                      : "bg-white text-forest border border-forest/20 hover:bg-forest/10"
                                  }`}
                                >
                                  {btn.label} ({btn.value})
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Video / Reel Vertical (Opcional) */}
                <div className="pt-3 border-t border-stone-light/40 space-y-2 font-sans">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-forest flex items-center gap-1.5">
                      <span>🎬</span> Video Reel Vertical{" "}
                      <span className="text-stone font-normal">(opcional)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setMostrarUrlVideoDirecta(!mostrarUrlVideoDirecta)}
                      className="text-[10px] text-forest underline cursor-pointer"
                    >
                      {mostrarUrlVideoDirecta ? "Subir archivo MP4" : "Ingresar URL directa"}
                    </button>
                  </div>

                  {mostrarUrlVideoDirecta ? (
                    <input
                      type="url"
                      value={videoUrl || ""}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="https://... o enlace de Supabase Storage"
                      className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest"
                    />
                  ) : (
                    <div className="flex items-center gap-3 flex-wrap">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-forest text-cream rounded-xl text-xs font-medium cursor-pointer hover:bg-forest-light transition-colors">
                        <span>📁</span>
                        <span>{subiendoVideo ? "Subiendo video..." : "Seleccionar video MP4"}</span>
                        <input
                          type="file"
                          accept="video/mp4,video/quicktime,video/webm"
                          disabled={subiendoVideo}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setSubiendoVideo(true);
                            try {
                              const url = await uploadEventVideo(file);
                              if (url) {
                                setVideoUrl(url);
                              } else {
                                alert("No se pudo subir el video. Intenta con un archivo más liviano (.mp4/.webm).");
                              }
                            } catch (err: any) {
                              alert("Error al subir video: " + (err?.message || "intenta de nuevo"));
                            } finally {
                              setSubiendoVideo(false);
                              e.target.value = "";
                            }
                          }}
                          className="hidden"
                        />
                      </label>

                      {videoUrl ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-emerald-700 font-medium">✓ Video cargado</span>
                          <a
                            href={videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-terra underline text-[11px]"
                          >
                            Ver ↗
                          </a>
                          <button
                            type="button"
                            onClick={() => setVideoUrl("")}
                            className="text-red-500 hover:text-red-700 text-[11px] font-medium cursor-pointer"
                          >
                            ✕ Quitar
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-stone">
                          MP4/WebM vertical corto para destacar en la tarjeta y detalle del hospedaje.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Modo de Visualización del Hospedaje (no destructivo: conserva todas las fotos) */}
              <div className="pt-3 border-t border-stone-light/60 space-y-2">
                <label className="text-stone font-semibold flex items-center gap-1.5 text-xs">
                  <span>🧭</span>
                  <span>Modo de visualización pública</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      {
                        id: "habitaciones_con_fotos",
                        titulo: "🛏️ Habitaciones con fotos",
                        desc: "Cada habitación muestra su propio carrusel de fotos.",
                      },
                      {
                        id: "galeria_y_lista_precios",
                        titulo: "🖼️ Galería + lista de precios",
                        desc: "Galería unificada arriba y lista compacta de habitaciones sin miniaturas.",
                      },
                    ] as const
                  ).map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setModoVisualizacion(op.id)}
                      aria-pressed={modoVisualizacion === op.id}
                      className={[
                        "text-left p-3 rounded-xl border transition-all cursor-pointer",
                        modoVisualizacion === op.id
                          ? "border-forest bg-forest/5 ring-1 ring-forest/30"
                          : "border-stone-light bg-white hover:border-forest/40",
                      ].join(" ")}
                    >
                      <span className="block text-xs font-bold text-forest">
                        {modoVisualizacion === op.id ? "● " : "○ "}
                        {op.titulo}
                      </span>
                      <span className="block text-[11px] text-stone mt-0.5">{op.desc}</span>
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-stone">
                  Cambiar de modo no borra fotos: las de habitaciones y galería se conservan en ambos modos.
                </p>

                {modoVisualizacion === "galeria_y_lista_precios" && (
                  <div className="mt-2 p-3 rounded-xl bg-cream/60 border border-stone-light/80 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-forest">
                        🛏️ Galería de Habitaciones ({galeriaHabitaciones.length}/12)
                      </span>
                      <label className="px-2.5 py-1 bg-forest text-cream hover:bg-forest-dark rounded-lg font-semibold text-[11px] cursor-pointer">
                        <span>{isSubiendoFoto ? "Subiendo..." : "+ Subir Fotos"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={async (e) => {
                            const files = Array.from(e.target.files || []);
                            if (!files.length) return;
                            setIsSubiendoFoto(true);
                            const nuevas: string[] = [];
                            for (const f of files.slice(0, 12 - galeriaHabitaciones.length)) {
                              try {
                                const res = await uploadEventImage(f);
                                if (res) nuevas.push(res);
                              } catch {}
                            }
                            if (nuevas.length) {
                              setGaleriaHabitaciones((prev) =>
                                [...prev, ...nuevas].slice(0, 12)
                              );
                            }
                            setIsSubiendoFoto(false);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                    <p className="text-[10px] text-stone">
                      Se muestran en el carrusel de <strong>Habitaciones y Acomodación</strong> (junto con las fotos individuales que ya tengan las habitaciones), sin mezclarse con la galería principal de arriba.
                    </p>
                    {galeriaHabitaciones.length > 0 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {galeriaHabitaciones.map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            className="relative w-16 h-16 shrink-0 rounded-lg overflow-hidden border border-stone-light"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt="" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() =>
                                setGaleriaHabitaciones((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white text-[9px] flex items-center justify-center cursor-pointer"
                              title="Quitar"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Galería Superior del Hospedaje (Áreas comunes, piscina, vista, playa — carrusel superior en la vista de detalle) */}
              <div className="pt-3 border-t border-stone-light/60 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <label className="text-stone font-semibold flex items-center gap-1.5 text-xs">
                      <span>🖼️</span>
                      <span>
                        Galería Superior del Hospedaje ({galeriaFotos.length}/12 fotos adicionales)
                      </span>
                    </label>
                    <p className="text-[11px] text-stone mt-0.5">
                      Se muestran en el carrusel principal arriba del detalle (junto a la portada): zonas comunes, fachada, piscina, restaurante o playa.
                    </p>
                  </div>

                  <label className="px-3 py-1.5 bg-forest text-cream hover:bg-forest-dark rounded-xl font-semibold text-[11px] transition-colors cursor-pointer shadow-2xs flex items-center gap-1.5 shrink-0">
                    <span>📤</span>
                    <span>{isSubiendoFoto ? "Subiendo..." : "+ Subir Fotos"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={isSubiendoFoto}
                      onChange={handleUploadGaleriaSuperior}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Agregar por URL */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={urlGaleriaInput}
                    onChange={(e) => setUrlGaleriaInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAgregarUrlGaleriaSuperior();
                      }
                    }}
                    placeholder="O pega URL(s) de fotos de áreas comunes / fachada y pulsa Agregar..."
                    className="flex-1 bg-cream/70 border border-stone-light rounded-xl px-2.5 py-1.5 text-forest focus:outline-none focus:border-forest font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={!urlGaleriaInput.trim() || isSubiendoFoto}
                    onClick={handleAgregarUrlGaleriaSuperior}
                    className="px-3 py-1.5 bg-forest/10 hover:bg-forest text-forest hover:text-cream rounded-xl font-semibold text-[11px] transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    + Agregar URL
                  </button>
                </div>

                {/* Miniaturas de la Galería Superior (Muestra #1 Portada + #2..#N adicionales con botón ✕ siempre visible) */}
                {imagenUrl || galeriaFotos.length > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 pt-1">
                    {imagenUrl && (
                      <div className="relative aspect-4/3 rounded-xl overflow-hidden border-2 border-amber-400 bg-stone-100 shadow-2xs">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imagenUrl}
                          alt="Portada principal (#1)"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        <span className="absolute bottom-1 left-1 bg-amber-400 text-forest text-[9px] font-bold px-1.5 py-0.5 rounded shadow-2xs pointer-events-none">
                          ⭐ #1 Portada
                        </span>
                      </div>
                    )}

                    {galeriaFotos.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative group aspect-4/3 rounded-xl overflow-hidden border border-stone-light bg-stone-100 shadow-2xs"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Galería superior ${idx + 2}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        <span className="absolute bottom-1 left-1 bg-black/70 text-white text-[9px] font-mono px-1.5 py-0.5 rounded pointer-events-none z-10">
                          #{idx + 2}
                        </span>

                        {/* Botón ✕ siempre visible en la esquina superior derecha para eliminar con 1 toque */}
                        <button
                          type="button"
                          onClick={() => eliminarFotoGaleriaSuperior(idx)}
                          title="Quitar esta foto de la galería superior"
                          className="absolute top-1 right-1 z-20 w-5 h-5 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center text-[10px] font-bold cursor-pointer shadow-md"
                        >
                          ✕
                        </button>

                        <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-1">
                          <div className="flex items-center justify-start">
                            <button
                              type="button"
                              onClick={() => promoverFotoGaleriaAPortada(idx)}
                              title="Intercambiar con la Foto de Portada Principal (#1)"
                              className="bg-amber-400 hover:bg-amber-300 text-forest text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer shadow-2xs"
                            >
                              ⭐ Portada
                            </button>
                          </div>

                          <div className="flex items-center justify-end gap-1">
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() => moverFotoGaleriaSuperior(idx, idx - 1)}
                                title="Mover antes"
                                className="w-5 h-5 rounded bg-white/90 text-forest flex items-center justify-center text-[10px] font-bold hover:bg-white cursor-pointer"
                              >
                                ◀
                              </button>
                            )}
                            {idx < galeriaFotos.length - 1 && (
                              <button
                                type="button"
                                onClick={() => moverFotoGaleriaSuperior(idx, idx + 1)}
                                title="Mover después"
                                className="w-5 h-5 rounded bg-white/90 text-forest flex items-center justify-center text-[10px] font-bold hover:bg-white cursor-pointer"
                              >
                                ▶
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-stone/80 italic">
                    Aún no hay fotos adicionales en el carrusel superior (actualmente solo se muestra la Foto de Portada Principal arriba).
                  </p>
                )}
              </div>

              {/* Opción Destacado */}
              <div className="pt-3 border-t border-stone-light/60">
                <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 cursor-pointer hover:bg-amber-100/60 transition-colors select-none">
                  <input
                    type="checkbox"
                    checked={destacado}
                    onChange={(e) => setDestacado(e.target.checked)}
                    className="w-4 h-4 text-terra rounded border-stone-light focus:ring-terra cursor-pointer accent-terra"
                  />
                  <div className="text-left flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-forest block">
                        ⭐ Fijar como Hospedaje Destacado
                      </span>
                      <span className="bg-terra/10 text-terra text-[10px] font-semibold px-2 py-0.5 rounded-full">
                        Máxima Visibilidad
                      </span>
                    </div>
                    <span className="text-[11px] text-stone block mt-0.5">
                      Ubica este hospedaje en las primeras posiciones de la cartelera con el distintivo público "⭐ Destacado".
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* SECCIÓN 2: IMPORTADOR RÁPIDO DE FOTOS (BOOKING, AIRBNB O URLs) */}
          <div className="space-y-4 bg-gradient-to-br from-cream/90 via-white to-forest/5 p-4 sm:p-5 rounded-2xl border-2 border-forest/20 shadow-xs font-sans text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base sm:text-lg">📸</span>
                  <h3 className="font-serif text-sm sm:text-base font-bold text-forest">
                    2. Ingesta Rápida de Fotos (Booking, Airbnb o URLs Masivas)
                  </h3>
                  <span className="bg-forest/10 text-forest text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                    Sin Descargas
                  </span>
                </div>
                <p className="text-stone text-[11px] mt-0.5">
                  Pega un bloque de enlaces extraídos de Booking o Airbnb para distribuirlos automáticamente en tus habitaciones o portada.
                </p>
              </div>

              {/* Botón para desplegar la guía del Bookmarklet / Script */}
              <button
                type="button"
                onClick={() => setMostrarGuiaBookmarklet((prev) => !prev)}
                className="text-[11px] font-semibold text-terra hover:text-terra-dark bg-terra/10 hover:bg-terra/15 px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span>💡</span>
                <span>{mostrarGuiaBookmarklet ? "Ocultar Marcador 1-Clic" : "¿Cómo copiar fotos de Booking?"}</span>
              </button>
            </div>

            {/* Guía explicativa con el Bookmarklet listo para usar */}
            {mostrarGuiaBookmarklet && (
              <div className="p-3.5 sm:p-4 rounded-xl bg-forest/5 border border-forest/15 space-y-3 animate-in fade-in duration-200">
                <div className="flex items-start gap-2.5">
                  <span className="text-lg">⚡</span>
                  <div className="space-y-1">
                    <h4 className="font-bold text-forest text-xs">
                      Marcador de 1-Clic para Booking & Airbnb (Sin descargar archivos)
                    </h4>
                    <p className="text-[11px] text-stone leading-relaxed">
                      Puedes extraer 20, 40 o 60 fotos en resolución HD directamente desde la pestaña de Booking o Airbnb en tu navegador con un solo clic.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1 text-[11px]">
                  <div className="p-2.5 rounded-lg bg-white border border-stone-light/60">
                    <strong className="block text-forest mb-0.5">1. Guarda el Marcador:</strong>
                    <span>Arrastra este botón a tu barra de favoritos de Chrome/Safari:</span>
                    <div className="mt-2">
                      <a
                        href={BOOKMARKLET_URI}
                        onClick={(e) => {
                          e.preventDefault();
                          navigator.clipboard.writeText(SCRIPT_EXTRACCION_BOOKING_AIRBNB);
                          setCopiadoBookmarklet(true);
                          safeTimeout(() => setCopiadoBookmarklet(false), 2500);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-forest text-cream text-[11px] font-bold hover:bg-forest-dark transition-all cursor-grab active:cursor-grabbing shadow-xs"
                        title="Arrastra a la barra de marcadores o haz clic para copiar el código"
                      >
                        <span>⭐</span>
                        <span>Extraer Fotos HD (Arrastrar a Marcadores)</span>
                      </a>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white border border-stone-light/60">
                    <strong className="block text-forest mb-0.5">2. Abre Booking o Airbnb:</strong>
                    <span>Abre la ficha del hotel, despliega la galería de fotos completa y haz clic en tu nuevo marcador.</span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white border border-stone-light/60">
                    <strong className="block text-forest mb-0.5">3. Pega y Distribuye:</strong>
                    <span>Presiona <kbd className="px-1 py-0.5 bg-stone-light/40 rounded text-[10px] font-mono">Ctrl + V</kbd> aquí abajo. Las fotos se elevan a resolución HD automáticamente.</span>
                  </div>
                </div>

                {/* Botón alternativo para copiar código crudo si no usa la barra de marcadores */}
                <div className="flex items-center justify-between pt-1 border-t border-forest/10 flex-wrap gap-2">
                  <span className="text-[10px] text-stone">
                    ¿Prefieres la consola de desarrollador? Copia el código JavaScript directamente:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(SCRIPT_EXTRACCION_BOOKING_AIRBNB);
                      setCopiadoBookmarklet(true);
                      safeTimeout(() => setCopiadoBookmarklet(false), 2500);
                    }}
                    className="text-[11px] font-semibold text-forest underline hover:text-terra cursor-pointer"
                  >
                    {copiadoBookmarklet ? "✅ ¡Código copiado al portapapeles!" : "📋 Copiar código JS para consola"}
                  </button>
                </div>
              </div>
            )}

            {/* Textarea para pegar URLs */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between flex-wrap gap-1">
                <label className="font-semibold text-forest text-xs flex items-center gap-1.5">
                  <span>🔗 Pegar URLs de fotos (Booking, Airbnb o enlaces web)</span>
                </label>
                <div className="flex items-center gap-2">
                  {isProcesandoFotos && (
                    <span className="text-[11px] font-semibold text-amber-700 flex items-center gap-1.5 animate-pulse">
                      <svg className="animate-spin h-3.5 w-3.5 text-amber-600" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Subiendo a Storage...
                    </span>
                  )}
                  {mensajeImportacion && !isProcesandoFotos && (
                    <span className="text-[11px] font-semibold text-emerald-700 animate-in fade-in">
                      {mensajeImportacion}
                    </span>
                  )}
                  {fotosImportadas.length > 0 && (
                    <span className="text-[11px] font-bold text-forest bg-forest/10 px-2 py-0.5 rounded-full">
                      📸 {fotosImportadas.length} foto(s) en bandeja
                    </span>
                  )}
                </div>
              </div>
              <div className="relative">
                <textarea
                  rows={3}
                  value={urlsImportador}
                  onChange={(e) => setUrlsImportador(e.target.value)}
                  onPaste={(e) => {
                    const text = e.clipboardData.getData("text");
                    if (text) {
                      e.preventDefault();
                      handlePegarUrlsImportador(text);
                    }
                  }}
                  disabled={isProcesandoFotos}
                  placeholder="Pega aquí una o varias URLs (ej: https://cf.bstatic.com/... o https://a0.muscache.com/...) separadas por saltos de línea..."
                  className="w-full bg-white border border-stone-light rounded-xl p-2.5 text-[11px] font-mono text-forest placeholder:text-stone/60 focus:outline-none focus:border-forest resize-y disabled:opacity-50"
                />
                {urlsImportador.trim().length > 0 && !isProcesandoFotos && (
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handlePegarUrlsImportador(urlsImportador)}
                      className="px-3 py-1 bg-forest text-cream text-[11px] font-bold rounded-lg hover:bg-forest-dark transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                    >
                      ⚡ Ingerir a PaDónde Storage
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Previsualización visual de fotos importadas + Acciones de distribución */}
            {fotosImportadas.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-stone-light/60">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-semibold text-forest text-xs">
                    Previsualización ({fotosImportadas.length} fotos listas en PaDónde Storage):
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLimpiarFotosImportadas}
                      className="text-stone hover:text-red-600 text-[11px] underline cursor-pointer"
                    >
                      Limpiar bandeja
                    </button>
                  </div>
                </div>

                {/* Grid de miniaturas con selector / eliminación */}
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-56 overflow-y-auto p-1 bg-white/60 rounded-xl border border-stone-light/50">
                  {fotosImportadas.map((url, idx) => (
                    <div
                      key={idx}
                      className="relative group aspect-4/3 rounded-lg overflow-hidden border border-stone-light bg-stone-light/20"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`Foto importada ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      {/* Overlay de acciones rápidas */}
                      <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-1">
                        <div className="flex justify-between items-center gap-0.5">
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setImagenUrl(url);
                                setMensajeImportacion("⭐ Foto fijada como Portada Principal");
                                safeTimeout(() => setMensajeImportacion(null), 3000);
                              }}
                              title="Fijar como portada"
                              className="bg-amber-400 text-forest text-[9px] font-bold px-1 py-0.5 rounded shadow-xs hover:bg-amber-300 cursor-pointer"
                            >
                              ⭐ Portada
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setGaleriaFotos((prev) =>
                                  prev.includes(url) ? prev : [...prev, url].slice(0, 12)
                                );
                                setMensajeImportacion("🖼️ Foto agregada a la Galería Superior del Hospedaje");
                                safeTimeout(() => setMensajeImportacion(null), 3000);
                              }}
                              title="Agregar al carrusel superior del detalle"
                              className="bg-sky-400 text-slate-950 text-[9px] font-bold px-1 py-0.5 rounded shadow-xs hover:bg-sky-300 cursor-pointer"
                            >
                              🖼️ +Galería
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleEliminarFotoImportada(idx)}
                            title="Eliminar de la lista"
                            className="w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] font-bold hover:bg-red-700 cursor-pointer shrink-0"
                          >
                            ✕
                          </button>
                        </div>
                        <span className="text-[9px] text-white/90 truncate font-mono">
                          #{idx + 1}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Barra de Distribución Inteligente */}
                <div className="p-3 bg-forest/5 rounded-xl border border-forest/15 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-forest text-xs">
                      👉 Distribuir estas fotos a:
                    </span>
                    <select
                      value={habitacionDestinoId}
                      onChange={(e) => setHabitacionDestinoId(e.target.value)}
                      className="bg-white border border-stone-light rounded-xl px-2.5 py-1.5 text-xs text-forest focus:outline-none focus:border-forest"
                    >
                      <option value="todas">⚖️ Distribuir equitativamente entre todas las habitaciones</option>
                      <option value="galeria_superior">🖼️ Galería Superior del Hospedaje (Carrusel Arriba)</option>
                      {habitaciones.map((h, i) => (
                        <option key={h.id || i} value={h.id || `hab-${i}`}>
                          🛏️ Hab #{i + 1}: {h.titulo || `Habitación ${i + 1}`}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleDistribuirFotos}
                      className="px-3.5 py-1.5 bg-forest text-cream hover:bg-forest-dark rounded-xl font-medium text-xs transition-colors cursor-pointer shadow-xs active:scale-95"
                    >
                      Asignar Ahora
                    </button>
                  </div>

                  {/* Botón directo para pasar a IA */}
                  <button
                    type="button"
                    onClick={() => setMostrarClasificadorFotos(true)}
                    className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                    title="Gemini Vision analiza las fotos y asigna automáticamente cada una a su habitación correspondiente"
                  >
                    <span>✨</span>
                    <span>Clasificar con IA (Gemini Vision)</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* SECCIÓN 3: GOOGLE REVIEWS (OPCIONAL) */}
          <div className="space-y-3 bg-white/70 p-4 sm:p-5 rounded-2xl border border-stone-light/60 font-sans text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="font-serif text-sm font-bold text-forest flex items-center gap-1.5">
                  <span>⭐</span> 3. Reputación de Google Maps (Opcional)
                </h3>
                <p className="text-stone text-[11px] mt-0.5">
                  Muestra las estrellas y número de opiniones en la ficha pública con enlace directo a Maps.
                </p>
              </div>
              {ratingGoogle && (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200/80 rounded-xl text-amber-900 text-xs font-semibold shadow-2xs">
                  <span className="text-amber-500 font-bold">★</span>
                  <span>{ratingGoogle}</span>
                  {reviewsGoogle && (
                    <span className="text-stone font-normal">({reviewsGoogle} reseñas)</span>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-stone font-medium mb-1">
                  Puntaje (ej: 4.8)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="5"
                  value={ratingGoogle}
                  onChange={(e) => setRatingGoogle(e.target.value)}
                  placeholder="4.8"
                  className="w-full bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                />
              </div>

              <div>
                <label className="block text-stone font-medium mb-1">
                  Número de Reseñas
                </label>
                <input
                  type="number"
                  value={reviewsGoogle}
                  onChange={(e) => setReviewsGoogle(e.target.value)}
                  placeholder="245"
                  className="w-full bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                />
              </div>

              <div className="col-span-2 sm:col-span-3 pt-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-stone font-medium">
                    Enlace a Google Maps
                  </label>
                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-semibold text-terra hover:text-terra-dark flex items-center gap-1 underline transition-colors"
                    >
                      <span>↗️</span>
                      <span>Probar enlace en Maps</span>
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={mapsUrl}
                    onChange={(e) => {
                      let val = e.target.value.trim();
                      if (val && !val.startsWith("http://") && !val.startsWith("https://")) {
                        val = `https://${val}`;
                      }
                      setMapsUrl(val);
                      const auto = extraerGoogleReviewUrl(val);
                      if (auto) {
                        setGoogleReviewUrl(auto);
                      }
                    }}
                    placeholder="https://maps.app.goo.gl/... o https://maps.google.com/?q=..."
                    className="flex-1 bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest font-mono text-[11px]"
                  />

                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 bg-terra/10 hover:bg-terra text-terra hover:text-white rounded-xl font-medium text-xs transition-colors shrink-0 flex items-center gap-1 cursor-pointer shadow-2xs"
                      title="Abrir ubicación en una pestaña nueva de Google Maps"
                    >
                      <span>📍</span>
                      <span>Ver en Mapa</span>
                    </a>
                  )}
                </div>
                {mapsUrl.includes("/maps/search/") ? (
                  <div className="mt-1.5 p-2 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-1.5">
                    <span>💡</span>
                    <span>
                      <strong>Pegaste un enlace de búsqueda general (/search/).</strong> En Google Maps, haz clic sobre el nombre del alojamiento en el panel izquierdo (o en <strong>Compartir ↗️</strong>) para copiar la ficha directa y auto-calcular las 5 estrellas.
                    </span>
                  </div>
                ) : (
                  <p className="text-[10px] text-stone mt-1">
                    Al hacer clic en la ficha pública, los turistas podrán navegar directamente a esta ubicación en Google Maps.
                  </p>
                )}
              </div>

              <div className="col-span-2 sm:col-span-3 pt-2 border-t border-stone-light/40">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-stone font-medium flex items-center gap-1.5">
                    <span>⭐</span>
                    <span>Enlace directo a Calificar con 5 estrellas (Google Reviews)</span>
                  </label>
                  {googleReviewUrl && (googleReviewUrl.startsWith("http://") || googleReviewUrl.startsWith("https://")) && (
                    <span className="text-[10px] text-emerald-700 bg-emerald-100 font-semibold px-2 py-0.5 rounded-full">
                      ✓ Directo a estrellas
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={googleReviewUrl}
                  onChange={(e) => {
                    const rawVal = e.target.value;
                    const auto = extraerGoogleReviewUrl(rawVal);
                    if (auto) {
                      setGoogleReviewUrl(auto);
                    } else if (rawVal.trim().startsWith("ChIJ")) {
                      setGoogleReviewUrl(`https://search.google.com/local/writereview?placeid=${rawVal.trim()}`);
                    } else {
                      setGoogleReviewUrl(rawVal);
                    }
                  }}
                  placeholder="https://search.google.com/local/writereview?placeid=... (se auto-calcula al pegar Google Maps)"
                  className="w-full bg-cream/70 border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest text-xs font-mono text-[11px]"
                />
                <p className="text-[10px] text-stone mt-1">
                  Lleva al huésped directo a las 5 estrellas sin rodeos. Si pegas el enlace de Maps arriba, se auto-completa solo.
                </p>
              </div>
            </div>
          </div>

          {/* SECCIÓN 4: HABITACIONES Y TARIFAS */}
          <div className="space-y-4 bg-white/70 p-4 sm:p-5 rounded-2xl border border-stone-light/60 font-sans text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="font-serif text-sm font-bold text-forest flex items-center gap-1.5">
                  <span>🛏️</span> 4. Habitaciones y Tarifas
                </h3>
                <p className="text-stone text-[11px] mt-0.5">
                  Estas opciones alimentan la calculadora interactiva de reservas
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isMigrandoFotosWebP}
                  onClick={() => sincronizarFotosAStorage()}
                  className="px-3 py-1.5 bg-emerald-600/10 hover:bg-emerald-600 text-emerald-800 hover:text-white rounded-xl font-medium transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs text-xs disabled:opacity-50"
                  title="Optimizar fotos externas a WebP y alojarlas en PaDónde Storage"
                >
                  <span>☁️</span>
                  <span>{isMigrandoFotosWebP ? "Guardando en PaDónde..." : "Guardar todas en PaDónde"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMostrarClasificadorFotos(true)}
                  className="px-3 py-1.5 bg-terra/10 hover:bg-terra text-terra hover:text-white rounded-xl font-medium transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs text-xs"
                  title="Organizar fotos de Booking o archivos con Inteligencia Artificial"
                >
                  <span>✨</span>
                  <span>Clasificar Fotos con IA</span>
                </button>
                <button
                  type="button"
                  onClick={agregarHabitacion}
                  className="px-3 py-1.5 bg-forest/10 hover:bg-forest text-forest hover:text-cream rounded-xl font-medium transition-colors cursor-pointer text-xs"
                >
                  + Agregar Habitación
                </button>
              </div>
            </div>

            {progresoMigracion && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
                <span>{isMigrandoFotosWebP ? "⏳" : "✅"}</span>
                <span>{progresoMigracion}</span>
              </div>
            )}

            <div className="space-y-4">
              {habitaciones.map((hab, index) => (
                <div
                  key={hab.id || index}
                  className="p-4 rounded-2xl bg-cream/50 border border-stone-light/70 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-stone-light/40 pb-2">
                    <span className="font-serif font-bold text-forest">
                      Habitación #{index + 1}
                    </span>
                    {habitaciones.length > 1 && (
                      <button
                        type="button"
                        onClick={() => eliminarHabitacion(index)}
                        className="text-red-500 hover:text-red-700 text-[11px] underline"
                      >
                        Eliminar
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-stone font-medium mb-1">
                        Nombre de la Habitación
                      </label>
                      <input
                        type="text"
                        required
                        value={hab.titulo}
                        onChange={(e) =>
                          actualizarHabitacion(index, "titulo", e.target.value)
                        }
                        placeholder="Ej: Cabaña Vista Sierra"
                        className="w-full bg-white border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                      />
                    </div>

                    <div>
                      <label className="block text-stone font-medium mb-1">
                        Precio / noche (COP)
                      </label>
                      <input
                        type="number"
                        required
                        value={hab.precio_noche_cop}
                        onChange={(e) =>
                          actualizarHabitacion(index, "precio_noche_cop", e.target.value)
                        }
                        placeholder="120000"
                        className="w-full bg-white border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-stone font-medium mb-1">
                        Capacidad Máxima (personas)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={hab.capacidad_max}
                        onChange={(e) =>
                          actualizarHabitacion(index, "capacidad_max", e.target.value)
                        }
                        className="w-full bg-white border border-stone-light rounded-xl px-3 py-2 text-forest focus:outline-none focus:border-forest"
                      />
                    </div>
                  </div>

                  {/* Galería y Gestor de Fotografías de la Habitación */}
                  <HabitacionFotosManager
                    indexHab={index}
                    nombreHabitacion={hab.titulo}
                    fotos={hab.fotos || []}
                    isSubiendo={isSubiendoFoto}
                    onUploadFiles={handleUploadFotoHabitacion}
                    onAddUrl={agregarFotoPorUrl}
                    onRemoveFoto={eliminarFotoHabitacion}
                    onSetPortada={hacerFotoPortadaHabitacion}
                    onReorderFotos={reordenarFotosHabitacion}
                    onReplaceFoto={reemplazarFotoHabitacion}
                  />

                  {/* Badges tipo chip seleccionables */}
                  <div>
                    <label className="block text-stone font-medium mb-1.5">
                      Comodidades / Badges (toca para encender):
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {BADGES_DISPONIBLES.map((b) => {
                        const activo = hab.badges?.some(
                          (item: any) => item.texto === b.texto
                        );
                        return (
                          <button
                            type="button"
                            key={b.texto}
                            onClick={() => toggleBadge(index, b)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-sans transition-all flex items-center gap-1 border ${
                              activo
                                ? "bg-forest text-cream border-forest shadow-2xs"
                                : "bg-white text-stone border-stone-light hover:border-forest/50"
                            }`}
                          >
                            <span>{b.icono}</span>
                            <span>{b.texto}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Botones de Acción */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-stone-light/60 flex-wrap">
            {/* Lado Izquierdo: Eliminar seguro (Solo visible al editar un hospedaje existente) */}
            {isEdicion ? (
              <div>
                {confirmarEliminar ? (
                  <div className="flex items-center gap-2 bg-red-50 p-2 rounded-2xl border border-red-200">
                    <span className="text-xs text-red-800 font-medium">¿Eliminar permanentemente?</span>
                    <button
                      type="button"
                      disabled={isEliminando}
                      onClick={handleEliminar}
                      className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isEliminando ? "Eliminando..." : "Sí, eliminar"}
                    </button>
                    <button
                      type="button"
                      disabled={isEliminando}
                      onClick={() => setConfirmarEliminar(false)}
                      className="px-2.5 py-1 bg-white border border-stone-light text-stone hover:text-forest text-xs rounded-xl transition-colors cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmarEliminar(true)}
                    className="text-xs text-red-600 hover:text-red-700 hover:underline flex items-center gap-1.5 font-medium font-sans cursor-pointer py-1"
                    title="Eliminar este hospedaje permanentemente de la base de datos"
                  >
                    <span>🗑️</span>
                    <span>Eliminar hospedaje</span>
                  </button>
                )}
                {errorEliminar && (
                  <p className="text-[11px] text-red-600 mt-1">⚠️ {errorEliminar}</p>
                )}
              </div>
            ) : (
              <div />
            )}

            {/* Lado Derecho: Cancelar y Guardar */}
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={isGuardando || isEliminando}
                className="px-4 py-2.5 rounded-xl border border-stone-light font-sans text-xs text-stone hover:text-forest transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isGuardando || isSubiendoFoto || isEliminando}
                className="px-6 py-2.5 rounded-xl bg-forest text-cream font-sans text-xs font-semibold hover:bg-forest-dark active:scale-95 transition-all shadow-md disabled:opacity-50 cursor-pointer"
              >
                {isGuardando
                  ? "Guardando..."
                  : isSubiendoFoto
                  ? "Subiendo fotos..."
                  : isEdicion
                  ? "Guardar Cambios"
                  : "Publicar Hospedaje en Vivo"}
              </button>
            </div>
          </div>
        </form>

        {mostrarClasificadorFotos && (
          <ModalClasificadorFotosIA
            nombreHospedaje={nombreNegocio || titulo}
            habitaciones={habitaciones.map((h, i) => ({
              id: h.id || `hab-${i}`,
              titulo: h.titulo || `Habitación ${i + 1}`,
              descripcion: h.descripcion,
            }))}
            descripcionContexto={descripcion}
            initialUrls={(() => {
              const pool = Array.from(
                new Set([
                  ...fotosImportadas,
                  ...(imagenUrl ? [imagenUrl] : []),
                  ...habitaciones.flatMap((h) => (Array.isArray(h.fotos) ? h.fotos : [])),
                ].filter((u): u is string => typeof u === "string" && u.trim().length > 0))
              );
              return pool.length > 0 ? pool : undefined;
            })()}
            onClose={() => setMostrarClasificadorFotos(false)}
            onAplicar={handleAplicarFotosClasificadas}
          />
        )}

        {/* Modal para Cargar desde JSON (Prefill Seguro Sin DB Write) */}
        {mostrarModalJson && (
          <ModalCargarJson
            isOpen={mostrarModalJson}
            onClose={() => setMostrarModalJson(false)}
            tipo="hospedaje"
            onAplicar={handleAplicarJsonHospedaje}
            isProcesando={isProcesandoFotos}
          />
        )}
      </div>
    </div>
  );
}

// ─── Sub-componente Gestor de Fotos de Habitación ────────────────────────────

interface HabitacionFotosManagerProps {
  indexHab: number;
  nombreHabitacion?: string;
  fotos: string[];
  isSubiendo: boolean;
  onUploadFiles: (indexHab: number, e: React.ChangeEvent<HTMLInputElement>) => void;
  onAddUrl: (indexHab: number, url: string) => void;
  onRemoveFoto: (indexHab: number, fotoIndex: number) => void;
  onSetPortada: (indexHab: number, fotoIndex: number) => void;
  onReorderFotos?: (indexHab: number, fromIndex: number, toIndex: number) => void;
  onReplaceFoto?: (indexHab: number, fotoIndex: number, nuevaUrl: string) => void;
}

function HabitacionFotosManager({
  indexHab,
  nombreHabitacion,
  fotos = [],
  isSubiendo,
  onUploadFiles,
  onAddUrl,
  onRemoveFoto,
  onSetPortada,
  onReorderFotos,
  onReplaceFoto,
}: HabitacionFotosManagerProps) {
  const [urlInput, setUrlInput] = useState("");
  const [mostrarInputUrl, setMostrarInputUrl] = useState(false);
  const [mostrarListaUrls, setMostrarListaUrls] = useState(false);
  const [copiadoIndex, setCopiadoIndex] = useState<number | null>(null);
  const [importandoIndex, setImportandoIndex] = useState<number | null>(null);
  const [isBatchGuardando, setIsBatchGuardando] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    tipo: "ok" | "err";
    texto: string;
  } | null>(null);

  const timeoutsRef = useRef<NodeJS.Timeout[]>([]);
  const safeTimeout = (fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timeoutsRef.current.push(t);
    return t;
  };

  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  const esUrlSupabase = (url: string) =>
    url.includes("supabase.co/storage") || url.startsWith("/images/");

  const fotosExternas = fotos
    .map((url, idx) => ({ url, idx }))
    .filter(({ url }) => !esUrlSupabase(url));

  const handleAgregarUrl = () => {
    if (!urlInput.trim()) return;
    onAddUrl(indexHab, urlInput.trim());
    setUrlInput("");
    setMostrarInputUrl(false);
    setMostrarListaUrls(true);
  };

  const handleCopiarUrl = async (url: string, index: number) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiadoIndex(index);
      safeTimeout(() => setCopiadoIndex(null), 2000);
    } catch {
      // Ignorar fallback
    }
  };

  // Descarga directa al equipo (carpeta Descargas) sin bloqueos de CORS
  const handleDescargarFoto = (url: string, fIdx: number) => {
    const cleanHab = (nombreHabitacion || `hab-${indexHab + 1}`)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-");
    const ext = url.includes(".png")
      ? "png"
      : url.includes(".webp")
      ? "webp"
      : "jpg";
    const filename = `${cleanHab}-foto-${fIdx + 1}.${ext}`;
    const downloadUrl = `/api/admin/descargar-imagen?url=${encodeURIComponent(
      url
    )}&filename=${encodeURIComponent(filename)}`;

    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Descarga en lote de todas las fotos de la habitación
  const handleDescargarTodas = () => {
    if (fotos.length === 0) return;
    fotos.forEach((url, idx) => {
      safeTimeout(() => {
        handleDescargarFoto(url, idx);
      }, idx * 400);
    });
    setFeedbackMsg({
      tipo: "ok",
      texto: `📥 Iniciando descarga de ${fotos.length} fotos a tu carpeta Descargas...`,
    });
    safeTimeout(() => setFeedbackMsg(null), 4000);
  };

  // Guardar 1 foto externa directamente en Supabase Storage (bypasea descarga manual)
  const handleGuardarEnPaDonde = async (url: string, fotoIndex: number) => {
    setImportandoIndex(fotoIndex);
    setFeedbackMsg(null);
    try {
      const res = await importarImagenDesdeUrlAction(url);
      if (!res.success || !res.url) {
        setFeedbackMsg({
          tipo: "err",
          texto: res.error || "No se pudo guardar la imagen en PaDónde.",
        });
        return;
      }
      onReplaceFoto?.(indexHab, fotoIndex, res.url);
      setFeedbackMsg({
        tipo: "ok",
        texto: `✅ Foto #${fotoIndex + 1} guardada con éxito en PaDónde Storage.`,
      });
      safeTimeout(() => setFeedbackMsg(null), 3000);
    } catch (err: any) {
      setFeedbackMsg({
        tipo: "err",
        texto: err?.message || "Error al conectar con el servidor.",
      });
    } finally {
      setImportandoIndex(null);
    }
  };

  // Guardar todas las fotos externas de la habitación en Supabase Storage
  const handleGuardarTodasEnPaDonde = async () => {
    if (fotosExternas.length === 0) return;
    setIsBatchGuardando(true);
    setFeedbackMsg({
      tipo: "ok",
      texto: `☁️ Guardando ${fotosExternas.length} fotos externas en PaDónde...`,
    });

    let exitos = 0;
    for (const item of fotosExternas) {
      try {
        const res = await importarImagenDesdeUrlAction(item.url);
        if (res.success && res.url) {
          onReplaceFoto?.(indexHab, item.idx, res.url);
          exitos++;
        }
      } catch {
        // Continuar con las siguientes
      }
    }

    setIsBatchGuardando(false);
    setFeedbackMsg({
      tipo: "ok",
      texto: `🎉 ${exitos} de ${fotosExternas.length} fotos guardadas en PaDónde Storage.`,
    });
    safeTimeout(() => setFeedbackMsg(null), 4500);
  };

  return (
    <div className="space-y-2.5 pt-1">
      {/* Encabezado y resumen de fotos */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <label className="block text-stone font-semibold text-xs">
          Fotografías de la Habitación ({fotos.length})
        </label>
        <div className="flex items-center gap-2">
          {fotos.length > 0 && (
            <button
              type="button"
              onClick={() => setMostrarListaUrls((prev) => !prev)}
              className="text-[11px] font-sans font-medium text-forest hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>{mostrarListaUrls ? "🙈 Ocultar URLs" : "👁️ Ver URLs"}</span>
              <span className="text-stone">({fotos.length})</span>
            </button>
          )}
          {fotos.length > 0 && (
            <button
              type="button"
              onClick={handleDescargarTodas}
              title="Descarga todas las fotos de esta habitación a tu carpeta Descargas"
              className="text-[11px] font-sans font-semibold text-forest bg-forest/10 hover:bg-forest/20 px-2 py-0.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
            >
              <span>📥</span>
              <span>Descargar todas</span>
            </button>
          )}
        </div>
      </div>

      {/* Banner de mensajes de retroalimentación */}
      {feedbackMsg && (
        <div
          className={`p-2.5 rounded-xl text-xs font-sans flex items-center justify-between animate-fadeIn ${
            feedbackMsg.tipo === "ok"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <span>{feedbackMsg.texto}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-stone hover:text-black ml-2 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Banner informativo si hay fotos externas detectadas */}
      {fotosExternas.length > 0 && (
        <div className="p-2.5 bg-amber-50/90 border border-amber-200/80 rounded-2xl flex items-center justify-between gap-2 flex-wrap">
          <div className="text-[11px] text-amber-900 font-sans">
            <span className="font-bold">💡 {fotosExternas.length} foto(s) externas:</span>{" "}
            Puedes descargarlas a tu carpeta Descargas o guardarlas en PaDónde con 1 clic.
          </div>
          <button
            type="button"
            disabled={isBatchGuardando}
            onClick={handleGuardarTodasEnPaDonde}
            className="text-[11px] font-sans font-semibold bg-forest text-cream px-2.5 py-1 rounded-xl hover:bg-forest-dark transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1 shadow-2xs"
          >
            <span>☁️</span>
            <span>{isBatchGuardando ? "Guardando..." : "Guardar todas en PaDónde"}</span>
          </button>
        </div>
      )}

      {/* Galería de Miniaturas con Drag and Drop Nativo */}
      {fotos.length > 0 ? (
        <div className="space-y-1.5">
          {fotos.length > 1 && (
            <p className="text-[10px] text-stone font-medium flex items-center gap-1 select-none">
              <span>🖐️</span> Arrastra las fotos para reordenarlas. La primera queda como <span className="font-semibold text-forest">⭐ Portada</span>.
            </p>
          )}
          <div className="flex flex-wrap gap-2.5 p-2.5 bg-white rounded-2xl border border-stone-light/70 shadow-2xs">
            {fotos.map((src, fIdx) => {
              const esSupabase = esUrlSupabase(src);
              const isDragging = draggedIdx === fIdx;
              const isDragOver = dragOverIdx === fIdx && draggedIdx !== fIdx;

              return (
                <div
                  key={`${src}-${fIdx}`}
                  draggable
                  onDragStart={(e) => {
                    setDraggedIdx(fIdx);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", fIdx.toString());
                  }}
                  onDragEnd={() => {
                    setDraggedIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverIdx !== fIdx) {
                      setDragOverIdx(fIdx);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === fIdx) {
                      setDragOverIdx(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedIdx !== null && draggedIdx !== fIdx) {
                      onReorderFotos?.(indexHab, draggedIdx, fIdx);
                    }
                    setDraggedIdx(null);
                    setDragOverIdx(null);
                  }}
                  className={`relative w-20 h-20 rounded-xl overflow-hidden shadow-2xs group bg-stone-100 flex-shrink-0 cursor-grab active:cursor-grabbing transition-all select-none ${
                    isDragging
                      ? "opacity-30 scale-95 border-2 border-dashed border-forest ring-2 ring-forest/30"
                      : isDragOver
                      ? "border-2 border-dashed border-forest ring-2 ring-forest/50 scale-105"
                      : "border border-stone-light/80 hover:border-forest/50 hover:shadow-xs"
                  }`}
                  title="Arrastra para reordenar (la primera queda como Portada)"
                >
                  <img
                    src={src}
                    alt={`Foto habitación ${fIdx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover pointer-events-none"
                    onError={(e) => {
                      (e.target as HTMLElement).style.opacity = "0.5";
                    }}
                  />

                  {/* Badge de tipo de almacenamiento */}
                  <span
                    title={esSupabase ? "Guardada en PaDónde Storage" : "URL externa (Booking/Web)"}
                    className={`absolute top-1 left-1 text-[8px] font-sans font-bold px-1 py-0.2 rounded shadow-2xs pointer-events-none ${
                      esSupabase
                        ? "bg-emerald-600/90 text-white"
                        : "bg-amber-600/90 text-white"
                    }`}
                  >
                    {esSupabase ? "☁️" : "🌐"}
                  </span>

                  {/* Distintivo de Portada */}
                  {fIdx === 0 ? (
                    <span className="absolute bottom-1 left-1 bg-forest/90 text-cream text-[9px] font-sans font-bold px-1.5 py-0.5 rounded shadow-xs pointer-events-none">
                      ⭐ Portada
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSetPortada(indexHab, fIdx)}
                      title="Establecer como foto principal"
                      className="absolute bottom-1 left-1 bg-black/70 hover:bg-forest text-cream text-[9px] font-sans font-medium px-1.5 py-0.5 rounded shadow-xs transition-colors opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                    >
                      ⭐ Principal
                    </button>
                  )}

                  {/* Botón Descargar rápido a equipo */}
                  <button
                    type="button"
                    onClick={() => handleDescargarFoto(src, fIdx)}
                    title="Descargar esta foto a tu carpeta Descargas"
                    className="absolute top-1 right-7 w-5 h-5 rounded-full bg-black/70 hover:bg-forest text-white text-[10px] flex items-center justify-center transition-colors shadow-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                  >
                    📥
                  </button>

                  {/* Botón Eliminar individual */}
                  <button
                    type="button"
                    onClick={() => onRemoveFoto(indexHab, fIdx)}
                    title="Eliminar esta foto"
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 hover:bg-red-600 text-white text-[10px] flex items-center justify-center transition-colors shadow-xs cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-3.5 bg-stone-50 rounded-2xl border border-dashed border-stone-light/80 text-center space-y-1">
          <p className="text-xs text-stone-700 font-sans font-medium">
            📷 Sin fotos asignadas a esta habitación
          </p>
          <p className="text-[11px] text-amber-800 font-sans">
            Foto no disponible por bloqueo del servidor de origen. Sube el archivo manualmente usando "Subir desde dispositivo (Descargas)".
          </p>
        </div>
      )}

      {/* Lista detallada de URLs con botones de Descarga y Subida a PaDónde */}
      {mostrarListaUrls && fotos.length > 0 && (
        <div className="bg-sand-light/50 p-3 rounded-2xl border border-stone-light/80 space-y-2 animate-fadeIn">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-forest">
              URLs de las fotografías ({fotos.length})
            </span>
            <span className="text-[11px] text-stone">
              Descarga a tu Mac o guárdalas directo en PaDónde
            </span>
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {fotos.map((url, fIdx) => {
              const esSupabase = esUrlSupabase(url);
              const estaImportando = importandoIndex === fIdx;

              return (
                <div
                  key={`url-row-${fIdx}`}
                  className="p-2 bg-white rounded-xl border border-stone-light/60 flex items-center gap-2 justify-between flex-wrap text-xs"
                >
                  {/* Vista previa y número */}
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="font-mono text-[10px] text-stone font-bold w-4">
                      #{fIdx + 1}
                    </span>
                    <img
                      src={url}
                      alt={`Miniatura ${fIdx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-lg object-cover bg-stone-100 flex-shrink-0 border border-stone-light/50"
                      onError={(e) => {
                        (e.target as HTMLElement).style.opacity = "0.5";
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span
                          className={`text-[9px] font-sans font-bold px-1.5 py-0.2 rounded ${
                            esSupabase
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {esSupabase ? "☁️ PaDónde Storage" : "🌐 URL Externa (Booking/Web)"}
                        </span>
                        {fIdx === 0 && (
                          <span className="text-[9px] bg-forest/10 text-forest font-semibold px-1 rounded">
                            ⭐ Portada
                          </span>
                        )}
                      </div>
                      <p
                        title={url}
                        className="text-[11px] text-stone truncate font-mono select-all"
                      >
                        {url}
                      </p>
                    </div>
                  </div>

                  {/* Botones de acción por cada foto */}
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {/* Botón Copiar URL */}
                    <button
                      type="button"
                      onClick={() => handleCopiarUrl(url, fIdx)}
                      title="Copiar URL al portapapeles"
                      className="px-2 py-1 bg-stone-light/30 hover:bg-stone-light/60 text-stone text-[11px] font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      {copiadoIndex === fIdx ? "✓ Copiada" : "📋 Copiar"}
                    </button>

                    {/* Botón Descargar a carpeta Descargas */}
                    <button
                      type="button"
                      onClick={() => handleDescargarFoto(url, fIdx)}
                      title="Descargar esta foto a tu carpeta Descargas del equipo"
                      className="px-2 py-1 bg-forest/10 hover:bg-forest/20 text-forest text-[11px] font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <span>📥</span>
                      <span>Descargar</span>
                    </button>

                    {/* Botón Guardar en PaDónde (solo si es externa) */}
                    {!esSupabase && (
                      <button
                        type="button"
                        disabled={estaImportando || isBatchGuardando}
                        onClick={() => handleGuardarEnPaDonde(url, fIdx)}
                        title="Descarga del servidor externo y guarda en PaDónde Storage con 1 clic"
                        className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1 shadow-2xs"
                      >
                        <span>☁️</span>
                        <span>{estaImportando ? "Guardando..." : "Subir a PaDónde"}</span>
                      </button>
                    )}

                    {/* Botón Eliminar */}
                    <button
                      type="button"
                      onClick={() => onRemoveFoto(indexHab, fIdx)}
                      title="Eliminar foto"
                      className="w-6 h-6 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs flex items-center justify-center transition-colors cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Controles de Carga: Archivo local (Descargas) o URL */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-forest/10 hover:bg-forest/20 text-forest text-xs font-semibold rounded-xl cursor-pointer transition-colors border border-forest/20 shadow-2xs">
          <span>📁</span>
          <span>{isSubiendo ? "Subiendo imágenes..." : "Subir desde dispositivo (Descargas)"}</span>
          <input
            type="file"
            multiple
            accept="image/*"
            disabled={isSubiendo}
            onChange={(e) => onUploadFiles(indexHab, e)}
            className="hidden"
          />
        </label>

        <button
          type="button"
          onClick={() => setMostrarInputUrl((prev) => !prev)}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-stone-light/30 hover:bg-stone-light/50 text-stone hover:text-forest text-xs font-medium rounded-xl transition-colors border border-stone-light/60 cursor-pointer"
        >
          <span>🔗</span>
          <span>{mostrarInputUrl ? "Ocultar agregar URL" : "Agregar por URL(s)"}</span>
        </button>
      </div>

      {/* Input para agregar URL directa (soporta 1 o múltiples URLs) */}
      {mostrarInputUrl && (
        <div className="space-y-1.5 pt-1 animate-fadeIn bg-stone-50/70 p-2.5 rounded-2xl border border-stone-light/60">
          <textarea
            rows={2}
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Pega 1 o varias URLs de imágenes (separadas por coma o salto de línea). Al agregarlas, podrás descargarlas a tu equipo o guardarlas en PaDónde en 1 clic."
            className="w-full bg-white border border-stone-light rounded-xl px-3 py-1.5 text-xs text-forest focus:outline-none focus:border-forest font-mono"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setUrlInput("");
                setMostrarInputUrl(false);
              }}
              className="px-3 py-1 text-xs text-stone hover:text-forest"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleAgregarUrl}
              className="px-3.5 py-1 bg-forest text-cream text-xs font-semibold rounded-xl hover:bg-forest-dark transition-colors cursor-pointer shadow-2xs"
            >
              + Añadir a la habitación
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


