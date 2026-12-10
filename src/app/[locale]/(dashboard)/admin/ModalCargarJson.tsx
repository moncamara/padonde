"use client";

import { useState } from "react";
import { procesarUrlsFotosAction } from "./actions";
import { extraerGoogleReviewUrl } from "@/lib/utils";

export interface ModalCargarJsonProps {
  isOpen: boolean;
  onClose: () => void;
  tipo: "hospedaje" | "evento" | "servicio";
  onAplicar: (parsed: any) => Promise<void> | void;
  isProcesando?: boolean;
}

const EJEMPLO_JSON_HOSPEDAJE = {
  nombreNegocio: "Magic Green Dentro del Parque Tayrona",
  nombrePropietario: "Manuel",
  whatsapp: "573114200589",
  instagram: "magicgreentayrona",
  zonaSlug: "tayrona",
  titulo: "Eco-Lodge con Piscina dentro del Parque Tayrona",
  descripcion:
    "Piscina al aire libre, restaurante y bungalows de madera independientes a 8 min de Playa Castilletes dentro del Tayrona.",
  googleMapsUrl: "https://maps.google.com/?cid=8362484646700030521",
  googleRating: 4.7,
  googleReviewsCount: 67,
  imagenPortadaUrl:
    "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/hospedajes/magic-green-portada-piscina.webp",
  habitaciones: [
    {
      titulo: "Bungalow Familiar con Balcón y Selva",
      descripcion: "Bungalow independiente de 36 m² con 1 cama doble y 1 litera, baño privado y vista a la montaña.",
      precio_noche_cop: 320000,
      capacidad_max: 4,
      fotos: [
        "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/hospedajes/magic-green-hab-bungalow-1.webp",
      ],
      badges: ["Baño privado", "Vista montaña", "Balcón privado"],
    },
    {
      titulo: "Cabaña Doble Estándar con Terraza",
      descripcion: "Habitación privada inmersa en la vegetación nativa para 2 personas.",
      precio_noche_cop: 250000,
      capacidad_max: 2,
      fotos: [
        "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/hospedajes/magic-green-hab-bungalow-2.webp",
      ],
      badges: ["Baño privado", "Vista jardín", "Desayuno disponible"],
    },
  ],
};

const EJEMPLO_JSON_EVENTO = {
  titulo: "🦜 Tour de Avistamiento de Aves con Minca Birding",
  descripcion:
    "Descubre la riqueza ornitológica de la Sierra Nevada con guías locales expertos. Salidas matutinas por senderos ecológicos y miradores para avistar especies endémicas y aves migratorias en plena naturaleza.\n\n• Salidas diarias: 6:00 a. m. (duración 2h a 3h)\n• Idiomas: Español e Inglés\n• Asesoría en campo y rutas de montaña\n• Punto de encuentro: Oficina Minca Birding",
  categoria: "tours",
  precio: 70000,
  fechaInicio: "2026-11-05T06:00:00",
  fechaFin: "2026-11-05T09:30:00",
  esRecurrente: true,
  diasRecurrentes: [0, 1, 2, 3, 4, 5, 6],
  nombreNegocio: "Minca Birding & Moto Rent",
  whatsapp: "573135605428",
  instagram: "mincabirding",
  zonaSlug: "minca",
  googleMapsUrl:
    "https://www.google.com/maps/place/Moto+Minca/@11.143406,-74.1172912,17z/data=!4m6!3m5!1s0x8ef4f17b1cb7eeeb:0xb782dc7668d0ecea!8m2!3d11.143406!4d-74.1172912!16s%2Fg%2F11g4dl54rb",
  googleRating: 4.9,
  googleReviewsCount: 120,
  googleReviewUrl: "https://search.google.com/local/writereview?placeid=...",
  imagenPortadaUrl:
    "https://gvrroyncnrnjsaldlges.supabase.co/storage/v1/object/public/eventos/hospedajes/magic-green-portada-piscina.webp",
};

const EJEMPLO_JSON_SERVICIO = {
  nombreComercial: "Viajes & Tours Brito",
  subtitulo: "Transporte Privado, Aeropuerto y Tours Caribe",
  categoria: "transporte",
  zonaSlug: "mendihuaca",
  descripcion:
    "Traslados ejecutivos y expresos privados desde Santa Marta y Aeropuerto Simón Bolívar hacia Mendihuaca, Tayrona y Palomino. Puntualidad, vehículos con aire acondicionado y tarifas fijas oficiales.",
  horarioApertura: "Todos los días • 5:00 AM - 10:00 PM",
  whatsapp: "573001234567",
  instagram: "viajesytoursbrito",
  direccion: "Troncal del Caribe Km 34, Mendihuaca",
  googleMapsUrl: "https://maps.google.com/?cid=123456789",
  serviciosTags: ["Aire acondicionado", "Traslado Aeropuerto", "Tarifa fija"],
  fotos: [],
  destacado: true,
  tipoAcuerdo: "pago",
};

export function ModalCargarJson({
  isOpen,
  onClose,
  tipo,
  onAplicar,
  isProcesando = false,
}: ModalCargarJsonProps) {
  const [jsonText, setJsonText] = useState("");
  const [errorParse, setErrorParse] = useState<string | null>(null);
  const [isEjecutando, setIsEjecutando] = useState(false);

  // Análisis en tiempo real del enlace de Google Maps para feedback visual inmediato
  const analisisGoogleMaps = (() => {
    if (!jsonText.trim()) return null;
    try {
      const parsed = JSON.parse(jsonText.trim());
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
      const url =
        parsed.googleMapsUrl ||
        parsed.google_maps_url ||
        parsed.mapsUrl ||
        parsed.maps_url ||
        parsed.googleMaps;
      if (!url || typeof url !== "string") {
        return { estado: "ausente" as const };
      }
      const reviewUrl = extraerGoogleReviewUrl(url.trim());
      if (reviewUrl) {
        return { estado: "valido" as const, url: url.trim(), reviewUrl };
      }
      return { estado: "incompleto" as const, url: url.trim() };
    } catch {
      return null;
    }
  })();

  if (!isOpen) return null;

  const handleCargarEjemplo = () => {
    const ejemplo =
      tipo === "hospedaje"
        ? EJEMPLO_JSON_HOSPEDAJE
        : tipo === "servicio"
        ? EJEMPLO_JSON_SERVICIO
        : EJEMPLO_JSON_EVENTO;
    setJsonText(JSON.stringify(ejemplo, null, 2));
    setErrorParse(null);
  };

  const handleAplicar = async () => {
    setErrorParse(null);
    if (!jsonText.trim()) {
      setErrorParse("Por favor pega un JSON estructurado antes de continuar.");
      return;
    }

    try {
      const parsed = JSON.parse(jsonText.trim());
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        throw new Error("El JSON debe ser un objeto válido {...}");
      }

      setIsEjecutando(true);

      // 1. Extraer TODAS las URLs de fotos que vengan en el JSON
      const todasLasFotos: string[] = [];
      if (parsed.imagenPortadaUrl && typeof parsed.imagenPortadaUrl === "string") {
        todasLasFotos.push(parsed.imagenPortadaUrl.trim());
      }
      if (parsed.imagen_url && typeof parsed.imagen_url === "string") {
        todasLasFotos.push(parsed.imagen_url.trim());
      }
      if (parsed.foto && typeof parsed.foto === "string") {
        todasLasFotos.push(parsed.foto.trim());
      }
      if (Array.isArray(parsed.galeriaFotos)) {
        parsed.galeriaFotos.forEach((f: any) => {
          if (typeof f === "string" && f.trim()) todasLasFotos.push(f.trim());
        });
      }
      if (Array.isArray(parsed.fotos)) {
        parsed.fotos.forEach((f: any) => {
          if (typeof f === "string" && f.trim()) todasLasFotos.push(f.trim());
        });
      }
      if (Array.isArray(parsed.habitaciones)) {
        parsed.habitaciones.forEach((hab: any) => {
          if (Array.isArray(hab.fotos)) {
            hab.fotos.forEach((f: any) => {
              if (typeof f === "string" && f.trim()) todasLasFotos.push(f.trim());
            });
          }
        });
      }

      // 2. Identificar URLs externas (http/https y que no sean de Supabase Storage)
      const externas = Array.from(new Set(todasLasFotos)).filter(
        (u) =>
          (u.startsWith("http://") || u.startsWith("https://")) &&
          !u.includes("supabase.co") &&
          !u.startsWith("blob:")
      );

      // 3. Procesar lote con procesarUrlsFotosAction para subirlas a Supabase Storage
      let fallidasCount = 0;
      if (externas.length > 0) {
        try {
          const res = await procesarUrlsFotosAction(externas);
          const mapeo = res.mapeo || {};
          const fallidasList = res.fallidas || [];
          fallidasCount = fallidasList.length;

          const resolverUrl = (url: string): string | null => {
            if (!url) return null;
            if (url.includes("supabase.co")) return url;
            const limpia = url.split("?")[0].trim();
            if (mapeo[url]) return mapeo[url];
            if (mapeo[limpia]) return mapeo[limpia];
            // Si la URL externa no pudo descargarse por bloqueo o error, descartarla
            return null;
          };

          // Reemplazar portada
          if (parsed.imagenPortadaUrl) {
            parsed.imagenPortadaUrl = resolverUrl(parsed.imagenPortadaUrl) || "";
          }
          if (parsed.imagen_url) {
            parsed.imagen_url = resolverUrl(parsed.imagen_url) || "";
          }
          if (parsed.foto) {
            parsed.foto = resolverUrl(parsed.foto) || "";
          }

          // Reemplazar galerías descartando URLs bloqueadas
          if (Array.isArray(parsed.galeriaFotos)) {
            parsed.galeriaFotos = parsed.galeriaFotos
              .map((f: any) => (typeof f === "string" ? resolverUrl(f) : f))
              .filter(Boolean);
          }
          if (Array.isArray(parsed.fotos)) {
            parsed.fotos = parsed.fotos
              .map((f: any) => (typeof f === "string" ? resolverUrl(f) : f))
              .filter(Boolean);
          }

          // Reemplazar fotos de cada habitación descartando las bloqueadas
          if (Array.isArray(parsed.habitaciones)) {
            parsed.habitaciones = parsed.habitaciones.map((hab: any) => ({
              ...hab,
              fotos: Array.isArray(hab.fotos)
                ? hab.fotos
                    .map((f: any) => (typeof f === "string" ? resolverUrl(f) : f))
                    .filter(Boolean)
                : [],
            }));
          }

          // Si la portada quedó vacía y hay fotos válidas en alguna habitación, asignar la primera
          if (!parsed.imagenPortadaUrl && Array.isArray(parsed.habitaciones)) {
            for (const hab of parsed.habitaciones) {
              if (Array.isArray(hab.fotos) && hab.fotos.length > 0 && hab.fotos[0]) {
                parsed.imagenPortadaUrl = hab.fotos[0];
                break;
              }
            }
          }

          parsed.__fotosFallidasCount = fallidasCount;
        } catch (errFoto) {
          console.warn("Advertencia procesando fotos externas del JSON en modal:", errFoto);
        }
      }

      // 4. Inyectar datos en el formulario con las URLs definitivas de Supabase
      await onAplicar(parsed);
      onClose();
    } catch (err: any) {
      setErrorParse(err.message || "Error al parsear el JSON. Verifica comas y comillas.");
    } finally {
      setIsEjecutando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-stone-200 flex flex-col max-h-[90vh]">
        {/* Overlay de procesamiento y subida de fotos a Supabase Storage */}
        {(isEjecutando || isProcesando) && (
          <div className="absolute inset-0 z-30 bg-white/95 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center space-y-4 animate-in fade-in duration-200">
            <div className="w-16 h-16 rounded-2xl bg-forest/10 flex items-center justify-center text-forest">
              <svg className="animate-spin h-9 w-9 text-forest" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <div className="space-y-2 max-w-md">
              <h4 className="font-serif text-lg font-bold text-forest">
                Optimizando y subiendo fotos a Supabase Storage...
              </h4>
              <p className="text-xs text-stone-600 leading-relaxed">
                Descargando imágenes server-side, convirtiendo a WebP ultraliviano y alojando en PaDónde para eliminar bloqueos de CORS y hotlinking.
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-3.5 py-1.5 rounded-full border border-emerald-200">
              <span className="animate-pulse">⚡</span>
              <span>Cero fricción: tus habitaciones quedarán con fotos listas</span>
            </div>
          </div>
        )}

        {/* Cabecera */}
        <div className="p-4 sm:p-5 bg-stone-50/80 border-b border-stone-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">📥</span>
            <div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-forest">
                {tipo === "hospedaje"
                  ? "Cargar Hospedaje desde JSON"
                  : tipo === "servicio"
                  ? "Cargar Servicio Esencial desde JSON"
                  : "Cargar Evento desde JSON"}
              </h3>
              <p className="text-stone text-[11px] sm:text-xs">
                {tipo === "hospedaje"
                  ? "Pega la estructura JSON del hospedaje y sus habitaciones para rellenar el formulario."
                  : tipo === "servicio"
                  ? "Pega la estructura JSON del servicio esencial (datos, etiquetas y fotos) para rellenar el formulario."
                  : "Pega la estructura JSON del evento (fechas, datos y fotos) para rellenar el formulario."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isEjecutando || isProcesando}
            className="w-8 h-8 rounded-full bg-stone-200/60 hover:bg-stone-200 text-stone hover:text-forest flex items-center justify-center text-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {/* Cuerpo */}
        <div className="p-4 sm:p-5 space-y-3 overflow-y-auto flex-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-xs font-semibold text-forest flex items-center gap-1.5">
              <span>Pegar JSON Estructurado:</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCargarEjemplo}
                className="text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
              >
                📋 Cargar Ejemplo Válido
              </button>
              {jsonText && (
                <button
                  type="button"
                  onClick={() => {
                    setJsonText("");
                    setErrorParse(null);
                  }}
                  className="text-[11px] text-stone hover:text-red-600 underline cursor-pointer"
                >
                  Limpiar
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={12}
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              if (errorParse) setErrorParse(null);
            }}
            placeholder={`{\n  "nombreNegocio": "...",\n  "whatsapp": "...",\n  "titulo": "...",\n  "googleMapsUrl": "https://maps.google.com/...",\n  "googleRating": 4.9,\n  "googleReviewsCount": 120,\n  ${
              tipo === "hospedaje" ? '"habitaciones": [...]' : '"categoria": "..."'
            }\n}`}
            className="w-full bg-stone-50 border border-stone-200 rounded-2xl p-3 text-xs font-mono text-stone-800 focus:outline-none focus:border-forest focus:bg-white resize-y leading-relaxed"
            disabled={isEjecutando || isProcesando}
          />

          {errorParse && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2 animate-in fade-in">
              <span className="text-base shrink-0">⚠️</span>
              <span>{errorParse}</span>
            </div>
          )}

          {/* Validación en tiempo real del enlace de Google Maps */}
          {analisisGoogleMaps && (
            <div className="animate-in fade-in duration-150">
              {analisisGoogleMaps.estado === "valido" ? (
                <div className="p-3 bg-emerald-50 border border-emerald-200/90 rounded-2xl text-xs flex items-start gap-2.5">
                  <span className="text-base shrink-0 mt-0.5">⭐</span>
                  <div className="space-y-1 text-emerald-950">
                    <div className="font-bold flex items-center gap-1.5 flex-wrap">
                      <span>Enlace de Google Maps verificado con éxito</span>
                      <span className="bg-emerald-200 text-emerald-900 text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold">
                        Ficha & Estrellas OK
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-900 leading-relaxed">
                      Detectó el identificador único de la ficha. Al aplicar este JSON, el mapa se abrirá correctamente y los turistas podrán calificar con 5 estrellas con un solo toque.
                    </p>
                  </div>
                </div>
              ) : analisisGoogleMaps.estado === "incompleto" ? (
                <div className="p-3 bg-amber-50 border border-amber-200/90 rounded-2xl text-xs flex items-start gap-2.5">
                  <span className="text-base shrink-0 mt-0.5">⚠️</span>
                  <div className="space-y-1.5 text-amber-950">
                    <div className="font-bold">
                      Atención: El enlace de Google Maps parece genérico o sin identificador de ficha
                    </div>
                    <p className="text-[11px] text-amber-900 leading-relaxed">
                      Para que el mapa y el botón de estrellas de opiniones funcionen de forma óptima:
                    </p>
                    <div className="text-[11px] bg-amber-100/80 p-2 rounded-xl font-mono text-amber-950 break-all leading-normal">
                      Copia la URL completa del navegador: <code>https://www.google.com/maps/place/NombreNegocio/@...</code> (o la que incluye <code>?cid=...</code>)
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* Banner explicativo del prefill y Google Maps */}
          <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-[11px] text-stone-700 leading-relaxed space-y-2">
            <div className="flex items-start gap-2">
              <span className="text-sm shrink-0 mt-0.5">💡</span>
              <div>
                <strong>Pre-población segura en memoria:</strong> El formulario se completará con los campos recibidos sin guardar en base de datos hasta que hagas clic en Publicar.
              </div>
            </div>
            <div className="flex items-start gap-2 pt-2 border-t border-stone-200/70">
              <span className="text-sm shrink-0 mt-0.5">📍</span>
              <div>
                <strong>¿Qué enlace de Google Maps debe ir aquí?</strong> Abre el negocio en Google Maps desde el navegador web y copia la URL completa de la barra de direcciones (debe contener <code>/maps/place/</code> o <code>?cid=</code>). Nuestro sistema identificará la ficha automáticamente para activar el mapa y el botón directo de reseñas con 5 estrellas.
              </div>
            </div>
          </div>
        </div>

        {/* Pie de Acciones */}
        <div className="p-4 sm:p-5 bg-stone-50/80 border-t border-stone-200 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isEjecutando || isProcesando}
            className="px-4 py-2 border border-stone-300 text-stone-700 hover:bg-stone-100 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleAplicar}
            disabled={isEjecutando || isProcesando || !jsonText.trim()}
            className="px-5 py-2.5 bg-forest hover:bg-forest-dark text-cream rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
          >
            {isEjecutando || isProcesando ? (
              <>
                <svg className="animate-spin h-3.5 w-3.5 text-cream" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Procesando fotos y pre-llenando...</span>
              </>
            ) : (
              <>
                <span>📥</span>
                <span>Pre-llenar Formulario</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
