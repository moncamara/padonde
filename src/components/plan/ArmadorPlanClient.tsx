"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/routing";
import type { EventoConNegocio, ServicioEsencial } from "@/lib/types";
import {
  esDestacadoVigente,
  esEventoVigente,
  eventoCoincideConFiltroTiempo,
  extraerRecurrencia,
  formatPrecio,
  getFechaYMDColombia,
  getMinutosDelDiaColombia,
  limpiarDescripcionRecurrencia,
  obtenerFotoPortada,
} from "@/lib/utils";
import { trackEvent, trackWhatsAppClick } from "@/lib/analytics";
import { getServicioEsencialTraducido } from "@/lib/translations/serviciosTraducciones";

type LocaleCode = "es" | "en" | "fr" | "de";
type ZonaPlan = "minca" | "mendihuaca" | "tayrona";
type DuracionDias = 1 | 2 | 3;
type GrupoViajeros = 1 | 2 | 3;
type NivelPresupuesto = "economico" | "confort" | "premium";
type MomentoDia = "transporte" | "manana" | "almuerzo" | "tarde" | "noche" | "hospedaje";

interface ArmadorPlanClientProps {
  initialLocale: string;
  eventosPorZona: Record<string, EventoConNegocio[]>;
  serviciosPorZona: Record<string, ServicioEsencial[]>;
  alDiaIds: string[];
}

interface PlanBlock {
  stopKey: string;
  momento: MomentoDia;
  etiqueta: string;
  icono: string;
  titulo: string;
  aliadoNombre: string;
  zonaSlug: string;
  mapQuery: string;
  imagenUrl: string;
  rating: number | null;
  reviewsCount: number | null;
  descripcion?: string | null;
  googleMapsUrl?: string | null;
  precioEstimadoCOP: number;
  precioDetalle: string;
  fichaHref: string;
  whatsapp: string;
  negocioId?: string;
  eventoId?: string;
  tipoCategoria: "hospedaje" | "evento" | "servicio_esencial";
  esDiaCompleto?: boolean;
  objectPosition?: string;
}

interface DayPlan {
  diaNumero: number;
  zonaDia: string;
  tituloDia: string;
  bloques: PlanBlock[];
}

const TASA_USD_COP = 4150;

const COPY: Record<
  LocaleCode,
  {
    volver: string;
    badge: string;
    titulo: string;
    subtitulo: string;
    paso1: string;
    paso2: string;
    paso3: string;
    dondeVas: string;
    duracionYViajeros: string;
    pasadia: string;
    dosDias: string;
    tresDias: string;
    continuar: string;
    atras: string;
    estiloTitulo: string;
    verMiRuta: string;
    cambiarCombinacion: string;
    ajustar: string;
    totalEstimado: string;
    aproxUsd: string;
    verFicha: string;
    reservarWa: string;
    notaPrecios: string;
    destinos: Record<ZonaPlan | "combinado", { label: string; desc: string }>;
    estilos: Record<
      NivelPresupuesto,
      { titulo: string; rango: string; desc: string; icon: string }
    >;
    momentos: Record<MomentoDia, string>;
    sinOpciones: string;
    diaLabel: string;
  }
> = {
  es: {
    volver: "Volver a la cartelera",
    badge: "✨ PLANIFICADOR INTELIGENTE · 0% COMISIONES",
    titulo: "Arma tu Ruta Ideal en PaDónde",
    subtitulo:
      "Dime adónde vas, cuántos días tienes y tu presupuesto. Cruzamos precios reales de aliados activos al instante.",
    paso1: "1. Destino y Duración",
    paso2: "2. Tu Presupuesto",
    paso3: "3. Tu Itinerario",
    dondeVas: "¿Dónde estás o hacia dónde vas?",
    duracionYViajeros: "¿Cuántos días y cuántas personas?",
    pasadia: "Pasadía (1 Día)",
    dosDias: "2 Días / 1 Noche",
    tresDias: "3 Días / 2 Noches",
    continuar: "Elegir mi presupuesto ➔",
    atras: "← Volver",
    estiloTitulo: "¿Cuál es tu estilo de viaje y presupuesto?",
    verMiRuta: "✨ Armar mi Ruta Ideal",
    cambiarCombinacion: "🔄 Cambiar combinación",
    ajustar: "⚙ Ajustar viaje",
    totalEstimado: "Presupuesto total estimado",
    aproxUsd: "aprox.",
    verFicha: "Ver ficha",
    reservarWa: "Reservar",
    notaPrecios:
      "Valores estimados con tarifas base de aliados activos. Reservas directo por WhatsApp sin intermediarios.",
    destinos: {
      minca: { label: "🏔️ Solo Minca", desc: "Cafetales, cascadas y aves" },
      mendihuaca: { label: "🌊 Mendihuaca", desc: "Playas, surf y río" },
      tayrona: { label: "🌴 Tayrona", desc: "Selva, mar y senderos" },
      combinado: { label: "🔄 Sierra + Playa", desc: "Minca + Mendihuaca" },
    },
    estilos: {
      economico: {
        icon: "🎒",
        titulo: "Mochilero & Esencial",
        rango: "Hasta $150.000 COP / día",
        desc: "Rutas a pie, hostales acogedores, menús locales y transporte práctico.",
      },
      confort: {
        icon: "🌿",
        titulo: "Confort & Aventura Local",
        rango: "$250.000 – $450.000 COP / día",
        desc: "Cabañas intermedias, buena gastronomía, tours 4x4 y experiencias locales.",
      },
      premium: {
        icon: "✨",
        titulo: "Experiencia Premium",
        rango: "+$600.000 COP / día",
        desc: "Eco-lodges top, expediciones privadas, gastronomía de autor y traslados.",
      },
    },
    momentos: {
      transporte: "🚐 Cómo llegar / Transporte",
      manana: "☀️ Mañana / Actividad Principal",
      almuerzo: "🍽️ Almuerzo Recomendado",
      tarde: "🌅 Tarde / Experiencia",
      noche: "🌙 Cena / Noche",
      hospedaje: "🏡 Dónde Dormir",
    },
    sinOpciones:
      "Aún no hay suficientes aliados en este nivel exacto; ajusta el destino o prueba otra combinación.",
    diaLabel: "Día",
  },
  en: {
    volver: "Back to guide",
    badge: "✨ SMART ROUTE PLANNER · 0% FEES",
    titulo: "Build Your Ideal PaDónde Route",
    subtitulo:
      "Pick your destination, days, and budget. We match real prices from active local allies in seconds.",
    paso1: "1. Destination & Days",
    paso2: "2. Your Budget",
    paso3: "3. Your Itinerary",
    dondeVas: "Where are you heading?",
    duracionYViajeros: "How many days & travelers?",
    pasadia: "Day Trip (1 Day)",
    dosDias: "2 Days / 1 Night",
    tresDias: "3 Days / 2 Nights",
    continuar: "Choose budget ➔",
    atras: "← Back",
    estiloTitulo: "What is your travel style & budget?",
    verMiRuta: "✨ Build My Ideal Route",
    cambiarCombinacion: "🔄 Shuffle options",
    ajustar: "⚙ Adjust trip",
    totalEstimado: "Estimated total budget",
    aproxUsd: "approx.",
    verFicha: "View listing",
    reservarWa: "Book",
    notaPrecios:
      "Estimated from active allies' base rates. Book directly via WhatsApp with zero middleman fees.",
    destinos: {
      minca: { label: "🏔️ Minca Only", desc: "Coffee farms, waterfalls & birds" },
      mendihuaca: { label: "🌊 Mendihuaca", desc: "Beach, surf & river" },
      tayrona: { label: "🌴 Tayrona", desc: "Jungle, sea & trails" },
      combinado: { label: "🔄 Sierra + Beach", desc: "Minca + Mendihuaca" },
    },
    estilos: {
      economico: {
        icon: "🎒",
        titulo: "Backpacker & Essential",
        rango: "Up to $150,000 COP / day",
        desc: "Walking trails, cozy hostels, local eats, and practical transport.",
      },
      confort: {
        icon: "🌿",
        titulo: "Comfort & Local Adventure",
        rango: "$250,000 – $450,000 COP / day",
        desc: "Charming cabins, great food, 4x4 tours, and local experiences.",
      },
      premium: {
        icon: "✨",
        titulo: "Premium Experience",
        rango: "$600,000+ COP / day",
        desc: "Top eco-lodges, private expeditions, signature dining & transfers.",
      },
    },
    momentos: {
      transporte: "🚐 Getting Around / Transport",
      manana: "☀️ Morning / Main Activity",
      almuerzo: "🍽️ Recommended Lunch",
      tarde: "🌅 Afternoon / Experience",
      noche: "🌙 Dinner / Evening",
      hospedaje: "🏡 Where to Stay",
    },
    sinOpciones:
      "Not enough active allies in this exact tier yet; try another combination or destination.",
    diaLabel: "Day",
  },
  fr: {
    volver: "Retour au guide",
    badge: "✨ PLANIFICATEUR · 0% COMMISSION",
    titulo: "Créez Votre Itinéraire Idéal",
    subtitulo:
      "Choisissez votre destination, durée et budget. Nous croisons les vrais tarifs locaux instantanément.",
    paso1: "1. Destination & Durée",
    paso2: "2. Votre Budget",
    paso3: "3. Votre Itinéraire",
    dondeVas: "Où souhaitez-vous aller ?",
    duracionYViajeros: "Combien de jours et de voyageurs ?",
    pasadia: "Journée (1 Jour)",
    dosDias: "2 Jours / 1 Nuit",
    tresDias: "3 Jours / 2 Nuits",
    continuar: "Choisir le budget ➔",
    atras: "← Retour",
    estiloTitulo: "Quel est votre style de voyage ?",
    verMiRuta: "✨ Créer Mon Itinéraire",
    cambiarCombinacion: "🔄 Autre combinaison",
    ajustar: "⚙ Modifier",
    totalEstimado: "Budget total estimé",
    aproxUsd: "env.",
    verFicha: "Voir la fiche",
    reservarWa: "Réserver",
    notaPrecios:
      "Estimations basées sur les tarifs directs. Réservez sur WhatsApp sans intermédiaires.",
    destinos: {
      minca: { label: "🏔️ Minca", desc: "Café, cascades et oiseaux" },
      mendihuaca: { label: "🌊 Mendihuaca", desc: "Plage, surf et rivière" },
      tayrona: { label: "🌴 Tayrona", desc: "Jungle, mer et sentiers" },
      combinado: { label: "🔄 Sierra + Plage", desc: "Minca + Mendihuaca" },
    },
    estilos: {
      economico: {
        icon: "🎒",
        titulo: "Routard & Essentiel",
        rango: "Jusqu'à 150 000 COP / jour",
        desc: "Balades à pied, auberges conviviales et cuisine locale.",
      },
      confort: {
        icon: "🌿",
        titulo: "Confort & Aventure Locale",
        rango: "250 000 – 450 000 COP / jour",
        desc: "Cabanes de charme, bons restaurants et excursions 4x4.",
      },
      premium: {
        icon: "✨",
        titulo: "Expérience Premium",
        rango: "+600 000 COP / jour",
        desc: "Écolodges d'exception, expéditions privées et transferts.",
      },
    },
    momentos: {
      transporte: "🚐 Transport",
      manana: "☀️ Matin / Activité Principale",
      almuerzo: "🍽️ Déjeuner Recommandé",
      tarde: "🌅 Après-midi / Expérience",
      noche: "🌙 Dîner / Soirée",
      hospedaje: "🏡 Hébergement",
    },
    sinOpciones: "Pas assez d'options dans ce niveau ; essayez une autre combinaison.",
    diaLabel: "Jour",
  },
  de: {
    volver: "Zurück zum Guide",
    badge: "✨ ROUTENPLANER · 0% GEBÜHREN",
    titulo: "Plane Deine Ideale Route",
    subtitulo:
      "Wähle Ziel, Dauer und Budget. Wir kombinieren sofort echte Preise aktiver lokaler Partner.",
    paso1: "1. Ziel & Dauer",
    paso2: "2. Dein Budget",
    paso3: "3. Dein Reiseplan",
    dondeVas: "Wohin geht deine Reise?",
    duracionYViajeros: "Wie viele Tage & Reisende?",
    pasadia: "Tagesausflug (1 Tag)",
    dosDias: "2 Tage / 1 Nacht",
    tresDias: "3 Tage / 2 Nächte",
    continuar: "Budget wählen ➔",
    atras: "← Zurück",
    estiloTitulo: "Welcher Reisestil passt zu dir?",
    verMiRuta: "✨ Meine Route Erstellen",
    cambiarCombinacion: "🔄 Neu mischen",
    ajustar: "⚙ Anpassen",
    totalEstimado: "Geschätztes Gesamtbudget",
    aproxUsd: "ca.",
    verFicha: "Details ansehen",
    reservarWa: "Buchen",
    notaPrecios:
      "Geschätzt anhand direkter Basispreise. Direkte Buchung per WhatsApp ohne Gebühren.",
    destinos: {
      minca: { label: "🏔️ Nur Minca", desc: "Kaffee, Wasserfälle & Vögel" },
      mendihuaca: { label: "🌊 Mendihuaca", desc: "Strand, Surf & Fluss" },
      tayrona: { label: "🌴 Tayrona", desc: "Dschungel, Meer & Pfade" },
      combinado: { label: "🔄 Sierra + Strand", desc: "Minca + Mendihuaca" },
    },
    estilos: {
      economico: {
        icon: "🎒",
        titulo: "Backpacker & Basis",
        rango: "Bis 150.000 COP / Tag",
        desc: "Wanderungen, gemütliche Hostels und lokale Küche.",
      },
      confort: {
        icon: "🌿",
        titulo: "Komfort & Lokal",
        rango: "250.000 – 450.000 COP / Tag",
        desc: "Schöne Hütten, gute Restaurants und 4x4-Touren.",
      },
      premium: {
        icon: "✨",
        titulo: "Premium-Erlebnis",
        rango: "Ab 600.000 COP / Tag",
        desc: "Top-Öko-Lodges, private Expeditionen & Transfers.",
      },
    },
    momentos: {
      transporte: "🚐 Transport / Anreise",
      manana: "☀️ Vormittag / Hauptaktivität",
      almuerzo: "🍽️ Empfohlenes Mittagessen",
      tarde: "🌅 Nachmittag / Erlebnis",
      noche: "🌙 Abendessen / Abend",
      hospedaje: "🏡 Übernachtung",
    },
    sinOpciones: "Nicht genügend aktive Partner in dieser Stufe; versuche eine andere Kombination.",
    diaLabel: "Tag",
  },
};

function getPrecioBaseHospedaje(ev: EventoConNegocio): number {
  const habs = ev.metadata_hospedaje?.habitaciones;
  if (Array.isArray(habs) && habs.length > 0) {
    const precios = habs
      .map((h: any) => Number(h?.precio_noche || h?.precio || 0))
      .filter((n: number) => n > 0);
    if (precios.length > 0) return Math.min(...precios);
  }
  return Number(ev.precio || 0);
}

function getPrecioBaseComida(ev: EventoConNegocio): number {
  const raw = Number(ev.precio || 0);
  if (raw > 0) return raw;
  const cats = ev.metadata_hospedaje?.menu_data?.categorias;
  if (Array.isArray(cats)) {
    const precios: number[] = [];
    for (const c of cats) {
      if (Array.isArray(c?.items)) {
        for (const it of c.items) {
          const p = Number(it?.precio || 0);
          if (p > 8000 && p < 300000) precios.push(p);
        }
      }
    }
    if (precios.length > 0) {
      precios.sort((a, b) => a - b);
      return precios[Math.floor(precios.length / 2)];
    }
  }
  return 42000;
}

function inferirNivelPresupuestoEvento(ev: EventoConNegocio): NivelPresupuesto {
  const explicit = (ev.metadata_hospedaje as any)?.rango_presupuesto;
  if (explicit === "economico" || explicit === "confort" || explicit === "premium") {
    return explicit;
  }

  const esHosp =
    ev.tipo === "hospedaje" || Boolean(ev.categorias?.includes("hospedaje"));
  if (esHosp) {
    const p = getPrecioBaseHospedaje(ev);
    if (p > 0 && p < 120000) return "economico";
    if (p > 320000) return "premium";
    return "confort";
  }

  const esComida = ev.tipo === "comida" || Boolean(ev.categorias?.includes("comida"));
  if (esComida && !ev.categorias?.includes("tours")) {
    const p = getPrecioBaseComida(ev);
    if (p > 0 && p < 35000) return "economico";
    if (p > 75000) return "premium";
    return "confort";
  }

  // Tours / Expediciones / Eventos
  if ((ev.metadata_hospedaje as any)?.expediciones_data) {
    return "premium";
  }
  const p = Number(ev.precio || 0);
  if (p === 0 || p < 70000) return "economico";
  if (p > 180000) return "premium";
  return "confort";
}

function getPrecioTourGrupo(
  ev: EventoConNegocio,
  pax: GrupoViajeros,
  paxMultiplicador: number,
  presupuesto: NivelPresupuesto
): number {
  const expediciones = (ev.metadata_hospedaje as any)?.expediciones_data?.expediciones;
  if (Array.isArray(expediciones) && expediciones.length > 0) {
    const exp = expediciones.find((x: any) => x?.destacado) || expediciones[0];
    const precios = exp?.preciosCOP;
    if (precios && typeof precios === "object") {
      if (exp.tipoTarifa === "escalonada_grupo") {
        const key = pax === 1 ? "pax1" : pax === 2 ? "pax2" : "pax3";
        const val = Number(precios[key] || precios.pax1 || 0);
        if (val > 0) return val;
      } else {
        const unitExp = Number(precios.pax1 || 0);
        if (unitExp > 0) return unitExp * paxMultiplicador;
      }
    }
  }
  const unit =
    Number(ev.precio || 0) > 0
      ? Number(ev.precio)
      : presupuesto === "economico"
      ? 30000
      : presupuesto === "confort"
      ? 95000
      : 250000;
  return unit * paxMultiplicador;
}

function resolverObjectPosition(meta: any): string {
  const raw = (meta?.posicion_portada || meta?.posicionPortada || "").toString().trim();
  if (!raw) return "center center";
  return raw.includes(" ") ? raw : `center ${raw}`;
}

function esTourDiaCompleto(ev: EventoConNegocio): boolean {
  if ((ev.metadata_hospedaje as any)?.expediciones_data) return true;
  const txt = `${ev.titulo} ${ev.descripcion || ""}`.toLowerCase();
  return (
    txt.includes("full day") ||
    txt.includes("día completo") ||
    txt.includes("dia completo") ||
    txt.includes("6 horas") ||
    txt.includes("7 horas") ||
    txt.includes("8 horas")
  );
}

function inferirPresupuestoServicio(s: ServicioEsencial): NivelPresupuesto {
  const explicit = (s.metadata_comercial as any)?.rango_presupuesto;
  if (explicit === "economico" || explicit === "confort" || explicit === "premium") {
    return explicit;
  }
  const txt = `${s.nombre_comercial} ${s.subtitulo || ""}`.toLowerCase();
  if (txt.includes("moto") || txt.includes("buseta")) return "economico";
  if (txt.includes("vip") || txt.includes("privado") || txt.includes("ejecutivo") || txt.includes("brito")) {
    return "premium";
  }
  return "confort";
}

function resolverImagenValida(url?: string | null): string {
  if (!url || typeof url !== "string") return "";
  const clean = url.trim();
  if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("/")) {
    return clean;
  }
  return "";
}

function addDaysYMD(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00-05:00`);
  d.setDate(d.getDate() + days);
  return getFechaYMDColombia(d);
}

function getNextSaturdayYMD(hoyYMD: string): string {
  const d = new Date(`${hoyYMD}T12:00:00-05:00`);
  const day = d.getDay(); // 0=Dom .. 6=Sab
  const diff = day === 6 ? 7 : 6 - day;
  d.setDate(d.getDate() + diff);
  return getFechaYMDColombia(d);
}

function formatFechaDiaCorta(ymd: string, locale: LocaleCode): string {
  const d = new Date(`${ymd}T12:00:00-05:00`);
  const loc =
    locale === "en" ? "en-US" : locale === "fr" ? "fr-FR" : locale === "de" ? "de-DE" : "es-CO";
  return new Intl.DateTimeFormat(loc, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "America/Bogota",
  }).format(d);
}

function getMinutosInicioEfectivo(ev: EventoConNegocio): number {
  const horaRaw = ev.metadata_hospedaje?.horario?.hora_inicio;
  if (typeof horaRaw === "string" && horaRaw.trim()) {
    const clean = horaRaw.trim().toUpperCase();
    const ampm = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    if (ampm) {
      let h = parseInt(ampm[1], 10);
      const m = parseInt(ampm[2], 10);
      if (ampm[3] === "PM" && h < 12) h += 12;
      if (ampm[3] === "AM" && h === 12) h = 0;
      return h * 60 + m;
    }
    const hhmm = clean.match(/^(\d{1,2}):(\d{2})/);
    if (hhmm) {
      return parseInt(hhmm[1], 10) * 60 + parseInt(hhmm[2], 10);
    }
  }
  return getMinutosDelDiaColombia(ev.fecha_inicio);
}

function esRecurrenteOPermanente(ev: EventoConNegocio): boolean {
  if (ev.tipo === "hospedaje") return true;
  const rec = extraerRecurrencia(ev.descripcion, ev.metadata_hospedaje, ev.dias_recurrentes);
  return Boolean(
    ev.es_recurrente ?? (rec.esRecurrente || ev.metadata_hospedaje?.horario?.es_recurrente)
  );
}

function puedeIrEnMomento(
  ev: EventoConNegocio,
  momento: "manana" | "almuerzo" | "noche"
): boolean {
  const txt = `${ev.titulo} ${ev.descripcion || ""}`.toLowerCase();
  const esMatutinoKeyword =
    txt.includes("matutina") ||
    txt.includes("desayuno") ||
    txt.includes("brunch") ||
    txt.includes("amanecer") ||
    txt.includes("morning");
  const esNocturnoKeyword =
    txt.includes("cena") ||
    txt.includes("noche") ||
    txt.includes("fiesta") ||
    txt.includes("dj") ||
    txt.includes("sunset") ||
    txt.includes("atardecer") ||
    txt.includes("night") ||
    txt.includes("tertulia");

  const minutos = getMinutosInicioEfectivo(ev); // 0..1439, 14:00 = 840
  const esRec = esRecurrenteOPermanente(ev);
  const esComida = ev.tipo === "comida" || Boolean(ev.categorias?.includes("comida"));

  if (momento === "noche") {
    if (esMatutinoKeyword) return false;
    // Si es evento puntual (no restaurante abierto todo el día) antes de las 2:00 PM, jamás en Noche
    if (!esRec && minutos >= 0 && minutos < 840) return false;
    // Incluso en recurrentes no-restaurante (ej. acústico matutino), bloquear si inicia antes de 2 PM
    if (!esComida && minutos >= 0 && minutos < 840) return false;
    return true;
  }

  if (momento === "manana") {
    if (esNocturnoKeyword) return false;
    if (!esComida && minutos >= 840) return false;
    if (!esRec && minutos >= 840) return false;
    return true;
  }

  // almuerzo
  if (txt.includes("desayuno exclusivamente")) return false;
  return true;
}

function buildMapQuery(
  aliadoNombre: string,
  zonaSlug: string,
  googleMapsUrl?: string | null
): string {
  if (googleMapsUrl) {
    const coords = googleMapsUrl.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (coords) {
      return `${coords[1]},${coords[2]}`;
    }
  }
  const zonaNombre =
    zonaSlug === "minca"
      ? "Minca"
      : zonaSlug === "mendihuaca"
      ? "Mendihuaca"
      : "Tayrona";
  return `${aliadoNombre}, ${zonaNombre}, Magdalena, Colombia`;
}

function pickFromPool<T>(pool: T[], seed: number, offset: number): T | null {
  if (pool.length === 0) return null;
  return pool[(seed + offset) % pool.length];
}

export function ArmadorPlanClient({
  initialLocale,
  eventosPorZona,
  serviciosPorZona,
  alDiaIds,
}: ArmadorPlanClientProps) {
  const [locale, setLocale] = useState<LocaleCode>(
    (["es", "en", "fr", "de"].includes(initialLocale) ? initialLocale : "es") as LocaleCode
  );
  const hoyYMD = useMemo(() => getFechaYMDColombia(new Date()), []);
  const mananaYMD = useMemo(() => addDaysYMD(hoyYMD, 1), [hoyYMD]);
  const proximoFindeYMD = useMemo(() => getNextSaturdayYMD(hoyYMD), [hoyYMD]);

  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [destinosSeleccionados, setDestinosSeleccionados] = useState<ZonaPlan[]>(["minca"]);
  const [duracion, setDuracion] = useState<DuracionDias>(2);
  const [pax, setPax] = useState<GrupoViajeros>(2);
  const [fechaInicioViaje, setFechaInicioViaje] = useState<string>(hoyYMD);
  const [presupuesto, setPresupuesto] = useState<NivelPresupuesto>("confort");
  const [seed, setSeed] = useState<number>(0);
  const [modalBlock, setModalBlock] = useState<PlanBlock | null>(null);

  // Cerrar modal con Escape
  useEffect(() => {
    if (!modalBlock) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalBlock(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalBlock]);

  // Restaurar estado guardado en sessionStorage y/o leer ?zona= de la URL
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedRaw = sessionStorage.getItem("padonde_armador_plan_state");
      if (savedRaw) {
        const saved = JSON.parse(savedRaw);
        if (saved && typeof saved === "object") {
          if ([1, 2, 3].includes(saved.paso)) setPaso(saved.paso);
          if (Array.isArray(saved.destinosSeleccionados)) {
            const valid = saved.destinosSeleccionados.filter((z: string) =>
              ["minca", "mendihuaca", "tayrona"].includes(z)
            ) as ZonaPlan[];
            if (valid.length > 0) setDestinosSeleccionados(valid);
          }
          if ([1, 2, 3].includes(saved.duracion)) setDuracion(saved.duracion);
          if ([1, 2, 3].includes(saved.pax)) setPax(saved.pax);
          if (["economico", "confort", "premium"].includes(saved.presupuesto)) {
            setPresupuesto(saved.presupuesto);
          }
          if (
            typeof saved.fechaInicioViaje === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(saved.fechaInicioViaje) &&
            saved.fechaInicioViaje >= hoyYMD
          ) {
            setFechaInicioViaje(saved.fechaInicioViaje);
          }
          if (typeof saved.seed === "number") setSeed(saved.seed);
        }
      }
    } catch {}

    const z = new URLSearchParams(window.location.search).get("zona");
    if (z === "minca" || z === "mendihuaca" || z === "tayrona") {
      setDestinosSeleccionados([z]);
    }
  }, [hoyYMD]);

  // Guardar estado activo en sessionStorage para no perder el itinerario al volver
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      sessionStorage.setItem(
        "padonde_armador_plan_state",
        JSON.stringify({
          paso,
          destinosSeleccionados,
          duracion,
          pax,
          fechaInicioViaje,
          presupuesto,
          seed,
        })
      );
    } catch {}
  }, [paso, destinosSeleccionados, duracion, pax, fechaInicioViaje, presupuesto, seed]);

  const t = COPY[locale];
  const alDiaSet = useMemo(() => new Set(alDiaIds), [alDiaIds]);
  const paxMultiplicador = pax === 3 ? 3 : pax;

  const { diasPlan, totalCOP } = useMemo(() => {
    const zonasActivas: ZonaPlan[] =
      destinosSeleccionados.length > 0 ? destinosSeleccionados : ["minca"];
    const zonasPorDia: string[] = [];
    for (let d = 0; d < duracion; d++) {
      zonasPorDia.push(zonasActivas[d % zonasActivas.length]);
    }

    const now = new Date();

    const esAptoParaDia = (e: EventoConNegocio, fechaDia: Date): boolean => {
      if (e.activo === false) return false;
      if ((e.metadata_hospedaje as any)?.solo_menu === true) return false;
      if (!esEventoVigente(e, now)) return false;
      if (e.tipo === "hospedaje") return true;

      return eventoCoincideConFiltroTiempo(
        e.fecha_inicio,
        "hoy",
        fechaDia,
        e.fecha_fin,
        e.descripcion,
        e.tipo,
        e.metadata_hospedaje,
        e.dias_recurrentes,
        e.es_recurrente
      );
    };

    const esAliadoAlDia = (e: EventoConNegocio): boolean => {
      if (e.negocio_id && alDiaSet.has(e.negocio_id)) return true;
      const plan = (e.negocio as any)?.plan;
      const expira = (e.negocio as any)?.plan_expira_en;
      if (plan && plan !== "gratis") {
        if (!expira) return true;
        return new Date(expira).getTime() >= now.getTime();
      }
      return false;
    };

    const esVipEvento = (e: EventoConNegocio): boolean =>
      esAliadoAlDia(e) || esDestacadoVigente(e, now);

    const esVipServicio = (s: ServicioEsencial): boolean =>
      s.tipo_acuerdo === "pago_mensual" ||
      (s.tipo_acuerdo as string) === "pago" ||
      Boolean(s.destacado_patrocinado) ||
      Boolean(s.negocio_id && alDiaSet.has(s.negocio_id));

    const soloVipSiExiste = <T,>(lista: T[], checkVip: (item: T) => boolean): T[] => {
      const vips = lista.filter(checkVip);
      return vips.length > 0 ? vips : lista;
    };

    const ordenarPorPrioridad = (lista: EventoConNegocio[]) =>
      [...lista].sort((a, b) => {
        const aAlDia = Number(esAliadoAlDia(a));
        const bAlDia = Number(esAliadoAlDia(b));
        if (aAlDia !== bAlDia) return bAlDia - aAlDia;
        const aDest = Number(esDestacadoVigente(a, now));
        const bDest = Number(esDestacadoVigente(b, now));
        if (aDest !== bDest) return bDest - aDest;
        const aRec = Number(esRecurrenteOPermanente(a));
        const bRec = Number(esRecurrenteOPermanente(b));
        if (aRec !== bRec) return bRec - aRec;
        return 0;
      });

    const dias: DayPlan[] = [];
    let acumuladoCOP = 0;

    zonasPorDia.forEach((zSlug, dayIdx) => {
      const fechaDiaYMD = addDaysYMD(fechaInicioViaje, dayIdx);
      const fechaDiaDate = new Date(`${fechaDiaYMD}T12:00:00-05:00`);

      const evZona = ordenarPorPrioridad(
        (eventosPorZona[zSlug] || []).filter((e) => esAptoParaDia(e, fechaDiaDate))
      );
      const servZona = (serviciosPorZona[zSlug] || []).filter((s) => s.activo !== false);

      // Separar por categoría y horario real
      const hospedajesAll = evZona.filter(
        (e) => e.tipo === "hospedaje" || Boolean(e.categorias?.includes("hospedaje"))
      );
      const comidasAll = evZona.filter(
        (e) =>
          (e.tipo === "comida" || Boolean(e.categorias?.includes("comida"))) &&
          e.tipo !== "hospedaje"
      );
      const toursAll = evZona.filter(
        (e) =>
          (e.tipo === "tours" ||
            e.tipo === "bienestar" ||
            e.tipo === "arte" ||
            Boolean(e.categorias?.includes("tours")) ||
            Boolean((e.metadata_hospedaje as any)?.expediciones_data)) &&
          e.tipo !== "hospedaje" &&
          puedeIrEnMomento(e, "manana")
      );
      const eventosNocheAll = evZona.filter(
        (e) =>
          (e.tipo === "rumba" ||
            e.tipo === "musica" ||
            e.tipo === "bienestar" ||
            e.tipo === "arte" ||
            Boolean(e.categorias?.includes("rumba"))) &&
          e.tipo !== "hospedaje" &&
          puedeIrEnMomento(e, "noche") &&
          getMinutosInicioEfectivo(e) >= 1020
      );
      const transportesAll = servZona.filter((s) => s.categoria === "transporte");

      // Regla de Oro para Tours: estrictamente del nivel elegido (nunca mezclar premium con economico)
      const toursTier = toursAll.filter((e) => inferirNivelPresupuestoEvento(e) === presupuesto);
      const comidasAlmuerzoTier = comidasAll.filter(
        (e) => inferirNivelPresupuestoEvento(e) === presupuesto && puedeIrEnMomento(e, "almuerzo")
      );
      const comidasNocheTier = comidasAll.filter(
        (e) => inferirNivelPresupuestoEvento(e) === presupuesto && puedeIrEnMomento(e, "noche")
      );
      const hospedajesTier = hospedajesAll.filter(
        (e) => inferirNivelPresupuestoEvento(e) === presupuesto
      );
      const transportesTier = transportesAll.filter(
        (s) => inferirPresupuestoServicio(s) === presupuesto
      );

      // Prioridad estricta VIP (Al Día o Destacado Vigente):
      // Si hay al menos 1 aliado VIP en ese bloque/presupuesto, solo se recomiendan los VIP.
      // Si no hay ninguno VIP en esa categoría, hace fallback limpio a los activos para no dejar el itinerario vacío.
      const toursNoOpuestos = toursAll.filter(
        (e) =>
          inferirNivelPresupuestoEvento(e) !==
          (presupuesto === "economico" ? "premium" : "economico")
      );
      const poolTours = soloVipSiExiste(
        toursTier.length > 0 ? toursTier : toursNoOpuestos,
        esVipEvento
      );
      const poolComidasAlmuerzo = soloVipSiExiste(
        comidasAlmuerzoTier.length > 0
          ? comidasAlmuerzoTier
          : comidasAll.filter((e) => puedeIrEnMomento(e, "almuerzo")),
        esVipEvento
      );
      const poolComidasNoche = soloVipSiExiste(
        comidasNocheTier.length > 0
          ? comidasNocheTier
          : comidasAll.filter((e) => puedeIrEnMomento(e, "noche")),
        esVipEvento
      );
      const poolHospedajes = soloVipSiExiste(
        hospedajesTier.length > 0 ? hospedajesTier : hospedajesAll,
        esVipEvento
      );
      const poolTransportes = soloVipSiExiste(
        transportesTier.length > 0 ? transportesTier : transportesAll,
        esVipServicio
      );
      const poolEventosNoche = soloVipSiExiste(eventosNocheAll, esVipEvento);

      const bloques: PlanBlock[] = [];

      // 1. Transporte (solo día 1 o cambio de zona en corredor combinado)
      if (dayIdx === 0 || zSlug !== zonasPorDia[dayIdx - 1]) {
        const trans = pickFromPool(poolTransportes, seed, dayIdx);
        if (trans) {
          const transTr = getServicioEsencialTraducido(trans, locale);
          const estTrans = presupuesto === "economico" ? 25000 : presupuesto === "confort" ? 70000 : 160000;
          acumuladoCOP += estTrans;
          const fotoServicio =
            trans.fotos?.[0] ||
            (trans.metadata_comercial as any)?.fotos?.[0] ||
            trans.imagen_lugar_url ||
            trans.logo_url;
          bloques.push({
            stopKey: `${dayIdx}-transporte`,
            momento: "transporte",
            etiqueta: t.momentos.transporte,
            icono: "🚐",
            titulo: transTr.subtitulo || transTr.nombre_comercial,
            aliadoNombre: transTr.nombre_comercial,
            zonaSlug: zSlug,
            mapQuery: buildMapQuery(transTr.nombre_comercial, zSlug, trans.google_maps_url),
            imagenUrl: resolverImagenValida(fotoServicio),
            objectPosition: resolverObjectPosition(trans.metadata_comercial),
            rating: trans.google_rating ?? null,
            reviewsCount: trans.google_reviews_count ?? null,
            descripcion: (transTr as any).descripcion || transTr.subtitulo || null,
            googleMapsUrl: trans.google_maps_url || null,
            precioEstimadoCOP: estTrans,
            precioDetalle: `~${formatPrecio(estTrans, "COP")}`,
            fichaHref: `/${locale}/${zSlug}?tab=servicios`,
            whatsapp: trans.whatsapp,
            negocioId: trans.negocio_id || undefined,
            tipoCategoria: "servicio_esencial",
          });
        }
      }

      // 2. Mañana / Actividad Principal
      const tour = pickFromPool(poolTours, seed, dayIdx);
      let esFullDay = false;
      if (tour) {
        esFullDay = esTourDiaCompleto(tour);
        const costoGrupo = getPrecioTourGrupo(tour, pax, paxMultiplicador, presupuesto);
        acumuladoCOP += costoGrupo;
        const tieneExp = Boolean((tour.metadata_hospedaje as any)?.expediciones_data);
        const tieneTarifaReal =
          Number(tour.precio || 0) > 0 ||
          Boolean((tour.metadata_hospedaje as any)?.expediciones_data?.expediciones?.length);
        bloques.push({
          stopKey: `${dayIdx}-manana`,
          momento: "manana",
          etiqueta: t.momentos.manana,
          icono: "☀️",
          titulo: tour.titulo,
          aliadoNombre: tour.negocio?.nombre || tour.titulo,
          zonaSlug: zSlug,
          mapQuery: buildMapQuery(
            tour.negocio?.nombre || tour.titulo,
            zSlug,
            tour.negocio?.google_maps_url || tour.metadata_hospedaje?.google_reputacion?.maps_url
          ),
          imagenUrl: resolverImagenValida(obtenerFotoPortada(tour)),
          objectPosition: resolverObjectPosition(tour.metadata_hospedaje),
          rating: tour.negocio?.google_rating ?? tour.metadata_hospedaje?.google_reputacion?.rating ?? null,
          reviewsCount: tour.negocio?.google_total_reviews ?? tour.metadata_hospedaje?.google_reputacion?.total_reviews ?? null,
          descripcion: limpiarDescripcionRecurrencia(tour.descripcion) || null,
          googleMapsUrl: tour.negocio?.google_maps_url || tour.metadata_hospedaje?.google_reputacion?.maps_url || null,
          precioEstimadoCOP: costoGrupo,
          precioDetalle: tieneTarifaReal ? formatPrecio(costoGrupo, "COP") : `~${formatPrecio(costoGrupo, "COP")}`,
          fichaHref: tieneExp ? `/${locale}/${zSlug}/expediciones?eventoId=${tour.id}` : `/${locale}/${zSlug}/${tour.slug || tour.id}`,
          whatsapp: tour.negocio?.whatsapp || "",
          negocioId: tour.negocio_id,
          eventoId: tour.id,
          tipoCategoria: "evento",
          esDiaCompleto: esFullDay,
        });
      }

      // 3. Almuerzo (si el tour NO es full day)
      const comida = pickFromPool(poolComidasAlmuerzo, seed, dayIdx);
      if (comida && !esFullDay) {
        const unitComida = getPrecioBaseComida(comida);
        const costoComida = unitComida * paxMultiplicador;
        acumuladoCOP += costoComida;
        bloques.push({
          stopKey: `${dayIdx}-almuerzo`,
          momento: "almuerzo",
          etiqueta: t.momentos.almuerzo,
          icono: "🍽️",
          titulo: comida.titulo,
          aliadoNombre: comida.negocio?.nombre || comida.titulo,
          zonaSlug: zSlug,
          mapQuery: buildMapQuery(
            comida.negocio?.nombre || comida.titulo,
            zSlug,
            comida.negocio?.google_maps_url || comida.metadata_hospedaje?.google_reputacion?.maps_url
          ),
          imagenUrl: resolverImagenValida(obtenerFotoPortada(comida)),
          objectPosition: resolverObjectPosition(comida.metadata_hospedaje),
          rating: comida.negocio?.google_rating ?? comida.metadata_hospedaje?.google_reputacion?.rating ?? null,
          reviewsCount: comida.negocio?.google_total_reviews ?? comida.metadata_hospedaje?.google_reputacion?.total_reviews ?? null,
          descripcion: limpiarDescripcionRecurrencia(comida.descripcion) || null,
          googleMapsUrl: comida.negocio?.google_maps_url || comida.metadata_hospedaje?.google_reputacion?.maps_url || null,
          precioEstimadoCOP: costoComida,
          precioDetalle: `~${formatPrecio(costoComida, "COP")}`,
          fichaHref: `/${locale}/${zSlug}/${comida.slug || comida.id}`,
          whatsapp: comida.negocio?.whatsapp || "",
          negocioId: comida.negocio_id,
          eventoId: comida.id,
          tipoCategoria: "evento",
        });
      }

      // 4. Noche / Cena (respetando horario nocturno / >= 2 PM)
      const nochePool = esFullDay
        ? poolComidasNoche
        : poolEventosNoche.length > 0
        ? poolEventosNoche
        : poolComidasNoche;
      const nocheItem = pickFromPool(nochePool, seed, dayIdx + 1);
      if (nocheItem && nocheItem.id !== comida?.id) {
        const unitNoche = getPrecioBaseComida(nocheItem);
        const costoNoche = unitNoche * paxMultiplicador;
        acumuladoCOP += costoNoche;
        bloques.push({
          stopKey: `${dayIdx}-noche`,
          momento: "noche",
          etiqueta: t.momentos.noche,
          icono: "🌙",
          titulo: nocheItem.titulo,
          aliadoNombre: nocheItem.negocio?.nombre || nocheItem.titulo,
          zonaSlug: zSlug,
          mapQuery: buildMapQuery(
            nocheItem.negocio?.nombre || nocheItem.titulo,
            zSlug,
            nocheItem.negocio?.google_maps_url || nocheItem.metadata_hospedaje?.google_reputacion?.maps_url
          ),
          imagenUrl: resolverImagenValida(obtenerFotoPortada(nocheItem)),
          objectPosition: resolverObjectPosition(nocheItem.metadata_hospedaje),
          rating: nocheItem.negocio?.google_rating ?? nocheItem.metadata_hospedaje?.google_reputacion?.rating ?? null,
          reviewsCount: nocheItem.negocio?.google_total_reviews ?? nocheItem.metadata_hospedaje?.google_reputacion?.total_reviews ?? null,
          descripcion: limpiarDescripcionRecurrencia(nocheItem.descripcion) || null,
          googleMapsUrl: nocheItem.negocio?.google_maps_url || nocheItem.metadata_hospedaje?.google_reputacion?.maps_url || null,
          precioEstimadoCOP: costoNoche,
          precioDetalle: `~${formatPrecio(costoNoche, "COP")}`,
          fichaHref: `/${locale}/${zSlug}/${nocheItem.slug || nocheItem.id}`,
          whatsapp: nocheItem.negocio?.whatsapp || "",
          negocioId: nocheItem.negocio_id,
          eventoId: nocheItem.id,
          tipoCategoria: "evento",
        });
      }

      // 5. Dónde Dormir (solo si duracion > 1 y no es la última noche de salida)
      if (duracion > 1 && dayIdx < duracion - 1) {
        const hosp = pickFromPool(poolHospedajes, seed, dayIdx);
        if (hosp) {
          const baseNoche = getPrecioBaseHospedaje(hosp) || (presupuesto === "economico" ? 80000 : presupuesto === "confort" ? 210000 : 420000);
          const habitacionesNecesarias = pax === 3 ? 2 : 1;
          const costoHosp = baseNoche * habitacionesNecesarias;
          acumuladoCOP += costoHosp;
          bloques.push({
            stopKey: `${dayIdx}-hospedaje`,
            momento: "hospedaje",
            etiqueta: t.momentos.hospedaje,
            icono: "🏡",
            titulo: hosp.titulo,
            aliadoNombre: hosp.negocio?.nombre || hosp.titulo,
            zonaSlug: zSlug,
            mapQuery: buildMapQuery(
              hosp.negocio?.nombre || hosp.titulo,
              zSlug,
              hosp.negocio?.google_maps_url || hosp.metadata_hospedaje?.google_reputacion?.maps_url
            ),
            imagenUrl: resolverImagenValida(obtenerFotoPortada(hosp)),
            objectPosition: resolverObjectPosition(hosp.metadata_hospedaje),
            rating: hosp.negocio?.google_rating ?? hosp.metadata_hospedaje?.google_reputacion?.rating ?? null,
            reviewsCount: hosp.negocio?.google_total_reviews ?? hosp.metadata_hospedaje?.google_reputacion?.total_reviews ?? null,
            descripcion: limpiarDescripcionRecurrencia(hosp.descripcion) || null,
            googleMapsUrl: hosp.negocio?.google_maps_url || hosp.metadata_hospedaje?.google_reputacion?.maps_url || null,
            precioEstimadoCOP: costoHosp,
            precioDetalle: formatPrecio(costoHosp, "COP"),
            fichaHref: `/${locale}/${zSlug}/${hosp.slug || hosp.id}`,
            whatsapp: hosp.negocio?.whatsapp || "",
            negocioId: hosp.negocio_id,
            eventoId: hosp.id,
            tipoCategoria: "hospedaje",
          });
        }
      }

      const zonaTitle =
        zSlug === "minca" ? "Minca" : zSlug === "mendihuaca" ? "Mendihuaca" : "Tayrona";
      const fechaDiaTxt = formatFechaDiaCorta(fechaDiaYMD, locale);
      dias.push({
        diaNumero: dayIdx + 1,
        zonaDia: zonaTitle,
        tituloDia: `${t.diaLabel} ${dayIdx + 1} · ${fechaDiaTxt} · ${zonaTitle}`,
        bloques,
      });
    });

    return { diasPlan: dias, totalCOP: acumuladoCOP };
  }, [destinosSeleccionados, duracion, pax, paxMultiplicador, fechaInicioViaje, presupuesto, seed, eventosPorZona, serviciosPorZona, alDiaSet, locale, t]);

  const todasLasParadas = useMemo(() => {
    const list: PlanBlock[] = [];
    for (const d of diasPlan) {
      for (const b of d.bloques) {
        list.push(b);
      }
    }
    return list;
  }, [diasPlan]);

  function handleAbrirRecorridoMaps() {
    if (todasLasParadas.length === 0) return;
    // Deduplicar paradas consecutivas iguales
    const queries: string[] = [];
    for (const p of todasLasParadas) {
      if (queries[queries.length - 1] !== p.mapQuery) {
        queries.push(p.mapQuery);
      }
    }
    let url = "";
    if (queries.length === 1) {
      url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queries[0])}`;
    } else {
      const origin = encodeURIComponent(queries[0]);
      const dest = encodeURIComponent(queries[queries.length - 1]);
      const waypoints =
        queries.length > 2
          ? `&waypoints=${encodeURIComponent(queries.slice(1, -1).join("|"))}`
          : "";
      url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${waypoints}&travelmode=driving`;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div
      className="min-h-screen text-[#F5F2EB] pb-24 relative overflow-x-hidden"
      style={{
        backgroundColor: "#090A0D",
        backgroundImage:
          "radial-gradient(ellipse 80% 45% at 50% 0%, rgba(212, 175, 55, 0.16), transparent 65%), radial-gradient(ellipse 60% 40% at 90% 90%, rgba(192, 198, 212, 0.08), transparent 60%)",
      }}
    >
      {/* Barra superior minimalista lujo */}
      <div className="sticky top-0 z-30 bg-[#090A0D]/85 backdrop-blur-md border-b border-white/10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <Link
            href={`/${destinosSeleccionados[0] || "minca"}`}
            className="text-xs font-semibold text-[#D6DAE3] hover:text-[#F3D98B] flex items-center gap-1.5 transition-colors"
          >
            <span>←</span>
            <span>{t.volver}</span>
          </Link>

          <div className="flex items-center gap-1 bg-[#141720] rounded-full p-0.5 border border-white/15">
            {(["es", "en", "fr", "de"] as LocaleCode[]).map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setLocale(loc)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase cursor-pointer transition-all ${
                  locale === loc
                    ? "bg-gradient-to-r from-[#F6E27A] via-[#D4AF37] to-[#B38922] text-[#0B0C10] shadow-xs"
                    : "text-[#9CA3B0] hover:text-[#F5F2EB]"
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 pt-7 sm:pt-9 space-y-6">
        {/* Hero lujo negro, oro y plata */}
        <div className="text-center space-y-2.5">
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#151821] border border-[#D4AF37]/45 text-[#F3D98B] text-[10px] font-bold tracking-widest uppercase shadow-[0_0_20px_rgba(212,175,55,0.15)]">
            {t.badge}
          </span>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold bg-gradient-to-r from-[#FFFFFF] via-[#F4DF9B] to-[#D4D8E2] bg-clip-text text-transparent">
            {t.titulo}
          </h1>
          <p className="text-xs sm:text-sm text-[#A9B0BC] max-w-xl mx-auto leading-relaxed">
            {t.subtitulo}
          </p>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { n: 1 as const, label: t.paso1 },
            { n: 2 as const, label: t.paso2 },
            { n: 3 as const, label: t.paso3 },
          ].map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => setPaso(s.n)}
              className={`py-2.5 px-2 rounded-2xl text-[11px] sm:text-xs font-bold border transition-all cursor-pointer ${
                paso === s.n
                  ? "bg-gradient-to-r from-[#F6E27A] via-[#D4AF37] to-[#B38922] text-[#0B0C10] border-[#F6E27A]/60 shadow-[0_0_20px_rgba(212,175,55,0.25)]"
                  : paso > s.n
                  ? "bg-[#171B24] text-[#F3D98B] border-[#D4AF37]/40"
                  : "bg-[#12141B] text-[#949CA9] border-white/10 hover:border-white/25"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* PASO 1: ZONA Y DURACIÓN */}
        {paso === 1 && (
          <div className="bg-[#12141B]/95 rounded-3xl border border-white/12 p-5 sm:p-6 shadow-[0_16px_45px_rgba(0,0,0,0.55)] space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-serif text-lg font-bold text-[#F5F2EB]">{t.dondeVas}</h2>
                <span className="text-[11px] text-[#A9B0BC]">
                  {locale === "en"
                    ? "Select 1 or more"
                    : locale === "fr"
                    ? "Choisissez 1 ou plus"
                    : locale === "de"
                    ? "1 oder mehr wählen"
                    : "Puedes elegir 1 o varias"}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(["minca", "mendihuaca", "tayrona"] as ZonaPlan[]).map((d) => {
                  const active = destinosSeleccionados.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDestinosSeleccionados((prev) => {
                          if (prev.includes(d)) {
                            return prev.length > 1 ? prev.filter((x) => x !== d) : prev;
                          }
                          return [...prev, d];
                        });
                      }}
                      className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        active
                          ? "bg-gradient-to-br from-[#1C1F2A] to-[#13151D] text-[#F5F2EB] border-[#D4AF37] shadow-[0_0_22px_rgba(212,175,55,0.2)]"
                          : "bg-[#171A23]/80 text-[#E5E7EB] border-white/10 hover:border-white/25"
                      }`}
                    >
                      <div>
                        <p className="font-bold text-sm">{t.destinos[d].label}</p>
                        <p className={`text-xs mt-0.5 ${active ? "text-[#F3D98B]" : "text-[#9CA3B0]"}`}>
                          {t.destinos[d].desc}
                        </p>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center text-[11px] font-bold shrink-0 ${
                          active
                            ? "bg-[#D4AF37] text-[#0B0C10] border-[#F6E27A]"
                            : "border-white/25 text-transparent"
                        }`}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setDestinosSeleccionados(["minca", "mendihuaca", "tayrona"])}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    destinosSeleccionados.length === 3
                      ? "bg-gradient-to-br from-[#1C1F2A] to-[#13151D] text-[#F5F2EB] border-[#D4AF37] shadow-[0_0_22px_rgba(212,175,55,0.2)]"
                      : "bg-[#171A23]/80 text-[#E5E7EB] border-white/10 hover:border-white/25"
                  }`}
                >
                  <div>
                    <p className="font-bold text-sm">
                      {locale === "en"
                        ? "🔄 Full Corridor (All 3)"
                        : locale === "fr"
                        ? "🔄 Tout le Corridor (3)"
                        : locale === "de"
                        ? "🔄 Gesamter Korridor (3)"
                        : "🔄 Todo el Corredor"}
                    </p>
                    <p
                      className={`text-xs mt-0.5 ${
                        destinosSeleccionados.length === 3 ? "text-[#F3D98B]" : "text-[#9CA3B0]"
                      }`}
                    >
                      Minca + Mendihuaca + Tayrona
                    </p>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center text-[11px] font-bold shrink-0 ${
                      destinosSeleccionados.length === 3
                        ? "bg-[#D4AF37] text-[#0B0C10] border-[#F6E27A]"
                        : "border-white/25 text-transparent"
                    }`}
                  >
                    ✓
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-white/10">
              <h2 className="font-serif text-lg font-bold text-[#F5F2EB]">
                {t.duracionYViajeros}
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { d: 1 as DuracionDias, label: t.pasadia },
                    { d: 2 as DuracionDias, label: t.dosDias },
                    { d: 3 as DuracionDias, label: t.tresDias },
                  ]
                ).map((opt) => (
                  <button
                    key={opt.d}
                    type="button"
                    onClick={() => setDuracion(opt.d)}
                    className={`py-3 px-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                      duracion === opt.d
                        ? "bg-gradient-to-br from-[#1F2330] to-[#151821] text-[#F3D98B] border-[#D4AF37] shadow-[0_0_16px_rgba(212,175,55,0.18)]"
                        : "bg-[#171A23]/80 text-[#D4D8E2] border-white/10 hover:border-white/25"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                {([1, 2, 3] as GrupoViajeros[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPax(p)}
                    className={`py-2.5 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                      pax === p
                        ? "bg-[#1B1E28] text-[#F5F2EB] border-[#C9CED8] shadow-[0_0_14px_rgba(201,206,216,0.16)]"
                        : "bg-[#15171F] text-[#9CA3B0] border-white/10 hover:border-white/25"
                    }`}
                  >
                    {p === 1 ? "1 Pax" : p === 2 ? "2 Pax" : "3+ Pax"}
                  </button>
                ))}
              </div>

              {/* Fecha de inicio del viaje (calendario exacto + atajos) */}
              <div className="pt-3 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#F3D98B]">
                    {locale === "en"
                      ? "📅 When does your trip start?"
                      : locale === "fr"
                      ? "📅 Quand commence votre voyage ?"
                      : locale === "de"
                      ? "📅 Wann beginnt deine Reise?"
                      : "📅 ¿Cuándo inicia tu viaje?"}
                  </p>
                  <span className="text-[11px] text-[#A9B0BC] capitalize">
                    {formatFechaDiaCorta(fechaInicioViaje, locale)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      ymd: hoyYMD,
                      label:
                        locale === "en"
                          ? "Today"
                          : locale === "fr"
                          ? "Aujourd'hui"
                          : locale === "de"
                          ? "Heute"
                          : "Hoy",
                    },
                    {
                      ymd: mananaYMD,
                      label:
                        locale === "en"
                          ? "Tomorrow"
                          : locale === "fr"
                          ? "Demain"
                          : locale === "de"
                          ? "Morgen"
                          : "Mañana",
                    },
                    {
                      ymd: proximoFindeYMD,
                      label:
                        locale === "en"
                          ? "Weekend"
                          : locale === "fr"
                          ? "Week-end"
                          : locale === "de"
                          ? "Wochenende"
                          : "Fin de semana",
                    },
                  ].map((opt) => (
                    <button
                      key={opt.ymd}
                      type="button"
                      onClick={() => setFechaInicioViaje(opt.ymd)}
                      className={`py-2 px-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                        fechaInicioViaje === opt.ymd
                          ? "bg-gradient-to-br from-[#1F2330] to-[#151821] text-[#F3D98B] border-[#D4AF37] shadow-[0_0_14px_rgba(212,175,55,0.18)]"
                          : "bg-[#15171F] text-[#9CA3B0] border-white/10 hover:border-white/25"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <input
                  type="date"
                  min={hoyYMD}
                  value={fechaInicioViaje}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val && val >= hoyYMD) setFechaInicioViaje(val);
                  }}
                  style={{ colorScheme: "dark" }}
                  className="w-full py-2.5 px-3.5 rounded-2xl bg-[#15171F] text-[#F5F2EB] text-xs font-semibold border border-white/15 focus:border-[#D4AF37] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPaso(2)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#F6E27A] via-[#D4AF37] to-[#B38922] hover:brightness-105 text-[#0B0C10] font-extrabold text-sm shadow-[0_0_28px_rgba(212,175,55,0.3)] cursor-pointer transition-all"
            >
              {t.continuar}
            </button>
          </div>
        )}

        {/* PASO 2: ESTILO Y PRESUPUESTO */}
        {paso === 2 && (
          <div className="bg-[#12141B]/95 rounded-3xl border border-white/12 p-5 sm:p-6 shadow-[0_16px_45px_rgba(0,0,0,0.55)] space-y-5">
            <h2 className="font-serif text-lg font-bold text-[#F5F2EB]">{t.estiloTitulo}</h2>

            <div className="space-y-3">
              {(["economico", "confort", "premium"] as NivelPresupuesto[]).map((niv) => {
                const info = t.estilos[niv];
                const active = presupuesto === niv;
                return (
                  <button
                    key={niv}
                    type="button"
                    onClick={() => {
                      setPresupuesto(niv);
                      setSeed(0);
                      setPaso(3);
                      trackEvent("armador_ruta_generada", {
                        region_destino: destinosSeleccionados.join("+"),
                        estilo_presupuesto: niv,
                        duracion_dias: duracion,
                        num_personas: pax,
                        total_estimado_cop: totalCOP,
                      });
                    }}
                    className={`w-full text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex items-start gap-4 ${
                      active
                        ? "bg-gradient-to-br from-[#1D202B] to-[#13151D] text-[#F5F2EB] border-[#D4AF37] shadow-[0_0_24px_rgba(212,175,55,0.22)]"
                        : "bg-[#171A23]/80 text-[#E5E7EB] border-white/10 hover:border-[#D4AF37]/60"
                    }`}
                  >
                    <span className="text-3xl shrink-0">{info.icon}</span>
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-serif text-base font-bold text-[#F5F2EB]">
                          {info.titulo}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            active
                              ? "bg-gradient-to-r from-[#F6E27A] to-[#D4AF37] text-[#0B0C10]"
                              : "bg-[#1E222E] text-[#F3D98B] border border-[#D4AF37]/35"
                          }`}
                        >
                          {info.rango}
                        </span>
                      </div>
                      <p className="text-xs text-[#A9B0BC]">{info.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPaso(1)}
                className="px-4 py-3 rounded-2xl border border-white/15 bg-[#161922] text-xs font-bold text-[#C9CED8] hover:text-white cursor-pointer"
              >
                {t.atras}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaso(3);
                  trackEvent("armador_ruta_generada", {
                    region_destino: destinosSeleccionados.join("+"),
                    estilo_presupuesto: presupuesto,
                    duracion_dias: duracion,
                    num_personas: pax,
                    total_estimado_cop: totalCOP,
                  });
                }}
                className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-[#F6E27A] via-[#D4AF37] to-[#B38922] hover:brightness-105 text-[#0B0C10] font-extrabold text-sm shadow-[0_0_28px_rgba(212,175,55,0.3)] cursor-pointer"
              >
                {t.verMiRuta}
              </button>
            </div>
          </div>
        )}

        {/* PASO 3: ITINERARIO RECOMENDADO */}
        {paso === 3 && (
          <div className="space-y-6">
            {/* Resumen Superior Oro & Negro */}
            <div className="rounded-3xl bg-gradient-to-br from-[#191C26] via-[#12141B] to-[#0D0E13] text-[#F5F2EB] p-5 sm:p-6 shadow-[0_14px_45px_rgba(0,0,0,0.6)] border border-[#D4AF37]/45 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#F3D98B]">
                    {t.totalEstimado} · {duracion}D / {pax === 3 ? "3+" : pax} Pax
                  </span>
                  <div className="flex items-baseline gap-2.5 mt-1 flex-wrap">
                    <span className="font-serif text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#FFFFFF] via-[#F6E27A] to-[#D4AF37] bg-clip-text text-transparent">
                      {formatPrecio(totalCOP, "COP")}
                    </span>
                    <span className="text-xs text-[#C9CED8]">
                      ({t.aproxUsd} ${Math.round(totalCOP / TASA_USD_COP)} USD)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setSeed((s) => s + 1);
                      trackEvent("armador_ruta_regenerar", {
                        region_destino: destinosSeleccionados.join("+"),
                        estilo_presupuesto: presupuesto,
                      });
                    }}
                    className="px-4 py-2 rounded-full bg-gradient-to-r from-[#F6E27A] via-[#D4AF37] to-[#B38922] text-[#0B0C10] text-xs font-extrabold hover:brightness-105 cursor-pointer transition-all shadow-[0_0_18px_rgba(212,175,55,0.28)]"
                  >
                    {t.cambiarCombinacion}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaso(1)}
                    className="px-3.5 py-2 rounded-full bg-white/10 text-[#E5E7EB] border border-white/20 text-xs font-semibold hover:bg-white/15 cursor-pointer"
                  >
                    {t.ajustar}
                  </button>
                  <button
                    type="button"
                    disabled={todasLasParadas.length === 0}
                    onClick={handleAbrirRecorridoMaps}
                    className="px-4 py-2 rounded-full bg-[#171A23] text-[#F3D98B] border border-[#D4AF37]/50 text-xs font-bold hover:bg-[#1E222E] disabled:opacity-40 cursor-pointer transition-all"
                  >
                    🗺️{" "}
                    {locale === "en"
                      ? "View Route in Maps"
                      : locale === "fr"
                      ? "Voir l'itinéraire Maps"
                      : locale === "de"
                      ? "Route in Maps"
                      : "Ver Recorrido en Google Maps"}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[#9CA3B0]">{t.notaPrecios}</p>
            </div>

            {/* Días */}
            {diasPlan.map((dia) => (
              <div key={dia.diaNumero} className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-3.5 py-1 rounded-full bg-[#171A23] border border-[#D4AF37]/45 text-[#F3D98B] text-xs font-bold shadow-[0_0_14px_rgba(212,175,55,0.12)]">
                    {dia.tituloDia}
                  </span>
                  <div className="h-px flex-1 bg-gradient-to-r from-[#D4AF37]/35 to-white/10" />
                </div>

                {dia.bloques.length === 0 ? (
                  <div className="bg-[#12141B] rounded-2xl border border-white/10 p-5 text-xs text-[#9CA3B0] text-center">
                    {t.sinOpciones}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {dia.bloques.map((b, idx) => (
                      <button
                        key={`${dia.diaNumero}-${b.momento}-${idx}`}
                        type="button"
                        onClick={() => {
                          setModalBlock(b);
                          trackEvent("armador_ruta_ver_ficha", {
                            aliado_nombre: b.aliadoNombre,
                            tipo_categoria: b.tipoCategoria,
                            momento_dia: b.momento,
                            region_destino: b.zonaSlug,
                          });
                        }}
                        className="w-full text-left group block bg-[#13161E]/95 rounded-3xl border border-white/10 hover:border-[#D4AF37]/60 p-3.5 sm:p-4 shadow-[0_8px_30px_rgba(0,0,0,0.45)] transition-all active:scale-[0.99] cursor-pointer"
                      >
                        <div className="flex flex-col sm:flex-row gap-3.5 items-stretch">
                          <div className="w-full sm:w-32 h-48 sm:h-32 rounded-2xl overflow-hidden bg-[#1A1E29] border border-white/10 shrink-0 flex items-center justify-center">
                            {b.imagenUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={b.imagenUrl}
                                alt={b.aliadoNombre}
                                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                                style={{ objectPosition: b.objectPosition || "center center" }}
                                loading="lazy"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <span className="text-3xl">{b.icono}</span>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                            <div>
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-[11px] font-bold text-[#C9CED8] uppercase tracking-wide">
                                  {b.etiqueta}
                                </span>
                                <span className="text-xs font-extrabold text-[#F6E27A] bg-[#1E222D] border border-[#D4AF37]/40 px-2.5 py-0.5 rounded-full">
                                  {b.precioDetalle}
                                </span>
                              </div>

                              <h3 className="font-serif text-base font-bold text-[#F5F2EB] mt-1 line-clamp-2 group-hover:text-[#F6E27A] transition-colors">
                                {b.titulo}
                              </h3>

                              <div className="flex items-center gap-2 text-xs text-[#9CA3B0] mt-0.5 flex-wrap">
                                <span className="font-semibold text-[#D6DAE3]">
                                  {b.aliadoNombre}
                                </span>
                                {b.rating && b.reviewsCount ? (
                                  <span className="text-[11px] text-[#F3D98B] font-semibold">
                                    ★ {Number(b.rating).toFixed(1)} ({b.reviewsCount})
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            <div className="w-full py-2 px-4 rounded-full bg-white/10 text-[#E5E7EB] border border-white/20 group-hover:bg-white/15 group-hover:border-[#D4AF37]/50 text-xs font-semibold text-center transition-all">
                              {t.verFicha} ➔
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL DETALLE RÁPIDO SIN SALIR DEL ARMADOR */}
      {modalBlock && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalBlock(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#12141B] border border-[#D4AF37]/40 shadow-[0_20px_60px_rgba(0,0,0,0.75)] text-[#F5F2EB]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative max-h-80 bg-black/50 overflow-hidden flex items-center justify-center">
              {modalBlock.imagenUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={modalBlock.imagenUrl}
                  alt={modalBlock.aliadoNombre}
                  className="w-full max-h-80 object-contain"
                  style={{ objectPosition: modalBlock.objectPosition || "center center" }}
                />
              ) : (
                <span className="text-5xl">{modalBlock.icono}</span>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#12141B] via-transparent to-black/35" />
              <button
                type="button"
                onClick={() => setModalBlock(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 flex items-center justify-center text-sm font-bold cursor-pointer"
                aria-label="Cerrar"
              >
                ✕
              </button>
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/65 border border-[#D4AF37]/40 text-[#F3D98B] text-[11px] font-bold">
                {modalBlock.etiqueta}
              </span>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#F5F2EB] leading-snug">
                    {modalBlock.titulo}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-[#C9CED8] mt-1 flex-wrap">
                    <span className="font-semibold">{modalBlock.aliadoNombre}</span>
                    {modalBlock.rating && modalBlock.reviewsCount ? (
                      <span className="text-[#F3D98B] font-semibold">
                        ★ {Number(modalBlock.rating).toFixed(1)} ({modalBlock.reviewsCount})
                      </span>
                    ) : null}
                  </div>
                </div>
                <span className="shrink-0 text-xs font-extrabold text-[#F6E27A] bg-[#1E222D] border border-[#D4AF37]/45 px-3 py-1 rounded-full">
                  {modalBlock.precioDetalle}
                </span>
              </div>

              {modalBlock.descripcion && (
                <p className="text-xs sm:text-sm text-[#A9B0BC] leading-relaxed whitespace-pre-line">
                  {modalBlock.descripcion}
                </p>
              )}

              <div className="pt-2 space-y-2.5">
                {modalBlock.whatsapp && (
                  <button
                    type="button"
                    onClick={() => {
                      const cleanPhone = modalBlock.whatsapp.replace(/\D/g, "");
                      if (!cleanPhone) return;
                      trackWhatsAppClick({
                        aliado_nombre: modalBlock.aliadoNombre,
                        tipo_categoria: modalBlock.tipoCategoria,
                        seccion_origen: "armador_rutas",
                        region_destino: modalBlock.zonaSlug,
                        eventoId: modalBlock.eventoId,
                        eventoTitulo: modalBlock.titulo,
                        negocioNombre: modalBlock.aliadoNombre,
                        negocioId: modalBlock.negocioId,
                        precio: modalBlock.precioEstimadoCOP,
                      });
                      const msg =
                        locale === "en"
                          ? `🌿 Hi ${modalBlock.aliadoNombre}, I built my route on PaDónde (${duracion}D, ${pax} pax) and would like to book: ${modalBlock.titulo}`
                          : `🌿 Hola ${modalBlock.aliadoNombre}, armé mi ruta en PaDónde (${duracion}D, ${pax === 3 ? "3+" : pax} pax) y quiero reservar: ${modalBlock.titulo}`;
                      window.open(
                        `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`,
                        "_blank",
                        "noopener,noreferrer"
                      );
                    }}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#F6E27A] via-[#D4AF37] to-[#B38922] hover:brightness-105 text-[#0B0C10] text-sm font-extrabold cursor-pointer transition-all shadow-[0_0_24px_rgba(212,175,55,0.28)]"
                  >
                    {t.reservarWa}
                  </button>
                )}

                <div className="flex items-center gap-2">
                  {modalBlock.googleMapsUrl && (
                    <a
                      href={modalBlock.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold text-[#E5E7EB] text-center"
                    >
                      📍 Google Maps
                    </a>
                  )}
                  <Link
                    href={(() => {
                      const sinLocale = modalBlock.fichaHref.replace(/^\/(es|en|fr|de)(?=\/|$)/, "");
                      return sinLocale.startsWith("/") ? sinLocale : `/${sinLocale}`;
                    })()}
                    locale={locale}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold text-[#E5E7EB] text-center"
                  >
                    🔗 {t.verFicha}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
