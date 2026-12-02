"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { trackWhatsAppClick } from "@/lib/analytics";
import { generarCodigoRefPaDonde } from "@/lib/whatsappHospedaje";

interface WhatsAppBookingButtonProps {
  href: string;
  label: string;
  icon?: string;
  eventoId: string;
  eventoTitulo: string;
  negocioNombre: string;
  negocioId?: string;
  precio?: number | null;
  tipoCategoria?: string;
  seccionOrigen?: string;
  zonaSlug?: string;
}

export function WhatsAppBookingButton({
  href,
  label,
  icon = "💬",
  eventoId,
  eventoTitulo,
  negocioNombre,
  negocioId,
  precio,
  tipoCategoria = "evento",
  seccionOrigen = "detalle_evento",
  zonaSlug,
}: WhatsAppBookingButtonProps) {
  const [codigoRef, setCodigoRef] = useState<string>("");

  useEffect(() => {
    setCodigoRef(generarCodigoRefPaDonde());
  }, []);

  const resolvedHref = useMemo(() => {
    if (!codigoRef) return href;
    try {
      const parsed = new URL(href);
      const currentText = parsed.searchParams.get("text");
      if (currentText !== null) {
        parsed.searchParams.set("text", `${currentText}\n\n📌 Ref: ${codigoRef}`);
      } else {
        parsed.searchParams.set("text", `Hola ${negocioNombre}, vengo desde PaDónde (Ref: ${codigoRef}).`);
      }
      return parsed.toString();
    } catch {
      return href;
    }
  }, [href, codigoRef, negocioNombre]);

  return (
    <a
      href={resolvedHref}
      target="_blank"
      rel="noopener noreferrer"
      className="flex-1 max-w-[260px]"
      onClick={() => {
        trackWhatsAppClick({
          aliado_nombre: negocioNombre || "Organizador",
          tipo_categoria: tipoCategoria,
          seccion_origen: seccionOrigen,
          region_destino: zonaSlug,
          eventoId,
          eventoTitulo,
          negocioNombre,
          negocioId,
          ubicacion: "detalle",
          precio,
          detalles: codigoRef ? { codigoRef } : undefined,
        });
        setTimeout(() => setCodigoRef(generarCodigoRefPaDonde()), 300);
      }}
    >
      <Button
        size="lg"
        className="w-full shadow-md font-semibold text-xs sm:text-sm px-3 sm:px-5 py-2.5 sm:py-3 whitespace-nowrap"
      >
        <span>{icon}</span>
        <span className="truncate">{label}</span>
      </Button>
    </a>
  );
}

