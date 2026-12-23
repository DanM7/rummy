type Props = {
  meldsBySeat: Record<number, string[][]>;
};

export function MeldGallery({ meldsBySeat }: Props) {
  const seats = Object.keys(meldsBySeat)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="rounded-3xl border border-blue-200 bg-white p-4">
      <p className="text-xs uppercase tracking-[0.3em] text-blue-700">Melds</p>
      <div className="mt-3 grid gap-4 md:grid-cols-3">
        {seats.map((seat) => (
          <div key={seat} className="rounded-2xl border border-blue-200 bg-blue-50 p-3">
            <p className="text-sm font-semibold text-red-600">Seat {seat}</p>
            <div className="mt-2 space-y-2 text-xs text-blue-900">
              {(meldsBySeat[seat] ?? []).length === 0 ? (
                <span className="text-blue-700">None yet.</span>
              ) : (
                (meldsBySeat[seat] ?? []).map((group, idx) => (
                  <div key={`${seat}-${idx}`} className="rounded-xl bg-white px-2 py-1 font-mono">
                    {group.join(" · ")}
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
