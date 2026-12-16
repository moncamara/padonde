"use client";

import { useState, useTransition, useMemo } from "react";
import { useRouter } from "@/i18n/routing";
import { formatFecha, formatearFechaCortaDeterminista, normalizarTextoBusqueda } from "@/lib/utils";
import {
  actualizarPlanNegocioAction,
  toggleActivoAliadoAction,
  eliminarAliadoAdminAction,
  guardarEstrategiaOrdenPublicoAliadosAction,
  actualizarPosicionManualAliadoAction,
} from "../actions";
import { ModalEditarAliado } from "./ModalEditarAliado";
import { ModalEventosAliado } from "./ModalEventosAliado";
import { ModalDifusionWhatsApp } from "./ModalDifusionWhatsApp";
import { ModalFichaJsonAliado } from "./ModalFichaJsonAliado";
import { ModalRegistrarPago } from "../cobros/ModalRegistrarPago";
import { getHoyColombia } from "../cobros/cobrosUtils";
import { ModalAficheImprimible } from "@/components/admin/ModalAficheImprimible";
import { toggleArmadorRutasVisibleAction, toggleQrDisenadoAliadoAction } from "./actions";
import {
  obtenerMetricasGA4Aliado,
  calcularPeriodoReporteAliado,
  type MetricaHistoricaAliado,
} from "@/lib/constants/vistasAnalyticsHistoricas";
import { cleanPhoneNumber, buildWhatsAppUrl, copyToClipboard, formatVisualPhone } from "@/lib/whatsapp/url";
import {
  generarMensajeCobro,
  generarMensajeReporteRendimiento,
  generarMensajeReporteDetallado,
} from "@/lib/whatsapp/templates";
import type { PlanNegocio, FilaCobroCalculada } from "@/lib/types";

export interface EventoAliadoItem {
  id: string;
  slug?: string | null;
  titulo: string;
  tipo: string;
  categorias?: string[] | null;
  precio: number | null;
  precio_moneda: string;
  fecha_inicio: string;
  fecha_fin?: string | null;
  activo: boolean;
  destacado: boolean;
  imagen_url?: string | null;
  video_url?: string | null;
  metadata_hospedaje?: Record<string, any> | null;
  descripcion?: string | null;
  zona_id?: string | null;
  zonaSlug?: string | null;
}

export interface AliadoItem {
  id: string;
  nombre: string;
  descripcion?: string | null;
  categoria: string;
  whatsapp: string;
  instagram?: string | null;
  plan: PlanNegocio;
  plan_expira_en?: string | null;
  activo: boolean;
  qr_disenado?: boolean;
  estadoPagoReal?: string | null;
  fechaUltimoPago?: string | null;
  cobroInfo?: FilaCobroCalculada | null;
  created_at: string;
  totalEventos: number;
  eventosActivos: number;
  totalClics?: number;
  clics7Dias?: number;
  zona_id?: string;
  zonaSlug?: string;
  zonaNombre?: string;
  google_rating?: number | null;
  google_total_reviews?: number | null;
  google_maps_url?: string | null;
  google_review_url?: string | null;
  eventos?: EventoAliadoItem[];
  ultimaActividad?: number;
  posicion_manual?: number;
}

type EstrategiaOrdenPublico =
  | "prioridad_aliados"
  | "rotacion_diaria"
  | "actividad_reciente"
  | "curaduria_manual";

interface AdminAliadosListProps {
  aliados: AliadoItem[];
  negociosList?: { id: string; nombre: string }[];
  locale: string;
  metricasDinamicas?: Record<string, MetricaHistoricaAliado> | null;
  fechaInicioGA4?: string | null;
  fechaCorteGA4?: string | null;
  estrategiaOrdenPublicoInicial?: EstrategiaOrdenPublico;
  posicionesManualesIniciales?: Record<string, number>;
  armadorRutasVisibleInicial?: boolean;
}

type FiltroPlan = "todos" | "al_dia" | "vencidos" | "pro_premium" | "por_vencer" | "gratis";
type CriterioOrden =
  | "recientes"
  | "nombre"
  | "vistas"
  | "antiguos"
  | "al_dia_primero"
  | "pagos_registrados";

export function AdminAliadosList({
  aliados,
  negociosList = [],
  locale,
  metricasDinamicas = null,
  fechaInicioGA4 = null,
  fechaCorteGA4 = "2026-10-27",
  estrategiaOrdenPublicoInicial = "prioridad_aliados",
  posicionesManualesIniciales = {},
  armadorRutasVisibleInicial = false,
}: AdminAliadosListProps) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<FiltroPlan>("todos");
  const [filtroZona, setFiltroZona] = useState<string>("todas");
  const [filtroCategoria, setFiltroCategoria] = useState<string>("todas");
  const [filtroQr, setFiltroQr] = useState<"todos" | "pendiente" | "disenado">("todos");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | "activos" | "inactivos">("todos");
  const [criterioOrden, setCriterioOrden] = useState<CriterioOrden>("recientes");
  const [busqueda, setBusqueda] = useState("");
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  // Estrategia de Ordenamiento Público en la App y Posiciones Manuales
  const [estrategiaPublica, setEstrategiaPublica] = useState<EstrategiaOrdenPublico>(
    estrategiaOrdenPublicoInicial
  );
  const [armadorVisible, setArmadorVisible] = useState<boolean>(
    armadorRutasVisibleInicial
  );
  const [guardandoArmador, setGuardandoArmador] = useState(false);

  const handleToggleArmadorVisible = async () => {
    if (guardandoArmador) return;
    const siguiente = !armadorVisible;
    setGuardandoArmador(true);
    setArmadorVisible(siguiente);
    const res = await toggleArmadorRutasVisibleAction(siguiente);
    setGuardandoArmador(false);
    if (!res.success) {
      setArmadorVisible(!siguiente);
      setErrorMsg(res.error || "No se pudo cambiar la visibilidad del Armador de Rutas.");
    }
  };
  const [posicionesManuales, setPosicionesManuales] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = { ...posicionesManualesIniciales };
    for (const a of aliados) {
      if (map[a.id] === undefined) {
        map[a.id] = typeof a.posicion_manual === "number" ? a.posicion_manual : 99;
      }
    }
    return map;
  });
  const [guardandoOrdenPublico, setGuardandoOrdenPublico] = useState(false);
  const [guardandoPosId, setGuardandoPosId] = useState<string | null>(null);
  const [avisoOrdenPublico, setAvisoOrdenPublico] = useState<string | null>(null);

  // Selección múltiple para mensajes masivos
  const [aliadosSeleccionados, setAliadosSeleccionados] = useState<Record<string, boolean>>({});
  const [modalMasivoAbierto, setModalMasivoAbierto] = useState(false);

  // Estado para ver eventos del aliado
  const [aliadoParaVerEventos, setAliadoParaVerEventos] = useState<AliadoItem | null>(null);

  // Estado para modal de edición completa de aliado
  const [aliadoParaEditar, setAliadoParaEditar] = useState<AliadoItem | null>(null);

  // Estado para modal de ficha JSON estandarizada
  const [aliadoParaJson, setAliadoParaJson] = useState<AliadoItem | null>(null);

  // Estado para registro rápido de pago desde la tarjeta
  const [aliadoParaPago, setAliadoParaPago] = useState<FilaCobroCalculada | null>(null);
  const [fechasPagoLocal, setFechasPagoLocal] = useState<Record<string, string>>({});
  const [avisoPagoToast, setAvisoPagoToast] = useState<string | null>(null);

  const formatearFechaPagoCorta = (ymd: string) => {
    const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    const partes = ymd.split("-");
    if (partes.length !== 3) return ymd;
    const [anio, mesStr, diaStr] = partes;
    const mesIdx = parseInt(mesStr, 10) - 1;
    const dia = parseInt(diaStr, 10);
    return `${dia} ${meses[mesIdx] || mesStr} ${anio}`;
  };

  // Estado para confirmación de eliminación de aliado
  const [aliadoAEliminar, setAliadoAEliminar] = useState<AliadoItem | null>(null);

  // Estado optimista de QR diseñado + modal QR Ficha en /admin/aliados
  const [qrDisenadoMap, setQrDisenadoMap] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    for (const a of aliados) m[a.id] = Boolean(a.qr_disenado);
    return m;
  });
  const [aliadoParaQr, setAliadoParaQr] = useState<AliadoItem | null>(null);
  const [eventoIdParaQr, setEventoIdParaQr] = useState<string>("");

  // Estado para modal / panel de edición de plan
  const [editandoNegocio, setEditandoNegocio] = useState<AliadoItem | null>(null);
  const [reporteNegocio, setReporteNegocio] = useState<AliadoItem | null>(null);
  const [nuevoPlan, setNuevoPlan] = useState<PlanNegocio>("pro");
  const [diasVigencia, setDiasVigencia] = useState<number>(30);
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Clasificación de vigencia
  function getEstadoExpiracion(aliado: AliadoItem) {
    if (!aliado.plan_expira_en) {
      if (aliado.plan === "gratis") return { tipo: "gratis", texto: "Plan Gratis", badge: "bg-stone-100 text-stone-700 border-stone-200" };
      return { tipo: "vigente", texto: "Sin fecha límite", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" };
    }

    const fechaExp = new Date(aliado.plan_expira_en);
    const ahora = new Date();
    const diffDias = Math.ceil((fechaExp.getTime() - ahora.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDias < 0) {
      return {
        tipo: "vencido",
        texto: `Vencido hace ${Math.abs(diffDias)}d`,
        badge: "bg-red-50 text-red-700 border-red-200",
      };
    }
    if (diffDias <= 5) {
      return {
        tipo: "por_vencer",
        texto: `Vence en ${diffDias === 0 ? "hoy" : `${diffDias}d`} (${formatFecha(aliado.plan_expira_en)})`,
        badge: "bg-amber-50 text-amber-800 border-amber-300",
      };
    }
    return {
      tipo: "vigente",
      texto: `Vigente hasta ${formatFecha(aliado.plan_expira_en)} (${diffDias}d)`,
      badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }

  // Filtrado de aliados
  const aliadosFiltrados = useMemo(() => {
    const res = aliados.filter((a) => {
      // 0. Filtro por Región / Zona
      if (filtroZona !== "todas" && (a.zonaSlug || "minca") !== filtroZona) {
        return false;
      }

      // 0.1 Filtro por Categoría / Rubro
      if (filtroCategoria !== "todas") {
        const cat = (a.categoria || "").toLowerCase();
        const nom = (a.nombre || "").toLowerCase();
        if (filtroCategoria === "restaurantes") {
          const matchRest =
            cat.includes("comida") ||
            cat.includes("restaurante") ||
            cat.includes("bar") ||
            cat.includes("café") ||
            cat.includes("cafe") ||
            cat.includes("gastronom") ||
            nom.includes("restaurante") ||
            nom.includes("bar") ||
            nom.includes("cafe");
          if (!matchRest) return false;
        } else if (filtroCategoria === "hospedajes") {
          const matchHosp =
            cat.includes("hospedaje") ||
            cat.includes("hostal") ||
            cat.includes("hotel") ||
            cat.includes("glamping") ||
            cat.includes("cabaña") ||
            cat.includes("finca") ||
            nom.includes("hostel") ||
            nom.includes("hostal") ||
            nom.includes("hotel") ||
            nom.includes("finca") ||
            nom.includes("glamping") ||
            nom.includes("cabaña");
          if (!matchHosp) return false;
        } else if (filtroCategoria === "tours") {
          const matchTour =
            cat.includes("tours") ||
            cat.includes("aventura") ||
            cat.includes("guia");
          if (!matchTour) return false;
        } else if (!cat.includes(filtroCategoria)) {
          return false;
        }
      }

      // 0.2 Filtro por Estado de Diseño QR
      const tieneQrDisenado = qrDisenadoMap[a.id] ?? Boolean(a.qr_disenado);
      if (filtroQr === "pendiente" && tieneQrDisenado) return false;
      if (filtroQr === "disenado" && !tieneQrDisenado) return false;

      // 0.3 Filtro por Estado Activo / Inactivo
      if (filtroEstado === "activos" && !a.activo) return false;
      if (filtroEstado === "inactivos" && a.activo) return false;

      // 1. Filtro por plan / estado de pago REAL (sincronizado con /admin/cobros → acuerdos_comerciales)
      const est = getEstadoExpiracion(a);
      const esAlDiaReal = a.estadoPagoReal === "al_dia";
      const esVencidoReal = a.estadoPagoReal
        ? a.estadoPagoReal === "vencido"
        : est.tipo === "vencido";
      if (filtro === "al_dia" && !esAlDiaReal) return false;
      if (filtro === "vencidos" && !esVencidoReal) return false;
      if (filtro === "pro_premium" && a.plan === "gratis") return false;
      if (filtro === "gratis" && a.plan !== "gratis") return false;
      if (
        filtro === "por_vencer" &&
        a.estadoPagoReal !== "por_vencer" &&
        a.estadoPagoReal !== "vencido" &&
        est.tipo !== "por_vencer" &&
        est.tipo !== "vencido"
      ) {
        return false;
      }

      // 2. Búsqueda por texto (insensible a tildes y diacríticos)
      const q = normalizarTextoBusqueda(busqueda);
      if (!q) return true;
      const matchNombre = normalizarTextoBusqueda(a.nombre).includes(q);
      const matchCategoria = normalizarTextoBusqueda(a.categoria).includes(q);
      const matchWa = normalizarTextoBusqueda(a.whatsapp).includes(q);
      return matchNombre || matchCategoria || matchWa;
    });

    // Ordenación: Más reciente al más antiguo (última fecha de creación o edición)
    const ahoraMs = Date.now();
    const getAlDiaRank = (item: AliadoItem) => {
      if (item.estadoPagoReal === "al_dia") return 0;
      const expiraMs = item.plan_expira_en ? new Date(item.plan_expira_en).getTime() : 0;
      if (!item.estadoPagoReal && item.plan !== "gratis" && expiraMs >= ahoraMs) return 0;
      if (item.estadoPagoReal === "por_vencer") return 1;
      if (item.estadoPagoReal === "en_cortesia") return 2;
      return 3;
    };

    const getPagosRank = (item: AliadoItem) => {
      const expiraMs = item.plan_expira_en ? new Date(item.plan_expira_en).getTime() : 0;
      const tieneVigenciaActiva = item.plan !== "gratis" && expiraMs >= ahoraMs;
      if (item.estadoPagoReal === "al_dia" || tieneVigenciaActiva) return 0;
      if (item.estadoPagoReal === "por_vencer" || item.estadoPagoReal === "en_cortesia") return 1;
      return 2;
    };

    return [...res].sort((a, b) => {
      if (criterioOrden === "al_dia_primero") {
        const rA = getAlDiaRank(a);
        const rB = getAlDiaRank(b);
        if (rA !== rB) return rA - rB;
        const tA = a.ultimaActividad ?? (a.created_at ? new Date(a.created_at).getTime() : 0);
        const tB = b.ultimaActividad ?? (b.created_at ? new Date(b.created_at).getTime() : 0);
        return tB - tA;
      }
      if (criterioOrden === "pagos_registrados") {
        const rA = getPagosRank(a);
        const rB = getPagosRank(b);
        if (rA !== rB) return rA - rB;
        const expA = a.plan_expira_en ? new Date(a.plan_expira_en).getTime() : 0;
        const expB = b.plan_expira_en ? new Date(b.plan_expira_en).getTime() : 0;
        if (expA !== expB) return expB - expA;
        const tA = a.ultimaActividad ?? (a.created_at ? new Date(a.created_at).getTime() : 0);
        const tB = b.ultimaActividad ?? (b.created_at ? new Date(b.created_at).getTime() : 0);
        return tB - tA;
      }
      if (criterioOrden === "nombre") {
        return a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
      }
      if (criterioOrden === "vistas") {
        const vA = obtenerMetricasGA4Aliado(a.nombre, metricasDinamicas).vistas;
        const vB = obtenerMetricasGA4Aliado(b.nombre, metricasDinamicas).vistas;
        return vB - vA;
      }
      if (criterioOrden === "antiguos") {
        const tA = a.ultimaActividad ?? (a.created_at ? new Date(a.created_at).getTime() : 0);
        const tB = b.ultimaActividad ?? (b.created_at ? new Date(b.created_at).getTime() : 0);
        return tA - tB;
      }
      // "recientes" (por defecto): del más reciente al más antiguo
      const tA = a.ultimaActividad ?? (a.created_at ? new Date(a.created_at).getTime() : 0);
      const tB = b.ultimaActividad ?? (b.created_at ? new Date(b.created_at).getTime() : 0);
      return tB - tA;
    });
  }, [aliados, filtro, busqueda, filtroZona, filtroCategoria, criterioOrden, metricasDinamicas]);

  // Aliados seleccionados para acciones masivas
  const idsSeleccionados = useMemo(() => {
    return Object.keys(aliadosSeleccionados).filter((id) => aliadosSeleccionados[id]);
  }, [aliadosSeleccionados]);

  const toggleSeleccionarTodosVisibles = () => {
    const todosVisibles =
      aliadosFiltrados.length > 0 &&
      aliadosFiltrados.every((a) => aliadosSeleccionados[a.id]);
    const nueva = { ...aliadosSeleccionados };
    for (const a of aliadosFiltrados) {
      nueva[a.id] = !todosVisibles;
    }
    setAliadosSeleccionados(nueva);
  };

  // Exportar directorio completo o filtrado a Excel (CSV con UTF-8 BOM)
  const handleExportarExcel = () => {
    const lista = aliadosFiltrados.length > 0 ? aliadosFiltrados : aliados;
    const headers = [
      "Nombre del Aliado",
      "Zona / Destino",
      "Categoría",
      "Teléfono / WhatsApp",
      "Link WhatsApp",
      "Instagram Handle",
      "Link Instagram",
      "Estado",
      "Plan",
      "Rating Google",
      "Total Reseñas",
      "Google Maps URL"
    ];

    const escapeCsv = (val: any) => {
      if (val === null || val === undefined) return "";
      const str = String(val).replace(/"/g, '""');
      if (str.includes(";") || str.includes("\n") || str.includes('"')) {
        return `"${str}"`;
      }
      return str;
    };

    const cleanInstagram = (ig?: string | null) => {
      if (!ig || !ig.trim()) return "";
      const clean = ig.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "");
      return clean ? `@${clean}` : "";
    };

    const rows = lista.map((a) => {
      const wa = cleanPhoneNumber(a.whatsapp);
      const waLink = wa ? `https://wa.me/${wa}` : "";
      const igHandle = cleanInstagram(a.instagram);
      const igLink = igHandle ? `https://instagram.com/${igHandle.replace(/^@/, "")}` : "";
      const destino =
        a.zonaNombre ||
        (a.zonaSlug === "mendihuaca"
          ? "Mendihuaca"
          : a.zonaSlug === "tayrona"
          ? "Tayrona"
          : a.zonaSlug === "taganga"
          ? "Taganga"
          : "Minca");
      const rating = a.google_rating != null ? String(a.google_rating).replace(".", ",") : "";

      return [
        escapeCsv(a.nombre),
        escapeCsv(destino),
        escapeCsv(a.categoria),
        escapeCsv(wa ? `+${wa}` : ""),
        escapeCsv(waLink),
        escapeCsv(igHandle),
        escapeCsv(igLink),
        escapeCsv(a.activo ? "Activo" : "Inactivo"),
        escapeCsv(a.plan || "gratis"),
        escapeCsv(rating),
        escapeCsv(a.google_total_reviews != null ? a.google_total_reviews : ""),
        escapeCsv(a.google_maps_url || "")
      ].join(";");
    });

    const csvContent = "\uFEFF" + [headers.join(";"), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `directorio_aliados_padonde_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Mensaje para cobrar o contactar por WhatsApp
  function generarEnlaceWhatsAppCobro(aliado: AliadoItem) {
    const cleanWa = cleanPhoneNumber(aliado.whatsapp);
    const est = getEstadoExpiracion(aliado);
    const destinoNombre =
      aliado.zonaNombre ||
      (aliado.zonaSlug === "mendihuaca"
        ? "Mendihuaca"
        : aliado.zonaSlug === "tayrona"
        ? "Tayrona"
        : aliado.zonaSlug === "taganga"
        ? "Taganga"
        : "Minca");

    const mensaje = generarMensajeCobro({
      nombre: aliado.nombre,
      plan: aliado.plan,
      categoria: aliado.categoria,
      tipoEstado: (est.tipo as "por_vencer" | "vencido" | "gratis" | "activo") || "activo",
      destinoNombre,
    });

    return buildWhatsAppUrl({ phone: cleanWa, message: mensaje });
  }

  // Copiar reporte al portapapeles
  function handleCopiarReporte(aliado: AliadoItem) {
    const est = getEstadoExpiracion(aliado);
    const destinoNombre =
      aliado.zonaNombre ||
      (aliado.zonaSlug === "mendihuaca"
        ? "Mendihuaca"
        : aliado.zonaSlug === "tayrona"
        ? "Tayrona"
        : aliado.zonaSlug === "taganga"
        ? "Taganga"
        : "Minca");
    const info = calcularPeriodoReporteAliado(aliado, metricasDinamicas, fechaCorteGA4, fechaInicioGA4);

    const estadoAlAire = info.esEventoPuntual
      ? "convocatoria finalizada 🏁"
      : aliado.activo
      ? "activo en vitrina 🟢"
      : "pausado ⏸️";

    const texto = generarMensajeReporteRendimiento({
      nombre: aliado.nombre,
      destinoNombre,
      periodoTexto: info.periodoTexto,
      diasEfectivos: info.diasEfectivos,
      estadoAlAire,
      vistas: info.metricas.vistas,
      usuariosUnicos: info.metricas.usuariosUnicos,
      promedioDiario: info.promedioDiario,
      totalClics: aliado.totalClics || 0,
      eventosActivos: aliado.eventosActivos,
      totalEventos: aliado.totalEventos,
      plan: aliado.plan,
      estadoTexto: est.texto,
    });

    copyToClipboard(texto).then((ok) => {
      if (ok) {
        setCopiadoId(aliado.id);
        setTimeout(() => setCopiadoId(null), 2500);
      }
    });
  }

  // Alternar estado activo / inactivo de un aliado
  function handleToggleActivo(aliado: AliadoItem) {
    startTransition(async () => {
      const res = await toggleActivoAliadoAction(aliado.id, !aliado.activo, true);
      if (!res.success) {
        alert(res.error || "No se pudo cambiar el estado del aliado.");
      } else {
        router.refresh();
      }
    });
  }

  // Guardar cambio de plan
  function handleGuardarPlan() {
    if (!editandoNegocio) return;
    setErrorMsg(null);

    startTransition(async () => {
      const res = await actualizarPlanNegocioAction(
        editandoNegocio.id,
        nuevoPlan,
        nuevoPlan === "gratis" ? 0 : diasVigencia
      );

      if (!res.success) {
        setErrorMsg(res.error || "No se pudo actualizar el plan.");
      } else {
        setEditandoNegocio(null);
        router.refresh();
      }
    });
  }

  // Cambiar estrategia global de orden público en la app
  async function handleCambiarEstrategiaPublica(nueva: EstrategiaOrdenPublico) {
    setEstrategiaPublica(nueva);
    setGuardandoOrdenPublico(true);
    setAvisoOrdenPublico(null);
    try {
      const res = await guardarEstrategiaOrdenPublicoAliadosAction(nueva);
      if (res.success) {
        const label =
          nueva === "prioridad_aliados"
            ? "⭐ Aliados Al Día & Activos Primero"
            : nueva === "rotacion_diaria"
            ? "🔄 Rotación Equitativa (Diaria)"
            : nueva === "actividad_reciente"
            ? "⚡ Actividad Reciente"
            : "🎯 Curaduría Manual";
        setAvisoOrdenPublico(`✓ Orden público actualizado a: ${label}`);
        setTimeout(() => setAvisoOrdenPublico(null), 4000);
        router.refresh();
      } else {
        alert(res.error || "No se pudo actualizar el orden público.");
      }
    } finally {
      setGuardandoOrdenPublico(false);
    }
  }

  // Guardar posición manual individual de un aliado
  async function handleGuardarPosicionManual(negocioId: string, valorRaw: number) {
    const num = Number.isFinite(valorRaw)
      ? Math.max(1, Math.min(999, Math.round(valorRaw)))
      : 99;
    setPosicionesManuales((prev) => ({ ...prev, [negocioId]: num }));
    setGuardandoPosId(negocioId);
    try {
      const res = await actualizarPosicionManualAliadoAction(negocioId, num);
      if (res.success) {
        setAvisoOrdenPublico(`✓ Posición manual #${num} guardada y publicada`);
        setTimeout(() => setAvisoOrdenPublico(null), 3000);
      }
    } finally {
      setGuardandoPosId(null);
    }
  }

  return (
    <div className="space-y-6" suppressHydrationWarning>
      {/* Selector de Región / Zona y Tipo de Negocio */}
      <div className="bg-white/70 p-2.5 sm:p-3 rounded-2xl border border-stone-light/70 shadow-2xs space-y-2.5">
        {/* Fila 1: Regiones */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full">
          <span className="text-xs font-semibold text-forest font-sans mr-1 shrink-0">
            Región:
          </span>
          {[
            { id: "todas", label: "Todas las Zonas", icon: "🌐", count: aliados.length },
            {
              id: "minca",
              label: "Minca",
              icon: "🌿",
              count: aliados.filter((a) => (a.zonaSlug || "minca") === "minca").length,
            },
            {
              id: "mendihuaca",
              label: "Mendihuaca",
              icon: "🌊",
              count: aliados.filter((a) => a.zonaSlug === "mendihuaca").length,
            },
            {
              id: "tayrona",
              label: "Tayrona",
              icon: "🌴",
              count: aliados.filter((a) => a.zonaSlug === "tayrona").length,
            },
            {
              id: "taganga",
              label: "Taganga",
              icon: "🤿",
              count: aliados.filter((a) => a.zonaSlug === "taganga").length,
            },
          ].map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => setFiltroZona(z.id)}
              className={[
                "py-1.5 px-3 rounded-xl text-xs font-sans font-medium transition-all cursor-pointer flex items-center gap-1.5 shrink-0",
                filtroZona === z.id
                  ? "bg-forest text-white shadow-xs font-semibold"
                  : "bg-cream text-stone hover:text-forest hover:bg-stone-100",
              ].join(" ")}
            >
              <span>{z.icon}</span>
              <span>{z.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  filtroZona === z.id ? "bg-white/20 text-white" : "bg-stone-light/60 text-stone"
                }`}
              >
                {z.count}
              </span>
            </button>
          ))}
        </div>

        {/* Fila 2: Categorías (Restaurantes, Hospedajes, Tours, Todos) + Selector de Orden Público de Aliados */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-1.5 border-t border-stone-light/50">
          <div className="flex items-center gap-1.5 overflow-x-auto w-full lg:w-auto">
            <span className="text-xs font-semibold text-forest font-sans mr-1 shrink-0">
              Tipo:
            </span>
            {[
              { id: "todas", label: "Todas las Categorías" },
              { id: "restaurantes", label: "🍽️ Comida / Rest." },
              { id: "hospedajes", label: "🏡 Hospedaje" },
              { id: "rumba", label: "🪩 Rumba" },
              { id: "tours", label: "🌿 Tours" },
              { id: "bienestar", label: "🧘 Bienestar" },
              { id: "arte", label: "🎨 Arte" },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFiltroCategoria(c.id)}
                className={[
                  "py-1 px-2.5 rounded-lg text-xs font-sans font-medium transition-all cursor-pointer flex items-center gap-1 shrink-0",
                  filtroCategoria === c.id
                    ? "bg-forest/90 text-white shadow-2xs font-semibold"
                    : "bg-cream/80 text-stone hover:text-forest hover:bg-stone-100 border border-stone-light/60",
                ].join(" ")}
              >
                <span>{c.label}</span>
              </button>
            ))}
          </div>

          {/* Control de Estrategia de Orden Público en la Vitrina ([zona]/page.tsx) */}
          <div className="flex items-center gap-2 flex-wrap bg-forest/5 border border-forest/20 px-3 py-1.5 rounded-xl shrink-0">
            <span className="text-[11px] font-semibold text-forest whitespace-nowrap">
              Orden público de aliados:
            </span>
            <div className="relative">
              <select
                value={estrategiaPublica}
                disabled={guardandoOrdenPublico}
                onChange={(e) =>
                  handleCambiarEstrategiaPublica(
                    e.target.value as EstrategiaOrdenPublico
                  )
                }
                className="py-1 pl-2.5 pr-7 text-xs bg-white rounded-lg border border-forest/30 text-forest font-bold focus:outline-none focus:ring-1 focus:ring-forest cursor-pointer appearance-none shadow-2xs disabled:opacity-60"
                title="Define cómo se ordenan los aliados activos no destacados en la cartelera pública (los Destacados #1, #2, #3 siempre van primero)"
              >
                <option value="prioridad_aliados">
                  ⭐ Aliados Al Día & Activos Primero
                </option>
                <option value="rotacion_diaria">
                  🔄 Rotación Equitativa (Diaria)
                </option>
                <option value="actividad_reciente">
                  ⚡ Actividad Reciente
                </option>
                <option value="curaduria_manual">
                  🎯 Curaduría Manual (Pos. #)
                </option>
              </select>
              <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-[10px] text-forest">
                ▾
              </span>
            </div>
            {guardandoOrdenPublico && (
              <span className="text-[10px] text-stone animate-pulse">
                Guardando...
              </span>
            )}
            {avisoOrdenPublico && !guardandoOrdenPublico && (
              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                {avisoOrdenPublico}
              </span>
            )}
          </div>

          {/* Interruptor maestro de visibilidad del Armador de Rutas en Cartelera Pública */}
          <button
            type="button"
            disabled={guardandoArmador}
            onClick={handleToggleArmadorVisible}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer shrink-0 disabled:opacity-60 ${
              armadorVisible
                ? "bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100"
                : "bg-stone-100 border-stone-300 text-stone-700 hover:bg-stone-200/70"
            }`}
            title="Muestra u oculta la tarjeta del Armador de Rutas en la cartelera pública (la URL /armar-plan siempre sigue disponible para demos)"
          >
            <span>🧭 Armador de Rutas en Cartelera:</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                armadorVisible
                  ? "bg-emerald-600 text-white"
                  : "bg-stone-300 text-stone-800"
              }`}
            >
              {guardandoArmador ? "..." : armadorVisible ? "Visible" : "Oculto"}
            </span>
          </button>
        </div>

        {/* Fila 3: Filtros de Estado QR (para diseño físico) y Estado Activo/Inactivo */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-stone-light/50">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-forest font-sans mr-1 shrink-0">
              Diseño QR:
            </span>
            {[
              { id: "todos", label: `Todos (${aliados.length})` },
              {
                id: "pendiente",
                label: `⬜ QR Pendiente (${aliados.filter((a) => !(qrDisenadoMap[a.id] ?? Boolean(a.qr_disenado))).length})`,
              },
              {
                id: "disenado",
                label: `✅ QR Diseñado (${aliados.filter((a) => qrDisenadoMap[a.id] ?? Boolean(a.qr_disenado)).length})`,
              },
            ].map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setFiltroQr(q.id as any)}
                className={[
                  "py-1 px-2.5 rounded-lg text-xs font-sans font-medium transition-all cursor-pointer",
                  filtroQr === q.id
                    ? "bg-forest text-white shadow-2xs font-semibold"
                    : "bg-cream/80 text-stone hover:text-forest hover:bg-stone-100 border border-stone-light/60",
                ].join(" ")}
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-forest font-sans mr-1 shrink-0">
              Estado:
            </span>
            {[
              { id: "todos", label: "Todos" },
              { id: "activos", label: `🟢 Activos (${aliados.filter((a) => a.activo).length})` },
              { id: "inactivos", label: `⏸️ Inactivos (${aliados.filter((a) => !a.activo).length})` },
            ].map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => setFiltroEstado(e.id as any)}
                className={[
                  "py-1 px-2.5 rounded-lg text-xs font-sans font-medium transition-all cursor-pointer",
                  filtroEstado === e.id
                    ? "bg-forest/90 text-white shadow-2xs font-semibold"
                    : "bg-cream/80 text-stone hover:text-forest hover:bg-stone-100 border border-stone-light/60",
                ].join(" ")}
              >
                {e.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Controles de Búsqueda y Filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-light/80 pb-4">
        {/* Pills de Filtrado con scroll horizontal en móviles */}
        <div className="flex items-center gap-1.5 p-1 bg-stone-light/40 rounded-2xl overflow-x-auto w-full sm:w-auto">
          <button
            onClick={() => setFiltro("todos")}
            className={[
              "px-3 py-1.5 rounded-xl font-sans text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex-shrink-0",
              filtro === "todos"
                ? "bg-white text-forest shadow-xs font-semibold"
                : "text-stone hover:text-forest",
            ].join(" ")}
          >
            Todos ({aliados.length})
          </button>

          <button
            onClick={() => setFiltro("al_dia")}
            className={[
              "px-3 py-1.5 rounded-xl font-sans text-xs font-medium transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap flex-shrink-0",
              filtro === "al_dia"
                ? "bg-white text-forest shadow-xs font-semibold"
                : "text-stone hover:text-forest",
            ].join(" ")}
          >
            <span>✅ Al día</span>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full font-semibold">
              {aliados.filter((a) => a.estadoPagoReal === "al_dia").length}
            </span>
          </button>

          <button
            onClick={() => setFiltro("vencidos")}
            className={[
              "px-3 py-1.5 rounded-xl font-sans text-xs font-medium transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap flex-shrink-0",
              filtro === "vencidos"
                ? "bg-white text-forest shadow-xs font-semibold"
                : "text-stone hover:text-forest",
            ].join(" ")}
          >
            <span>🔴 Vencidos</span>
            <span className="text-[10px] bg-red-100 text-red-800 px-1.5 py-0.2 rounded-full font-semibold">
              {
                aliados.filter((a) =>
                  a.estadoPagoReal ? a.estadoPagoReal === "vencido" : getEstadoExpiracion(a).tipo === "vencido"
                ).length
              }
            </span>
          </button>

          <button
            onClick={() => setFiltro("pro_premium")}
            className={[
              "px-3 py-1.5 rounded-xl font-sans text-xs font-medium transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap flex-shrink-0",
              filtro === "pro_premium"
                ? "bg-white text-forest shadow-xs font-semibold"
                : "text-stone hover:text-forest",
            ].join(" ")}
          >
            <span>⭐ Pro / Premium</span>
            <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full font-semibold">
              {aliados.filter((a) => a.plan !== "gratis").length}
            </span>
          </button>

          <button
            onClick={() => setFiltro("por_vencer")}
            className={[
              "px-3 py-1.5 rounded-xl font-sans text-xs font-medium transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap flex-shrink-0",
              filtro === "por_vencer"
                ? "bg-white text-forest shadow-xs font-semibold"
                : "text-stone hover:text-forest",
            ].join(" ")}
          >
            <span>⚠️ Por Vencer</span>
            <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded-full font-semibold">
              {
                aliados.filter((a) => {
                  const est = getEstadoExpiracion(a);
                  return est.tipo === "por_vencer" || est.tipo === "vencido";
                }).length
              }
            </span>
          </button>

          <button
            onClick={() => setFiltro("gratis")}
            className={[
              "px-3 py-1.5 rounded-xl font-sans text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex-shrink-0",
              filtro === "gratis"
                ? "bg-white text-forest shadow-xs font-semibold"
                : "text-stone hover:text-forest",
            ].join(" ")}
          >
            Gratis ({aliados.filter((a) => a.plan === "gratis").length})
          </button>
        </div>

        {/* Controles de Orden y Búsqueda */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          {/* Selector de Orden */}
          <div className="relative shrink-0">
            <select
              value={criterioOrden}
              onChange={(e) => setCriterioOrden(e.target.value as any)}
              className="w-full sm:w-auto py-2 sm:py-1.5 pl-3 pr-7 text-xs bg-white/90 rounded-xl border border-stone-light/80 text-forest font-medium focus:outline-none focus:ring-1 focus:ring-forest cursor-pointer appearance-none shadow-2xs"
              title="Criterio de orden de comercios"
            >
              <option value="recientes">⚡ Más recientes primero</option>
              <option value="al_dia_primero">✅ Al día primero</option>
              <option value="pagos_registrados">💵 Con pagos registrados primero</option>
              <option value="nombre">🔤 Nombre (A-Z)</option>
              <option value="vistas">👁️ Más vistos</option>
              <option value="antiguos">🗓️ Más antiguos primero</option>
            </select>
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[10px] text-stone">
              ▼
            </span>
          </div>

          {/* Buscador de Negocio */}
          <div className="relative w-full sm:w-60">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre o teléfono..."
              className="w-full px-3.5 py-2 sm:py-1.5 text-xs bg-white/80 rounded-xl border border-stone-light/80 placeholder:text-stone/60 focus:outline-none focus:ring-1 focus:ring-forest text-forest"
            />
            {busqueda && (
              <button
                onClick={() => setBusqueda("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone hover:text-forest text-xs cursor-pointer p-1"
              >
                ✕
              </button>
            )}
          </div>

          {/* Botón Exportar a Excel */}
          <button
            type="button"
            onClick={handleExportarExcel}
            className="px-3.5 py-2 sm:py-1.5 rounded-xl text-xs font-semibold bg-emerald-800 text-white hover:bg-emerald-900 transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            title="Descargar directorio completo en formato Excel (.CSV)"
          >
            <span>📥</span>
            <span>Exportar a Excel</span>
          </button>
        </div>
      </div>

      {/* Barra de Selección Masiva y Acción de WhatsApp */}
      <div className="flex items-center justify-between flex-wrap gap-2 px-1 py-1">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleSeleccionarTodosVisibles}
            className="text-xs font-semibold text-forest hover:underline cursor-pointer flex items-center gap-1.5"
          >
            <span className="text-base">
              {aliadosFiltrados.length > 0 &&
              aliadosFiltrados.every((a) => aliadosSeleccionados[a.id])
                ? "☑"
                : "☐"}
            </span>
            <span>
              {aliadosFiltrados.length > 0 &&
              aliadosFiltrados.every((a) => aliadosSeleccionados[a.id])
                ? "Deseleccionar todos los visibles"
                : `Seleccionar todos (${aliadosFiltrados.length})`}
            </span>
          </button>

          {idsSeleccionados.length > 0 && (
            <button
              type="button"
              onClick={() => setAliadosSeleccionados({})}
              className="text-xs text-stone hover:text-red-700 underline cursor-pointer"
            >
              Limpiar selección ({idsSeleccionados.length})
            </button>
          )}
        </div>

        {idsSeleccionados.length > 0 && (
          <button
            type="button"
            onClick={() => setModalMasivoAbierto(true)}
            className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs py-1.5 px-3.5 rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 animate-in fade-in"
          >
            <span>📢</span>
            <span>Enviar Mensaje a Seleccionados ({idsSeleccionados.length})</span>
          </button>
        )}
      </div>

      {/* Lista de Aliados */}
      <div className="grid grid-cols-1 gap-3">
        {aliadosFiltrados.map((aliado) => {
          const est = getEstadoExpiracion(aliado);
          const cleanWa = cleanPhoneNumber(aliado.whatsapp);
          const infoPeriodo = calcularPeriodoReporteAliado(aliado, metricasDinamicas, fechaCorteGA4, fechaInicioGA4);

          return (
            <article
              key={aliado.id}
              className={[
                "rounded-2xl p-4 sm:p-5 border transition-all space-y-3",
                aliadosSeleccionados[aliado.id]
                  ? "bg-emerald-50/30 border-emerald-500/60 shadow-sm ring-1 ring-emerald-500/20"
                  : aliado.activo
                  ? "bg-white/80 border-stone-light/80 shadow-xs hover:border-stone hover:shadow-sm"
                  : "bg-stone-50/70 border-dashed border-stone-300 opacity-90",
              ].join(" ")}
            >
              {/* Fila 1: Cabecera con Nombre y Badges Principales */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={!!aliadosSeleccionados[aliado.id]}
                    onChange={(e) => {
                      setAliadosSeleccionados((prev) => ({
                        ...prev,
                        [aliado.id]: e.target.checked,
                      }));
                    }}
                    className="w-4 h-4 rounded text-forest focus:ring-forest cursor-pointer shrink-0 mt-0.5"
                    title="Seleccionar para mensaje masivo"
                  />
                  <h3 className="font-serif text-lg sm:text-xl text-forest font-bold tracking-tight">
                    {aliado.nombre}
                  </h3>

                  {/* Badge de Zona */}
                  <span
                    className={[
                      "text-[10px] px-2 py-0.5 rounded-full font-medium border shrink-0",
                      aliado.zonaSlug === "mendihuaca"
                        ? "bg-cyan-50 text-cyan-800 border-cyan-200"
                        : aliado.zonaSlug === "tayrona"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : aliado.zonaSlug === "taganga"
                        ? "bg-sky-50 text-sky-800 border-sky-200"
                        : "bg-emerald-50 text-emerald-800 border-emerald-200",
                    ].join(" ")}
                  >
                    {aliado.zonaSlug === "mendihuaca"
                      ? "🌊 Mendihuaca"
                      : aliado.zonaSlug === "tayrona"
                      ? "🌴 Tayrona"
                      : aliado.zonaSlug === "taganga"
                      ? "🤿 Taganga"
                      : "🌿 Minca"}
                  </span>

                  {/* Badge de Google Maps si está configurado */}
                  {aliado.google_rating && (
                    <span
                      className="text-[10px] px-2 py-0.5 rounded-full font-semibold border bg-amber-50 text-amber-900 border-amber-200 flex items-center gap-1 shrink-0"
                      title={`Google Maps: ${aliado.google_rating} (${aliado.google_total_reviews || 0} reseñas)`}
                    >
                      <span>★</span>
                      <span>{Number(aliado.google_rating).toFixed(1)}</span>
                      {aliado.google_total_reviews ? (
                        <span className="text-stone-500 font-normal">({aliado.google_total_reviews})</span>
                      ) : null}
                    </span>
                  )}

                  {/* Switch rápido de Activo / Pausado */}
                  <button
                    type="button"
                    onClick={() => handleToggleActivo(aliado)}
                    disabled={isPending}
                    title={
                      aliado.activo
                        ? "Clic para pausar este aliado (sus publicaciones no se verán)"
                        : "Clic para reactivar este aliado"
                    }
                    className={[
                      "text-[10px] px-2.5 py-0.5 rounded-full font-semibold border flex items-center gap-1 transition-all cursor-pointer shadow-2xs active:scale-95 shrink-0",
                      aliado.activo
                        ? "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                        : "bg-red-50 text-red-700 border-red-300 hover:bg-red-100",
                    ].join(" ")}
                  >
                    <span>{aliado.activo ? "🟢 Activo" : "⏸️ Pausado"}</span>
                  </button>

                  {/* Badge de Plan */}
                  <span
                    className={[
                      "text-[10px] px-2.5 py-0.5 rounded-full font-semibold border uppercase tracking-wider shrink-0",
                      aliado.plan === "premium"
                        ? "bg-terra text-white border-terra shadow-2xs"
                        : aliado.plan === "pro"
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : "bg-stone-100 text-stone-600 border-stone-200",
                    ].join(" ")}
                  >
                    {aliado.plan}
                  </span>

                  {/* Badge de Estado de Vencimiento */}
                  <span
                    className={[
                      "text-[10px] px-2 py-0.5 rounded-full font-medium border shrink-0",
                      est.badge,
                    ].join(" ")}
                  >
                    {est.texto}
                  </span>

                  {/* Badge de Último Pago Registrado */}
                  {(() => {
                    const fechaUlt = fechasPagoLocal[aliado.id] ?? aliado.fechaUltimoPago;
                    if (fechaUlt) {
                      return (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold border bg-emerald-50 text-emerald-800 border-emerald-200 shrink-0">
                          💵 Últ. pago: {formatearFechaPagoCorta(fechaUlt)}
                        </span>
                      );
                    }
                    return (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-medium border bg-amber-50 text-amber-800 border-amber-200 shrink-0">
                        ⚠️ Sin pagos
                      </span>
                    );
                  })()}

                  {/* Input rápido de Posición Manual (visible cuando está activa la Curaduría Manual) */}
                  {estrategiaPublica === "curaduria_manual" && (
                    <div
                      className="inline-flex items-center gap-1 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded-xl shrink-0"
                      title="Prioridad en vitrina pública (1 = más arriba después de los destacados, 99 = estándar)"
                    >
                      <span className="text-[10px] font-bold text-amber-900">
                        Pos. #
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        value={posicionesManuales[aliado.id] ?? 99}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setPosicionesManuales((prev) => ({
                            ...prev,
                            [aliado.id]: Number.isNaN(val) ? 99 : val,
                          }));
                        }}
                        onBlur={(e) => {
                          const val = parseInt(e.target.value, 10);
                          handleGuardarPosicionManual(
                            aliado.id,
                            Number.isNaN(val) ? 99 : val
                          );
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            (e.target as HTMLInputElement).blur();
                          }
                        }}
                        className="w-12 text-center text-xs font-bold text-forest bg-white border border-amber-300 rounded-md py-0.5 focus:outline-none focus:ring-1 focus:ring-forest"
                      />
                      {guardandoPosId === aliado.id && (
                        <span className="text-[9px] text-amber-800 animate-pulse">
                          ⏳
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Métrica de Vistas Reales GA4 */}
                  {infoPeriodo.metricas.vistas > 0 && (
                    <div
                      className="inline-flex items-center gap-1.5 text-xs text-forest bg-forest/5 border border-forest/20 px-2.5 py-1 rounded-xl font-medium shrink-0"
                      title={`Google Analytics: ${infoPeriodo.metricas.vistas} visitas reales por ${infoPeriodo.metricas.usuariosUnicos} usuarios únicos (${infoPeriodo.periodoTexto} ~ prom. ${infoPeriodo.promedioDiario}/día)`}
                    >
                      <span>👁️</span>
                      <span><strong>{infoPeriodo.metricas.vistas}</strong> vistas</span>
                      <span className="text-[10px] text-stone">({infoPeriodo.metricas.usuariosUnicos} turistas)</span>
                    </div>
                  )}

                  {/* Métrica de Clics a WhatsApp */}
                  <div
                    className="inline-flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/90 px-2.5 py-1 rounded-xl font-medium shrink-0"
                    title="Personas interesadas que hicieron clic en Consultar Menú - Reservar o contactar por WhatsApp"
                  >
                    <span>📲</span>
                    <span>{aliado.totalClics || 0} clics</span>
                    {typeof aliado.clics7Dias === "number" && aliado.clics7Dias > 0 && (
                      <span className="text-[10px] text-emerald-600 font-bold">(+{aliado.clics7Dias} en 7d)</span>
                    )}
                  </div>

                  {/* Acceso Rápido a Eventos del Aliado */}
                  <button
                    type="button"
                    onClick={() => setAliadoParaVerEventos(aliado)}
                    className="inline-flex items-center gap-1.5 text-xs text-forest hover:text-terra font-semibold hover:underline cursor-pointer bg-forest/5 hover:bg-forest/10 px-2.5 py-1 rounded-xl transition-all shrink-0 self-start sm:self-auto"
                    title={`Ver y gestionar las ${aliado.totalEventos} publicaciones de este aliado`}
                  >
                    <span>🎪</span>
                    <span>
                      {aliado.eventosActivos} vigentes ({aliado.totalEventos} total)
                    </span>
                    <span className="text-[10px]">↗</span>
                  </button>
                </div>
              </div>

              {/* Fila 2: Metadatos de Contacto (Categoría, Fecha de Publicación, Permanencia, WhatsApp, Instagram) */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone font-sans">
                <span className="capitalize text-forest font-medium">
                  🏷️ {aliado.categoria}
                </span>

                {infoPeriodo.fechaPubStr && (
                  <>
                    <span>·</span>
                    <span
                      className="text-stone-600"
                      title={`Ficha publicada el ${infoPeriodo.fechaPubStr}. Periodo analizado en reporte: ${infoPeriodo.periodoTexto}.`}
                      suppressHydrationWarning
                    >
                      🗓️ Publicada: <strong className="text-forest">{infoPeriodo.fechaPubStr}</strong>{" "}
                      <span className="text-[11px] text-stone">
                        ({infoPeriodo.esEventoPuntual
                          ? `🎪 ${infoPeriodo.diasEfectivos}d convocatoria concluida`
                          : `📊 ${infoPeriodo.diasEfectivos}d periodo GA4`})
                      </span>
                    </span>
                  </>
                )}

                {aliado.ultimaActividad && (
                  <>
                    <span>·</span>
                    <span
                      className="text-stone-500 font-medium"
                      title={`Última actividad registrada (creación o edición): ${formatearFechaCortaDeterminista(aliado.ultimaActividad, true)}`}
                      suppressHydrationWarning
                    >
                      ⚡ Actividad: <span className="text-forest font-semibold" suppressHydrationWarning>{formatearFechaCortaDeterminista(aliado.ultimaActividad)}</span>
                    </span>
                  </>
                )}

                <span>·</span>
                <a
                  href={buildWhatsAppUrl({ phone: cleanWa })}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-700 hover:text-emerald-800 font-medium hover:underline flex items-center gap-1"
                >
                  <span>💬</span>
                  <span>{formatVisualPhone(aliado.whatsapp) || `+${cleanWa}`}</span>
                </a>

                {aliado.instagram && (
                  <>
                    <span>·</span>
                    <a
                      href={`https://instagram.com/${aliado.instagram.replace("@", "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-stone hover:text-forest hover:underline"
                    >
                      @{aliado.instagram.replace("@", "")}
                    </a>
                  </>
                )}
              </div>

              {!aliado.activo && (
                <p className="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200/60 inline-flex items-center gap-1">
                  <span>⚠️</span>
                  <span>Aliado inactivo: sus publicaciones están pausadas en la cartelera turística.</span>
                </p>
              )}

              {/* Fila 3: Barra de Acciones Operativas y Cobro */}
              <div className="pt-2.5 border-t border-stone-light/60 flex flex-wrap items-center justify-between gap-2">
                {/* Grupo Izquierdo: Gestión de Eventos y Reporte */}
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => setAliadoParaVerEventos(aliado)}
                    className="px-3 py-1.5 rounded-xl text-xs font-sans font-semibold text-forest bg-forest/10 hover:bg-forest/20 border border-forest/30 transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                    title={`Ver las ${aliado.totalEventos} publicaciones de este aliado`}
                  >
                    <span>🎪</span>
                    <span>Gestionar Eventos ({aliado.totalEventos})</span>
                  </button>

                  <button
                    onClick={() => setReporteNegocio(aliado)}
                    className="px-3 py-1.5 rounded-xl text-xs font-sans text-forest bg-white border border-stone-light hover:bg-stone-50 transition-colors cursor-pointer flex items-center gap-1.5 font-medium shadow-2xs"
                    title="Generar y enviar Reporte de Impacto por WhatsApp"
                  >
                    <span>📊</span>
                    <span>Reporte</span>
                  </button>

                  {(() => {
                    const tieneEventos = Boolean(aliado.eventos && aliado.eventos.length > 0);
                    const eventoPrincipal =
                      aliado.eventos?.find((ev) => ev.activo) || aliado.eventos?.[0];
                    const qrOk = qrDisenadoMap[aliado.id] ?? Boolean(aliado.qr_disenado);

                    return (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (!tieneEventos || !eventoPrincipal) {
                              alert(
                                `El aliado "${aliado.nombre}" aún no tiene ninguna ficha/publicación creada. Crea primero una publicación para generar su QR.`
                              );
                              return;
                            }
                            setEventoIdParaQr(eventoPrincipal.id);
                            setAliadoParaQr(aliado);
                          }}
                          className={[
                            "px-3 py-1.5 rounded-xl text-xs font-sans font-semibold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer",
                            tieneEventos
                              ? "text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200"
                              : "text-stone-400 bg-stone-50 border border-stone-200/80",
                          ].join(" ")}
                          title={
                            tieneEventos
                              ? "Generar y descargar Código QR de la ficha pública (PNG 800×800)"
                              : "Aún no tiene publicación creada para generar QR"
                          }
                        >
                          <span>📱</span>
                          <span>QR Ficha</span>
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            const nuevo = !qrOk;
                            setQrDisenadoMap((prev) => ({ ...prev, [aliado.id]: nuevo }));
                            const res = await toggleQrDisenadoAliadoAction(aliado.id, nuevo);
                            if (!res.success) {
                              setQrDisenadoMap((prev) => ({ ...prev, [aliado.id]: qrOk }));
                              alert(res.error || "No se pudo guardar el estado de QR.");
                            }
                          }}
                          className={[
                            "px-3 py-1.5 rounded-xl text-xs font-sans font-semibold border transition-all cursor-pointer flex items-center gap-1 shadow-2xs active:scale-95",
                            qrOk
                              ? "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                              : "bg-amber-50/70 text-amber-900 border-amber-200 hover:bg-amber-100",
                          ].join(" ")}
                          title="Marcar o desmarcar si el material QR físico ya fue diseñado"
                        >
                          <span>{qrOk ? "✅ QR Diseñado" : "⬜ QR Pendiente"}</span>
                        </button>
                      </>
                    );
                  })()}
                </div>

                {/* Grupo Derecho: WhatsApp Comercial, Plan, Editar y Eliminar */}
                <div className="flex items-center gap-2 flex-wrap">
                  <a
                    href={generarEnlaceWhatsAppCobro(aliado)}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-1.5 rounded-xl text-xs font-sans font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                    title="Abrir WhatsApp con mensaje pre-redactado de cobro o contacto"
                  >
                    <span>💬</span>
                    <span>
                      {aliado.plan !== "gratis" && (est.tipo === "por_vencer" || est.tipo === "vencido")
                        ? "Cobrar"
                        : aliado.plan === "gratis"
                        ? "Ofrecer Pro"
                        : "WhatsApp"}
                    </span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      const fallbackCobro: FilaCobroCalculada = aliado.cobroInfo || {
                        negocio_id: aliado.id,
                        negocio_nombre: aliado.nombre,
                        whatsapp: aliado.whatsapp || "",
                        instagram: aliado.instagram || null,
                        plan: aliado.plan,
                        negocio_activo: aliado.activo,
                        zona_nombre: aliado.zonaNombre || "Minca",
                        zona_slug: aliado.zonaSlug || "minca",
                        acuerdo_id: null,
                        fecha_registro_app: aliado.created_at || getHoyColombia(),
                        fecha_primer_mensaje: getHoyColombia(),
                        dias_cortesia: 15,
                        tarifa_pactada_cop: 125000,
                        modalidad: "trimestral",
                        estado_pago: "en_cortesia",
                        proximo_cobro: getHoyColombia(),
                        notas_acuerdo: null,
                        updated_at: null,
                        estado_calculado: "en_cortesia",
                        dias_restantes: 0,
                        dias_transcurridos: 0,
                      };
                      setAliadoParaPago(fallbackCobro);
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-sans font-semibold text-emerald-800 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                    title="Registrar renovación de pago directamente"
                  >
                    <span>💵</span>
                    <span>Pago</span>
                  </button>

                  <button
                    onClick={() => {
                      setEditandoNegocio(aliado);
                      setNuevoPlan(aliado.plan);
                      setDiasVigencia(30);
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-sans font-medium text-stone hover:text-forest bg-white border border-stone-light hover:bg-stone-50 transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                    title="Cambiar plan o extender vigencia"
                  >
                    <span>⚙️</span>
                    <span>Plan</span>
                  </button>

                  <button
                    onClick={() => setAliadoParaEditar(aliado)}
                    className="px-3 py-1.5 rounded-xl text-xs font-sans font-semibold text-forest bg-white border border-stone-light hover:bg-stone-50 transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                    title="Editar datos comerciales, teléfono e Instagram"
                  >
                    <span>✏️</span>
                    <span>Editar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAliadoParaJson(aliado)}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold text-[#1B382B] bg-[#FBF9F5] border border-stone-light hover:bg-stone-100 transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                    title="Ver, copiar o descargar ficha JSON estandarizada"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-3.5 h-3.5"
                      aria-hidden="true"
                    >
                      <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1" />
                      <path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
                    </svg>
                    <span>JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAliadoAEliminar(aliado)}
                    className="p-1.5 rounded-xl text-xs text-stone/40 hover:text-red-600 hover:bg-red-50 border border-stone-light/60 hover:border-red-200 transition-colors cursor-pointer flex items-center justify-center"
                    title={`Eliminar aliado ${aliado.nombre} y sus publicaciones`}
                  >
                    <span>🗑️</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}

        {aliadosFiltrados.length === 0 && (
          <div className="text-center py-12 px-4 text-stone bg-white/40 rounded-2xl border border-dashed border-stone-light">
            <p className="text-3xl mb-2">{busqueda ? "🔍" : "👥"}</p>
            <p className="text-sm font-sans font-medium text-forest">
              {busqueda
                ? `No se encontraron aliados para "${busqueda}"`
                : "No hay aliados registrados en este filtro"}
            </p>
          </div>
        )}
      </div>

      {/* Modal / Diálogo para Gestionar Plan */}
      {editandoNegocio && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-xl border border-stone-light space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-serif text-xl text-forest font-bold">
                  Gestionar Plan Comercial
                </h3>
                <p className="text-xs text-stone mt-0.5">
                  Aliado: <strong className="text-forest">{editandoNegocio.nombre}</strong>
                </p>
              </div>
              <button
                onClick={() => setEditandoNegocio(null)}
                className="text-stone hover:text-forest text-sm cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200">
                {errorMsg}
              </div>
            )}

            <div className="space-y-4 font-sans text-xs">
              {/* Selección de Plan */}
              <div>
                <label className="block font-semibold text-forest mb-1.5">
                  Tipo de Plan
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["gratis", "pro", "premium"] as PlanNegocio[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setNuevoPlan(p)}
                      className={[
                        "py-2 px-3 rounded-xl border text-center font-semibold capitalize transition-all cursor-pointer",
                        nuevoPlan === p
                          ? "bg-forest text-white border-forest shadow-xs"
                          : "bg-white text-stone border-stone-light hover:border-forest",
                      ].join(" ")}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Si no es gratis, elegir vigencia */}
              {nuevoPlan !== "gratis" && (
                <div>
                  <label className="block font-semibold text-forest mb-1.5">
                    Vigencia a otorgar (días a partir de hoy)
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: "15d", dias: 15 },
                      { label: "30d (1m)", dias: 30 },
                      { label: "60d (2m)", dias: 60 },
                      { label: "90d (3m)", dias: 90 },
                    ].map((item) => (
                      <button
                        key={item.dias}
                        type="button"
                        onClick={() => setDiasVigencia(item.dias)}
                        className={[
                          "py-2 px-2 rounded-xl border text-center text-xs transition-all cursor-pointer",
                          diasVigencia === item.dias
                            ? "bg-terra text-white border-terra font-semibold shadow-xs"
                            : "bg-white text-stone border-stone-light hover:border-terra",
                        ].join(" ")}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-stone mt-2">
                    💡 Se registrará el plan como activo por{" "}
                    <strong>{diasVigencia} días</strong> (ideal tras confirmar pago
                    por Nequi/Daviplata o acuerdo comercial).
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-light/60">
              <button
                type="button"
                onClick={() => setEditandoNegocio(null)}
                className="px-4 py-2 rounded-xl text-xs font-sans text-stone hover:text-forest cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleGuardarPlan}
                disabled={isPending}
                className="px-5 py-2 rounded-xl text-xs font-sans font-semibold bg-forest text-cream hover:bg-forest/90 transition-all shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isPending ? "Guardando..." : "Guardar Cambios"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal / Diálogo de Reporte de Impacto y Demostración de ROI */}
      {reporteNegocio && (() => {
        const est = getEstadoExpiracion(reporteNegocio);
        const cleanWa = cleanPhoneNumber(reporteNegocio.whatsapp);
        const destinoNombre =
          reporteNegocio.zonaNombre ||
          (reporteNegocio.zonaSlug === "mendihuaca"
            ? "Mendihuaca"
            : reporteNegocio.zonaSlug === "tayrona"
            ? "Tayrona"
            : reporteNegocio.zonaSlug === "taganga"
            ? "Taganga"
            : "Minca");
        const destinoUrl = `https://padonde.lat/es/${reporteNegocio.zonaSlug || "minca"}`;

        const infoPeriodo = calcularPeriodoReporteAliado(
          reporteNegocio,
          metricasDinamicas,
          fechaCorteGA4,
          fechaInicioGA4
        );

        const visitasTexto =
          infoPeriodo.metricas.vistas > 0
            ? `• 👁️ *Impacto de visualizaciones (${infoPeriodo.diasEfectivos} ${
                infoPeriodo.diasEfectivos === 1 ? "día" : "días"
              } al aire en este reporte):* ${infoPeriodo.metricas.vistas} visualizaciones (${
                infoPeriodo.metricas.usuariosUnicos
              } turistas únicos exploraron tu propuesta ~ prom. ${infoPeriodo.promedioDiario}/día)\n`
            : "";

        const idiomasTexto =
          (infoPeriodo.metricas.idiomasDetectados?.length || 0) > 0
            ? `• 🌍 *Audiencia multilingüe:* Consultada en ${(
                infoPeriodo.metricas.idiomasDetectados || []
              ).join(", ")}\n`
            : "";

        const clicsTexto =
          typeof reporteNegocio.totalClics === "number" && reporteNegocio.totalClics > 0
            ? `• 📲 *Clientes directos a tu WhatsApp:* ${reporteNegocio.totalClics} prospectos${
                reporteNegocio.clics7Dias ? ` (+${reporteNegocio.clics7Dias} esta semana)` : ""
              }\n`
            : `• 📲 *Contacto WhatsApp directo:* Habilitado sin intermediarios (0% comisión)\n`;

        const estadoTiempo = infoPeriodo.esEventoPuntual
          ? "(convocatoria finalizada 🏁)"
          : reporteNegocio.activo
          ? "activos en vitrina 🟢"
          : "(en pausa ⏸️)";

        const textoReporte = generarMensajeReporteDetallado({
          nombre: reporteNegocio.nombre,
          destinoNombre,
          destinoUrl,
          periodoTexto: infoPeriodo.periodoTexto,
          diasEfectivos: infoPeriodo.diasEfectivos,
          estadoTiempo,
          visitasTexto,
          idiomasTexto,
          clicsTexto,
          eventosActivos: reporteNegocio.eventosActivos,
          totalEventos: reporteNegocio.totalEventos,
          plan: reporteNegocio.plan,
          estadoTexto: est.texto,
          categoria: reporteNegocio.categoria,
          balancePeriodo: infoPeriodo.balancePeriodo,
        });

        const waUrl = buildWhatsAppUrl({ phone: cleanWa, message: textoReporte });

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-lg w-full shadow-xl border border-stone-light space-y-4 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl">📊</span>
                    <h3 className="font-serif text-lg sm:text-xl text-forest font-bold">
                      Reporte de Impacto y Rendimiento
                    </h3>
                  </div>
                  <p className="text-xs text-stone mt-0.5">
                    Demostración de valor para: <strong className="text-forest">{reporteNegocio.nombre}</strong>
                  </p>
                </div>
                <button
                  onClick={() => setReporteNegocio(null)}
                  className="text-stone hover:text-forest text-sm cursor-pointer p-1"
                >
                  ✕
                </button>
              </div>

              {/* Tarjeta Visual de Rendimiento (ROI Card) */}
              <div className="bg-gradient-to-br from-forest to-[#254225] text-cream p-5 rounded-2xl space-y-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-cream/20 pb-3">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-cream/70 font-sans">Aliado Oficial</span>
                    <h4 className="font-serif text-xl font-bold text-cream">{reporteNegocio.nombre}</h4>
                  </div>
                  <span className="text-xs bg-terra text-white px-2.5 py-0.5 rounded-full font-semibold uppercase">
                    Plan {reporteNegocio.plan}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {/* Caja 1: Visitas GA4 */}
                  <div className="p-2.5 bg-white/10 rounded-xl">
                    <span className="text-[10px] text-cream/80 block">Visitas Reales</span>
                    <span className="font-serif text-2xl font-bold text-white mt-0.5 block">
                      {infoPeriodo.metricas.vistas}
                    </span>
                    <span className="text-[9px] text-emerald-300">
                      ~{infoPeriodo.promedioDiario}/d ({infoPeriodo.metricas.usuariosUnicos} turistas)
                    </span>
                  </div>

                  {/* Caja 2: Días Analizados */}
                  <div className="p-2.5 bg-white/10 rounded-xl">
                    <span className="text-[10px] text-cream/80 block">
                      {infoPeriodo.esEventoPuntual ? "Convocatoria" : "Periodo GA4"}
                    </span>
                    <span className="font-serif text-2xl font-bold text-white mt-0.5 block">
                      {infoPeriodo.diasEfectivos}d
                    </span>
                    <span className="text-[9px] text-cream/70 truncate block" title={`Del ${infoPeriodo.fechaIniStr} al ${infoPeriodo.fechaFinStr}`}>
                      {infoPeriodo.fechaIniStr} – {infoPeriodo.fechaFinStr}
                    </span>
                  </div>

                  {/* Caja 3: Clientes WhatsApp */}
                  <div className="p-2.5 bg-emerald-500/20 border border-emerald-400/30 rounded-xl">
                    <span className="text-[10px] text-emerald-200 block">WhatsApp</span>
                    <span className="font-serif text-2xl font-bold text-white mt-0.5 block">
                      {reporteNegocio.totalClics || 0}
                    </span>
                    <span className="text-[9px] text-emerald-300">
                      {typeof reporteNegocio.clics7Dias === "number" && reporteNegocio.clics7Dias > 0
                        ? `+${reporteNegocio.clics7Dias} en 7d`
                        : "Directos"}
                    </span>
                  </div>

                  {/* Caja 4: Vigentes */}
                  <div className="p-2.5 bg-white/10 rounded-xl">
                    <span className="text-[10px] text-cream/70 block">Vigentes</span>
                    <span className="font-serif text-2xl font-bold text-cream mt-0.5 block">
                      {reporteNegocio.eventosActivos}
                    </span>
                    <span className="text-[9px] text-emerald-300">En cartelera</span>
                  </div>
                </div>

                <div className="text-[11px] text-cream/90 space-y-1.5 pt-1 font-sans border-t border-cream/15">
                  <div className="flex items-center justify-between">
                    <span>🗓️ <strong>Periodo del informe:</strong></span>
                    <span className="font-medium text-white">{infoPeriodo.periodoTexto}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>⏱️ <strong>Tiempo al aire analizado:</strong></span>
                    <span className="font-medium text-emerald-300">
                      {infoPeriodo.diasEfectivos} {infoPeriodo.diasEfectivos === 1 ? "día" : "días"} (~{infoPeriodo.promedioDiario} vistas/día)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>📍 <strong>Destino:</strong></span>
                    <span>{destinoNombre}, Magdalena</span>
                  </div>
                  {(infoPeriodo.metricas.idiomasDetectados?.length || 0) > 0 && (
                    <div className="flex items-center justify-between">
                      <span>🌍 <strong>Idiomas de turistas:</strong></span>
                      <span className="text-emerald-300 font-medium">{(infoPeriodo.metricas.idiomasDetectados || []).join(", ")}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span>💬 <strong>Canal de Reservas:</strong></span>
                    <span>WhatsApp verificado (+{cleanWa})</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>⏳ <strong>Estado:</strong></span>
                    <span className={reporteNegocio.activo ? "text-emerald-300 font-medium" : "text-amber-300 font-medium"}>
                      {reporteNegocio.activo ? "🟢 Activo en vitrina" : "⏸️ Pausado"} · {est.texto}
                    </span>
                  </div>
                </div>
              </div>

              {/* Botones de Envío y Copia */}
              <div className="space-y-2 pt-1 font-sans">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <span>💬</span>
                  <span>Enviar Reporte por WhatsApp al Dueño</span>
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      copyToClipboard(textoReporte).then((ok) => {
                        if (ok) {
                          setCopiadoId("modal-reporte");
                          setTimeout(() => setCopiadoId(null), 2500);
                        }
                      });
                    }}
                    className="flex-1 py-2 px-3 rounded-xl text-xs font-medium text-forest bg-white border border-stone-light hover:bg-stone-50 transition-colors cursor-pointer text-center"
                  >
                    {copiadoId === "modal-reporte" ? "✓ Reporte Copiado" : "📋 Copiar Texto para WhatsApp"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setReporteNegocio(null)}
                    className="py-2 px-4 rounded-xl text-xs text-stone hover:text-forest cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal de Edición Completa de Aliado */}
      {aliadoParaEditar && (
        <ModalEditarAliado
          aliado={aliadoParaEditar}
          isOpen={true}
          onClose={() => setAliadoParaEditar(null)}
        />
      )}

      {/* Modal Reutilizado de Registro de Pago (/admin/cobros) */}
      <ModalRegistrarPago
        aliado={aliadoParaPago}
        isOpen={Boolean(aliadoParaPago)}
        onClose={() => setAliadoParaPago(null)}
        onSuccess={(mensaje) => {
          if (aliadoParaPago?.negocio_id) {
            setFechasPagoLocal((prev) => ({
              ...prev,
              [aliadoParaPago.negocio_id]: getHoyColombia(),
            }));
          }
          setAvisoPagoToast(mensaje);
          setTimeout(() => setAvisoPagoToast(null), 5000);
          router.refresh();
        }}
      />

      {avisoPagoToast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-emerald-900 text-white text-xs font-sans px-4 py-3 rounded-2xl shadow-xl border border-emerald-700 animate-in fade-in slide-in-from-bottom-2">
          {avisoPagoToast}
        </div>
      )}

      {/* Modal de Eventos y Publicaciones del Aliado */}
      {aliadoParaVerEventos && (
        <ModalEventosAliado
          aliado={aliados.find((a) => a.id === aliadoParaVerEventos.id) || aliadoParaVerEventos}
          isOpen={true}
          onClose={() => setAliadoParaVerEventos(null)}
          negociosList={negociosList}
        />
      )}

      {/* Modal de Reconfirmación para Eliminar Aliado */}
      {aliadoAEliminar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 font-sans">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-stone-light space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-2xl mx-auto">
              🗑️
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-serif text-lg font-bold text-forest">
                ¿Eliminar {aliadoAEliminar.nombre}?
              </h3>
              <p className="text-xs text-stone leading-relaxed">
                Esta acción es irreversible. Se eliminará el perfil de este aliado y sus{" "}
                <strong>{aliadoAEliminar.totalEventos} publicaciones</strong> asociadas en la cartelera.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAliadoAEliminar(null)}
                disabled={isPending}
                className="flex-1 py-2.5 rounded-xl border border-stone-light text-stone hover:text-forest text-xs font-medium cursor-pointer transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  startTransition(async () => {
                    const res = await eliminarAliadoAdminAction(aliadoAEliminar.id);
                    if (!res.success) {
                      alert(res.error || "No se pudo eliminar el aliado.");
                    } else {
                      setAliadoAEliminar(null);
                      router.refresh();
                    }
                  });
                }}
                disabled={isPending}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer text-center"
              >
                {isPending ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Mensajes Masivos de WhatsApp con Aliados Seleccionados */}
      {modalMasivoAbierto && (
        <ModalDifusionWhatsApp
          aliados={aliados}
          abiertoExterno={modalMasivoAbierto}
          onCerrarExterno={() => setModalMasivoAbierto(false)}
          idsPreseleccionados={idsSeleccionados}
          ocultarBotonTrigger={true}
        />
      )}

      {/* Modal de Ficha JSON Estandarizada del Aliado */}
      {aliadoParaJson && (
        <ModalFichaJsonAliado
          aliado={aliadoParaJson}
          locale={locale}
          metricasDinamicas={metricasDinamicas}
          onClose={() => setAliadoParaJson(null)}
        />
      )}

      {/* Modal QR Ficha Directa desde /admin/aliados (PNG 800x800 + selector si hay varias fichas) */}
      {aliadoParaQr && (() => {
        const zSlug = aliadoParaQr.zonaSlug || "minca";
        const slugNegocio =
          (aliadoParaQr.nombre || "aliado")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "aliado";
        const evSel =
          aliadoParaQr.eventos?.find((e) => e.id === eventoIdParaQr) ||
          aliadoParaQr.eventos?.find((e) => e.activo) ||
          aliadoParaQr.eventos?.[0];
        const evId = evSel?.id || "";
        const evSegmento = evSel?.slug || evId;
        const urlQr = `https://padonde.lat/es/${zSlug}/${evSegmento}?utm_source=recepcion&utm_medium=qr_${slugNegocio}`;
        const evs = aliadoParaQr.eventos || [];

        return (
          <div className="relative">
            {evs.length > 1 && (
              <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[60] bg-white border border-forest/30 rounded-2xl shadow-lg px-3 py-2 flex items-center gap-2 max-w-[92vw]">
                <span className="text-[11px] font-bold text-forest shrink-0">
                  Elegir ficha:
                </span>
                <select
                  value={evId}
                  onChange={(e) => setEventoIdParaQr(e.target.value)}
                  className="text-xs bg-cream border border-stone-light rounded-xl px-2 py-1 text-forest font-medium max-w-[260px] truncate outline-none cursor-pointer"
                >
                  {evs.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.activo ? "🟢" : "⏸️"} {ev.titulo}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <ModalAficheImprimible
              isOpen={true}
              onClose={() => setAliadoParaQr(null)}
              puntoNombre={aliadoParaQr.nombre}
              urlDestino={urlQr}
              srcParam={slugNegocio}
              qrImageUrl={`https://api.qrserver.com/v1/create-qr-code/?size=800x800&margin=10&data=${encodeURIComponent(
                urlQr
              )}`}
            />
          </div>
        );
      })()}
    </div>
  );
}
