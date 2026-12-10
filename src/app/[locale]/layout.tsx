import type { Metadata, Viewport } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import { ServiceWorkerRegister } from "@/components/layout/ServiceWorkerRegister";
import { OfflineBanner } from "@/components/layout/OfflineBanner";
import { InitialCompassSplash } from "@/components/ui/InitialCompassSplash";
import "../globals.css";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1C3829" },
    { media: "(prefers-color-scheme: dark)", color: "#1C3829" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://padonde.lat"),
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "PaDónde",
  },
  title: {
    default: "PaDónde — Qué hacer hoy en Minca & Santa Marta",
    template: "%s | PaDónde",
  },
  description:
    "Cartelera viva de eventos, tours, experiencias, comida y música en Minca y la Sierra Nevada de Santa Marta. Planes del día para turistas y viajeros en Colombia.",
  keywords: [
    "Minca",
    "Minca Colombia",
    "qué hacer en Minca",
    "qué hacer hoy en Minca",
    "things to do in Minca",
    "Minca events",
    "tours Minca",
    "avistamiento de aves Minca",
    "Sierra Nevada de Santa Marta",
    "Santa Marta turismo",
    "planes Minca",
    "restaurantes Minca",
    "hostales Minca",
  ],
  authors: [{ name: "PaDónde" }],
  creator: "PaDónde",
  publisher: "PaDónde",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  alternates: {
    canonical: "https://padonde.lat",
    languages: {
      es: "https://padonde.lat/es",
      en: "https://padonde.lat/en",
      fr: "https://padonde.lat/fr",
      de: "https://padonde.lat/de",
    },
  },
  openGraph: {
    siteName: "PaDónde",
    title: "PaDónde 🌿 Cartelera de Minca | Live Events & Tours",
    description:
      "Qué hacer hoy en Minca: eventos, música en vivo, talleres y tours. / Live tourist board: daily events, live music, workshops, wellness & local dining.",
    url: "https://padonde.lat",
    type: "website",
    locale: "es_CO",
    images: [
      {
        url: "https://padonde.lat/og-banner-padonde.jpg?v=2",
        width: 1200,
        height: 628,
        alt: "PaDónde — Cartelera turística - Live Events & Tours | Minca, Mendihuaca, Tayrona",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PaDónde — Qué hacer hoy en Minca",
    description:
      "Cartelera viva de eventos, tours y experiencias en Minca y la Sierra Nevada.",
    images: ["https://padonde.lat/og-banner-padonde.jpg?v=2"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as any)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${playfair.variable} ${inter.variable} h-full bg-cream`}
      style={{ backgroundColor: "#F4F1EA" }}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var isStandalone=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;if(isStandalone&&!sessionStorage.getItem('padonde_pwa_booted')){sessionStorage.setItem('padonde_pwa_booted','1');var saved=localStorage.getItem('padonde_last_zone');var allowed=['minca','mendihuaca','tayrona'];var match=window.location.pathname.match(/^\\/(es|en|fr|de)\\/(minca|mendihuaca|tayrona)\\/?$/);if(saved&&allowed.indexOf(saved)!==-1&&match&&match[2]!==saved){window.location.replace('/'+match[1]+'/'+saved);}}}catch(e){}`,
          }}
        />
      </head>
      <body
        className="min-h-full flex flex-col antialiased bg-cream text-stone-dark"
        style={{ backgroundColor: "#F4F1EA" }}
      >
        <GoogleAnalytics />
        <NextIntlClientProvider messages={messages}>
          <InitialCompassSplash />
          <ServiceWorkerRegister />
          <OfflineBanner />
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
