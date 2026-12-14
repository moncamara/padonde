import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { routing } from "@/i18n/routing";
import { getPublicSupabaseClient } from "@/lib/supabase/public";
import { extraerRecurrencia, getFechaYMDColombia, getFechaYMDDesdeISO } from "@/lib/utils";

const handleI18nRouting = createMiddleware(routing);

const SUPPORTED_LOCALES = ["es", "en", "fr", "de"] as const;
type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

function detectarLocaleDesdeRequest(request: NextRequest): SupportedLocale {
  const cookieLocale = request.cookies.get("NEXT_LOCALE")?.value?.trim().toLowerCase();
  if (cookieLocale && (SUPPORTED_LOCALES as readonly string[]).includes(cookieLocale)) {
    return cookieLocale as SupportedLocale;
  }

  const acceptLang = request.headers.get("accept-language");
  if (acceptLang) {
    const candidatos = acceptLang
      .split(",")
      .map((part) => {
        const [tagPart, ...params] = part.trim().toLowerCase().split(";");
        const base = tagPart.split("-")[0]?.trim() || "";
        const qParam = params.find((p) => p.trim().startsWith("q="));
        const q = qParam ? parseFloat(qParam.trim().slice(2)) : 1;
        return { base, q: Number.isNaN(q) ? 0 : q };
      })
      .sort((a, b) => b.q - a.q);

    for (const c of candidatos) {
      if ((SUPPORTED_LOCALES as readonly string[]).includes(c.base)) {
        return c.base as SupportedLocale;
      }
    }
  }

  return "es";
}

export default async function middleware(request: NextRequest) {
  // Las rutas de API internas no requieren redirección de idiomas
  if (request.nextUrl.pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  // Soporte para enlaces cortos y amigables de códigos QR (ej: /moto, /es/moto, /qr/punto)
  const pathnameClean = request.nextUrl.pathname.toLowerCase().replace(/^\/+|\/+$/g, "");
  const pathSinLocale = pathnameClean.replace(/^(es|en|fr|de)\//, "");

  if (
    pathSinLocale === "moto" ||
    pathSinLocale === "motos" ||
    pathSinLocale === "mototaxi" ||
    pathSinLocale === "mototaxis"
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/es/minca";
    url.searchParams.set("src", "mototaxis-minca");
    return NextResponse.redirect(url, 307);
  }

  if (pathSinLocale.startsWith("qr/") || pathSinLocale.startsWith("p/")) {
    const slugPunto = pathSinLocale.split("/")[1] || "punto-fisico";
    const url = request.nextUrl.clone();
    url.pathname = "/es/minca";
    url.searchParams.set("src", slugPunto);
    return NextResponse.redirect(url, 307);
  }

  // Si trae cualquier variación del parámetro moto (?moto, ?src=moto, ?ref=moto), normalizar a mototaxis-minca
  const searchLower = request.nextUrl.search.toLowerCase();
  const tieneMoto =
    request.nextUrl.searchParams.has("moto") ||
    request.nextUrl.searchParams.get("src") === "moto" ||
    request.nextUrl.searchParams.get("ref") === "moto" ||
    request.nextUrl.searchParams.get("punto") === "moto" ||
    searchLower.includes("moto");

  const hasLocale = /^\/(es|en|fr|de)(\/|$)/.test(request.nextUrl.pathname);

  if (tieneMoto && !hasLocale) {
    const url = request.nextUrl.clone();
    const p = url.pathname.replace(/^\/+|\/+$/g, "");
    url.pathname = `/es/${p || "minca"}`;
    if (url.searchParams.has("moto")) url.searchParams.delete("moto");
    url.searchParams.set("src", "mototaxis-minca");
    return NextResponse.redirect(url, 307);
  }

  // Si la petición es a la raíz (/ o /es, /en, /fr, /de) sin zona explícita:
  // 1. Si trae ?zona=..., redirige a /<locale>/<zona> limpiando ?zona= y guardando cookie padonde_last_zone
  // 2. Si no trae ?zona=, lee cookie padonde_last_zone (o padonde_zona) y redirige a /<locale>/<cookieZone> (o minca)
  const rootLocaleMatch = request.nextUrl.pathname.match(/^\/(es|en|fr|de)?\/?$/i);
  if (rootLocaleMatch && !tieneMoto) {
    const VALID_ZONES = new Set(["minca", "mendihuaca", "tayrona"]);
    const targetLocale =
      rootLocaleMatch[1]?.toLowerCase() || detectarLocaleDesdeRequest(request);
    const zonaParam = request.nextUrl.searchParams.get("zona")?.trim().toLowerCase();

    if (zonaParam && VALID_ZONES.has(zonaParam)) {
      const url = request.nextUrl.clone();
      url.pathname = `/${targetLocale}/${zonaParam}`;
      url.searchParams.delete("zona");
      const res = NextResponse.redirect(url, 307);
      res.cookies.set("padonde_last_zone", zonaParam, {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
      res.cookies.set("padonde_zona", zonaParam, {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
      return res;
    }

    const cookieZone = (
      request.cookies.get("padonde_last_zone")?.value ||
      request.cookies.get("padonde_zona")?.value ||
      ""
    )
      .trim()
      .toLowerCase();
    const destino = VALID_ZONES.has(cookieZone) ? cookieZone : "minca";
    const url = request.nextUrl.clone();
    url.pathname = `/${targetLocale}/${destino}`;
    return NextResponse.redirect(url, 307);
  }

  // Si la petición trae query params pero no tiene prefijo de idioma (/minca?src=... o /?src=...)
  // redirigir directamente preservando la URL y params intactos sin depender de next-intl
  if (!hasLocale && request.nextUrl.search) {
    const url = request.nextUrl.clone();
    const p = url.pathname.replace(/^\/+|\/+$/g, "");
    const zonaParam = url.searchParams.get("zona")?.toLowerCase();
    const destinoFallback =
      zonaParam === "minca" || zonaParam === "mendihuaca" || zonaParam === "tayrona"
        ? zonaParam
        : "minca";
    url.pathname = `/es/${p || destinoFallback}`;
    return NextResponse.redirect(url, 307);
  }

  // Preservación de parámetros UTM (?utm_*, ?src=...) cuando un QR físico antiguo apunta a un UUID
  // Se ejecuta solo si hay query string y el tercer segmento es UUID, manteniendo SSG/ISR intacto en page.tsx
  if (request.nextUrl.search) {
    const uuidMatch = request.nextUrl.pathname.match(
      /^\/(es|en|fr|de)\/([^/]+)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i
    );
    if (uuidMatch && uuidMatch[2].toLowerCase() !== "admin") {
      const [, localeSeg, zonaSeg, uuidSeg] = uuidMatch;
      try {
        const publicSb = getPublicSupabaseClient();
        const hoyYmd = getFechaYMDColombia();
        const esVigente = (ev: any) => {
          if (!ev || ev.activo === false) return false;
          const esRec = Boolean(
            ev.metadata_hospedaje?.horario?.es_recurrente ||
              extraerRecurrencia(ev.descripcion || "") ||
              ev.tipo === "hospedaje"
          );
          if (esRec) return true;
          const fechaRef = ev.fecha_fin
            ? getFechaYMDDesdeISO(ev.fecha_fin)
            : ev.fecha_inicio
            ? getFechaYMDDesdeISO(ev.fecha_inicio)
            : null;
          return !fechaRef || fechaRef >= hoyYmd;
        };

        const { data: ev } = await publicSb
          .from("eventos")
          .select("id, slug, activo, tipo, fecha_inicio, fecha_fin, descripcion, metadata_hospedaje, negocio_id")
          .eq("id", uuidSeg)
          .maybeSingle();

        if (ev) {
          if (esVigente(ev)) {
            if (ev.slug && ev.slug !== uuidSeg) {
              const targetUrl = request.nextUrl.clone();
              targetUrl.pathname = `/${localeSeg}/${zonaSeg}/${ev.slug}`;
              return NextResponse.redirect(targetUrl, 308);
            }
          } else if (ev.negocio_id) {
            const { data: candidatos } = await publicSb
              .from("eventos")
              .select("id, slug, tipo, fecha_inicio, fecha_fin, descripcion, metadata_hospedaje, destacado, activo")
              .eq("negocio_id", ev.negocio_id)
              .eq("activo", true);

            const vigentes = (candidatos || []).filter((c: any) => c.id !== uuidSeg && esVigente(c));
            const targetUrl = request.nextUrl.clone();
            if (vigentes.length > 0) {
              vigentes.sort((a: any, b: any) => {
                const recA = Boolean(a.metadata_hospedaje?.horario?.es_recurrente || extraerRecurrencia(a.descripcion || "") || a.tipo === "hospedaje");
                const recB = Boolean(b.metadata_hospedaje?.horario?.es_recurrente || extraerRecurrencia(b.descripcion || "") || b.tipo === "hospedaje");
                if (recA !== recB) return recA ? -1 : 1;
                if (Boolean(a.destacado) !== Boolean(b.destacado)) return a.destacado ? -1 : 1;
                return new Date(a.fecha_inicio || 0).getTime() - new Date(b.fecha_inicio || 0).getTime();
              });
              targetUrl.pathname = `/${localeSeg}/${zonaSeg}/${vigentes[0].slug || vigentes[0].id}`;
            } else {
              targetUrl.pathname = `/${localeSeg}/${zonaSeg}`;
            }
            return NextResponse.redirect(targetUrl, 308);
          }
        }
      } catch {
        // Fallback silencioso: continúa hacia page.tsx
      }
    }
  }

  // 1. Manejar enrutamiento de idiomas
  const response = handleI18nRouting(request);

  // Asegurar que las redirecciones de idioma conserven siempre el query string completo
  // (evita que parámetros como ?moto o ?src= se pierdan al redirigir de / a /es/minca)
  if (response.status >= 300 && response.status < 400) {
    const loc = response.headers.get("location");
    if (loc && request.nextUrl.search) {
      try {
        const redirectTarget = new URL(loc, request.url);
        let updated = false;

        request.nextUrl.searchParams.forEach((v, k) => {
          if (!redirectTarget.searchParams.has(k)) {
            redirectTarget.searchParams.set(k, v);
            updated = true;
          }
        });

        if (!redirectTarget.search && request.nextUrl.search) {
          redirectTarget.search = request.nextUrl.search;
          updated = true;
        }

        if (updated) {
          const newRedirect = NextResponse.redirect(redirectTarget, response.status as 307 | 308);
          response.cookies.getAll().forEach((c) => newRedirect.cookies.set(c));
          return newRedirect;
        }
      } catch {}
    }
  }

  // 2. Refrescar sesión de Supabase Auth SOLO en rutas administrativas (/admin)
  // Las rutas públicas (/minca, /mendihuaca, carteleras) se sirven desde Edge CDN sin latencia ni CPU de servidor
  const isAdminRoute = request.nextUrl.pathname.includes("/admin");

  if (isAdminRoute) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    // Esto refresca el token JWT del administrador solo si visita el panel
    await supabase.auth.getUser();
  }

  return response;
}

export const config = {
  matcher: ["/", "/(es|en|de|fr)/:path*", "/((?!api|_next|_vercel|.*\\..*).*)"],
};
