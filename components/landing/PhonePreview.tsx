import { Check, MessageSquareText, Smartphone } from 'lucide-react';

/**
 * A static picture of the Android review inbox with sample captures, for the
 * landing page. Purely presentational.
 */

const ITEMS = [
  { merchant: 'Chai Point', cat: 'Food & Dining', amount: 240, source: 'UPI APP', time: 'Just now' },
  { merchant: 'Uber', cat: 'Transport', amount: 318, source: 'SMS', time: '12 min ago' },
  { merchant: 'Amazon', cat: 'Shopping', amount: 1299, source: 'SMS', time: '1h ago' },
  { merchant: 'BigBasket', cat: 'Groceries', amount: 864, source: 'UPI APP', time: 'Yesterday' },
];

export default function PhonePreview() {
  return (
    <div
      role="img"
      aria-label="The Fiscora Android review inbox, shown with sample transactions"
      className="w-[230px] rounded-[2.2rem] p-2 bg-[#0D1B3E] border border-[#0D1B3E] shadow-[0_30px_70px_-15px_rgba(13,27,62,0.5)] select-none"
    >
      <div className="rounded-[1.8rem] overflow-hidden bg-[#ECEEF4] text-left">
        {/* Status bar */}
        <div className="flex items-center justify-between px-5 pt-2.5 pb-1 text-[9px] font-semibold text-[#0D1B3E]">
          <span>9:41</span>
          <span className="w-14 h-3.5 rounded-full bg-[#0D1B3E]" />
          <span>5G</span>
        </div>

        {/* Header */}
        <div className="px-4 pt-2 pb-3">
          <p className="text-sm font-bold text-[#0D1B3E]">To review ({ITEMS.length})</p>
          <p className="text-[10px] text-[#7B8399]">Swipe right to keep, left to delete</p>
        </div>

        <div className="px-3 pb-4 space-y-2">
          {ITEMS.map((it, i) => (
            <div key={it.merchant} className="relative">
              {i === 0 && (
                <div className="absolute inset-0 rounded-xl bg-[#1A7A4A] flex items-center pl-3">
                  <Check size={14} className="text-white" />
                </div>
              )}
              <div
                className={`relative rounded-xl bg-white border border-[#E4E7EF] px-3 py-2.5 ${
                  i === 0 ? 'translate-x-5 shadow-md' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-[#0D1B3E] truncate">{it.merchant}</p>
                  <p className="text-[11px] font-bold text-[#C0293E]">-₹{it.amount.toLocaleString('en-IN')}</p>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[9px] text-[#7B8399]">
                    {it.cat} · {it.time}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold ${
                      it.source === 'UPI APP' ? 'bg-violet-100 text-violet-700' : 'bg-blue-50 text-[#3D7FE8]'
                    }`}
                  >
                    {it.source === 'UPI APP' ? <Smartphone size={8} /> : <MessageSquareText size={8} />}
                    {it.source}
                  </span>
                </div>
              </div>
            </div>
          ))}

          <div className="pt-1 flex items-center justify-center gap-1 rounded-lg bg-[#3D7FE8] text-white text-[10px] font-semibold py-2">
            <Check size={11} /> Approve all
          </div>
        </div>
      </div>
    </div>
  );
}
