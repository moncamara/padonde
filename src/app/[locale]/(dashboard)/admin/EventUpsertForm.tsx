"use client";

import { useState, useRef, useEffect, useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Link } from "@/i18n/routing";
import { CATEGORIAS_EVENTOS, getCategoria } from "@/constants";
import {
  isoADatetimeLocalColombia,
  parseLocalColombiaAISO,
  extraerRecurrencia,
  limpiarDescripcionRecurrencia,
  inyectarRecurrencia,
  formatearDiasRecurrencia,
  getDayOfWeekColombia,
  getFechaYMDDesdeISO,
  getFechaYMDColombia,
  extraerGoogleReviewUrl,
  normalizarTextoBusqueda,
} from "@/lib/utils";
import {
  uploadEventImage,
  uploadEventVideo,
  uploadMenuDocument,
  extractVideoThumbnail,
} from "@/lib/supabase/storage";
import {
  adminPublishEventAction,
  editarEventoAdminAction,
  eliminarEventoAdminAction,
  variarDescripcionEventoGeminiAction,
  procesarUrlsFotosAction,
  type IngestaJsonEvento,
} from "./actions";
import { Button } from "@/components/ui/Button";
import { ModalCargarJson } from "./ModalCargarJson";
import { ModalAficheImprimible } from "@/components/admin/ModalAficheImprimible";
import { LuxuryRestaurantMenu } from "@/components/menu/LuxuryRestaurantMenu";
import { LAZY_CAT_MENU } from "@/data/menus/lazyCatMenu";
import { SILOCIBE_MENU } from "@/data/menus/silocibeMenu";
import { MAMO_MENU } from "@/data/menus/mamoMenu";
import type { EventoExtraido } from "@/lib/eventoParser";
import type { CategoriaEvento } from "@/lib/types";
import type { EventoAdminItem } from "./AdminEventList";
import { AliadoSelectorField } from "./AliadoSelectorField";

export interface AliadoResumen {
  id: string;
  nombre: string;
  whatsapp: string;
  instagram?: string | null;
  categoria?: string;
  zona_id?: string;
  zonaSlug?: string;
  zonaNombre?: string;
  activo?: boolean;
  google_rating?: number | null;
  google_total_reviews?: number | null;
  google_maps_url?: string | null;
  google_review_url?: string | null;
}

export interface EventUpsertFormProps {
  mode: "crear" | "editar";
  initialEvento?: EventoAdminItem | null;
  initialNegocio?: {
    id?: string;
    nombre: string;
    whatsapp: string;
    instagram?: string | null;
    categoria?: string;
    zonaSlug?: string;
  } | null;
  aliados?: AliadoResumen[];
  negocios?: { id: string; nombre: string }[];
  defaultZona?: string;
  isModal?: boolean;
  onSuccess?: (eventoGuardado: any) => void;
  onClose?: () => void;
  onDeleted?: (eventoId: string) => void;
}

function resolverZonaSlug(valor?: string | null): string | null {
  if (!valor) return null;
  const v = valor.trim().toLowerCase();
  if (v === "mendihuaca" || v === "zona-mendihuaca" || v === "65c773d8-658a-492d-a759-b3292eb2d935") {
    return "mendihuaca";
  }
  if (v === "tayrona" || v === "tairona" || v === "zona-tayrona" || v === "21c8930c-5e37-44a2-b129-fe5f0e6d8899") {
    return "tayrona";
  }
  if (v === "taganga" || v === "zona-taganga") {
    return "taganga";
  }
  if (v === "minca" || v === "zona-minca" || v === "a801fc4b-a6cd-41ff-9a3c-e25a726b9b69") {
    return "minca";
  }
  return null;
}

function obtenerZonaNombre(slug: string): string {
  if (slug === "mendihuaca") return "Mendihuaca";
  if (slug === "tayrona") return "Tayrona";
  if (slug === "taganga") return "Taganga";
  return "Minca";
}

export function EventUpsertForm({
  mode,
  initialEvento,
  initialNegocio,
  aliados = [],
  negocios = [],
  defaultZona = "minca",
  isModal = false,
  onSuccess,
  onClose,
  onDeleted,
}: EventUpsertFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // 1. Estado de Zona y Aliado / Negocio
  const [zonaSlug, setZonaSlug] = useState<string>(() => {
    if (initialEvento) {
      const fromEvento =
        resolverZonaSlug(initialEvento.zonaSlug) ||
        resolverZonaSlug(initialEvento.zona_id) ||
        resolverZonaSlug((initialEvento.negocio as any)?.zonaSlug) ||
        resolverZonaSlug((initialEvento.negocio as any)?.zona_id);
      if (fromEvento) return fromEvento;

      const negId = initialEvento.negocio_id || (initialEvento.negocio as any)?.id;
      if (negId) {
        const matchAliado =
          (aliados || []).find((a) => a.id === negId) ||
          ((negocios || []) as any[]).find((n) => n.id === negId);
        const fromAliado =
          resolverZonaSlug(matchAliado?.zonaSlug) ||
          resolverZonaSlug(matchAliado?.zona_id);
        if (fromAliado) return fromAliado;
      }
      return resolverZonaSlug(defaultZona) || "minca";
    }
    return (
      resolverZonaSlug(initialNegocio?.zonaSlug) ||
      resolverZonaSlug((initialNegocio as any)?.zona_id) ||
      resolverZonaSlug(defaultZona) ||
      "minca"
    );
  });

  const [selectedAliadoId, setSelectedAliadoId] = useState<string | null>(() => {
    if (initialEvento) {
      return initialEvento.negocio_id || (initialEvento.negocio as any)?.id || null;
    }
    return initialNegocio?.id || null;
  });

  const [businessName, setBusinessName] = useState(() => {
    if (initialEvento) return initialEvento.negocio?.nombre || "";
    return initialNegocio?.nombre || "";
  });

  const [whatsapp, setWhatsapp] = useState(() => {
    if (initialEvento) return initialEvento.negocio?.whatsapp || "";
    return initialNegocio?.whatsapp || "";
  });

  const [instagram, setInstagram] = useState(() => {
    if (initialEvento) {
      const fromEvento = (initialEvento.negocio as any)?.instagram;
      if (fromEvento) return fromEvento;
      const targetId = initialEvento.negocio_id || (initialEvento.negocio as any)?.id;
      const match =
        (aliados || []).find((a) => a.id === targetId) ||
        (negocios as any[] || []).find((n) => n.id === targetId);
      return match?.instagram || "";
    }
    return initialNegocio?.instagram || "";
  });

  // Dropdown de búsqueda de aliados
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [actualizarDatosMaestros, setActualizarDatosMaestros] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const listaAliadosDisponibles = useMemo<AliadoResumen[]>(() => {
    const mapa = new Map<string, AliadoResumen>();
    for (const a of aliados || []) {
      if (a?.id) mapa.set(a.id, a);
    }
    for (const n of (negocios || []) as any[]) {
      if (n?.id && !mapa.has(n.id)) {
        mapa.set(n.id, {
          id: n.id,
          nombre: n.nombre,
          whatsapp: n.whatsapp || "",
          instagram: n.instagram || "",
          categoria: n.categoria || "comida",
          zona_id: n.zona_id,
          zonaSlug:
            resolverZonaSlug(n.zonaSlug) ||
            resolverZonaSlug(n.zona_id) ||
            "minca",
          zonaNombre:
            n.zonaNombre ||
            obtenerZonaNombre(
              resolverZonaSlug(n.zonaSlug) || resolverZonaSlug(n.zona_id) || "minca"
            ),
          activo: n.activo,
          google_rating: n.google_rating ?? null,
          google_total_reviews: n.google_total_reviews ?? null,
          google_maps_url: n.google_maps_url ?? null,
          google_review_url: n.google_review_url ?? null,
        });
      }
    }
    return Array.from(mapa.values());
  }, [aliados, negocios]);

  const aliadosFiltrados = useMemo(() => {
    if (!listaAliadosDisponibles || listaAliadosDisponibles.length === 0) return [];
    const q = normalizarTextoBusqueda(businessName);

    if (!q) return listaAliadosDisponibles;

    return listaAliadosDisponibles.filter((a) => {
      const matchNombre = normalizarTextoBusqueda(a.nombre).includes(q);
      const matchWp = a.whatsapp?.includes(q.replace(/\D/g, ""));
      const matchIg = a.instagram ? normalizarTextoBusqueda(a.instagram).includes(q) : false;
      const matchCat = a.categoria ? normalizarTextoBusqueda(a.categoria).includes(q) : false;
      return matchNombre || matchWp || matchIg || matchCat;
    });
  }, [listaAliadosDisponibles, businessName]);

  function handleSelectAliado(aliado: AliadoResumen) {
    setSelectedAliadoId(aliado.id);
    setBusinessName(aliado.nombre);
    if (aliado.whatsapp) {
      setWhatsapp(aliado.whatsapp);
    }
    setInstagram(aliado.instagram || "");
    if (mode === "crear" && aliado.categoria) {
      if (aliado.categoria === "hospedaje") {
        setSelectedCategories(["comida"]);
      } else {
        setSelectedCategories([aliado.categoria as CategoriaEvento]);
      }
    }
    if (aliado.zonaSlug) {
      setZonaSlug(aliado.zonaSlug);
    }
    if (aliado.google_rating) {
      setRatingGoogle(aliado.google_rating.toString());
    }
    if (aliado.google_total_reviews) {
      setReviewsGoogle(aliado.google_total_reviews.toString());
    }
    if (aliado.google_maps_url) {
      setMapsUrl(aliado.google_maps_url);
    }
    if (aliado.google_review_url) {
      setGoogleReviewUrl(aliado.google_review_url);
    }
    setIsDropdownOpen(false);
  }

  // 2. Información Básica del Evento
  const [eventTitle, setEventTitle] = useState(initialEvento?.titulo || "");
  const [selectedCategories, setSelectedCategories] = useState<CategoriaEvento[]>(() => {
    if (initialEvento && (initialEvento as any).categorias && (initialEvento as any).categorias.length > 0) {
      return (initialEvento as any).categorias as CategoriaEvento[];
    }
    if (initialEvento?.tipo) return [initialEvento.tipo as CategoriaEvento];
    if (initialNegocio?.categoria) return [initialNegocio.categoria as CategoriaEvento];
    return ["comida"];
  });
  const category = selectedCategories[0] || "comida";

  useEffect(() => {
    if (mode === "editar" && initialEvento) {
      const cats =
        Array.isArray((initialEvento as any).categorias) &&
        (initialEvento as any).categorias.length > 0
          ? ((initialEvento as any).categorias as CategoriaEvento[])
          : initialEvento.tipo
          ? [initialEvento.tipo as CategoriaEvento]
          : (["comida"] as CategoriaEvento[]);
      setSelectedCategories(cats);
      setIsActive(
        initialEvento.activo !== undefined ? Boolean(initialEvento.activo) : true
      );
    }
  }, [mode, initialEvento]);

  function toggleCategory(catId: CategoriaEvento) {
    setSelectedCategories((prev) => {
      if (prev.includes(catId)) {
        return prev.filter((c) => c !== catId);
      }
      return [...prev, catId];
    });
  }
  const [price, setPrice] = useState(() => {
    if (initialEvento && initialEvento.precio !== null && initialEvento.precio !== undefined) {
      return initialEvento.precio.toString();
    }
    return "0";
  });
  const [precioDesde, setPrecioDesde] = useState<boolean>(
    (initialEvento?.metadata_hospedaje as any)?.precio_desde !== false
  );
  const [description, setDescription] = useState(() =>
    initialEvento?.descripcion ? limpiarDescripcionRecurrencia(initialEvento.descripcion) : ""
  );

  // 3. Fechas y Horarios
  const horarioMeta = (initialEvento?.metadata_hospedaje as any)?.horario;

  const [dateTime, setDateTime] = useState(() => {
    if (initialEvento?.fecha_inicio) {
      return isoADatetimeLocalColombia(initialEvento.fecha_inicio);
    }
    return "";
  });
  const [tieneFechaFin, setTieneFechaFin] = useState(() => Boolean(initialEvento?.fecha_fin));
  const [fechaFin, setFechaFin] = useState(() => {
    if (initialEvento?.fecha_fin) {
      return isoADatetimeLocalColombia(initialEvento.fecha_fin);
    }
    return "";
  });

  // 4. Recurrencia y Horarios Limpios
  const recInicial = useMemo(
    () => {
      if (!initialEvento) return { esRecurrente: false, dias: [] };
      return extraerRecurrencia(
        initialEvento.descripcion,
        initialEvento.metadata_hospedaje,
        (initialEvento as any).dias_recurrentes
      );
    },
    [initialEvento]
  );

  const [esRecurrente, setEsRecurrente] = useState(recInicial.esRecurrente);

  // Fecha de ancla / inicio de vigencia para eventos recurrentes
  const [fechaAncla, setFechaAncla] = useState(() => {
    if (initialEvento?.fecha_inicio) {
      return isoADatetimeLocalColombia(initialEvento.fecha_inicio).split("T")[0] || "";
    }
    return getFechaYMDColombia(new Date());
  });

  const diaBaseEvento = useMemo(() => {
    if (fechaAncla) {
      return getDayOfWeekColombia(fechaAncla);
    }
    if (dateTime) {
      return getDayOfWeekColombia(getFechaYMDDesdeISO(dateTime));
    }
    return new Date().getDay();
  }, [fechaAncla, dateTime]);

  const [diasRecurrentes, setDiasRecurrentes] = useState<number[]>(
    recInicial.dias.length > 0 ? recInicial.dias : [diaBaseEvento]
  );

  // Horas limpias para eventos recurrentes
  const [horaInicio, setHoraInicio] = useState(() => {
    if (horarioMeta?.hora_inicio) return horarioMeta.hora_inicio;
    if (initialEvento?.fecha_inicio) {
      const hora = isoADatetimeLocalColombia(initialEvento.fecha_inicio).split("T")[1];
      if (hora) return hora.slice(0, 5);
    }
    return "08:00";
  });

  const [horaFin, setHoraFin] = useState(() => {
    if (horarioMeta?.hora_fin) return horarioMeta.hora_fin;
    if (initialEvento?.fecha_fin) {
      const hora = isoADatetimeLocalColombia(initialEvento.fecha_fin).split("T")[1];
      if (hora) return hora.slice(0, 5);
    }
    return "23:00";
  });

  // Fecha límite de vigencia opcional (desactivable)
  const [tieneLimiteVigencia, setTieneLimiteVigencia] = useState(() => {
    if (horarioMeta?.fecha_limite_vigencia) return true;
    if (initialEvento?.fecha_fin && initialEvento?.fecha_inicio && recInicial.esRecurrente) {
      const ymdIni = getFechaYMDDesdeISO(initialEvento.fecha_inicio);
      const ymdFin = getFechaYMDDesdeISO(initialEvento.fecha_fin);
      if (ymdFin > ymdIni + 1) return true;
    }
    return false;
  });

  const [fechaLimiteVigencia, setFechaLimiteVigencia] = useState(() => {
    if (horarioMeta?.fecha_limite_vigencia) return horarioMeta.fecha_limite_vigencia;
    if (initialEvento?.fecha_fin && recInicial.esRecurrente) {
      return isoADatetimeLocalColombia(initialEvento.fecha_fin).split("T")[0] || "";
    }
    return "";
  });

  function toggleDia(dia: number) {
    setDiasRecurrentes((prev) =>
      prev.includes(dia) ? prev.filter((d) => d !== dia) : [...prev, dia].sort()
    );
  }

  // Recordatorio visual: si es recurrente con 1 o 2 días y la fecha de ancla ya pasó
  const hoyYMDActual = useMemo(() => getFechaYMDColombia(new Date()), []);
  const alertaRecurrenciaPasada = useMemo(() => {
    if (!esRecurrente) return false;
    if (diasRecurrentes.length === 0 || diasRecurrentes.length > 2) return false;
    const anclaPasada = Boolean(fechaAncla && fechaAncla < hoyYMDActual);
    if (!anclaPasada) return false;
    const tieneVigenciaFuturaActiva =
      tieneLimiteVigencia && fechaLimiteVigencia && fechaLimiteVigencia >= hoyYMDActual;
    return !tieneVigenciaFuturaActiva;
  }, [
    esRecurrente,
    diasRecurrentes,
    fechaAncla,
    hoyYMDActual,
    tieneLimiteVigencia,
    fechaLimiteVigencia,
  ]);

  // 5. Fotografía Principal y Portada
  const [file, setFile] = useState<File | null>(null);
  const [previewFoto, setPreviewFoto] = useState<string | null>(initialEvento?.imagen_url || null);
  const [autoExtractedPoster, setAutoExtractedPoster] = useState<File | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      setPreviewFoto(URL.createObjectURL(f));
      setAutoExtractedPoster(null);
    }
  }

  // 6. Galería de Fotos Adicionales (Carrusel de Vitrina - Habilitado en Crear y Editar)
  const [galeriaFotos, setGaleriaFotos] = useState<string[]>(
    initialEvento?.metadata_hospedaje?.galeria_fotos || []
  );
  const [subiendoFotoGaleria, setSubiendoFotoGaleria] = useState(false);

  async function handleAgregarFotosGaleria(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (fotosEvento.length + files.length > 6) {
      alert("Puedes agregar un máximo de 6 fotos en total (portada + galería) para garantizar velocidad máxima de carga.");
      return;
    }

    setSubiendoFotoGaleria(true);
    try {
      let isFirst = !previewFoto;
      for (const f of files) {
        const url = await uploadEventImage(f);
        if (url) {
          if (isFirst) {
            setPreviewFoto(url);
            setFile(null);
            isFirst = false;
          } else {
            setGaleriaFotos((prev) => [...prev, url]);
          }
        }
      }
    } catch (err: any) {
      alert("Error al subir fotografía: " + (err?.message || "intenta de nuevo"));
    } finally {
      setSubiendoFotoGaleria(false);
      e.target.value = "";
    }
  }

  function handleEliminarFotoGaleria(indexAEliminar: number) {
    setGaleriaFotos((prev) => prev.filter((_, i) => i !== indexAEliminar));
  }

  // Drag and Drop nativo para reordenar fotografías (la primera queda como Portada)
  const [draggedFotoIdx, setDraggedFotoIdx] = useState<number | null>(null);
  const [dragOverFotoIdx, setDragOverFotoIdx] = useState<number | null>(null);

  const fotosEvento = useMemo(() => {
    const list: string[] = [];
    if (previewFoto) list.push(previewFoto);
    galeriaFotos.forEach((f) => {
      if (f && !list.includes(f)) list.push(f);
    });
    return list;
  }, [previewFoto, galeriaFotos]);

  const handleReordenarFotosEvento = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    const lista = [...fotosEvento];
    if (fromIdx < 0 || fromIdx >= lista.length || toIdx < 0 || toIdx >= lista.length) return;
    const [fotoMovida] = lista.splice(fromIdx, 1);
    lista.splice(toIdx, 0, fotoMovida);

    // El índice 0 siempre define la Portada del evento
    setPreviewFoto(lista[0] || null);
    setFile(null);
    setGaleriaFotos(lista.slice(1));
  };

  const handleHacerPortadaEvento = (idx: number) => {
    handleReordenarFotosEvento(idx, 0);
  };

  const handleEliminarFotoEvento = (idx: number) => {
    const lista = [...fotosEvento];
    lista.splice(idx, 1);
    setPreviewFoto(lista[0] || null);
    if (idx === 0) setFile(null);
    setGaleriaFotos(lista.slice(1));
  };

  // Control de Encuadre Vertical Dinámico (Focal Point) de la Portada
  const [posicionPortada, setPosicionPortada] = useState<string>(() => {
    const raw =
      initialEvento?.metadata_hospedaje?.posicion_portada ||
      (initialEvento?.metadata_hospedaje as any)?.posicionPortada;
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

  // 7. Video / Reel
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState(initialEvento?.video_url || "");
  const [videoNombre, setVideoNombre] = useState<string | null>(null);
  const [mostrarUrlDirecta, setMostrarUrlDirecta] = useState(Boolean(initialEvento?.video_url));

  async function handleVideoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) {
      setVideoFile(f);
      setVideoNombre(f.name);

      // Si no hay foto fija cargada, extraer automáticamente el primer fotograma
      if (!file && !previewFoto) {
        try {
          const poster = await extractVideoThumbnail(f);
          if (poster) {
            setAutoExtractedPoster(poster);
            setPreviewFoto(URL.createObjectURL(poster));
          }
        } catch (err) {
          console.warn("No se pudo extraer miniatura automática del video:", err);
        }
      }
    }
  }

  // 8. Menú Digital, Carta Interactiva y Páginas del Menú en Fotos
  const isLazyCat =
    initialEvento?.id === "a9cb4306-82f5-4784-b6d3-546b6d10f5ec" ||
    (businessName || "").toLowerCase().includes("lazy cat") ||
    (eventTitle || "").toLowerCase().includes("lazy cat");

  const isSilocibe =
    initialEvento?.id === "08e4bfe7-8b1c-45a0-9efb-9cb0932b8d09" ||
    (businessName || "").toLowerCase().includes("silocibe") ||
    (eventTitle || "").toLowerCase().includes("silocibe");

  const isMamo =
    initialEvento?.id === "379566b8-036e-4b39-aaad-7a9fb8b7ae8e";

  const [menuInteractivo, setMenuInteractivo] = useState<boolean>(() => {
    if (initialEvento?.metadata_hospedaje?.menu_interactivo !== undefined) {
      return Boolean(initialEvento.metadata_hospedaje.menu_interactivo);
    }
    return isLazyCat || isSilocibe || isMamo;
  });

  const [soloMenu, setSoloMenu] = useState<boolean>(
    Boolean(initialEvento?.metadata_hospedaje?.solo_menu)
  );
  const [reelActivo, setReelActivo] = useState<boolean>(
    Boolean(
      (initialEvento?.metadata_hospedaje?.menu_data as any)?.reelActivo ??
        initialEvento?.metadata_hospedaje?.reel_activo
    )
  );
  const [menuVideoUrl, setMenuVideoUrl] = useState<string>(
    String((initialEvento?.metadata_hospedaje?.menu_data as any)?.videoUrl || "")
  );
  const [subiendoReelMenu, setSubiendoReelMenu] = useState<boolean>(false);
  const [errorReelMenu, setErrorReelMenu] = useState<string | null>(null);

  const [menuTema, setMenuTema] = useState<"fogon" | "sierra" | "caribe" | "oro" | "oceano_plata" | "velvet_crema" | "perla_seda" | "origen_mural" | "hacienda_caoba">(() => {
    return (
      (initialEvento?.metadata_hospedaje?.menu_tema as any) ||
      (initialEvento?.metadata_hospedaje?.menu_data as any)?.tema ||
      (isSilocibe ? "oro" : isLazyCat ? "fogon" : "fogon")
    );
  });

  const [menuUrl, setMenuUrl] = useState(initialEvento?.metadata_hospedaje?.menu_url || "");
  const [menuFotos, setMenuFotos] = useState<string[]>(
    initialEvento?.metadata_hospedaje?.menu_fotos &&
      initialEvento.metadata_hospedaje.menu_fotos.length > 0
      ? initialEvento.metadata_hospedaje.menu_fotos
      : []
  );
  const [subiendoFotoMenu, setSubiendoFotoMenu] = useState(false);
  const [subiendoPdfMenu, setSubiendoPdfMenu] = useState(false);

  // Configuración opcional: Pedido & Pago Directo en Carta Digital (default false)
  const initialPedidos = initialEvento?.metadata_hospedaje?.pedidos_config;
  const [habilitarPedidos, setHabilitarPedidos] = useState<boolean>(
    Boolean(initialPedidos?.habilitarPedidos)
  );
  const [nequiLlave, setNequiLlave] = useState<string>(
    initialPedidos?.nequiLlave || ""
  );
  const [qrPagoUrl, setQrPagoUrl] = useState<string>(
    initialPedidos?.qrPagoUrl || ""
  );
  const [linkPagoTarjeta, setLinkPagoTarjeta] = useState<string>(
    initialEvento?.metadata_hospedaje?.link_pago_tarjeta ||
      initialPedidos?.linkPagoTarjeta ||
      ""
  );
  const [subiendoQrPago, setSubiendoQrPago] = useState<boolean>(false);
  const [permitirPagoAlFinal, setPermitirPagoAlFinal] = useState<boolean>(
    initialPedidos?.permitirPagoAlFinal !== undefined
      ? Boolean(initialPedidos.permitirPagoAlFinal)
      : true
  );
  const [permitirPagoAnticipado, setPermitirPagoAnticipado] = useState<boolean>(
    initialPedidos?.permitirPagoAnticipado !== undefined
      ? Boolean(initialPedidos.permitirPagoAnticipado)
      : true
  );
  const [permitirPagoEfectivo, setPermitirPagoEfectivo] = useState<boolean>(
    initialPedidos?.permitirPagoEfectivo !== undefined
      ? Boolean(initialPedidos.permitirPagoEfectivo)
      : true
  );
  const [pinCaja, setPinCaja] = useState<string>(initialPedidos?.pinCaja || "");
  const [copiadoEnlaceCaja, setCopiadoEnlaceCaja] = useState<boolean>(false);

  const [tarifarioId, setTarifarioId] = useState<string>(() => {
    return (
      (initialEvento?.metadata_hospedaje as any)?.tarifario_id ||
      (businessName?.toLowerCase().includes("aventura 4x4") ||
       eventTitle?.toLowerCase().includes("aventura 4x4")
        ? "transporte-aventura-4x4-minca"
        : businessName?.toLowerCase().includes("minca vip") ||
          eventTitle?.toLowerCase().includes("minca vip")
        ? "transporte-minca-vip"
        : "")
    );
  });

  // Carta Digital Interactiva JSON (Gemini)
  const [menuDataJson, setMenuDataJson] = useState<string>(() => {
    const raw = initialEvento?.metadata_hospedaje?.menu_data;
    if (isSilocibe) {
      let parsedRaw: any = raw;
      if (typeof raw === "string") {
        try { parsedRaw = JSON.parse(raw); } catch { parsedRaw = null; }
      }
      if (!parsedRaw || !Array.isArray(parsedRaw.categorias) || parsedRaw.categorias.length < 12) {
        return JSON.stringify(SILOCIBE_MENU, null, 2);
      }
    }
    if (isMamo) {
      const rawStr = typeof raw === "string" ? raw : raw ? JSON.stringify(raw) : "";
      if (
        !rawStr ||
        rawStr.includes("olaclick.app") ||
        rawStr.includes("ChIJjSNaqonx9I4RdLlrzzu3aBs") ||
        !rawStr.includes("https://mamo.ola.click/")
      ) {
        return JSON.stringify(MAMO_MENU, null, 2);
      }
    }
    if (raw) {
      try {
        return typeof raw === "string" ? raw : JSON.stringify(raw, null, 2);
      } catch {
        return "";
      }
    }
    if (isSilocibe) {
      return JSON.stringify(SILOCIBE_MENU, null, 2);
    }
    if (isMamo) {
      return JSON.stringify(MAMO_MENU, null, 2);
    }
    if (isLazyCat) {
      return JSON.stringify(LAZY_CAT_MENU, null, 2);
    }
    return "";
  });
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonStats, setJsonStats] = useState<{ categorias: number; platos: number } | null>(() => {
    let raw = initialEvento?.metadata_hospedaje?.menu_data;
    if (isSilocibe) {
      let parsedRaw: any = raw;
      if (typeof raw === "string") {
        try { parsedRaw = JSON.parse(raw); } catch { parsedRaw = null; }
      }
      if (!parsedRaw || !Array.isArray(parsedRaw.categorias) || parsedRaw.categorias.length < 12) {
        raw = SILOCIBE_MENU;
      }
    }
    if (isMamo) {
      const rawStr = typeof raw === "string" ? raw : raw ? JSON.stringify(raw) : "";
      if (!rawStr || rawStr.includes("olaclick.app") || rawStr.includes("ChIJjSNaqonx9I4RdLlrzzu3aBs")) {
        raw = MAMO_MENU;
      }
    }
    if (!raw && isLazyCat) {
      raw = LAZY_CAT_MENU;
    }
    if (raw && typeof raw === "object") {
      const cats = Array.isArray(raw.categorias) ? raw.categorias.length : 0;
      const platos = Array.isArray(raw.categorias)
        ? raw.categorias.reduce((acc: number, c: any) => acc + (Array.isArray(c.items) ? c.items.length : 0), 0)
        : 0;
      return { categorias: cats, platos };
    }
    return null;
  });
  const [mostrarPreviewModal, setMostrarPreviewModal] = useState(false);
  const [mostrarQrMesaModal, setMostrarQrMesaModal] = useState(false);
  const [copiadoQrMesa, setCopiadoQrMesa] = useState(false);
  const [copiadoLinkCarta, setCopiadoLinkCarta] = useState(false);
  const [descargandoQrMesa, setDescargandoQrMesa] = useState(false);

  const menuPreviewObj = useMemo(() => {
    const nombreNegocioActual = businessName.trim() || eventTitle.trim() || "Restaurante";
    if (!menuDataJson.trim()) {
      const baseMenu = isSilocibe ? SILOCIBE_MENU : LAZY_CAT_MENU;
      return {
        ...baseMenu,
        id: "menu-" + nombreNegocioActual.toLowerCase().replace(/\s+/g, "-"),
        negocioNombre: nombreNegocioActual,
        subtitulo: isSilocibe
          ? SILOCIBE_MENU.subtitulo
          : {
              es: `Carta Digital · ${nombreNegocioActual}`,
              en: `Digital Menu · ${nombreNegocioActual}`,
              fr: `Menu Digital · ${nombreNegocioActual}`,
              de: `Digitale Speisekarte · ${nombreNegocioActual}`,
            },
        tema: menuTema,
      };
    }
    try {
      const parsed = JSON.parse(menuDataJson);
      let normalizado: any = parsed;
      // Caso 1: Arreglo de categorías directo
      if (Array.isArray(parsed)) {
        normalizado = {
          id: "menu-" + nombreNegocioActual.toLowerCase().replace(/\s+/g, "-"),
          negocioNombre: nombreNegocioActual,
          whatsapp: whatsapp || "573000000000",
          subtitulo: {
            es: "Carta Digital Gastronómica",
            en: "Digital Gastronomic Menu",
            fr: "Menu Gastronomique Digital",
            de: "Digitale Speisekarte",
          },
          categorias: parsed,
          tema: menuTema,
        };
      } else if (parsed && typeof parsed === "object") {
        normalizado = {
          ...parsed,
          negocioNombre: parsed.negocioNombre || nombreNegocioActual,
          whatsapp: parsed.whatsapp || whatsapp || "573000000000",
          subtitulo: parsed.subtitulo || {
            es: "Carta Digital Gastronómica",
            en: "Digital Gastronomic Menu",
            fr: "Menu Gastronomique Digital",
            de: "Digitale Speisekarte",
          },
          categorias: Array.isArray(parsed.categorias)
            ? parsed.categorias
            : Array.isArray(parsed.items)
            ? [{ id: "menu", icono: "🍽️", titulos: { es: "Carta", en: "Menu" }, items: parsed.items }]
            : [],
          tema: menuTema,
        };
      }
      return normalizado;
    } catch {
      const baseMenu = isSilocibe ? SILOCIBE_MENU : LAZY_CAT_MENU;
      return {
        ...baseMenu,
        tema: menuTema,
      };
    }
  }, [menuDataJson, businessName, eventTitle, whatsapp, isSilocibe, menuTema]);

  function validarYFormatearJson(str: string) {
    if (!str.trim()) {
      setJsonError(null);
      setJsonStats(null);
      return;
    }
    try {
      const parsed = JSON.parse(str);
      const formatted = JSON.stringify(parsed, null, 2);
      setMenuDataJson(formatted);
      setJsonError(null);
      const cats = Array.isArray(parsed.categorias) ? parsed.categorias.length : 0;
      const platos = Array.isArray(parsed.categorias)
        ? parsed.categorias.reduce((acc: number, c: any) => acc + (Array.isArray(c.items) ? c.items.length : 0), 0)
        : 0;
      setJsonStats({ categorias: cats, platos });
    } catch (err: any) {
      setJsonError(err?.message || "JSON inválido. Revisa la sintaxis.");
      setJsonStats(null);
    }
  }

  function handleCargarEjemploJson() {
    if (isSilocibe) {
      const silocibeConTema = {
        ...SILOCIBE_MENU,
        tema: menuTema,
      };
      const formatted = JSON.stringify(silocibeConTema, null, 2);
      setMenuDataJson(formatted);
      validarYFormatearJson(formatted);
      return;
    }

    if (isMamo) {
      const mamoConTema = {
        ...MAMO_MENU,
        tema: menuTema,
      };
      const formatted = JSON.stringify(mamoConTema, null, 2);
      setMenuDataJson(formatted);
      validarYFormatearJson(formatted);
      return;
    }

    const nombreNegocioActual = businessName.trim() || eventTitle.trim() || "Restaurante";
    const ejemplo = {
      id: "menu-" + nombreNegocioActual.toLowerCase().replace(/\s+/g, "-"),
      negocioNombre: nombreNegocioActual,
      tema: menuTema,
      subtitulo: {
        es: "Cocina Fusión · Hamburguesas de Autor · Coctelería",
        en: "Fusion Cuisine · Gourmet Burgers · Cocktails",
        fr: "Cuisine Fusion · Burgers Gourmets · Cocktails",
        de: "Fusionsküche · Gourmet-Burger · Cocktails"
      },
      categorias: [
        {
          id: "entradas",
          icono: "🥗",
          titulos: { es: "Entradas", en: "Starters", fr: "Entrées", de: "Vorspeisen" },
          items: [
            {
              id: "ceviche",
              nombres: { es: "Ceviche Tropical", en: "Tropical Ceviche", fr: "Ceviche Tropical", de: "Tropisches Ceviche" },
              descripcion: { es: "Pescado fresco con mango, leche de tigre y chips de plátano", en: "Fresh fish with mango, tiger milk and plantain chips", fr: "Poisson frais au lait de tigre...", de: "Frischer Fisch mit Tigermilch..." },
              precio: 32000,
              etiquetas: ["chef"]
            }
          ]
        },
        {
          id: "platos-fuertes",
          icono: "🍔",
          titulos: { es: "Platos Fuertes", en: "Main Courses", fr: "Plats Principaux", de: "Hauptgerichte" },
          items: [
            {
              id: "burger-autor",
              nombres: { es: "Hamburguesa de Autor", en: "Signature Burger", fr: "Burger Signature", de: "Signature Burger" },
              descripcion: { es: "Carne Angus 200g, queso artesanal y tocineta crocante", en: "200g Angus beef with artisan cheese and crispy bacon", fr: "Bœuf Angus 200g, fromage artisanal...", de: "200g Angus-Rindfleisch..." },
              precio: 42000,
              etiquetas: ["chef", "angus"]
            }
          ]
        }
      ]
    };
    const formatted = JSON.stringify(ejemplo, null, 2);
    setMenuDataJson(formatted);
    validarYFormatearJson(formatted);
  }

  async function handleAgregarFotosMenu(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (menuFotos.length + files.length > 10) {
      alert("Puedes agregar un máximo de 10 páginas para la carta digital.");
      return;
    }

    setSubiendoFotoMenu(true);
    try {
      for (const f of files) {
        const url = await uploadMenuDocument(f);
        if (url) {
          setMenuFotos((prev) => [...prev, url]);
        }
      }
    } catch (err: any) {
      alert("Error al subir foto de la carta: " + (err?.message || "intenta de nuevo"));
    } finally {
      setSubiendoFotoMenu(false);
      e.target.value = "";
    }
  }

  function handleEliminarFotoMenu(indexAEliminar: number) {
    setMenuFotos((prev) => prev.filter((_, i) => i !== indexAEliminar));
  }

  async function handleSubirPdfMenu(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setSubiendoPdfMenu(true);
    try {
      const url = await uploadMenuDocument(f);
      if (url) {
        setMenuUrl(url);
      }
    } catch (err: any) {
      alert("Error al subir archivo PDF: " + (err?.message || "intenta de nuevo"));
    } finally {
      setSubiendoPdfMenu(false);
      e.target.value = "";
    }
  }

  async function handleSubirQrPago(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setSubiendoQrPago(true);
    try {
      const url = await uploadMenuDocument(f);
      if (url) {
        setQrPagoUrl(url);
      }
    } catch (err: any) {
      alert("Error al subir QR de pago: " + (err?.message || "intenta de nuevo"));
    } finally {
      setSubiendoQrPago(false);
      e.target.value = "";
    }
  }

  async function handleSubirReelMenu(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setErrorReelMenu(null);

    const esFormatoValido =
      f.type === "video/mp4" ||
      f.type === "video/webm" ||
      /\.(mp4|webm)$/i.test(f.name);
    if (!esFormatoValido) {
      setErrorReelMenu("Formato no soportado. Usa un archivo .mp4 o .webm.");
      e.target.value = "";
      return;
    }

    const maxBytes = 5 * 1024 * 1024;
    if (f.size > maxBytes) {
      setErrorReelMenu("El video supera el máximo permitido de 5 MB. Comprímelo antes de subir.");
      e.target.value = "";
      return;
    }

    setSubiendoReelMenu(true);
    try {
      const url = await uploadEventVideo(f);
      if (!url) {
        setErrorReelMenu("No se pudo subir el video a Supabase Storage.");
        return;
      }
      setMenuVideoUrl(url);
      setReelActivo(true);
      if (menuDataJson.trim()) {
        try {
          const parsed = JSON.parse(menuDataJson);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            parsed.videoUrl = url;
            parsed.reelActivo = true;
            setMenuDataJson(JSON.stringify(parsed, null, 2));
          }
        } catch {}
      }
    } catch (err: any) {
      setErrorReelMenu("Error al subir el reel: " + (err?.message || "intenta de nuevo"));
    } finally {
      setSubiendoReelMenu(false);
      e.target.value = "";
    }
  }

  // 9. Calificación / Reputación Google Maps (Sincronizada con fallback a negocio.*)
  const [ratingGoogle, setRatingGoogle] = useState(() => {
    const val =
      initialEvento?.metadata_hospedaje?.google_reputacion?.rating ??
      initialEvento?.negocio?.google_rating;
    return val !== undefined && val !== null && Number(val) > 0 ? String(val) : "";
  });
  const [reviewsGoogle, setReviewsGoogle] = useState(() => {
    const val =
      initialEvento?.metadata_hospedaje?.google_reputacion?.total_reviews ??
      initialEvento?.negocio?.google_total_reviews;
    return val !== undefined && val !== null && Number(val) > 0 ? String(val) : "";
  });
  const [mapsUrl, setMapsUrl] = useState(
    initialEvento?.metadata_hospedaje?.google_reputacion?.maps_url ||
      initialEvento?.negocio?.google_maps_url ||
      ""
  );
  const [googleReviewUrl, setGoogleReviewUrl] = useState(
    initialEvento?.metadata_hospedaje?.google_review_url ||
      initialEvento?.negocio?.google_review_url ||
      ""
  );

  // 10. Opciones de Publicación / Estados
  const [isFeatured, setIsFeatured] = useState(Boolean(initialEvento?.destacado));
  const [isActive, setIsActive] = useState(
    initialEvento?.activo !== undefined ? Boolean(initialEvento.activo) : true
  );

  // Estados UI
  const [loading, setLoading] = useState(false);
  const [guardadoExito, setGuardadoExito] = useState(false);
  const [createdEventId, setCreatedEventId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [mostrarHabladorMesa, setMostrarHabladorMesa] = useState(false);
  const [mostrarModalJson, setMostrarModalJson] = useState(false);
  const [mensajeExitoJson, setMensajeExitoJson] = useState<string | null>(null);
  const [isProcesandoFotos, setIsProcesandoFotos] = useState(false);
  const [isVaryingDescription, setIsVaryingDescription] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("modalJson") === "true") {
        setMostrarModalJson(true);
      }
    }
  }, []);

  // Variación Asistida de Descripción con IA para Aliados Recurrentes
  async function handleVariarDescripcion() {
    if (!description.trim()) {
      alert("Por favor escribe o ten una descripción base antes de generar una variación.");
      return;
    }
    setIsVaryingDescription(true);
    try {
      const res = await variarDescripcionEventoGeminiAction({
        titulo: eventTitle,
        descripcionActual: description,
        businessName: businessName,
        zonaSlug: zonaSlug,
      });
      if (res.success && res.descripcionVariada) {
        setDescription(limpiarDescripcionRecurrencia(res.descripcionVariada));
      } else {
        alert(res.error || "No se pudo generar la variación con IA.");
      }
    } catch (e: any) {
      alert("Error: " + (e?.message || "Ocurrió un error al contactar al asistente de IA."));
    } finally {
      setIsVaryingDescription(false);
    }
  }

  // Manejador de pre-población directa desde JSON estructurado
  const handleAplicarJsonEvento = async (parsed: any) => {
    if (parsed.titulo) setEventTitle(parsed.titulo);
    if (parsed.descripcion) setDescription(limpiarDescripcionRecurrencia(parsed.descripcion));
    if (parsed.precio !== undefined && parsed.precio !== null) {
      setPrice(parsed.precio.toString());
    }
    if (parsed.precio_cop !== undefined && parsed.precio_cop !== null) {
      setPrice(parsed.precio_cop.toString());
    }

    // 1. Detección y vinculación inteligente de Aliado
    const nombreNegocioJson = parsed.nombreNegocio || parsed.businessName;
    let aliadoEncontrado: AliadoResumen | undefined = undefined;

    if (nombreNegocioJson) {
      setBusinessName(nombreNegocioJson);

      const normJson = nombreNegocioJson
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

      aliadoEncontrado = (aliados || []).find((a) => {
        const normA = a.nombre
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .trim();
        return (
          normA === normJson ||
          normA.includes(normJson) ||
          normJson.includes(normA)
        );
      });

      if (aliadoEncontrado) {
        setSelectedAliadoId(aliadoEncontrado.id);
        // Si el JSON no trae whatsapp o instagram explícito, heredarlo del aliado
        if (!parsed.whatsapp && aliadoEncontrado.whatsapp) {
          setWhatsapp(aliadoEncontrado.whatsapp);
        }
        if (!parsed.instagram && aliadoEncontrado.instagram) {
          setInstagram(aliadoEncontrado.instagram);
        }
        if (!parsed.zonaSlug && aliadoEncontrado.zonaSlug) {
          setZonaSlug(aliadoEncontrado.zonaSlug);
        }
      }
    }

    if (parsed.whatsapp) {
      let clean = String(parsed.whatsapp).replace(/\D/g, "");
      if (clean.length === 10 && clean.startsWith("3")) clean = `57${clean}`;
      setWhatsapp(clean || parsed.whatsapp);
    }
    if (parsed.instagram) setInstagram(String(parsed.instagram).replace(/^@/, ""));
    if (parsed.zonaSlug) setZonaSlug(parsed.zonaSlug);
    if (parsed.esRecurrente !== undefined) setEsRecurrente(Boolean(parsed.esRecurrente));
    if (Array.isArray(parsed.diasRecurrentes)) setDiasRecurrentes(parsed.diasRecurrentes);
    if (parsed.horaInicio) setHoraInicio(parsed.horaInicio);
    if (parsed.horaFin) setHoraFin(parsed.horaFin);
    if (parsed.fechaLimiteVigencia) {
      setFechaLimiteVigencia(parsed.fechaLimiteVigencia);
      setTieneLimiteVigencia(true);
    }

    // 2. Google Maps URL
    const maps =
      parsed.googleMapsUrl ||
      parsed.google_maps_url ||
      parsed.mapsUrl ||
      parsed.maps_url ||
      parsed.googleMaps ||
      parsed.mapUrl;
    if (maps) {
      setMapsUrl(String(maps).trim());
    } else if (aliadoEncontrado?.google_maps_url) {
      setMapsUrl(aliadoEncontrado.google_maps_url);
    }

    // 3. Calificación Google (Rating)
    let ratingVal =
      parsed.googleRating ??
      parsed.google_rating ??
      parsed.rating ??
      parsed.calificacion ??
      parsed.calificacionGoogle;

    // Si no viene en campos directos, intentar extraer de la descripción (ej: "⭐ 4.9 en Google" o "⭐ 4.9")
    if ((ratingVal === undefined || ratingVal === null) && parsed.descripcion) {
      const matchRating = String(parsed.descripcion).match(
        /(?:⭐|rating|calificaci[oó]n|google)?\s*([1-5](?:[.,]\d))\s*(?:⭐|\/5|\s*en Google|\s*de 5|\s*\()/i
      );
      if (matchRating && matchRating[1]) {
        ratingVal = matchRating[1].replace(",", ".");
      }
    }

    if (ratingVal !== undefined && ratingVal !== null && ratingVal !== "") {
      setRatingGoogle(String(ratingVal));
    } else if (aliadoEncontrado?.google_rating) {
      setRatingGoogle(aliadoEncontrado.google_rating.toString());
    }

    // 4. Total de Reseñas / Opiniones Google
    let reviewsVal =
      parsed.googleReviewsCount ??
      parsed.google_reviews_count ??
      parsed.google_total_reviews ??
      parsed.reviewsCount ??
      parsed.totalReviews ??
      parsed.total_reviews ??
      parsed.opiniones ??
      parsed.reseñas ??
      parsed.resenas;

    // Si no viene en campos directos, extraer de la descripción (ej: "(120+ reseñas)" o "120 reseñas")
    if ((reviewsVal === undefined || reviewsVal === null) && parsed.descripcion) {
      const matchReviews = String(parsed.descripcion).match(
        /\(?\s*(\d+)\+?\s*(?:reseñas?|resenas?|opiniones|reviews)\s*\)?/i
      );
      if (matchReviews && matchReviews[1]) {
        reviewsVal = matchReviews[1];
      }
    }

    if (reviewsVal !== undefined && reviewsVal !== null && reviewsVal !== "") {
      setReviewsGoogle(String(reviewsVal));
    } else if (aliadoEncontrado?.google_total_reviews) {
      setReviewsGoogle(aliadoEncontrado.google_total_reviews.toString());
    }

    // 5. Enlace Directo para Reseña
    const reviewUrl =
      parsed.googleReviewUrl ||
      parsed.google_review_url ||
      parsed.reviewUrl ||
      parsed.google_review;
    if (reviewUrl) {
      setGoogleReviewUrl(String(reviewUrl).trim());
    } else if (aliadoEncontrado?.google_review_url) {
      setGoogleReviewUrl(aliadoEncontrado.google_review_url);
    } else if (maps) {
      const autoReview = extraerGoogleReviewUrl(String(maps).trim());
      if (autoReview) setGoogleReviewUrl(autoReview);
    }

    const cat = parsed.categoria || parsed.tipo;
    if (cat) {
      setSelectedCategories((prev) => Array.from(new Set([cat, ...prev])));
    } else if (Array.isArray(parsed.categorias) && parsed.categorias.length > 0) {
      setSelectedCategories(parsed.categorias);
    }

    if (parsed.fechaInicio) {
      const local = isoADatetimeLocalColombia(parsed.fechaInicio);
      setDateTime(local);
      const ymd = local.split("T")[0];
      if (ymd) setFechaAncla(ymd);
    }
    if (parsed.fechaFin) {
      setFechaFin(isoADatetimeLocalColombia(parsed.fechaFin));
      setTieneFechaFin(true);
    }

    // Fotos ya optimizadas y alojadas en Supabase Storage desde ModalCargarJson
    const portada = parsed.imagenPortadaUrl || parsed.imagen_url || parsed.foto;
    if (portada) {
      setPreviewFoto(portada);
    }
    if (Array.isArray(parsed.galeriaFotos) && parsed.galeriaFotos.length > 0) {
      setGaleriaFotos(parsed.galeriaFotos.filter((f: any) => typeof f === "string" && f.trim()));
    }

    setMensajeExitoJson("🎉 Datos del evento pre-poblados desde JSON. Revisa y publica cuando estés listo.");
    setTimeout(() => setMensajeExitoJson(null), 6000);
  };

  // Leer prefill pendiente de sessionStorage si se abrió desde otra ruta
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("padonde_asistente_prefill");
      if (raw) {
        const parsed = JSON.parse(raw);
        sessionStorage.removeItem("padonde_asistente_prefill");
        handleAplicarJsonEvento(parsed);
      }
    } catch {}
  }, []);

  // Callback del Asistente IA legacy
  function handleDatosAsistenteExtraidos(datos: EventoExtraido) {
    if (datos.titulo) setEventTitle(datos.titulo);
    if (datos.categoria) {
      setSelectedCategories((prev) => {
        const sinNueva = prev.filter((c) => c !== datos.categoria);
        return [datos.categoria!, ...sinNueva];
      });
    }
    if (datos.dateTime) setDateTime(datos.dateTime);
    if (datos.fechaFin) {
      setFechaFin(datos.fechaFin);
      setTieneFechaFin(true);
    }
    if (datos.precio !== null && datos.precio !== undefined) {
      setPrice(datos.precio.toString());
    }
    if (datos.descripcion) setDescription(limpiarDescripcionRecurrencia(datos.descripcion));
    if (datos.businessName && !businessName) setBusinessName(datos.businessName);
    if (datos.whatsapp && !whatsapp) setWhatsapp(datos.whatsapp);
    if (datos.instagram && !instagram) setInstagram(datos.instagram);
    if (datos.esRecurrente !== undefined) setEsRecurrente(datos.esRecurrente);
    if (datos.diasRecurrentes && datos.diasRecurrentes.length > 0) {
      setDiasRecurrentes(datos.diasRecurrentes);
    }
  }

  // Submit Handler Unificado (Upsert Canónico)
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedCategories.length === 0) {
      setError("Debes seleccionar al menos una categoría para el evento.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      let finalImgUrl: string | undefined = previewFoto || undefined;
      let finalVidUrl: string | null = videoUrl || null;

      // 1. Subida de Portada
      if (file) {
        const uploaded = await uploadEventImage(file);
        if (uploaded) finalImgUrl = uploaded;
      } else if (autoExtractedPoster) {
        const uploadedPoster = await uploadEventImage(autoExtractedPoster);
        if (uploadedPoster) finalImgUrl = uploadedPoster;
      }

      // 2. Subida de Video
      if (videoFile) {
        const uploadedVideo = await uploadEventVideo(videoFile);
        if (uploadedVideo) finalVidUrl = uploadedVideo;
      }

      // 3. Construcción de Recurrencia y Horarios Limpios
      const diasFinales =
        diasRecurrentes.length > 0
          ? diasRecurrentes
          : [esRecurrente ? getDayOfWeekColombia(fechaAncla || getFechaYMDColombia(new Date())) : 5];

      const descripcionFinal = esRecurrente
        ? inyectarRecurrencia(description, diasFinales)
        : limpiarDescripcionRecurrencia(description);

      const finalDateTime = esRecurrente
        ? `${fechaAncla || getFechaYMDColombia(new Date())}T${horaInicio || "08:00"}`
        : (dateTime || new Date().toISOString());

      const finalFechaFin = esRecurrente
        ? (tieneLimiteVigencia && fechaLimiteVigencia ? `${fechaLimiteVigencia}T${horaFin || "23:59"}` : null)
        : (tieneFechaFin && fechaFin ? fechaFin : null);

      // 4. Construcción de Reputación Google (guardar si hay cualquier campo lleno)
      const googleReputacion =
        ratingGoogle.trim() || reviewsGoogle.trim() || mapsUrl.trim()
          ? {
              rating: ratingGoogle.trim() ? parseFloat(ratingGoogle) || 0 : 0,
              total_reviews: reviewsGoogle.trim() ? parseInt(reviewsGoogle, 10) || 0 : 0,
              maps_url: mapsUrl.trim(),
            }
          : null;

      const reviewUrlFinal =
        googleReviewUrl.includes("search.google.com/local/writereview") ||
        googleReviewUrl.includes("g.page/r/")
          ? googleReviewUrl.trim()
          : extraerGoogleReviewUrl(googleReviewUrl) ||
            extraerGoogleReviewUrl(mapsUrl) ||
            googleReviewUrl.trim() ||
            undefined;

      let parsedMenuData: any = undefined;
      if (menuInteractivo && menuDataJson.trim()) {
        try {
          parsedMenuData = JSON.parse(menuDataJson);
          if (parsedMenuData && typeof parsedMenuData === "object" && !Array.isArray(parsedMenuData)) {
            parsedMenuData.reelActivo = Boolean(reelActivo);
            if (menuVideoUrl.trim()) {
              parsedMenuData.videoUrl = menuVideoUrl.trim();
            } else {
              delete parsedMenuData.videoUrl;
            }
          }
        } catch (e: any) {
          setError("El JSON de la carta digital tiene un error de sintaxis: " + (e?.message || ""));
          setLoading(false);
          return;
        }
      }

      const limpiarUrlPago = (raw: string): string => {
        let s = raw.trim();
        if (!s) return "";
        const mdMatch = s.match(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i);
        if (mdMatch?.[1]) return mdMatch[1].trim();
        if (s.includes("](")) {
          s = s.split("](")[0].replace(/^\[/, "").trim();
        }
        return s;
      };
      const linkPagoTarjetaLimpio = limpiarUrlPago(linkPagoTarjeta);

      const pedidosConfigPayload = {
        habilitarPedidos: Boolean(menuInteractivo && habilitarPedidos),
        nequiLlave: nequiLlave.trim() || undefined,
        qrPagoUrl: qrPagoUrl.trim() || undefined,
        linkPagoTarjeta: linkPagoTarjetaLimpio || undefined,
        permitirPagoAlFinal,
        permitirPagoAnticipado,
        permitirPagoEfectivo,
        pinCaja: pinCaja.replace(/\D/g, "").slice(0, 6) || undefined,
      };

      if (mode === "crear") {
        // MODO CREAR: INSERT Consolidado con arrays listos
        const res = await adminPublishEventAction({
          negocioId: selectedAliadoId || undefined,
          businessName: businessName.trim(),
          whatsapp: whatsapp.trim(),
          instagram: instagram.trim() || null,
          eventTitle: eventTitle.trim(),
          category,
          categories: selectedCategories,
          dateTime: finalDateTime,
          fechaFin: finalFechaFin,
          price: parseFloat(price) || 0,
          description: descripcionFinal,
          imageUrl: finalImgUrl,
          videoUrl: finalVidUrl || undefined,
          isFeatured,
          activo: isActive,
          zonaSlug,
          googleReputacion: googleReputacion || undefined,
          galeriaFotos: galeriaFotos.length > 0 ? galeriaFotos : undefined,
          menuUrl: menuUrl.trim() || undefined,
          menuFotos: menuFotos.length > 0 ? menuFotos : undefined,
          googleReviewUrl: reviewUrlFinal,
          menuInteractivo,
          soloMenu: Boolean(menuInteractivo && soloMenu),
          reelActivo: Boolean(menuInteractivo && reelActivo),
          menuVideoUrl: menuVideoUrl.trim() || null,
          menuTema,
          menuData: parsedMenuData,
          pedidosConfig: pedidosConfigPayload,
          tarifarioId: tarifarioId || undefined,
          horaInicio: esRecurrente ? horaInicio : undefined,
          horaFin: esRecurrente ? horaFin : undefined,
          esRecurrente,
          diasRecurrentes: esRecurrente ? diasFinales : undefined,
          fechaLimiteVigencia:
            esRecurrente && tieneLimiteVigencia && fechaLimiteVigencia
              ? fechaLimiteVigencia
              : null,
          posicionPortada: posicionPortada || "50%",
          precioDesde,
        });

        if (!res.success) {
          setError(res.error || "Ocurrió un error al registrar el evento.");
          setLoading(false);
          return;
        }

        setGuardadoExito(true);
        setCreatedEventId(res.eventId || null);

        if (onSuccess) {
          onSuccess(res);
        }

        if (isModal) {
          setTimeout(() => {
            router.refresh();
            if (onClose) onClose();
          }, 800);
        }
      } else {
        // MODO EDITAR: UPDATE con Merge Seguro (WHERE id = target_id)
        if (!initialEvento?.id) {
          throw new Error("No se proporcionó el ID único del evento a editar.");
        }

        const res = await editarEventoAdminAction({
          eventoId: initialEvento.id,
          titulo: eventTitle.trim(),
          descripcion: descripcionFinal || null,
          tipo: category,
          categories: selectedCategories,
          precio: parseFloat(price) || 0,
          dateTime: finalDateTime,
          fechaFin: finalFechaFin,
          imageUrl: finalImgUrl || undefined,
          videoUrl: finalVidUrl,
          destacado: isFeatured,
          activo: isActive,
          negocioId: selectedAliadoId || undefined,
          businessName: businessName.trim(),
          whatsapp: whatsapp.trim(),
          instagram: instagram.trim() || null,
          zonaSlug,
          googleReputacion: googleReputacion || undefined,
          galeriaFotos: galeriaFotos.length > 0 ? galeriaFotos : undefined,
          googleReviewUrl: reviewUrlFinal,
          menuFotos: menuFotos.length > 0 ? menuFotos : undefined,
          menuUrl: menuUrl.trim() || undefined,
          menuInteractivo,
          soloMenu: Boolean(menuInteractivo && soloMenu),
          reelActivo: Boolean(menuInteractivo && reelActivo),
          menuVideoUrl: menuVideoUrl.trim() || null,
          menuTema,
          menuData: parsedMenuData,
          pedidosConfig: pedidosConfigPayload,
          tarifarioId: tarifarioId || undefined,
          horaInicio: esRecurrente ? horaInicio : undefined,
          horaFin: esRecurrente ? horaFin : undefined,
          esRecurrente,
          diasRecurrentes: esRecurrente ? diasFinales : undefined,
          fechaLimiteVigencia:
            esRecurrente && tieneLimiteVigencia && fechaLimiteVigencia
              ? fechaLimiteVigencia
              : null,
          posicionPortada: posicionPortada || "50%",
          precioDesde,
        });

        if (!res.success) {
          setError(res.error || "No se pudo actualizar el evento.");
          setLoading(false);
          return;
        }

        setGuardadoExito(true);

        const finalNegocioId =
          (res as any).negocioId || selectedAliadoId || initialEvento.negocio_id;

        const negocioSeleccionado =
          listaAliadosDisponibles.find((a) => a.id === finalNegocioId) ||
          negocios.find((n) => n.id === finalNegocioId);

        setTimeout(() => {
          if (onSuccess) {
            onSuccess({
              id: initialEvento.id,
              titulo: eventTitle.trim(),
              descripcion: descripcionFinal || null,
              tipo: category,
              categorias: selectedCategories,
              precio: parseFloat(price) || 0,
              fecha_inicio: parseLocalColombiaAISO(dateTime || initialEvento.fecha_inicio),
              fecha_fin: tieneFechaFin && fechaFin ? parseLocalColombiaAISO(fechaFin) : null,
              destacado: isFeatured,
              activo: isActive,
              imagen_url: finalImgUrl || initialEvento.imagen_url,
              video_url: finalVidUrl,
              negocio_id: finalNegocioId,
              zonaSlug,
              zonaNombre: obtenerZonaNombre(zonaSlug),
              metadata_hospedaje: {
                ...(initialEvento.metadata_hospedaje || {}),
                google_reputacion: googleReputacion || undefined,
                galeria_fotos: galeriaFotos.length > 0 ? galeriaFotos : undefined,
                menu_fotos: menuFotos.length > 0 ? menuFotos : undefined,
                menu_url: menuUrl.trim() || undefined,
                google_review_url: reviewUrlFinal,
                menu_interactivo: menuInteractivo,
                solo_menu: Boolean(menuInteractivo && soloMenu),
                reel_activo: Boolean(menuInteractivo && reelActivo),
                menu_tema: menuTema,
                menu_data: parsedMenuData
                  ? {
                      ...parsedMenuData,
                      tema: menuTema,
                      reelActivo: Boolean(menuInteractivo && reelActivo),
                      ...(menuVideoUrl.trim() ? { videoUrl: menuVideoUrl.trim() } : {}),
                    }
                  : initialEvento.metadata_hospedaje?.menu_data,
                pedidos_config: pedidosConfigPayload,
                tarifario_id: tarifarioId || undefined,
              },
              negocio: (res as any).negocio
                ? (res as any).negocio
                : negocioSeleccionado
                ? {
                    id: negocioSeleccionado.id,
                    nombre: negocioSeleccionado.nombre,
                    whatsapp: (negocioSeleccionado as any).whatsapp || whatsapp,
                  }
                : {
                    id: finalNegocioId,
                    nombre: businessName.trim() || initialEvento.negocio?.nombre || "",
                    whatsapp: whatsapp.trim() || initialEvento.negocio?.whatsapp || "",
                  },
            });
          }
          router.refresh();
          if (onClose) onClose();
        }, 700);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Error inesperado al conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  // Eliminar Evento (Solo modo Editar)
  async function handleEliminar() {
    if (!initialEvento?.id) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await eliminarEventoAdminAction(initialEvento.id);
      if (!res.success) {
        setError(res.error || "No se pudo eliminar el evento.");
        setDeleting(false);
        return;
      }
      if (onDeleted) onDeleted(initialEvento.id);
      if (onClose) onClose();
      router.refresh();
    } catch (err: any) {
      setError(err?.message || "Error al eliminar el evento.");
      setDeleting(false);
    }
  }

  // Vista de Éxito en Pantalla Completa (Modo Crear)
  if (createdEventId && !isModal) {
    return (
      <div className="bg-white/90 backdrop-blur-md rounded-3xl p-8 border border-stone-light text-center space-y-6 shadow-sm">
        <div className="w-16 h-16 rounded-full bg-forest text-cream flex items-center justify-center text-3xl mx-auto">
          🌿
        </div>
        <div>
          <h2 className="font-serif text-2xl text-forest font-bold">¡Evento publicado exitosamente!</h2>
          <p className="font-sans text-xs text-stone mt-1.5">
            El plan ya está activo y visible en vivo en la cartelera de{" "}
            <span className="font-semibold text-forest capitalize">{zonaSlug}</span>.
          </p>
        </div>

        <div className="space-y-3 pt-2">
          <Link
            href={`/${zonaSlug}/${createdEventId}`}
            className="block w-full py-3 px-4 rounded-xl bg-forest text-cream text-sm font-sans font-medium text-center hover:bg-forest/90 transition-all shadow-xs"
            target="_blank"
          >
            Ver Evento en Vivo ↗
          </Link>

          <button
            type="button"
            onClick={() => {
              setCreatedEventId(null);
              setEventTitle("");
              setDescription("");
              setPrice("0");
              setDateTime("");
              setFile(null);
              setPreviewFoto(null);
              setGaleriaFotos([]);
              setVideoFile(null);
              setVideoUrl("");
            }}
            className="block w-full py-2.5 px-4 rounded-xl border border-stone-light text-stone text-xs font-sans hover:text-forest transition-colors"
          >
            + Publicar Otro Evento
          </button>

          <Link
            href="/admin"
            className="block text-center text-xs font-sans text-stone hover:text-forest pt-1"
          >
            Volver a la Cartelera Admin
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Cabecera / Modal Top Bar */}
      {isModal && (
        <div className="flex items-center justify-between pb-4 border-b border-stone-light/70">
          <div className="flex items-center gap-2">
            <span className="text-xl">
              {mode === "editar" ? "✏️" : initialEvento ? "🗓️" : "✨"}
            </span>
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-bold text-forest">
                {mode === "editar"
                  ? "Editar Evento"
                  : initialEvento
                  ? "Proyectar Próxima Fecha"
                  : "Nuevo Evento"}
              </h2>
              <p className="font-sans text-[11px] text-stone">
                {mode === "editar"
                  ? `Modificando registro: ${initialEvento?.titulo || "Evento"}`
                  : initialEvento
                  ? `Borrador semanal proyectado para: ${initialEvento.negocio?.nombre || initialEvento.titulo}`
                  : "Completa la información oficial para publicar en la cartelera."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {mode === "editar" && (
              <button
                type="button"
                onClick={() => setMostrarHabladorMesa(true)}
                className="px-2.5 py-1.5 rounded-xl border border-forest/30 bg-forest/5 text-forest font-sans text-xs font-semibold hover:bg-forest/10 flex items-center gap-1.5 cursor-pointer shadow-2xs"
                title="Generar hablador de mesa QR para imprimir"
              >
                <span>🖨️</span>
                <span className="hidden sm:inline">Afiche QR</span>
              </button>
            )}

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full border border-stone-light/80 flex items-center justify-center text-stone hover:text-forest text-sm cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      )}

      {/* Botón Cargar Evento desde JSON */}
      <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-3.5 rounded-2xl border border-amber-300/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="text-xl">📥</span>
          <div>
            <p className="font-sans text-xs font-bold text-forest">Cargar Evento desde JSON</p>
            <p className="font-sans text-[11px] text-stone">
              Pega un JSON estructurado para rellenar los datos del evento, fechas, categorías y fotos automáticamente.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMostrarModalJson(true)}
          className="px-3.5 py-1.5 rounded-xl bg-forest text-cream font-sans text-xs font-bold hover:bg-forest/90 transition-all shrink-0 cursor-pointer shadow-2xs flex items-center gap-1.5 active:scale-95"
        >
          <span>📥</span>
          <span>Pegar JSON</span>
        </button>
      </div>

      {mensajeExitoJson && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-sans flex items-center gap-2 animate-in fade-in">
          <span className="text-base shrink-0">🎉</span>
          <span className="font-medium">{mensajeExitoJson}</span>
        </div>
      )}

      {/* Banner de Proyección Semanal para Aliados Recurrentes */}
      {mode === "crear" && initialEvento && (
        <div className="bg-amber-50/90 border border-amber-200/90 rounded-2xl p-3.5 flex items-start gap-3">
          <span className="text-xl shrink-0">🗓️</span>
          <div className="text-xs text-amber-950 space-y-1">
            <p className="font-bold">
              Plantilla Semanal para Aliado Recurrente
            </p>
            <p className="text-amber-900/90 leading-relaxed font-sans">
              Se han precargado los datos base del aliado ({initialEvento.negocio?.nombre || "Aliado"}) y la fecha se calculó automáticamente para la próxima fecha.
              Este evento se guardará como <strong>Borrador (Inactivo)</strong> para que puedas adjuntar la foto o afiche final antes de activarlo en la cartelera pública.
            </p>
          </div>
        </div>
      )}

      {/* 1. SELECCIÓN DE REGIÓN Y NEGOCIO / ORGANIZADOR */}
      <div className="bg-white/80 p-4 sm:p-5 rounded-3xl border border-stone-light/70 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-stone-light/40 pb-2.5">
          <h3 className="font-serif text-sm font-bold text-forest uppercase tracking-wider flex items-center gap-1.5">
            <span>📍</span> 1. Región y Aliado
          </h3>
          {selectedAliadoId && (
            <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full font-sans">
              ✓ Aliado Vinculado
            </span>
          )}
        </div>

        {listaAliadosDisponibles.length > 0 && (
          <AliadoSelectorField
            aliados={listaAliadosDisponibles}
            selectedNegocioId={selectedAliadoId}
            nombreActual={businessName}
            whatsappActual={whatsapp}
            actualizarDatosMaestros={actualizarDatosMaestros}
            onToggleActualizarDatosMaestros={setActualizarDatosMaestros}
            etiquetaContexto="evento"
            onSelectAliado={(a) => handleSelectAliado(a)}
            onClearAliado={() => {
              setSelectedAliadoId(null);
              setActualizarDatosMaestros(false);
            }}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 font-sans">
          {/* Selector de Región / Zona */}
          <div>
            <label className="block text-xs font-semibold text-forest mb-1">Región / Destino *</label>
            <select
              value={zonaSlug}
              onChange={(e) => setZonaSlug(e.target.value)}
              className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest font-medium outline-none cursor-pointer"
            >
              <option value="minca">🌿 Minca (Sierra Nevada)</option>
              <option value="mendihuaca">🌊 Mendihuaca (Caribe & Surf)</option>
              <option value="tayrona">🌴 Tayrona (Parque Nacional & Playas) — En preparación</option>
              <option value="taganga">🤿 Taganga (Bahía & Buceo) — En preparación</option>
            </select>
          </div>

          {/* Buscador de Negocio / Aliado con Autocompletado */}
          <div className="relative" ref={dropdownRef}>
            <label className="block text-xs font-semibold text-forest mb-1">
              Nombre del Aliado / Negocio *
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => {
                const nuevoNombre = e.target.value;
                setBusinessName(nuevoNombre);
                const normalizado = nuevoNombre
                  .normalize("NFD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .toLowerCase()
                  .trim();
                const matchExacto = normalizado
                  ? listaAliadosDisponibles.find(
                      (a) =>
                        a.nombre
                          .normalize("NFD")
                          .replace(/[\u0300-\u036f]/g, "")
                          .toLowerCase()
                          .trim() === normalizado
                    )
                  : undefined;
                if (matchExacto) {
                  setSelectedAliadoId(matchExacto.id);
                  if (matchExacto.whatsapp && matchExacto.id !== initialEvento?.negocio_id) {
                    setWhatsapp(matchExacto.whatsapp);
                  }
                  if (matchExacto.instagram !== undefined && matchExacto.id !== initialEvento?.negocio_id) {
                    setInstagram(matchExacto.instagram || "");
                  }
                } else {
                  setSelectedAliadoId(null);
                }
                setIsDropdownOpen(true);
              }}
              onFocus={() => setIsDropdownOpen(true)}
              placeholder="Buscar aliado existente o escribir nuevo..."
              className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest placeholder:text-stone/60 outline-none focus:ring-1 focus:ring-forest"
              required
            />

            {/* Dropdown flotante */}
            {isDropdownOpen && aliadosFiltrados.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 max-h-56 overflow-y-auto bg-white rounded-2xl border border-stone-light/80 shadow-lg z-30 divide-y divide-stone-light/40">
                {aliadosFiltrados.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => handleSelectAliado(a)}
                    className="w-full text-left p-2.5 hover:bg-forest/5 flex items-center justify-between text-xs transition-colors cursor-pointer"
                  >
                    <div>
                      <span className="font-semibold text-forest block">{a.nombre}</span>
                      <span className="text-[10px] text-stone">
                        {a.categoria || "Negocio"} • {a.zonaNombre || a.zonaSlug || "Minca"}
                      </span>
                    </div>
                    {a.whatsapp && (
                      <span className="text-[10px] text-emerald-700 font-mono bg-emerald-50 px-1.5 py-0.5 rounded">
                        +{a.whatsapp.slice(-4)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* WhatsApp del Negocio */}
          <div>
            <label className="block text-xs font-semibold text-forest mb-1">
              WhatsApp de Reservas *
            </label>
            <input
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="573001234567"
              className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest font-mono outline-none focus:ring-1 focus:ring-forest"
              required
            />
          </div>

          {/* Instagram */}
          <div>
            <label className="block text-xs font-semibold text-forest mb-1">
              Instagram <span className="text-stone font-normal">(opcional)</span>
            </label>
            <input
              type="text"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="@nombre_del_negocio"
              className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest"
            />
          </div>
        </div>
      </div>

      {/* 2. DETALLES DEL EVENTO O EXPERIENCIA */}
      <div className="bg-white/80 p-4 sm:p-5 rounded-3xl border border-stone-light/70 shadow-2xs space-y-4">
        <h3 className="font-serif text-sm font-bold text-forest uppercase tracking-wider flex items-center gap-1.5 border-b border-stone-light/40 pb-2.5">
          <span>🌿</span> 2. Detalles del Evento
        </h3>

        <div className="space-y-3.5 font-sans">
          {/* Título */}
          <div>
            <label className="block text-xs font-semibold text-forest mb-1">
              Título del Evento o Propuesta *
            </label>
            <input
              type="text"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="Ej. Tarde de Cócteles al Atardecer & DJ Set"
              className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest font-medium outline-none focus:ring-1 focus:ring-forest"
              required
            />
          </div>

          {/* Selector de Categorías (Multicategoría) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-forest">
              Categorías del Evento *
            </label>
            <p className="text-[11px] text-stone">
              Toca para marcar o desmarcar. Puedes elegir una o varias (ej. Gastronomía + Música).
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {CATEGORIAS_EVENTOS.map((c) => {
                const isSelected = selectedCategories.includes(c.id);

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCategory(c.id)}
                    className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-sans transition-all duration-150 cursor-pointer flex items-center gap-2 select-none active:scale-95 ${
                      isSelected
                        ? "bg-forest text-white font-bold shadow-xs ring-2 ring-forest/25 scale-[1.02]"
                        : "bg-white text-stone-dark border border-stone-light hover:bg-stone-50 hover:border-stone/60 font-medium"
                    }`}
                  >
                    <span className="text-base">{c.emoji}</span>
                    <span>{c.label}</span>
                    {isSelected ? (
                      <span className="w-4 h-4 rounded-full bg-white/25 text-white flex items-center justify-center text-[10px] font-bold ml-1">
                        ✓
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            {selectedCategories.length === 0 && (
              <p className="text-xs text-red-600 font-medium pt-1">
                Debes seleccionar al menos una categoría para el evento.
              </p>
            )}
          </div>

          {/* Precio */}
          <div>
            <label className="block text-xs font-semibold text-forest mb-1">
              Precio (COP) — 0 para Entrada Libre
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone text-xs">$</span>
              <input
                type="number"
                min="0"
                step="1000"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full pl-7 pr-3 py-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest font-mono outline-none focus:ring-1 focus:ring-forest"
              />
            </div>
          </div>

          {/* Chips de Precio Rápido */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] text-stone font-medium mr-1">Precios rápidos:</span>
            {[0, 15000, 25000, 35000, 50000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setPrice(val.toString())}
                className={`text-[10px] px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${
                  price === val.toString()
                    ? "bg-forest text-cream border-forest font-bold"
                    : "bg-stone-light/20 text-stone hover:text-forest border-stone-light/60"
                }`}
              >
                {val === 0 ? "Gratis" : `$${val.toLocaleString("es-CO")}`}
              </button>
            ))}
          </div>

          {/* Interruptor opcional: Mostrar "Desde" (activo por defecto) */}
          <label className="flex items-center gap-2 pt-1 text-xs text-forest cursor-pointer select-none">
            <input
              type="checkbox"
              checked={precioDesde}
              onChange={(e) => setPrecioDesde(e.target.checked)}
              className="rounded border-stone-light text-forest focus:ring-forest"
            />
            <span>
              Mostrar etiqueta <strong>&quot;Desde&quot;</strong> junto al precio (ej: <em>Precio | Desde</em>)
            </span>
          </label>

          {/* Descripción */}
          <div>
            <div className="flex items-center justify-between mb-1.5 gap-2 flex-wrap">
              <label className="block text-xs font-semibold text-forest">
                Descripción del Evento <span className="text-stone font-normal">(opcional)</span>
              </label>
              <button
                type="button"
                disabled={isVaryingDescription || !description.trim()}
                onClick={handleVariarDescripcion}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-forest/90 hover:text-forest bg-forest/5 hover:bg-forest/10 px-2.5 py-1 rounded-lg border border-forest/15 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                title="Genera una variación fresca y festiva manteniendo los datos esenciales del aliado"
              >
                {isVaryingDescription ? (
                  <>
                    <span className="w-2.5 h-2.5 border-2 border-forest border-t-transparent rounded-full animate-spin" />
                    <span>Variando texto con IA...</span>
                  </>
                ) : (
                  <>
                    <span>✨</span>
                    <span>Variar texto para esta semana (IA)</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe la experiencia, qué incluye, el ambiente o requisitos especiales..."
              className="w-full p-3 text-xs bg-white rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest leading-relaxed min-h-[150px] resize-y"
            />
          </div>
        </div>
      </div>

      {/* 3. FECHAS Y HORARIOS */}
      <div className="bg-white/80 p-4 sm:p-5 rounded-3xl border border-stone-light/70 shadow-2xs space-y-4">
        <h3 className="font-serif text-sm font-bold text-forest uppercase tracking-wider flex items-center gap-1.5 border-b border-stone-light/40 pb-2.5">
          <span>🗓️</span> 3. Fechas y Horarios
        </h3>

        <div className="space-y-3.5 font-sans">
          {/* Toggle de Recurrencia */}
          <div className="bg-stone-light/20 p-3 rounded-2xl">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={esRecurrente}
                onChange={(e) => setEsRecurrente(e.target.checked)}
                className="rounded text-forest focus:ring-forest w-4 h-4 cursor-pointer"
              />
              <span className="text-xs font-semibold text-forest">
                🔄 Es un evento recurrente (restaurante, bar, tour o experiencia diaria/semanal)
              </span>
            </label>
          </div>

          {/* RENDERIZADO CONDICIONAL: Recurrente vs Evento de Fecha/Rango */}
          {esRecurrente ? (
            /* VISTA EXPERIENCIAS RECURRENTES / PERMANENTES */
            <div className="space-y-4 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Fecha Ancla / Inicio de Vigencia */}
                <div>
                  <label className="block text-xs font-semibold text-forest mb-1">
                    Fecha de Inicio / Ancla *
                  </label>
                  <input
                    type="date"
                    value={fechaAncla}
                    onChange={(e) => setFechaAncla(e.target.value)}
                    className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest font-medium outline-none focus:ring-1 focus:ring-forest"
                    required
                  />
                  <span className="text-[10px] text-stone block mt-1">
                    Vigente a partir de este día
                  </span>
                </div>

                {/* Hora de Inicio Limpia */}
                <div>
                  <label className="block text-xs font-semibold text-forest mb-1">
                    Hora de Inicio *
                  </label>
                  <input
                    type="time"
                    value={horaInicio}
                    onChange={(e) => setHoraInicio(e.target.value)}
                    className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest font-medium outline-none focus:ring-1 focus:ring-forest"
                    required
                  />
                  <span className="text-[10px] text-stone block mt-1">
                    Ej: 08:00 (Apertura)
                  </span>
                </div>

                {/* Hora de Cierre / Fin Limpia */}
                <div>
                  <label className="block text-xs font-semibold text-forest mb-1">
                    Hora de Cierre / Fin *
                  </label>
                  <input
                    type="time"
                    value={horaFin}
                    onChange={(e) => setHoraFin(e.target.value)}
                    className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest font-medium outline-none focus:ring-1 focus:ring-forest"
                    required
                  />
                  <span className="text-[10px] text-stone block mt-1">
                    Ej: 23:00 o 00:00 (Cierre)
                  </span>
                </div>
              </div>

              {/* Selector de Días Semanales */}
              <div className="p-3 bg-stone-light/20 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-stone font-medium">
                    Días en que opera la experiencia:
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDiasRecurrentes([0, 1, 2, 3, 4, 5, 6])}
                      className="text-[10px] text-forest underline cursor-pointer hover:font-bold"
                    >
                      Todos los días
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiasRecurrentes([5, 6, 0])}
                      className="text-[10px] text-forest underline cursor-pointer hover:font-bold"
                    >
                      Fines de semana
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiasRecurrentes([1, 2, 3, 4, 5])}
                      className="text-[10px] text-forest underline cursor-pointer hover:font-bold"
                    >
                      Lun a Vie
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 1, label: "Lun" },
                    { id: 2, label: "Mar" },
                    { id: 3, label: "Mié" },
                    { id: 4, label: "Jue" },
                    { id: 5, label: "Vie" },
                    { id: 6, label: "Sáb" },
                    { id: 0, label: "Dom" },
                  ].map((dia) => (
                    <button
                      key={dia.id}
                      type="button"
                      onClick={() => toggleDia(dia.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        diasRecurrentes.includes(dia.id)
                          ? "bg-forest text-cream shadow-2xs scale-102"
                          : "bg-white text-stone border border-stone-light/80 hover:text-forest"
                      }`}
                    >
                      {dia.label}
                    </button>
                  ))}
                </div>
                {diasRecurrentes.length > 0 && (
                  <p className="text-[10px] text-emerald-800 font-medium pt-1">
                    ✓ Se mostrará los {formatearDiasRecurrencia(diasRecurrentes).toLowerCase()} de {horaInicio} a {horaFin}
                  </p>
                )}

                {/* Alerta de Recurrencia Pasada vs Vigencia */}
                {alertaRecurrenciaPasada && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-900 mt-2">
                    <span className="text-sm select-none shrink-0 mt-0.5">⚠️</span>
                    <p className="text-xs text-amber-900 leading-relaxed font-medium">
                      Si este evento ya culminó, desmarca la casilla de recurrencia o define una fecha límite de vigencia.
                    </p>
                  </div>
                )}
              </div>

              {/* Fecha Límite de Vigencia Opcional (Desactivable) */}
              <div className="pt-2 border-t border-stone-light/40">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={tieneLimiteVigencia}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setTieneLimiteVigencia(checked);
                      if (!checked) {
                        setFechaLimiteVigencia("");
                      }
                    }}
                    className="rounded text-forest focus:ring-forest w-3.5 h-3.5 cursor-pointer"
                  />
                  <span className="text-xs font-medium text-forest">
                    Definir fecha límite de vigencia (opcional para experiencias con fecha de expiración futura)
                  </span>
                </label>
                {tieneLimiteVigencia && (
                  <div className="mt-2.5 max-w-xs">
                    <label className="block text-[11px] font-medium text-stone mb-1">
                      Fecha límite de caducidad
                    </label>
                    <input
                      type="date"
                      value={fechaLimiteVigencia}
                      onChange={(e) => setFechaLimiteVigencia(e.target.value)}
                      min={fechaAncla}
                      className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest font-medium outline-none focus:ring-1 focus:ring-forest"
                    />
                    <span className="text-[10px] text-stone block mt-1">
                      La experiencia dejará de aparecer en la cartelera después de esta fecha.
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* VISTA EVENTO PUNTUAL O DE VARIOS DÍAS (NO RECURRENTE) */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Fecha y Hora de Inicio */}
              <div>
                <label className="block text-xs font-semibold text-forest mb-1">
                  Fecha y Hora de Inicio *
                </label>
                <input
                  type="datetime-local"
                  value={dateTime}
                  onChange={(e) => setDateTime(e.target.value)}
                  className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest font-medium outline-none focus:ring-1 focus:ring-forest"
                  required
                />
              </div>

              {/* Fecha de Fin Opcional */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-forest">Fecha de Fin</label>
                  <button
                    type="button"
                    onClick={() => setTieneFechaFin(!tieneFechaFin)}
                    className="text-[10px] text-forest underline cursor-pointer"
                  >
                    {tieneFechaFin ? "Quitar fecha fin" : "+ Agregar fecha fin"}
                  </button>
                </div>
                {tieneFechaFin ? (
                  <input
                    type="datetime-local"
                    value={fechaFin}
                    onChange={(e) => setFechaFin(e.target.value)}
                    className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest font-medium outline-none focus:ring-1 focus:ring-forest"
                  />
                ) : (
                  <div className="p-2.5 rounded-xl border border-dashed border-stone-light text-[11px] text-stone text-center">
                    Evento de un solo día o sesión
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. MULTIMEDIA: FOTO PRINCIPAL Y GALERÍA CON DRAG AND DROP NATIVO */}
      <div className="bg-white/80 p-4 sm:p-5 rounded-3xl border border-stone-light/70 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-stone-light/40 pb-2.5">
          <div>
            <h3 className="font-serif text-sm font-bold text-forest uppercase tracking-wider flex items-center gap-1.5">
              <span>📷</span> 4. Fotografía y Galería de Vitrina
            </h3>
            <p className="text-[11px] text-stone mt-0.5">
              Arrastra las fotos para definir el orden. La primera foto define automáticamente la Portada destacada.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {subiendoFotoGaleria && (
              <span className="text-[11px] text-terra font-semibold animate-pulse">
                Subiendo fotos...
              </span>
            )}
            <span className="text-[10px] text-stone font-mono bg-cream px-2 py-0.5 rounded-full border border-stone-light/60">
              {fotosEvento.length} / 6 fotos
            </span>
          </div>
        </div>

        <div className="space-y-3 font-sans">
          {fotosEvento.length > 1 && (
            <p className="text-[11px] text-stone font-medium flex items-center gap-1 select-none">
              <span>🖐️</span> Arrastra las fotos para reordenarlas. La primera foto queda como <span className="font-semibold text-forest">⭐ Portada</span>.
            </p>
          )}

          {/* Grid de Miniaturas con Drag and Drop Nativo */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {fotosEvento.map((fotoUrl, idx) => {
              const isDragging = draggedFotoIdx === idx;
              const isDragOver = dragOverFotoIdx === idx && draggedFotoIdx !== idx;

              return (
                <div
                  key={`${fotoUrl}-${idx}`}
                  draggable
                  onDragStart={(e) => {
                    setDraggedFotoIdx(idx);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", idx.toString());
                  }}
                  onDragEnd={() => {
                    setDraggedFotoIdx(null);
                    setDragOverFotoIdx(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverFotoIdx !== idx) {
                      setDragOverFotoIdx(idx);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverFotoIdx === idx) {
                      setDragOverFotoIdx(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedFotoIdx !== null && draggedFotoIdx !== idx) {
                      handleReordenarFotosEvento(draggedFotoIdx, idx);
                    }
                    setDraggedFotoIdx(null);
                    setDragOverFotoIdx(null);
                  }}
                  className={`relative aspect-square rounded-2xl overflow-hidden shadow-2xs group cursor-grab active:cursor-grabbing transition-all select-none ${
                    isDragging
                      ? "opacity-30 scale-95 border-2 border-dashed border-forest ring-2 ring-forest/30"
                      : isDragOver
                      ? "border-2 border-dashed border-forest ring-2 ring-forest/50 scale-105"
                      : "border border-stone-light/80 hover:border-forest/50"
                  }`}
                  title="Arrastra para reordenar (la primera queda como Portada)"
                >
                  <Image
                    src={fotoUrl}
                    alt={idx === 0 ? "Foto de portada" : `Foto vitrina ${idx + 1}`}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform pointer-events-none"
                    style={idx === 0 ? { objectPosition: `center ${posicionPortada || "50%"}` } : undefined}
                  />

                  {/* Insignia de Portada o Botón para Hacer Portada */}
                  {idx === 0 ? (
                    <span className="absolute bottom-1.5 left-1.5 bg-forest text-cream text-[9px] font-sans font-bold px-1.5 py-0.5 rounded shadow-xs pointer-events-none flex items-center gap-1">
                      ⭐ Portada
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleHacerPortadaEvento(idx)}
                      title="Establecer como foto principal de portada"
                      className="absolute bottom-1.5 left-1.5 bg-black/70 hover:bg-forest text-cream text-[9px] font-sans font-medium px-1.5 py-0.5 rounded shadow-xs transition-colors opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                    >
                      ⭐ Portada
                    </button>
                  )}

                  {/* Número de posición */}
                  <span className="absolute top-1.5 left-1.5 bg-black/60 text-white font-mono text-[9px] px-1 rounded pointer-events-none">
                    #{idx + 1}
                  </span>

                  {/* Botón Eliminar Foto */}
                  <button
                    type="button"
                    onClick={() => handleEliminarFotoEvento(idx)}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-red-600 text-white text-[10px] flex items-center justify-center transition-colors cursor-pointer shadow"
                    title="Eliminar esta foto"
                  >
                    ✕
                  </button>
                </div>
              );
            })}

            {/* Botón para subir fotos (hasta 6 fotos en total) */}
            {fotosEvento.length < 6 && (
              <label className="aspect-square rounded-2xl border-2 border-dashed border-stone-light/80 hover:border-forest/60 bg-stone-light/10 hover:bg-stone-light/20 flex flex-col items-center justify-center text-center p-2 cursor-pointer transition-colors group">
                <span className="text-xl group-hover:scale-110 transition-transform">📸</span>
                <span className="text-[10px] font-bold text-forest mt-1">
                  {fotosEvento.length === 0 ? "Subir Foto" : "+ Otra Foto"}
                </span>
                <span className="text-[9px] text-stone mt-0.5">
                  ({6 - fotosEvento.length} disponibles)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={subiendoFotoGaleria}
                  onChange={handleAgregarFotosGaleria}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <p className="text-[11px] text-stone leading-relaxed">
            Formato WebP, JPG o PNG. Las imágenes se comprimen automáticamente para una carga ultra rápida en teléfonos móviles de turistas.
          </p>

          {/* Control de Encuadre Vertical Dinámico (Focal Point) de Portada */}
          {fotosEvento.length > 0 && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-forest/5 border border-forest/15 space-y-3 mt-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <label className="text-xs font-semibold text-forest flex items-center gap-1.5">
                    <span>🎯</span> Encuadre Vertical de Portada (Focal Point)
                  </label>
                  <p className="text-[11px] text-stone">
                    Ajusta el foco de corte de la foto en las tarjetas horizontales de la cartelera pública.
                  </p>
                </div>
                <span className="text-[11px] font-mono font-bold text-forest bg-white px-2.5 py-0.5 rounded-full border border-forest/20 shadow-2xs">
                  {posicionPortada}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4">
                {/* Mini Previsualización Horizontal en Tiempo Real */}
                <div className="relative w-full sm:w-56 aspect-[16/10] rounded-xl overflow-hidden border-2 border-forest/30 shadow-xs bg-stone-100 shrink-0 group">
                  <Image
                    src={fotosEvento[0]}
                    alt="Previsualización recorte tarjeta"
                    fill
                    className="object-cover transition-all duration-200"
                    style={{ objectPosition: `center ${posicionPortada}` }}
                  />
                  <div className="absolute top-1.5 left-1.5 bg-black/60 backdrop-blur-xs text-white text-[9px] font-semibold px-2 py-0.5 rounded-full pointer-events-none">
                    Vista Tarjeta
                  </div>
                  <div className="absolute bottom-1.5 right-1.5 bg-forest/90 text-cream text-[9px] font-mono px-1.5 py-0.5 rounded pointer-events-none">
                    {posicionPortada}
                  </div>
                </div>

                {/* Controles: Slider + Botones Rápidos */}
                <div className="w-full flex-1 space-y-2.5">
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
                  <div className="flex items-center gap-2">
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
                          className={`flex-1 py-1 px-2 rounded-xl text-[11px] font-medium transition-all cursor-pointer text-center ${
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

          {/* C. Video / Reel (Opcional) */}
          <div className="pt-3 border-t border-stone-light/40 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-forest flex items-center gap-1.5">
                <span>🎬</span> Video Reel Vertical <span className="text-stone font-normal">(opcional)</span>
              </label>
              <button
                type="button"
                onClick={() => setMostrarUrlDirecta(!mostrarUrlDirecta)}
                className="text-[10px] text-forest underline cursor-pointer"
              >
                {mostrarUrlDirecta ? "Subir archivo MP4" : "Ingresar URL directa"}
              </button>
            </div>

            {mostrarUrlDirecta ? (
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://... o enlace de Supabase Storage"
                className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest"
              />
            ) : (
              <div className="flex items-center gap-3">
                <label className="px-3 py-2 rounded-xl border border-stone-light/80 bg-stone-light/20 hover:bg-stone-light/40 text-forest text-xs font-medium cursor-pointer transition-colors shrink-0">
                  <span>📁 Seleccionar Video (MP4)</span>
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm"
                    onChange={handleVideoChange}
                    className="hidden"
                  />
                </label>
                {videoNombre && (
                  <span className="text-xs text-forest font-medium truncate">
                    ✓ {videoNombre}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

      {/* 5. CARTA / MENÚ DIGITAL (PÁGINAS EN FOTOS, PDF Y TEMA) */}
      <div className="bg-white/80 p-4 sm:p-5 rounded-3xl border border-stone-light/70 shadow-2xs space-y-4">
        <h3 className="font-serif text-sm font-bold text-forest uppercase tracking-wider flex items-center gap-1.5 border-b border-stone-light/40 pb-2.5">
          <span>🍽️</span> 5. Carta y Menú Digital
        </h3>

        <div className="space-y-4 font-sans">
          {/* Toggle Menú Interactivo */}
          <div className="p-3.5 bg-forest/5 rounded-2xl border border-forest/20 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-xs font-bold text-forest flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={menuInteractivo}
                    onChange={(e) => setMenuInteractivo(e.target.checked)}
                    className="rounded text-forest focus:ring-forest w-4 h-4 cursor-pointer"
                  />
                  <span>Habilitar Menú Digital e Interactivo</span>
                </label>
                <p className="text-[11px] text-stone mt-0.5 ml-6">
                  Permite a los comensales ver platos con traductor automático y botón de pedido.
                </p>
              </div>

              {menuInteractivo && (
                <div className="flex items-center gap-1.5 ml-6 sm:ml-0">
                  <span className="text-[10px] text-stone font-semibold">Tema Visual:</span>
                  <select
                    value={menuTema}
                    onChange={(e) => {
                      const nuevoTema = e.target.value as any;
                      setMenuTema(nuevoTema);
                      // Sincronizar propiedad 'tema' dentro del JSON de la carta si existe
                      if (menuDataJson.trim()) {
                        try {
                          const parsed = JSON.parse(menuDataJson);
                          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                            parsed.tema = nuevoTema;
                            setMenuDataJson(JSON.stringify(parsed, null, 2));
                          }
                        } catch {
                          // Si el JSON actual no es válido aún, se actualiza en el próximo formato
                        }
                      }
                    }}
                    className="text-xs p-1.5 rounded-xl border border-stone-light/80 bg-white text-forest font-medium outline-none cursor-pointer"
                  >
                    <option value="fogon">🔥 Fogón & Brasa</option>
                    <option value="sierra">🌿 Sierra Verde</option>
                    <option value="caribe">🌊 Caribe Boho</option>
                    <option value="oceano_plata">🌊 Océano & Espuma</option>
                    <option value="oro">✨ Oro Colonial</option>
                    <option value="velvet_crema">🍨 Velvet & Crema</option>
                    <option value="perla_seda">🦪 Seda & Perla</option>
                    <option value="origen_mural">☕ Origen & Mural</option>
                    <option value="hacienda_caoba">🏛️ Hacienda & Caoba</option>
                  </select>
                </div>
              )}
            </div>

            {menuInteractivo && (
              <>
              <div className="pt-2 border-t border-forest/15">
                <label className="text-xs font-bold text-forest flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={soloMenu}
                    onChange={(e) => setSoloMenu(e.target.checked)}
                    className="rounded text-forest focus:ring-forest w-4 h-4 cursor-pointer"
                  />
                  <span>🏪 Solo Carta Digital (No mostrar en cartelera turística)</span>
                </label>
                <p className="text-[11px] text-stone ml-6 mt-0.5">
                  Modo SaaS Marca Blanca: oculta este negocio de Minca/Mendihuaca/Tayrona y genera su enlace independiente <code className="font-mono">/es/carta/...</code> sin navegación a PaDónde.
                </p>
              </div>

              {/* Bloque: Reel / Video Corto en Vivo del Menú */}
              <div className="mt-2 p-3.5 bg-white rounded-2xl border border-forest/20 space-y-2.5 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-forest flex items-center gap-1.5">
                      <span>🎬</span>
                      <span>Reel / Video Corto en Vivo del Menú</span>
                    </h4>
                    <p className="text-[11px] text-stone mt-0.5">
                      Carga diferida (0 KB al abrir la carta; solo se descarga si el comensal toca la píldora de video).
                    </p>
                  </div>

                  <label className="text-xs font-bold text-forest flex items-center gap-2 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={reelActivo}
                      onChange={(e) => setReelActivo(e.target.checked)}
                      className="rounded text-forest focus:ring-forest w-4 h-4 cursor-pointer"
                    />
                    <span>Activar Reel en Vivo en la cabecera de la carta</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="px-3 py-2 rounded-xl border border-dashed border-forest/35 bg-forest/5 hover:bg-forest/10 text-forest text-[11px] font-semibold cursor-pointer transition-colors">
                    <span>
                      {subiendoReelMenu
                        ? "⏳ Subiendo video..."
                        : menuVideoUrl
                        ? "🔄 Reemplazar video (.mp4 / .webm)"
                        : "📤 Subir video corto (.mp4 / .webm · máx 5 MB)"}
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,.mp4,.webm"
                      disabled={subiendoReelMenu}
                      onChange={handleSubirReelMenu}
                      className="hidden"
                    />
                  </label>

                  {menuVideoUrl && (
                    <>
                      <a
                        href={menuVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-forest text-[11px] font-semibold border border-stone-300"
                      >
                        ▶ Ver video cargado ↗
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuVideoUrl("");
                          setReelActivo(false);
                          setErrorReelMenu(null);
                        }}
                        className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold border border-red-200 cursor-pointer"
                      >
                        🗑️ Eliminar video
                      </button>
                    </>
                  )}
                </div>

                {errorReelMenu && (
                  <p className="text-[11px] font-semibold text-red-600">
                    ⚠️ {errorReelMenu}
                  </p>
                )}
              </div>
              </>
            )}

            {/* Editor de JSON de la Carta Digital */}
            {menuInteractivo && (
              <div className="pt-3 border-t border-forest/15 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <label className="text-xs font-bold text-forest flex items-center gap-1.5">
                      <span>📋</span> Estructura de la Carta Digital (JSON de Gemini)
                    </label>
                    <p className="text-[11px] text-stone mt-0.5">
                      Pega aquí el JSON generado por Gemini a partir del PDF o fotos del menú.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCargarEjemploJson}
                      className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
                      title="Cargar estructura de ejemplo para copiar o modificar"
                    >
                      Cargar Ejemplo
                    </button>
                    {menuDataJson.trim() && (
                      <button
                        type="button"
                        onClick={() => validarYFormatearJson(menuDataJson)}
                        className="text-[11px] font-semibold text-forest bg-stone-100 hover:bg-stone-200 border border-stone-300 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
                        title="Formatear y comprobar que el JSON no tenga errores de sintaxis"
                      >
                        Validar Formato
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    rows={8}
                    value={menuDataJson}
                    onChange={(e) => {
                      setMenuDataJson(e.target.value);
                      if (jsonError) setJsonError(null);
                    }}
                    onBlur={() => {
                      if (menuDataJson.trim()) {
                        validarYFormatearJson(menuDataJson);
                      }
                    }}
                    placeholder={`{\n  "id": "menu-restaurante",\n  "negocioNombre": "${eventTitle || "Restaurante"}",\n  "categorias": [\n    ...\n  ]\n}`}
                    className="w-full p-3 font-mono text-[11px] bg-white text-stone-dark rounded-xl border border-stone-light/90 focus:outline-none focus:border-forest/60 focus:ring-1 focus:ring-forest leading-relaxed resize-y"
                  />

                  {/* Estado de validación */}
                  <div className="flex items-center justify-between flex-wrap gap-2 mt-1">
                    {jsonError ? (
                      <p className="text-[11px] text-red-600 font-medium flex items-center gap-1">
                        <span>❌</span> <span>{jsonError}</span>
                      </p>
                    ) : jsonStats ? (
                      <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                        <span>✅</span>
                        <span>
                          Carta detectada: {jsonStats.categorias} categorías y {jsonStats.platos} platos configurados
                        </span>
                      </p>
                    ) : (
                      <p className="text-[10px] text-stone italic">
                        Tip: Si dejas el campo vacío, se usará la demostración interactiva de autor de la plataforma.
                      </p>
                    )}

                    {menuDataJson.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuDataJson("");
                          setJsonError(null);
                          setJsonStats(null);
                        }}
                        className="text-[10px] text-stone hover:text-red-600 underline cursor-pointer ml-auto"
                      >
                        Borrar JSON
                      </button>
                    )}
                  </div>

                  {/* Acciones de Vista Previa */}
                  <div className="flex items-center flex-wrap gap-2 pt-2.5 border-t border-forest/10 mt-2">
                    <button
                      type="button"
                      onClick={() => setMostrarPreviewModal(true)}
                      className="bg-forest hover:bg-forest/90 text-white font-semibold text-xs py-2 px-3.5 rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                      title="Abrir simulador para ver cómo se verá la carta con este tema y platos"
                    >
                      <span>👁️</span>
                      <span>Ver Vista Previa Interactiva</span>
                    </button>

                    {initialEvento?.id && (() => {
                      const segmentoCarta = initialEvento.slug || initialEvento.id;
                      const pathCartaPublica = soloMenu
                        ? `/es/carta/${segmentoCarta}`
                        : `/es/${zonaSlug || "minca"}/menu-demo?eventoId=${initialEvento.id}`;
                      const urlCartaPublica = `https://padonde.lat${pathCartaPublica}`;
                      return (
                      <>
                        <a
                          href={pathCartaPublica}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-white hover:bg-stone-50 text-forest border border-stone-300 font-semibold text-xs py-2 px-3 rounded-xl shadow-2xs flex items-center gap-1.5 transition-all"
                          title="Abrir el enlace público real que verán los comensales al escanear el QR"
                        >
                          <span>🔗</span>
                          <span>Abrir Carta Pública en Vivo ↗</span>
                        </a>

                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(urlCartaPublica);
                              setCopiadoLinkCarta(true);
                              setTimeout(() => setCopiadoLinkCarta(false), 2200);
                            } catch {
                              // Silencioso
                            }
                          }}
                          className="bg-white hover:bg-stone-50 text-forest border border-stone-300 font-semibold text-xs py-2 px-3 rounded-xl shadow-2xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                          title="Copiar enlace público directo de la carta para enviar por WhatsApp"
                        >
                          {copiadoLinkCarta ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                            </svg>
                          )}
                          <span>{copiadoLinkCarta ? "¡Copiado!" : "Copiar Link"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setCopiadoQrMesa(false);
                            setMostrarQrMesaModal(true);
                          }}
                          className="bg-white hover:bg-stone-50 text-forest border border-stone-300 font-semibold text-xs py-2 px-3 rounded-xl shadow-2xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                          title="Generar y descargar código QR en alta resolución para habladores de mesa"
                        >
                          <span>📱</span>
                          <span>QR Mesa</span>
                        </button>
                      </>
                      );
                    })()}
                  </div>

                  {/* Modo Pedido & Pago Directo (Opcional, apagado por defecto) */}
                  <div className="mt-3 pt-3 border-t border-forest/15 space-y-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-bold text-forest flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={habilitarPedidos}
                          onChange={(e) => setHabilitarPedidos(e.target.checked)}
                          className="rounded text-forest focus:ring-forest w-4 h-4 cursor-pointer"
                        />
                        <span>🛒 Activar Modo Pedido & Pago Directo en este menú</span>
                      </label>
                      <p className="text-[11px] text-stone ml-6">
                        Permite armar pedido en cliente (0% consumo servidor) y enviarlo por WhatsApp con pago al final en mesa, Nequi/Llave o efectivo.
                      </p>
                    </div>

                    {habilitarPedidos && (
                      <div className="ml-0 sm:ml-6 p-3.5 bg-white rounded-2xl border border-forest/20 space-y-3 shadow-2xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {/* Número Nequi / Llave Bre-B / Cuenta */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-forest block">
                              📲 Número Nequi / Llave Bre-B / Cuenta
                            </label>
                            <input
                              type="text"
                              value={nequiLlave}
                              onChange={(e) => setNequiLlave(e.target.value)}
                              placeholder="Ej: 300 123 4567 o @llavebreb"
                              className="w-full p-2 text-xs bg-stone-50 rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest"
                            />
                            <p className="text-[10px] text-stone">
                              El cliente podrá copiarlo en 1 toque desde la carta o el checkout.
                            </p>
                          </div>

                          {/* Imagen QR de Nequi / Pago (optimizada a WebP) */}
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-forest block">
                              🖼️ QR de Nequi / Pago (Opcional · WebP)
                            </label>
                            <div className="flex items-center gap-2.5">
                              {qrPagoUrl ? (
                                <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-stone-300 shrink-0 bg-white">
                                  <Image
                                    src={qrPagoUrl}
                                    alt="QR de pago"
                                    fill
                                    className="object-contain p-0.5"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setQrPagoUrl("")}
                                    className="absolute top-0.5 right-0.5 bg-black/75 text-white rounded-full w-4 h-4 text-[10px] flex items-center justify-center cursor-pointer hover:bg-red-600"
                                    title="Quitar QR"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : null}

                              <label className="px-3 py-2 rounded-xl border border-dashed border-forest/35 bg-forest/5 hover:bg-forest/10 text-forest text-[11px] font-semibold cursor-pointer transition-colors">
                                <span>
                                  {subiendoQrPago
                                    ? "Optimizando WebP..."
                                    : qrPagoUrl
                                    ? "🔄 Cambiar QR"
                                    : "📤 Subir imagen QR"}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={subiendoQrPago}
                                  onChange={handleSubirQrPago}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </div>
                        </div>

                        {/* Link de Pago con Tarjeta (Opcional — Bold / Wompi / Mercado Pago) */}
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-forest block">
                            💳 Link de Pago con Tarjeta (Opcional — Bold / Wompi / Mercado Pago)
                          </label>
                          <input
                            type="url"
                            value={linkPagoTarjeta}
                            onChange={(e) => setLinkPagoTarjeta(e.target.value)}
                            onBlur={(e) => {
                              let s = e.target.value.trim();
                              const mdMatch = s.match(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i);
                              if (mdMatch?.[1]) s = mdMatch[1].trim();
                              else if (s.includes("](")) s = s.split("](")[0].replace(/^\[/, "").trim();
                              if (s !== linkPagoTarjeta) setLinkPagoTarjeta(s);
                            }}
                            placeholder="https://checkout.bold.co/... o link de Wompi del restaurante"
                            className="w-full p-2 text-xs bg-stone-50 rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest"
                          />
                          <p className="text-[10px] text-stone">
                            Si el restaurante tiene enlace de pago propio, aparecerá como botón de pago con tarjeta al finalizar el pedido.
                          </p>
                        </div>

                        {/* Checkboxes de modalidades permitidas */}
                        <div className="pt-2 border-t border-stone-light/60 space-y-1.5">
                          <span className="text-[11px] font-bold text-forest block">
                            💳 Modalidades de pago permitidas:
                          </span>
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs text-forest flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={permitirPagoAlFinal}
                                onChange={(e) => setPermitirPagoAlFinal(e.target.checked)}
                                className="rounded text-forest focus:ring-forest w-4 h-4 cursor-pointer"
                              />
                              <span>🍽️ Permitir pedir en mesa y pagar al final</span>
                            </label>
                            <label className="text-xs text-forest flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={permitirPagoAnticipado}
                                onChange={(e) => setPermitirPagoAnticipado(e.target.checked)}
                                className="rounded text-forest focus:ring-forest w-4 h-4 cursor-pointer"
                              />
                              <span>📲 Permitir pago anticipado por transferencia / Nequi</span>
                            </label>
                            <label className="text-xs text-forest flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={permitirPagoEfectivo}
                                onChange={(e) => setPermitirPagoEfectivo(e.target.checked)}
                                className="rounded text-forest focus:ring-forest w-4 h-4 cursor-pointer"
                              />
                              <span>💵 Permitir pago en efectivo</span>
                            </label>
                          </div>
                        </div>

                        {/* PIN de Caja y Enlace Directo al Panel Privado de Caja */}
                        <div className="pt-2 border-t border-stone-light/60 space-y-2">
                          <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
                            <div className="flex-1 space-y-1">
                              <label className="text-[11px] font-bold text-forest block">
                                🔐 PIN de Caja (4 a 6 dígitos para el dueño/cajero)
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={pinCaja}
                                onChange={(e) => setPinCaja(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                placeholder="Ej. 4829"
                                className="w-full sm:max-w-[180px] p-2 text-xs bg-stone-50 rounded-xl border border-stone-light/80 text-forest font-mono tracking-widest outline-none focus:ring-1 focus:ring-forest"
                              />
                            </div>

                            {initialEvento?.id && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const segmento = initialEvento.slug || initialEvento.id;
                                  const origin =
                                    typeof window !== "undefined"
                                      ? window.location.origin
                                      : "https://padonde.lat";
                                  const cajaUrl = `${origin}/es/${zonaSlug}/${segmento}/caja`;
                                  try {
                                    await navigator.clipboard.writeText(cajaUrl);
                                    setCopiadoEnlaceCaja(true);
                                    setTimeout(() => setCopiadoEnlaceCaja(false), 2200);
                                  } catch {
                                    // Silencioso
                                  }
                                }}
                                className="px-3 py-2 rounded-xl border border-forest/30 bg-forest/5 hover:bg-forest/10 text-forest text-[11px] font-semibold cursor-pointer transition-colors shrink-0"
                              >
                                {copiadoEnlaceCaja ? "✅ Enlace de Caja copiado" : "📋 Copiar enlace de Caja"}
                              </button>
                            )}
                          </div>
                          <p className="text-[10px] text-stone">
                            Con este PIN el restaurante entra a su panel privado de caja y cierre diario sin necesidad de crear usuario ni contraseña.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Páginas de la Carta en Fotos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-forest flex items-center gap-1.5">
                <span>📸</span> Páginas del Menú en Fotos ({menuFotos.length}/10)
              </label>
              {subiendoFotoMenu && (
                <span className="text-[11px] text-terra font-semibold animate-pulse">
                  Subiendo páginas...
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {menuFotos.map((fotoUrl, idx) => (
                <div
                  key={idx}
                  className="relative aspect-square rounded-2xl overflow-hidden border border-stone-light/80 shadow-2xs group"
                >
                  <Image
                    src={fotoUrl}
                    alt={`Página de carta ${idx + 1}`}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform"
                  />
                  <button
                    type="button"
                    onClick={() => handleEliminarFotoMenu(idx)}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 hover:bg-red-600 text-white text-[10px] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    ✕
                  </button>
                  <span className="absolute bottom-1 left-1 bg-black/60 text-white font-mono text-[9px] px-1 rounded">
                    Pág. {idx + 1}
                  </span>
                </div>
              ))}

              {menuFotos.length < 10 && (
                <label className="aspect-square rounded-2xl border-2 border-dashed border-stone-light/80 hover:border-forest/60 bg-stone-light/10 flex flex-col items-center justify-center text-center p-2 cursor-pointer transition-colors">
                  <span className="text-lg">＋</span>
                  <span className="text-[10px] font-bold text-forest mt-0.5">
                    {menuFotos.length === 0 ? "Subir Páginas" : "+ Otra Pág."}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={subiendoFotoMenu}
                    onChange={handleAgregarFotosMenu}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Archivo PDF o URL de Menú */}
          <div className="pt-2 border-t border-stone-light/40 space-y-1.5">
            <label className="block text-xs font-semibold text-forest">
              Archivo PDF o Enlace Directo a Carta
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={menuUrl}
                onChange={(e) => setMenuUrl(e.target.value)}
                placeholder="https://... o sube un archivo PDF"
                className="flex-1 p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest"
              />
              <label className="px-3 py-2.5 rounded-xl border border-stone-light/80 bg-stone-light/20 hover:bg-stone-light/40 text-forest text-xs font-semibold cursor-pointer transition-colors shrink-0">
                <span>{subiendoPdfMenu ? "Subiendo..." : "📄 Subir PDF"}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  disabled={subiendoPdfMenu}
                  onChange={handleSubirPdfMenu}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* 5B. TARIFARIO OFICIAL DE RUTAS & 4X4 (ESPECIAL PARA TOURS / TRANSPORTE) */}
      <div className="bg-amber-50/70 p-4 sm:p-5 rounded-3xl border border-amber-200/90 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-amber-200/70 pb-2.5">
          <h3 className="font-serif text-sm font-bold text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
            <span>📋</span> Tarifario Oficial Asociado (Rutas & Excursiones)
          </h3>
          <span className="text-[10px] text-amber-900 bg-amber-100 font-bold px-2 py-0.5 rounded-full border border-amber-300">
            69 Rutas
          </span>
        </div>

        <p className="text-xs text-amber-900/90 leading-relaxed font-sans">
          Si este aliado ofrece servicio de camperos 4x4, excursiones a Cerro Kennedy, cascadas o expresos, vincula su tarifario oficial para activar el buscador interactivo móvil en su ficha.
        </p>

        <div>
          <label className="block text-xs font-semibold text-amber-950 mb-1">
            Seleccionar Tarifario Oficial:
          </label>
          <select
            value={tarifarioId}
            onChange={(e) => setTarifarioId(e.target.value)}
            className="w-full p-2.5 text-xs bg-white rounded-xl border border-amber-300 text-forest outline-none focus:ring-1 focus:ring-amber-500"
          >
            <option value="">Ninguno (Ficha estándar sin tarifario)</option>
            <option value="transporte-aventura-4x4-minca">
              🚙 Aventura 4X4 Minca (69 Rutas • Expresos, Cerro Kennedy, Cascadas y Sierra Alta)
            </option>
            <option value="transporte-minca-vip">
              🚐 Minca VIP Transporte (22 Destinos • Expresos, Aeropuertos, Tayrona y Costa Caribe)
            </option>
            <option value="transporte-motominca">
              🏍️ Motominca (Tarifario Oficial de Mototaxis &amp; Rutas)
            </option>
          </select>
        </div>
      </div>

      {/* 6. REPUTACIÓN DE GOOGLE (OPCIONAL Y SINCRONIZADA) */}
      <div className="bg-white/80 p-4 sm:p-5 rounded-3xl border border-stone-light/70 shadow-2xs space-y-4">
        <h3 className="font-serif text-sm font-bold text-forest uppercase tracking-wider flex items-center gap-1.5 border-b border-stone-light/40 pb-2.5">
          <span>⭐</span> 6. Reputación de Google Maps
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 font-sans">
          <div>
            <label className="block text-xs font-semibold text-forest mb-1">
              Calificación (Rating)
            </label>
            <input
              type="number"
              step="0.1"
              min="1"
              max="5"
              value={ratingGoogle}
              onChange={(e) => setRatingGoogle(e.target.value)}
              placeholder="Ej. 4.8"
              className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-forest mb-1">
              Total de Reseñas en Google
            </label>
            <input
              type="number"
              min="0"
              value={reviewsGoogle}
              onChange={(e) => setReviewsGoogle(e.target.value)}
              placeholder="Ej. 182"
              className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-forest mb-1">
              Enlace de Google Maps del Establecimiento
            </label>
            <input
              type="url"
              value={mapsUrl}
              onChange={(e) => {
                const val = e.target.value;
                setMapsUrl(val);
                const autoReview = extraerGoogleReviewUrl(val);
                if (autoReview && !googleReviewUrl) {
                  setGoogleReviewUrl(autoReview);
                }
              }}
              placeholder="https://www.google.com/maps/place/NombreNegocio/@... o con ?cid=..."
              className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest"
            />
            {mapsUrl.trim() && (
              <div className="mt-1.5">
                {extraerGoogleReviewUrl(mapsUrl) ? (
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-800 bg-emerald-50 px-2.5 py-1.5 rounded-xl border border-emerald-200">
                    <span>⭐</span>
                    <span>
                      <strong>Ficha identificada con éxito:</strong> Conecta el mapa y activa las estrellas de calificación para los clientes.
                    </span>
                  </div>
                ) : (
                  <div className="flex items-start gap-1.5 text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-200">
                    <span className="shrink-0 mt-0.5">ℹ️</span>
                    <span>
                      <strong>Recomendación:</strong> Para apuntar a las estrellas de opiniones, usa el enlace completo de la ficha (debe decir <code>/maps/place/...</code> o tener <code>?cid=...</code>).
                    </span>
                  </div>
                )}
              </div>
            )}
            <p className="text-[11px] text-stone mt-1 leading-relaxed">
              📍 Abre el perfil del negocio en Google Maps desde el navegador y copia la URL completa de la barra de direcciones (ej. <code>https://www.google.com/maps/place/Nombre/@...</code>).
            </p>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-forest mb-1">
              Enlace Directo para Dejar Reseña en Google <span className="text-stone font-normal">(opcional - generado automáticamente)</span>
            </label>
            <input
              type="url"
              value={googleReviewUrl}
              onChange={(e) => setGoogleReviewUrl(e.target.value)}
              placeholder="https://search.google.com/local/writereview?placeid=... o https://g.page/r/..."
              className="w-full p-2.5 text-xs bg-white rounded-xl border border-stone-light/80 text-forest outline-none focus:ring-1 focus:ring-forest"
            />
            <p className="text-[10px] text-stone mt-0.5">
              Si dejas este campo en blanco, se genera automáticamente a partir del enlace de Google Maps anterior.
            </p>
          </div>
        </div>
      </div>

      {/* 7. OPCIONES DE VISIBILIDAD */}
      <div className="bg-white/80 p-4 sm:p-5 rounded-3xl border border-stone-light/70 shadow-2xs space-y-3 font-sans">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-forest block">
              ★ Posición en Cartelera
            </span>
            <span className="text-[11px] text-stone block">
              {isFeatured
                ? "⭐ Destacado: Aparece al inicio del feed (Posición prioritaria)"
                : "⚪ Estándar: Orden natural en Tours (no desplaza los eventos de hoy)"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsFeatured(!isFeatured)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 select-none ${
              isFeatured
                ? "bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs font-bold hover:bg-amber-200"
                : "bg-stone-light/60 text-stone hover:bg-stone-light"
            }`}
          >
            <span>{isFeatured ? "⭐ Destacado" : "⚪ Normal (Estándar)"}</span>
          </button>
        </div>

        {mode === "editar" && (
          <div className="pt-2 border-t border-stone-light/40 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-forest block">Estado del Evento</span>
              <span className="text-[11px] text-stone">
                {isActive ? "Visible para turistas en la app" : "Pausado / Oculto de la cartelera"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsActive(!isActive)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                  : "bg-stone-light/60 text-stone hover:bg-stone-light"
              }`}
            >
              {isActive ? "🟢 Visible" : "⚪ Oculto"}
            </button>
          </div>
        )}
      </div>

      {/* MENSAJES DE ERROR O ÉXITO */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-sans">
          ⚠️ {error}
        </div>
      )}

      {guardadoExito && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-sans font-semibold text-center animate-fade-in">
          ✓ Guardado exitosamente. Sincronizando cartelera...
        </div>
      )}

      {/* BOTONES DE ACCIÓN */}
      <div className="flex items-center justify-between gap-3 pt-2">
        {mode === "editar" ? (
          <div>
            {confirmarEliminar ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleEliminar}
                  disabled={deleting}
                  className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-sans text-xs font-semibold cursor-pointer shadow-xs transition-all"
                >
                  {deleting ? "Eliminando..." : "Sí, Eliminar Definitivamente"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmarEliminar(false)}
                  className="px-2.5 py-2 rounded-xl border border-stone-light text-stone hover:text-forest font-sans text-xs cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmarEliminar(true)}
                className="px-3 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 font-sans text-xs font-semibold transition-colors cursor-pointer"
              >
                🗑️ Eliminar
              </button>
            )}
          </div>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl border border-stone-light text-stone hover:text-forest font-sans text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
          )}

          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 rounded-xl bg-forest hover:bg-forest/90 text-cream font-sans text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer disabled:opacity-60"
          >
            {loading
              ? "Guardando..."
              : guardadoExito
              ? "✅ ¡Guardado con éxito!"
              : mode === "crear"
              ? initialEvento
                ? "🗓️ Guardar Borrador Proyectado"
                : "🌿 Publicar Evento"
              : "💾 Guardar Cambios"}
          </button>
        </div>
      </div>

      {/* Modal para Cargar Evento desde JSON */}
      {mostrarModalJson && (
        <ModalCargarJson
          isOpen={mostrarModalJson}
          onClose={() => setMostrarModalJson(false)}
          tipo="evento"
          onAplicar={handleAplicarJsonEvento}
          isProcesando={isProcesandoFotos}
        />
      )}

      {mostrarHabladorMesa && initialEvento && (
        <ModalAficheImprimible
          isOpen={mostrarHabladorMesa}
          onClose={() => setMostrarHabladorMesa(false)}
          puntoNombre={businessName || eventTitle}
          urlDestino={`https://padonde.lat/es/${zonaSlug}?tab=servicios#evento-${initialEvento.id}`}
          tipoContenido="menu_restaurante"
        />
      )}

      {/* Modal Simulador de Carta Digital en Vivo */}
      {mostrarPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl w-full max-w-lg h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-stone-300">
            {/* Barra Superior del Simulador */}
            <div className="flex items-center justify-between px-4 py-3 bg-stone-50 border-b border-stone-200 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xl shrink-0">🍽️</span>
                <div className="min-w-0">
                  <h3 className="font-serif text-sm sm:text-base font-bold text-forest truncate">
                    Simulador: {eventTitle || businessName || "Carta Digital"}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-stone truncate">
                    Tema: <strong className="text-forest capitalize">{menuTema}</strong> · Multilenguaje interactivo
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMostrarPreviewModal(false)}
                className="text-stone hover:text-forest p-1.5 rounded-full hover:bg-stone-200/70 transition-colors text-sm font-bold cursor-pointer shrink-0 ml-2"
                title="Cerrar simulador"
              >
                ✕
              </button>
            </div>

            {/* Contenedor del Menú con Scroll */}
            <div className="flex-1 overflow-y-auto bg-stone-900">
              <LuxuryRestaurantMenu
                key={`${menuTema}-${menuPreviewObj?.id || "preview"}`}
                initialLocale="es"
                menu={menuPreviewObj || undefined}
                tema={menuTema}
                embebido={true}
                pedidosConfig={{
                  habilitarPedidos: Boolean(menuInteractivo && habilitarPedidos),
                  nequiLlave: nequiLlave.trim() || undefined,
                  qrPagoUrl: qrPagoUrl.trim() || undefined,
                  linkPagoTarjeta: (() => {
                    let s = linkPagoTarjeta.trim();
                    const m = s.match(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i);
                    if (m?.[1]) return m[1].trim();
                    if (s.includes("](")) s = s.split("](")[0].replace(/^\[/, "").trim();
                    return s || undefined;
                  })(),
                  permitirPagoAlFinal,
                  permitirPagoAnticipado,
                  permitirPagoEfectivo,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal QR Mesa individual en Alta Resolución */}
      {mostrarQrMesaModal &&
        initialEvento?.id &&
        (() => {
          const nombreBase = (businessName || eventTitle || "restaurante").trim();
          const slugLimpiado =
            nombreBase
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/[^a-z0-9]+/g, "_")
              .replace(/^_+|_+$/g, "") || "restaurante";
          const slugKebab = slugLimpiado.replace(/_/g, "-");
          const segmentoCarta = initialEvento.slug || initialEvento.id;
          const urlPublicaQrMesa = soloMenu
            ? `https://padonde.lat/es/carta/${segmentoCarta}?utm_source=mesa&utm_medium=qr_${slugLimpiado}`
            : `https://padonde.lat/es/${zonaSlug || "minca"}/menu-demo?eventoId=${initialEvento.id}&tema=${menuTema}&utm_source=mesa&utm_medium=qr_${slugLimpiado}`;
          const qrHighResUrl = `https://api.qrserver.com/v1/create-qr-code/?size=800x800&margin=12&data=${encodeURIComponent(
            urlPublicaQrMesa
          )}`;

          return (
            <div
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setMostrarQrMesaModal(false)}
            >
              <div
                className="w-full max-w-md bg-cream border border-stone-light rounded-3xl shadow-2xl overflow-hidden flex flex-col"
                style={{ backgroundColor: "#FBF9F5" }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div
                  className="px-6 py-4 bg-forest text-cream flex items-center justify-between gap-3"
                  style={{ backgroundColor: "#1B382B", color: "#FBF9F5" }}
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-cream/75 block">
                      Hablador de Mesa · Alta Resolución (800×800px)
                    </span>
                    <h3 className="font-serif text-lg font-bold truncate text-cream">
                      {nombreBase}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMostrarQrMesaModal(false)}
                    className="shrink-0 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-cream flex items-center justify-center text-sm transition-colors cursor-pointer"
                    title="Cerrar"
                  >
                    ✕
                  </button>
                </div>

                {/* Cuerpo del Modal */}
                <div
                  className="p-6 flex flex-col items-center space-y-4 bg-cream"
                  style={{ backgroundColor: "#FBF9F5" }}
                >
                  <div className="p-4 bg-white rounded-2xl border border-stone-light shadow-sm">
                    <img
                      src={qrHighResUrl}
                      alt={`Código QR para ${nombreBase}`}
                      width={800}
                      height={800}
                      className="w-64 h-64 sm:w-72 sm:h-72 object-contain select-none"
                    />
                  </div>

                  <div className="w-full text-center space-y-1">
                    <p className="text-xs font-semibold text-forest">
                      Archivo: <code className="font-mono">qr-menu-{slugKebab}.png</code>
                    </p>
                    <p
                      className="text-[11px] font-mono text-stone bg-white px-3 py-2 rounded-xl border border-stone-light/80 break-all select-all"
                      title={urlPublicaQrMesa}
                    >
                      {urlPublicaQrMesa}
                    </p>
                  </div>

                  <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={descargandoQrMesa}
                      onClick={async () => {
                        setDescargandoQrMesa(true);
                        try {
                          const res = await fetch(qrHighResUrl);
                          const blob = await res.blob();
                          const blobUrl = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = blobUrl;
                          a.download = `qr-menu-${slugKebab}.png`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(blobUrl);
                        } catch {
                          window.open(qrHighResUrl, "_blank", "noopener,noreferrer");
                        } finally {
                          setDescargandoQrMesa(false);
                        }
                      }}
                      className="w-full px-4 py-2.5 rounded-xl text-xs font-sans font-semibold bg-forest hover:bg-forest/90 text-cream transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-60"
                      style={{ backgroundColor: "#1B382B", color: "#FBF9F5" }}
                    >
                      <span>
                        {descargandoQrMesa
                          ? "⏳ Generando PNG..."
                          : "⬇️ Descargar QR (PNG)"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(urlPublicaQrMesa);
                        } catch {
                          // Fallback silencioso
                        }
                        setCopiadoQrMesa(true);
                        setTimeout(() => setCopiadoQrMesa(false), 2200);
                      }}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs font-sans font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs ${
                        copiadoQrMesa
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white hover:bg-stone-50 text-forest border-stone-light"
                      }`}
                    >
                      <span>
                        {copiadoQrMesa ? "✅ ¡Enlace Copiado!" : "📋 Copiar Enlace"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </form>
  );
}
