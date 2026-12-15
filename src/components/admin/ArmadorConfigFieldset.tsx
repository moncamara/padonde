"use client";

import type {
  ArmadorConfig,
  ArmadorMomento,
  ArmadorNivelPresupuesto,
} from "@/lib/types";

export interface ArmadorConfigState {
  participa: boolean;
  momentos: ArmadorMomento[];
  presupuesto: ArmadorNivelPresupuesto;
  ticketPersona: string;
}

const MOMENTOS_OPCIONES: { id: ArmadorMomento; label: string }[] = [
  { id: "transporte", label: "🚐 Transporte" },
  { id: "manana", label: "☀️ Mañana / Actividad" },
  { id: "almuerzo", label: "🍽️ Almuerzo" },
  { id: "tarde", label: "🍦 Tarde / Café & Antojo" },
  { id: "noche", label: "🌙 Cena / Noche" },
  { id: "hospedaje", label: "🏡 Hospedaje" },
];

const PRESUPUESTO_OPCIONES: { id: ArmadorNivelPresupuesto; label: string }[] = [
  { id: "economico", label: "🎒 Económico" },
  { id: "confort", label: "🌿 Confort" },
  { id: "premium", label: "✨ Premium" },
];

export function armadorConfigFromMeta(
  meta: any,
  defaultMomentos: ArmadorMomento[] = [],
  defaultPresupuesto: ArmadorNivelPresupuesto = "confort"
): ArmadorConfigState {
  const cfg = meta?.armador_config as ArmadorConfig | undefined;
  const ticketRaw = cfg?.ticket_persona;
  return {
    participa: Boolean(cfg?.participa === true),
    momentos:
      Array.isArray(cfg?.momentos) && cfg.momentos.length > 0
        ? cfg.momentos
        : defaultMomentos,
    presupuesto:
      cfg?.presupuesto === "economico" ||
      cfg?.presupuesto === "confort" ||
      cfg?.presupuesto === "premium"
        ? cfg.presupuesto
        : defaultPresupuesto,
    ticketPersona:
      typeof ticketRaw === "number" && ticketRaw > 0 ? String(ticketRaw) : "",
  };
}

export function armadorStateToPayload(state: ArmadorConfigState): ArmadorConfig {
  const parsedTicket = Number(state.ticketPersona.trim());
  return {
    participa: Boolean(state.participa),
    momentos: state.momentos,
    presupuesto: state.presupuesto,
    ticket_persona:
      !Number.isNaN(parsedTicket) && parsedTicket > 0
        ? Math.round(parsedTicket)
        : null,
  };
}

interface ArmadorConfigFieldsetProps {
  value: ArmadorConfigState;
  onChange: (next: ArmadorConfigState) => void;
}

/**
 * Bloque de configuración curada (opt-in) para el Armador de Rutas en Admin.
 * Por defecto `participa` arranca en `false` para evitar falsos positivos automáticos.
 */
export function ArmadorConfigFieldset({
  value,
  onChange,
}: ArmadorConfigFieldsetProps) {
  const toggleMomento = (m: ArmadorMomento) => {
    const exists = value.momentos.includes(m);
    const nextMomentos = exists
      ? value.momentos.filter((x) => x !== m)
      : [...value.momentos, m];
    onChange({ ...value, momentos: nextMomentos });
  };

  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 font-sans">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <span className="text-xs font-bold text-forest flex items-center gap-1.5">
            <span>🧭</span> Armador de Rutas (Opt-in Curado)
          </span>
          <span className="text-[11px] text-stone block">
            Por defecto está desactivado (`false`). Actívalo solo si este aliado debe salir en el planificador y define en qué momentos participa.
          </span>
        </div>

        <button
          type="button"
          onClick={() => onChange({ ...value, participa: !value.participa })}
          className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
            value.participa
              ? "bg-emerald-600 text-white border-emerald-700 shadow-2xs"
              : "bg-white text-stone-dark border-stone-300 hover:bg-stone-100"
          }`}
        >
          {value.participa ? "✓ Incluido" : "Excluido"}
        </button>
      </div>

      {value.participa && (
        <div className="pt-2 border-t border-slate-200/80 space-y-3">
          <div>
            <label className="block text-[11px] font-semibold text-forest mb-1.5">
              ¿En qué bloques del día puede aparecer?
            </label>
            <div className="flex flex-wrap gap-1.5">
              {MOMENTOS_OPCIONES.map((opt) => {
                const active = value.momentos.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleMomento(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                      active
                        ? "bg-forest text-white border-forest"
                        : "bg-white text-stone-dark border-stone-200 hover:border-forest/40"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-forest mb-1">
                Nivel de Presupuesto:
              </label>
              <select
                value={value.presupuesto}
                onChange={(e) =>
                  onChange({
                    ...value,
                    presupuesto: e.target.value as ArmadorNivelPresupuesto,
                  })
                }
                className="w-full p-2 text-xs bg-white rounded-xl border border-slate-300 text-forest outline-none focus:ring-1 focus:ring-forest"
              >
                {PRESUPUESTO_OPCIONES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-forest mb-1">
                Ticket promedio real / persona (COP, opcional):
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={value.ticketPersona}
                onChange={(e) =>
                  onChange({ ...value, ticketPersona: e.target.value })
                }
                placeholder="Vacío = precio/menú o 'A la carta'"
                className="w-full p-2 text-xs bg-white rounded-xl border border-slate-300 text-forest outline-none focus:ring-1 focus:ring-forest"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
