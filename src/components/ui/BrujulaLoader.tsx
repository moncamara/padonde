export function BrujulaLoader({
  label,
  overlay = false,
  id,
}: {
  label?: string;
  overlay?: boolean;
  id?: string;
}) {
  return (
    <div
      id={id}
      role="status"
      aria-live="polite"
      aria-label={label || "Cargando PaDónde"}
      className={
        overlay
          ? "fixed inset-0 z-[9999] bg-[#F4F1EA] flex flex-col items-center justify-center gap-3 px-4 select-none"
          : "min-h-[70vh] w-full flex flex-col items-center justify-center gap-3 px-4 select-none"
      }
    >
      <div className="w-14 h-14 relative flex items-center justify-center">
        {/* Anillo orbital exterior fino con esfera verde #085127 */}
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border border-[#085127]/75 animate-[spin_8s_linear_infinite_reverse] pointer-events-none"
        >
          <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#085127]" />
        </span>

        {/* Composición oficial Brújula-Sol transparente */}
        <div className="relative w-full h-full p-1.5 pointer-events-none flex items-center justify-center">
          <img
            src="/animations/img_0.png"
            alt="PaDónde"
            fetchPriority="high"
            decoding="sync"
            draggable={false}
            className="w-[42%] h-[42%] object-contain"
          />
          <img
            src="/animations/img_1.png"
            alt=""
            fetchPriority="high"
            decoding="sync"
            draggable={false}
            className="absolute inset-1.5 w-[calc(100%-0.75rem)] h-[calc(100%-0.75rem)] object-contain animate-[spin_6s_linear_infinite]"
          />
        </div>
      </div>

      {label ? (
        <span className="text-xs font-medium tracking-wide text-[#085127]/80">
          {label}
        </span>
      ) : null}
    </div>
  );
}
