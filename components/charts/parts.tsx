export const tick = { fontSize: 12, fill: 'var(--color-text-secondary)' };

export function ChartTip({ title, rows }: { title: string; rows: { color: string; label: string; value: string }[] }) {
  return (
    <div className="surface rounded-field bg-card px-3 py-2 text-caption shadow-float">
      <p className="mb-1 text-text-secondary">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-2">
          <span className="h-0.5 w-3 rounded" style={{ background: r.color }} />
          <span className="tnum font-semibold">{r.value}</span>
          <span className="text-text-secondary">{r.label}</span>
        </p>
      ))}
    </div>
  );
}

/** A chart's numbers as text, for screen readers and anyone who prefers a table. */
export function ChartTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <details className="mt-3 text-caption text-text-secondary print:hidden">
      <summary className="tap inline-block rounded-full font-medium text-link">Show as a table</summary>
      <div role="region" aria-label={head.join(', ')} tabIndex={0} className="thin-scroll mt-2 max-h-56 overflow-auto">
        <table className="w-full tabular-nums">
          <thead>
            <tr>
              {head.map((h, i) => (
                <th key={h} scope="col" className={`py-1 font-medium ${i ? 'text-right' : 'text-left'}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="border-t border-border-light text-navy">
                {r.map((c, i) => (
                  <td key={i} className={`py-1 ${i ? 'pl-3 text-right' : ''}`}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
