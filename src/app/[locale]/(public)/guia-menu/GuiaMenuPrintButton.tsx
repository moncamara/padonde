"use client";

export function GuiaMenuPrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="print:hidden inline-flex items-center gap-2 px-4 py-2 rounded-full bg-forest hover:bg-forest/90 text-cream text-xs sm:text-sm font-sans font-semibold shadow-sm transition-colors cursor-pointer"
    >
      <span>📥</span>
      <span>Descargar / Guardar PDF</span>
    </button>
  );
}
