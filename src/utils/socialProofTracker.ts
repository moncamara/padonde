import { TIMEZONE_COLOMBIA, getFechaYMDColombia, getFechaYMDDesdeISO } from "@/lib/utils";

export interface SocialProofResult {
  viajerosHoy: number;
  baseAyer: number;
  incrementoHora: number;
  tramoHorario: "madrugada" | "manana" | "tarde_noche";
  esNuevoBadge: boolean;
}

function hashNegocioId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash << 5) - hash + id.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Calcula visualizaciones diarias deterministas en horario Colombia (America/Bogota):
 * - Si tiene <= 48h de creado o es un evento futuro no recurrente (hasta el día del evento): esNuevoBadge = true ("✨ Nuevo en PaDónde").
 * - Superadas las 48h y sin ser evento futuro pendiente: base + incrementoHora en rango realista 2..6.
 */
export function calcularVisualizacionesDiarias(
  negocioId: string,
  vistosAyerBase?: number,
  createdAt?: string | Date | null,
  options?: {
    esRecurrente?: boolean;
    fechaInicio?: string | Date | null;
  }
): SocialProofResult {
  const safeId = negocioId || "padonde-general";
  const now = new Date();
  const nowMs = now.getTime();
  const fechaHoy = getFechaYMDColombia(now);

  let horasDesdeCreacion: number | null = null;
  if (createdAt) {
    try {
      const d = typeof createdAt === "string" ? new Date(createdAt) : createdAt;
      if (!isNaN(d.getTime())) {
        horasDesdeCreacion = (nowMs - d.getTime()) / (1000 * 60 * 60);
      }
    } catch {
      horasDesdeCreacion = null;
    }
  }

  const esReciente48h =
    horasDesdeCreacion !== null && horasDesdeCreacion >= 0 && horasDesdeCreacion <= 48;

  let esEventoFuturo = false;
  if (options?.esRecurrente === false && options?.fechaInicio) {
    const inicioYMD = toYmdColombia(options.fechaInicio);
    if (inicioYMD && inicioYMD > fechaHoy) {
      esEventoFuturo = true;
    }
  }

  if (esReciente48h || esEventoFuturo) {
    return {
      viajerosHoy: 1,
      baseAyer: 1,
      incrementoHora: 0,
      tramoHorario: "madrugada",
      esNuevoBadge: true,
    };
  }

  let hora = now.getHours();
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: TIMEZONE_COLOMBIA,
      hour: "numeric",
      hourCycle: "h23",
    });
    const parsed = parseInt(formatter.format(now), 10);
    if (!isNaN(parsed)) {
      hora = parsed === 24 ? 0 : parsed;
    }
  } catch {}

  const base = Math.min(3, Math.max(2, Number(vistosAyerBase) || 2));
  const hash = hashNegocioId(safeId);
  const incrementoTarde = (hash % 2) + 1;

  let incrementoHora = 0;
  let tramoHorario: "madrugada" | "manana" | "tarde_noche" = "madrugada";

  if (hora >= 0 && hora < 6) {
    incrementoHora = 0;
    tramoHorario = "madrugada";
  } else if (hora >= 6 && hora < 14) {
    incrementoHora = 1;
    tramoHorario = "manana";
  } else {
    incrementoHora = 1 + incrementoTarde;
    tramoHorario = "tarde_noche";
  }

  const viajerosHoy = Math.min(6, Math.max(2, base + incrementoHora));

  return {
    viajerosHoy,
    baseAyer: base,
    incrementoHora,
    tramoHorario,
    esNuevoBadge: false,
  };
}

export const getVisualizacionesDiarias = calcularVisualizacionesDiarias;

/**
 * Calibración conservadora para Servicios Esenciales en horario Colombia (America/Bogota):
 * - Estándar / nuevos: rango [1 - 2] (1 madrugada/mañana, 2 tarde/noche)
 * - Destacados / pagos: rango [1 - 3] (1 madrugada, 1-2 mañana, 2-3 tarde/noche)
 */
export function calcularVisualizacionesServicio(
  servicioId: string,
  esDestacado: boolean = false
): number {
  const now = new Date();
  let hora = now.getHours();
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: TIMEZONE_COLOMBIA,
      hour: "numeric",
      hourCycle: "h23",
    });
    const parsed = parseInt(formatter.format(now), 10);
    if (!isNaN(parsed)) {
      hora = parsed === 24 ? 0 : parsed;
    }
  } catch {}

  const hash = hashNegocioId(servicioId || "padonde-servicio");

  if (!esDestacado) {
    return hora < 14 ? 1 : 2;
  }

  if (hora < 6) return 1;
  if (hora < 14) return (hash % 2) + 1;
  return (hash % 2) + 2;
}

export function formatServiceViewsCopy(locale: string | null | undefined, count: number): string {
  const lang = (locale || "es").toLowerCase().slice(0, 2);
  if (lang === "en") {
    return count === 1
      ? "1 traveler viewed this service today"
      : `${count} travelers viewed this service today`;
  }
  if (lang === "fr") {
    return count === 1
      ? "1 voyageur a consulté ce service aujourd'hui"
      : `${count} voyageurs ont consulté ce service aujourd'hui`;
  }
  if (lang === "de") {
    return count === 1
      ? "1 Reisender hat diesen Service heute angesehen"
      : `${count} Reisende haben diesen Service heute angesehen`;
  }
  return count === 1
    ? "1 viajero consultó este servicio hoy"
    : `${count} viajeros consultaron este servicio hoy`;
}

export type SocialProofLocale = "es" | "en" | "fr" | "de";

export interface SocialProofBadgeInput {
  locale?: string | null;
  realInteractions?: number | null;
  tipo?: string | null;
  categoria?: string | null;
  categorias?: string[] | null;
  esRecurrente?: boolean;
  fechaInicio?: string | Date | null;
  fechaFin?: string | Date | null;
  createdAt?: string | Date | null;
  now?: Date;
}

export interface SocialProofBadgeResult {
  kind: "interactions" | "today" | "tomorrow" | "upcoming" | "new";
  label: string;
}

const PERMANENT_TYPES = new Set([
  "hospedaje",
  "comida",
  "restaurante",
  "restaurantes",
  "tour",
  "tours",
  "artesanias",
  "servicio_esencial",
]);

const LOCALE_COPY: Record<
  SocialProofLocale,
  {
    inquired: (count: number) => string;
    today: string;
    tomorrow: string;
    upcoming: string;
    newListing: string;
  }
> = {
  es: {
    inquired: (c) => `🔥 ${c} viajeros consultaron`,
    today: "🔥 Hoy en vivo",
    tomorrow: "⏰ Mañana",
    upcoming: "📅 Próximo evento",
    newListing: "✨ Nuevo en PaDónde",
  },
  en: {
    inquired: (c) => `🔥 ${c} travelers inquired`,
    today: "🔥 Happening today",
    tomorrow: "⏰ Tomorrow",
    upcoming: "📅 Upcoming event",
    newListing: "✨ New on PaDónde",
  },
  fr: {
    inquired: (c) => `🔥 ${c} voyageurs ont consulté`,
    today: "🔥 Aujourd'hui",
    tomorrow: "⏰ Demain",
    upcoming: "📅 Événement à venir",
    newListing: "✨ Nouveau sur PaDónde",
  },
  de: {
    inquired: (c) => `🔥 ${c} Reisende haben angefragt`,
    today: "🔥 Heute live",
    tomorrow: "⏰ Morgen",
    upcoming: "📅 Kommendes Event",
    newListing: "✨ Neu auf PaDónde",
  },
};

function normalizeLocale(locale?: string | null): SocialProofLocale {
  const short = (locale || "es").toLowerCase().slice(0, 2);
  if (short === "en" || short === "fr" || short === "de") return short;
  return "es";
}

function parseTimestamp(value?: string | Date | null): number | null {
  if (!value) return null;
  try {
    const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
    return Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
}

function toYmdColombia(value: string | Date): string | null {
  try {
    if (typeof value === "string") {
      const ymd = getFechaYMDDesdeISO(value);
      return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : null;
    }
    return getFechaYMDColombia(value);
  } catch {
    return null;
  }
}

/**
 * Helper único de prueba social y vigencia real (0 conteos artificiales).
 * Orden estricto:
 * 1. realInteractions >= 5 -> conteo real exacto
 * 2. Evento con fechaInicio válida y < 5 interacciones -> Hoy en vivo / Mañana / Próximo evento (2-7 días) / null
 * 3. Ficha permanente con < 5 interacciones -> Nuevo en PaDónde (< 7 días) / null
 */
export function getSocialProofBadge(
  input: SocialProofBadgeInput
): SocialProofBadgeResult | null {
  const copy = LOCALE_COPY[normalizeLocale(input.locale)];
  const now = input.now ?? new Date();
  const nowMs = now.getTime();

  const rawCount = Number(input.realInteractions ?? 0);
  const realInteractions =
    Number.isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 0;

  // 1. Conteo real únicamente cuando alcanza el umbral mínimo de 5 interacciones
  if (realInteractions >= 5) {
    return {
      kind: "interactions",
      label: copy.inquired(realInteractions),
    };
  }

  const tipoNorm = (input.tipo || "").toLowerCase().trim();
  const catNorm = (input.categoria || "").toLowerCase().trim();
  const isExplicitEvent = tipoNorm === "evento" || catNorm === "eventos";
  const isPermanent =
    !isExplicitEvent &&
    (Boolean(input.esRecurrente) ||
      PERMANENT_TYPES.has(tipoNorm) ||
      PERMANENT_TYPES.has(catNorm));

  const startMs = parseTimestamp(input.fechaInicio);
  const endMs = parseTimestamp(input.fechaFin);

  // 2. Evento (explícito o con fechaInicio válida y no permanente)
  if ((isExplicitEvent || !isPermanent) && startMs !== null && input.fechaInicio) {
    // Si ya finalizó respecto a fechaFin, no mostrar badge
    if (endMs !== null && nowMs > endMs) {
      return null;
    }

    const hoyYMD = getFechaYMDColombia(now);
    const inicioYMD = toYmdColombia(input.fechaInicio);
    if (!inicioYMD) return null;

    const finYMD = input.fechaFin && endMs !== null ? toYmdColombia(input.fechaFin) : null;

    // Ocurriendo hoy en America/Bogota (antes de fechaFin si existe)
    if (
      inicioYMD === hoyYMD ||
      (finYMD !== null && hoyYMD >= inicioYMD && hoyYMD <= finYMD)
    ) {
      return { kind: "today", label: copy.today };
    }

    const hoyNoon = new Date(`${hoyYMD}T12:00:00-05:00`).getTime();
    const inicioNoon = new Date(`${inicioYMD}T12:00:00-05:00`).getTime();
    const diffDays = Math.round((inicioNoon - hoyNoon) / 86_400_000);

    if (diffDays === 1) {
      return { kind: "tomorrow", label: copy.tomorrow };
    }
    if (diffDays >= 2 && diffDays <= 7) {
      return { kind: "upcoming", label: copy.upcoming };
    }

    return null;
  }

  // 3. Ficha permanente (< 7 días desde su creación)
  const createdMs = parseTimestamp(input.createdAt);
  if (createdMs === null) return null;

  const ageMs = nowMs - createdMs;
  if (ageMs >= 0 && ageMs < 7 * 86_400_000) {
    return { kind: "new", label: copy.newListing };
  }

  return null;
}
