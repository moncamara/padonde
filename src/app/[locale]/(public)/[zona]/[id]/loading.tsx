export default function EventoDetailLoading() {
  return (
    <div className="min-h-screen bg-cream text-stone-dark pb-28">
      <div className="max-w-2xl mx-auto">
        {/* Skeleton Portada */}
        <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-stone-200/70 animate-pulse sm:rounded-b-3xl" />

        <div className="px-4 sm:px-6 pt-5 space-y-5">
          {/* Skeleton Título y Organizador */}
          <div className="space-y-2.5">
            <div className="h-7 w-4/5 rounded-xl bg-stone-200/70 animate-pulse" />
            <div className="h-4 w-1/2 rounded-lg bg-stone-200/60 animate-pulse" />
          </div>

          {/* Skeleton Bloque Organizado por */}
          <div className="h-20 w-full rounded-2xl bg-white/60 border border-stone-light/60 animate-pulse" />

          {/* Skeleton Fecha y Precio */}
          <div className="grid grid-cols-2 gap-3">
            <div className="h-24 rounded-2xl bg-white/60 border border-stone-light/60 animate-pulse" />
            <div className="h-24 rounded-2xl bg-white/60 border border-stone-light/60 animate-pulse" />
          </div>

          {/* Skeleton Descripción */}
          <div className="space-y-2 pt-2">
            <div className="h-5 w-36 rounded-lg bg-stone-200/70 animate-pulse" />
            <div className="h-4 w-full rounded-lg bg-stone-200/50 animate-pulse" />
            <div className="h-4 w-5/6 rounded-lg bg-stone-200/50 animate-pulse" />
            <div className="h-4 w-2/3 rounded-lg bg-stone-200/50 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
