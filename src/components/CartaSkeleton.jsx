// Skeleton de la carta: se ve mientras se descarga el código o los datos.
export default function CartaSkeleton() {
  return (
    <div className="min-h-svh bg-white px-5 pt-6" aria-busy="true" aria-label="Cargando la carta">
      <div className="skeleton mx-auto h-9 w-44 rounded-xl" />
      <div className="mt-5 flex gap-2 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-11 w-28 shrink-0 rounded-full" />
        ))}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-4">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="overflow-hidden rounded-3xl bg-white ring-1 ring-petroleo/5">
            <div className="skeleton aspect-[4/5]" />
            <div className="space-y-2 p-3">
              <div className="skeleton h-4 w-3/4 rounded-full" />
              <div className="skeleton h-3 w-1/2 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
