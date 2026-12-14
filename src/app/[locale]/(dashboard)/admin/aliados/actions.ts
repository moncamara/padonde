"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function toggleArmadorRutasVisibleAction(
  visible: boolean
): Promise<{ success: boolean; visible?: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autenticado." };
    }

    const nextVisible = Boolean(visible);
    const { error } = await supabase
      .from("configuraciones")
      .upsert(
        {
          clave: "armador_rutas_visible",
          valor: { visible: nextVisible },
        },
        { onConflict: "clave" }
      );

    if (error) {
      return { success: false, error: error.message };
    }

    for (const loc of ["es", "en", "fr", "de"] as const) {
      for (const z of ["minca", "mendihuaca", "tayrona"] as const) {
        revalidatePath(`/${loc}/${z}`);
      }
    }
    revalidatePath("/admin/aliados");
    revalidatePath("/[locale]/(dashboard)/admin/aliados", "page");

    return { success: true, visible: nextVisible };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "No se pudo actualizar la visibilidad del Armador de Rutas.",
    };
  }
}

export async function toggleQrDisenadoAliadoAction(
  negocioId: string,
  qrDisenado: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "No autenticado." };
    }

    const { error } = await supabase
      .from("negocios")
      .update({ qr_disenado: Boolean(qrDisenado) })
      .eq("id", negocioId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "No se pudo actualizar el estado de QR.",
    };
  }
}
