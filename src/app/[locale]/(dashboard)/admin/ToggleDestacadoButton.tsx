"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "@/i18n/routing";
import {
  toggleEventoDestacadoAction,
  actualizarOrdenDestacadoAction,
  actualizarDestacadoHastaAction,
} from "./actions";
import {
  calcularDestacadoHastaColombiaISO,
  fechaYMDADestacadoHastaISO,
  getFechaYMDColombia,
} from "@/lib/utils";

function formatEtiquetaHasta(iso: string | null): string {
  if (!iso) return "Indefinido";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "Indefinido";
    return new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      day: "numeric",
      month: "short",
    }).format(d);
  } catch {
    return "Indefinido";
  }
}

export function ToggleDestacadoButton({
  eventoId,
  destacadoInicial,
  ordenInicial = 99,
  destacadoHastaInicial = null,
}: {
  eventoId: string;
  destacadoInicial: boolean;
  ordenInicial?: number | null;
  destacadoHastaInicial?: string | null;
}) {
  const [destacado, setDestacado] = useState(destacadoInicial);
  const [orden, setOrden] = useState<number>(() => {
    const n = Number(ordenInicial);
    return [1, 2, 3].includes(n) ? n : 99;
  });
  const [destacadoHasta, setDestacadoHasta] = useState<string | null>(
    destacadoHastaInicial || null
  );
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const popoverRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    setDestacado(destacadoInicial);
  }, [destacadoInicial]);

  useEffect(() => {
    setDestacadoHasta(destacadoHastaInicial || null);
  }, [destacadoHastaInicial]);

  useEffect(() => {
    if (!popoverOpen) return;
    function onDocClick(ev: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(ev.target as Node)) {
        setPopoverOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [popoverOpen]);

  const estaVencido =
    destacado &&
    Boolean(destacadoHasta) &&
    new Date(destacadoHasta!).getTime() < Date.now();

  const fechaInputValue = destacadoHasta
    ? getFechaYMDColombia(new Date(destacadoHasta))
    : "";

  function handleToggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    const nuevoEstado = !destacado;
    setDestacado(nuevoEstado);

    startTransition(async () => {
      const res = await toggleEventoDestacadoAction(eventoId, nuevoEstado);
      if (!res.success) {
        setDestacado(!nuevoEstado);
      } else {
        router.refresh();
      }
    });
  }

  function handleOrdenChange(e: React.ChangeEvent<HTMLSelectElement>) {
    e.stopPropagation();
    const nuevoOrden = Number(e.target.value) || 99;
    const ordenAnterior = orden;
    setOrden(nuevoOrden);

    startTransition(async () => {
      const res = await actualizarOrdenDestacadoAction(eventoId, nuevoOrden);
      if (!res.success) {
        setOrden(ordenAnterior);
      } else {
        router.refresh();
      }
    });
  }

  function guardarHasta(nuevoIso: string | null) {
    const anterior = destacadoHasta;
    setDestacadoHasta(nuevoIso);
    setPopoverOpen(false);

    startTransition(async () => {
      const res = await actualizarDestacadoHastaAction(eventoId, nuevoIso);
      if (!res.success) {
        setDestacadoHasta(anterior);
      } else {
        router.refresh();
      }
    });
  }

  return (
    <div
      ref={popoverRef}
      className="relative inline-flex items-center gap-1 shrink-0 flex-wrap justify-end"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={handleToggle}
        disabled={isPending}
        title={
          destacado
            ? "Clic para retirar de la sección destacada"
            : "Clic para promover a destacado (máxima visibilidad)"
        }
        className={[
          "px-2.5 py-1 rounded-full text-xs font-sans font-medium transition-all duration-150 cursor-pointer flex items-center gap-1 shrink-0",
          estaVencido
            ? "bg-rose-100 text-rose-800 border border-rose-300 hover:bg-rose-200 font-semibold"
            : destacado
            ? "bg-terra text-white hover:bg-terra-dark shadow-2xs font-semibold"
            : "bg-white text-stone border border-stone-light hover:border-forest/40 hover:text-forest",
        ].join(" ")}
      >
        <span>{isPending ? "..." : estaVencido ? "★" : destacado ? "⭐" : "☆"}</span>
        <span className="text-[11px]">
          {isPending
            ? "Guardando"
            : estaVencido
            ? "Destacado vencido"
            : destacado
            ? "Destacado"
            : "Destacar"}
        </span>
      </button>

      {destacado && (
        <>
          <label
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-sans font-semibold shadow-2xs"
            title="Definir posición manual (#1, #2, #3 o Auto) en la cartelera pública"
          >
            <span className="text-[10px] text-amber-800/80 hidden sm:inline">
              Posición:
            </span>
            <select
              value={orden}
              onChange={handleOrdenChange}
              disabled={isPending}
              className="bg-transparent text-amber-950 font-bold text-[11px] focus:outline-none cursor-pointer pr-0.5"
            >
              <option value={1}>#1</option>
              <option value={2}>#2</option>
              <option value={3}>#3</option>
              <option value={99}>Auto</option>
            </select>
          </label>

          <button
            type="button"
            disabled={isPending}
            onClick={() => setPopoverOpen((v) => !v)}
            title="Programar fecha límite del destacado"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-sans font-semibold shadow-2xs cursor-pointer transition-colors ${
              estaVencido
                ? "bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100"
                : destacadoHasta
                ? "bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                : "bg-white border-stone-light text-stone hover:text-forest"
            }`}
          >
            <span>{estaVencido ? "⏰" : "⏳"}</span>
            <span>
              {destacadoHasta
                ? `${estaVencido ? "Expiró" : "Hasta"} ${formatEtiquetaHasta(destacadoHasta)}`
                : "Indefinido"}
            </span>
          </button>
        </>
      )}

      {popoverOpen && destacado && (
        <div className="absolute right-0 top-full mt-1.5 z-40 w-64 rounded-2xl bg-white border border-stone-light shadow-xl p-3 space-y-2.5 text-left font-sans">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-forest">
              ⏳ Vigencia del Destacado
            </span>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              className="text-xs text-stone hover:text-forest cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {[
              { label: "Fin de semana (3d)", dias: 3 },
              { label: "1 semana (7d)", dias: 7 },
              { label: "15 días", dias: 15 },
              { label: "1 mes (30d)", dias: 30 },
            ].map((opt) => (
              <button
                key={opt.dias}
                type="button"
                onClick={() =>
                  guardarHasta(calcularDestacadoHastaColombiaISO(opt.dias))
                }
                className="px-2 py-1.5 rounded-xl bg-cream hover:bg-forest hover:text-white text-forest text-[11px] font-semibold border border-stone-light/70 transition-colors cursor-pointer text-center"
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="pt-1.5 border-t border-stone-light/50 space-y-1">
            <label className="block text-[10px] font-bold uppercase text-stone">
              Fecha exacta (Colombia)
            </label>
            <input
              type="date"
              value={fechaInputValue}
              onChange={(e) => {
                const iso = fechaYMDADestacadoHastaISO(e.target.value);
                if (iso) guardarHasta(iso);
              }}
              className="w-full px-2.5 py-1.5 rounded-xl border border-stone-light text-xs text-forest bg-cream/40"
            />
          </div>

          <button
            type="button"
            onClick={() => guardarHasta(null)}
            className="w-full py-1.5 rounded-xl border border-stone-light/80 bg-white hover:bg-stone-50 text-[11px] font-semibold text-stone cursor-pointer"
          >
            ∞ Dejar Indefinido
          </button>
        </div>
      )}
    </div>
  );
}
