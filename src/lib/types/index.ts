/**
 * Tipos centrales de PaDónde.
 * Estos tipos reflejan la estructura de la base de datos en Supabase.
 * Cualquier cambio en el schema de BD debe reflejarse aquí primero.
 */

// ─── Enumeraciones ────────────────────────────────────────────────────────────

/** Slugs de las zonas geográficas soportadas */
export type ZonaSlug = "minca" | "tairona" | "santa-marta" | "mendihuaca" | "taganga" | "tayrona" | "palomino";

/** Categorías de eventos — usadas para filtros y badges */
export type CategoriaEvento =
  | "rumba"
  | "musica"
  | "comida"
  | "bienestar"
  | "tours"
  | "arte"
  | "hospedaje"
  | "transporte"
  | "artesanias";

/** Planes de suscripción de un negocio */
export type PlanNegocio = "gratis" | "pro" | "premium";

/** Filtro de tiempo en el feed público: 'hoy', 'manana', o una fecha específica 'YYYY-MM-DD' */
export type FiltroTiempo = "hoy" | "manana" | string;


// ─── Entidades principales ────────────────────────────────────────────────────

export type Zona = {
  id: string;
  nombre: string;
  slug: ZonaSlug;
  descripcion: string;
  imagen_url: string | null;
  activa: boolean;
};

export type Negocio = {
  id: string;
  zona_id: string;
  nombre: string;
  descripcion: string | null;
  categoria: CategoriaEvento;
  whatsapp: string;        // Número con código de país, ej: "573001234567"
  instagram: string | null;
  foto_url: string | null;
  plan: PlanNegocio;
  plan_expira_en: string | null; // ISO 8601
  activo: boolean;
  google_rating?: number | null;
  google_total_reviews?: number | null;
  google_maps_url?: string | null;
  google_review_url?: string | null;
  created_at: string;
};

export type Evento = {
  id: string;
  slug?: string | null;
  negocio_id: string;
  zona_id: string;
  titulo: string;
  descripcion: string | null;
  tipo: CategoriaEvento;
  categorias?: CategoriaEvento[];
  precio: number | null;           // null = gratis o precio a consultar
  precio_moneda: "COP" | "USD";
  fecha_inicio: string;            // ISO 8601
  fecha_fin: string | null;        // null = evento puntual sin duración definida
  imagen_url: string | null;
  video_url?: string | null;
  destacado: boolean;              // Los planes pro/premium pueden destacar eventos
  orden_destacado?: number | null; // Prioridad manual entre destacados (1, 2, 3 o 99 = Auto)
  destacado_hasta?: string | null; // Fecha ISO límite de vigencia como destacado (null = indefinido)
  tiene_boleteria: boolean;        // Si tiene venta de tickets integrada
  activo: boolean;
  created_at: string;
  traducciones?: Record<string, { titulo: string; descripcion: string }> | null;
  /** Datos opcionales para hospedajes (habitaciones, cotizador, reputación Google) y horarios estructurados */
  metadata_hospedaje?: HospedajeMetadata | null;
  /** Atributos directos de recurrencia (compatibilidad null-safe) */
  es_recurrente?: boolean;
  dias_recurrentes?: number[];
  /** Insignia Social Proof / Recomendado por locales */
  es_recomendado_local?: boolean;
  badge_local?: boolean;
  // Relación — se incluye en queries con JOIN
  negocio?: {
    id?: string;
    nombre: string;
    whatsapp: string;
    instagram?: string | null;
    activo?: boolean;
    google_rating?: number | null;
    google_total_reviews?: number | null;
    google_maps_url?: string | null;
    google_review_url?: string | null;
    plan?: string | null;
    plan_expira_en?: string | null;
  };
};

// ─── Tipos de Hospedaje y Cotizador ──────────────────────────────────────────

export type BadgeHabitacion = {
  icono: string;
  texto: string;
};

export type HabitacionHospedaje = {
  id: string;
  titulo: string;
  descripcion?: string;
  precio_noche_cop: number;
  capacidad_max: number;
  fotos: string[];
  badges: (BadgeHabitacion | string)[];
  es_recomendado_local?: boolean;
  badge_local?: boolean;
};

export type GoogleReputacion = {
  rating: number;             // ej: 4.8
  total_reviews: number;      // ej: 245
  maps_url: string;           // ej: "https://maps.app.goo.gl/..."
};

export type HorarioExperiencia = {
  hora_inicio?: string;
  hora_fin?: string;
  es_recurrente?: boolean;
  dias_recurrentes?: number[];
  fecha_limite_vigencia?: string | null;
};

export type ModoVisualizacionHospedaje = "habitaciones_con_fotos" | "galeria_y_lista_precios";

/** Null-safe: cualquier valor distinto de "galeria_y_lista_precios" se trata como "habitaciones_con_fotos". */
export function resolverModoVisualizacion(valor: unknown): ModoVisualizacionHospedaje {
  return valor === "galeria_y_lista_precios" ? "galeria_y_lista_precios" : "habitaciones_con_fotos";
}

export interface PedidosMenuConfig {
  habilitarPedidos: boolean;
  nequiLlave?: string;
  qrPagoUrl?: string;
  linkPagoTarjeta?: string;
  permitirPagoAlFinal?: boolean;
  permitirPagoAnticipado?: boolean;
  permitirPagoEfectivo?: boolean;
  pinCaja?: string;
}

export type ExpedicionLocale = "es" | "en" | "fr" | "de";
export type ExpedicionTextoI18n = Partial<Record<ExpedicionLocale, string>> & { es?: string };
export type ExpedicionListaI18n = Partial<Record<ExpedicionLocale, string[]>> & { es?: string[] };

export interface ExpedicionItinerarioPaso {
  hora: string;
  titulo: ExpedicionTextoI18n;
  detalle: ExpedicionTextoI18n;
}

export interface ExpedicionItem {
  id: string;
  categoriaId: string;
  destacado?: boolean;
  altitud?: string;
  dificultad?: "baja" | "media" | "alta" | string;
  duracion: ExpedicionTextoI18n;
  titulos: ExpedicionTextoI18n;
  resumen: ExpedicionTextoI18n;
  incluye?: ExpedicionListaI18n;
  queLlevar?: ExpedicionListaI18n;
  tipoTarifa: "escalonada_grupo" | "por_persona";
  preciosCOP: { pax1: number; pax2?: number; pax3?: number; pax4?: number };
  preciosUSD: { pax1: number; pax2?: number; pax3?: number; pax4?: number };
  itinerario: ExpedicionItinerarioPaso[];
}

export interface ExpedicionCategoria {
  id: string;
  icono: string;
  titulos: ExpedicionTextoI18n;
}

export interface ExpedicionesCatalogData {
  tituloSeccion: ExpedicionTextoI18n;
  subtituloSeccion: ExpedicionTextoI18n;
  categorias: ExpedicionCategoria[];
  expediciones: ExpedicionItem[];
}

export type HospedajeMetadata = {
  check_in_hora?: string;     // ej: "15:00"
  check_out_hora?: string;    // ej: "11:00"
  google_reputacion?: GoogleReputacion;
  habitaciones?: HabitacionHospedaje[];
  galeria_fotos?: string[];   // Fotos adicionales de vitrina (hasta 5 fotos para restaurantes, tours, o locales)
  /** Galería unificada de habitaciones para el modo "galeria_y_lista_precios" */
  galeria_habitaciones?: string[];
  /** Modo visual del hospedaje. null/undefined ⇒ "habitaciones_con_fotos" (retrocompatible) */
  modo_visualizacion?: ModoVisualizacionHospedaje | null;
  menu_url?: string;          // Enlace directo a carta digital (PDF, Canva, link)
  menu_fotos?: string[];      // Fotos de las páginas de la carta
  google_review_url?: string; // Enlace directo para calificar en Google
  menu_interactivo?: boolean; // Carta digital interactiva multilingüe
  solo_menu?: boolean;        // SaaS Marca Blanca: solo carta digital, oculto en carteleras turísticas
  reel_activo?: boolean;      // Reel / Video corto en vivo en la cabecera de la carta
  menu_tema?: "fogon" | "sierra" | "caribe" | "oro" | "oceano_plata" | "velvet_crema" | "perla_seda" | "origen_mural" | "hacienda_caoba"; // Tema visual de autor para la carta
  menu_data?: any;            // Estructura JSON de la carta digital (categorías, platos, precios y traducciones)
  pedidos_config?: PedidosMenuConfig; // Configuración opcional de Pedido & Pago Directo en la carta digital
  link_pago_tarjeta?: string; // Link opcional de pago con tarjeta (Bold / Wompi / Mercado Pago)
  horario?: HorarioExperiencia; // Horario limpio y recurrencia para experiencias gastronómicas, bares y miradores
  posicion_portada?: string;  // Enfoque vertical de la portada (ej: "20%", "50%", "80%")
  posicionPortada?: string;   // Alias camelCase de compatibilidad
  es_recomendado_local?: boolean;
  badge_local?: boolean;
  badges?: (string | BadgeHabitacion)[];
  orden_destacado?: number | null;
  destacado_hasta?: string | null;
  expediciones_data?: ExpedicionesCatalogData | null; // Catálogo interactivo de expediciones y tours
};

// ─── Tipos de Servicios Esenciales e Info Útil ────────────────────────────────

export type CategoriaServicioEsencial =
  | "efectivo"
  | "transporte"
  | "salud"
  | "comercio"
  | "general";

export type MetadataComercialServicio = {
  imagenes?: string[];
  fotos?: string[];
  video_url?: string | null;
  posicion_portada?: string;
  posicionPortada?: string;
  google_rating?: number | null;
  google_reviews_count?: number | null;
  google_review_url?: string | null;
  [key: string]: any;
};

export type ServicioEsencial = {
  id: string;
  zona_id: string;
  negocio_id?: string | null;
  categoria: CategoriaServicioEsencial;
  nombre_comercial: string;
  subtitulo: string;
  logo_url: string | null;
  imagen_lugar_url: string | null;
  imagen_url?: string | null;
  fotos?: string[];
  galeria_fotos?: string[];
  whatsapp: string;
  mensaje_whatsapp_default: string | null;
  google_maps_url: string | null;
  google_rating?: number | null;
  google_reviews_count?: number | null;
  google_review_url?: string | null;
  negocio?: {
    google_rating?: number | null;
    google_total_reviews?: number | null;
    google_review_url?: string | null;
    google_maps_url?: string | null;
  } | null;
  direccion_referencia: string;
  horario_apertura: string;
  servicios_tags: string[];
  destacado_patrocinado: boolean;
  tipo_acuerdo?: "canje_afiche" | "pago_mensual" | "cortesia";
  orden_prioridad: number;
  activo: boolean;
  boton_whatsapp_activo?: boolean;
  metadata_comercial?: MetadataComercialServicio | null;
  created_at?: string;
};

// ─── Tipos de UI (no van a la BD) ────────────────────────────────────────────

/** Evento enriquecido con datos del negocio para renderizar en el feed */
export type EventoConNegocio = Evento & {
  negocio: Pick<Negocio, "nombre" | "whatsapp" | "instagram">;
};

/** Resultado paginado — para cuando el feed crezca */
export type PaginatedResult<T> = {
  data: T[];
  count: number;
  page: number;
  pageSize: number;
};

// ─── Submódulo Armador de Rutas (Opt-in Curado) ───────────────────────────────
export type ArmadorMomento =
  | "transporte"
  | "manana"
  | "almuerzo"
  | "tarde"
  | "noche"
  | "hospedaje";

export type ArmadorNivelPresupuesto = "economico" | "confort" | "premium";

export interface ArmadorConfig {
  participa: boolean;
  momentos?: ArmadorMomento[];
  presupuesto?: ArmadorNivelPresupuesto;
  presupuestos?: ArmadorNivelPresupuesto[];
  ticket_persona?: number | null;
}

// ─── Submódulo Finanzas y Cobros a Aliados (/admin/cobros) ────────────────────
export * from "./cobros";
