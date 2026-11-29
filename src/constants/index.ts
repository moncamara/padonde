import type { CategoriaEvento, ZonaSlug } from "@/lib/types";

// ─── Zonas ────────────────────────────────────────────────────────────────────

export type ZonaConfig = {
  slug: ZonaSlug;
  nombre: string;
  nombreCorto: string;
  descripcion: string;
  activa: boolean;
};

/** Zonas disponibles en la plataforma — ordenadas por prioridad de lanzamiento */
export const ZONAS: ZonaConfig[] = [
  {
    slug: "minca",
    nombre: "Minca",
    nombreCorto: "Minca",
    descripcion: "Pueblo de montaña en la Sierra Nevada de Santa Marta",
    activa: true,
  },
  {
    slug: "mendihuaca",
    nombre: "Mendihuaca",
    nombreCorto: "Mendihuaca",
    descripcion: "Playas vírgenes, río, surf y naturaleza a los pies de la Sierra Nevada",
    activa: true,
  },
  {
    slug: "tayrona",
    nombre: "Parque Tayrona",
    nombreCorto: "Tayrona",
    descripcion: "Parque Nacional Natural Tayrona, playas vírgenes y naturaleza",
    activa: true,
  },
  {
    slug: "taganga",
    nombre: "Taganga",
    nombreCorto: "Taganga",
    descripcion: "Bahía de pescadores, buceo en arrecifes y atardeceres mágicos en el Caribe",
    activa: false, // Fase 2 — En preparación interna en admin
  },
  {
    slug: "palomino",
    nombre: "Palomino",
    nombreCorto: "Palomino",
    descripcion: "Río, mar, surf y vida bohemia en la Guajira y Magdalena",
    activa: false, // Fase 2
  },
  {
    slug: "santa-marta",
    nombre: "Santa Marta",
    nombreCorto: "Sta. Marta",
    descripcion: "La ciudad más antigua de Colombia",
    activa: false, // Se activa en Fase 3
  },
];

export const getZona = (slug: string) =>
  ZONAS.find((z) => z.slug === slug || (slug === "tairona" && z.slug === "tayrona")) ?? null;

// ─── Categorías ───────────────────────────────────────────────────────────────

export type CategoriaConfig = {
  id: CategoriaEvento;
  label: string;
  labelEn: string;
  emoji: string;
};

/** Categorías con sus etiquetas e íconos para filtros y badges */
export const CATEGORIAS: CategoriaConfig[] = [
  { id: "rumba",       label: "Rumba",       labelEn: "Party & Nightlife", emoji: "🪩" },
  { id: "comida",      label: "Comida",      labelEn: "Food",              emoji: "🍽️" },
  { id: "bienestar",   label: "Bienestar",   labelEn: "Wellness",          emoji: "🧘" },
  { id: "tours",       label: "Tours",       labelEn: "Tours",             emoji: "🌿" },
  { id: "arte",        label: "Arte & Cultura", labelEn: "Art & Culture",  emoji: "🎨" },
  { id: "hospedaje",   label: "Hospedaje",   labelEn: "Stay",              emoji: "🏡" },
  { id: "artesanias",  label: "Artesanías",  labelEn: "Crafts",            emoji: "🪡" },
];

export const getCategoria = (id: CategoriaEvento) =>
  CATEGORIAS.find((c) => c.id === id) ??
  (id === "musica"
    ? { id: "rumba" as CategoriaEvento, label: "Rumba", labelEn: "Party & Nightlife", emoji: "🪩" }
    : null);

/** Categorías exclusivas para creación y edición de eventos/planes (excluye hospedajes, los cuales tienen su propio módulo en /admin/hospedajes) */
export const CATEGORIAS_EVENTOS: CategoriaConfig[] = CATEGORIAS.filter(
  (c) => c.id !== "hospedaje"
);

// ─── Inteligencia Territorial (UX Contextual por Región) ──────────────────────

import configTerritorialData from "./config_territorial.json";

export type CriterioOrdenFeed = "agenda_primero" | "hospedaje_primero";

export type EstrategiaOrdenPublicoAliados =
  | "prioridad_aliados"
  | "rotacion_diaria"
  | "actividad_reciente"
  | "curaduria_manual";

export interface ConfigOrdenPublicoAliados {
  estrategia: EstrategiaOrdenPublicoAliados;
  posicionesManuales?: Record<string, number>;
  fechasEdicionAliados?: Record<string, string>;
}

export type CapsulaTerritorialConfig = {
  activa: boolean;
  etiqueta?: string;
  titulo?: string;
  descripcion?: string;
  video_url: string;
  poster_url?: string;
  duracion_segundos?: number;
};

export type TerritorialUXConfig = {
  ordenCategorias: CategoriaEvento[];
  criterioOrdenFeed: CriterioOrdenFeed;
  capsula?: CapsulaTerritorialConfig;
};

/**
 * Configuración de UX por región cargada directamente desde el archivo JSON:
 * adapta el orden del menú de categorías y la prioridad del feed general sin tocar la BD.
 */
export const CONFIG_TERRITORIAL: Record<string, TerritorialUXConfig> =
  configTerritorialData as Record<string, TerritorialUXConfig>;

/**
 * Obtiene la configuración de UX para una región con fallback seguro a Minca.
 */
export function getTerritorialConfig(
  zonaSlug?: string,
  customConfig?: Record<string, TerritorialUXConfig>
): TerritorialUXConfig {
  const fuente = customConfig || CONFIG_TERRITORIAL;
  if (zonaSlug && fuente[zonaSlug]) {
    return fuente[zonaSlug];
  }
  return fuente?.minca || CONFIG_TERRITORIAL.minca;
}

/**
 * Devuelve el array de categorías ordenado contextualmente según la región activa.
 */
export function getCategoriasParaZona(
  zonaSlug?: string,
  customConfig?: Record<string, TerritorialUXConfig>
): CategoriaConfig[] {
  const config = getTerritorialConfig(zonaSlug, customConfig);
  const ordenMap = new Map<string, number>(
    config.ordenCategorias.map((catId, index) => [catId, index])
  );

  return [...CATEGORIAS].sort((a, b) => {
    const ordenA = ordenMap.has(a.id) ? ordenMap.get(a.id)! : 999;
    const ordenB = ordenMap.has(b.id) ? ordenMap.get(b.id)! : 999;
    return ordenA - ordenB;
  });
}

// ─── Comisiones ───────────────────────────────────────────────────────────────

/** Porcentaje que retiene la plataforma sobre ventas de boletería (0–1) */
export const COMISION_BOLETERIA = 0.10; // 10%

// ─── Contacto Comercial ───────────────────────────────────────────────────────

/** Número oficial de WhatsApp de PaDónde para negocios y publicaciones */
export const WHATSAPP_CONTACTO = "573013010194";

/**
 * Genera un enlace de WhatsApp directo con mensaje predefinido.
 * @param numero - Número con código de país, ej: "573001234567"
 * @param mensaje - Texto preescrito (se URL-encoda automáticamente)
 */
export const whatsappLink = (numero: string, mensaje: string) =>
  `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;

// ─── CTA Dinámicos por Categoría ──────────────────────────────────────────────

import configCTACategoriasData from "./config_cta_categorias.json";

export type CategoriaCTAConfig = {
  icon: string;
  boton: Record<string, string>;
  mensaje: Record<string, string>;
};

export type ConfigCTACategorias = Record<string, CategoriaCTAConfig>;

export const CONFIG_CTA_CATEGORIAS: ConfigCTACategorias =
  configCTACategoriasData as ConfigCTACategorias;

/**
 * Retorna la configuración de CTA (texto del botón, icono y plantilla del mensaje)
 * adaptada al tipo de negocio/evento y al idioma del usuario, con fallback seguro a default.
 */
export function getCategoriaCTA(
  categoria?: string | null,
  locale: string = "es"
): { label: string; icon: string; mensajeTemplate: string } {
  const ctas = CONFIG_CTA_CATEGORIAS;
  const config =
    (categoria && ctas[categoria]) || ctas["default"] || {
      icon: "💬",
      boton: { es: "Consultar - Reservar", en: "Inquire - Book" },
      mensaje: {
        es: "¡Hola! Vi tu publicación \"{titulo}\" en PaDónde. [Reserva PaDónde 🌿] Me interesa saber disponibilidad y cómo llegar.",
        en: "Hello! I saw your post \"{titulo}\" on PaDónde. [PaDónde Booking 🌿] I am interested in availability and how to get there.",
      },
    };

  const label = config.boton[locale] || config.boton["es"] || "Consultar - Reservar";
  const icon = config.icon || "💬";
  const mensajeTemplate = config.mensaje[locale] || config.mensaje["es"] || "";

  return { label, icon, mensajeTemplate };
}

// ─── Configuración de Rotación de Portadas ──────────────────────────────────

export type RotacionPortadasConfig = {
  /**
   * Si está activa, rota de forma determinista la portada de los eventos
   * entre su imagen_url principal y las fotos de su galería.
   * Por defecto: false (imágenes fijas estáticas en producción).
   */
  activa: boolean;
  /**
   * Intervalo en días para cambiar de fotografía (1 = rotación diaria, 3 = cada 3 días, 7 = semanal)
   */
  intervaloDias: number;
  /**
   * Si es true, rota también las portadas de hospedajes (por defecto false para estabilidad en alojamientos)
   */
  incluirHospedajes: boolean;
};

/**
 * Interruptor global para rotación dinámica de fotos en la cartelera.
 * Mantener en activa: false para producción a fin de preservar la estabilidad visual,
 * rendimiento óptimo y almacenamiento en caché.
 */
export const ROTACION_PORTADAS_CONFIG: RotacionPortadasConfig = {
  activa: false,
  intervaloDias: 1,
  incluirHospedajes: false,
};


