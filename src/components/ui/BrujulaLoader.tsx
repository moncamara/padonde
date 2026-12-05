export function BrujulaLoader({ label }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || "Cargando PaDónde"}
      className="min-h-[70vh] w-full flex flex-col items-center justify-center gap-3 px-4 select-none"
    >
      <div className="relative w-16 h-16 flex items-center justify-center">
        {/* Aro exterior con puntos cardinales sutiles N · E · S · W */}
        <svg
          viewBox="0 0 100 100"
          className="w-16 h-16"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="50"
            cy="50"
            r="44"
            stroke="#1B382B"
            strokeWidth="2.2"
            strokeOpacity="0.22"
          />
          <circle
            cx="50"
            cy="50"
            r="37"
            stroke="#D4AF37"
            strokeWidth="1"
            strokeOpacity="0.45"
            strokeDasharray="2 4"
          />
          <text
            x="50"
            y="14"
            textAnchor="middle"
            fill="#1B382B"
            fontSize="8"
            fontWeight="700"
            letterSpacing="0.05em"
          >
            N
          </text>
          <text
            x="88"
            y="53"
            textAnchor="middle"
            fill="#1B382B"
            fillOpacity="0.65"
            fontSize="7"
            fontWeight="600"
          >
            E
          </text>
          <text
            x="50"
            y="92"
            textAnchor="middle"
            fill="#1B382B"
            fillOpacity="0.65"
            fontSize="7"
            fontWeight="600"
          >
            S
          </text>
          <text
            x="12"
            y="53"
            textAnchor="middle"
            fill="#1B382B"
            fillOpacity="0.65"
            fontSize="7"
            fontWeight="600"
          >
            W
          </text>
        </svg>

        {/* Aguja vectorial minimalista con rotación suave CSS */}
        <svg
          viewBox="0 0 100 100"
          className="w-16 h-16 absolute inset-0 animate-[spin_3s_linear_infinite]"
          fill="none"
          aria-hidden="true"
        >
          {/* Punta Norte en Dorado */}
          <polygon points="50,21 56,50 50,46 44,50" fill="#D4AF37" />
          {/* Punta Sur en Verde Bosque */}
          <polygon points="50,79 56,50 50,54 44,50" fill="#1B382B" />
          {/* Eje central */}
          <circle cx="50" cy="50" r="3.2" fill="#1B382B" stroke="#D4AF37" strokeWidth="1.4" />
        </svg>
      </div>

      {label ? (
        <span className="text-xs font-medium tracking-wide text-[#1B382B]/70">
          {label}
        </span>
      ) : null}
    </div>
  );
}
