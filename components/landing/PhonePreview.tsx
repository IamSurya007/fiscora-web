import { formatINR } from '@/lib/formatters';

/**
 * A static picture of the Android review inbox with sample captures, for the
 * landing page. Purely presentational.
 */
const ITEMS = [
  { merchant: 'Chai Point', detail: 'Food and drinks, just now', amount: 240 },
  { merchant: 'Uber', detail: 'Transport, 12 min ago', amount: 318 },
  { merchant: 'Amazon', detail: 'Shopping, 1 h ago', amount: 1299 },
  { merchant: 'BigBasket', detail: 'Groceries, yesterday', amount: 864 },
];

export default function PhonePreview() {
  return (
    <div role="img" aria-label="The Fiscora Android review inbox, shown with sample transactions" className="w-[230px] select-none rounded-[36px] bg-navy p-2 text-left">
      <div className="overflow-hidden rounded-[28px] bg-page">
        <div className="flex items-center justify-between px-5 pb-1 pt-2.5 text-caption font-medium">
          <span>9:41</span>
          <span className="h-3.5 w-14 rounded-full bg-navy" />
          <span>5G</span>
        </div>
        <div className="px-4 pb-2 pt-2">
          <p className="text-heading">To review ({ITEMS.length})</p>
          <p className="text-caption text-text-secondary">Swipe right to keep, left to delete</p>
        </div>
        <div className="px-3 pb-4">
          <div className="card">
            {ITEMS.map((it) => (
              <div key={it.merchant} className="flex items-center gap-2 border-t border-border-light px-3 py-2.5 first:border-t-0">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-meta font-medium">{it.merchant}</span>
                  <span className="block truncate text-caption text-text-secondary">{it.detail}</span>
                </span>
                <span className="text-meta font-medium">{formatINR(it.amount)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-full bg-navy py-2 text-center text-meta font-medium text-white">Approve all</div>
        </div>
      </div>
    </div>
  );
}
