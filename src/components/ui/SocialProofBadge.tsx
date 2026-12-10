"use client";

import { useEffect, useState } from "react";
import {
  calcularVisualizacionesServicio,
  formatServiceViewsCopy,
  getSocialProofBadge,
  type SocialProofBadgeInput,
  type SocialProofBadgeResult,
} from "@/utils/socialProofTracker";

interface SocialProofBadgeProps extends Omit<SocialProofBadgeInput, "now"> {
  serviceId?: string;
  destacado?: boolean;
  className?: string;
}

/**
 * Badge de prueba social real y vigencia temporal.
 * Para servicios esenciales usa la escala calibrada conservadora [1-2] / [1-3].
 * Se evalúa en el cliente tras montar para evitar discrepancias de hidratación SSR.
 */
export function SocialProofBadge({
  locale,
  realInteractions,
  tipo,
  categoria,
  categorias,
  esRecurrente,
  fechaInicio,
  fechaFin,
  createdAt,
  serviceId,
  destacado = false,
  className,
}: SocialProofBadgeProps) {
  const [badge, setBadge] = useState<SocialProofBadgeResult | null>(null);
  const [serviceViewsLabel, setServiceViewsLabel] = useState<string | null>(null);

  useEffect(() => {
    const tipoNorm = (tipo || "").toLowerCase().trim();
    if (tipoNorm === "servicio" || tipoNorm === "servicio_esencial") {
      const views = calcularVisualizacionesServicio(serviceId || "servicio", Boolean(destacado));
      setServiceViewsLabel(formatServiceViewsCopy(locale, views));
      setBadge(null);
      return;
    }

    setServiceViewsLabel(null);
    setBadge(
      getSocialProofBadge({
        locale,
        realInteractions,
        tipo,
        categoria,
        categorias,
        esRecurrente,
        fechaInicio,
        fechaFin,
        createdAt,
      })
    );
  }, [
    locale,
    realInteractions,
    tipo,
    categoria,
    categorias,
    esRecurrente,
    fechaInicio,
    fechaFin,
    createdAt,
    serviceId,
    destacado,
  ]);

  if (serviceViewsLabel) {
    return (
      <p
        className={
          className ||
          "text-[11px] sm:text-xs text-stone/85 font-sans flex items-center gap-1.5"
        }
        aria-live="polite"
      >
        <span className="text-xs">👁️</span>
        <span>{serviceViewsLabel}</span>
      </p>
    );
  }

  if (!badge) return null;

  return (
    <p
      className={
        className ||
        "text-[11px] sm:text-xs text-stone/85 font-sans flex items-center gap-1.5"
      }
      aria-live="polite"
    >
      <span>{badge.label}</span>
    </p>
  );
}
