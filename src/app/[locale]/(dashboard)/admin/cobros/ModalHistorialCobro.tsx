"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { FilaCobroCalculada } from "@/lib/types";
import { corregirPagoEnHistorialAction } from "./actions";

export interface AnuncioHistorialItem {
  id: string;
  titulo: string;
  fecha: string;
  activo: boolean;
  vigente?: boolean;
}

export interface HistorialAliadoCobro {
  fecha_ingreso: string;
  dias_activo: number;
  total_anuncios_historicos: number;
  anuncios_activos_hoy: number;
  listado_anuncios: AnuncioHistorialItem[];
}

interface ModalHistorialCobroProps {
  aliado: FilaCobroCalculada | null;
  historial?: HistorialAliadoCobro | null;
  isOpen: boolean;
  onClose: () => void;
}

interface PagoRegistradoParsed {
  lineaOriginal: string;
  fecha: string;
  metodo: string;
  concepto?: string;
  valor: string;
  comentario?: string;
}

function parsearPagosYNotas(notasAcuerdo?: string | null): {
  pagos: PagoRegistradoParsed[];
  notasGenerales: string[];
} {
  if (!notasAcuerdo || typeof notasAcuerdo !== "string") {
    return { pagos: [], notasGenerales: [] };
  }

  const pagos: PagoRegistradoParsed[] = [];
  const notasGenerales: string[] = [];

  const lineas = notasAcuerdo
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const linea of lineas) {
    // Formato: [Renovación YYYY-MM-DD | METODO | (Concepto opcional | ) $MONTO COP] - Comentario opcional
    const match = linea.match(/^\[Renovaci[oó]n\s+([^\]]+)\](?:\s*-\s*(.*))?$/i);
    if (match) {
      const partes = match[1]
        .split("|")
        .map((p) => p.trim())
        .filter(Boolean);
      const fecha = partes[0] || "—";
      const metodo = partes[1] || "Pago";
      let concepto: string | undefined;
      let valor = "—";
      if (partes.length >= 4) {
        concepto = partes.slice(2, partes.length - 1).join(" · ");
        valor = partes[partes.length - 1];
      } else if (partes.length === 3) {
        valor = partes[2];
      }
      const comentario = match[2]?.trim() || undefined;
      pagos.push({ lineaOriginal: linea, fecha, metodo, concepto, valor, comentario });
      continue;
    }

    // Limpiar tags técnicos internos como [MENU_DIGITAL:...]
    const limpia = linea.replace(/\[MENU_DIGITAL:[^\]]+\]/gi, "").trim();
    if (limpia) {
      notasGenerales.push(limpia);
    }
  }

  return { pagos, notasGenerales };
}

const BADGE_ESTADO: Record<string, { label: string; cls: string }> = {
  al_dia: { label: "✅ Al Día", cls: "bg-emerald-100 text-emerald-900 border-emerald-300" },
  por_vencer: { label: "⏳ Por Vencer", cls: "bg-amber-100 text-amber-900 border-amber-300" },
  vencido: { label: "🔴 Vencido", cls: "bg-red-100 text-red-800 border-red-300" },
  en_cortesia: { label: "🎁 En Cortesía", cls: "bg-sky-100 text-sky-900 border-sky-300" },
  pausado: { label: "⏸️ Pausado", cls: "bg-stone-100 text-stone-700 border-stone-300" },
};

export function ModalHistorialCobro({
  aliado,
  historial,
  isOpen,
  onClose,
}: ModalHistorialCobroProps) {
  const router = useRouter();
  const [copiado, setCopiado] = useState(false);
  const [notasLocales, setNotasLocales] = useState<string | null>(null);
  const [editandoIdx, setEditandoIdx] = useState<number | null>(null);
  const [editFecha, setEditFecha] = useState("");
  const [editComentario, setEditComentario] = useState("");
  const [guardandoPago, setGuardandoPago] = useState(false);

  // Reiniciar estado local cada vez que cambia el aliado o se cierra/abre el modal
  useEffect(() => {
    setNotasLocales(null);
    setEditandoIdx(null);
    setEditFecha("");
    setEditComentario("");
    setCopiado(false);
  }, [aliado?.acuerdo_id, aliado?.negocio_id, isOpen]);

  if (!isOpen || !aliado) return null;

  const fechaIngreso =
    historial?.fecha_ingreso ||
    (aliado.fecha_registro_app
      ? new Date(aliado.fecha_registro_app).toLocaleDateString("es-CO", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "America/Bogota",
        })
      : "—");

  const diasActivo =
    historial?.dias_activo ??
    Math.max(
      1,
      Math.floor(
        (Date.now() - new Date(aliado.fecha_registro_app || Date.now()).getTime()) / 86400000
      )
    );

  const totalAnuncios = historial?.total_anuncios_historicos ?? 0;
  const activosHoy = historial?.anuncios_activos_hoy ?? 0;
  const listado = historial?.listado_anuncios || [];
  const tarifaStr = `$${Number(aliado.tarifa_pactada_cop || 0).toLocaleString("es-CO")} COP`;
  const modalidadStr = aliado.modalidad === "mensual" ? "Mensual" : "Trimestral";
  const proximoCorte = aliado.proximo_cobro ? aliado.proximo_cobro.split("T")[0] : "—";
  const badge = BADGE_ESTADO[aliado.estado_calculado] || BADGE_ESTADO.en_cortesia;
  const { pagos, notasGenerales } = parsearPagosYNotas(
    notasLocales !== null ? notasLocales : aliado.notas_acuerdo
  );

  const handleGuardarEdicionPago = async (p: PagoRegistradoParsed) => {
    if (!aliado.acuerdo_id || !/^\d{4}-\d{2}-\d{2}$/.test(editFecha)) return;
    setGuardandoPago(true);
    const cabecera = [editFecha, p.metodo, p.concepto, p.valor].filter(Boolean).join(" | ");
    const nuevaLinea = `[Renovación ${cabecera}]${editComentario.trim() ? ` - ${editComentario.trim()}` : ""}`;
    const res = await corregirPagoEnHistorialAction({
      acuerdoId: aliado.acuerdo_id,
      lineaOriginal: p.lineaOriginal,
      nuevaLinea,
    });
    setGuardandoPago(false);
    if (res.success && res.acuerdo) {
      setNotasLocales(res.acuerdo.notas_acuerdo || "");
      setEditandoIdx(null);
      router.refresh();
    }
  };

  const handleEliminarPago = async (p: PagoRegistradoParsed) => {
    if (!aliado.acuerdo_id || guardandoPago) return;
    setGuardandoPago(true);
    const res = await corregirPagoEnHistorialAction({
      acuerdoId: aliado.acuerdo_id,
      lineaOriginal: p.lineaOriginal,
      nuevaLinea: null,
    });
    setGuardandoPago(false);
    if (res.success && res.acuerdo) {
      setNotasLocales(res.acuerdo.notas_acuerdo || "");
      setEditandoIdx(null);
      router.refresh();
    }
  };

  const resumenWhatsApp = `🧾 *Resumen de Cuenta PaDónde — ${aliado.negocio_nombre}* (${aliado.zona_nombre || "PaDónde"})

📅 *Antigüedad:* En plataforma desde *${fechaIngreso}* (${diasActivo} días de presencia continua).
📣 *Gestión realizada:* *${totalAnuncios}* anuncio(s) publicado(s) (${activosHoy} vigente(s) hoy).
🌍 *Alcance:* Vitrina activa 24/7 en *4 idiomas (ES / EN / FR / DE)* con reservas directas a su WhatsApp (*0% comisiones*).

💳 *Liquidación (${modalidadStr}):*
• Valor del ciclo pactado: *${tarifaStr}*
• Fecha de corte / renovación: *${proximoCorte}*

📲 *Medios de pago oficiales:*
• *Nequi (Llave):* 3013010194
• *Bancolombia Ahorros:* 080 756 549 53

¡Gracias por confiar en PaDónde para impulsar tus reservas! 🌿✨`;

  async function handleCopiar() {
    try {
      await navigator.clipboard.writeText(resumenWhatsApp);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#FBF9F5] w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-stone-light shadow-2xl flex flex-col max-h-[90vh] overflow-hidden font-sans text-[#1B382B]"
      >
        {/* Cabecera */}
        <div className="p-4 sm:p-5 bg-white border-b border-stone-light/70 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-[#1B382B] truncate">
                🧾 {aliado.negocio_nombre}
              </h2>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.cls}`}>
                {badge.label}
              </span>
            </div>
            <p className="text-xs text-stone mt-0.5">
              📍 {aliado.zona_nombre || "PaDónde"} · Soporte de gestión y estado de cuenta
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-8 h-8 rounded-full bg-stone-light/40 hover:bg-stone-light text-stone hover:text-[#1B382B] flex items-center justify-center text-sm shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Cuerpo scrollable (diseñado para mostrar al dueño en celular) */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1">
          {/* Antigüedad + Gestión */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white rounded-2xl border border-stone-light/80 p-3.5 shadow-2xs">
              <p className="text-[10px] uppercase tracking-wider font-bold text-stone">
                📅 Antigüedad en PaDónde
              </p>
              <p className="font-serif text-base font-bold text-[#1B382B] mt-1">{fechaIngreso}</p>
              <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                {diasActivo} {diasActivo === 1 ? "día" : "días"} activo
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-stone-light/80 p-3.5 shadow-2xs">
              <p className="text-[10px] uppercase tracking-wider font-bold text-stone">
                📣 Gestión Realizada
              </p>
              <p className="font-serif text-base font-bold text-[#1B382B] mt-1">
                {totalAnuncios} {totalAnuncios === 1 ? "anuncio" : "anuncios"}
              </p>
              <p className="text-[11px] text-stone mt-0.5">
                {activosHoy} vigente(s) hoy
              </p>
            </div>
          </div>

          {/* Beneficios activos */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
            <span>🌍 Idiomas activos: <strong>ES / EN / FR / DE</strong></span>
            <span>💬 Canal directo WhatsApp: <strong>0% comisiones</strong></span>
          </div>

          {/* Historial de Publicaciones */}
          <div className="bg-white rounded-2xl border border-stone-light/80 p-3.5 space-y-2 shadow-2xs">
            <p className="text-[11px] uppercase tracking-wider font-bold text-stone">
              📋 Historial de Publicaciones ({listado.length})
            </p>
            {listado.length === 0 ? (
              <p className="text-xs text-stone py-2">
                Aún no hay publicaciones registradas para este aliado.
              </p>
            ) : (
              <div className="max-h-44 overflow-y-auto divide-y divide-stone-light/40 pr-1">
                {listado.map((ev) => (
                  <div
                    key={ev.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1B382B] truncate">{ev.titulo}</p>
                      <p className="text-[10px] text-stone">{ev.fecha}</p>
                    </div>
                    <span
                      className={[
                        "shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold border",
                        !ev.activo
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : ev.vigente !== false
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-stone-100 text-stone-600 border-stone-200",
                      ].join(" ")}
                    >
                      {!ev.activo
                        ? "⏸️ Pausado"
                        : ev.vigente !== false
                        ? "🟢 Vigente"
                        : "⚪ Concluido"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Historial de Pagos Registrados */}
          <div className="bg-white rounded-2xl border border-stone-light/80 p-3.5 space-y-2 shadow-2xs">
            <p className="text-[11px] uppercase tracking-wider font-bold text-stone">
              💳 Historial de Pagos Registrados ({pagos.length})
            </p>
            {pagos.length === 0 ? (
              <p className="text-xs text-stone py-1.5">
                Aún no hay pagos registrados en este acuerdo.
              </p>
            ) : (
              <div className="max-h-44 overflow-y-auto divide-y divide-stone-light/40 pr-1">
                {pagos.map((p, idx) => (
                  <div key={`${p.fecha}-${idx}`} className="py-2 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span className="font-mono font-bold text-[#1B382B]">{p.fecha}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {p.metodo}
                          {p.concepto ? ` · ${p.concepto}` : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-serif font-bold text-emerald-900">
                          {p.valor}
                        </span>
                        {aliado.acuerdo_id && (
                          <button
                            type="button"
                            onClick={() => {
                              if (editandoIdx === idx) {
                                setEditandoIdx(null);
                              } else {
                                setEditandoIdx(idx);
                                setEditFecha(p.fecha);
                                setEditComentario(p.comentario || "");
                              }
                            }}
                            title="Corregir fecha o comentario de este pago"
                            className="text-[11px] px-1.5 py-0.5 rounded-md border border-stone-light hover:bg-stone-100 cursor-pointer"
                          >
                            ✏️
                          </button>
                        )}
                      </div>
                    </div>
                    {p.comentario && editandoIdx !== idx && (
                      <p className="text-[11px] text-stone italic leading-snug">
                        💬 {p.comentario}
                      </p>
                    )}
                    {editandoIdx === idx && (
                      <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-light space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={editFecha}
                            onChange={(e) => setEditFecha(e.target.value)}
                            className="px-2 py-1 rounded-lg border border-stone-light bg-white text-[11px] font-mono text-[#1B382B]"
                          />
                          <input
                            type="text"
                            value={editComentario}
                            onChange={(e) => setEditComentario(e.target.value)}
                            placeholder="Comentario del pago"
                            className="px-2 py-1 rounded-lg border border-stone-light bg-white text-[11px] text-[#1B382B]"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={guardandoPago}
                            onClick={() => handleEliminarPago(p)}
                            className="text-[10px] text-rose-700 hover:underline font-semibold cursor-pointer"
                          >
                            🗑️ Eliminar registro
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditandoIdx(null)}
                              className="px-2.5 py-1 rounded-lg border border-stone-light bg-white text-[10px] text-stone cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={guardandoPago}
                              onClick={() => handleGuardarEdicionPago(p)}
                              className="px-2.5 py-1 rounded-lg bg-[#1B382B] text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              {guardandoPago ? "..." : "Guardar"}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {notasGenerales.length > 0 && (
              <div className="pt-2 border-t border-stone-light/50 space-y-1">
                <p className="text-[10px] uppercase tracking-wider font-bold text-stone">
                  📝 Notas del acuerdo
                </p>
                {notasGenerales.map((nota, i) => (
                  <p key={i} className="text-[11px] text-stone-dark leading-snug">
                    • {nota}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Liquidación */}
          <div className="bg-white rounded-2xl border border-[#1B382B]/20 p-3.5 flex items-center justify-between gap-3 shadow-2xs">
            <div>
              <p className="text-[10px] uppercase tracking-wider font-bold text-stone">
                💳 Liquidación ({modalidadStr})
              </p>
              <p className="font-serif text-lg font-bold text-[#1B382B]">{tarifaStr}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider font-bold text-stone">
                Fecha de corte
              </p>
              <p className="text-xs font-bold text-[#C2622D] font-mono mt-0.5">{proximoCorte}</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-stone-light/70 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopiar}
            className="flex-1 py-3 px-4 rounded-2xl bg-[#1B382B] hover:bg-[#142a20] text-[#FBF9F5] text-xs font-bold shadow-xs cursor-pointer active:scale-[0.99] transition-all flex items-center justify-center gap-2"
          >
            <span>{copiado ? "✓" : "📋"}</span>
            <span>
              {copiado
                ? "¡Resumen Copiado para WhatsApp!"
                : "Copiar Resumen de Cobro (WhatsApp)"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
