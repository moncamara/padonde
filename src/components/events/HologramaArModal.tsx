"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface HologramaArTriggerCardProps {
  glbUrl: string;
  usdzUrl?: string;
  titulo?: string;
  locale?: string;
  creditoAutor?: string;
  creditoUrl?: string;
}

const MODEL_VIEWER_CDN =
  "https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js";

const COPY = {
  es: {
    badge: "EXPERIENCIA 3D / AR",
    tituloCard: "🐆 Ver Jaguar en Holograma 3D",
    subtituloCard:
      "Gíralo 360° en pantalla o proyéctalo en tu espacio con la cámara del celular.",
    cta: "Abrir Holograma ➔",
    tituloModal: "Jaguar de la Sierra — Holograma 3D",
    modoHolo: "✨ Holograma",
    modoReal: "🐆 Real",
    arBtn: "📱 Proyectar en tu espacio (AR)",
    cargando: "Cargando modelo 3D interactivo...",
    hint: "Arrastra para girar 360° · Pellizca para zoom",
  },
  en: {
    badge: "3D / AR EXPERIENCE",
    tituloCard: "🐆 View Jaguar 3D Hologram",
    subtituloCard:
      "Spin it 360° on screen or project it in your space using your phone camera.",
    cta: "Open Hologram ➔",
    tituloModal: "Sierra Jaguar — 3D Hologram",
    modoHolo: "✨ Hologram",
    modoReal: "🐆 Natural",
    arBtn: "📱 View in your space (AR)",
    cargando: "Loading interactive 3D model...",
    hint: "Drag to rotate 360° · Pinch to zoom",
  },
  fr: {
    badge: "EXPÉRIENCE 3D / AR",
    tituloCard: "🐆 Voir le Jaguar en Hologramme 3D",
    subtituloCard:
      "Faites-le pivoter à 360° ou projetez-le chez vous avec votre appareil photo.",
    cta: "Ouvrir l'Hologramme ➔",
    tituloModal: "Jaguar de la Sierra — Hologramme 3D",
    modoHolo: "✨ Hologramme",
    modoReal: "🐆 Naturel",
    arBtn: "📱 Voir dans votre espace (AR)",
    cargando: "Chargement du modèle 3D interactif...",
    hint: "Glissez pour pivoter 360° · Pincez pour zoomer",
  },
  de: {
    badge: "3D / AR ERLEBNIS",
    tituloCard: "🐆 Jaguar als 3D-Hologramm ansehen",
    subtituloCard:
      "360° drehen oder mit der Handykamera direkt in deinen Raum projizieren.",
    cta: "Hologramm öffnen ➔",
    tituloModal: "Sierra-Jaguar — 3D-Hologramm",
    modoHolo: "✨ Hologramm",
    modoReal: "🐆 Real",
    arBtn: "📱 Im Raum platzieren (AR)",
    cargando: "Interaktives 3D-Modell wird geladen...",
    hint: "Ziehen zum Drehen · Zoomen mit zwei Fingern",
  },
} as const;

export function HologramaArTriggerCard({
  glbUrl,
  usdzUrl,
  titulo,
  locale = "es",
  creditoAutor = "Ear.Rodriguez",
  creditoUrl = "https://skfb.ly/ovD7z",
}: HologramaArTriggerCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [viewerReady, setViewerReady] = useState(false);
  const [modoHolograma, setModoHolograma] = useState(true);
  const [esIOS, setEsIOS] = useState(false);
  const [esStandalone, setEsStandalone] = useState(false);

  const lang = (["es", "en", "fr", "de"].includes(locale) ? locale : "es") as keyof typeof COPY;
  const t = COPY[lang];

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const ua = window.navigator.userAgent || "";
      const ios =
        /iPad|iPhone|iPod/.test(ua) ||
        (ua.includes("Mac") && "ontouchend" in document);
      setEsIOS(ios);
      setEsStandalone(
        window.matchMedia?.("(display-mode: standalone)").matches ||
          (window.navigator as any).standalone === true
      );
    }
  }, []);

  // Carga diferida del script oficial <model-viewer> SOLO al abrir el modal (0 KB en carga inicial)
  useEffect(() => {
    if (!isOpen) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);

    if (typeof window !== "undefined" && window.customElements?.get("model-viewer")) {
      setViewerReady(true);
      return () => window.removeEventListener("keydown", onKey);
    }

    const existing = document.querySelector(`script[src="${MODEL_VIEWER_CDN}"]`);
    if (existing) {
      const check = setInterval(() => {
        if (window.customElements?.get("model-viewer")) {
          setViewerReady(true);
          clearInterval(check);
        }
      }, 100);
      return () => {
        clearInterval(check);
        window.removeEventListener("keydown", onKey);
      };
    }

    const script = document.createElement("script");
    script.type = "module";
    script.src = MODEL_VIEWER_CDN;
    script.async = true;
    script.onload = () => setViewerReady(true);
    document.head.appendChild(script);

    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  return (
    <>
      {/* Tarjeta compacta en la ficha (0 carga 3D hasta hacer clic) */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full text-left group relative rounded-3xl bg-gradient-to-br from-[#0B1615] via-[#0E1E1B] to-[#080C0C] text-[#F5F2EB] border border-emerald-400/35 hover:border-emerald-300/70 p-4 sm:p-5 shadow-[0_10px_30px_rgba(0,0,0,0.22)] transition-all cursor-pointer active:scale-[0.99] overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full opacity-30 blur-2xl"
          style={{
            background:
              "radial-gradient(circle, rgba(52,211,153,0.65) 0%, rgba(212,175,55,0.2) 60%, transparent 100%)",
          }}
        />
        <div className="relative flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-bold tracking-wider text-emerald-300">
              <span>✨</span>
              <span>{t.badge}</span>
            </span>
            <p className="font-serif text-base sm:text-lg font-bold text-[#F5F2EB] group-hover:text-emerald-200 transition-colors">
              {titulo || t.tituloCard}
            </p>
            <p className="font-sans text-xs text-stone-300/90 leading-snug">
              {t.subtituloCard}
            </p>
          </div>

          <span className="shrink-0 px-3.5 py-2 rounded-full bg-emerald-400 text-[#071311] text-xs font-extrabold shadow-[0_0_18px_rgba(52,211,153,0.35)] group-hover:brightness-110 transition-all">
            {t.cta}
          </span>
        </div>
      </button>

      {/* Modal Holograma 3D + AR */}
      {mounted &&
        isOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-[#070B0E] border border-emerald-400/35 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden text-[#F5F2EB] flex flex-col max-h-[92vh]"
            >
              {/* Header */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <h3 className="font-serif text-base sm:text-lg font-bold text-emerald-200 truncate">
                    {t.tituloModal}
                  </h3>
                  <p className="text-[11px] text-stone-400">{t.hint}</p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setModoHolograma(true)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                      modoHolograma
                        ? "bg-emerald-400 text-[#071311] border-emerald-300"
                        : "bg-white/5 text-stone-300 border-white/15 hover:text-white"
                    }`}
                  >
                    {t.modoHolo}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoHolograma(false)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                      !modoHolograma
                        ? "bg-amber-300 text-[#12100A] border-amber-200"
                        : "bg-white/5 text-stone-300 border-white/15 hover:text-white"
                    }`}
                  >
                    {t.modoReal}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Cerrar"
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs flex items-center justify-center cursor-pointer ml-1"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Cámara Holográfica */}
              <div
                className="relative w-full h-[380px] sm:h-[440px] min-h-[380px] shrink-0 flex items-center justify-center overflow-hidden"
                style={{
                  background: modoHolograma
                    ? "radial-gradient(circle at 50% 55%, rgba(16, 185, 129, 0.24) 0%, rgba(6, 78, 59, 0.14) 45%, #05080A 85%)"
                    : "radial-gradient(circle at 50% 50%, #1B2128 0%, #090B0E 85%)",
                }}
              >
                {/* Anillo de proyección holográfica en el piso */}
                {modoHolograma && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 w-56 h-12 rounded-full border border-emerald-400/45 shadow-[0_0_35px_rgba(52,211,153,0.45)]"
                  />
                )}

                {!viewerReady ? (
                  <div className="text-center space-y-2 px-4">
                    <div className="w-8 h-8 border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-emerald-200 font-medium">{t.cargando}</p>
                  </div>
                ) : (
                  React.createElement(
                    "model-viewer" as any,
                    {
                      src: glbUrl,
                      ...(usdzUrl ? { "ios-src": usdzUrl } : {}),
                      alt: t.tituloModal,
                      ar: true,
                      "ar-modes": "webxr scene-viewer quick-look",
                      "camera-controls": true,
                      "auto-rotate": true,
                      "auto-rotate-delay": 0,
                      "rotation-per-second": "18deg",
                      "shadow-intensity": modoHolograma ? "0.4" : "1.1",
                      exposure: modoHolograma ? "1.25" : "1.05",
                      style: {
                        display: "block",
                        width: "100%",
                        height: "100%",
                        minHeight: "380px",
                        outline: "none",
                        filter: modoHolograma
                          ? "drop-shadow(0 0 18px rgba(52, 211, 153, 0.55)) contrast(1.08) saturate(1.15)"
                          : "none",
                      },
                    },
                    <button
                      slot="ar-button"
                      type="button"
                      className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 text-[#071311] text-xs font-extrabold shadow-[0_0_24px_rgba(52,211,153,0.45)] cursor-pointer whitespace-nowrap"
                    >
                      {t.arBtn}
                    </button>
                  )
                )}
              </div>

              {/* Acción directa AR para iPhone/iPad (requiere <a rel="ar"> con <img> para Apple Quick Look) */}
              {esIOS && usdzUrl && (
                <div className="px-4 py-2.5 border-t border-white/10 bg-[#091214] flex flex-col items-center gap-1.5">
                  <a
                    rel="ar"
                    href={usdzUrl}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 text-[#071311] text-xs font-extrabold shadow-[0_0_20px_rgba(52,211,153,0.35)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
                      alt=""
                      width={1}
                      height={1}
                      className="w-px h-px opacity-0"
                    />
                    <span>{t.arBtn}</span>
                  </a>
                  {esStandalone && (
                    <p className="text-[10px] text-amber-200/90 text-center">
                      En iPhone, si estás en la app instalada y no abre la cámara, abre este enlace en <strong>Safari</strong>.
                    </p>
                  )}
                </div>
              )}

              {/* Atribución CC-BY 4.0 */}
              <div className="px-4 py-2.5 border-t border-white/10 bg-[#050709] text-center text-[10px] text-stone-400">
                <span>
                  3D Model:{" "}
                  <a
                    href={creditoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-300 underline"
                  >
                    &ldquo;jaguar&rdquo;
                  </a>{" "}
                  by {creditoAutor} ·{" "}
                  <a
                    href="http://creativecommons.org/licenses/by/4.0/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    CC BY 4.0
                  </a>
                </span>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
