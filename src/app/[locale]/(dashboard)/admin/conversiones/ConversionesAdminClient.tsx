"use client";

import { useState, useMemo } from "react";
import { useRouter } from "@/i18n/routing";

export interface ConversionRow {
  id: string;
  created_at: string;
  ubicacion: string | null;
  valor_estimado_cop: number | null;
  codigo_ref: string | null;
  ip_hash: string | null;
  dispositivo_tipo: string | null;
  aliadoNombre: string;
  planTitulo: string;
}

interface ConversionDisplayRow extends ConversionRow {
  repeticiones: number;
}

interface ConversionesAdminClientProps {
  rows: ConversionRow[];
  desdeInicial: string;
  hastaInicial: string;
}

const ORIGEN_LABELS: Record<string, string> = {
  detalle_evento: "Detalle del plan",
  detalle: "Detalle del plan",
  tarjeta_feed: "Cartelera principal",
  tarjeta: "Cartelera principal",
  cotizador_hospedaje: "Cotizador hospedaje",
  carta_digital: "Carta digital",
  carta_pedido: "Pedido carta digital",
  ver_lista_mesa: "En mesa (Ver lista)",
  tarifario_oficial: "Tarifario transporte",
  servicios_esenciales: "Servicios esenciales",
};

function formatFechaColombia(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getDiaColombia(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Bogota",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function ConversionesAdminClient({
  rows,
  desdeInicial,
  hastaInicial,
}: ConversionesAdminClientProps) {
  const router = useRouter();
  const [desde, setDesde] = useState(desdeInicial);
  const [hasta, setHasta] = useState(hastaInicial);
  const [filtroAliado, setFiltroAliado] = useState("todos");
  const [filtroOrigen, setFiltroOrigen] = useState("todos");
  const [filtroDispositivo, setFiltroDispositivo] = useState("todos");
  const [busqueda, setBusqueda] = useState("");
  const [agruparRepetidos, setAgruparRepetidos] = useState(true);

  const aliadosUnicos = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      if (r.aliadoNombre) set.add(r.aliadoNombre);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
  }, [rows]);

  const origenesUnicos = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      if (r.ubicacion) set.add(r.ubicacion);
    }
    return Array.from(set).sort();
  }, [rows]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return rows.filter((r) => {
      if (filtroAliado !== "todos" && r.aliadoNombre !== filtroAliado) return false;
      if (filtroOrigen !== "todos" && r.ubicacion !== filtroOrigen) return false;
      if (filtroDispositivo !== "todos" && (r.dispositivo_tipo || "otro") !== filtroDispositivo) {
        return false;
      }
      if (q) {
        const haystack = `${r.aliadoNombre} ${r.planTitulo} ${r.codigo_ref || ""} ${
          r.ip_hash || ""
        } ${r.ubicacion || ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [rows, filtroAliado, filtroOrigen, filtroDispositivo, busqueda]);

  const visibles = useMemo<ConversionDisplayRow[]>(() => {
    if (!agruparRepetidos) {
      return filtrados.map((r) => ({ ...r, repeticiones: 1 }));
    }
    const grouped = new Map<string, ConversionDisplayRow>();
    for (const r of filtrados) {
      // Sin ip_hash no podemos saber si es el mismo dispositivo; se conserva individual
      const key = r.ip_hash
        ? `${getDiaColombia(r.created_at)}|${r.ip_hash}|${r.dispositivo_tipo || ""}|${r.aliadoNombre}|${r.planTitulo}`
        : r.id;
      const existing = grouped.get(key);
      if (existing) {
        existing.repeticiones += 1;
      } else {
        grouped.set(key, { ...r, repeticiones: 1 });
      }
    }
    return Array.from(grouped.values());
  }, [filtrados, agruparRepetidos]);

  const kpis = useMemo(() => {
    const ips = new Set<string>();
    let valorTotal = 0;
    for (const r of visibles) {
      if (r.ip_hash) ips.add(r.ip_hash);
      if (r.valor_estimado_cop && r.valor_estimado_cop > 0) {
        valorTotal += r.valor_estimado_cop;
      }
    }
    return {
      totalClics: visibles.length,
      turistasUnicos: ips.size,
      valorTotal,
    };
  }, [visibles]);

  const handleConsultarFechas = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/admin/conversiones?desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}`);
  };

  const handleDescargarCsv = () => {
    const headers = [
      "Fecha_Hora_Colombia",
      "Aliado",
      "Plan_Descripcion",
      "Valor_Ref_COP",
      "Codigo_Ref",
      "Origen",
      "Dispositivo",
      "IP_Hash",
      "Repeticiones",
    ];
    const esc = (v: string | number | null | undefined) =>
      `"${String(v ?? "").replace(/"/g, '""')}"`;

    const lines = visibles.map((r) =>
      [
        formatFechaColombia(r.created_at),
        r.aliadoNombre,
        r.planTitulo,
        r.valor_estimado_cop ?? "",
        r.codigo_ref ?? "",
        ORIGEN_LABELS[r.ubicacion || ""] || r.ubicacion || "",
        r.dispositivo_tipo || "",
        r.ip_hash || "",
        r.repeticiones,
      ]
        .map(esc)
        .join(",")
    );

    const csv = "\uFEFF" + [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `conversiones-padonde-${desde}-a-${hasta}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Selector de rango de fechas (consulta bajo demanda) */}
      <form
        onSubmit={handleConsultarFechas}
        className="bg-white rounded-2xl border border-stone-light/80 p-3.5 shadow-2xs flex flex-wrap items-end gap-3"
      >
        <div className="space-y-1">
          <label className="block text-[11px] font-bold text-forest">Desde</label>
          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-xl border border-stone-light bg-cream text-forest font-medium"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-[11px] font-bold text-forest">Hasta</label>
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-xl border border-stone-light bg-cream text-forest font-medium"
          />
        </div>
        <button
          type="submit"
          className="px-3.5 py-2 rounded-xl bg-forest hover:bg-forest/90 text-white text-xs font-bold cursor-pointer"
        >
          🔍 Consultar fechas
        </button>

        <button
          type="button"
          onClick={handleDescargarCsv}
          disabled={visibles.length === 0}
          className="ml-auto px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 disabled:opacity-45 text-forest border border-stone-light text-xs font-semibold cursor-pointer"
        >
          📥 Descargar Excel (.csv)
        </button>
      </form>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-stone-light/80 p-3.5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase text-stone">
            {agruparRepetidos ? "Clics únicos (agrupados)" : "Total alertas / clics"}
          </p>
          <p className="text-2xl font-extrabold text-forest mt-0.5">
            {kpis.totalClics}
            {agruparRepetidos && filtrados.length > visibles.length && (
              <span className="ml-1.5 text-xs font-semibold text-stone">
                de {filtrados.length} brutos
              </span>
            )}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-light/80 p-3.5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase text-stone">Turistas únicos (IP hash)</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-0.5">{kpis.turistasUnicos}</p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-light/80 p-3.5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase text-stone">Valor ref. acumulado</p>
          <p className="text-2xl font-extrabold text-forest mt-0.5">
            ${kpis.valorTotal.toLocaleString("es-CO")}{" "}
            <span className="text-xs font-semibold text-stone">COP</span>
          </p>
        </div>
      </div>

      {/* Filtros en cliente (0ms) */}
      <div className="bg-white rounded-2xl border border-stone-light/80 p-3.5 shadow-2xs grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <select
          value={filtroAliado}
          onChange={(e) => setFiltroAliado(e.target.value)}
          className="text-xs px-2.5 py-2 rounded-xl border border-stone-light bg-cream text-forest font-medium"
        >
          <option value="todos">Todos los aliados ({aliadosUnicos.length})</option>
          {aliadosUnicos.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <select
          value={filtroOrigen}
          onChange={(e) => setFiltroOrigen(e.target.value)}
          className="text-xs px-2.5 py-2 rounded-xl border border-stone-light bg-cream text-forest font-medium"
        >
          <option value="todos">Todos los orígenes</option>
          {origenesUnicos.map((o) => (
            <option key={o} value={o}>
              {ORIGEN_LABELS[o] || o}
            </option>
          ))}
        </select>

        <select
          value={filtroDispositivo}
          onChange={(e) => setFiltroDispositivo(e.target.value)}
          className="text-xs px-2.5 py-2 rounded-xl border border-stone-light bg-cream text-forest font-medium"
        >
          <option value="todos">Todos los dispositivos</option>
          <option value="iphone">iPhone</option>
          <option value="android">Android</option>
          <option value="desktop">Desktop</option>
          <option value="otro">Otro</option>
        </select>

        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar plan, #PD-..., aliado..."
          className="text-xs px-3 py-2 rounded-xl border border-stone-light bg-cream text-forest placeholder:text-stone"
        />

        <label className="sm:col-span-4 flex items-center gap-2 pt-1 text-xs text-forest font-semibold cursor-pointer select-none">
          <input
            type="checkbox"
            checked={agruparRepetidos}
            onChange={(e) => setAgruparRepetidos(e.target.checked)}
            className="w-4 h-4 accent-forest rounded cursor-pointer"
          />
          <span>Agrupar repetidos (1 por dispositivo/plan al día)</span>
          <span className="text-[11px] font-normal text-stone">
            — evita sumar múltiples clics seguidos del mismo ID en el mismo plan
          </span>
        </label>
      </div>

      {/* Listado */}
      {visibles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-light/80 p-8 text-center text-xs text-stone">
          No hay conversiones registradas para los filtros seleccionados.
        </div>
      ) : (
        <div className="space-y-2">
          {visibles.map((r) => (
            <article
              key={r.id}
              className="bg-white rounded-2xl border border-stone-light/80 p-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-mono font-bold text-forest">
                    {formatFechaColombia(r.created_at)}
                  </span>
                  {r.codigo_ref && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold">
                      🏷️ {r.codigo_ref}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-dark font-medium">
                    {ORIGEN_LABELS[r.ubicacion || ""] || r.ubicacion || "general"}
                  </span>
                  {r.dispositivo_tipo && (
                    <span className="px-2 py-0.5 rounded-full bg-cream text-stone border border-stone-light/80">
                      {r.dispositivo_tipo}
                    </span>
                  )}
                  {r.repeticiones > 1 && (
                    <span
                      className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold"
                      title="Clics repetidos del mismo dispositivo/IP en este plan el mismo día"
                    >
                      ×{r.repeticiones} clics
                    </span>
                  )}
                </div>

                <p className="text-sm font-bold text-forest truncate">{r.aliadoNombre}</p>
                <p className="text-xs text-stone-dark">{r.planTitulo}</p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                {r.valor_estimado_cop && r.valor_estimado_cop > 0 ? (
                  <span className="text-sm font-extrabold font-mono text-forest">
                    ${r.valor_estimado_cop.toLocaleString("es-CO")} COP
                  </span>
                ) : (
                  <span className="text-xs text-stone">A consultar</span>
                )}
                {r.ip_hash && (
                  <span className="text-[10px] font-mono text-stone" title="Huella anónima SHA-256">
                    ID: {r.ip_hash.slice(0, 8)}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
