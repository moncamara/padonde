export const TASA_USD_COP_FALLBACK = 4150;

/**
 * Obtiene la tasa USD -> COP usando el Data Cache nativo de Next.js (1 petición cada 24h).
 * Cero consumo por visitante; fallback seguro a 4150 si la API externa falla o tarda >1.5s.
 */
export async function getTasaUsdCopAsync(): Promise<number> {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return TASA_USD_COP_FALLBACK;
    const data = (await res.json()) as { rates?: { COP?: number } };
    const cop = Number(data?.rates?.COP);
    if (Number.isFinite(cop) && cop > 2000 && cop < 10000) {
      return Math.round(cop);
    }
  } catch {
    // Fallback silencioso
  }
  return TASA_USD_COP_FALLBACK;
}

/**
 * Formatea un monto en COP a referencia aproximada en USD (ej. "≈ $36 USD").
 */
export function formatApproxUsd(
  precioCop?: number | null,
  tasaUsdCop: number = TASA_USD_COP_FALLBACK
): string | null {
  if (typeof precioCop !== "number" || !Number.isFinite(precioCop) || precioCop <= 0) {
    return null;
  }
  const tasa =
    Number.isFinite(tasaUsdCop) && tasaUsdCop > 0
      ? tasaUsdCop
      : TASA_USD_COP_FALLBACK;
  const usd = Math.max(1, Math.round(precioCop / tasa));
  return `≈ $${usd.toLocaleString("en-US")} USD`;
}
