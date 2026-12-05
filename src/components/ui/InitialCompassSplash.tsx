"use client";

import { useEffect, useState } from "react";
import { CompassSolVisual } from "./BrujulaLoader";

export function InitialCompassSplash() {
  const [visible, setVisible] = useState(true);
  const [shouldRender, setShouldRender] = useState(true);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const rafId = requestAnimationFrame(() => {
      setVisible(false);
      timeoutId = setTimeout(() => {
        setShouldRender(false);
      }, 300);
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  if (!shouldRender) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Cargando PaDónde"
      className={`fixed inset-0 z-[9999] bg-[#F4F1EA] flex items-center justify-center pointer-events-none select-none transition-opacity duration-300 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <CompassSolVisual />
    </div>
  );
}
