"use client";

import { useEffect, useState } from "react";
import { Link } from "@/i18n/routing";
import { trackWhatsAppClick, trackEvent } from "@/lib/analytics";

export interface CaracoliMicrositeProps {
  locale: string;
  zonaSlug: string;
  eventoId: string;
  negocioId: string;
  whatsapp: string;
  imagenPrincipal: string;
  videoUrl: string | null;
  galeriaFotos: string[];
  googleRating: number;
  googleReviewsCount: number;
  googleMapsUrl: string;
  googleReviewUrl: string;
  backUrl: string;
}

type LangKey = "es" | "en" | "fr" | "de";
type GalleryCategory = "all" | "educacion" | "fauna";

interface GalleryItem {
  src: string;
  category: "educacion" | "fauna";
  caption: Record<LangKey, string>;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    src: "/microsites/caracoli/ninos-binoculares.jpg",
    category: "educacion",
    caption: {
      es: "Niños explorando aves en el bosque con binoculares",
      en: "Children birdwatching in the rainforest with binoculars",
      fr: "Enfants observant les oiseaux en forêt avec des jumelles",
      de: "Kinder bei der Vogelbeobachtung im Regenwald",
    },
  },
  {
    src: "/microsites/caracoli/ninos-huellas.jpg",
    category: "educacion",
    caption: {
      es: "Taller infantil de huellas de jaguar en arena",
      en: "Kids workshop sculpting jaguar tracks in sand",
      fr: "Atelier enfants : empreintes de jaguar dans le sable",
      de: "Kinder-Workshop: Jaguar-Spuren im Sand",
    },
  },
  {
    src: "/microsites/caracoli/ninos-circulo.jpg",
    category: "educacion",
    caption: {
      es: "Círculo de aprendizaje ambiental en la Sierra",
      en: "Outdoor environmental learning circle in the Sierra",
      fr: "Cercle d'apprentissage environnemental dans la Sierra",
      de: "Umweltbildungs-Kreis in der Sierra Nevada",
    },
  },
  {
    src: "/microsites/caracoli/charla-jaguar.jpg",
    category: "educacion",
    caption: {
      es: "Charla comunitaria «En los pasos del Jaguar»",
      en: "Community talk «In the Footsteps of the Jaguar»",
      fr: "Rencontre communautaire « Sur les traces du Jaguar »",
      de: "Gemeinschaftsvortrag «Auf den Spuren des Jaguars»",
    },
  },
  {
    src: "/microsites/caracoli/ninos-taller.jpg",
    category: "educacion",
    caption: {
      es: "Talleres creativos de conservación con la niñez",
      en: "Creative conservation workshops with local children",
      fr: "Ateliers créatifs de conservation avec les enfants",
      de: "Kreative Naturschutz-Workshops mit Kindern",
    },
  },
  {
    src: "/microsites/caracoli/educacion.jpg",
    category: "educacion",
    caption: {
      es: "Educación ambiental en escuelas de la vereda",
      en: "Environmental education in local village schools",
      fr: "Éducation environnementale dans les écoles locales",
      de: "Umweltbildung in lokalen Dorfschulen",
    },
  },
  {
    src: "/microsites/caracoli/jaguar-trampa-1.jpg",
    category: "fauna",
    caption: {
      es: "Jaguar captado por cámara trampa en Caracolí",
      en: "Jaguar captured by camera trap in Caracolí",
      fr: "Jaguar capté par piège photographique à Caracolí",
      de: "Jaguar von Kamerafalle in Caracolí erfasst",
    },
  },
  {
    src: "/microsites/caracoli/barranquero.jpg",
    category: "fauna",
    caption: {
      es: "Barranquero (Momotus) en el dosel del bosque",
      en: "Motmot bird in the rainforest canopy",
      fr: "Motmot dans la canopée de la forêt",
      de: "Motmot im Kronendach des Regenwaldes",
    },
  },
  {
    src: "/microsites/caracoli/halcon.jpg",
    category: "fauna",
    caption: {
      es: "Halcón reidor monitoreado en la reserva",
      en: "Laughing falcon spotted inside the reserve",
      fr: "Macagua rieur observé dans la réserve",
      de: "Lachfalke im Schutzgebiet beobachtet",
    },
  },
  {
    src: "/microsites/caracoli/mirador.jpg",
    category: "fauna",
    caption: {
      es: "Mirador natural hacia las montañas de Minca",
      en: "Natural lookout over the Minca mountains",
      fr: "Mirador naturel sur les montagnes de Minca",
      de: "Aussichtspunkt über die Berge von Minca",
    },
  },
];

const GALLERY_UI: Record<
  LangKey,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    all: string;
    educacion: string;
    fauna: string;
    tabLabel: string;
  }
> = {
  es: {
    eyebrow: "Galería Viva",
    title: "Niñez, educación y fauna en Caracolí",
    subtitle: "Fotografías reales de nuestros talleres comunitarios, monitoreo y bosque en Minca.",
    all: "Todas",
    educacion: "Educación & Niños",
    fauna: "Fauna & Bosque",
    tabLabel: "Galería",
  },
  en: {
    eyebrow: "Living Gallery",
    title: "Children, education & wildlife in Caracolí",
    subtitle: "Real photographs from our community workshops, camera traps, and Minca rainforest.",
    all: "All",
    educacion: "Education & Kids",
    fauna: "Wildlife & Forest",
    tabLabel: "Gallery",
  },
  fr: {
    eyebrow: "Galerie Vivante",
    title: "Enfance, éducation et faune à Caracolí",
    subtitle: "Photographies réelles de nos ateliers communautaires, pièges photo et forêt à Minca.",
    all: "Toutes",
    educacion: "Éducation & Enfants",
    fauna: "Faune & Forêt",
    tabLabel: "Galerie",
  },
  de: {
    eyebrow: "Lebendige Galerie",
    title: "Kinder, Bildung & Tierwelt in Caracolí",
    subtitle: "Echte Fotos unserer Kinder-Workshops, Kamerafallen und des Regenwaldes in Minca.",
    all: "Alle",
    educacion: "Bildung & Kinder",
    fauna: "Tierwelt & Wald",
    tabLabel: "Galerie",
  },
};

interface StoreItem {
  id: string;
  badge: Record<LangKey, string>;
  title: Record<LangKey, string>;
  desc: Record<LangKey, string>;
  priceLabel: string;
  tiers?: string[];
  waText: Record<LangKey, string>;
}

const STORE_ITEMS: StoreItem[] = [
  {
    id: "siembra-memorias",
    badge: {
      es: "Programa Especial",
      en: "Special Program",
      fr: "Programme Spécial",
      de: "Sonderprogramm",
    },
    title: {
      es: "Bono «Siembra Memorias»",
      en: "«Plant Memories» Tribute Bond",
      fr: "Bon « Planter des Souvenirs »",
      de: "Gutschein «Erinnerungen Pflanzen»",
    },
    desc: {
      es: "Siembra de árbol nativo (caracolí, abarco o aguacate) en memoria de un ser querido, certificado personalizado, foto del día 1 y seguimiento anual por 3 años.",
      en: "Native tree planting (caracolí, abarco, or avocado) in memory of a loved one, custom certificate, day-1 photo, and 3-year annual photo updates.",
      fr: "Plantation d'un arbre natif en mémoire d'un être cher, certificat personnalisé, photo du jour 1 et suivi photo annuel pendant 3 ans.",
      de: "Pflanzung eines einheimischen Baumes im Gedenken an einen geliebten Menschen, Zertifikat, Tag-1-Foto und 3 Jahre jährliche Foto-Updates.",
    },
    priceLabel: "$70.000 COP",
    waText: {
      es: "Hola Reserva Caracolí 🌱💚 Vi en PaDónde el Bono «Siembra Memorias» ($70.000 COP) y quiero sembrar un árbol en memoria de un ser querido.",
      en: "Hello Reserva Caracolí 🌱💚 I saw the «Plant Memories» Bond ($70,000 COP) on PaDónde and would like to plant a tree in memory of a loved one.",
      fr: "Bonjour Reserva Caracolí 🌱💚 J'ai vu le Bon « Planter des Souvenirs » (70 000 COP) sur PaDónde et je souhaite planter un arbre.",
      de: "Hallo Reserva Caracolí 🌱💚 Ich habe den Gutschein «Erinnerungen Pflanzen» (70.000 COP) auf PaDónde gesehen.",
    },
  },
  {
    id: "apadrinamiento",
    badge: {
      es: "Impacto Directo",
      en: "Direct Impact",
      fr: "Impact Direct",
      de: "Direkte Wirkung",
    },
    title: {
      es: "Apadrinamiento Caracolí",
      en: "Caracolí Species Sponsorship",
      fr: "Parrainage Caracolí",
      de: "Caracolí Patenschaft",
    },
    desc: {
      es: "Apoya el monitoreo de jaguares con cámaras trampa y la restauración de 81 hectáreas de bosque nativo.",
      en: "Support jaguar camera-trap monitoring and the restoration of 81 hectares of native rainforest.",
      fr: "Soutenez le suivi des jaguars par pièges photographiques et la restauration de 81 ha de forêt native.",
      de: "Unterstütze das Jaguar-Kamerafallen-Monitoring und den Schutz von 81 Hektar Naturwald.",
    },
    priceLabel: "$10.000 – $1.200.000 COP",
    tiers: ["$10.000 COP", "$50.000 COP", "$150.000 COP", "$500.000 COP", "$1.200.000 COP"],
    waText: {
      es: "Hola Reserva Caracolí 🐆🌿 Vi su micrositio en PaDónde y quiero apadrinar una especie con el aporte de",
      en: "Hello Reserva Caracolí 🐆🌿 I saw your microsite on PaDónde and would like to sponsor a species with",
      fr: "Bonjour Reserva Caracolí 🐆🌿 J'ai vu votre microsite sur PaDónde et je souhaite parrainer une espèce avec",
      de: "Hallo Reserva Caracolí 🐆🌿 Ich habe euer Microsite auf PaDónde gesehen und möchte eine Patenschaft übernehmen mit",
    },
  },
  {
    id: "bolso-jaguar",
    badge: {
      es: "Tienda Oficial",
      en: "Official Merch",
      fr: "Boutique Officielle",
      de: "Offizieller Shop",
    },
    title: {
      es: "Bolso Oficial Jaguar",
      en: "Official Jaguar Tote Bag",
      fr: "Sac Officiel Jaguar",
      de: "Offizielle Jaguar-Tasche",
    },
    desc: {
      es: "Lleva contigo el espíritu del bosque. Cada compra financia programas de conservación en Minca.",
      en: "Carry the spirit of the forest with you. Every purchase funds conservation programs in Minca.",
      fr: "Emportez l'esprit de la forêt avec vous. Chaque achat finance la conservation à Minca.",
      de: "Trage den Geist des Waldes bei dir. Jeder Kauf finanziert den Naturschutz in Minca.",
    },
    priceLabel: "$22.000 COP",
    waText: {
      es: "Hola Reserva Caracolí 🐆🌿 Quiero adquirir el Bolso Oficial Jaguar ($22.000 COP) que vi en PaDónde.",
      en: "Hello Reserva Caracolí 🐆🌿 I'd like to order the Official Jaguar Bag ($22,000 COP) I saw on PaDónde.",
      fr: "Bonjour Reserva Caracolí 🐆🌿 Je souhaite commander le Sac Officiel Jaguar (22 000 COP) vu sur PaDónde.",
      de: "Hallo Reserva Caracolí 🐆🌿 Ich möchte die Offizielle Jaguar-Tasche (22.000 COP) über PaDónde bestellen.",
    },
  },
  {
    id: "jaguar-camisetas",
    badge: {
      es: "Edición Bosque",
      en: "Forest Edition",
      fr: "Édition Forêt",
      de: "Wald-Edition",
    },
    title: {
      es: "Camisetas Jaguar (Guardianes / Espíritu Libre)",
      en: "Jaguar T-Shirts (Guardians / Free Spirit)",
      fr: "T-Shirts Jaguar (Gardiens / Esprit Libre)",
      de: "Jaguar T-Shirts (Wächter / Freier Geist)",
    },
    desc: {
      es: "Elige entre «Guardianes» (Mujer) o «Espíritu Libre» (Hombre). Diseño conmemorativo de la Sierra Nevada.",
      en: "Choose «Guardians» (Women) or «Free Spirit» (Men). Commemorative Sierra Nevada design.",
      fr: "Choisissez « Gardiens » (Femme) ou « Esprit Libre » (Homme). Design commémoratif.",
      de: "Wähle «Wächter» (Damen) oder «Freier Geist» (Herren). Gedenk-Design der Sierra Nevada.",
    },
    priceLabel: "$40.000 COP",
    tiers: ["Guardianes (Mujer)", "Espíritu Libre (Hombre)"],
    waText: {
      es: "Hola Reserva Caracolí 🐆🌿 Me interesa la camiseta Jaguar ($40.000 COP) versión:",
      en: "Hello Reserva Caracolí 🐆🌿 I'm interested in the Jaguar T-shirt ($40,000 COP), edition:",
      fr: "Bonjour Reserva Caracolí 🐆🌿 Je suis intéressé(e) par le T-shirt Jaguar (40 000 COP), modèle :",
      de: "Hallo Reserva Caracolí 🐆🌿 Ich interessiere mich für das Jaguar T-Shirt (40.000 COP), Modell:",
    },
  },
];

const COPY: Record<
  LangKey,
  {
    back: string;
    eyebrow: string;
    heroTitle: string;
    heroLead: string;
    ctaVisit: string;
    ctaMem: string;
    ctaVideo: string;
    statHectares: string;
    statHectaresSub: string;
    statYears: string;
    statYearsSub: string;
    statRnsc: string;
    tabs: {
      essence: string;
      siembra: string;
      pillars: string;
      join: string;
      store: string;
      visit: string;
    };
    siembraBadge: string;
    siembraTitle: string;
    siembraQuote: string;
    siembraBody: string;
    siembraIncludes: string[];
    siembraPrice: string;
    siembraCta: string;
    essenceEyebrow: string;
    essenceTitle: string;
    essenceP1: string;
    essenceP2: string;
    cameraTrapLabel: string;
    pillarsEyebrow: string;
    pillarsTitle: string;
    pillars: { title: string; body: string; img: string; caption: string }[];
    joinEyebrow: string;
    joinTitle: string;
    joinSubtitle: string;
    actions: { id: string; title: string; desc: string; cta: string; wa: string }[];
    storeEyebrow: string;
    storeTitle: string;
    storeSubtitle: string;
    storeCta: string;
    selectOption: string;
    visitEyebrow: string;
    visitTitle: string;
    addressLabel: string;
    hoursLabel: string;
    hoursValue: string;
    contactLabel: string;
    mapsBtn: string;
    rateBtn: string;
    officialWeb: string;
    footerNote: string;
  }
> = {
  es: {
    back: "Volver a la ficha",
    eyebrow: "Sierra Nevada de Santa Marta · Reserva Natural de la Sociedad Civil",
    heroTitle: "En el corazón del mundo conservamos la vida y tú puedes ser parte de esa historia.",
    heroLead:
      "81 hectáreas de bosque húmedo tropical en Vereda Marinca, Minca: santuario de jaguares, aves endémicas y fuentes de agua.",
    ctaVisit: "Visitar la Reserva",
    ctaMem: "Bono Siembra Memorias",
    ctaVideo: "Ver Video del Bosque",
    statHectares: "81 ha",
    statHectaresSub: "Bosque nativo protegido",
    statYears: "11 años",
    statYearsSub: "Ciencia y restauración",
    statRnsc: "RNSC · Parques Nacionales",
    tabs: {
      essence: "Nuestra Esencia",
      siembra: "Siembra Memorias",
      pillars: "Pilares",
      join: "Ser Guardián",
      store: "Tienda Oficial",
      visit: "Ubicación",
    },
    siembraBadge: "Programa Especial · $70.000 COP",
    siembraTitle: "Bono «Siembra Memorias»: un árbol vivo en honor a quien amas",
    siembraQuote: "“Hay amores que merecen seguir echando raíces en la Sierra.”",
    siembraBody:
      "Siembra un árbol nativo (caracolí, abarco o aguacate) en memoria de un ser querido que ya no está, y acompaña su crecimiento dentro de nuestras 81 hectáreas protegidas.",
    siembraIncludes: [
      "Siembra de árbol nativo en zona de restauración",
      "Certificado conmemorativo personalizado",
      "Fotografía del primer día de siembra",
      "Seguimiento fotográfico anual durante 3 años",
    ],
    siembraPrice: "$70.000 COP",
    siembraCta: "Solicitar Bono por WhatsApp",
    essenceEyebrow: "Nuestra Esencia & Monitoreo Real",
    essenceTitle: "Un laboratorio vivo donde convergen ciencia, jaguar y comunidad",
    essenceP1:
      "Somos una Reserva Natural de la Sociedad Civil reconocida ante Parques Nacionales en el corazón de la Sierra Nevada de Santa Marta. Monitoreamos jaguares, pumas y fauna silvestre con cámaras trampa reales.",
    essenceP2:
      "Cada registro fotográfico nocturno confirma que el corredor biológico de Minca está vivo. Tu visita, voluntariado o compra en tienda sostiene directamente este refugio.",
    cameraTrapLabel: "Captura real de cámara trampa · Reserva Caracolí",
    pillarsEyebrow: "Conservación Viva",
    pillarsTitle: "Los tres pilares de Reserva Natural Caracolí",
    pillars: [
      {
        title: "Conservación",
        body: "Protegemos la vida en todas sus formas: jaguares, pumas, micos maiceros y cientos de aves encuentran aquí un refugio seguro.",
        img: "/microsites/caracoli/halcon.jpg",
        caption: "Avifauna silvestre protegida en Caracolí",
      },
      {
        title: "Educación",
        body: "Compartimos el amor por el bosque con investigadores, niños, niñas, voluntarios y estudiantes. El conocimiento siembra respeto.",
        img: "/microsites/caracoli/educacion.jpg",
        caption: "Talleres y educación ambiental comunitaria",
      },
      {
        title: "Inspiración",
        body: "Cada visita, donación o compra en nuestra tienda impulsa un mensaje claro: la Tierra merece ser cuidada con el alma.",
        img: "/microsites/caracoli/bosque-musgo.jpg",
        caption: "Bosque húmedo tropical · Vereda Marinca",
      },
    ],
    joinEyebrow: "Únete al propósito",
    joinTitle: "Formas de ser Guardián del Bosque",
    joinSubtitle: "Contacto directo con el equipo de la reserva — 0% comisiones.",
    actions: [
      {
        id: "visitar",
        title: "Quiero Visitar",
        desc: "Camina por senderos vivos, disfruta el mirador de la Sierra y conoce de cerca nuestro proyecto de conservación.",
        cta: "Coordinar Visita",
        wa: "Hola Reserva Caracolí 🐆🌿 Vi su micrositio en PaDónde y quiero coordinar una visita a la reserva.",
      },
      {
        id: "voluntariado",
        title: "Quiero Ser Voluntario",
        desc: "Súmate a jornadas de restauración ecológica, educación ambiental y apoyo en monitoreo de cámaras trampa.",
        cta: "Postularme",
        wa: "Hola Reserva Caracolí 🐆🌿 Vi su micrositio en PaDónde y quiero información para ser voluntario/a.",
      },
      {
        id: "donar",
        title: "Quiero Donar",
        desc: "Tu aporte fortalece cámaras trampa, investigación científica y protección de nuestras 81 hectáreas.",
        cta: "Hacer Donación",
        wa: "Hola Reserva Caracolí 🐆🌿 Vi su micrositio en PaDónde y quiero hacer una donación a la reserva.",
      },
      {
        id: "apadrinar",
        title: "Apadrinar una Especie",
        desc: "Desde $10.000 hasta $1.200.000 COP para proteger al jaguar y su hábitat en la Sierra Nevada.",
        cta: "Ver Opciones",
        wa: "Hola Reserva Caracolí 🐆🌿 Vi su micrositio en PaDónde y quiero apadrinar una especie.",
      },
    ],
    storeEyebrow: "Tienda Oficial & Apadrinamiento",
    storeTitle: "Lleva contigo el espíritu del bosque",
    storeSubtitle: "Productos oficiales y bonos de conservación directos por WhatsApp.",
    storeCta: "Pedir / Consultar por WhatsApp",
    selectOption: "Elige una opción:",
    visitEyebrow: "Cómo Llegar & Contacto",
    visitTitle: "Visítanos en Vereda Marinca, Minca",
    addressLabel: "Ubicación",
    hoursLabel: "Horario de atención",
    hoursValue: "Todos los días · 8:00 AM – 5:00 PM",
    contactLabel: "Contacto directo",
    mapsBtn: "Abrir en Google Maps",
    rateBtn: "Calificar en Google",
    officialWeb: "reservacaracoli.com",
    footerNote: "Micrositio editorial en PaDónde · Reserva Natural Caracolí · 0% comisiones",
  },
  en: {
    back: "Back to listing",
    eyebrow: "Sierra Nevada de Santa Marta · Civil Society Nature Reserve",
    heroTitle: "In the heart of the world we conserve life, and you can be part of that story.",
    heroLead:
      "81 hectares of tropical rainforest in Vereda Marinca, Minca: a sanctuary for jaguars, endemic birds, and mountain watersheds.",
    ctaVisit: "Visit the Reserve",
    ctaMem: "Plant Memories Bond",
    ctaVideo: "Watch Forest Video",
    statHectares: "81 ha",
    statHectaresSub: "Protected native forest",
    statYears: "11 years",
    statYearsSub: "Science & restoration",
    statRnsc: "RNSC · National Parks",
    tabs: {
      essence: "Our Essence",
      siembra: "Plant Memories",
      pillars: "Pillars",
      join: "Be a Guardian",
      store: "Official Store",
      visit: "Location",
    },
    siembraBadge: "Special Program · $70,000 COP",
    siembraTitle: "«Plant Memories» Bond: a living tree in honor of someone you love",
    siembraQuote: "“Some loves deserve to keep putting down roots in the Sierra.”",
    siembraBody:
      "Plant a native tree (caracolí, abarco, or avocado) in memory of a loved one, and follow its growth inside our 81 protected hectares.",
    siembraIncludes: [
      "Native tree planting in restoration zone",
      "Personalized commemorative certificate",
      "Day-1 planting photograph",
      "Annual photo updates for 3 years",
    ],
    siembraPrice: "$70,000 COP",
    siembraCta: "Request Bond on WhatsApp",
    essenceEyebrow: "Our Essence & Real Monitoring",
    essenceTitle: "A living laboratory uniting science, jaguars, and community",
    essenceP1:
      "We are an officially recognized Civil Society Nature Reserve in the heart of the Sierra Nevada de Santa Marta, monitoring jaguars, pumas, and wildlife with real camera traps.",
    essenceP2:
      "Every nocturnal capture confirms the Minca biological corridor is alive. Your visit, volunteering, or store purchase directly sustains this refuge.",
    cameraTrapLabel: "Real camera-trap capture · Reserva Caracolí",
    pillarsEyebrow: "Living Conservation",
    pillarsTitle: "The three pillars of Reserva Natural Caracolí",
    pillars: [
      {
        title: "Conservation",
        body: "We protect life in all its forms: jaguars, pumas, capuchin monkeys, and hundreds of birds find safe refuge here.",
        img: "/microsites/caracoli/halcon.jpg",
        caption: "Protected wild birds in Caracolí",
      },
      {
        title: "Education",
        body: "We share our love for the forest with researchers, children, volunteers, and students. Knowledge plants respect.",
        img: "/microsites/caracoli/educacion.jpg",
        caption: "Community environmental education",
      },
      {
        title: "Inspiration",
        body: "Every visit, donation, or purchase spreads a clear message: the Earth deserves to be cared for from the soul.",
        img: "/microsites/caracoli/bosque-musgo.jpg",
        caption: "Tropical rainforest · Vereda Marinca",
      },
    ],
    joinEyebrow: "Join the purpose",
    joinTitle: "Ways to become a Forest Guardian",
    joinSubtitle: "Direct contact with the reserve team — 0% commissions.",
    actions: [
      {
        id: "visitar",
        title: "Visit the Reserve",
        desc: "Walk living trails, enjoy the Sierra viewpoint, and experience our conservation work up close.",
        cta: "Plan Visit",
        wa: "Hello Reserva Caracolí 🐆🌿 I saw your microsite on PaDónde and would like to visit the reserve.",
      },
      {
        id: "voluntariado",
        title: "Volunteer",
        desc: "Join ecological restoration, environmental education, and camera-trap monitoring.",
        cta: "Apply Now",
        wa: "Hello Reserva Caracolí 🐆🌿 I saw your microsite on PaDónde and would like info on volunteering.",
      },
      {
        id: "donar",
        title: "Donate",
        desc: "Your contribution supports camera traps, scientific research, and 81 hectares of forest.",
        cta: "Donate",
        wa: "Hello Reserva Caracolí 🐆🌿 I saw your microsite on PaDónde and would like to make a donation.",
      },
      {
        id: "apadrinar",
        title: "Sponsor a Species",
        desc: "From $10,000 to $1,200,000 COP to protect jaguars and their Sierra Nevada habitat.",
        cta: "See Options",
        wa: "Hello Reserva Caracolí 🐆🌿 I saw your microsite on PaDónde and would like to sponsor a species.",
      },
    ],
    storeEyebrow: "Official Store & Sponsorship",
    storeTitle: "Carry the spirit of the forest with you",
    storeSubtitle: "Official merchandise and conservation bonds directly via WhatsApp.",
    storeCta: "Order / Inquire on WhatsApp",
    selectOption: "Choose an option:",
    visitEyebrow: "Directions & Contact",
    visitTitle: "Visit us in Vereda Marinca, Minca",
    addressLabel: "Location",
    hoursLabel: "Opening hours",
    hoursValue: "Every day · 8:00 AM – 5:00 PM",
    contactLabel: "Direct contact",
    mapsBtn: "Open in Google Maps",
    rateBtn: "Review on Google",
    officialWeb: "reservacaracoli.com",
    footerNote: "Editorial Microsite on PaDónde · Reserva Natural Caracolí · 0% commissions",
  },
  fr: {
    back: "Retour à la fiche",
    eyebrow: "Sierra Nevada de Santa Marta · Réserve Naturelle de la Société Civile",
    heroTitle: "Au cœur du monde, nous préservons la vie et vous pouvez faire partie de cette histoire.",
    heroLead:
      "81 hectares de forêt tropicale humide à Vereda Marinca, Minca : sanctuaire de jaguars, d'oiseaux endémiques et de sources d'eau.",
    ctaVisit: "Visiter la Réserve",
    ctaMem: "Bon Planter des Souvenirs",
    ctaVideo: "Voir la Vidéo",
    statHectares: "81 ha",
    statHectaresSub: "Forêt native protégée",
    statYears: "11 ans",
    statYearsSub: "Science & restauration",
    statRnsc: "RNSC · Parcs Nationaux",
    tabs: {
      essence: "Notre Essence",
      siembra: "Souvenirs",
      pillars: "Piliers",
      join: "Devenir Gardien",
      store: "Boutique",
      visit: "Accès",
    },
    siembraBadge: "Programme Spécial · 70 000 COP",
    siembraTitle: "Bon « Planter des Souvenirs » : un arbre vivant en hommage à un être cher",
    siembraQuote: "« Certains amours méritent de continuer à prendre racine dans la Sierra. »",
    siembraBody:
      "Plantez un arbre natif en mémoire d'un proche disparu et suivez sa croissance au cœur de nos 81 hectares protégés.",
    siembraIncludes: [
      "Plantation d'un arbre natif en zone de restauration",
      "Certificat commémoratif personnalisé",
      "Photo du premier jour de plantation",
      "Suivi photographique annuel pendant 3 ans",
    ],
    siembraPrice: "70 000 COP",
    siembraCta: "Demander le Bon sur WhatsApp",
    essenceEyebrow: "Notre Essence & Suivi Réel",
    essenceTitle: "Un laboratoire vivant entre science, jaguar et communauté",
    essenceP1:
      "Réserve Naturelle de la Société Civile reconnue par les Parcs Nationaux, nous suivons les jaguars et la faune sauvage grâce à de vrais pièges photographiques.",
    essenceP2:
      "Chaque capture nocturne confirme que le corridor biologique de Minca est vivant.",
    cameraTrapLabel: "Capture réelle par piège photo · Reserva Caracolí",
    pillarsEyebrow: "Conservation Vivante",
    pillarsTitle: "Les trois piliers de la Réserve Naturelle Caracolí",
    pillars: [
      {
        title: "Conservation",
        body: "Nous protégeons la vie sous toutes ses formes : jaguars, pumas, singes et centaines d'oiseaux.",
        img: "/microsites/caracoli/halcon.jpg",
        caption: "Avifaune protégée à Caracolí",
      },
      {
        title: "Éducation",
        body: "Nous partageons l'amour de la forêt avec chercheurs, enfants, bénévoles et étudiants.",
        img: "/microsites/caracoli/educacion.jpg",
        caption: "Éducation environnementale communautaire",
      },
      {
        title: "Inspiration",
        body: "Chaque visite, don ou achat porte un message clair : la Terre mérite d'être chérie avec l'âme.",
        img: "/microsites/caracoli/bosque-musgo.jpg",
        caption: "Forêt tropicale humide · Vereda Marinca",
      },
    ],
    joinEyebrow: "Rejoindre la mission",
    joinTitle: "Comment devenir Gardien de la Forêt",
    joinSubtitle: "Contact direct avec l'équipe — 0 % de commission.",
    actions: [
      {
        id: "visitar",
        title: "Visiter la Réserve",
        desc: "Parcourez les sentiers vivants et découvrez le mirador de la Sierra.",
        cta: "Planifier Visite",
        wa: "Bonjour Reserva Caracolí 🐆🌿 J'ai vu votre microsite sur PaDónde et je souhaite visiter la réserve.",
      },
      {
        id: "voluntariado",
        title: "Devenir Bénévole",
        desc: "Participez à la restauration, à l'éducation et au suivi de la faune.",
        cta: "Postuler",
        wa: "Bonjour Reserva Caracolí 🐆🌿 J'ai vu votre microsite sur PaDónde et je souhaite devenir bénévole.",
      },
      {
        id: "donar",
        title: "Faire un Don",
        desc: "Soutenez les pièges photographiques, la recherche et nos 81 hectares.",
        cta: "Donner",
        wa: "Bonjour Reserva Caracolí 🐆🌿 J'ai vu votre microsite sur PaDónde et je souhaite faire un don.",
      },
      {
        id: "apadrinar",
        title: "Parrainer une Espèce",
        desc: "De 10 000 à 1 200 000 COP pour protéger le jaguar dans la Sierra.",
        cta: "Voir Options",
        wa: "Bonjour Reserva Caracolí 🐆🌿 J'ai vu votre microsite sur PaDónde et je souhaite parrainer une espèce.",
      },
    ],
    storeEyebrow: "Boutique Officielle & Parrainage",
    storeTitle: "Emportez l'esprit de la forêt avec vous",
    storeSubtitle: "Produits officiels et bons de conservation via WhatsApp.",
    storeCta: "Commander / Infos sur WhatsApp",
    selectOption: "Choisir une option :",
    visitEyebrow: "Accès & Contact",
    visitTitle: "Visitez-nous à Vereda Marinca, Minca",
    addressLabel: "Adresse",
    hoursLabel: "Horaires",
    hoursValue: "Tous les jours · 8h00 – 17h00",
    contactLabel: "Contact direct",
    mapsBtn: "Ouvrir dans Google Maps",
    rateBtn: "Évaluer sur Google",
    officialWeb: "reservacaracoli.com",
    footerNote: "Microsite éditorial sur PaDónde · Reserva Natural Caracolí · 0 % commission",
  },
  de: {
    back: "Zurück zum Eintrag",
    eyebrow: "Sierra Nevada de Santa Marta · Naturschutzgebiet der Zivilgesellschaft",
    heroTitle: "Im Herzen der Welt schützen wir das Leben – und du kannst Teil dieser Geschichte sein.",
    heroLead:
      "81 Hektar tropischer Regenwald in Vereda Marinca, Minca: Schutzgebiet für Jaguare, endemische Vögel und Bergquellen.",
    ctaVisit: "Reservat besuchen",
    ctaMem: "Erinnerungs-Baumgutschein",
    ctaVideo: "Wald-Video ansehen",
    statHectares: "81 ha",
    statHectaresSub: "Geschützter Naturwald",
    statYears: "11 Jahre",
    statYearsSub: "Wissenschaft & Schutz",
    statRnsc: "RNSC · Nationalparks",
    tabs: {
      essence: "Unsere Essenz",
      siembra: "Erinnerungsbaum",
      pillars: "Säulen",
      join: "Wächter werden",
      store: "Offizieller Shop",
      visit: "Standort",
    },
    siembraBadge: "Sonderprogramm · 70.000 COP",
    siembraTitle: "Gutschein «Erinnerungen Pflanzen»: ein lebendiger Baum zu Ehren eines geliebten Menschen",
    siembraQuote: "„Manche Liebe verdient es, in der Sierra weiter Wurzeln zu schlagen.“",
    siembraBody:
      "Pflanze einen einheimischen Baum im Gedenken an einen geliebten Menschen und verfolge sein Wachstum in unseren 81 geschützten Hektar.",
    siembraIncludes: [
      "Pflanzung eines einheimischen Baumes",
      "Personalisiertes Gedenkzertifikat",
      "Foto vom ersten Pflanztag",
      "Jährliches Foto-Update für 3 Jahre",
    ],
    siembraPrice: "70.000 COP",
    siembraCta: "Gutschein per WhatsApp anfragen",
    essenceEyebrow: "Unsere Essenz & Echtes Monitoring",
    essenceTitle: "Ein lebendiges Labor für Wissenschaft, Jaguar und Gemeinschaft",
    essenceP1:
      "Als anerkanntes Naturschutzgebiet der Zivilgesellschaft in der Sierra Nevada überwachen wir Jaguare und Wildtiere mit echten Kamerafallen.",
    essenceP2:
      "Jede nächtliche Aufnahme bestätigt, dass der biologische Korridor von Minca lebendig ist.",
    cameraTrapLabel: "Echte Kamerafallen-Aufnahme · Reserva Caracolí",
    pillarsEyebrow: "Lebendiger Naturschutz",
    pillarsTitle: "Die drei Säulen der Reserva Natural Caracolí",
    pillars: [
      {
        title: "Naturschutz",
        body: "Jaguare, Pumas, Kapuzineraffen und hunderte Vogelarten finden hier sicheren Schutz.",
        img: "/microsites/caracoli/halcon.jpg",
        caption: "Geschützte Vogelwelt in Caracolí",
      },
      {
        title: "Bildung",
        body: "Wir teilen unsere Liebe zum Wald mit Forschern, Kindern, Freiwilligen und Studierenden.",
        img: "/microsites/caracoli/educacion.jpg",
        caption: "Umweltbildung mit der Gemeinschaft",
      },
      {
        title: "Inspiration",
        body: "Jeder Besuch, jede Spende und jeder Kauf zeigt: Die Erde verdient Schutz mit Herz.",
        img: "/microsites/caracoli/bosque-musgo.jpg",
        caption: "Tropischer Regenwald · Vereda Marinca",
      },
    ],
    joinEyebrow: "Werde Teil der Mission",
    joinTitle: "Wege, Waldwächter zu werden",
    joinSubtitle: "Direkter Kontakt zum Team — 0 % Provision.",
    actions: [
      {
        id: "visitar",
        title: "Reservat besuchen",
        desc: "Erkunde lebendige Pfade und genieße den Blick über die Sierra Nevada.",
        cta: "Besuch planen",
        wa: "Hallo Reserva Caracolí 🐆🌿 Ich habe euer Microsite auf PaDónde gesehen und möchte das Reservat besuchen.",
      },
      {
        id: "voluntariado",
        title: "Freiwilligenarbeit",
        desc: "Unterstütze Wiederaufforstung, Umweltbildung und Wildtier-Monitoring.",
        cta: "Bewerben",
        wa: "Hallo Reserva Caracolí 🐆🌿 Ich habe euer Microsite auf PaDónde gesehen und interessiere mich für Freiwilligenarbeit.",
      },
      {
        id: "donar",
        title: "Spenden",
        desc: "Stärke Kamerafallen, Forschung und den Schutz von 81 Hektar Wald.",
        cta: "Spenden",
        wa: "Hallo Reserva Caracolí 🐆🌿 Ich habe euer Microsite auf PaDónde gesehen und möchte spenden.",
      },
      {
        id: "apadrinar",
        title: "Art-Patenschaft",
        desc: "Von 10.000 bis 1.200.000 COP zum Schutz des Jaguars in der Sierra.",
        cta: "Optionen ansehen",
        wa: "Hallo Reserva Caracolí 🐆🌿 Ich habe euer Microsite auf PaDónde gesehen und möchte eine Art-Patenschaft übernehmen.",
      },
    ],
    storeEyebrow: "Offizieller Shop & Patenschaft",
    storeTitle: "Trage den Geist des Waldes bei dir",
    storeSubtitle: "Offizielle Produkte & Schutzgutscheine direkt per WhatsApp.",
    storeCta: "Per WhatsApp bestellen / anfragen",
    selectOption: "Option wählen:",
    visitEyebrow: "Anfahrt & Kontakt",
    visitTitle: "Besuche uns in Vereda Marinca, Minca",
    addressLabel: "Adresse",
    hoursLabel: "Öffnungszeiten",
    hoursValue: "Täglich · 8:00 – 17:00 Uhr",
    contactLabel: "Direktkontakt",
    mapsBtn: "In Google Maps öffnen",
    rateBtn: "Auf Google bewerten",
    officialWeb: "reservacaracoli.com",
    footerNote: "Redaktionelles Microsite auf PaDónde · Reserva Natural Caracolí · 0 % Provision",
  },
};

export function CaracoliMicrositeClient({
  locale,
  zonaSlug,
  eventoId,
  negocioId,
  whatsapp,
  imagenPrincipal,
  videoUrl,
  googleRating,
  googleReviewsCount,
  googleMapsUrl,
  googleReviewUrl,
  backUrl,
}: CaracoliMicrositeProps) {
  const lang = ((locale || "es").toLowerCase().slice(0, 2) as LangKey) in COPY
    ? ((locale || "es").toLowerCase().slice(0, 2) as LangKey)
    : "es";
  const t = COPY[lang];

  const [selectedTier, setSelectedTier] = useState<Record<string, string>>({
    apadrinamiento: "$50.000 COP",
    "jaguar-camisetas": "Guardianes (Mujer)",
  });
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [galleryFilter, setGalleryFilter] = useState<GalleryCategory>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const filteredGallery =
    galleryFilter === "all"
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((item) => item.category === galleryFilter);

  useEffect(() => {
    if (!showVideoModal && lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowVideoModal(false);
        setLightboxIndex(null);
      } else if (lightboxIndex !== null && e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % filteredGallery.length
        );
      } else if (lightboxIndex !== null && e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + filteredGallery.length) % filteredGallery.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showVideoModal, lightboxIndex, filteredGallery.length]);

  const cleanWa = whatsapp.replace(/\D/g, "") || "573132875698";

  const openWhatsApp = (message: string, origen: string) => {
    trackWhatsAppClick({
      aliado_nombre: "Reserva Natural Caracolí",
      tipo_categoria: "naturaleza",
      seccion_origen: origen,
      region_destino: zonaSlug,
      eventoId,
      negocioId,
      negocioNombre: "Reserva Natural Caracolí",
    });
    const url = `https://wa.me/${cleanWa}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const shareCopy =
    lang === "en"
      ? { btn: "Share", copied: "Copied", text: "Discover Reserva Natural Caracolí in Minca (81 ha of rainforest) on PaDónde." }
      : lang === "fr"
      ? { btn: "Partager", copied: "Copié", text: "Découvrez la Réserve Naturelle Caracolí à Minca (81 ha de forêt) sur PaDónde." }
      : lang === "de"
      ? { btn: "Teilen", copied: "Kopiert", text: "Entdecke die Reserva Natural Caracolí in Minca (81 ha Regenwald) auf PaDónde." }
      : { btn: "Compartir", copied: "Copiado", text: "Conoce la Reserva Natural Caracolí en Minca (81 ha de bosque) en PaDónde." };

  const handleShare = async () => {
    const shareUrl =
      typeof window !== "undefined"
        ? window.location.href
        : `https://padonde.lat/${lang}/${zonaSlug}/caracoli`;

    trackEvent("share_micrositio_caracoli", { locale: lang, region_destino: zonaSlug });

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Reserva Natural Caracolí — PaDónde",
          text: shareCopy.text,
          url: shareUrl,
        });
        return;
      } catch {
        // Si el usuario cancela o falla Web Share API, hacemos fallback a portapapeles
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2000);
      } catch {
        // Silencioso si el navegador bloquea portapapeles
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1B382B] font-sans selection:bg-[#07631F]/20">
      {/* Top Bar estilo editorial PaDónde */}
      <header className="sticky top-0 z-40 border-b border-[#1B382B]/10 bg-[#FAF7F2]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <Link
            href={backUrl}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1B382B] hover:text-[#07631F] transition-colors"
          >
            <span aria-hidden="true">←</span>
            <span>{t.back}</span>
          </Link>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {(["es", "en", "fr", "de"] as const).map((code) => (
                <Link
                  key={code}
                  href={`/${zonaSlug}/caracoli`}
                  locale={code}
                  className={`px-2 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider transition-colors ${
                    lang === code
                      ? "bg-[#1B382B] text-[#FAF7F2]"
                      : "text-[#1B382B]/65 hover:text-[#1B382B] hover:bg-[#1B382B]/5"
                  }`}
                >
                  {code}
                </Link>
              ))}
            </div>

            <button
              type="button"
              onClick={handleShare}
              aria-label={shareCopy.btn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#1B382B]/20 bg-white/80 hover:bg-white text-[11px] font-semibold text-[#1B382B] shadow-2xs transition-colors cursor-pointer shrink-0"
            >
              <span aria-hidden="true">{copiedShare ? "✓" : "🔗"}</span>
              <span>{copiedShare ? shareCopy.copied : shareCopy.btn}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Editorial PaDónde + Identidad Caracolí */}
      <section className="border-b border-[#1B382B]/10 bg-gradient-to-b from-[#F3F0E8] to-[#FAF7F2]">
        <div className="max-w-5xl mx-auto px-4 pt-7 pb-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#07631F]/10 border border-[#07631F]/25 text-[#07631F] text-[11px] font-bold tracking-wide uppercase">
              <span aria-hidden="true">🌿</span>
              <span>{t.eyebrow}</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.15] text-[#1B382B]">
              {t.heroTitle}
            </h1>

            <p className="text-sm sm:text-base text-[#1B382B]/80 leading-relaxed max-w-2xl">
              {t.heroLead}
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  openWhatsApp(t.actions[0].wa, "micrositio_caracoli_hero")
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1B382B] text-[#FAF7F2] font-bold text-sm shadow-md hover:bg-[#07631F] active:scale-[0.98] transition-all cursor-pointer"
              >
                <span aria-hidden="true">💬</span>
                <span>{t.ctaVisit}</span>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection("siembra")}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/60 text-[#1B382B] font-bold text-sm hover:bg-[#D4AF37]/30 transition-all cursor-pointer"
              >
                <span aria-hidden="true">🌱</span>
                <span>{t.ctaMem}</span>
              </button>

              {videoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    trackEvent("caracoli_video_open", { locale: lang });
                    setShowVideoModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[#1B382B]/20 bg-white/70 hover:bg-white text-sm font-semibold text-[#1B382B] transition-all cursor-pointer"
                >
                  <span className="text-[#07631F]" aria-hidden="true">▶</span>
                  <span>{t.ctaVideo}</span>
                </button>
              )}
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl bg-white border border-[#1B382B]/10 p-3.5 shadow-sm">
                <div className="font-serif text-xl sm:text-2xl font-bold text-[#07631F]">
                  {t.statHectares}
                </div>
                <div className="text-[11px] text-[#1B382B]/70 mt-0.5">
                  {t.statHectaresSub}
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#1B382B]/10 p-3.5 shadow-sm">
                <div className="font-serif text-xl sm:text-2xl font-bold text-[#07631F]">
                  {t.statYears}
                </div>
                <div className="text-[11px] text-[#1B382B]/70 mt-0.5">
                  {t.statYearsSub}
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#1B382B]/10 p-3.5 shadow-sm">
                <div className="font-serif text-xl sm:text-2xl font-bold text-[#1B382B] flex items-center gap-1">
                  <span>{googleRating.toFixed(1)}</span>
                  <span className="text-[#D4AF37]" aria-hidden="true">★</span>
                </div>
                <div className="text-[11px] text-[#1B382B]/70 mt-0.5">
                  {googleReviewsCount} Google · {t.statRnsc}
                </div>
              </div>
            </div>
          </div>

          {/* Right Media Collage (Curated real photos from Drive + Supabase) */}
          <div className="lg:col-span-5 space-y-3">
            <div className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-[#1B382B]/15 shadow-xl bg-[#1B382B]">
              <img
                src="/microsites/caracoli/mirador.jpg"
                alt="Mirador Reserva Natural Caracolí en la Sierra Nevada"
                fetchPriority="high"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1B382B]/80 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-[#FAF7F2]">
                <span className="font-semibold">🐆 Reserva Natural Caracolí</span>
                <span className="px-2.5 py-0.5 rounded-full bg-black/45 border border-white/20 text-[10px]">
                  Vereda Marinca · Minca
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#1B382B]/15 bg-[#1B382B]">
                <img
                  src="/microsites/caracoli/jaguar-trampa-1.jpg"
                  alt="Jaguar captado en cámara trampa en Reserva Caracolí"
                  className="w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <span className="absolute bottom-1.5 left-2 px-2 py-0.5 rounded bg-black/65 text-[10px] text-white font-medium">
                  📷 Cámara trampa
                </span>
              </div>
              <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#1B382B]/15 bg-[#1B382B]">
                <img
                  src={imagenPrincipal}
                  alt="Reserva Natural Caracolí"
                  className="w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Jump Pills */}
        <div className="max-w-5xl mx-auto px-4 pb-5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: "siembra", label: t.tabs.siembra },
            { id: "esencia", label: t.tabs.essence },
            { id: "pilares", label: t.tabs.pillars },
            { id: "galeria", label: GALLERY_UI[lang].tabLabel },
            { id: "participa", label: t.tabs.join },
            { id: "tienda", label: t.tabs.store },
            { id: "ubicacion", label: t.tabs.visit },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => scrollToSection(tab.id)}
              className="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white border border-[#1B382B]/15 text-[#1B382B] hover:border-[#07631F] hover:text-[#07631F] transition-colors cursor-pointer shadow-xs"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 py-12 space-y-16">
        {/* 1. Destacado Especial: Bono Siembra Memorias ($70.000 COP) */}
        <section
          id="siembra"
          className="scroll-mt-20 rounded-3xl bg-[#1B382B] text-[#FAF7F2] p-6 sm:p-10 shadow-xl border border-[#D4AF37]/40 relative overflow-hidden"
        >
          <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#D4AF37]/10 blur-2xl pointer-events-none" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#D4AF37] text-[11px] font-bold uppercase tracking-wider">
                🌱 {t.siembraBadge}
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-snug text-[#FAF7F2]">
                {t.siembraTitle}
              </h2>
              <p className="font-serif italic text-[#D4AF37] text-sm sm:text-base">
                {t.siembraQuote}
              </p>
              <p className="text-sm sm:text-base text-[#FAF7F2]/85 leading-relaxed">
                {t.siembraBody}
              </p>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs sm:text-sm">
                {t.siembraIncludes.map((inc) => (
                  <li key={inc} className="flex items-start gap-2 text-[#FAF7F2]/90">
                    <span className="text-[#D4AF37] font-bold" aria-hidden="true">✓</span>
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-3 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() =>
                    openWhatsApp(STORE_ITEMS[0].waText[lang], "micrositio_caracoli_siembra_memorias")
                  }
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] text-[#1B382B] font-bold text-sm shadow-lg hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span aria-hidden="true">💬</span>
                  <span>{t.siembraCta}</span>
                </button>
                <span className="font-serif text-xl font-bold text-[#D4AF37]">
                  {t.siembraPrice}
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#D4AF37]/40 shadow-lg">
                <img
                  src="/microsites/caracoli/bosque-musgo.jpg"
                  alt="Siembra de árboles nativos en Reserva Natural Caracolí"
                  className="w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Nuestra Esencia + Cámaras Trampa Reales */}
        <section id="esencia" className="scroll-mt-20 space-y-6">
          <div className="rounded-3xl bg-[#F3F0E8] border border-[#1B382B]/12 p-6 sm:p-10 space-y-6">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#07631F]">
                {t.essenceEyebrow}
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-1 text-[#1B382B]">
                {t.essenceTitle}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm sm:text-base leading-relaxed text-[#1B382B]/85">
              <p>{t.essenceP1}</p>
              <p>{t.essenceP2}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <figure className="rounded-2xl overflow-hidden border border-[#1B382B]/15 bg-[#1B382B]">
                <img
                  src="/microsites/caracoli/jaguar-trampa-1.jpg"
                  alt="Jaguar monitoreado con cámara trampa en Reserva Caracolí"
                  className="w-full aspect-[16/10] object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <figcaption className="px-4 py-2 text-[11px] text-[#FAF7F2]/85">
                  🐆 {t.cameraTrapLabel}
                </figcaption>
              </figure>
              <figure className="rounded-2xl overflow-hidden border border-[#1B382B]/15 bg-[#1B382B]">
                <img
                  src="/microsites/caracoli/jaguar-trampa-2.jpg"
                  alt="Felino nocturno captado en cámara trampa en Reserva Caracolí"
                  className="w-full aspect-[16/10] object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <figcaption className="px-4 py-2 text-[11px] text-[#FAF7F2]/85">
                  🌙 {t.cameraTrapLabel}
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* 3. Tres Pilares con fotografía real */}
        <section id="pilares" className="scroll-mt-20 space-y-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#07631F]">
              {t.pillarsEyebrow}
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-1 text-[#1B382B]">
              {t.pillarsTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {t.pillars.map((pillar) => (
              <div
                key={pillar.title}
                className="rounded-2xl bg-white border border-[#1B382B]/12 overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col"
              >
                <div className="aspect-[16/10] bg-[#1B382B] overflow-hidden">
                  <img
                    src={pillar.img}
                    alt={pillar.caption}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  decoding="async"
                  />
                </div>
                <div className="p-5 space-y-2 flex-1">
                  <h3 className="font-serif text-xl font-bold text-[#1B382B]">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-[#1B382B]/75 leading-relaxed">
                    {pillar.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3.5 Galería Viva: Niñez, Educación y Fauna */}
        <section id="galeria" className="scroll-mt-20 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#07631F]">
                {GALLERY_UI[lang].eyebrow}
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-1 text-[#1B382B]">
                {GALLERY_UI[lang].title}
              </h2>
              <p className="text-sm text-[#1B382B]/70 mt-1">
                {GALLERY_UI[lang].subtitle}
              </p>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { key: "all", label: GALLERY_UI[lang].all },
                  { key: "educacion", label: GALLERY_UI[lang].educacion },
                  { key: "fauna", label: GALLERY_UI[lang].fauna },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setGalleryFilter(f.key);
                    setLightboxIndex(null);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    galleryFilter === f.key
                      ? "bg-[#1B382B] text-[#FAF7F2] border-[#1B382B]"
                      : "bg-white text-[#1B382B]/80 border-[#1B382B]/15 hover:border-[#07631F]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {filteredGallery.map((item, idx) => (
              <button
                key={item.src}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#1B382B]/12 bg-[#1B382B] text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#07631F]"
              >
                <img
                  src={item.src}
                  alt={item.caption[lang]}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity" />
                <span className="absolute bottom-2 left-2.5 right-2.5 text-[11px] font-medium text-white line-clamp-2 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  {item.caption[lang]}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* 4. Formas de ser Guardián */}
        <section id="participa" className="scroll-mt-20 space-y-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#07631F]">
              {t.joinEyebrow}
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-1 text-[#1B382B]">
              {t.joinTitle}
            </h2>
            <p className="text-sm text-[#1B382B]/70 mt-1">{t.joinSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {t.actions.map((act) => (
              <div
                key={act.id}
                className="rounded-2xl bg-white border border-[#1B382B]/12 p-6 flex flex-col justify-between gap-4 shadow-sm hover:border-[#07631F]/40 transition-all"
              >
                <div className="space-y-2">
                  <h3 className="font-serif text-lg font-bold text-[#1B382B] flex items-center gap-2">
                    <span aria-hidden="true">
                      {act.id === "donar"
                        ? "💚"
                        : act.id === "voluntariado"
                        ? "🤝"
                        : act.id === "apadrinar"
                        ? "✨"
                        : "🧭"}
                    </span>
                    <span>{act.title}</span>
                  </h3>
                  <p className="text-sm text-[#1B382B]/75 leading-relaxed">
                    {act.desc}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (act.id === "apadrinar") {
                      scrollToSection("tienda");
                    } else {
                      openWhatsApp(act.wa, `micrositio_caracoli_${act.id}`);
                    }
                  }}
                  className="self-start inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1B382B] text-[#FAF7F2] text-xs font-bold hover:bg-[#07631F] transition-colors cursor-pointer"
                >
                  <span aria-hidden="true">💬</span>
                  <span>{act.cta}</span>
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Tienda Oficial & Apadrinamiento */}
        <section id="tienda" className="scroll-mt-20 space-y-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#07631F]">
              {t.storeEyebrow}
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-1 text-[#1B382B]">
              🛍️ {t.storeTitle}
            </h2>
            <p className="text-sm text-[#1B382B]/70 mt-1">{t.storeSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {STORE_ITEMS.map((item) => {
              const currentTier = selectedTier[item.id] || item.tiers?.[0] || "";
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-[#F3F0E8] border border-[#1B382B]/12 p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#07631F]/10 text-[#07631F] border border-[#07631F]/25">
                        {item.badge[lang]}
                      </span>
                      <span className="font-serif text-sm font-bold text-[#1B382B]">
                        {item.priceLabel}
                      </span>
                    </div>

                    <h3 className="font-serif text-xl font-bold text-[#1B382B]">
                      {item.title[lang]}
                    </h3>
                    <p className="text-sm text-[#1B382B]/75 leading-relaxed">
                      {item.desc[lang]}
                    </p>

                    {item.tiers && (
                      <div className="pt-1 space-y-1.5">
                        <span className="text-[11px] text-[#1B382B]/65 block">
                          {t.selectOption}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {item.tiers.map((tier) => (
                            <button
                              key={tier}
                              type="button"
                              onClick={() =>
                                setSelectedTier((prev) => ({ ...prev, [item.id]: tier }))
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                currentTier === tier
                                  ? "bg-[#1B382B] text-[#FAF7F2] border-[#1B382B]"
                                  : "bg-white text-[#1B382B]/80 border-[#1B382B]/15 hover:border-[#07631F]"
                              }`}
                            >
                              {tier}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const msg = item.tiers
                        ? `${item.waText[lang]} ${currentTier}.`
                        : item.waText[lang];
                      openWhatsApp(msg, `micrositio_caracoli_tienda_${item.id}`);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B382B] hover:bg-[#07631F] text-[#FAF7F2] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <span aria-hidden="true">💬</span>
                    <span>{t.storeCta}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. Ubicación y Contacto */}
        <section
          id="ubicacion"
          className="scroll-mt-20 rounded-3xl bg-white border border-[#1B382B]/15 p-6 sm:p-8 space-y-6 shadow-sm"
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#07631F]">
              {t.visitEyebrow}
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-1 text-[#1B382B]">
              {t.visitTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-sm">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#07631F]">
                {t.addressLabel}
              </div>
              <p className="text-[#1B382B]/85">
                📍 Km 4.5, Vía Oriente, Vereda Marinca, Minca, Santa Marta, Colombia
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#07631F]">
                {t.hoursLabel}
              </div>
              <p className="text-[#1B382B]/85">{t.hoursValue}</p>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#07631F]">
                {t.contactLabel}
              </div>
              <p className="text-[#1B382B]/85">+57 313 287 5698 · @reservanaturalcaracoli</p>
              <a
                href="mailto:info@reservacaracoli.com"
                className="inline-block text-[#07631F] hover:underline text-xs font-medium"
              >
                ✉️ info@reservacaracoli.com
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B382B] text-[#FAF7F2] text-xs font-bold hover:bg-[#07631F] transition-colors"
            >
              <span>📍 {t.mapsBtn}</span>
            </a>

            <a
              href={googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#1B382B]/20 bg-[#FAF7F2] hover:bg-[#F3F0E8] text-xs font-semibold text-[#1B382B] transition-colors"
            >
              <span>⭐ {t.rateBtn} ({googleRating.toFixed(1)} · {googleReviewsCount})</span>
            </a>

            <a
              href="https://reservacaracoli.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#1B382B]/15 text-xs text-[#1B382B]/75 hover:text-[#1B382B] transition-colors"
            >
              <span>↗ {t.officialWeb}</span>
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1B382B]/10 py-6 text-center text-xs text-[#1B382B]/60 px-4">
        {t.footerNote}
      </footer>

      {/* Lightbox Modal de Galería */}
      {lightboxIndex !== null && filteredGallery[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={filteredGallery[lightboxIndex].caption[lang]}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative w-full max-w-3xl flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Cerrar galería"
              className="self-end w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer text-sm font-bold"
            >
              ✕
            </button>

            <div className="relative w-full rounded-2xl overflow-hidden bg-black border border-white/15">
              <img
                src={filteredGallery[lightboxIndex].src}
                alt={filteredGallery[lightboxIndex].caption[lang]}
                className="w-full max-h-[75vh] object-contain mx-auto"
              />

              {filteredGallery.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Anterior"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + filteredGallery.length) %
                          filteredGallery.length
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer font-bold"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label="Siguiente"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % filteredGallery.length)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer font-bold"
                  >
                    ›
                  </button>
                </>
              )}
            </div>

            <p className="text-xs sm:text-sm text-white/90 text-center">
              {filteredGallery[lightboxIndex].caption[lang]} ({lightboxIndex + 1}/
              {filteredGallery.length})
            </p>
          </div>
        </div>
      )}

      {/* Video Modal */}
      {showVideoModal && videoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.ctaVideo}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowVideoModal(false)}
        >
          <div
            className="relative w-full max-w-2xl rounded-2xl overflow-hidden bg-[#1B382B] border border-[#D4AF37]/40 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowVideoModal(false)}
              aria-label="Cerrar video"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer text-sm font-bold"
            >
              ✕
            </button>
            <video
              src={videoUrl}
              controls
              autoPlay
              playsInline
              className="w-full max-h-[75vh] bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
