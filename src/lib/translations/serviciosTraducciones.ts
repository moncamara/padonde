import type { ServicioEsencial } from "@/lib/types";

export interface ServicioTraduccion {
  nombre_comercial?: string;
  subtitulo?: string;
  descripcion?: string;
  horario_apertura?: string;
  servicios_tags?: string[];
  mensaje_whatsapp_default?: string;
}

const TRADUCCIONES_SERVICIOS: Record<
  string,
  Partial<Record<"en" | "de" | "fr", ServicioTraduccion>>
> = {
  // Embassy Bank
  embassy: {
    en: {
      subtitulo: "The Bank of Minca • Cash Withdrawal & Currency Exchange",
      horario_apertura: "Monday to Sunday • 8:00 AM - 7:00 PM",
      servicios_tags: [
        "🏧 Cash Withdrawal",
        "💶 Exchange EUR & USD",
        "💳 Card POS Advance",
        "📲 Western Union & Transfers",
      ],
    },
    de: {
      subtitulo: "Die Bank von Minca • Bargeldabhebung & Geldwechsel",
      horario_apertura: "Montag bis Sonntag • 8:00 - 19:00 Uhr",
      servicios_tags: [
        "🏧 Bargeldabhebung",
        "💶 EUR & USD Wechsel",
        "💳 Kartenvorschuss",
        "📲 Western Union & Überweisungen",
      ],
    },
    fr: {
      subtitulo: "La Banque de Minca • Retrait d'Espèces & Change de Devises",
      horario_apertura: "Lundi au Dimanche • 8h00 - 19h00",
      servicios_tags: [
        "🏧 Retrait d'Espèces",
        "💶 Change EUR & USD",
        "💳 Avance par Carte",
        "📲 Western Union & Transferts",
      ],
    },
  },

  // Transporte Sierra Mar
  "sierra-mar": {
    en: {
      subtitulo:
        "Buses to Minca, Pozo Azul & La Tagua • Continuous departures with fixed rates",
      horario_apertura: "Every day • Departures from 7:00 AM to 6:00 PM",
      servicios_tags: [
        "🚐 Bus Santa Marta - Minca",
        "🌿 Routes to Pozo Azul",
        "⛰️ Trips to La Tagua",
        "💰 Official Fixed Rates",
      ],
    },
    de: {
      subtitulo:
        "Kleinbusse nach Minca, Pozo Azul & La Tagua • Regelmäßige Fahrten zu Festpreisen",
      horario_apertura: "Täglich • Abfahrten von 7:00 bis 18:00 Uhr",
      servicios_tags: [
        "🚐 Bus Santa Marta - Minca",
        "🌿 Routen nach Pozo Azul",
        "⛰️ Fahrten nach La Tagua",
        "💰 Offizielle Festpreise",
      ],
    },
    fr: {
      subtitulo:
        "Minibus pour Minca, Pozo Azul & La Tagua • Départs réguliers à tarifs fixes",
      horario_apertura: "Tous les jours • Départs de 7h00 à 18h00",
      servicios_tags: [
        "🚐 Bus Santa Marta - Minca",
        "🌿 Trajets vers Pozo Azul",
        "⛰️ Montée vers La Tagua",
        "💰 Tarifs Fixes Officiels",
      ],
    },
  },

  // Kronos Tech
  "kronos-tech": {
    en: {
      nombre_comercial: "Kronos Tech · Starlink & Digital Solutions",
      subtitulo:
        "Starlink satellite internet, high-speed WiFi mesh networks & IT support in the Sierra 🛰️⚡",
      horario_apertura: "Monday to Sunday • 8:00 AM - 7:00 PM",
      servicios_tags: [
        "🛰️ Professional Starlink Installation & Calibration for homes, hostels & rural areas",
        "📶 Full-Coverage Mesh WiFi Networks: No dead zones across your property",
        "📹 Smart Security Cameras: 24/7 real-time mobile monitoring",
        "💻 S.O.S. IT Support & Optimization: Windows / macOS repair & maintenance",
      ],
    },
    fr: {
      nombre_comercial: "Kronos Tech · Starlink & Solutions Digitales",
      subtitulo:
        "Internet satellite Starlink, réseaux WiFi haut débit et support informatique dans la Sierra 🛰️⚡",
      horario_apertura: "Lundi au Dimanche • 8h00 - 19h00",
      servicios_tags: [
        "🛰️ Installation et calibrage Starlink pour maisons, auberges et zones rurales",
        "📶 Réseaux WiFi Mesh couverture totale sans zones mortes",
        "📹 Caméras de sécurité intelligentes 24h/24 sur mobile",
        "💻 Support & optimisation PC / Mac (Windows / macOS)",
      ],
    },
    de: {
      nombre_comercial: "Kronos Tech · Starlink & Digitale Lösungen",
      subtitulo:
        "Starlink-Satelliteninternet, Highspeed-WLAN-Mesh & IT-Support in der Sierra 🛰️⚡",
      horario_apertura: "Montag bis Sonntag • 8:00 - 19:00 Uhr",
      servicios_tags: [
        "🛰️ Professionelle Starlink-Installation für Häuser, Hostels & ländliche Gebiete",
        "📶 Flächendeckende Mesh-WLAN-Netzwerke ohne Funklöcher",
        "📹 Intelligente Sicherheitskameras: 24/7 Echtzeit-Überwachung",
        "💻 IT-Support & Optimierung für Windows & macOS",
      ],
    },
  },

  // Trochero Aventura 4X4 Minca
  "aventura-4x4": {
    en: {
      nombre_comercial: "Trochero Aventura 4X4 Minca",
      subtitulo:
        "Enclosed 4x4 jeeps (1-4 passengers) • Express transfers, Cerro Kennedy & High Sierra",
      horario_apertura: "Every day • Scheduled departures & 24/7 express",
      servicios_tags: [
        "🚙 Enclosed 4x4 Jeeps",
        "⛰️ Cerro Kennedy & High Sierra",
        "✈️ Express to Santa Marta & Airport",
        "📋 Official Fixed Rates (1-4 passengers)",
      ],
    },
    fr: {
      nombre_comercial: "Trochero Aventura 4X4 Minca",
      subtitulo:
        "4x4 fermés (1-4 passagers) • Transferts express, Cerro Kennedy & Haute Sierra",
      horario_apertura: "Tous les jours • Départs programmés et express 24h/24",
      servicios_tags: [
        "🚙 Véhicules 4x4 Fermés",
        "⛰️ Cerro Kennedy & Haute Sierra",
        "✈️ Express vers Santa Marta & Aéroport",
        "📋 Tarifs Fixes Officiels (1-4 pers.)",
      ],
    },
    de: {
      nombre_comercial: "Trochero Aventura 4X4 Minca",
      subtitulo:
        "Geschlossene 4x4-Geländewagen (1-4 Pers.) • Expressfahrten, Cerro Kennedy & Hohe Sierra",
      horario_apertura: "Täglich • Feste Abfahrten & 24/7 Express",
      servicios_tags: [
        "🚙 Geschlossene 4x4-Geländewagen",
        "⛰️ Cerro Kennedy & Hohe Sierra",
        "✈️ Express nach Santa Marta & Flughafen",
        "📋 Offizielle Festpreise (1-4 Personen)",
      ],
    },
  },

  // Motominca
  motominca: {
    en: {
      nombre_comercial: "Motominca • Official Mototaxi & Routes Line",
      subtitulo:
        "Certified Official Transport • Fixed Rates to Waterfalls, Farms, Viewpoints & Beaches",
      horario_apertura: "Monday to Sunday • 6:00 AM - 7:00 PM",
      servicios_tags: [
        "🛵 Certified official association",
        "💵 Fixed rates without haggling",
        "🪖 Helmet included",
        "💧 Waterfall routes (Pozo Azul & Marinka)",
        "⛰️ Rides to coffee farms & viewpoints",
        "⏱️ Immediate departures",
      ],
    },
    fr: {
      nombre_comercial: "Motominca • Ligne Officielle de Mototaxis & Circuits",
      subtitulo:
        "Transport Officiel Certifié • Tarifs Fixes vers Cascades, Fermes, Belvédères & Plages",
      horario_apertura: "Lundi au Dimanche • 6h00 - 19h00",
      servicios_tags: [
        "🛵 Association officielle certifiée",
        "💵 Tarifs fixes sans négociation",
        "🪖 Casque inclus",
        "💧 Circuits cascades (Pozo Azul & Marinka)",
        "⛰️ Montées vers fermes et belvédères",
        "⏱️ Départs immédiats",
      ],
    },
    de: {
      nombre_comercial: "Motominca • Offizielle Mototaxi- & Routenlinie",
      subtitulo:
        "Zertifizierter offizieller Transport • Festpreise zu Wasserfällen, Fincas, Aussichtspunkten & Stränden",
      horario_apertura: "Montag bis Sonntag • 6:00 - 19:00 Uhr",
      servicios_tags: [
        "🛵 Zertifizierter offizieller Verband",
        "💵 Festpreise ohne Verhandeln",
        "🪖 Helm inklusive",
        "💧 Wasserfall-Routen (Pozo Azul & Marinka)",
        "⛰️ Fahrten zu Fincas & Aussichtspunkten",
        "⏱️ Sofortige Abfahrten",
      ],
    },
  },

  // Minca VIP Transporte
  "minca-vip": {
    en: {
      nombre_comercial: "Minca VIP Transport",
      subtitulo:
        "🚐 Minca VIP Transport • Private Transfers, Beaches & Caribbean Routes",
      horario_apertura: "Monday to Sunday • 8:00 AM - 7:00 PM",
      servicios_tags: [
        "✈️ Simón Bolívar Airport & Santa Marta (Historic Center, Rodadero, Mamatoco)",
        "🏖️ Tayrona Corridor & Beaches (Bahía Concha, Neguanje, Costeño Beach, Buritaca, Palomino)",
        "🗺️ Intercity Routes (Barranquilla, Cartagena, Barú, Riohacha, Valledupar, Mompox)",
        "🧳 Comfortable vehicles with luggage space & personalized service",
        "💵 Official fixed rates & scheduled departures with no middlemen",
        "📲 Instant WhatsApp booking directly with the driver",
      ],
    },
    fr: {
      nombre_comercial: "Minca VIP Transport",
      subtitulo:
        "🚐 Minca VIP Transport • Transferts Privés, Plages & Routes des Caraïbes",
      horario_apertura: "Lundi au Dimanche • 8h00 - 19h00",
      servicios_tags: [
        "✈️ Aéroport Simón Bolívar & Santa Marta (Centre Historique, Rodadero, Mamatoco)",
        "🏖️ Corridor Tayrona & Plages (Bahía Concha, Neguanje, Costeño Beach, Buritaca, Palomino)",
        "🗺️ Trajets Interurbains (Barranquilla, Carthagène, Barú, Riohacha, Valledupar, Mompox)",
        "🧳 Véhicules confortables avec espace bagages & accueil personnalisé",
        "💵 Tarifs officiels fixes sans intermédiaires",
        "📲 Réservation immédiate via WhatsApp directement avec le chauffeur",
      ],
    },
    de: {
      nombre_comercial: "Minca VIP Transport",
      subtitulo:
        "🚐 Minca VIP Transport • Private Transfers, Strände & Karibik-Routen",
      horario_apertura: "Montag bis Sonntag • 8:00 - 19:00 Uhr",
      servicios_tags: [
        "✈️ Flughafen Simón Bolívar & Santa Marta (Altstadt, Rodadero, Mamatoco)",
        "🏖️ Tayrona-Korridor & Strände (Bahía Concha, Neguanje, Costeño Beach, Buritaca, Palomino)",
        "🗺️ Überlandfahrten (Barranquilla, Cartagena, Barú, Riohacha, Valledupar, Mompox)",
        "🧳 Komfortable Fahrzeuge mit Gepäckraum & persönlichem Service",
        "💵 Offizielle Festpreise ohne Zwischenhändler",
        "📲 Sofortige WhatsApp-Buchung direkt beim Fahrer",
      ],
    },
  },
};

function identificarClaveServicio(servicio: ServicioEsencial): string | null {
  const nom = (servicio.nombre_comercial || "").toLowerCase();
  const sub = (servicio.subtitulo || "").toLowerCase();

  if (nom.includes("embassy") || sub.includes("banco de minca")) {
    return "embassy";
  }
  if (nom.includes("sierra mar") || nom.includes("transporte sierra")) {
    return "sierra-mar";
  }
  if (nom.includes("kronos") || sub.includes("starlink")) {
    return "kronos-tech";
  }
  if (nom.includes("aventura 4x4") || nom.includes("trochero")) {
    return "aventura-4x4";
  }
  if (nom.includes("motominca")) {
    return "motominca";
  }
  if (nom.includes("minca vip")) {
    return "minca-vip";
  }

  return null;
}

/**
 * Retorna el servicio esencial adaptado al idioma activo (ES, EN, DE, FR).
 * Si el idioma es español o no hay traducción registrada, devuelve los datos originales sin alteración.
 */
export function getServicioEsencialTraducido(
  servicio: ServicioEsencial,
  locale: string
): ServicioEsencial {
  const lang = (locale || "es").toLowerCase().slice(0, 2);
  if (!lang || lang === "es") {
    return servicio;
  }

  // 1. Prioridad: traducciones pre-guardadas en BD (en el registro o metadata_comercial.traducciones)
  const dbTrad: ServicioTraduccion | undefined =
    (servicio as any)?.traducciones?.[lang] ||
    (servicio.metadata_comercial as any)?.traducciones?.[lang];

  // 2. Fallback: diccionario estático en memoria (0 peticiones externas)
  const clave = identificarClaveServicio(servicio);
  const staticTrad = clave
    ? TRADUCCIONES_SERVICIOS[clave]?.[lang as "en" | "de" | "fr"]
    : undefined;

  if (!dbTrad && !staticTrad) {
    return servicio;
  }

  const trad = { ...staticTrad, ...dbTrad };
  const descripcionTrad =
    trad.descripcion ||
    (servicio as any).descripcion ||
    (servicio.metadata_comercial as any)?.descripcion;

  return {
    ...servicio,
    nombre_comercial: trad.nombre_comercial || servicio.nombre_comercial,
    subtitulo: trad.subtitulo || servicio.subtitulo,
    horario_apertura: trad.horario_apertura || servicio.horario_apertura,
    servicios_tags:
      Array.isArray(trad.servicios_tags) && trad.servicios_tags.length > 0
        ? trad.servicios_tags
        : servicio.servicios_tags,
    mensaje_whatsapp_default:
      trad.mensaje_whatsapp_default || servicio.mensaje_whatsapp_default,
    ...(descripcionTrad ? { descripcion: descripcionTrad } : {}),
  } as ServicioEsencial;
}
