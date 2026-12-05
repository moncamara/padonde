"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { getPublicSupabaseClient } from "@/lib/supabase/public";

export interface PedidoItemCaja {
  nombre: string;
  variante?: string | null;
  cantidad: number;
  precio_cop: number;
}

export interface PedidoCaja {
  id: string;
  evento_id: string;
  negocio_id: string | null;
  fecha_dia: string;
  created_at: string;
  ubicacion: string;
  items: PedidoItemCaja[];
  subtotal_cop: number;
  propina_cop: number;
  total_cop: number;
  metodo_pago: "efectivo" | "nequi" | "tarjeta_online" | "datafono" | "final_mesa";
  estado: "pendiente" | "pagado" | "cancelado";
}

interface CajaDashboardClientProps {
  eventoId: string;
  negocioNombre: string;
  tituloEvento: string;
  zonaNombre: string;
  fechaHoy: string;
  tienePinConfigurado: boolean;
}

const METODOS_LABEL: Record<string, string> = {
  efectivo: "💵 Efectivo",
  nequi: "📲 Nequi / Transf.",
  tarjeta_online: "💳 Tarjeta Online",
  datafono: "📟 Datáfono",
  final_mesa: "🍽️ En mesa",
};

function formatCop(valor: number): string {
  return `$${Math.round(valor || 0).toLocaleString("es-CO")}`;
}

function formatHoraColombia(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function CajaDashboardClient({
  eventoId,
  negocioNombre,
  tituloEvento,
  zonaNombre,
  fechaHoy,
  tienePinConfigurado,
}: CajaDashboardClientProps) {
  const storageKey = `padonde_caja_pin_${eventoId}`;

  const fechaColombiaActual = useMemo(
    () =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Bogota",
      }).format(new Date()),
    []
  );

  const [pinInput, setPinInput] = useState("");
  const [pinValidado, setPinValidado] = useState<string | null>(null);
  const [fecha, setFecha] = useState(() => fechaColombiaActual || fechaHoy);
  const [pedidos, setPedidos] = useState<PedidoCaja[]>([]);
  const [cargando, setCargando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actualizandoId, setActualizandoId] = useState<string | null>(null);

  const cargarPedidos = useCallback(
    async (fechaConsulta: string, pinUsar: string, guardarEnSesion = false) => {
      setCargando(true);
      setErrorMsg(null);
      try {
        const supabase = getPublicSupabaseClient();
        const { data, error } = await supabase.rpc("caja_listar_pedidos", {
          p_evento_id: eventoId,
          p_fecha: fechaConsulta,
          p_pin: pinUsar.trim(),
        });

        if (error) {
          setErrorMsg("Error de conexión con la base de datos. Verifica que el SQL de caja esté ejecutado.");
          setCargando(false);
          return false;
        }

        if (!data?.ok) {
          if (data?.error === "pin_no_configurado") {
            setErrorMsg("Este restaurante aún no tiene un PIN de Caja configurado en el panel admin.");
          } else if (data?.error === "pin_invalido") {
            setErrorMsg("PIN incorrecto. Verifica los 4 a 6 dígitos con el administrador.");
            try {
              sessionStorage.removeItem(storageKey);
            } catch {}
            setPinValidado(null);
          } else {
            setErrorMsg("No se pudo validar el acceso a caja.");
          }
          setCargando(false);
          return false;
        }

        if (guardarEnSesion) {
          try {
            sessionStorage.setItem(storageKey, pinUsar.trim());
          } catch {}
        }
        setPinValidado(pinUsar.trim());
        setPedidos(Array.isArray(data.pedidos) ? data.pedidos : []);
        setCargando(false);
        return true;
      } catch {
        setErrorMsg("Ocurrió un error inesperado al consultar los pedidos.");
        setCargando(false);
        return false;
      }
    },
    [eventoId, storageKey]
  );

  // Restaurar sesión de PIN si ya se validó en esta pestaña
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        cargarPedidos(fechaHoy, saved, false);
      }
    } catch {}
  }, [storageKey, fechaHoy, cargarPedidos]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    await cargarPedidos(fecha, pinInput, true);
  };

  const handleCambiarFecha = async (nuevaFecha: string) => {
    setFecha(nuevaFecha);
    if (pinValidado) {
      await cargarPedidos(nuevaFecha, pinValidado, false);
    }
  };

  const handleCambiarEstado = async (
    pedidoId: string,
    nuevoEstado: "pagado" | "cancelado" | "pendiente"
  ) => {
    if (!pinValidado) return;
    setActualizandoId(pedidoId);
    try {
      const supabase = getPublicSupabaseClient();
      const { data, error } = await supabase.rpc("caja_actualizar_estado_pedido", {
        p_evento_id: eventoId,
        p_pedido_id: pedidoId,
        p_pin: pinValidado,
        p_estado: nuevoEstado,
      });

      if (!error && data?.ok) {
        setPedidos((prev) =>
          prev.map((p) => (p.id === pedidoId ? { ...p, estado: nuevoEstado } : p))
        );
      } else {
        setErrorMsg("No se pudo actualizar el estado del pedido.");
      }
    } catch {
      setErrorMsg("Error de red al actualizar el pedido.");
    } finally {
      setActualizandoId(null);
    }
  };

  const kpis = useMemo(() => {
    let recaudado = 0;
    let pendientes = 0;
    let countPendientes = 0;
    let countPagados = 0;
    let propinas = 0;
    const porMetodo: Record<string, number> = {
      efectivo: 0,
      nequi: 0,
      tarjeta_online: 0,
      datafono: 0,
      final_mesa: 0,
    };

    for (const p of pedidos) {
      if (p.estado === "pagado") {
        recaudado += p.total_cop || 0;
        propinas += p.propina_cop || 0;
        countPagados += 1;
        const m = p.metodo_pago || "efectivo";
        porMetodo[m] = (porMetodo[m] || 0) + (p.total_cop || 0);
      } else if (p.estado === "pendiente") {
        pendientes += p.total_cop || 0;
        countPendientes += 1;
      }
    }

    return { recaudado, pendientes, countPendientes, countPagados, propinas, porMetodo };
  }, [pedidos]);

  const descargarCsv = () => {
    const headers = [
      "Fecha",
      "Hora",
      "Ubicacion",
      "Items",
      "Subtotal_COP",
      "Propina_COP",
      "Total_COP",
      "Metodo_Pago",
      "Estado",
    ];
    const escapeCsv = (val: string | number) => {
      const s = String(val ?? "").replace(/"/g, '""');
      return `"${s}"`;
    };
    const rows = pedidos.map((p) => {
      const itemsTxt = (p.items || [])
        .map((it) => `${it.cantidad}x ${it.nombre}${it.variante ? ` (${it.variante})` : ""}`)
        .join(" | ");
      return [
        p.fecha_dia,
        formatHoraColombia(p.created_at),
        p.ubicacion,
        itemsTxt,
        p.subtotal_cop,
        p.propina_cop,
        p.total_cop,
        p.metodo_pago,
        p.estado,
      ]
        .map(escapeCsv)
        .join(",");
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = negocioNombre.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `caja-${slug}-${fecha}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const enviarCierreWhatsApp = () => {
    const lineas = [
      `📊 *CIERRE DE CAJA — ${negocioNombre}*`,
      `📅 *Fecha:* ${fecha}`,
      "",
      `✅ *Total Recaudado:* ${formatCop(kpis.recaudado)} COP (${kpis.countPagados} pedidos)`,
      `🤝 *Propinas incluidas:* ${formatCop(kpis.propinas)} COP`,
      `⏳ *Pendientes por confirmar:* ${formatCop(kpis.pendientes)} COP (${kpis.countPendientes})`,
      "",
      `*Desglose por medio de pago (Pagados):*`,
      `• Efectivo: ${formatCop(kpis.porMetodo.efectivo)}`,
      `• Nequi / Transferencia: ${formatCop(kpis.porMetodo.nequi)}`,
      `• Tarjeta Online: ${formatCop(kpis.porMetodo.tarjeta_online)}`,
      `• Datáfono: ${formatCop(kpis.porMetodo.datafono)}`,
      ...(kpis.porMetodo.final_mesa > 0
        ? [`• En mesa (sin clasificar): ${formatCop(kpis.porMetodo.final_mesa)}`]
        : []),
    ];
    window.open(
      `https://wa.me/?text=${encodeURIComponent(lineas.join("\n"))}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  if (!pinValidado) {
    return (
      <div className="min-h-screen bg-[#0D1410] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-[#16211B] border border-emerald-500/25 rounded-3xl p-6 shadow-2xl space-y-5">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-2xl mx-auto">
              🔐
            </div>
            <h1 className="font-serif text-xl font-bold text-white">Caja & Cierre Diario</h1>
            <p className="text-xs text-emerald-200/80 font-medium">
              {negocioNombre} · {zonaNombre}
            </p>
          </div>

          {!tienePinConfigurado && (
            <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200">
              Aún no se ha configurado un PIN de Caja en el panel administrativo de este menú.
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-emerald-100/90">
                Ingresa el PIN de Caja (4 a 6 dígitos)
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="••••"
                className="w-full text-center text-2xl tracking-[0.5em] font-mono py-3 px-4 rounded-2xl bg-[#0B110D] border border-emerald-500/30 text-white focus:outline-none focus:border-emerald-400"
              />
            </div>

            <button
              type="submit"
              disabled={cargando || pinInput.length < 4}
              className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#07120B] font-bold text-sm transition-colors cursor-pointer"
            >
              {cargando ? "Verificando..." : "Entrar a Caja"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#1A261E] pb-12">
      {/* Header */}
      <header className="bg-[#112419] text-white px-4 py-4 shadow-sm">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
              Panel Privado de Caja · {zonaNombre}
            </p>
            <h1 className="font-serif text-lg sm:text-xl font-bold leading-tight">
              {negocioNombre}
            </h1>
            <p className="text-[11px] text-emerald-100/70 truncate max-w-xs sm:max-w-md">
              {tituloEvento}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => cargarPedidos(fecha, pinValidado, false)}
              disabled={cargando}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-xs font-semibold text-emerald-100 cursor-pointer"
            >
              {cargando ? "⏳" : "🔄 Actualizar"}
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  sessionStorage.removeItem(storageKey);
                } catch {}
                setPinValidado(null);
                setPinInput("");
                setPedidos([]);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-white/85 cursor-pointer"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        {/* Selector de Fecha + Exportación */}
        <section className="bg-white rounded-2xl border border-stone-200 p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-[#1A261E]">📅 Día:</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => handleCambiarFecha(e.target.value)}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-stone-300 bg-stone-50 text-[#1A261E] outline-none"
            />
            {fecha !== fechaHoy && (
              <button
                type="button"
                onClick={() => handleCambiarFecha(fechaHoy)}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-bold cursor-pointer"
              >
                Hoy
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={descargarCsv}
              disabled={pedidos.length === 0}
              className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-45 text-xs font-semibold text-[#1A261E] border border-stone-300 cursor-pointer"
            >
              📥 Descargar Excel (.csv)
            </button>
            <button
              type="button"
              onClick={enviarCierreWhatsApp}
              className="px-3 py-1.5 rounded-xl bg-[#1E6B45] hover:bg-[#175536] text-xs font-semibold text-white cursor-pointer"
            >
              📲 Enviar Cierre por WhatsApp
            </button>
          </div>
        </section>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        {/* Tarjetas KPI */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
              ✅ Total Recaudado
            </p>
            <p className="text-2xl font-extrabold text-[#112419] mt-1">
              {formatCop(kpis.recaudado)} <span className="text-xs font-semibold text-stone-500">COP</span>
            </p>
            <p className="text-[11px] text-stone-500 mt-1">
              {kpis.countPagados} {kpis.countPagados === 1 ? "pedido pagado" : "pedidos pagados"}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700">
              ⏳ Pendientes por Confirmar
            </p>
            <p className="text-2xl font-extrabold text-amber-900 mt-1">
              {formatCop(kpis.pendientes)} <span className="text-xs font-semibold text-stone-500">COP</span>
            </p>
            <p className="text-[11px] text-stone-500 mt-1">
              {kpis.countPendientes} {kpis.countPendientes === 1 ? "pedido pendiente" : "pedidos pendientes"}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wide text-stone-600">
              🤝 Propinas Voluntarias
            </p>
            <p className="text-2xl font-extrabold text-[#112419] mt-1">
              {formatCop(kpis.propinas)} <span className="text-xs font-semibold text-stone-500">COP</span>
            </p>
            <p className="text-[11px] text-stone-500 mt-1">
              En pedidos ya pagados
            </p>
          </div>
        </section>

        {/* Desglose por medio de pago */}
        <section className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
          <h2 className="text-xs font-bold uppercase tracking-wide text-stone-600 mb-3">
            Desglose por Medio de Pago (Pagados)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { key: "efectivo", label: "💵 Efectivo" },
              { key: "nequi", label: "📲 Nequi / Transf." },
              { key: "tarjeta_online", label: "💳 Tarjeta Online" },
              { key: "datafono", label: "📟 Datáfono" },
            ].map((m) => (
              <div
                key={m.key}
                className="rounded-xl bg-stone-50 border border-stone-200/80 p-2.5"
              >
                <p className="text-[11px] font-medium text-stone-600">{m.label}</p>
                <p className="text-sm font-bold text-[#112419] mt-0.5">
                  {formatCop(kpis.porMetodo[m.key] || 0)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Listado de Pedidos del Día */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#112419]">
              Pedidos del {fecha} ({pedidos.length})
            </h2>
          </div>

          {cargando ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-xs text-stone-500">
              Cargando movimientos de caja...
            </div>
          ) : pedidos.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-xs text-stone-500">
              No hay pedidos registrados para esta fecha.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pedidos.map((p) => {
                const esPagado = p.estado === "pagado";
                const esCancelado = p.estado === "cancelado";
                const busy = actualizandoId === p.id;
                return (
                  <article
                    key={p.id}
                    className={`bg-white rounded-2xl border p-3.5 shadow-2xs transition-opacity ${
                      esCancelado
                        ? "border-stone-200 opacity-60"
                        : esPagado
                        ? "border-emerald-300"
                        : "border-amber-300"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-stone-700">
                            {formatHoraColombia(p.created_at)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-800 font-semibold">
                            📍 {p.ubicacion || "Sin mesa"}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                            {METODOS_LABEL[p.metodo_pago] || p.metodo_pago}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                              esPagado
                                ? "bg-emerald-100 text-emerald-800"
                                : esCancelado
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {esPagado ? "✅ Pagado" : esCancelado ? "❌ Cancelado" : "⏳ Pendiente"}
                          </span>
                        </div>

                        <ul className="text-xs text-stone-700 space-y-0.5 pt-1">
                          {(p.items || []).map((it, idx) => (
                            <li key={idx}>
                              <span className="font-semibold">{it.cantidad}x</span> {it.nombre}
                              {it.variante ? ` (${it.variante})` : ""} — {formatCop(it.precio_cop * it.cantidad)}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="text-right space-y-2 shrink-0">
                        <div>
                          <p className="text-base font-extrabold text-[#112419]">
                            {formatCop(p.total_cop)}
                          </p>
                          {p.propina_cop > 0 && (
                            <p className="text-[10px] text-stone-500">
                              Incluye {formatCop(p.propina_cop)} propina
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-1.5">
                          {!esPagado && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleCambiarEstado(p.id, "pagado")}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                            >
                              ✅ Pagado
                            </button>
                          )}
                          {!esCancelado && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleCambiarEstado(p.id, "cancelado")}
                              className="px-2 py-1.5 rounded-xl bg-stone-100 hover:bg-red-50 border border-stone-300 hover:border-red-300 text-stone-600 hover:text-red-700 text-xs font-medium cursor-pointer"
                              title="Marcar como cancelado o pedido de prueba"
                            >
                              ❌ Cancelar
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
