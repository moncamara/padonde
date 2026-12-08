import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/routing";
import { getFechaYMDColombia } from "@/lib/utils";
import { AdminNav } from "../AdminNav";
import {
  ConversionesAdminClient,
  type ConversionRow,
} from "./ConversionesAdminClient";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Conversiones WhatsApp — PaDónde Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function restarDiasYmd(ymd: string, dias: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - dias);
  return dt.toISOString().slice(0, 10);
}

export default async function AdminConversionesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ desde?: string; hasta?: string }>;
}) {
  const { locale } = await params;
  const search = searchParams ? await searchParams : {};

  // 1. Protección estricta: solo usuarios autenticados del admin
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect({ href: "/admin/login", locale });
  }

  const hoyCol = getFechaYMDColombia();
  const ymdRegex = /^\d{4}-\d{2}-\d{2}$/;
  const hasta = search.hasta && ymdRegex.test(search.hasta) ? search.hasta : hoyCol;
  const desde =
    search.desde && ymdRegex.test(search.desde) ? search.desde : restarDiasYmd(hasta, 6);

  const desdeIso = `${desde}T00:00:00-05:00`;
  const hastaIso = `${hasta}T23:59:59-05:00`;

  let rawRows: any[] = [];
  const { data, error } = await supabase
    .from("clics_whatsapp")
    .select(`
      id,
      created_at,
      ubicacion,
      valor_estimado_cop,
      codigo_ref,
      ip_hash,
      dispositivo_tipo,
      evento:eventos(titulo),
      negocio:negocios(nombre)
    `)
    .gte("created_at", desdeIso)
    .lte("created_at", hastaIso)
    .order("created_at", { ascending: false })
    .limit(500);

  if (!error && data) {
    rawRows = data;
  } else if (error?.code === "42703") {
    const fallback = await supabase
      .from("clics_whatsapp")
      .select(`
        id,
        created_at,
        ubicacion,
        evento:eventos(titulo),
        negocio:negocios(nombre)
      `)
      .gte("created_at", desdeIso)
      .lte("created_at", hastaIso)
      .order("created_at", { ascending: false })
      .limit(500);
    rawRows = fallback.data || [];
  }

  const rows: ConversionRow[] = rawRows.map((r: any) => ({
    id: r.id,
    created_at: r.created_at,
    ubicacion: r.ubicacion || null,
    valor_estimado_cop: r.valor_estimado_cop ?? null,
    codigo_ref: r.codigo_ref ?? null,
    ip_hash: r.ip_hash ?? null,
    dispositivo_tipo: r.dispositivo_tipo ?? null,
    aliadoNombre: r.negocio?.nombre || "Aliado / Servicio directo",
    planTitulo: r.evento?.titulo || "Consulta directa",
  }));

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <AdminNav userEmail={user?.email} />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-forest">
            📊 Informe de Conversiones (Telegram / WhatsApp)
          </h1>
          <p className="text-xs text-stone mt-1">
            Consulta bajo demanda de clics reales registrados en <code>clics_whatsapp</code> (máx. 500 registros por consulta).
          </p>
        </div>

        <ConversionesAdminClient
          rows={rows}
          desdeInicial={desde}
          hastaInicial={hasta}
        />
      </main>
    </div>
  );
}
