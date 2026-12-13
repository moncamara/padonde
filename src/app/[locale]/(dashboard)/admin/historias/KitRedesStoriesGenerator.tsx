"use client";

import { useEffect, useMemo, useState } from "react";
import {
  eventoCoincideConFiltroTiempo,
  extraerRecurrencia,
  formatPrecio,
  getFechaYMDColombia,
  getFechaYMDDesdeISO,
} from "@/lib/utils";

function esEventoPuntual(ev: KitRedesEvento): boolean {
  const rec = extraerRecurrencia(
    ev.descripcion,
    ev.metadata_hospedaje,
    ev.dias_recurrentes || undefined
  );
  const esRecurrente = Boolean(
    ev.es_recurrente ??
      (rec.esRecurrente || ev.metadata_hospedaje?.horario?.es_recurrente)
  );
  return !esRecurrente;
}

function formatearHoraColombia(iso: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Bogota",
      hour: "numeric",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date(iso));
    const h24 = Number(parts.find((p) => p.type === "hour")?.value || 0) % 24;
    const min = parts.find((p) => p.type === "minute")?.value || "00";
    const ampm = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 || 12;
    return `${h12}:${min} ${ampm}`;
  } catch {
    return "";
  }
}
import { normalizarTextoBusqueda } from "@/lib/utils/text";
import { buildZipBlob } from "@/lib/utils/zipBuilder";

export interface KitRedesEvento {
  id: string;
  slug: string | null;
  titulo: string;
  descripcion: string | null;
  tipo: string;
  categorias: string[] | null;
  precio: number;
  precio_moneda: string | null;
  fecha_inicio: string;
  fecha_fin: string | null;
  imagen_url: string | null;
  destacado: boolean;
  es_recurrente: boolean | null;
  dias_recurrentes: number[] | null;
  metadata_hospedaje: Record<string, any> | null;
  negocio: {
    id: string;
    nombre: string;
  } | null;
  zona: {
    slug: string;
    nombre: string;
  } | null;
}

type PlantillaId = "editorial_crema" | "noche_rumba" | "full_foto";
type FiltroDia = "hoy" | "manana" | "fin_de_semana" | "todos";

export interface StoryLayoutOptions {
  mostrarZona: boolean;
  mostrarHora: boolean;
  mostrarCategoria: boolean;
  mostrarTitulo: boolean;
  mostrarPrecio: boolean;
  mostrarMarcaUrl: boolean;
  posicionTexto: "abajo" | "arriba" | "solo_flyer";
  posicionBadges: "arriba" | "abajo";
  alineacion: "izquierda" | "centro";
}

const DEFAULT_LAYOUT: StoryLayoutOptions = {
  mostrarZona: true,
  mostrarHora: true,
  mostrarCategoria: true,
  mostrarTitulo: true,
  mostrarPrecio: true,
  mostrarMarcaUrl: true,
  posicionTexto: "abajo",
  posicionBadges: "arriba",
  alineacion: "izquierda",
};

interface GeneratedSlide {
  id: string;
  filename: string;
  label: string;
  dataUrl: string;
  bytes: Uint8Array;
  eventUrl?: string;
}

interface KitRedesStoriesGeneratorProps {
  eventos: KitRedesEvento[];
}

const WIDTH = 1080;
const HEIGHT = 1920;

const CATEGORIA_LABELS: Record<string, string> = {
  rumba: "🎶 Música & Rumba",
  comida: "🍽️ Gastronomía",
  bienestar: "🧘 Bienestar",
  tours: "🌿 Tours & Naturaleza",
  arte_cultura: "🎨 Arte & Cultura",
  artesanias: "🧵 Artesanías",
  hospedaje: "🏡 Hospedaje",
};

function getThemePalette(plantilla: PlantillaId) {
  if (plantilla === "noche_rumba") {
    return {
      bg: "#0F1B15",
      bgCard: "#172820",
      fg: "#FBF9F5",
      muted: "#C4CFC8",
      accent: "#D9AE5F",
      pillBg: "rgba(217, 174, 95, 0.18)",
      pillBorder: "rgba(217, 174, 95, 0.55)",
      pillText: "#F5D99B",
    };
  }
  if (plantilla === "full_foto") {
    return {
      bg: "#12211A",
      bgCard: "rgba(18, 33, 26, 0.72)",
      fg: "#FFFFFF",
      muted: "#E5ECE8",
      accent: "#E3B866",
      pillBg: "rgba(27, 56, 43, 0.85)",
      pillBorder: "rgba(227, 184, 102, 0.7)",
      pillText: "#F8E3B4",
    };
  }
  return {
    bg: "#FBF9F5",
    bgCard: "#FFFFFF",
    fg: "#1B382B",
    muted: "#57685F",
    accent: "#B8893A",
    pillBg: "#EEF3EF",
    pillBorder: "#C5D4CA",
    pillText: "#1B382B",
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.length > 0) {
    const lastIdx = lines.length - 1;
    let last = lines[lastIdx];
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 3) {
      last = last.slice(0, -1);
    }
    if (text.length > lines.join(" ").length) {
      lines[lastIdx] = `${last.trim()}…`;
    }
  }
  return lines;
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function loadImageSafely(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 8000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function canvasToBytesAndUrl(canvas: HTMLCanvasElement): Promise<{
  dataUrl: string;
  bytes: Uint8Array;
}> {
  return new Promise((resolve, reject) => {
    const dataUrl = canvas.toDataURL("image/png");
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("No se pudo generar la imagen PNG."));
        return;
      }
      blob.arrayBuffer().then((buf) => {
        resolve({ dataUrl, bytes: new Uint8Array(buf) });
      });
    }, "image/png");
  });
}

function slugifyFilename(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 42);
}

function getEtiquetaFechaDia(filtroDia: FiltroDia): string {
  const now = new Date();
  if (filtroDia === "manana") {
    now.setDate(now.getDate() + 1);
  }
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
}

async function renderCoverSlide(
  eventos: KitRedesEvento[],
  zonaLabel: string,
  filtroDia: FiltroDia,
  plantilla: PlantillaId
): Promise<GeneratedSlide> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const p = getThemePalette(plantilla);

  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (plantilla === "full_foto") {
    const heroImg = await loadImageSafely(
      eventos.find((e) => e.imagen_url)?.imagen_url || null
    );
    if (heroImg) {
      drawImageCover(ctx, heroImg, 0, 0, WIDTH, HEIGHT);
      const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      grad.addColorStop(0, "rgba(15, 27, 21, 0.85)");
      grad.addColorStop(0.45, "rgba(15, 27, 21, 0.72)");
      grad.addColorStop(1, "rgba(15, 27, 21, 0.94)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }

  // Marco decorativo sutil
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 44, 44, WIDTH - 88, HEIGHT - 88, 42);
  ctx.stroke();

  // Header Badge
  ctx.fillStyle = p.pillBg;
  drawRoundedRect(ctx, 90, 110, 470, 64, 32);
  ctx.fill();
  ctx.strokeStyle = p.pillBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = p.pillText;
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.fillText(`🌿 PADÓNDE · ${zonaLabel.toUpperCase()}`, 122, 152);

  // Título Principal
  const subLabel =
    filtroDia === "hoy"
      ? "AGENDA DE HOY"
      : filtroDia === "manana"
      ? "AGENDA DE MAÑANA"
      : filtroDia === "fin_de_semana"
      ? "FIN DE SEMANA"
      : "PLANES RECOMENDADOS";

  ctx.fillStyle = p.accent;
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.fillText(subLabel, 90, 250);

  ctx.fillStyle = p.fg;
  ctx.font = "700 78px Georgia, serif";
  const headline =
    zonaLabel === "Todas las zonas"
      ? "¿PaDónde vamos hoy?"
      : `¿PaDónde vamos en ${zonaLabel}?`;
  const titleLines = wrapText(ctx, headline, WIDTH - 180, 2);
  let y = 345;
  for (const line of titleLines) {
    ctx.fillText(line, 90, y);
    y += 90;
  }

  const fechaTexto = getEtiquetaFechaDia(filtroDia);
  ctx.fillStyle = p.muted;
  ctx.font = "500 34px system-ui, -apple-system, sans-serif";
  ctx.fillText(fechaTexto.charAt(0).toUpperCase() + fechaTexto.slice(1), 90, y + 12);

  // Lista de hasta 6 planes
  let listY = y + 86;
  const maxItems = eventos.slice(0, 6);
  for (let i = 0; i < maxItems.length; i++) {
    const ev = maxItems[i];
    ctx.fillStyle =
      plantilla === "editorial_crema"
        ? "#FFFFFF"
        : plantilla === "noche_rumba"
        ? "#182921"
        : "rgba(18, 33, 26, 0.78)";
    drawRoundedRect(ctx, 86, listY, WIDTH - 172, 168, 28);
    ctx.fill();
    ctx.strokeStyle =
      plantilla === "editorial_crema" ? "#E5DDD0" : "rgba(217, 174, 95, 0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Número
    ctx.fillStyle = p.accent;
    ctx.font = "700 38px Georgia, serif";
    ctx.fillText(`0${i + 1}`, 120, listY + 68);

    // Título del evento
    ctx.fillStyle = p.fg;
    ctx.font = "700 33px system-ui, -apple-system, sans-serif";
    const evTitleLines = wrapText(ctx, ev.titulo, WIDTH - 320, 2);
    ctx.fillText(evTitleLines[0] || ev.titulo, 200, listY + 58);
    if (evTitleLines[1]) {
      ctx.fillText(evTitleLines[1], 200, listY + 98);
    }

    // Sub-meta (lugar + hora)
    const hora = formatearHoraColombia(ev.fecha_inicio);
    const lugar = ev.negocio?.nombre || ev.zona?.nombre || "PaDónde";
    ctx.fillStyle = p.muted;
    ctx.font = "500 25px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `📍 ${lugar.slice(0, 34)}  •  🕒 ${hora}`,
      200,
      listY + (evTitleLines[1] ? 140 : 114)
    );

    listY += 186;
  }

  // Footer
  ctx.fillStyle = p.fg;
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.fillText("Desliza para ver cada plan ➔", 90, HEIGHT - 150);
  ctx.fillStyle = p.accent;
  ctx.font = "700 30px Georgia, serif";
  ctx.fillText("padonde.lat", WIDTH - 265, HEIGHT - 150);

  const { dataUrl, bytes } = await canvasToBytesAndUrl(canvas);
  return {
    id: "cover",
    filename: `01-portada-${slugifyFilename(zonaLabel)}.png`,
    label: "01 · Portada Agenda",
    dataUrl,
    bytes,
  };
}

async function renderEventSlide(
  ev: KitRedesEvento,
  index: number,
  plantilla: PlantillaId,
  layout: StoryLayoutOptions = DEFAULT_LAYOUT
): Promise<GeneratedSlide> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const p = getThemePalette(plantilla);

  const img = await loadImageSafely(ev.imagen_url);
  const catRaw = (ev.categorias?.[0] || ev.tipo || "tours").toLowerCase();
  const catLabel = CATEGORIA_LABELS[catRaw] || "✨ Plan PaDónde";
  const zonaText = ev.zona?.nombre || "Sierra Nevada";
  const lugarText = ev.negocio?.nombre || zonaText;
  const horaText = formatearHoraColombia(ev.fecha_inicio);
  const precioText =
    ev.precio > 0
      ? formatPrecio(ev.precio, ev.precio_moneda === "USD" ? "USD" : "COP")
      : "Entrada libre / Consultar";

  if (plantilla === "full_foto") {
    ctx.fillStyle = "#111C16";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Fondo ambiental difuminado con la misma imagen (estilo Instagram Stories)
    if (img) {
      ctx.save();
      ctx.filter = "blur(48px) brightness(0.68) saturate(1.18)";
      drawImageCover(ctx, img, -60, -60, WIDTH + 120, HEIGHT + 120);
      ctx.restore();
    }

    const topGrad = ctx.createLinearGradient(0, 0, 0, 420);
    topGrad.addColorStop(0, "rgba(10, 18, 14, 0.78)");
    topGrad.addColorStop(1, "rgba(10, 18, 14, 0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, WIDTH, 420);

    const botGrad = ctx.createLinearGradient(0, HEIGHT - 580, 0, HEIGHT);
    botGrad.addColorStop(0, "rgba(10, 18, 14, 0)");
    botGrad.addColorStop(0.45, "rgba(10, 18, 14, 0.78)");
    botGrad.addColorStop(1, "rgba(10, 18, 14, 0.94)");
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, HEIGHT - 580, WIDTH, 580);

    const isCentered = layout.alineacion === "centro";
    const textX = isCentered ? WIDTH / 2 : 72;

    // 1. Badges de Zona y Hora (arriba o abajo según configuración)
    const badgesY = layout.posicionBadges === "arriba" ? 86 : HEIGHT - 150;
    if (layout.mostrarZona) {
      const zonaLabelTxt = `🌿 PaDónde · ${zonaText}`;
      ctx.font = "700 24px system-ui, -apple-system, sans-serif";
      const zWidth = Math.min(460, Math.max(260, ctx.measureText(zonaLabelTxt).width + 64));
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      drawRoundedRect(ctx, 68, badgesY, zWidth, 56, 28);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(zonaLabelTxt, 100, badgesY + 36);
    }

    if (layout.mostrarHora) {
      const horaLabelTxt = `🕒 ${horaText}`;
      ctx.font = "700 24px system-ui, -apple-system, sans-serif";
      const hWidth = Math.max(190, ctx.measureText(horaLabelTxt).width + 60);
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      drawRoundedRect(ctx, WIDTH - 68 - hWidth, badgesY, hWidth, 56, 28);
      ctx.fill();
      ctx.fillStyle = "#F5D99B";
      ctx.fillText(horaLabelTxt, WIDTH - 68 - hWidth + 30, badgesY + 36);
    }

    // 2. Flyer / Foto principal sin recortar, adaptando área según posición de texto
    const textoEnArriba = layout.posicionTexto === "arriba";
    const soloFlyer = layout.posicionTexto === "solo_flyer";

    let centerAreaY = 180;
    let maxH = 1140;
    if (soloFlyer) {
      centerAreaY = layout.posicionBadges === "arriba" ? 175 : 100;
      maxH = 1520;
    } else if (textoEnArriba) {
      centerAreaY = layout.posicionBadges === "arriba" ? 450 : 380;
      maxH = 1120;
    } else {
      centerAreaY = layout.posicionBadges === "arriba" ? 185 : 105;
      maxH = 1140;
    }

    if (img) {
      const maxW = WIDTH - 128; // 952px
      const ratio = Math.min(maxW / img.width, maxH / img.height);
      const drawW = Math.round(img.width * ratio);
      const drawH = Math.round(img.height * ratio);
      const drawX = Math.round((WIDTH - drawW) / 2);
      const drawY = Math.round(centerAreaY + (maxH - drawH) / 2);

      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = 44;
      ctx.shadowOffsetY = 18;
      drawRoundedRect(ctx, drawX, drawY, drawW, drawH, 34);
      ctx.fillStyle = "#000000";
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawRoundedRect(ctx, drawX, drawY, drawW, drawH, 34);
      ctx.clip();
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();
    }

    // 3. Bloque de Texto (Arriba o Abajo)
    if (!soloFlyer) {
      ctx.textAlign = isCentered ? "center" : "left";
      const baseTextY = textoEnArriba
        ? layout.posicionBadges === "arriba"
          ? 200
          : 120
        : layout.posicionBadges === "abajo"
        ? HEIGHT - 455
        : HEIGHT - 395;

      let cursorY = baseTextY;
      if (layout.mostrarCategoria) {
        ctx.fillStyle = "#E8C476";
        ctx.font = "700 26px system-ui, -apple-system, sans-serif";
        ctx.fillText(`${catLabel}   ·   📍 ${lugarText}`, textX, cursorY);
        cursorY += 66;
      }

      if (layout.mostrarTitulo) {
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "700 54px Georgia, serif";
        const lines = wrapText(ctx, ev.titulo, WIDTH - 144, 3);
        for (const l of lines) {
          ctx.fillText(l, textX, cursorY);
          cursorY += 64;
        }
      }
      ctx.textAlign = "left";
    }

    // 4. Pie (Precio + padonde.lat)
    const footerY = layout.posicionBadges === "abajo" ? HEIGHT - 205 : HEIGHT - 96;
    if (layout.mostrarPrecio && !soloFlyer) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
      ctx.font = "600 26px system-ui, -apple-system, sans-serif";
      ctx.fillText(`💰 ${precioText}`, 72, footerY);
    }

    if (layout.mostrarMarcaUrl) {
      ctx.fillStyle = "#E8C476";
      ctx.font = "700 28px Georgia, serif";
      ctx.fillText("padonde.lat", WIDTH - 235, footerY);
    }
  } else {
    // Editorial Crema o Noche Rumba (sin bordes ni líneas duras)
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Header
    ctx.fillStyle = p.fg;
    ctx.font = "700 34px Georgia, serif";
    ctx.fillText("🌿 PaDónde", 88, 128);

    ctx.fillStyle = p.pillBg;
    drawRoundedRect(ctx, WIDTH - 360, 84, 272, 56, 28);
    ctx.fill();
    ctx.fillStyle = p.pillText;
    ctx.font = "700 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(`📍 ${zonaText.toUpperCase()}`, WIDTH - 328, 120);

    // Photo Card con sombra suave (sin borde)
    const photoX = 80;
    const photoY = 180;
    const photoW = WIDTH - 160;
    const photoH = 920;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.14)";
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 14;
    drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 38);
    ctx.fillStyle = p.bgCard;
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 38);
    ctx.clip();
    if (img) {
      drawImageCover(ctx, img, photoX, photoY, photoW, photoH);
    } else {
      const grad = ctx.createLinearGradient(photoX, photoY, photoX + photoW, photoY + photoH);
      grad.addColorStop(0, "#1B382B");
      grad.addColorStop(1, "#355C48");
      ctx.fillStyle = grad;
      ctx.fillRect(photoX, photoY, photoW, photoH);
      ctx.fillStyle = "#FBF9F5";
      ctx.font = "700 54px Georgia, serif";
      ctx.fillText("PaDónde", photoX + 340, photoY + 450);
    }
    ctx.restore();

    // Category badge over photo bottom
    ctx.fillStyle = "rgba(20, 35, 28, 0.82)";
    drawRoundedRect(ctx, photoX + 28, photoY + photoH - 82, 360, 54, 27);
    ctx.fill();
    ctx.fillStyle = "#FBF9F5";
    ctx.font = "700 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(catLabel, photoX + 54, photoY + photoH - 46);

    // Event Title
    ctx.fillStyle = p.fg;
    ctx.font = "700 56px Georgia, serif";
    const lines = wrapText(ctx, ev.titulo, WIDTH - 170, 3);
    let ty = 1190;
    for (const l of lines) {
      ctx.fillText(l, 88, ty);
      ty += 68;
    }

    // Description snippet
    if (ev.descripcion) {
      ctx.fillStyle = p.muted;
      ctx.font = "400 28px system-ui, -apple-system, sans-serif";
      const descClean = ev.descripcion.replace(/\s+/g, " ").trim();
      const descLines = wrapText(ctx, descClean, WIDTH - 176, 2);
      let dy = ty + 14;
      for (const dl of descLines) {
        ctx.fillText(dl, 88, dy);
        dy += 38;
      }
    }

    // Bottom Info Card (sombra sutil, cero líneas de borde)
    const boxY = HEIGHT - 330;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.07)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = p.bgCard;
    drawRoundedRect(ctx, 84, boxY, WIDTH - 168, 160, 28);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = p.fg;
    ctx.font = "700 32px system-ui, -apple-system, sans-serif";
    ctx.fillText(`🏡 ${lugarText}`, 120, boxY + 62);

    ctx.fillStyle = p.accent;
    ctx.font = "700 29px system-ui, -apple-system, sans-serif";
    ctx.fillText(`🕒 ${horaText}   •   💰 ${precioText}`, 120, boxY + 116);

    // Footer
    ctx.fillStyle = p.muted;
    ctx.font = "600 26px system-ui, -apple-system, sans-serif";
    ctx.fillText("Más info, mapa y WhatsApp directo en:", 88, HEIGHT - 100);
    ctx.fillStyle = p.fg;
    ctx.font = "700 30px Georgia, serif";
    ctx.fillText("padonde.lat", WIDTH - 260, HEIGHT - 100);
  }

  const { dataUrl, bytes } = await canvasToBytesAndUrl(canvas);
  const num = String(index).padStart(2, "0");
  const eventUrl = `https://padonde.lat/es/${ev.zona?.slug || "minca"}/${ev.slug || ev.id}`;
  return {
    id: ev.id,
    filename: `${num}-${slugifyFilename(ev.titulo)}.png`,
    label: `${num} · ${ev.titulo.slice(0, 26)}`,
    dataUrl,
    bytes,
    eventUrl,
  };
}

async function renderClosingSlide(
  zonaLabel: string,
  plantilla: PlantillaId
): Promise<GeneratedSlide> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const p = getThemePalette(plantilla);

  ctx.fillStyle = plantilla === "editorial_crema" ? "#1B382B" : p.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.strokeStyle = "#C5A059";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 52, 52, WIDTH - 104, HEIGHT - 104, 46);
  ctx.stroke();

  ctx.fillStyle = "#C5A059";
  ctx.font = "700 34px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("TU GUÍA VIVA DE LA SIERRA NEVADA", WIDTH / 2, 540);

  ctx.fillStyle = "#FBF9F5";
  ctx.font = "700 84px Georgia, serif";
  ctx.fillText("¿Planes para hoy?", WIDTH / 2, 680);

  ctx.fillStyle = "#D4E0D8";
  ctx.font = "400 38px system-ui, -apple-system, sans-serif";
  ctx.fillText("Cartelera diaria, menús digitales,", WIDTH / 2, 790);
  ctx.fillText("hospedajes y contacto directo", WIDTH / 2, 845);
  ctx.fillText("sin intermediarios.", WIDTH / 2, 900);

  // CTA Pill
  ctx.fillStyle = "#C5A059";
  drawRoundedRect(ctx, 210, 1020, WIDTH - 420, 120, 60);
  ctx.fill();

  ctx.fillStyle = "#162C22";
  ctx.font = "700 46px Georgia, serif";
  ctx.fillText("www.padonde.lat", WIDTH / 2, 1096);

  ctx.fillStyle = "#C5A059";
  ctx.font = "600 30px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    zonaLabel === "Todas las zonas"
      ? "Minca · Mendihuaca · Tayrona"
      : `Explora ${zonaLabel} en 4 idiomas (ES · EN · FR · DE)`,
    WIDTH / 2,
    1240
  );
  ctx.textAlign = "left";

  const { dataUrl, bytes } = await canvasToBytesAndUrl(canvas);
  return {
    id: "closing",
    filename: `99-cierre-padonde.png`,
    label: "Cierre · padonde.lat",
    dataUrl,
    bytes,
  };
}

export function KitRedesStoriesGenerator({ eventos }: KitRedesStoriesGeneratorProps) {
  const [zonaFiltro, setZonaFiltro] = useState<string>("todas");
  const [filtroDia, setFiltroDia] = useState<FiltroDia>("hoy");
  const [plantilla, setPlantilla] = useState<PlantillaId>("full_foto");
  const [incluirRecurrentes, setIncluirRecurrentes] = useState(false);
  const [incluirPortada, setIncluirPortada] = useState(false);
  const [incluirCierre, setIncluirCierre] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [slides, setSlides] = useState<GeneratedSlide[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedSlideId, setCopiedSlideId] = useState<string | null>(null);
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [layout, setLayout] = useState<StoryLayoutOptions>(DEFAULT_LAYOUT);
  const [busqueda, setBusqueda] = useState("");

  const zonasDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of eventos) {
      if (ev.zona?.slug && ev.zona?.nombre) {
        map.set(ev.zona.slug, ev.zona.nombre);
      }
    }
    return Array.from(map.entries()).map(([slug, nombre]) => ({ slug, nombre }));
  }, [eventos]);

  const eventosFiltrados = useMemo(() => {
    const refNow = new Date();
    if (filtroDia === "manana") {
      refNow.setDate(refNow.getDate() + 1);
    }
    const tiempoParam = filtroDia === "manana" ? "hoy" : filtroDia;

    return eventos
      .filter((ev) => {
        if (zonaFiltro !== "todas" && ev.zona?.slug !== zonaFiltro) return false;
        const esHospedaje =
          ev.tipo === "hospedaje" || Boolean(ev.categorias?.includes("hospedaje") && ev.tipo === "hospedaje");
        if (!incluirRecurrentes && (esHospedaje || !esEventoPuntual(ev))) return false;

        return eventoCoincideConFiltroTiempo(
          ev.fecha_inicio,
          tiempoParam,
          refNow,
          ev.fecha_fin,
          ev.descripcion,
          ev.tipo,
          ev.metadata_hospedaje,
          ev.dias_recurrentes || undefined,
          ev.es_recurrente ?? undefined
        );
      })
      .sort((a, b) => {
        const puntA = Number(esEventoPuntual(a));
        const puntB = Number(esEventoPuntual(b));
        if (puntA !== puntB) return puntB - puntA;
        return Number(b.destacado) - Number(a.destacado);
      });
  }, [eventos, zonaFiltro, filtroDia, incluirRecurrentes]);

  // Pre-marcar únicamente los eventos puntuales con fecha específica del día seleccionado
  useEffect(() => {
    const next: Record<string, boolean> = {};
    eventosFiltrados.forEach((ev) => {
      next[ev.id] = esEventoPuntual(ev);
    });
    setSelectedIds(next);
  }, [eventosFiltrados]);

  const eventosSeleccionados = useMemo(
    () => eventosFiltrados.filter((ev) => selectedIds[ev.id]),
    [eventosFiltrados, selectedIds]
  );

  const eventosVisibles = useMemo(() => {
    const q = normalizarTextoBusqueda(busqueda);
    if (!q) return eventosFiltrados;
    return eventosFiltrados.filter((ev) => {
      const t = normalizarTextoBusqueda(ev.titulo);
      const n = normalizarTextoBusqueda(ev.negocio?.nombre);
      const z = normalizarTextoBusqueda(ev.zona?.nombre);
      return t.includes(q) || n.includes(q) || z.includes(q);
    });
  }, [eventosFiltrados, busqueda]);

  const zonaLabel = useMemo(() => {
    if (zonaFiltro === "todas") return "Todas las zonas";
    return zonasDisponibles.find((z) => z.slug === zonaFiltro)?.nombre || zonaFiltro;
  }, [zonaFiltro, zonasDisponibles]);

  async function handleGenerarLaminas() {
    if (eventosSeleccionados.length === 0) return;
    setIsGenerating(true);
    try {
      const result: GeneratedSlide[] = [];
      if (incluirPortada) {
        result.push(
          await renderCoverSlide(eventosSeleccionados, zonaLabel, filtroDia, plantilla)
        );
      }
      for (let i = 0; i < eventosSeleccionados.length; i++) {
        const slideIdx = incluirPortada ? i + 2 : i + 1;
        result.push(await renderEventSlide(eventosSeleccionados[i], slideIdx, plantilla, layout));
      }
      if (incluirCierre) {
        result.push(await renderClosingSlide(zonaLabel, plantilla));
      }
      setSlides(result);
    } finally {
      setIsGenerating(false);
    }
  }

  function handleDescargarZip() {
    if (slides.length === 0) return;
    const zipBlob = buildZipBlob(
      slides.map((s) => ({
        name: s.filename,
        data: s.bytes,
      }))
    );
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement("a");
    const ymd = getFechaYMDColombia(new Date());
    a.href = url;
    a.download = `padonde-historias-${slugifyFilename(zonaLabel)}-${ymd}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleDescargarIndividual(slide: GeneratedSlide) {
    const a = document.createElement("a");
    a.href = slide.dataUrl;
    a.download = slide.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function handleCopiarLinkSlide(slide: GeneratedSlide) {
    if (!slide.eventUrl) return;
    await navigator.clipboard.writeText(slide.eventUrl);
    setCopiedSlideId(slide.id);
    window.setTimeout(() => setCopiedSlideId((cur) => (cur === slide.id ? null : cur)), 2000);
  }

  async function handleCopiarCaption() {
    const fechaTxt = getEtiquetaFechaDia(filtroDia);
    const header = `🌿 *¿PaDónde vamos en ${zonaLabel}?* (${fechaTxt})\n\n`;
    const body = eventosSeleccionados
      .map((ev) => {
        const hora = formatearHoraColombia(ev.fecha_inicio);
        const lugar = ev.negocio?.nombre || ev.zona?.nombre || "";
        const url = `https://padonde.lat/es/${ev.zona?.slug || "minca"}/${ev.slug || ev.id}`;
        return `• *${ev.titulo}*${lugar ? ` — ${lugar}` : ""} (${hora})\n  🔗 ${url}`;
      })
      .join("\n\n");
    const footer = `\n\n📲 Más planes, menús y reservas en:\nhttps://padonde.lat\n\n#PaDonde #Minca #Mendihuaca #SierraNevada #SantaMarta`;
    await navigator.clipboard.writeText(header + body + footer);
    setCopiedCaption(true);
    window.setTimeout(() => setCopiedCaption(false), 2500);
  }

  return (
    <div className="space-y-6">
      {/* Cabecera Institucional */}
      <div className="bg-white rounded-3xl p-6 border border-stone-light/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-2xl">📲</span>
            <h1 className="font-serif text-xl sm:text-2xl font-bold text-forest">
              Kit Diario para Redes
            </h1>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              1080 × 1920 px · 9:16
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone max-w-2xl">
            Genera al instante láminas listas para Historias de Instagram, Estados de WhatsApp o Reels usando los planes activos del día (100% en tu navegador, 0 consumo en Vercel).
          </p>
        </div>
        <div className="shrink-0 text-right">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cream border border-stone-light/80 text-xs font-semibold text-forest">
            🌿 {eventos.length} planes activos
          </span>
        </div>
      </div>

      {/* Panel de Filtros y Estilo */}
      <div className="bg-white rounded-3xl border border-stone-light/80 p-5 sm:p-6 shadow-xs space-y-6">
        {/* Zona + Agenda en píldoras */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-stone mb-2">
              1. Destino / Zona
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setZonaFiltro("todas")}
                className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  zonaFiltro === "todas"
                    ? "bg-forest text-cream border-forest shadow-xs"
                    : "bg-cream/60 text-forest border-stone-light/80 hover:bg-cream"
                }`}
              >
                🌍 Todas las zonas
              </button>
              {zonasDisponibles.map((z) => (
                <button
                  key={z.slug}
                  type="button"
                  onClick={() => setZonaFiltro(z.slug)}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    zonaFiltro === z.slug
                      ? "bg-forest text-cream border-forest shadow-xs"
                      : "bg-cream/60 text-forest border-stone-light/80 hover:bg-cream"
                  }`}
                >
                  {z.slug === "minca" ? "🌿" : z.slug === "mendihuaca" ? "🌊" : "🏝️"} {z.nombre}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-stone mb-2">
              2. Agenda del día
            </label>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "hoy", label: "🔥 Hoy" },
                  { id: "manana", label: "⏰ Mañana" },
                  { id: "fin_de_semana", label: "🎉 Fin de semana" },
                  { id: "todos", label: "📅 Todos vigentes" },
                ] as { id: FiltroDia; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFiltroDia(opt.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    filtroDia === opt.id
                      ? "bg-forest text-cream border-forest shadow-xs"
                      : "bg-cream/60 text-forest border-stone-light/80 hover:bg-cream"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Estilo Visual */}
        <div className="pt-2 border-t border-stone-light/60">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-stone mb-2.5">
            3. Estilo Visual de las Láminas
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                {
                  id: "full_foto" as PlantillaId,
                  title: "Inmersiva (Estilo IG)",
                  desc: "Fondo blur con el mismo flyer completo sin recortar",
                  swatches: ["#12211A", "#E3B866", "#FFFFFF"],
                },
                {
                  id: "editorial_crema" as PlantillaId,
                  title: "Editorial Crema",
                  desc: "Fresco, luminoso y limpio para planes de día",
                  swatches: ["#FBF9F5", "#1B382B", "#B8893A"],
                },
                {
                  id: "noche_rumba" as PlantillaId,
                  title: "Noche & Rumba",
                  desc: "Elegante fondo oscuro con acentos dorados",
                  swatches: ["#0F1B15", "#D9AE5F", "#FBF9F5"],
                },
              ]
            ).map((st) => {
              const active = plantilla === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setPlantilla(st.id)}
                  className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? "border-forest bg-forest/5 ring-1 ring-forest/20"
                      : "border-stone-light/80 bg-cream/40 hover:bg-cream/80"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-forest">{st.title}</span>
                    <div className="flex items-center -space-x-1">
                      {st.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="w-3.5 h-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-[11px] text-stone leading-snug">{st.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Personalización de Badges y Posición */}
        <div className="pt-3 border-t border-stone-light/60 space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-stone">
              4. Personalizar badges y posición (opcional)
            </label>
            <button
              type="button"
              onClick={() => setLayout(DEFAULT_LAYOUT)}
              className="text-[11px] font-semibold text-stone hover:text-forest underline cursor-pointer"
            >
              Restaurar por defecto
            </button>
          </div>

          {/* Visibilidad */}
          <div className="flex flex-wrap gap-3 text-xs text-forest">
            {(
              [
                { key: "mostrarZona", label: "Badge Zona" },
                { key: "mostrarHora", label: "Badge Hora" },
                { key: "mostrarCategoria", label: "Categoría y lugar" },
                { key: "mostrarTitulo", label: "Título" },
                { key: "mostrarPrecio", label: "Precio" },
                { key: "mostrarMarcaUrl", label: "padonde.lat" },
              ] as { key: keyof StoryLayoutOptions; label: string }[]
            ).map((item) => (
              <label key={item.key} className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={Boolean(layout[item.key])}
                  onChange={(e) =>
                    setLayout((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                  className="accent-forest w-3.5 h-3.5 rounded"
                />
                {item.label}
              </label>
            ))}
          </div>

          {/* Posiciones y Alineación */}
          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-stone uppercase">Texto:</span>
              {(
                [
                  { id: "abajo", label: "⬇️ Abajo" },
                  { id: "arriba", label: "⬆️ Arriba" },
                  { id: "solo_flyer", label: "🖼️ Solo Flyer" },
                ] as const
              ).map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => setLayout((prev) => ({ ...prev, posicionTexto: pos.id }))}
                  className={`px-2.5 py-1 rounded-full font-bold border transition-colors cursor-pointer ${
                    layout.posicionTexto === pos.id
                      ? "bg-forest text-cream border-forest"
                      : "bg-cream/60 text-forest border-stone-light/80 hover:bg-cream"
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-bold text-stone uppercase">Badges:</span>
              {(
                [
                  { id: "arriba", label: "⬆️ Arriba" },
                  { id: "abajo", label: "⬇️ Abajo" },
                ] as const
              ).map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => setLayout((prev) => ({ ...prev, posicionBadges: pos.id }))}
                  className={`px-2.5 py-1 rounded-full font-bold border transition-colors cursor-pointer ${
                    layout.posicionBadges === pos.id
                      ? "bg-forest text-cream border-forest"
                      : "bg-cream/60 text-forest border-stone-light/80 hover:bg-cream"
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-bold text-stone uppercase">Alineación:</span>
              {(
                [
                  { id: "izquierda", label: "⬅️ Izq" },
                  { id: "centro", label: "↔️ Centro" },
                ] as const
              ).map((al) => (
                <button
                  key={al.id}
                  type="button"
                  onClick={() => setLayout((prev) => ({ ...prev, alineacion: al.id }))}
                  className={`px-2.5 py-1 rounded-full font-bold border transition-colors cursor-pointer ${
                    layout.alineacion === al.id
                      ? "bg-forest text-cream border-forest"
                      : "bg-cream/60 text-forest border-stone-light/80 hover:bg-cream"
                  }`}
                >
                  {al.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Opciones de armado */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-forest pt-2 border-t border-stone-light/60">
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={incluirPortada}
              onChange={(e) => setIncluirPortada(e.target.checked)}
              className="accent-forest w-4 h-4 rounded"
            />
            Incluir Portada &quot;Agenda del Día&quot;
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={incluirCierre}
              onChange={(e) => setIncluirCierre(e.target.checked)}
              className="accent-forest w-4 h-4 rounded"
            />
            Incluir Lámina de Cierre (padonde.lat)
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={incluirRecurrentes}
              onChange={(e) => setIncluirRecurrentes(e.target.checked)}
              className="accent-forest w-4 h-4 rounded"
            />
            Incluir recurrentes / diarios (restaurantes, tours, hospedajes)
          </label>
        </div>

        {/* Selector de eventos */}
        <div className="border-t border-stone-light/60 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-stone">
              5. Planes incluidos ({eventosSeleccionados.length} de {eventosFiltrados.length})
            </span>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative flex-1 sm:w-64">
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="🔍 Buscar por título, aliado o zona..."
                  className="w-full pl-3 pr-7 py-1.5 text-xs rounded-full border border-stone-light/80 bg-cream/60 text-forest placeholder:text-stone/70 focus:outline-none focus:ring-1 focus:ring-forest"
                />
                {busqueda && (
                  <button
                    type="button"
                    onClick={() => setBusqueda("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-stone hover:text-forest cursor-pointer"
                    aria-label="Limpiar búsqueda"
                  >
                    ✕
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = { ...selectedIds };
                  eventosVisibles.forEach((e) => (next[e.id] = true));
                  setSelectedIds(next);
                }}
                className="text-xs font-semibold text-forest hover:underline cursor-pointer"
              >
                Seleccionar {busqueda ? "visibles" : "todos"}
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds({})}
                className="text-xs font-semibold text-stone hover:underline cursor-pointer"
              >
                Limpiar
              </button>
            </div>
          </div>

          {eventosVisibles.length === 0 ? (
            <p className="text-sm text-stone py-6 text-center bg-cream/60 rounded-2xl border border-stone-light/60">
              {busqueda
                ? `No se encontraron planes que coincidan con "${busqueda}".`
                : 'No hay eventos vigentes para esta combinación de zona y día. Prueba seleccionando "Todos vigentes" o cambiando de zona.'}
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1">
              {eventosVisibles.map((ev) => {
                const checked = Boolean(selectedIds[ev.id]);
                return (
                  <label
                    key={ev.id}
                    className={`flex items-center gap-3 p-2.5 rounded-2xl border text-xs cursor-pointer transition-all ${
                      checked
                        ? "border-forest bg-forest/5 text-forest shadow-2xs"
                        : "border-stone-light/80 bg-white text-stone hover:bg-cream/40"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedIds((prev) => ({
                          ...prev,
                          [ev.id]: e.target.checked,
                        }))
                      }
                      className="accent-forest w-4 h-4 shrink-0"
                    />
                    {ev.imagen_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ev.imagen_url}
                        alt=""
                        className="w-10 h-10 rounded-xl object-cover shrink-0 bg-stone-100"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-cream flex items-center justify-center shrink-0 text-sm">
                        🌿
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-forest truncate">{ev.titulo}</p>
                        {esEventoPuntual(ev) && (
                          <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            📅 {getFechaYMDDesdeISO(ev.fecha_inicio).slice(5)}
                          </span>
                        )}
                        {ev.destacado && (
                          <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            ★
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone truncate mt-0.5">
                        {ev.zona?.nombre || "PaDónde"} · {ev.negocio?.nombre || ""} · {formatearHoraColombia(ev.fecha_inicio)}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Botones de Acción */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={isGenerating || eventosSeleccionados.length === 0}
            onClick={handleGenerarLaminas}
            className="px-6 py-3 rounded-2xl bg-forest text-cream text-xs sm:text-sm font-bold hover:bg-forest/90 disabled:opacity-50 transition-all shadow-sm cursor-pointer active:scale-95"
          >
            {isGenerating ? "⏳ Generando tarjetas..." : "✨ Ver Tarjetas (1080×1920)"}
          </button>

          {slides.length > 0 && (
            <button
              type="button"
              onClick={handleDescargarZip}
              className="px-5 py-3 rounded-2xl bg-amber-600 text-white text-xs sm:text-sm font-bold hover:bg-amber-700 transition-all shadow-sm cursor-pointer active:scale-95"
            >
              📦 Descargar Carpeta (.zip) ({slides.length})
            </button>
          )}

          <button
            type="button"
            disabled={eventosSeleccionados.length === 0}
            onClick={handleCopiarCaption}
            className="px-4 py-3 rounded-2xl border border-stone-light/80 bg-cream text-forest text-xs sm:text-sm font-semibold hover:bg-cream/80 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {copiedCaption ? "✓ Texto copiado al portapapeles" : "📋 Copiar Texto / Caption"}
          </button>
        </div>
      </div>

      {/* Grilla de Previsualización 9:16 */}
      {slides.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-light/80 p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-serif text-lg font-bold text-forest">
                Vista previa lista para redes ({slides.length} láminas)
              </h3>
              <p className="text-xs text-stone">
                Descarga la carpeta completa en .zip o baja una historia individual en PNG.
              </p>
            </div>
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-cream border border-stone-light/80 text-forest">
              1080 × 1920 px
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {slides.map((slide, idx) => (
              <div
                key={slide.id}
                className="rounded-2xl border border-stone-light/80 bg-cream/40 overflow-hidden flex flex-col shadow-2xs group"
              >
                <button
                  type="button"
                  onClick={() => setPreviewIdx(idx)}
                  className="aspect-[9/16] bg-stone-100 overflow-hidden relative cursor-zoom-in"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.dataUrl}
                    alt={slide.label}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <span className="absolute bottom-2 right-2 px-2 py-1 rounded-full bg-black/55 text-white text-[10px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-xs">
                    👁 Ampliar
                  </span>
                </button>
                <div className="p-2.5 flex items-center justify-between gap-1.5 bg-white border-t border-stone-light/60">
                  <span className="text-[11px] font-semibold text-forest truncate">
                    {slide.label}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {slide.eventUrl && (
                      <button
                        type="button"
                        onClick={() => handleCopiarLinkSlide(slide)}
                        title="Copiar enlace directo para Sticker de Instagram / WhatsApp"
                        className="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold hover:bg-amber-100 cursor-pointer"
                      >
                        {copiedSlideId === slide.id ? "✓" : "🔗 Link"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDescargarIndividual(slide)}
                      className="px-2 py-1 rounded-lg bg-forest/10 text-forest text-[11px] font-bold hover:bg-forest/20 cursor-pointer"
                    >
                      ⬇ PNG
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Visor Ampliado Tipo Story (9:16) */}
      {previewIdx !== null && slides[previewIdx] && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewIdx(null)}
        >
          <div
            className="relative flex items-center gap-3 max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {slides.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setPreviewIdx((prev) =>
                    prev === null ? 0 : (prev - 1 + slides.length) % slides.length
                  )
                }
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white text-xl flex items-center justify-center cursor-pointer"
                aria-label="Anterior"
              >
                ‹
              </button>
            )}

            <div className="flex flex-col items-center gap-3">
              <div className="h-[80vh] aspect-[9/16] rounded-3xl overflow-hidden shadow-2xl bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={slides[previewIdx].dataUrl}
                  alt={slides[previewIdx].label}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex items-center gap-2 flex-wrap justify-center">
                <span className="text-xs text-white/80 font-medium">
                  {previewIdx + 1} / {slides.length} · {slides[previewIdx].label}
                </span>
                {slides[previewIdx].eventUrl && (
                  <button
                    type="button"
                    onClick={() => handleCopiarLinkSlide(slides[previewIdx])}
                    className="px-3.5 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-bold cursor-pointer"
                  >
                    {copiedSlideId === slides[previewIdx].id
                      ? "✓ Enlace copiado"
                      : "🔗 Copiar Link del Evento"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDescargarIndividual(slides[previewIdx])}
                  className="px-4 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                >
                  ⬇ Descargar PNG
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewIdx(null)}
                  className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                >
                  ✕ Cerrar
                </button>
              </div>
            </div>

            {slides.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setPreviewIdx((prev) =>
                    prev === null ? 0 : (prev + 1) % slides.length
                  )
                }
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white text-xl flex items-center justify-center cursor-pointer"
                aria-label="Siguiente"
              >
                ›
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
