"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { CategoriaServicioEsencial, ServicioEsencial } from "@/lib/types";
import { normalizarTextoBusqueda } from "@/lib/utils/text";
import { ModalEditarEsencial } from "./ModalEditarEsencial";
import { ModalNotificarAlianza } from "./ModalNotificarAlianza";
import { ModalCargarJson } from "../ModalCargarJson";
import { ModalAficheImprimible } from "@/components/admin/ModalAficheImprimible";
import {
  toggleActivoServicioEsencialAction,
  toggleBotonWhatsappServicioEsencialAction,
  eliminarServicioEsencialAction,
} from "../actions";

interface AdminEsencialesListProps {
  serviciosIniciales: ServicioEsencial[];
  zonas: Array<{ id: string; nombre: string; slug: string }>;
}

const CATEGORIA_ICONS: Record<string, string> = {
  efectivo: "🏧",
  transporte: "🛵",
  salud: "💊",
  comercio: "🛍️",
  general: "ℹ️",
};

export function AdminEsencialesList({
  serviciosIniciales,
  zonas,
}: AdminEsencialesListProps) {
  const router = useRouter();

  // Resuelve el slug de la zona a partir del zona_id (UUID real de Supabase o id legado "zona-xxx")
  const slugDeZona = (zonaId?: string | null): string => {
    const encontrada = zonas.find((z) => z.id === zonaId);
    if (encontrada) return encontrada.slug;
    if (zonaId?.startsWith("zona-")) return zonaId.replace("zona-", "");
    return "minca";
  };
  const [servicios, setServicios] =
    useState<ServicioEsencial[]>(serviciosIniciales);
  const [servicioEditando, setServicioEditando] =
    useState<ServicioEsencial | null>(null);
  const [servicioNotificando, setServicioNotificando] =
    useState<ServicioEsencial | null>(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalJsonAbierto, setModalJsonAbierto] = useState(false);
  const [prefillJson, setPrefillJson] = useState<any>(null);
  const [qrFichaData, setQrFichaData] = useState<{
    nombre: string;
    slugNegocio: string;
    url: string;
  } | null>(null);
  const [filtroCategoria, setFiltroCategoria] = useState<string>("todas");
  const [filtroZona, setFiltroZona] = useState<string>("todas");
  const [criterioOrden, setCriterioOrden] = useState<
    "recientes" | "antiguos" | "prioridad" | "nombre"
  >("recientes");
  const [busqueda, setBusqueda] = useState<string>("");
  const [enlaceCopiadoId, setEnlaceCopiadoId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCopiarEnlaceFicha = async (servicio: ServicioEsencial) => {
    const zonaSlug =
      slugDeZona(servicio.zona_id);
    const url = `https://padonde.lat/es/${zonaSlug}?tab=servicios#servicio-${servicio.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setEnlaceCopiadoId(servicio.id);
      setTimeout(() => setEnlaceCopiadoId(null), 2000);
    } catch {
      prompt("Copia el enlace de esta ficha:", url);
    }
  };

  const handleToggleActivo = (servicio: ServicioEsencial) => {
    const nuevoEstado = !servicio.activo;

    // Optimistic UI update
    setServicios((prev) =>
      prev.map((s) => (s.id === servicio.id ? { ...s, activo: nuevoEstado } : s))
    );

    startTransition(async () => {
      const zonaSlug =
        slugDeZona(servicio.zona_id);
      const res = await toggleActivoServicioEsencialAction(
        servicio.id,
        nuevoEstado,
        zonaSlug
      );
      if (!res.success) {
        // Revertir si falla
        setServicios((prev) =>
          prev.map((s) =>
            s.id === servicio.id ? { ...s, activo: !nuevoEstado } : s
          )
        );
        alert("No se pudo actualizar el estado: " + res.error);
      }
    });
  };

  const handleToggleWhatsapp = (servicio: ServicioEsencial) => {
    const nuevoEstado = !(servicio.boton_whatsapp_activo !== false);

    // Optimistic UI update
    setServicios((prev) =>
      prev.map((s) =>
        s.id === servicio.id
          ? { ...s, boton_whatsapp_activo: nuevoEstado }
          : s
      )
    );

    startTransition(async () => {
      const zonaSlug =
        slugDeZona(servicio.zona_id);
      const res = await toggleBotonWhatsappServicioEsencialAction(
        servicio.id,
        nuevoEstado,
        zonaSlug
      );
      if (!res.success) {
        // Revertir si falla
        setServicios((prev) =>
          prev.map((s) =>
            s.id === servicio.id
              ? { ...s, boton_whatsapp_activo: !nuevoEstado }
              : s
          )
        );
        alert("No se pudo actualizar la visibilidad de WhatsApp: " + res.error);
      }
    });
  };

  const handleEliminar = (servicio: ServicioEsencial) => {
    const confirmar = confirm(
      `¿Estás seguro de que deseas eliminar permanentemente a "${servicio.nombre_comercial}"?`
    );
    if (!confirmar) return;

    // Optimistic UI update
    setServicios((prev) => prev.filter((s) => s.id !== servicio.id));

    startTransition(async () => {
      const zonaSlug =
        slugDeZona(servicio.zona_id);
      const res = await eliminarServicioEsencialAction(servicio.id, zonaSlug);
      if (!res.success) {
        // Revertir
        setServicios((prev) => [...prev, servicio]);
        alert("No se pudo eliminar el servicio: " + res.error);
      } else {
        router.refresh();
      }
    });
  };

  const serviciosFiltrados = servicios
    .filter((s) => {
      const pasaCat =
        filtroCategoria === "todas" || s.categoria === filtroCategoria;
      const pasaZona =
        filtroZona === "todas" ||
        slugDeZona(s.zona_id) === filtroZona;
      const q = normalizarTextoBusqueda(busqueda);
      const pasaBusqueda =
        !q ||
        normalizarTextoBusqueda(s.nombre_comercial).includes(q) ||
        normalizarTextoBusqueda(s.subtitulo).includes(q) ||
        normalizarTextoBusqueda(s.whatsapp).includes(q) ||
        normalizarTextoBusqueda(s.direccion_referencia).includes(q);
      return pasaCat && pasaZona && pasaBusqueda;
    })
    .sort((a, b) => {
      if (criterioOrden === "nombre") {
        return a.nombre_comercial.localeCompare(b.nombre_comercial, "es", {
          sensitivity: "base",
        });
      }
      if (criterioOrden === "prioridad") {
        return (a.orden_prioridad || 0) - (b.orden_prioridad || 0);
      }
      if (criterioOrden === "antiguos") {
        const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return tA - tB;
      }
      // "recientes" (por defecto): de la más reciente a la más antigua
      const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return tB - tA;
    });

  return (
    <div className="space-y-6">
      {/* Barra de Filtros, Búsqueda, Ordenación y Botón de Crear */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white/70 p-3 sm:p-4 rounded-2xl border border-stone-light/70 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Filtro Zona */}
          <select
            value={filtroZona}
            onChange={(e) => setFiltroZona(e.target.value)}
            className="p-2 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs font-medium outline-none cursor-pointer"
          >
            <option value="todas">📍 Todas las Zonas</option>
            {zonas.map((z) => (
              <option key={z.id} value={z.slug}>
                {z.nombre}
              </option>
            ))}
          </select>

          {/* Filtro Categoría */}
          <select
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
            className="p-2 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs font-medium outline-none cursor-pointer"
          >
            <option value="todas">✨ Todas las Categorías</option>
            <option value="efectivo">🏧 Efectivo & Divisas</option>
            <option value="transporte">🛵 Transporte & Motos</option>
            <option value="salud">💊 Farmacia & Salud</option>
            <option value="comercio">🛍️ Tiendas & Souvenirs</option>
            <option value="general">ℹ️ General</option>
          </select>

          {/* Selector de Orden (Por defecto: Más recientes primero) */}
          <div className="relative">
            <select
              value={criterioOrden}
              onChange={(e) => setCriterioOrden(e.target.value as any)}
              className="p-2 pr-7 rounded-xl border border-stone-light bg-stone-light/10 text-forest text-xs font-medium outline-none cursor-pointer appearance-none"
              title="Criterio de ordenación"
            >
              <option value="recientes">⚡ Más recientes primero</option>
              <option value="antiguos">🗓️ Más antiguos primero</option>
              <option value="prioridad">🔢 Por orden de prioridad</option>
              <option value="nombre">🔤 Nombre (A-Z)</option>
            </select>
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[10px] text-stone">
              ▼
            </span>
          </div>

          {/* Buscador Rápido */}
          <div className="relative">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar servicio..."
              className="px-3 py-2 text-xs bg-white/90 rounded-xl border border-stone-light text-forest placeholder:text-stone/60 outline-none focus:ring-1 focus:ring-forest w-36 sm:w-48"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone hover:text-forest text-xs cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setModalJsonAbierto(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300/80 font-sans text-xs font-semibold shadow-2xs active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>📥</span>
            <span>Cargar desde JSON</span>
          </button>
          <button
            onClick={() => {
              setServicioEditando(null);
              setPrefillJson(null);
              setModalAbierto(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-forest hover:bg-forest/90 text-cream font-sans text-xs font-semibold shadow-xs active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>＋</span>
            <span>Nuevo Aliado Fijo</span>
          </button>
        </div>
      </div>

      {/* Lista de Servicios Esenciales */}
      {serviciosFiltrados.length === 0 ? (
        <div className="text-center py-12 px-4 rounded-3xl bg-white/50 border border-stone-light/60 text-stone">
          <p className="text-3xl mb-2">💡</p>
          <p className="font-serif text-lg text-forest font-semibold">
            No hay servicios esenciales en esta selección
          </p>
          <p className="font-sans text-xs text-stone mt-1">
            Usa el botón superior para agregar un nuevo aliado fijo (ej. Embassy Bank).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {serviciosFiltrados.map((s) => {
            const icon = CATEGORIA_ICONS[s.categoria] || "📍";
            const cleanPhone = s.whatsapp.replace(/\D/g, "");
            const waUrl = `https://wa.me/${cleanPhone}`;

            return (
              <div
                key={s.id}
                className={[
                  "p-4 sm:p-5 rounded-3xl border bg-white shadow-2xs flex flex-col justify-between transition-all",
                  s.activo
                    ? "border-stone-light/80 hover:border-forest/40"
                    : "border-stone-light/40 opacity-60 bg-stone-light/10",
                ].join(" ")}
              >
                <div>
                  {/* Fila Superior: Categoría, Prioridad, Fecha y Estado */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-lg">{icon}</span>
                      <span className="font-sans text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-forest/8 text-forest">
                        {s.categoria}
                      </span>
                      <span className="font-sans text-[10px] text-stone font-mono px-1.5 py-0.5 rounded-md bg-stone-light/30">
                        #{s.orden_prioridad}
                      </span>
                      {s.created_at && (
                        <span
                          className="font-sans text-[10px] text-stone font-mono px-1.5 py-0.5 rounded-md bg-stone-light/30"
                          title={`Fecha de registro: ${new Date(s.created_at).toLocaleDateString("es-CO")}`}
                        >
                          📅 {new Date(s.created_at).toLocaleDateString("es-CO", { day: "numeric", month: "short" })}
                        </span>
                      )}
                      {s.destacado_patrocinado && (
                        <span className="font-sans text-[10px] font-semibold px-2 py-0.5 rounded-full bg-terra/10 text-terra border border-terra/20">
                          ★ Patrocinado
                        </span>
                      )}
                      {(s.imagen_lugar_url || s.metadata_comercial?.imagenes?.length) && (
                        <span className="font-sans text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          📷 Foto
                        </span>
                      )}
                      {s.metadata_comercial?.video_url && (
                        <span className="font-sans text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                          🎬 Reel
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* Toggle Botón WhatsApp Público */}
                      <button
                        onClick={() => handleToggleWhatsapp(s)}
                        disabled={isPending}
                        className={[
                          "px-2 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer border",
                          s.boton_whatsapp_activo !== false
                            ? "bg-forest/10 border-forest/30 text-forest hover:bg-forest/20"
                            : "bg-stone-light/40 border-stone-light/70 text-stone hover:bg-stone-light",
                        ].join(" ")}
                        title="Haz clic para activar o desactivar el botón de WhatsApp público (Membresía / Conversión)"
                      >
                        {s.boton_whatsapp_activo !== false ? "💬 WA ON" : "🚫 WA OFF"}
                      </button>

                      {/* Toggle Activo / Inactivo */}
                      <button
                        onClick={() => handleToggleActivo(s)}
                        disabled={isPending}
                        className={[
                          "px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer",
                          s.activo
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-stone-light/60 text-stone hover:bg-stone-light",
                        ].join(" ")}
                        title="Haz clic para activar o desactivar del feed público"
                      >
                        {s.activo ? "🟢 Visible" : "⚪ Oculto"}
                      </button>
                    </div>
                  </div>

                  {/* Nombre y Subtítulo */}
                  <h3 className="font-serif text-lg font-bold text-forest leading-tight">
                    {s.nombre_comercial}
                  </h3>
                  <p className="font-sans text-xs text-stone mt-1 leading-snug line-clamp-2">
                    {s.subtitulo}
                  </p>

                  {/* Horario y Dirección */}
                  <div className="mt-3 space-y-1 text-[11px] text-stone font-sans">
                    <p className="flex items-center gap-1.5">
                      <span>⏰</span>
                      <span>{s.horario_apertura}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <span>📍</span>
                      <span className="truncate">{s.direccion_referencia}</span>
                    </p>
                  </div>

                  {/* Modelo de Acuerdo / Barter */}
                  <div className="mt-3 pt-2.5 border-t border-stone-light/50 flex items-center justify-between text-[11px] font-sans">
                    <span className="text-stone">Acuerdo comercial:</span>
                    <span className="font-medium text-forest">
                      {s.tipo_acuerdo === "canje_afiche" && "🤝 Canje Afiche / Talker QR"}
                      {s.tipo_acuerdo === "pago_mensual" && "💎 Pago Mensual Pauta"}
                      {s.tipo_acuerdo === "cortesia" && "🎁 Cortesía / Alianza"}
                      {!s.tipo_acuerdo && "🤝 Canje Afiche QR"}
                    </span>
                  </div>

                  {/* Tags */}
                  {s.servicios_tags && s.servicios_tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2.5">
                      {s.servicios_tags.map((t, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-stone-light/30 text-forest font-medium"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Acciones de Tarjeta */}
                <div className="mt-4 pt-3 border-t border-stone-light/60 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs flex items-center gap-1 font-sans"
                      title="Abrir chat en WhatsApp"
                    >
                      <span>💬</span>
                      <span className="text-[11px] font-medium">WhatsApp</span>
                    </a>

                    {s.google_maps_url && (
                      <a
                        href={s.google_maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg bg-stone-light/40 hover:bg-stone-light text-forest text-xs flex items-center gap-1 font-sans"
                        title="Ver en Google Maps"
                      >
                        <span>🗺️</span>
                        <span className="text-[11px] font-medium">Maps</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopiarEnlaceFicha(s)}
                      className="p-1.5 rounded-lg bg-stone-light/40 hover:bg-stone-light text-forest text-xs flex items-center gap-1 font-sans cursor-pointer active:scale-95 transition-all"
                      title="Copiar enlace directo a la ficha en PaDónde"
                    >
                      <span>{enlaceCopiadoId === s.id ? "✅" : "🔗"}</span>
                      <span className="text-[11px] font-medium">
                        {enlaceCopiadoId === s.id ? "Copiado" : "Link"}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        const zonaSlug = slugDeZona(s.zona_id);
                        const slugNegocio =
                          (s.nombre_comercial || "servicio")
                            .toLowerCase()
                            .normalize("NFD")
                            .replace(/[\u0300-\u036f]/g, "")
                            .replace(/[^a-z0-9]+/g, "_")
                            .replace(/^_+|_+$/g, "") || "servicio";
                        setQrFichaData({
                          nombre: s.nombre_comercial,
                          slugNegocio,
                          url: `https://padonde.lat/es/${zonaSlug}?tab=servicios&utm_source=aliado&utm_medium=qr_${slugNegocio}#servicio-${s.id}`,
                        });
                      }}
                      className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-sans font-semibold rounded-xl transition-all flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95"
                      title="Generar código QR directo a la ficha de este servicio (PNG 800×800)"
                    >
                      <span>🔲</span>
                      <span>QR Ficha</span>
                    </button>

                    <button
                      onClick={() => setServicioNotificando(s)}
                      className="px-2.5 py-1.5 rounded-xl border border-terra/30 bg-terra/5 hover:bg-terra/10 text-terra font-sans text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 shadow-2xs active:scale-95"
                      title="Enviar mensaje de confirmación de alianza con enlace de PaDónde por WhatsApp"
                    >
                      <span>📲</span>
                      <span>Notificar</span>
                    </button>

                    <button
                      onClick={() => {
                        setServicioEditando(s);
                        setModalAbierto(true);
                      }}
                      className="px-3 py-1.5 rounded-xl border border-stone-light bg-stone-light/20 hover:bg-stone-light text-forest font-sans text-xs font-semibold transition-all cursor-pointer"
                    >
                      ✏️ Editar
                    </button>

                    <button
                      onClick={() => handleEliminar(s)}
                      disabled={isPending}
                      className="p-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 font-sans text-xs transition-all cursor-pointer"
                      title="Eliminar este servicio esencial"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal para Editar o Crear */}
      {modalAbierto && (
        <ModalEditarEsencial
          key={servicioEditando?.id || "nuevo"}
          servicio={servicioEditando}
          isOpen={modalAbierto}
          prefillJson={servicioEditando ? null : prefillJson}
          onClose={() => {
            setModalAbierto(false);
            setServicioEditando(null);
            setPrefillJson(null);
          }}
          onSaved={(servicioGuardado) => {
            setServicios((prev) => {
              const existe = prev.some((s) => s.id === servicioGuardado.id);
              if (existe) {
                return prev.map((s) =>
                  s.id === servicioGuardado.id ? servicioGuardado : s
                );
              }
              return [servicioGuardado, ...prev];
            });
            router.refresh();
          }}
          zonas={zonas}
        />
      )}

      {/* Modal para Notificar Alianza por WhatsApp */}
      <ModalNotificarAlianza
        servicio={servicioNotificando}
        isOpen={servicioNotificando !== null}
        onClose={() => setServicioNotificando(null)}
        zonaNombre={
          zonas.find((z) => z.slug === slugDeZona(servicioNotificando?.zona_id))?.nombre || "Minca"
        }
      />
      <ModalCargarJson
        isOpen={modalJsonAbierto}
        onClose={() => setModalJsonAbierto(false)}
        tipo="servicio"
        onAplicar={(parsed) => {
          setServicioEditando(null);
          setPrefillJson(parsed);
          setModalAbierto(true);
        }}
      />

      {/* Modal QR Ficha Directa (PNG 800x800 + Copiar Enlace) */}
      {qrFichaData && (
        <ModalAficheImprimible
          isOpen={true}
          onClose={() => setQrFichaData(null)}
          puntoNombre={qrFichaData.nombre}
          urlDestino={qrFichaData.url}
          srcParam={qrFichaData.slugNegocio}
          qrImageUrl={`https://api.qrserver.com/v1/create-qr-code/?size=800x800&margin=10&data=${encodeURIComponent(
            qrFichaData.url
          )}`}
        />
      )}
    </div>
  );
}
