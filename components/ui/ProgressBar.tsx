import clsx from 'clsx';

interface ProgressBarProps {
  /** Per cent; the bar never passes its track. */
  value: number;
  label: string;
  over?: boolean;
  /** Leaves the figure out for screen readers, when amounts are hidden. */
  hideValue?: boolean;
  /** Per cent of the way along for a small line, such as today in a month. */
  mark?: number;
  className?: string;
}

export default function ProgressBar({ value, label, over, hideValue, mark, className }: ProgressBarProps) {
  const width = Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  const bar = (
    <div
      {...(hideValue
        ? { 'aria-hidden': true }
        : { role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(width) })}
      className={clsx('h-1.5 overflow-hidden rounded-full bg-border-light', mark === undefined && className)}
    >
      {!hideValue && width > 0 && <div className={clsx('h-full rounded-full', over ? 'bg-expense-red' : 'bg-navy')} style={{ width: `${width}%`, minWidth: 2 }} />}
    </div>
  );
  if (mark === undefined) return bar;
  return (
    <div className={clsx('relative', className)}>
      {bar}
      {!hideValue && (
        <span
          aria-hidden
          data-today
          style={{ left: `${mark}%` }}
          className="absolute top-1/2 box-content h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-card bg-text-secondary bg-clip-padding"
        />
      )}
    </div>
  );
}
