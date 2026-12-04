/**
 * Temas visuales de la Carta Digital PaDónde.
 *
 * Regla operativa: UN solo motor (idiomas, moneda, categorías, fotos, botones)
 * y un número CERRADO de "vestidos" predefinidos. Nunca diseño a la medida
 * por cliente, para no generar retrabajo. El tema se escoge según la
 * identidad real del lugar, no según cuánto paga.
 */

export type TemaMenuId = "sierra" | "fogon" | "caribe" | "oro" | "oceano_plata" | "velvet_crema" | "perla_seda" | "origen_mural";

export interface TemaMenu {
  id: TemaMenuId;
  nombre: string;
  emoji: string;
  paraQuien: string;
  descripcion: string;
  isDark: boolean;

  // Base
  bg: string;
  text: string;
  textMuted: string;
  textSoft: string;
  heading: string;
  dishTitle: string;
  accent: string;
  accentMuted: string;
  border: string;
  borderStrong: string;
  fontTitle: string;

  // Tarjetas
  cardFrom: string;
  cardTo: string;
  cardShadow: string;
  cardHoverShadow: string;
  imageBg: string;

  // Superficies y campos
  surface: string;
  inputBg: string;
  inputText: string;
  navBg: string;

  // Degradados de texto
  titleGradient: string;
  priceGradient: string;

  // Botones
  btnGradient: string;
  btnText: string;
  btnShadow: string;
  secondaryBg: string;
  secondaryBorder: string;
  secondaryText: string;

  // Pestañas de categoría
  pillBg: string;
  pillText: string;
  pillActiveGradient: string;
  pillActiveText: string;

  // Selectores (idioma / moneda)
  chipBg: string;
  chipText: string;
  chipActiveBg: string;
  chipActiveText: string;

  // Sello e insignias
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;

  // Halos decorativos de fondo
  halo1: string;
  halo2: string;
}

const SERIF = "var(--font-playfair), Georgia, serif";
const SANS = "var(--font-inter), system-ui, sans-serif";

export const TEMAS_MENU: Record<TemaMenuId, TemaMenu> = {
  sierra: {
    id: "sierra",
    nombre: "Sierra",
    emoji: "🌿",
    paraQuien: "Cafés de montaña, comida de autor, vegetarianos, experiencias botánicas",
    descripcion: "Fondo negro esmeralda profundo con vibrantes tonos verdes jade y menta luminosa.",
    isDark: true,
    bg: "#07100A",
    text: "#F0FDF4",
    textMuted: "rgba(240, 253, 244, 0.65)",
    textSoft: "rgba(240, 253, 244, 0.85)",
    heading: "#6EE7B7",
    dishTitle: "#ECFDF5",
    accent: "#34D399",
    accentMuted: "rgba(52, 211, 153, 0.75)",
    border: "rgba(52, 211, 153, 0.25)",
    borderStrong: "rgba(52, 211, 153, 0.55)",
    fontTitle: SERIF,
    cardFrom: "#0E1A12",
    cardTo: "#07110A",
    cardShadow: "0 8px 24px rgba(0, 0, 0, 0.6)",
    cardHoverShadow: "0 12px 30px rgba(52, 211, 153, 0.22)",
    imageBg: "#050B07",
    surface: "rgba(14, 26, 18, 0.92)",
    inputBg: "rgba(0, 0, 0, 0.55)",
    inputText: "#FFFFFF",
    navBg: "rgba(7, 16, 10, 0.96)",
    titleGradient: "linear-gradient(180deg, #D1FAE5 0%, #34D399 45%, #059669 100%)",
    priceGradient: "linear-gradient(180deg, #A7F3D0 0%, #34D399 100%)",
    btnGradient: "linear-gradient(135deg, #10B981 0%, #059669 50%, #047857 100%)",
    btnText: "#FFFFFF",
    btnShadow: "0 4px 20px rgba(16, 185, 129, 0.45)",
    secondaryBg: "rgba(52, 211, 153, 0.12)",
    secondaryBorder: "rgba(52, 211, 153, 0.45)",
    secondaryText: "#6EE7B7",
    pillBg: "#0E1A12",
    pillText: "rgba(240, 253, 244, 0.78)",
    pillActiveGradient: "linear-gradient(135deg, #34D399 0%, #059669 100%)",
    pillActiveText: "#03170C",
    chipBg: "rgba(0, 0, 0, 0.55)",
    chipText: "rgba(240, 253, 244, 0.7)",
    chipActiveBg: "#34D399",
    chipActiveText: "#07100A",
    badgeBg: "rgba(16, 185, 129, 0.15)",
    badgeBorder: "rgba(52, 211, 153, 0.45)",
    badgeText: "#6EE7B7",
    halo1: "rgba(52, 211, 153, 0.16)",
    halo2: "rgba(16, 185, 129, 0.08)",
  },

  fogon: {
    id: "fogon",
    nombre: "Fogón",
    emoji: "🔥",
    paraQuien: "Bares, hamburgueserías, parrillas, sitios de ambiente relajado",
    descripcion: "Carbón cálido con rojo y amarillo de fuego. Casual, con personalidad.",
    isDark: true,
    bg: "#17110E",
    text: "#F7EFE6",
    textMuted: "rgba(247, 239, 230, 0.62)",
    textSoft: "rgba(247, 239, 230, 0.82)",
    heading: "#FFD24A",
    dishTitle: "#FFF4E0",
    accent: "#FFC93C",
    accentMuted: "rgba(255, 201, 60, 0.75)",
    border: "rgba(229, 72, 45, 0.28)",
    borderStrong: "rgba(255, 201, 60, 0.5)",
    fontTitle: SANS,
    cardFrom: "#241A16",
    cardTo: "#1A120F",
    cardShadow: "0 8px 24px rgba(0, 0, 0, 0.55)",
    cardHoverShadow: "0 12px 30px rgba(229, 72, 45, 0.22)",
    imageBg: "#0E0A08",
    surface: "rgba(36, 26, 22, 0.92)",
    inputBg: "rgba(0, 0, 0, 0.45)",
    inputText: "#FFFFFF",
    navBg: "rgba(23, 17, 14, 0.96)",
    titleGradient: "linear-gradient(180deg, #FFE58A 0%, #FFC93C 45%, #F2762E 100%)",
    priceGradient: "linear-gradient(180deg, #FFE9A0 0%, #FFC93C 100%)",
    btnGradient: "linear-gradient(135deg, #F05A3C 0%, #D7372A 55%, #B32820 100%)",
    btnText: "#FFFFFF",
    btnShadow: "0 4px 20px rgba(215, 55, 42, 0.45)",
    secondaryBg: "rgba(255, 201, 60, 0.12)",
    secondaryBorder: "rgba(255, 201, 60, 0.45)",
    secondaryText: "#FFE08A",
    pillBg: "#231915",
    pillText: "rgba(247, 239, 230, 0.78)",
    pillActiveGradient: "linear-gradient(135deg, #FFD24A 0%, #FFB627 100%)",
    pillActiveText: "#1A120F",
    chipBg: "rgba(0, 0, 0, 0.55)",
    chipText: "rgba(247, 239, 230, 0.7)",
    chipActiveBg: "#FFC93C",
    chipActiveText: "#17110E",
    badgeBg: "rgba(229, 72, 45, 0.16)",
    badgeBorder: "rgba(255, 201, 60, 0.45)",
    badgeText: "#FFE08A",
    halo1: "rgba(229, 72, 45, 0.16)",
    halo2: "rgba(255, 201, 60, 0.07)",
  },

  caribe: {
    id: "caribe",
    nombre: "Caribe",
    emoji: "🌊",
    paraQuien: "Restaurantes de playa, Mendihuaca, cocina de mar, beach clubs",
    descripcion: "Fondo negro noche oceánica con vibrantes tonos azul zafiro y cian luminoso.",
    isDark: true,
    bg: "#050D14",
    text: "#F0F9FF",
    textMuted: "rgba(240, 249, 255, 0.65)",
    textSoft: "rgba(240, 249, 255, 0.85)",
    heading: "#38BDF8",
    dishTitle: "#F0F9FF",
    accent: "#38BDF8",
    accentMuted: "rgba(56, 189, 248, 0.75)",
    border: "rgba(56, 189, 248, 0.28)",
    borderStrong: "rgba(56, 189, 248, 0.55)",
    fontTitle: SERIF,
    cardFrom: "#0A1826",
    cardTo: "#050D14",
    cardShadow: "0 8px 24px rgba(0, 0, 0, 0.6)",
    cardHoverShadow: "0 12px 30px rgba(56, 189, 248, 0.22)",
    imageBg: "#03080D",
    surface: "rgba(10, 24, 38, 0.92)",
    inputBg: "rgba(0, 0, 0, 0.55)",
    inputText: "#FFFFFF",
    navBg: "rgba(5, 13, 20, 0.96)",
    titleGradient: "linear-gradient(180deg, #E0F2FE 0%, #38BDF8 45%, #0284C7 100%)",
    priceGradient: "linear-gradient(180deg, #BAE6FD 0%, #38BDF8 100%)",
    btnGradient: "linear-gradient(135deg, #0284C7 0%, #0369A1 50%, #075985 100%)",
    btnText: "#FFFFFF",
    btnShadow: "0 4px 20px rgba(2, 132, 199, 0.45)",
    secondaryBg: "rgba(56, 189, 248, 0.12)",
    secondaryBorder: "rgba(56, 189, 248, 0.45)",
    secondaryText: "#7DD3FC",
    pillBg: "#0A1826",
    pillText: "rgba(240, 249, 255, 0.78)",
    pillActiveGradient: "linear-gradient(135deg, #38BDF8 0%, #0284C7 100%)",
    pillActiveText: "#02121E",
    chipBg: "rgba(0, 0, 0, 0.55)",
    chipText: "rgba(240, 249, 255, 0.7)",
    chipActiveBg: "#38BDF8",
    chipActiveText: "#050D14",
    badgeBg: "rgba(14, 165, 233, 0.16)",
    badgeBorder: "rgba(56, 189, 248, 0.45)",
    badgeText: "#7DD3FC",
    halo1: "rgba(56, 189, 248, 0.16)",
    halo2: "rgba(2, 132, 199, 0.08)",
  },

  oro: {
    id: "oro",
    nombre: "Oro",
    emoji: "👑",
    paraQuien: "Solo alta cocina o experiencias de chef reales (sello que se gana)",
    descripcion: "Obsidiana profunda y oro cepillado. Reservado para muy pocos.",
    isDark: true,
    bg: "#080D0A",
    text: "#F4F1EA",
    textMuted: "rgba(244, 241, 234, 0.65)",
    textSoft: "rgba(244, 241, 234, 0.8)",
    heading: "#F3E5AB",
    dishTitle: "#FFF8E7",
    accent: "#E8C872",
    accentMuted: "rgba(212, 175, 55, 0.7)",
    border: "rgba(212, 175, 55, 0.25)",
    borderStrong: "rgba(212, 175, 55, 0.45)",
    fontTitle: SERIF,
    cardFrom: "#0F1712",
    cardTo: "#09100C",
    cardShadow: "0 8px 24px rgba(0, 0, 0, 0.6)",
    cardHoverShadow: "0 12px 30px rgba(212, 175, 55, 0.15)",
    imageBg: "#050806",
    surface: "rgba(15, 23, 18, 0.9)",
    inputBg: "rgba(0, 0, 0, 0.65)",
    inputText: "#FFFFFF",
    navBg: "rgba(8, 13, 10, 0.96)",
    titleGradient: "linear-gradient(180deg, #FFF8E7 0%, #E8C872 45%, #C29B38 100%)",
    priceGradient: "linear-gradient(180deg, #FFF9EA 0%, #E8C872 70%, #B8860B 100%)",
    btnGradient: "linear-gradient(135deg, #F3E5AB 0%, #D4AF37 50%, #B8860B 100%)",
    btnText: "#080D0A",
    btnShadow: "0 4px 20px rgba(212, 175, 55, 0.4)",
    secondaryBg: "rgba(245, 158, 11, 0.15)",
    secondaryBorder: "rgba(245, 158, 11, 0.45)",
    secondaryText: "#FDE68A",
    pillBg: "#0E1611",
    pillText: "rgba(244, 241, 234, 0.75)",
    pillActiveGradient: "linear-gradient(135deg, #F5E7B2 0%, #D4AF37 50%, #997415 100%)",
    pillActiveText: "#080D0A",
    chipBg: "rgba(0, 0, 0, 0.7)",
    chipText: "rgba(244, 241, 234, 0.7)",
    chipActiveBg: "#E8C872",
    chipActiveText: "#080D0A",
    badgeBg: "linear-gradient(135deg, rgba(212, 175, 55, 0.18) 0%, rgba(14, 22, 17, 0.95) 100%)",
    badgeBorder: "rgba(232, 200, 114, 0.45)",
    badgeText: "#F3E5AB",
    halo1: "rgba(212, 175, 55, 0.12)",
    halo2: "rgba(212, 175, 55, 0.08)",
  },

  oceano_plata: {
    id: "oceano_plata",
    nombre: "Océano & Espuma",
    emoji: "🌊",
    paraQuien: "Restaurantes de playa de autor, surf clubs de lujo, Casa Grande Surf, alta cocina frente al mar",
    descripcion: "Azul ultramar abisal con olas en filigrana, nácar luminoso y destellos de arena champagne dorada.",
    isDark: true,
    bg: "#031120",
    text: "#FAFBFD",
    textMuted: "rgba(220, 233, 239, 0.68)",
    textSoft: "#C8DFEC",
    heading: "#F3E2BE",
    dishTitle: "#FAFBFD",
    accent: "#E8D09C",
    accentMuted: "#91BBD1",
    border: "rgba(145, 187, 209, 0.32)",
    borderStrong: "rgba(232, 208, 156, 0.62)",
    fontTitle: SERIF,
    cardFrom: "rgba(9, 38, 72, 0.9)",
    cardTo: "rgba(4, 20, 40, 0.95)",
    cardShadow: "0 10px 30px rgba(1, 8, 18, 0.7), inset 0 1px 0 rgba(250, 251, 253, 0.18)",
    cardHoverShadow: "0 14px 36px rgba(50, 134, 170, 0.28), inset 0 1px 0 rgba(232, 208, 156, 0.35)",
    imageBg: "#020B16",
    surface: "rgba(7, 30, 56, 0.88)",
    inputBg: "rgba(3, 15, 30, 0.72)",
    inputText: "#FAFBFD",
    navBg: "rgba(3, 17, 32, 0.94)",
    titleGradient: "linear-gradient(180deg, #FFFFFF 0%, #FAFBFD 42%, #E8D09C 82%, #C9A55C 100%)",
    priceGradient: "linear-gradient(180deg, #FFFFFF 0%, #F5E6C4 52%, #D4AF6A 100%)",
    btnGradient: "linear-gradient(135deg, #FAFBFD 0%, #F3E2BE 48%, #D4AF6A 100%)",
    btnText: "#031120",
    btnShadow: "0 4px 22px rgba(232, 208, 156, 0.38)",
    secondaryBg: "rgba(50, 134, 170, 0.18)",
    secondaryBorder: "rgba(145, 187, 209, 0.48)",
    secondaryText: "#DCE9EF",
    pillBg: "rgba(8, 34, 64, 0.85)",
    pillText: "#DCE9EF",
    pillActiveGradient: "linear-gradient(135deg, #FAFBFD 0%, #F3E2BE 48%, #D4AF6A 100%)",
    pillActiveText: "#031120",
    chipBg: "rgba(3, 15, 30, 0.75)",
    chipText: "#DCE9EF",
    chipActiveBg: "#E8D09C",
    chipActiveText: "#031120",
    badgeBg: "linear-gradient(135deg, rgba(50, 134, 170, 0.28) 0%, rgba(6, 28, 54, 0.92) 100%)",
    badgeBorder: "rgba(232, 208, 156, 0.55)",
    badgeText: "#F3E2BE",
    halo1: "rgba(50, 134, 170, 0.28)",
    halo2: "rgba(232, 208, 156, 0.14)",
  },

  velvet_crema: {
    id: "velvet_crema",
    nombre: "Velvet & Crema",
    emoji: "🍨",
    paraQuien: "Heladerías artesanales, gelaterias, cafés dulces, pâtisseries boutique",
    descripcion: "Crema fresa-vainilla luminosa con cereza vibrante, chocolate espresso y toques menta turquesa.",
    isDark: false,
    bg: "#FFF6F8",
    text: "#2F1B1E",
    textMuted: "#7D5A60",
    textSoft: "#5E3F45",
    heading: "#2F1B1E",
    dishTitle: "#2F1B1E",
    accent: "#C81E3D",
    accentMuted: "#0E8FA0",
    border: "rgba(200, 30, 61, 0.16)",
    borderStrong: "#C81E3D",
    fontTitle: SERIF,
    cardFrom: "#FFFFFF",
    cardTo: "#FFFDFD",
    cardShadow: "0 6px 22px rgba(200, 30, 61, 0.06)",
    cardHoverShadow: "0 14px 32px rgba(200, 30, 61, 0.12)",
    imageBg: "#FDECEF",
    surface: "#FFFFFF",
    inputBg: "#FFFFFF",
    inputText: "#2F1B1E",
    navBg: "rgba(255, 246, 248, 0.94)",
    titleGradient: "linear-gradient(180deg, #2F1B1E 0%, #4A1E28 70%, #C81E3D 100%)",
    priceGradient: "linear-gradient(180deg, #D62849 0%, #A91532 100%)",
    btnGradient: "linear-gradient(135deg, #D62849 0%, #B01735 100%)",
    btnText: "#FFFFFF",
    btnShadow: "0 6px 20px rgba(200, 30, 61, 0.28)",
    secondaryBg: "#E6F7F9",
    secondaryBorder: "rgba(14, 143, 160, 0.38)",
    secondaryText: "#0B6E7B",
    pillBg: "#FFFFFF",
    pillText: "#2F1B1E",
    pillActiveGradient: "linear-gradient(135deg, #D62849 0%, #B01735 100%)",
    pillActiveText: "#FFFFFF",
    chipBg: "#FDECEF",
    chipText: "#2F1B1E",
    chipActiveBg: "#C81E3D",
    chipActiveText: "#FFFFFF",
    badgeBg: "#E6F7F9",
    badgeBorder: "rgba(14, 143, 160, 0.45)",
    badgeText: "#0B6E7B",
    halo1: "rgba(255, 182, 198, 0.32)",
    halo2: "rgba(18, 165, 184, 0.14)",
  },

  perla_seda: {
    id: "perla_seda",
    nombre: "Seda & Perla",
    emoji: "🦪",
    paraQuien: "Coctelería de autor, experiencias de cacao fino, wine bars, alta gastronomía nocturna",
    descripcion: "Obsidiana y cacao espresso con seda malva-bronce, destellos plata y perlas nacaradas luminosas.",
    isDark: true,
    bg: "#0B0909",
    text: "#F7F1EF",
    textMuted: "rgba(215, 194, 189, 0.72)",
    textSoft: "#E6D8D4",
    heading: "#F3E8E5",
    dishTitle: "#FFFDFC",
    accent: "#D7C2BD",
    accentMuted: "#AA7B74",
    border: "rgba(215, 194, 189, 0.24)",
    borderStrong: "rgba(215, 194, 189, 0.56)",
    fontTitle: SERIF,
    cardFrom: "rgba(48, 29, 26, 0.88)",
    cardTo: "rgba(18, 11, 10, 0.96)",
    cardShadow: "0 10px 28px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.18)",
    cardHoverShadow: "0 14px 36px rgba(170, 123, 116, 0.28), inset 0 1px 0 rgba(247, 241, 239, 0.35)",
    imageBg: "#180E0D",
    surface: "rgba(32, 19, 17, 0.92)",
    inputBg: "rgba(11, 9, 9, 0.78)",
    inputText: "#F7F1EF",
    navBg: "rgba(11, 9, 9, 0.94)",
    titleGradient: "linear-gradient(180deg, #FFFFFF 0%, #F7F1EF 42%, #D7C2BD 78%, #AA7B74 100%)",
    priceGradient: "linear-gradient(180deg, #FFFFFF 0%, #EFE2DF 55%, #C99A92 100%)",
    btnGradient: "linear-gradient(135deg, #FFFFFF 0%, #EADBD7 48%, #C4938B 100%)",
    btnText: "#160D0C",
    btnShadow: "0 6px 22px rgba(170, 123, 116, 0.38)",
    secondaryBg: "rgba(170, 123, 116, 0.18)",
    secondaryBorder: "rgba(215, 194, 189, 0.42)",
    secondaryText: "#F2E5E2",
    pillBg: "rgba(36, 22, 20, 0.9)",
    pillText: "#D7C2BD",
    pillActiveGradient: "linear-gradient(135deg, #FFFFFF 0%, #EADBD7 48%, #C4938B 100%)",
    pillActiveText: "#160D0C",
    chipBg: "rgba(22, 13, 12, 0.85)",
    chipText: "#D7C2BD",
    chipActiveBg: "#D7C2BD",
    chipActiveText: "#0B0909",
    badgeBg: "linear-gradient(135deg, rgba(170, 123, 116, 0.28) 0%, rgba(30, 18, 16, 0.95) 100%)",
    badgeBorder: "rgba(215, 194, 189, 0.48)",
    badgeText: "#F7F1EF",
    halo1: "rgba(170, 123, 116, 0.24)",
    halo2: "rgba(180, 180, 180, 0.14)",
  },

  origen_mural: {
    id: "origen_mural",
    nombre: "Origen & Mural",
    emoji: "☕",
    paraQuien: "Cafés de especialidad, barras de espresso, cacao de origen, espacios con arte y murales",
    descripcion: "Espresso tostado profundo con oro ocre luminoso, crema de flor de café y acentos índigo y heliconia.",
    isDark: true,
    bg: "#120A06",
    text: "#FAF3E8",
    textMuted: "rgba(250, 243, 232, 0.72)",
    textSoft: "#EFE0CA",
    heading: "#F5CA69",
    dishTitle: "#FFF9F0",
    accent: "#E5A93B",
    accentMuted: "#4E84B8",
    border: "rgba(229, 169, 59, 0.28)",
    borderStrong: "rgba(245, 202, 105, 0.62)",
    fontTitle: SERIF,
    cardFrom: "rgba(38, 21, 12, 0.92)",
    cardTo: "rgba(18, 10, 6, 0.97)",
    cardShadow: "0 10px 28px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(245, 202, 105, 0.22)",
    cardHoverShadow: "0 14px 36px rgba(229, 169, 59, 0.24), inset 0 1px 0 rgba(245, 202, 105, 0.42)",
    imageBg: "#1B0F08",
    surface: "rgba(30, 16, 9, 0.92)",
    inputBg: "rgba(14, 8, 5, 0.8)",
    inputText: "#FAF3E8",
    navBg: "rgba(18, 10, 6, 0.95)",
    titleGradient: "linear-gradient(180deg, #FFF9F0 0%, #F5CA69 48%, #D99B26 100%)",
    priceGradient: "linear-gradient(180deg, #FFF9F0 0%, #F5CA69 58%, #D99B26 100%)",
    btnGradient: "linear-gradient(135deg, #F8D882 0%, #E5A93B 52%, #C9821E 100%)",
    btnText: "#160B05",
    btnShadow: "0 6px 22px rgba(229, 169, 59, 0.36)",
    secondaryBg: "rgba(31, 68, 112, 0.28)",
    secondaryBorder: "rgba(96, 150, 204, 0.48)",
    secondaryText: "#DCEAF8",
    pillBg: "rgba(36, 20, 11, 0.9)",
    pillText: "#EFE0CA",
    pillActiveGradient: "linear-gradient(135deg, #F8D882 0%, #E5A93B 52%, #C9821E 100%)",
    pillActiveText: "#160B05",
    chipBg: "rgba(24, 13, 7, 0.85)",
    chipText: "#EFE0CA",
    chipActiveBg: "#E5A93B",
    chipActiveText: "#160B05",
    badgeBg: "linear-gradient(135deg, rgba(31, 68, 112, 0.34) 0%, rgba(38, 21, 12, 0.94) 100%)",
    badgeBorder: "rgba(229, 169, 59, 0.5)",
    badgeText: "#F5CA69",
    halo1: "rgba(229, 169, 59, 0.22)",
    halo2: "rgba(42, 92, 143, 0.2)",
  },
};

export const LISTA_TEMAS: TemaMenu[] = [
  TEMAS_MENU.sierra,
  TEMAS_MENU.fogon,
  TEMAS_MENU.caribe,
  TEMAS_MENU.oro,
  TEMAS_MENU.oceano_plata,
  TEMAS_MENU.velvet_crema,
  TEMAS_MENU.perla_seda,
  TEMAS_MENU.origen_mural,
];

export function esTemaValido(valor: unknown): valor is TemaMenuId {
  return typeof valor === "string" && valor in TEMAS_MENU;
}
