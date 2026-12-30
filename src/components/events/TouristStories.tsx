"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { usePathname } from "next/navigation";
import { Link } from "@/i18n/routing";
import { trackEvent } from "@/lib/analytics";

export interface StoriesConfig {
  activa: boolean;
  versionId: string;
  slides: string[];
  mostrarDestacados?: boolean;
  eventosEspecialesIds?: string[];
}

export interface FeaturedStoryGroup {
  id: string;
  href?: string;
  negocioNombre: string;
  titulo: string;
  categoriaLabel: string;
  fotos: string[];
}

interface TouristStoriesProps {
  config?: StoriesConfig | null;
  featuredGroups?: FeaturedStoryGroup[];
  locale?: string;
}

const SLIDE_DURATION_MS = 5000;
const MAX_VIDEO_DURATION_SEC = 15;
const TICK_INTERVAL_MS = 50;
const MASCOT_SIZE = 54;
const SAFE_MARGIN = 12;
const DRAG_THRESHOLD_PX = 6;
const TRASH_HIT_RADIUS_PX = 56;
const POS_STORAGE_KEY = "padonde_story_pos";

export const DEFAULT_DEMO_SLIDES: string[] = [];

export function esVideoSlide(url?: string | null): boolean {
  if (!url) return false;
  return /\.(mp4|webm)(\?|#|$)/i.test(url.trim());
}

function clampPositionToViewport(x: number, y: number): { x: number; y: number } {
  if (typeof window === "undefined") return { x, y };
  const maxX = Math.max(SAFE_MARGIN, window.innerWidth - MASCOT_SIZE - SAFE_MARGIN);
  const maxY = Math.max(SAFE_MARGIN, window.innerHeight - MASCOT_SIZE - SAFE_MARGIN);
  return {
    x: Math.min(maxX, Math.max(SAFE_MARGIN, Math.round(x))),
    y: Math.min(maxY, Math.max(SAFE_MARGIN, Math.round(y))),
  };
}

export function TouristStories({
  config,
  featuredGroups = [],
  locale = "es",
}: TouristStoriesProps) {
  const pathname = usePathname();
  const isAdminRoute = Boolean(pathname?.includes("/admin"));
  const regionActiva = useMemo(() => {
    if (!pathname) return "minca";
    const segments = pathname.split("/").filter(Boolean);
    return segments[1] || "minca";
  }, [pathname]);
  const [testModeActive, setTestModeActive] = useState(false);
  const showLaminas = config ? Boolean(config.activa) : false;
  const showDestacados = config?.mostrarDestacados ?? true;
  const versionId = config?.versionId || "v1";
  const rawSlides =
    Array.isArray(config?.slides) && config!.slides.length > 0
      ? config!.slides
      : DEFAULT_DEMO_SLIDES;

  // Historias agrupadas: cada comercio destacado/especial es una historia con su propia galería de fotos
  const storyGroups = useMemo<FeaturedStoryGroup[]>(() => {
    const groups: FeaturedStoryGroup[] = [];

    if (showDestacados || testModeActive) {
      for (const fg of featuredGroups) {
        const fotosLimpias = Array.from(new Set(fg.fotos.filter(Boolean)));
        if (fotosLimpias.length === 0) continue;
        groups.push({ ...fg, fotos: fotosLimpias });
      }
    }

    if (showLaminas || testModeActive) {
      const manuales = rawSlides.filter(
        (s) => Boolean(s) && !s.includes("/stories-demo/")
      );
      if (manuales.length > 0) {
        groups.push({
          id: "padonde-historias",
          negocioNombre: "PaDónde",
          titulo: "Historias de la región",
          categoriaLabel: "PaDónde",
          fotos: Array.from(new Set(manuales)),
        });
      }
    }

    return groups;
  }, [rawSlides, featuredGroups, showDestacados, showLaminas, testModeActive]);

  const activa =
    (showLaminas && rawSlides.some((s) => Boolean(s) && !s.includes("/stories-demo/"))) ||
    (showDestacados && featuredGroups.length > 0);

  // Inicia en null hasta verificar localStorage / ?testStories=1 en cliente
  const [ocultoPorCaneca, setOcultoPorCaneca] = useState<boolean | null>(null);
  const [yaVisto, setYaVisto] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [groupIndex, setGroupIndex] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  // Estados de arrastre libre y caneca (Drag-to-Trash)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isOverTrash, setIsOverTrash] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoReadyForVolumeUnmuteRef = useRef<boolean>(false);
  const trashRef = useRef<HTMLDivElement | null>(null);
  const pointerDownTimeRef = useRef<number>(0);
  const viewerStartXRef = useRef<number>(0);
  const lastNavRef = useRef<number>(0);
  const elapsedMsRef = useRef<number>(0);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    initialLeft: number;
    initialTop: number;
    moved: boolean;
    overTrash: boolean;
    lastPos: { x: number; y: number } | null;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    initialLeft: 0,
    initialTop: 0,
    moved: false,
    overTrash: false,
    lastPos: null,
  });

  const storageKey = `padonde_story_seen_${versionId}`;
  const dismissedKey = `padonde_story_dismissed_${versionId}`;

  const activeGroup = storyGroups[groupIndex] || storyGroups[0] || null;
  const activePhotos = activeGroup?.fotos || [];
  const currentSlide = activePhotos[photoIndex] || activePhotos[0] || "";
  const isCurrentVideo = abierto && esVideoSlide(currentSlide);

  // 1. Verificar en cliente si fue descartada en la caneca, si ya fue vista y si tiene coordenadas guardadas
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const isTestMode = params.get("testStories") === "1";

      if ((!activa && !isTestMode) || storyGroups.length === 0) {
        setOcultoPorCaneca(true);
        return;
      }

      if (isTestMode) {
        setTestModeActive(true);
        setOcultoPorCaneca(false);
        setYaVisto(false);
      } else {
        const dismissed = localStorage.getItem(dismissedKey);
        const seen = localStorage.getItem(storageKey);
        setOcultoPorCaneca(Boolean(dismissed));
        setYaVisto(Boolean(seen));
      }

      const rawPos = localStorage.getItem(POS_STORAGE_KEY);
      if (rawPos) {
        const parsed = JSON.parse(rawPos);
        if (
          parsed &&
          typeof parsed.x === "number" &&
          typeof parsed.y === "number" &&
          Number.isFinite(parsed.x) &&
          Number.isFinite(parsed.y)
        ) {
          setPos(clampPositionToViewport(parsed.x, parsed.y));
        }
      }
    } catch {
      setOcultoPorCaneca(false);
      setYaVisto(false);
    }

    const handleResize = () => {
      setPos((prev) =>
        prev ? clampPositionToViewport(prev.x, prev.y) : null
      );
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [activa, storyGroups.length, storageKey, dismissedKey]);

  // 2. Precargar la siguiente foto de la galería del comercio activo cuando el modal está abierto
  useEffect(() => {
    if (!abierto) return;
    const nextSlide =
      activePhotos[photoIndex + 1] || storyGroups[groupIndex + 1]?.fotos?.[0];
    if (nextSlide && !esVideoSlide(nextSlide)) {
      const img = new Image();
      img.src = nextSlide;
    }
  }, [abierto, photoIndex, groupIndex, activePhotos, storyGroups]);

  // 3. Al cerrar o terminar las láminas: registrar que ya las vio pero MANTENER la Brújula-Sol disponible en pantalla
  const finalizarYCerrar = useCallback(() => {
    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {
        // Ignorar
      }
    }
    try {
      localStorage.setItem(storageKey, "true");
    } catch {
      // Ignorar si modo incógnito restringe storage
    }
    setAbierto(false);
    setYaVisto(true);
  }, [storageKey]);

  const avanzarOSalir = useCallback(() => {
    const now = Date.now();
    if (now - lastNavRef.current < 250) return;
    lastNavRef.current = now;
    elapsedMsRef.current = 0;
    setProgress(0);

    if (photoIndex < activePhotos.length - 1) {
      const nextIdx = photoIndex + 1;
      setPhotoIndex(nextIdx);
      if (!isAdminRoute && activeGroup) {
        trackEvent("story_gallery_photo_tap", {
          aliado_nombre: activeGroup.negocioNombre,
          evento_id: activeGroup.id,
          foto_index: nextIdx + 1,
          total_fotos: activePhotos.length,
          region_destino: regionActiva,
          locale,
        });
      }
    } else if (groupIndex < storyGroups.length - 1) {
      setGroupIndex((g) => g + 1);
      setPhotoIndex(0);
    } else {
      if (!isAdminRoute) {
        trackEvent("story_compass_complete", {
          version_id: versionId,
          total_slides: storyGroups.length,
        });
      }
      finalizarYCerrar();
    }
  }, [photoIndex, activePhotos.length, groupIndex, storyGroups.length, finalizarYCerrar, isAdminRoute, versionId]);

  const retrocederOReiniciar = useCallback(() => {
    const now = Date.now();
    if (now - lastNavRef.current < 250) return;
    lastNavRef.current = now;
    elapsedMsRef.current = 0;
    setProgress(0);

    if (photoIndex > 0) {
      setPhotoIndex((idx) => Math.max(0, idx - 1));
    } else if (groupIndex > 0) {
      const prevGroup = storyGroups[groupIndex - 1];
      setGroupIndex((g) => Math.max(0, g - 1));
      setPhotoIndex(Math.max(0, (prevGroup?.fotos.length || 1) - 1));
    } else {
      if (videoRef.current) {
        try {
          videoRef.current.currentTime = 0;
          videoRef.current.play().catch(() => {});
        } catch {
          // Ignorar
        }
      }
    }
  }, [photoIndex, groupIndex, storyGroups]);

  // 4. Iniciar reproducción inmediata al entrar a un slide de video y pausar al salir
  useEffect(() => {
    if (!isCurrentVideo) return;
    const videoEl = videoRef.current;
    if (!videoEl) return;

    videoReadyForVolumeUnmuteRef.current = false;
    videoEl.currentTime = 0;
    try {
      videoEl.volume = 0.8;
    } catch {
      // Ignorar en dispositivos que solo controlan volumen por hardware
    }

    const readyTimer = window.setTimeout(() => {
      videoReadyForVolumeUnmuteRef.current = true;
    }, 200);

    const playPromise = videoEl.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        // Fallback: forzar muted si el navegador bloqueó autoplay con audio
        videoReadyForVolumeUnmuteRef.current = false;
        videoEl.muted = true;
        setIsMuted(true);
        videoEl.play().catch(() => {});
        window.setTimeout(() => {
          videoReadyForVolumeUnmuteRef.current = true;
        }, 200);
      });
    }

    return () => {
      window.clearTimeout(readyTimer);
      videoReadyForVolumeUnmuteRef.current = false;
      try {
        videoEl.pause();
      } catch {
        // Ignorar
      }
    };
  }, [isCurrentVideo, currentSlide]);

  // 5. Pausar o reanudar <video> cuando el usuario mantiene presionada la pantalla
  useEffect(() => {
    if (!isCurrentVideo || !videoRef.current) return;
    if (isPaused) {
      videoRef.current.pause();
    } else {
      videoRef.current.play().catch(() => {});
    }
  }, [isPaused, isCurrentVideo]);

  // 6. Ritmo de exploración natural + registrar vista de cada comercio en GA4
  useEffect(() => {
    elapsedMsRef.current = 0;
    setProgress(0);
  }, [groupIndex, photoIndex, abierto]);

  // Avance automático tipo historias (5s por foto; solo corre cuando el visor está abierto y no está en pausa)
  useEffect(() => {
    if (!abierto || isCurrentVideo || isPaused) return;
    const timer = window.setInterval(() => {
      elapsedMsRef.current += TICK_INTERVAL_MS;
      const pct = Math.min(100, (elapsedMsRef.current / SLIDE_DURATION_MS) * 100);
      setProgress(pct);
      if (elapsedMsRef.current >= SLIDE_DURATION_MS) {
        avanzarOSalir();
      }
    }, TICK_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [abierto, isCurrentVideo, isPaused, groupIndex, photoIndex, avanzarOSalir]);

  useEffect(() => {
    if (!abierto || !activeGroup || isAdminRoute) return;
    trackEvent("story_commerce_view", {
      aliado_nombre: activeGroup.negocioNombre,
      evento_id: activeGroup.id,
      region_destino: regionActiva,
      total_fotos: activeGroup.fotos.length,
      posicion: groupIndex + 1,
      locale,
    });
  }, [abierto, groupIndex, activeGroup, isAdminRoute, regionActiva, locale]);

  // 7. Bloquear scroll del body y navegación con teclado cuando el visor está abierto
  useEffect(() => {
    if (!abierto) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        finalizarYCerrar();
      } else if (e.key === "ArrowRight") {
        avanzarOSalir();
      } else if (e.key === "ArrowLeft") {
        retrocederOReiniciar();
      } else if (e.key === "AudioVolumeUp" || e.key === "VolumeUp") {
        if (videoRef.current) {
          videoRef.current.muted = false;
          if (videoRef.current.volume === 0) {
            try {
              videoRef.current.volume = 0.8;
            } catch {
              // Ignorar
            }
          }
        }
        setIsMuted(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [abierto, finalizarYCerrar, avanzarOSalir, retrocederOReiniciar]);

  // Zero-Noise UX: nunca mostrar en rutas /admin, ni si está desactivada (salvo ?testStories=1), sin láminas, o si el usuario la arrojó a la caneca
  if (isAdminRoute || (!activa && !testModeActive) || storyGroups.length === 0 || ocultoPorCaneca !== false) {
    return null;
  }

  function handleAbrirStories() {
    lastNavRef.current = 0;
    elapsedMsRef.current = 0;
    setGroupIndex(0);
    setPhotoIndex(0);
    setProgress(0);
    setIsPaused(false);
    setAbierto(true);
    if (!isAdminRoute) {
      trackEvent("story_compass_open", {
        version_id: versionId,
        region: regionActiva,
      });
    }
  }

  function handleMascotPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      initialLeft: rect.left,
      initialTop: rect.top,
      moved: false,
      overTrash: false,
      lastPos: { x: rect.left, y: rect.top },
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignorar si el navegador no soporta pointer capture
    }
  }

  function handleMascotPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const distFromStart = Math.hypot(dx, dy);

    if (!state.moved && distFromStart < DRAG_THRESHOLD_PX) {
      return;
    }

    if (!state.moved) {
      state.moved = true;
      setIsDragging(true);
    }

    const clamped = clampPositionToViewport(
      state.initialLeft + dx,
      state.initialTop + dy
    );
    state.lastPos = clamped;
    setPos(clamped);

    // Calcular distancia entre el centro de la Brújula-Sol y el centro de la caneca inferior
    const mascotCenterX = clamped.x + MASCOT_SIZE / 2;
    const mascotCenterY = clamped.y + MASCOT_SIZE / 2;

    let trashCenterX = window.innerWidth / 2;
    let trashCenterY = window.innerHeight - 24 - 28;
    if (trashRef.current) {
      const trashRect = trashRef.current.getBoundingClientRect();
      trashCenterX = trashRect.left + trashRect.width / 2;
      trashCenterY = trashRect.top + trashRect.height / 2;
    }

    const distToTrash = Math.hypot(
      mascotCenterX - trashCenterX,
      mascotCenterY - trashCenterY
    );
    const hitTrash = distToTrash < TRASH_HIT_RADIUS_PX;
    state.overTrash = hitTrash;
    setIsOverTrash(hitTrash);
  }

  function handleMascotPointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignorar
    }

    const { moved, overTrash, lastPos } = state;
    state.active = false;
    state.pointerId = null;
    setIsDragging(false);
    setIsOverTrash(false);

    if (!moved) {
      handleAbrirStories();
      return;
    }

    if (overTrash) {
      if (!isAdminRoute) {
        trackEvent("story_compass_dismiss", {
          version_id: versionId,
        });
      }
      try {
        localStorage.setItem(dismissedKey, "true");
      } catch {
        // Ignorar
      }
      setOcultoPorCaneca(true);
      return;
    }

    if (lastPos) {
      try {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(lastPos));
      } catch {
        // Ignorar
      }
    }
  }

  function handleMascotPointerCancel(e: React.PointerEvent<HTMLButtonElement>) {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignorar
    }
    dragStateRef.current.active = false;
    dragStateRef.current.pointerId = null;
    setIsDragging(false);
    setIsOverTrash(false);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    pointerDownTimeRef.current = Date.now();
    viewerStartXRef.current = e.clientX;
    setIsPaused(true);
  }

  function handlePointerUp(
    e: React.PointerEvent<HTMLDivElement>,
    zone: "left" | "right"
  ) {
    const heldMs = Date.now() - pointerDownTimeRef.current;
    const dx = e.clientX - viewerStartXRef.current;
    setIsPaused(false);

    // Gesto de deslizamiento horizontal (swipe)
    if (Math.abs(dx) > 36) {
      if (dx < 0) {
        avanzarOSalir();
      } else {
        retrocederOReiniciar();
      }
      return;
    }

    if (heldMs > 350) return;

    if (zone === "left") {
      retrocederOReiniciar();
    } else {
      avanzarOSalir();
    }
  }

  function handleVideoTimeUpdate() {
    const video = videoRef.current;
    if (!video) return;

    const rawDuration =
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : MAX_VIDEO_DURATION_SEC;
    const effectiveDuration = Math.min(MAX_VIDEO_DURATION_SEC, rawDuration);
    const pct = Math.min(100, (video.currentTime / effectiveDuration) * 100);
    setProgress(pct);

    if (video.currentTime >= MAX_VIDEO_DURATION_SEC) {
      avanzarOSalir();
    }
  }

  return (
    <>
      {/* Mascota Flotante Compacta: Anillo Orbital + Sol + Brújula Girando (Arrastrable + Drag-to-Trash) */}
      <button
        type="button"
        onPointerDown={handleMascotPointerDown}
        onPointerMove={handleMascotPointerMove}
        onPointerUp={handleMascotPointerUp}
        onPointerCancel={handleMascotPointerCancel}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleAbrirStories();
          }
        }}
        aria-label="Ver historias destacadas de hoy en PaDónde (o arrastrar para mover/ocultar)"
        title="Toca para ver historias • Arrastra para mover o llevar a la papelera"
        className={[
          "fixed z-40 w-[54px] h-[54px] cursor-grab active:cursor-grabbing select-none touch-none border-0 p-0 focus:outline-none",
          pos ? "" : "bottom-20 right-4",
          isDragging
            ? isOverTrash
              ? "scale-75 opacity-80 transition-transform duration-150"
              : "scale-110 transition-none"
            : "hover:scale-105 active:scale-95 transition-transform",
        ].join(" ")}
        style={
          pos
            ? { background: "none", left: `${pos.x}px`, top: `${pos.y}px` }
            : { background: "none" }
        }
      >
        {/* Anillo orbital verde bosque con satélite girando en sentido contrario */}
        <span
          aria-hidden="true"
          className={[
            "absolute inset-0 rounded-full border animate-[spin_8s_linear_infinite_reverse] pointer-events-none",
            yaVisto ? "border-[#085127]/50" : "border-[#085127]/75",
          ].join(" ")}
        >
          <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#085127]" />
        </span>

        {/* Capa base (Sol 290x290 en su escala real dentro del núcleo) y Brújula (578x590) 100% abierta y transparente */}
        <div className="relative w-full h-full p-1.5 pointer-events-none">
          <img
            src="/animations/img_0.png"
            alt="PaDónde"
            decoding="async"
            className="absolute inset-0 m-auto w-[42%] h-[42%] object-contain"
            draggable={false}
          />
          <img
            src="/animations/img_1.png"
            alt=""
            decoding="async"
            className="absolute inset-1.5 w-[calc(100%-0.75rem)] h-[calc(100%-0.75rem)] object-contain animate-[spin_12s_linear_infinite]"
            draggable={false}
          />
        </div>
      </button>

      {/* Caneca dinámica Drag-to-Trash en la parte inferior central mientras se arrastra */}
      {isDragging && (
        <div
          ref={trashRef}
          aria-hidden="true"
          className={[
            "fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-14 h-14 rounded-full flex items-center justify-center pointer-events-none select-none transition-all duration-150 shadow-xl",
            isOverTrash
              ? "scale-125 bg-red-600/90 text-white border-2 border-red-300"
              : "scale-100 bg-black/75 backdrop-blur-md text-white border border-white/25",
          ].join(" ")}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-6 h-6"
          >
            <path d="M3 6h18" />
            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
            <line x1="10" y1="11" x2="10" y2="17" />
            <line x1="14" y1="11" x2="14" y2="17" />
          </svg>
        </div>
      )}

      {/* Visor Modal con Dial Orbital de Brújula (sin barras tipo Instagram) */}
      {abierto && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center select-none"
          role="dialog"
          aria-modal="true"
          aria-label="Historias de PaDónde"
        >
          <div className="relative w-full h-full max-w-[430px] max-h-[92vh] sm:rounded-3xl overflow-hidden bg-black shadow-2xl flex flex-col">
            {/* Barra superior de historia: segmentos de la galería de ESTA ficha + selector de comercios */}
            <div className="absolute top-3 left-3.5 right-14 z-30 space-y-2.5">
              {/* Segmentos de progreso por foto dentro de la ficha actual */}
              <div className="flex items-center gap-1">
                {activePhotos.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPhotoIndex(idx);
                    }}
                    aria-label={`Foto ${idx + 1} de ${activePhotos.length}`}
                    className="h-1 flex-1 rounded-full overflow-hidden bg-white/25 cursor-pointer"
                  >
                    <span
                      className={`block h-full rounded-full ${
                        idx < photoIndex
                          ? "bg-white"
                          : idx === photoIndex
                          ? "bg-[#D4AF37]"
                          : "bg-transparent"
                      }`}
                      style={{
                        width:
                          idx < photoIndex
                            ? "100%"
                            : idx === photoIndex
                            ? `${progress}%`
                            : "0%",
                      }}
                    />
                  </button>
                ))}
              </div>

              {/* Selector de historias por comercio (diferencia una ficha de otra) */}
              {storyGroups.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {storyGroups.map((grp, gIdx) => {
                    const isCurrent = gIdx === groupIndex;
                    return (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setGroupIndex(gIdx);
                          setPhotoIndex(0);
                        }}
                        className={`shrink-0 inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                          isCurrent
                            ? "bg-[#D4AF37] text-[#0B1F16] border-[#D4AF37] shadow-sm"
                            : "bg-black/55 text-white/85 border-white/20 hover:bg-black/75"
                        }`}
                      >
                        <img
                          src={grp.fotos[0]}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="w-4 h-4 rounded-full object-cover"
                        />
                        <span className="max-w-[110px] truncate">
                          {grp.negocioNombre}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Controles superiores limpios en esquina derecha: audio (en video) y botón cerrar ✕ */}
            <div className="absolute top-4 right-3.5 z-30 flex items-center justify-end gap-2">
              {isCurrentVideo && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const nextMuted = !isMuted;
                    videoReadyForVolumeUnmuteRef.current = false;
                    if (videoRef.current) {
                      videoRef.current.muted = nextMuted;
                      if (!nextMuted && videoRef.current.volume === 0) {
                        try {
                          videoRef.current.volume = 0.8;
                        } catch {
                          // Ignorar
                        }
                      }
                    }
                    setIsMuted(nextMuted);
                    window.setTimeout(() => {
                      videoReadyForVolumeUnmuteRef.current = true;
                    }, 200);
                  }}
                  aria-label={isMuted ? "Activar sonido" : "Silenciar video"}
                  title={isMuted ? "Activar sonido" : "Silenciar"}
                  className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center text-sm cursor-pointer transition-colors"
                >
                  {isMuted ? "🔇" : "🔊"}
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  finalizarYCerrar();
                }}
                aria-label="Cerrar historias"
                className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 border border-white/20 text-white flex items-center justify-center text-sm font-bold cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Lámina actual: <video> bajo demanda (0 KB en portada) o <img> */}
            <div className="relative flex-1 min-h-0 w-full h-full flex items-center justify-center bg-black">
              {isCurrentVideo ? (
                <video
                  key={currentSlide}
                  ref={videoRef}
                  src={currentSlide}
                  autoPlay
                  muted={isMuted}
                  playsInline
                  preload="auto"
                  onCanPlay={(e) => {
                    if (!isPaused) {
                      e.currentTarget.play().catch(() => {});
                    }
                  }}
                  onVolumeChange={(e) => {
                    const videoEl = e.currentTarget;
                    if (
                      videoReadyForVolumeUnmuteRef.current &&
                      videoEl.muted &&
                      videoEl.volume > 0
                    ) {
                      videoEl.muted = false;
                      setIsMuted(false);
                    } else if (!videoEl.muted && isMuted) {
                      setIsMuted(false);
                    }
                  }}
                  onTimeUpdate={handleVideoTimeUpdate}
                  onEnded={avanzarOSalir}
                  className="absolute inset-0 w-full h-full object-contain bg-black opacity-100 z-10 select-none pointer-events-none"
                />
              ) : (
                <img
                  key={currentSlide}
                  src={currentSlide}
                  alt={`${activeGroup?.negocioNombre || "PaDónde"} — foto ${photoIndex + 1} de ${activePhotos.length}`}
                  className="absolute inset-0 w-full h-full object-contain bg-black opacity-100 z-10 select-none pointer-events-none"
                  draggable={false}
                />
              )}

              {/* Zonas táctiles izquierda (1/3 retroceder) y derecha (2/3 avanzar) + deslizar o mantener presionado */}
              <div className="absolute inset-0 z-20 flex bg-transparent">
                <div
                  className="w-1/3 h-full cursor-pointer"
                  onPointerDown={handlePointerDown}
                  onPointerUp={(e) => handlePointerUp(e, "left")}
                  onPointerCancel={() => setIsPaused(false)}
                />
                <div
                  className="w-2/3 h-full cursor-pointer"
                  onPointerDown={handlePointerDown}
                  onPointerUp={(e) => handlePointerUp(e, "right")}
                  onPointerCancel={() => setIsPaused(false)}
                />
              </div>

              {/* Galería interna de miniaturas de ESTA ficha */}
              {activePhotos.length > 1 && (
                <div className="absolute bottom-[164px] left-3.5 right-3.5 z-30 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                  {activePhotos.map((fotoUrl, pIdx) => (
                    <button
                      key={`${activeGroup?.id}-${pIdx}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPhotoIndex(pIdx);
                        if (!isAdminRoute && activeGroup && pIdx !== photoIndex) {
                          trackEvent("story_gallery_photo_tap", {
                            aliado_nombre: activeGroup.negocioNombre,
                            evento_id: activeGroup.id,
                            foto_index: pIdx + 1,
                            total_fotos: activePhotos.length,
                            region_destino: regionActiva,
                            locale,
                          });
                        }
                      }}
                      aria-label={`Ver foto ${pIdx + 1}`}
                      className={`shrink-0 w-11 h-11 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                        pIdx === photoIndex
                          ? "border-[#D4AF37] scale-105 shadow-md"
                          : "border-white/30 opacity-65 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={fotoUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Tarjeta editorial clickeable del comercio destacado + botón Ver ficha */}
              {activeGroup?.href && (
                <Link
                  href={activeGroup.href}
                  onClick={(e) => {
                    e.stopPropagation();
                    trackEvent("click_historia_destacada", {
                      aliado_nombre: activeGroup.negocioNombre || "Destacado",
                      evento_id: activeGroup.id || "n/a",
                      region_destino: regionActiva,
                      locale,
                    });
                    finalizarYCerrar();
                  }}
                  className="absolute bottom-[84px] left-3.5 right-3.5 z-30 rounded-2xl bg-[#0B1F16]/90 backdrop-blur-md border border-[#D4AF37]/50 px-3.5 py-2.5 shadow-xl flex items-center justify-between gap-3 hover:border-[#D4AF37] active:scale-[0.99] transition-all no-underline"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                      <span>★</span>
                      <span className="truncate">
                        {activeGroup.categoriaLabel || "Destacado"} · {photoIndex + 1}/{activePhotos.length}
                      </span>
                    </div>
                    <p className="font-serif text-sm font-bold text-[#FAF7F2] truncate mt-0.5">
                      {activeGroup.negocioNombre}
                    </p>
                    <p className="text-[11px] text-[#FAF7F2]/80 truncate">
                      {activeGroup.titulo}
                    </p>
                  </div>

                  <span className="shrink-0 px-3 py-2 rounded-xl bg-[#D4AF37] text-[#0B1F16] text-xs font-bold shadow-sm">
                    {locale === "en"
                      ? "View →"
                      : locale === "fr"
                      ? "Voir →"
                      : locale === "de"
                      ? "Ansehen →"
                      : "Ver ficha →"}
                  </span>
                </Link>
              )}

              {/* Dial Orbital de Brújula en SVG vectorial puro (52x52px) en la base del visor */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (groupIndex < storyGroups.length - 1) {
                    setGroupIndex((g) => g + 1);
                    setPhotoIndex(0);
                  } else {
                    finalizarYCerrar();
                  }
                }}
                aria-label={`Historia ${groupIndex + 1} de ${storyGroups.length}. Toca para ir al siguiente comercio`}
                title={`Comercio ${groupIndex + 1} de ${storyGroups.length} • Toca para girar al siguiente`}
                className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 w-[52px] h-[52px] rounded-full bg-black/45 backdrop-blur-md border border-white/20 flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-transform shadow-lg focus:outline-none"
              >
                <svg
                  viewBox="0 0 52 52"
                  className="w-full h-full overflow-visible"
                  aria-hidden="true"
                >
                  {/* Aro orbital fino */}
                  <circle
                    cx="26"
                    cy="26"
                    r="19"
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="1"
                  />

                  {/* Letras cardinales sutiles N · E · S · W en el aro interior */}
                  <text
                    x="26"
                    y="12.5"
                    textAnchor="middle"
                    fill="rgba(212,175,55,0.75)"
                    fontSize="5.2"
                    fontWeight="700"
                  >
                    N
                  </text>
                  <text
                    x="39.5"
                    y="27.8"
                    textAnchor="middle"
                    fill="rgba(255,255,255,0.45)"
                    fontSize="4.8"
                    fontWeight="600"
                  >
                    E
                  </text>
                  <text
                    x="26"
                    y="42.5"
                    textAnchor="middle"
                    fill="rgba(255,255,255,0.45)"
                    fontSize="4.8"
                    fontWeight="600"
                  >
                    S
                  </text>
                  <text
                    x="12.5"
                    y="27.8"
                    textAnchor="middle"
                    fill="rgba(255,255,255,0.45)"
                    fontSize="4.8"
                    fontWeight="600"
                  >
                    W
                  </text>

                  {/* Nodos orbitales en el perímetro por cada comercio/historia */}
                  {storyGroups.map((_, idx) => {
                    const angleDeg = (idx * 360) / Math.max(1, storyGroups.length);
                    const angleRad = ((angleDeg - 90) * Math.PI) / 180;
                    const cx = 26 + 19 * Math.cos(angleRad);
                    const cy = 26 + 19 * Math.sin(angleRad);
                    const isActive = idx === groupIndex;
                    const isPast = idx < groupIndex;

                    return (
                      <g key={idx}>
                        {isActive && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r="4.2"
                            fill="rgba(212,175,55,0.28)"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isActive ? "2.4" : "1.6"}
                          fill={
                            isActive
                              ? "#D4AF37"
                              : isPast
                              ? "rgba(255,255,255,0.85)"
                              : "rgba(255,255,255,0.35)"
                          }
                        />
                      </g>
                    );
                  })}

                  {/* Aguja de brújula dorada con rotación suave hacia el comercio activo */}
                  <g
                    className="transition-transform duration-500 ease-out"
                    style={{
                      transform: `rotate(${
                        (groupIndex * 360) / Math.max(1, storyGroups.length)
                      }deg)`,
                      transformOrigin: "26px 26px",
                    }}
                  >
                    {/* Punta norte dorada */}
                    <polygon
                      points="26,13 28.4,26 26,24.2 23.6,26"
                      fill="#D4AF37"
                    />
                    {/* Contrapeso sur translúcido */}
                    <polygon
                      points="26,37 28,26 26,27.5 24,26"
                      fill="rgba(255,255,255,0.35)"
                    />
                    {/* Eje central */}
                    <circle
                      cx="26"
                      cy="26"
                      r="2"
                      fill="#D4AF37"
                      stroke="rgba(0,0,0,0.65)"
                      strokeWidth="0.8"
                    />
                  </g>
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
