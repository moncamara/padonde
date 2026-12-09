"use client";

import { useEffect, useState } from "react";
import {
  getSocialProofBadge,
  type SocialProofBadgeInput,
  type SocialProofBadgeResult,
} from "@/utils/socialProofTracker";

interface SocialProofBadgeProps extends Omit<SocialProofBadgeInput, "now"> {
  className?: string;
}

/**
 * Badge de prueba social real y vigencia temporal.
 * Se evalúa en el cliente tras montar para evitar discrepancias de hidratación SSR
 * y devuelve null cuando no aplica (sin dejar contenedores vacíos en el DOM).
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
  className,
}: SocialProofBadgeProps) {
  const [badge, setBadge] = useState<SocialProofBadgeResult | null>(null);

  useEffect(() => {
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
  ]);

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
