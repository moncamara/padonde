import { setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { routing } from "@/i18n/routing";

const DEMO_URL =
  "https://padonde.lat/es/minca/menu-demo?eventoId=08e4bfe7-8b1c-45a0-9efb-9cb0932b8d09";
const WHATSAPP_ACTIVATE_URL =
  "https://wa.me/573013010194?text=Hola%2C%20quiero%20activar%20mi%20Carta%20Digital%20en%204%20idiomas%20hoy%20mismo";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const canonicalUrl = `https://padonde.lat/${locale}/carta-digital`;

  return {
    metadataBase: new URL("https://padonde.lat"),
    title: "Carta Digital Multilingüe en 4 Idiomas (Listo en 24h) | PaDónde",
    description:
      "Tu menú digital en Español, Inglés, Francés y Alemán con pedidos directos a tu WhatsApp, QR de mesa, 0% comisiones y pago único anual.",
    openGraph: {
      siteName: "PaDónde",
      title: "Tu menú digital en 4 idiomas, listo en 24 horas | PaDónde",
      description:
        "Digitaliza tu carta en 24 horas con 0% comisiones. Tus clientes piden en su idioma y tú recibes el pedido en Español por WhatsApp.",
      url: canonicalUrl,
      type: "website",
      images: [
        {
          url: "https://padonde.lat/og-banner-padonde.jpg?v=2",
          width: 1200,
          height: 630,
          alt: "Carta Digital Multilingüe PaDónde",
        },
      ],
    },
    alternates: {
      canonical: canonicalUrl,
      languages: {
        es: "https://padonde.lat/es/carta-digital",
        en: "https://padonde.lat/en/carta-digital",
        fr: "https://padonde.lat/fr/carta-digital",
        de: "https://padonde.lat/de/carta-digital",
      },
    },
  };
}

export default async function CartaDigitalLandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#1B382B] pb-24 sm:pb-12">
      {/* 1. HERO DIRECTO (Arriba del pliegue en móvil) */}
      <header className="px-4 pt-7 pb-8 sm:pt-12 sm:pb-12 max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1B382B]/10 border border-[#1B382B]/20 text-[11px] font-bold tracking-wider uppercase text-[#1B382B] mb-4">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          <span>CARTA DIGITAL MULTILINGÜE · 0% COMISIONES</span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1B382B] leading-[1.15]">
          Tu menú digital en 4 idiomas, listo en 24 horas.
        </h1>

        <p className="mt-3.5 text-sm sm:text-base text-[#1B382B]/80 leading-relaxed">
          Olvídate de PDFs pesados que nadie puede leer ni cartas impresas que
          toca reimprimir cada vez que subes un precio. Tus clientes escanean el
          QR en la mesa o abren tu enlace en Instagram y envían su pedido directo
          a tu WhatsApp en Español, Inglés, Francés o Alemán.
        </p>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <a
            href={DEMO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#1B382B] hover:bg-[#142b21] text-[#FBF9F5] font-bold text-sm shadow-md transition-colors text-center"
          >
            <span>Probar Carta Demo en Vivo ↗</span>
          </a>

          <a
            href={WHATSAPP_ACTIVATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-white hover:bg-emerald-50 text-[#1B382B] border-2 border-[#1B382B]/25 font-bold text-sm shadow-2xs transition-colors text-center"
          >
            <span>Activar mi Restaurante por WhatsApp</span>
          </a>
        </div>
      </header>

      <main className="px-4 max-w-2xl mx-auto space-y-10">
        {/* 2. LOS 4 BENEFICIOS CLAVE */}
        <section aria-labelledby="beneficios-heading" className="space-y-3">
          <h2
            id="beneficios-heading"
            className="font-serif text-xl sm:text-2xl font-bold text-[#1B382B]"
          >
            Diseñada para vender más en mesa e Instagram
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <article className="bg-white rounded-2xl border border-[#1B382B]/12 p-4 shadow-2xs space-y-1.5">
              <div className="text-xl">🌐</div>
              <h3 className="font-bold text-sm text-[#1B382B]">
                4 Idiomas Automáticos (ES / EN / FR / DE)
              </h3>
              <p className="text-xs text-[#1B382B]/75 leading-relaxed">
                El turista lee tus platos en su idioma y tú recibes el pedido
                siempre traducido al Español en tu WhatsApp.
              </p>
            </article>

            <article className="bg-white rounded-2xl border border-[#1B382B]/12 p-4 shadow-2xs space-y-1.5">
              <div className="text-xl">🔗</div>
              <h3 className="font-bold text-sm text-[#1B382B]">
                Para Mesa y Redes Sociales
              </h3>
              <p className="text-xs text-[#1B382B]/75 leading-relaxed">
                Incluye Código QR en alta resolución para habladores/stickers y
                enlace directo para tu bio de Instagram y respuestas rápidas de
                WhatsApp.
              </p>
            </article>

            <article className="bg-white rounded-2xl border border-[#1B382B]/12 p-4 shadow-2xs space-y-1.5">
              <div className="text-xl">⭐</div>
              <h3 className="font-bold text-sm text-[#1B382B]">
                Imán de Reseñas en Google
              </h3>
              <p className="text-xs text-[#1B382B]/75 leading-relaxed">
                Botón directo al final de la carta para que tus comensales te
                califiquen con 5 estrellas en Google Maps en 1 clic.
              </p>
            </article>

            <article className="bg-white rounded-2xl border border-[#1B382B]/12 p-4 shadow-2xs space-y-1.5">
              <div className="text-xl">💸</div>
              <h3 className="font-bold text-sm text-[#1B382B]">
                0% Comisiones por Venta
              </h3>
              <p className="text-xs text-[#1B382B]/75 leading-relaxed">
                Sin intermediarios ni mensualidades costosas. El 100% del dinero
                va directo a tu negocio.
              </p>
            </article>
          </div>
        </section>

        {/* 3. COMPARATIVA RÁPIDA */}
        <section aria-labelledby="comparativa-heading" className="space-y-3">
          <h2
            id="comparativa-heading"
            className="font-serif text-xl sm:text-2xl font-bold text-[#1B382B]"
          >
            ¿Por qué conviene frente a lo tradicional?
          </h2>

          <div className="space-y-2.5">
            <div className="bg-white/80 rounded-2xl border border-[#1B382B]/12 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-stone-500">
                Cartas Impresas Laminadas
              </p>
              <p className="text-sm text-[#1B382B]/85 mt-1">
                ~$300.000 COP cada tiraje y si cambias un precio te toca volver
                a pagar.
              </p>
            </div>

            <div className="bg-white/80 rounded-2xl border border-[#1B382B]/12 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-stone-500">
                Apps de Menú QR Mensuales
              </p>
              <p className="text-sm text-[#1B382B]/85 mt-1">
                $50.000 – $80.000 COP/mes ($600.000+ al año) en 1 solo idioma y
                te toca montarlo solo.
              </p>
            </div>

            <div className="bg-[#1B382B] text-[#FBF9F5] rounded-2xl border-2 border-amber-400/60 p-4 shadow-md">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-300">
                Carta Digital PaDónde
              </p>
              <p className="text-sm font-medium mt-1 leading-relaxed">
                <strong className="text-white">$250.000 COP por todo el año</strong>{" "}
                ($20.800/mes), te lo entregamos montado en 24h en 4 idiomas y
                con 0% comisiones.
              </p>
            </div>
          </div>
        </section>

        {/* 4. PLANES ANUALES Y REGLAS CLARAS */}
        <section aria-labelledby="planes-heading" className="space-y-4">
          <h2
            id="planes-heading"
            className="font-serif text-xl sm:text-2xl font-bold text-[#1B382B]"
          >
            Planes Anuales y Reglas Claras
          </h2>

          <div className="grid grid-cols-1 gap-4">
            {/* Plan Estándar */}
            <article className="bg-white rounded-3xl border-2 border-[#1B382B] p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-serif text-lg font-extrabold text-[#1B382B]">
                  Plan Carta Digital 4 Idiomas
                </h3>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                  Más popular
                </span>
              </div>

              <div>
                <p className="text-2xl font-extrabold text-[#1B382B]">
                  $250.000 COP{" "}
                  <span className="text-xs font-semibold text-[#1B382B]/70">
                    / año
                  </span>
                </p>
                <p className="text-xs italic text-[#1B382B]/75">
                  equivale a $20.800/mes — pago único anual
                </p>
              </div>

              <ul className="space-y-2 text-xs sm:text-sm text-[#1B382B]/90 pt-1">
                <li className="flex items-start gap-2">
                  <span className="text-emerald-700 font-bold">✓</span>
                  <span>
                    Digitalización completa de hasta{" "}
                    <strong>50 platos/bebidas</strong> + 1 foto principal por
                    categoría.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-700 font-bold">✓</span>
                  <span>
                    Traducción automática a{" "}
                    <strong>4 idiomas (ES, EN, FR, DE)</strong> + selección
                    rápida de platos con pedido en español a tu WhatsApp.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-700 font-bold">✓</span>
                  <span>
                    Enlace compartible para Instagram/WhatsApp +{" "}
                    <strong>Código QR en alta resolución</strong> + botón
                    directo a reseñas en Google.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-700 font-bold">✓</span>
                  <span>
                    <strong>Incluye 2 actualizaciones menores al año</strong>{" "}
                    <em className="text-[#1B382B]/75">
                      (cambios masivos o rediseños extra: $40.000 COP).
                    </em>
                  </span>
                </li>
              </ul>
            </article>

            {/* Plan Pro */}
            <article className="bg-white rounded-3xl border border-amber-500/45 p-5 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-serif text-lg font-extrabold text-[#1B382B]">
                  Plan Carta Pro (Pedidos, Tarjetas &amp; Caja)
                </h3>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                  Opcional
                </span>
              </div>

              <div>
                <p className="text-2xl font-extrabold text-[#1B382B]">
                  $350.000 COP{" "}
                  <span className="text-xs font-semibold text-[#1B382B]/70">
                    / año
                  </span>
                </p>
              </div>

              <p className="text-xs sm:text-sm text-[#1B382B]/90 leading-relaxed">
                Todo lo del Plan Estándar + cálculo de propina voluntaria (10%),
                cobro con tarjeta internacional vía link propio (Bold/Wompi) y
                Nequi, y{" "}
                <strong>
                  Panel Privado de Caja con PIN y descarga de cierre diario en
                  Excel
                </strong>
                .
              </p>
            </article>
          </div>
        </section>

        {/* 5. CÓMO ARRANCAMOS HOY (3 Pasos en 24h) */}
        <section
          aria-labelledby="pasos-heading"
          className="bg-white rounded-3xl border border-[#1B382B]/15 p-5 shadow-2xs space-y-4"
        >
          <h2
            id="pasos-heading"
            className="font-serif text-xl font-bold text-[#1B382B]"
          >
            Cómo arrancamos hoy (3 pasos en 24h)
          </h2>

          <ol className="space-y-3 text-xs sm:text-sm text-[#1B382B]/90">
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#1B382B] text-[#FBF9F5] font-bold text-xs flex items-center justify-center shrink-0">
                1
              </span>
              <span>
                Nos envías fotos o PDF de tu menú actual, tu número de WhatsApp
                y tu enlace de Google Maps.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#1B382B] text-[#FBF9F5] font-bold text-xs flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                Realizas el pago anual (Nequi, Bancolombia o Tarjeta).
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#1B382B] text-[#FBF9F5] font-bold text-xs flex items-center justify-center shrink-0">
                3
              </span>
              <span>
                En menos de 24 horas recibes tu enlace activo y tu código QR en
                alta resolución listo para imprimir.
              </span>
            </li>
          </ol>

          <div className="pt-2 hidden sm:block">
            <a
              href={WHATSAPP_ACTIVATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#1B382B] hover:bg-[#142b21] text-[#FBF9F5] font-bold text-sm shadow-sm transition-colors"
            >
              <span>📲 Quiero activar mi carta hoy</span>
            </a>
          </div>
        </section>
      </main>

      {/* 6. BARRA FIJA INFERIOR EN MÓVIL */}
      <div className="fixed bottom-0 inset-x-0 z-40 sm:hidden bg-[#FBF9F5]/95 backdrop-blur-md border-t border-[#1B382B]/15 px-4 py-3">
        <a
          href={WHATSAPP_ACTIVATE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-[#1B382B] text-[#FBF9F5] font-bold text-sm shadow-lg"
        >
          <span>📲 Quiero activar mi carta hoy</span>
        </a>
      </div>
    </div>
  );
}
