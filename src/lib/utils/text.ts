/**
 * Normaliza un texto para búsquedas insensibles a tildes, diacríticos y mayúsculas.
 * Útil para filtrar 100% en cliente (Client-Side) sin consumo de servidor ni base de datos.
 */
export function normalizarTextoBusqueda(texto?: string | null): string {
  if (!texto) return "";
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/**
 * Valida si una cadena tiene formato UUID estándar v4/general.
 */
export function esUuidValido(valor?: string | null): boolean {
  if (!valor) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(valor.trim());
}

/**
 * Genera un slug legible y amigable para SEO a partir del título del evento o aliado.
 * Si se pasa `id`, agrega los primeros 4 caracteres como sufijo para resolver colisiones.
 */
export function generarSlugUnico(titulo: string, id?: string): string {
  const limpio = (titulo || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");

  const base = limpio || "evento";
  if (id && id.trim()) {
    return `${base}-${id.trim().slice(0, 4).toLowerCase()}`;
  }
  return base;
}

