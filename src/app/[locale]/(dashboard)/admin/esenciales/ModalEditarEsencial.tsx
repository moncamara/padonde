"use client";

import { useState, useEffect, useTransition } from "react";
import type { CategoriaServicioEsencial, ServicioEsencial } from "@/lib/types";
import { GaleriaVitrinaManager } from "@/components/admin/GaleriaVitrinaManager";
import {
  ArmadorConfigFieldset,
  armadorConfigFromMeta,
  armadorStateToPayload,
  type ArmadorConfigState,
} from "@/components/admin/ArmadorConfigFieldset";
import { guardarServicioEsencialAction } from "../actions";
import { ModalCargarJson } from "../ModalCargarJson";
import { extraerGoogleReviewUrl } from "@/lib/utils";

interface ModalEditarEsencialProps {
  servicio: ServicioEsencial | null; // null si es nuevo
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (servicio: ServicioEsencial) => void;
  zonas: Array<{ id: string; nombre: string; slug: string }>;
  prefillJson?: any;
}

const CATEGORIAS_OPCIONES: Array<{
  id: CategoriaServicioEsencial;
  label: string;
  emoji: string;
}> = [
  { id: "efectivo", label: "Efectivo & Divisas", emoji: "🏧" },
  { id: "transporte", label: "Motos & Transporte", emoji: "🛵" },
  { id: "salud", label: "Farmacia & Salud", emoji: "💊" },
  { id: "comercio", label: "Tiendas & Souvenirs", emoji: "🛍️" },
  { id: "general", label: "Servicios Generales", emoji: "ℹ️" },
];

export function ModalEditarEsencial({
  servicio,
  isOpen,
  onClose,
  onSaved,
  zonas,
  prefillJson,
}: ModalEditarEsencialProps) {
  // Resuelve el slug de la zona a partir del zona_id (UUID real de Supabase o id legado "zona-xxx")
  const slugDeZona = (zonaId?: string | null): string => {
    const encontrada = zonas.find((z) => z.id === zonaId);
    if (encontrada) return encontrada.slug;
    if (zonaId?.startsWith("zona-")) return zonaId.replace("zona-", "");
    return "minca";
  };
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalJsonAbierto, setModalJsonAbierto] = useState(false);

  // Form states
  const [zonaSlug, setZonaSlug] = useState(
    slugDeZona(servicio?.zona_id)
  );
  const [categoria, setCategoria] = useState<CategoriaServicioEsencial>(
    servicio?.categoria || "efectivo"
  );
  const [nombreComercial, setNombreComercial] = useState(
    servicio?.nombre_comercial || ""
  );
  const [subtitulo, setSubtitulo] = useState(servicio?.subtitulo || "");
  const [whatsapp, setWhatsapp] = useState(servicio?.whatsapp || "57");
  const [mensajeWhatsapp, setMensajeWhatsapp] = useState(
    servicio?.mensaje_whatsapp_default || ""
  );
  const [direccion, setDireccion] = useState(
    servicio?.direccion_referencia || ""
  );
  const [mapsUrl, setMapsUrl] = useState(servicio?.google_maps_url || "");
  const [googleRating, setGoogleRating] = useState<string>(
    (servicio?.google_rating ?? servicio?.metadata_comercial?.google_rating) != null
      ? String(servicio?.google_rating ?? servicio?.metadata_comercial?.google_rating)
      : ""
  );
  const [googleReviewsCount, setGoogleReviewsCount] = useState<string>(
    (servicio?.google_reviews_count ?? servicio?.metadata_comercial?.google_reviews_count) != null
      ? String(servicio?.google_reviews_count ?? servicio?.metadata_comercial?.google_reviews_count)
      : ""
  );
  const [googleReviewUrl, setGoogleReviewUrl] = useState<string>(
    servicio?.google_review_url || servicio?.metadata_comercial?.google_review_url || ""
  );
  const [horario, setHorario] = useState(
    servicio?.horario_apertura || "Lunes a Domingo • 8:00 AM - 7:00 PM"
  );
  const [tagsStr, setTagsStr] = useState(
    servicio?.servicios_tags?.join(", ") || ""
  );
  const [tipoAcuerdo, setTipoAcuerdo] = useState<
    "canje_afiche" | "pago_mensual" | "cortesia"
  >(servicio?.tipo_acuerdo || "canje_afiche");
  const [destacado, setDestacado] = useState(
    Boolean(servicio?.destacado_patrocinado)
  );
  const [orden, setOrden] = useState(Number(servicio?.orden_prioridad ?? 1));
  const [activo, setActivo] = useState(servicio?.activo ?? true);
  const [botonWhatsappActivo, setBotonWhatsappActivo] = useState(
    servicio?.boton_whatsapp_activo ?? true
  );
  const [tarifarioId, setTarifarioId] = useState<string>(
    (servicio?.metadata_comercial as any)?.tarifario_id || ""
  );
  const [armadorConfig, setArmadorConfig] = useState<ArmadorConfigState>(() =>
    armadorConfigFromMeta(servicio?.metadata_comercial, ["transporte"], "confort")
  );

  // Estados de Fotos, Encuadre (Focal Point) y Video/Reel Homologados
  const getFotosIniciales = (s: ServicioEsencial | null): string[] => {
    if (!s) return [];
    const list: string[] = [];
    const mainImg =
      s.imagen_lugar_url ||
      s.imagen_url ||
      s.metadata_comercial?.imagenes?.[0] ||
      s.metadata_comercial?.fotos?.[0];
    if (mainImg) list.push(mainImg);

    const candidateArrays = [
      s.fotos,
      s.galeria_fotos,
      s.metadata_comercial?.fotos,
      s.metadata_comercial?.imagenes,
    ];
    candidateArrays.forEach((arr) => {
      if (Array.isArray(arr)) {
        arr.forEach((f) => {
          if (f && typeof f === "string" && !list.includes(f)) list.push(f);
        });
      }
    });
    return list;
  };

  const [fotos, setFotos] = useState<string[]>(() => getFotosIniciales(servicio));
  const [posicionPortada, setPosicionPortada] = useState<string>(() => {
    return (
      servicio?.metadata_comercial?.posicion_portada ||
      (servicio?.metadata_comercial as any)?.posicionPortada ||
      "50%"
    );
  });
  const [videoUrl, setVideoUrl] = useState<string>(() => {
    return servicio?.metadata_comercial?.video_url || "";
  });

  useEffect(() => {
    if (servicio) {
      setZonaSlug(slugDeZona(servicio?.zona_id));
      setCategoria(servicio.categoria || "efectivo");
      setNombreComercial(servicio.nombre_comercial || "");
      setSubtitulo(servicio.subtitulo || "");
      setWhatsapp(servicio.whatsapp || "57");
      setMensajeWhatsapp(servicio.mensaje_whatsapp_default || "");
      setDireccion(servicio.direccion_referencia || "");
      setMapsUrl(servicio.google_maps_url || "");
      setHorario(servicio.horario_apertura || "Lunes a Domingo • 8:00 AM - 7:00 PM");
      setTagsStr(servicio.servicios_tags?.join(", ") || "");
      setTipoAcuerdo(servicio.tipo_acuerdo || "canje_afiche");
      setDestacado(Boolean(servicio.destacado_patrocinado));
      setOrden(Number(servicio.orden_prioridad ?? 1));
      setActivo(servicio.activo ?? true);
      setBotonWhatsappActivo(servicio.boton_whatsapp_activo ?? true);

      const initialTarifarioId =
        (servicio.metadata_comercial as any)?.tarifario_id ||
        (servicio.id === "transporte-aventura-4x4-minca" ||
        servicio.nombre_comercial?.toLowerCase().includes("aventura 4x4")
          ? "transporte-aventura-4x4-minca"
          : servicio.id === "transporte-minca-vip" ||
            servicio.nombre_comercial?.toLowerCase().includes("minca vip")
          ? "transporte-minca-vip"
          : "");
      setTarifarioId(initialTarifarioId);
      setArmadorConfig(
        armadorConfigFromMeta(servicio.metadata_comercial, ["transporte"], "confort")
      );

      setFotos(getFotosIniciales(servicio));
      setPosicionPortada(
        servicio.metadata_comercial?.posicion_portada ||
        (servicio.metadata_comercial as any)?.posicionPortada ||
        "50%"
      );
      setVideoUrl(servicio.metadata_comercial?.video_url || "");
      const initRating = servicio.google_rating ?? servicio.metadata_comercial?.google_rating;
      setGoogleRating(initRating != null ? String(initRating) : "");
      const initCount =
        servicio.google_reviews_count ?? servicio.metadata_comercial?.google_reviews_count;
      setGoogleReviewsCount(initCount != null ? String(initCount) : "");
      setGoogleReviewUrl(
        servicio.google_review_url || servicio.metadata_comercial?.google_review_url || ""
      );
    } else {
      setZonaSlug("minca");
      setCategoria("efectivo");
      setNombreComercial("");
      setSubtitulo("");
      setWhatsapp("57");
      setMensajeWhatsapp("");
      setDireccion("");
      setMapsUrl("");
      setGoogleRating("");
      setGoogleReviewsCount("");
      setGoogleReviewUrl("");
      setHorario("Lunes a Domingo • 8:00 AM - 7:00 PM");
      setTagsStr("");
      setTipoAcuerdo("canje_afiche");
      setDestacado(false);
      setOrden(10);
      setActivo(true);
      setBotonWhatsappActivo(true);
      setTarifarioId("");
      setFotos([]);
      setPosicionPortada("50%");
      setVideoUrl("");
    }
    if (prefillJson) {
      aplicarJsonAServicio(prefillJson);
    }
  }, [servicio, isOpen, prefillJson]);

  /** Aplica datos de un JSON estructurado al estado local sin borrar campos omitidos. */
  function aplicarJsonAServicio(parsed: any) {
    if (!parsed || typeof parsed !== "object") return;

    const zonaVal = parsed.zonaSlug ?? parsed.zona_slug;
    if (typeof zonaVal === "string" && zonaVal.trim()) {
      setZonaSlug(zonaVal.trim().toLowerCase());
    }

    const catVal = parsed.categoria;
    if (
      typeof catVal === "string" &&
      ["efectivo", "transporte", "salud", "comercio", "general"].includes(catVal.trim())
    ) {
      setCategoria(catVal.trim() as CategoriaServicioEsencial);
    }

    const nombreVal = parsed.nombreComercial ?? parsed.nombre_comercial ?? parsed.nombre;
    if (typeof nombreVal === "string" && nombreVal.trim()) {
      setNombreComercial(nombreVal);
    }

    if (typeof parsed.subtitulo === "string") {
      setSubtitulo(parsed.subtitulo);
    } else if (typeof parsed.descripcion === "string" && parsed.descripcion.trim()) {
      setSubtitulo((prev) => prev || parsed.descripcion);
    }

    if (parsed.whatsapp !== undefined && parsed.whatsapp !== null && String(parsed.whatsapp).trim()) {
      setWhatsapp(String(parsed.whatsapp).trim());
    }

    const msgWaVal =
      parsed.mensajeWhatsappDefault ??
      parsed.mensaje_whatsapp_default ??
      parsed.mensajeWhatsapp;
    if (typeof msgWaVal === "string") {
      setMensajeWhatsapp(msgWaVal);
    }

    const dirVal =
      parsed.direccion ?? parsed.direccionReferencia ?? parsed.direccion_referencia;
    if (typeof dirVal === "string") {
      setDireccion(dirVal);
    }

    const mapsVal = parsed.googleMapsUrl ?? parsed.google_maps_url ?? parsed.mapsUrl;
    if (typeof mapsVal === "string") {
      setMapsUrl(mapsVal);
    }

    const horarioVal =
      parsed.horarioApertura ?? parsed.horario_apertura ?? parsed.horario;
    if (typeof horarioVal === "string" && horarioVal.trim()) {
      setHorario(horarioVal);
    }

    const tagsVal = parsed.serviciosTags ?? parsed.servicios_tags;
    if (Array.isArray(tagsVal)) {
      setTagsStr(
        tagsVal
          .map((t: any) => String(t).trim())
          .filter(Boolean)
          .join(", ")
      );
    } else if (typeof tagsVal === "string") {
      setTagsStr(tagsVal);
    }

    const acuerdoVal = parsed.tipoAcuerdo ?? parsed.tipo_acuerdo;
    if (typeof acuerdoVal === "string") {
      const norm = acuerdoVal.trim().toLowerCase();
      if (norm === "pago" || norm === "pago_mensual") {
        setTipoAcuerdo("pago_mensual");
      } else if (norm === "canje" || norm === "canje_afiche") {
        setTipoAcuerdo("canje_afiche");
      } else if (norm === "cortesia") {
        setTipoAcuerdo("cortesia");
      }
    }

    const destVal =
      parsed.destacado ?? parsed.destacadoPatrocinado ?? parsed.destacado_patrocinado;
    if (typeof destVal === "boolean") {
      setDestacado(destVal);
    }

    const ordenVal = parsed.ordenPrioridad ?? parsed.orden_prioridad ?? parsed.orden;
    if (typeof ordenVal === "number" && !Number.isNaN(ordenVal)) {
      setOrden(ordenVal);
    }

    if (typeof parsed.activo === "boolean") {
      setActivo(parsed.activo);
    }

    const btnWaVal = parsed.botonWhatsappActivo ?? parsed.boton_whatsapp_activo;
    if (typeof btnWaVal === "boolean") {
      setBotonWhatsappActivo(btnWaVal);
    }

    const videoVal = parsed.videoUrl ?? parsed.video_url;
    if (typeof videoVal === "string") {
      setVideoUrl(videoVal);
    }

    const posVal = parsed.posicionPortada ?? parsed.posicion_portada;
    if (typeof posVal === "string" && posVal.trim()) {
      setPosicionPortada(posVal.trim());
    }

    const fotosCollect: string[] = [];
    const portadaJson = parsed.imagenPortadaUrl ?? parsed.imagen_url ?? parsed.foto;
    if (typeof portadaJson === "string" && portadaJson.trim()) {
      fotosCollect.push(portadaJson.trim());
    }
    const listaJson = parsed.fotos ?? parsed.galeriaFotos ?? parsed.imagenes;
    if (Array.isArray(listaJson)) {
      listaJson.forEach((f: any) => {
        if (typeof f === "string" && f.trim()) {
          fotosCollect.push(f.trim());
        }
      });
    }
    if (fotosCollect.length > 0) {
      setFotos(Array.from(new Set(fotosCollect)));
    }

    const ratingVal = parsed.googleRating ?? parsed.google_rating;
    if (ratingVal !== undefined && ratingVal !== null && String(ratingVal).trim() !== "") {
      setGoogleRating(String(ratingVal));
    }

    const reviewsVal =
      parsed.googleReviewsCount ??
      parsed.google_reviews_count ??
      parsed.googleTotalReviews ??
      parsed.google_total_reviews;
    if (reviewsVal !== undefined && reviewsVal !== null && String(reviewsVal).trim() !== "") {
      setGoogleReviewsCount(String(reviewsVal));
    }

    const reviewUrlVal = parsed.googleReviewUrl ?? parsed.google_review_url;
    if (typeof reviewUrlVal === "string") {
      setGoogleReviewUrl(reviewUrlVal);
    } else if (typeof mapsVal === "string" && mapsVal.trim()) {
      const autoRev = extraerGoogleReviewUrl(mapsVal.trim());
      if (autoRev) setGoogleReviewUrl(autoRev);
    }
  }

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!nombreComercial.trim()) {
      setErrorMsg("El nombre comercial es obligatorio.");
      return;
    }
    if (!whatsapp.trim()) {
      setErrorMsg("El número de WhatsApp es obligatorio.");
      return;
    }

    const tagsArray = tagsStr
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const finalFoto = fotos[0] || null;
    const finalImagenes = [...fotos];

    startTransition(async () => {
      const res = await guardarServicioEsencialAction({
        id: servicio?.id,
        zonaSlug,
        categoria,
        nombreComercial,
        subtitulo,
        imagenLugarUrl: finalFoto,
        imagenes: finalImagenes,
        posicionPortada: posicionPortada || "50%",
        videoUrl: videoUrl.trim() || null,
        whatsapp,
        mensajeWhatsappDefault: mensajeWhatsapp || null,
        direccionReferencia: direccion,
        googleMapsUrl: mapsUrl || null,
        googleRating: googleRating.trim() ? Number(googleRating) : null,
        googleReviewsCount: googleReviewsCount.trim() ? Number(googleReviewsCount) : null,
        googleReviewUrl: googleReviewUrl.trim() || null,
        horarioApertura: horario,
        serviciosTags: tagsArray,
        destacadoPatrocinado: destacado,
        tipoAcuerdo,
        ordenPrioridad: orden,
        activo,
        botonWhatsappActivo,
        tarifarioId: tarifarioId || null,
        armadorConfig: armadorStateToPayload(armadorConfig),
      });

      if (!res.success) {
        setErrorMsg(res.error || "Ocurrió un error al guardar.");
      } else {
        if (res.servicio) {
          onSaved?.(res.servicio);
        }
        onClose();
      }
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150"
    >
      <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-stone-light/80 my-8 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]">
        {/* Encabezado */}
        <div className="p-4 sm:p-6 border-b border-stone-light/70 bg-stone-light/20 flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">
                {CATEGORIAS_OPCIONES.find((c) => c.id === categoria)?.emoji || "💡"}
              </span>
              <h2 className="font-serif text-lg sm:text-xl font-bold text-forest">
                {servicio ? "Editar Servicio Esencial" : "Nuevo Servicio Esencial"}
              </h2>
            </div>
            <p className="text-xs text-stone font-sans mt-0.5">
              Gestiona presencia, horarios, enlaces de Maps y WhatsApp del aliado fijo.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setModalJsonAbierto(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300/80 text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap"
            >
              <span>📥</span>
              <span>Cargar desde JSON</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-stone-light/40 hover:bg-stone-light text-stone hover:text-forest flex items-center justify-center text-sm transition-all cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Formulario con scroll suave */}
        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 overflow-y-auto space-y-4 font-sans text-xs flex-1"
        >
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              ⚠️ {errorMsg}
            </div>
          )}

          {/* Fila 1: Zona y Categoría */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-forest block mb-1">
                Destino / Zona:
              </label>
              <select
                value={zonaSlug}
                onChange={(e) => setZonaSlug(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
              >
                {zonas.map((z) => (
                  <option key={z.id} value={z.slug}>
                    {z.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-forest block mb-1">
                Categoría:
              </label>
              <select
                value={categoria}
                onChange={(e) =>
                  setCategoria(e.target.value as CategoriaServicioEsencial)
                }
                className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
              >
                {CATEGORIAS_OPCIONES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Nombre Comercial */}
          <div>
            <label className="font-semibold text-forest block mb-1">
              Nombre Comercial:
            </label>
            <input
              type="text"
              value={nombreComercial}
              onChange={(e) => setNombreComercial(e.target.value)}
              placeholder="Ej: Embassy Bank Colombia"
              required
              className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
            />
          </div>

          {/* Subtítulo descriptivo */}
          <div>
            <label className="font-semibold text-forest block mb-1">
              Subtítulo / Especialidad:
            </label>
            <input
              type="text"
              value={subtitulo}
              onChange={(e) => setSubtitulo(e.target.value)}
              placeholder="Ej: El Banco de Minca • Retiro de Efectivo y Cambio de Moneda"
              className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
            />
          </div>

          {/* WhatsApp y Mensaje Default */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-forest block mb-1">
                WhatsApp:
              </label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="573013010194"
                required
                className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
              />
            </div>

            <div>
              <label className="font-semibold text-forest block mb-1">
                Horario de Atención:
              </label>
              <input
                type="text"
                value={horario}
                onChange={(e) => setHorario(e.target.value)}
                placeholder="Lunes a Domingo • 8:00 AM - 7:00 PM"
                className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
              />
            </div>
          </div>

          {/* Mensaje WhatsApp predeterminado */}
          <div>
            <label className="font-semibold text-forest block mb-1">
              Mensaje WhatsApp Predeterminado:
            </label>
            <textarea
              value={mensajeWhatsapp}
              onChange={(e) => setMensajeWhatsapp(e.target.value)}
              rows={2}
              placeholder="¡Hola! Vi su punto en PaDónde Minca..."
              className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none resize-none"
            />
          </div>

          {/* Dirección y Google Maps */}
          <div>
            <label className="font-semibold text-forest block mb-1">
              Dirección o Referencia Local:
            </label>
            <input
              type="text"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              placeholder="Calle principal de Minca, diagonal al puente central"
              className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
            />
          </div>

          <div>
            <label className="font-semibold text-forest block mb-1">
              Enlace de Google Maps:
            </label>
            <input
              type="url"
              value={mapsUrl}
              onChange={(e) => {
                const val = e.target.value;
                setMapsUrl(val);
                if (!googleReviewUrl.trim()) {
                  const auto = extraerGoogleReviewUrl(val);
                  if (auto) setGoogleReviewUrl(auto);
                }
              }}
              placeholder="https://maps.app.goo.gl/..."
              className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
            />
          </div>

          {/* Reputación y Reseñas en Google (Opcional) */}
          <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200/70 space-y-3">
            <p className="font-semibold text-forest text-xs flex items-center gap-1.5">
              <span>⭐</span> Reputación y Reseñas en Google (Opcional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-forest block mb-1">
                  Puntaje Google:
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="5"
                  value={googleRating}
                  onChange={(e) => setGoogleRating(e.target.value)}
                  placeholder="Ej: 4.9"
                  className="w-full p-2.5 rounded-xl border border-stone-light bg-white text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
                />
              </div>
              <div>
                <label className="font-semibold text-forest block mb-1">
                  Total Reseñas:
                </label>
                <input
                  type="number"
                  min="0"
                  value={googleReviewsCount}
                  onChange={(e) => setGoogleReviewsCount(e.target.value)}
                  placeholder="Ej: 120"
                  className="w-full p-2.5 rounded-xl border border-stone-light bg-white text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="font-semibold text-forest block mb-1">
                Enlace directo para calificar (googleReviewUrl):
              </label>
              <input
                type="url"
                value={googleReviewUrl}
                onChange={(e) => setGoogleReviewUrl(e.target.value)}
                placeholder="https://search.google.com/local/writereview?placeid=..."
                className="w-full p-2.5 rounded-xl border border-stone-light bg-white text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
              />
            </div>
          </div>

          {/* Tags de Servicios */}
          <div>
            <label className="font-semibold text-forest block mb-1">
              Servicios o Características (separados por coma):
            </label>
            <input
              type="text"
              value={tagsStr}
              onChange={(e) => setTagsStr(e.target.value)}
              placeholder="🏧 Retiro Efectivo, 💶 Cambio EUR & USD, 💳 Datáfono"
              className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
            />
          </div>

          {/* Tarifario Oficial de Rutas (Especial para Transporte) */}
          <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/90 space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-amber-950 text-xs flex items-center gap-1.5">
                <span>📋</span> Tarifario Oficial Asociado (Opcional):
              </label>
              <span className="text-[10px] text-amber-800 font-medium bg-amber-100 px-2 py-0.5 rounded-full">
                Módulo 4x4 & Rutas
              </span>
            </div>
            <select
              value={tarifarioId}
              onChange={(e) => setTarifarioId(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-amber-200 bg-white text-forest text-xs focus:ring-2 focus:ring-amber-400 outline-none"
            >
              <option value="">Ninguno (Ficha estándar de servicio)</option>
              <option value="transporte-aventura-4x4-minca">
                🚙 Aventura 4X4 Minca (69 Rutas • Expresos, Pozo Azul, Marinka, Sierra Alta y Kennedy)
              </option>
              <option value="transporte-minca-vip">
                🚐 Minca VIP Transporte (22 Destinos • Expresos, Aeropuertos, Tayrona y Costa Caribe)
              </option>
              <option value="transporte-motominca">
                🏍️ Motominca (Tarifario Oficial de Mototaxis &amp; Rutas)
              </option>
            </select>
            <p className="text-[10px] text-amber-900/80 leading-relaxed">
              Al vincularlo, la ficha en PaDónde mostrará el botón destacado &ldquo;Ver Tarifas&rdquo; y abrirá el buscador interactivo para cotizar y pedir el servicio por WhatsApp.
            </p>
          </div>

          {/* Armador de Rutas (Opt-in Curado) */}
          <ArmadorConfigFieldset value={armadorConfig} onChange={setArmadorConfig} />

          {/* Módulo Homologado: Fotografía y Galería de Vitrina con Focal Point */}
          <GaleriaVitrinaManager
            fotos={fotos}
            onChangeFotos={setFotos}
            posicionPortada={posicionPortada}
            onChangePosicionPortada={setPosicionPortada}
            videoUrl={videoUrl}
            onChangeVideoUrl={setVideoUrl}
            maxFotos={6}
            titulo="Fotografía y Galería de Vitrina"
            subtitulo="Arrastra las fotos para definir el orden. La primera foto define automáticamente la Portada destacada."
          />

          {/* Fila Modelo de Negocio / Acuerdo y Prioridad */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-stone-light/60">
            <div>
              <label className="font-semibold text-forest block mb-1">
                Tipo de Acuerdo:
              </label>
              <select
                value={tipoAcuerdo}
                onChange={(e) =>
                  setTipoAcuerdo(
                    e.target.value as "canje_afiche" | "pago_mensual" | "cortesia"
                  )
                }
                className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
              >
                <option value="canje_afiche">
                  🤝 Canje por Afiche / Talker QR
                </option>
                <option value="pago_mensual">💎 Pago Mensual Pauta</option>
                <option value="cortesia">🎁 Cortesía / Alianza</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-forest block mb-1">
                Orden de Prioridad (menor = primero):
              </label>
              <input
                type="number"
                min="1"
                max="99"
                value={orden}
                onChange={(e) => setOrden(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs focus:ring-2 focus:ring-forest/20 outline-none"
              />
            </div>
          </div>

          {/* Checkboxes de Destacado y Activo */}
          <div className="flex flex-wrap items-center gap-6 pt-2">
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-forest">
              <input
                type="checkbox"
                checked={destacado}
                onChange={(e) => setDestacado(e.target.checked)}
                className="w-4 h-4 rounded text-forest focus:ring-forest/20"
              />
              <span>★ Destacado / Patrocinado</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer font-semibold text-forest">
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
                className="w-4 h-4 rounded text-forest focus:ring-forest/20"
              />
              <span>🟢 Activo en la App</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer font-semibold text-forest">
              <input
                type="checkbox"
                checked={botonWhatsappActivo}
                onChange={(e) => setBotonWhatsappActivo(e.target.checked)}
                className="w-4 h-4 rounded text-forest focus:ring-forest/20"
              />
              <span>💬 Botón WhatsApp Público (Plan de Conversión Activo)</span>
            </label>
          </div>

          {/* Footer de Acciones */}
          <div className="pt-4 border-t border-stone-light/70 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2.5 rounded-xl border border-stone-light/80 hover:bg-stone-light/30 text-stone font-semibold transition-all cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-5 py-2.5 rounded-xl bg-forest hover:bg-forest/90 text-cream font-semibold transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {isPending ? "Guardando..." : "Guardar Servicio"}
            </button>
          </div>
        </form>
      </div>

      <ModalCargarJson
        isOpen={modalJsonAbierto}
        onClose={() => setModalJsonAbierto(false)}
        tipo="servicio"
        onAplicar={(parsed) => {
          aplicarJsonAServicio(parsed);
        }}
      />
    </div>
  );
}
