import { setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { routing } from "@/i18n/routing";
import { GuiaMenuPrintButton } from "./GuiaMenuPrintButton";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    metadataBase: new URL("https://padonde.lat"),
    title: "Cómo funciona el Menú PaDónde en tu restaurante | Guía Visual",
    description:
      "Infografía comparativa del Menú Digital Interactivo de PaDónde: experiencia del cliente vs. operación del restaurante y mesero.",
    alternates: {
      canonical: `https://padonde.lat/${locale}/guia-menu`,
    },
  };
}

const CLIENTE_PASOS = [
  {
    titulo: "📷 1. Escanea o entra sin descargar nada",
    desc: "Lee el QR de la mesa o entra desde la ficha del restaurante en PaDónde.",
  },
  {
    titulo: "🌍 2. Lee en su propio idioma",
    desc: (
      <>
        Carta traducida automáticamente en{" "}
        <strong className="font-semibold text-forest">ES / EN / FR / DE</strong>{" "}
        con fotos y etiquetas.
      </>
    ),
  },
  {
    titulo: "🛒 3. Arma su pedido y elige propina",
    desc: "Agrega platos al carrito, indica su mesa/cabaña y selecciona propina voluntaria.",
  },
  {
    titulo: "💳 4. Elige cómo pagar y envía",
    desc: "Selecciona efectivo, transferencia, datáfono o tarjeta online (link propio) y envía la comanda lista por WhatsApp.",
  },
];

const RESTAURANTE_PASOS = [
  {
    titulo: "⚡ 1. Activa y edita tu carta al instante",
    desc: "Cambia precios, fotos o platos agotados en segundos sin reimprimir cartas.",
  },
  {
    titulo: "📲 2. Recibe pedidos cuadrados en WhatsApp",
    desc: "Llega el mensaje ordenado con número de mesa, platos, subtotal, propina y método de pago elegido.",
  },
  {
    titulo: "💰 3. Cobra directo a tu cuenta (0% comisión)",
    desc: "El dinero va directo a tu Nequi, banco, datáfono físico o link de pago propio (Bold/Wompi).",
  },
  {
    titulo: "⭐ 4. Multiplica tus reseñas en Google",
    desc: "Incluye botón directo para que los comensales satisfechos dejen 5 estrellas en Google Maps.",
  },
];

export default async function GuiaMenuPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main className="min-h-screen bg-cream px-3 py-5 sm:px-6 sm:py-8 print:bg-white print:p-0 flex flex-col items-center justify-center">
      {/* Barra superior con botón de impresión/PDF (oculta al imprimir) */}
      <div className="w-full max-w-[900px] flex items-center justify-between mb-3 print:hidden">
        <span className="text-xs font-sans font-semibold text-stone tracking-wide uppercase">
          PaDónde · Guía Comercial
        </span>
        <GuiaMenuPrintButton />
      </div>

      {/* Tarjeta Infográfica Central */}
      <section className="w-full max-w-[900px] rounded-3xl bg-white border border-stone-light/90 shadow-md overflow-hidden print:shadow-none print:rounded-2xl print:border-stone-light">
        {/* Encabezado */}
        <header className="bg-forest text-cream px-5 py-6 sm:px-8 sm:py-7 text-center relative overflow-hidden">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-ochre/20 border border-ochre/45 text-ochre text-[11px] font-sans font-bold tracking-wider uppercase mb-3">
            📲 MENÚ DIGITAL INTERACTIVO · 0% COMISIONES
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-cream">
            Cómo funciona el Menú PaDónde en tu restaurante
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-cream/85 font-sans max-w-xl mx-auto">
            De la mesa a tu WhatsApp en segundos, en 4 idiomas y sin intermediarios.
          </p>
        </header>

        {/* Cuerpo en 2 columnas paralelas */}
        <div className="p-4 sm:p-7 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 bg-cream/35">
          {/* Columna 1: Lado Cliente */}
          <div className="rounded-2xl bg-white border border-forest/15 p-4 sm:p-5 shadow-2xs flex flex-col">
            <div className="flex items-center gap-2.5 pb-3 mb-3.5 border-b border-stone-light/70">
              <span className="w-8 h-8 rounded-xl bg-forest/10 text-forest flex items-center justify-center text-base shrink-0">
                👤
              </span>
              <div>
                <p className="text-[10px] font-sans font-bold uppercase tracking-wider text-forest/70">
                  Experiencia en mesa
                </p>
                <h2 className="font-serif text-base sm:text-lg font-bold text-forest leading-tight">
                  Lado Cliente (Turista / Comensal)
                </h2>
              </div>
            </div>

            <ol className="space-y-3 flex-1">
              {CLIENTE_PASOS.map((paso) => (
                <li
                  key={paso.titulo}
                  className="rounded-xl bg-cream/65 border border-stone-light/60 px-3.5 py-2.5"
                >
                  <p className="font-sans text-xs sm:text-[13px] font-bold text-forest leading-snug">
                    {paso.titulo}
                  </p>
                  <p className="mt-1 font-sans text-[11px] sm:text-xs text-stone-dark leading-relaxed">
                    {paso.desc}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* Columna 2: Lado Propietario / Mesero */}
          <div className="rounded-2xl bg-white border border-terra/25 p-4 sm:p-5 shadow-2xs flex flex-col">
            <div className="flex items-center gap-2.5 pb-3 mb-3.5 border-b border-stone-light/70">
              <span className="w-8 h-8 rounded-xl bg-terra/12 text-terra flex items-center justify-center text-base shrink-0">
                👨‍🍳
              </span>
              <div>
                <p className="text-[10px] font-sans font-bold uppercase tracking-wider text-terra">
                  Operación y cobro
                </p>
                <h2 className="font-serif text-base sm:text-lg font-bold text-forest leading-tight">
                  Lado Propietario / Mesero
                </h2>
              </div>
            </div>

            <ol className="space-y-3 flex-1">
              {RESTAURANTE_PASOS.map((paso) => (
                <li
                  key={paso.titulo}
                  className="rounded-xl bg-terra/5 border border-terra/15 px-3.5 py-2.5"
                >
                  <p className="font-sans text-xs sm:text-[13px] font-bold text-forest leading-snug">
                    {paso.titulo}
                  </p>
                  <p className="mt-1 font-sans text-[11px] sm:text-xs text-stone-dark leading-relaxed">
                    {paso.desc}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Cierre / Footer de la Infografía */}
        <footer className="bg-forest/5 border-t border-stone-light/80 px-5 py-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p className="text-[11px] sm:text-xs font-sans font-medium text-stone-dark">
            Sin apps · Sin comisiones por venta · Soporte local en Minca y Santa Marta
          </p>
          <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-terra text-white text-xs font-sans font-bold tracking-tight shrink-0">
            Activa tu Menú Digital en padonde.lat
          </span>
        </footer>
      </section>
    </main>
  );
}
