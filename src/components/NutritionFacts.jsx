import { nutritionRows } from '../utils/foodDetailCard.js';

/** Back-of-card "Nutrition facts" box; states plainly when there is nothing sourced to show. */
export default function NutritionFacts({ per, servingSize, showEmpty = true }) {
  const rows = nutritionRows(per);
  if (!rows.length && !showEmpty) return null;
  return (
    <div className="rounded-xl border border-blue-950/10 shadow-xs bg-white p-4">
      <p className="eyebrow mb-3">Nutrition facts</p>
      {rows.length ? (
        <>
          <p className="text-xs text-char-500 mb-2">Per serving{servingSize ? ` (${servingSize})` : ''}</p>
          <dl className="flex flex-col divide-y divide-blue-950/10">
            {rows.map((r) => (
              <div key={r.key} className="flex items-baseline justify-between py-1.5 text-sm font-sans">
                <dt className="text-char-700">{r.label}</dt>
                <dd className="font-semibold text-char-900">{r.value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="text-sm text-char-500 font-sans">Nutrition facts aren&apos;t available for this item yet.</p>
      )}
    </div>
  );
}
