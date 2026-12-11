import {
  LayoutDashboard,
  Scale,
  CreditCard,
  Receipt,
  CalendarClock,
  PiggyBank,
  Landmark,
  TrendingUp,
  TrendingDown,
  Calculator,
  Wallet,
  ChevronRight,
  Search,
  RefreshCw,
} from 'lucide-react';

/**
 * A static picture of the web dashboard for the landing page, drawn with the
 * dashboard's own layout and colours but filled with sample data. It makes no
 * API calls, so it renders the same for signed-out visitors.
 */

const inr = (n: number) =>
  '₹' + Math.round(Math.abs(n)).toLocaleString('en-IN');

const NAV = [
  { label: 'Dashboard', icon: LayoutDashboard, active: true },
  { label: 'Net worth', icon: Scale },
  { label: 'Accounts', icon: CreditCard },
  { label: 'Expenses', icon: Receipt },
  { label: 'Bills', icon: CalendarClock },
  { label: 'Budgets', icon: PiggyBank },
  { label: 'Loans', icon: Landmark },
  { label: 'Investments', icon: TrendingUp },
  { label: 'Tax', icon: Calculator },
];

// 90 days of net worth, sampled weekly.
const NET_WORTH = [
  804, 806, 811, 809, 815, 818, 816, 822, 827, 825, 831, 836, 842,
];

const ACTIVITY = [
  { title: 'Swiggy', sub: 'Food & Dining · 2h ago', amount: -486 },
  { title: 'Salary — Acme Labs', sub: 'Income · Yesterday', amount: 95000 },
  { title: 'House rent', sub: 'Housing · 1 Dec', amount: -18000 },
  { title: 'Airtel postpaid', sub: 'Bills & Utilities · 30 Nov', amount: -599 },
  { title: 'Lent to Rahul', sub: 'Loan · 28 Nov', amount: 5000, loan: true },
];

const BUDGETS = [
  { name: 'Food & Dining', spent: 7240, limit: 10000 },
  { name: 'Shopping', spent: 5460, limit: 6000 },
  { name: 'Transport', spent: 1520, limit: 4000 },
];

const BILLS = [
  { name: 'HDFC credit card', due: 'Due 15 Dec', amount: 12340 },
  { name: 'Home loan EMI', due: 'Due 5 Jan', amount: 21450 },
];

function Sparkline() {
  const w = 200;
  const h = 56;
  const min = Math.min(...NET_WORTH);
  const max = Math.max(...NET_WORTH);
  const pts = NET_WORTH.map((v, i) => [
    (i / (NET_WORTH.length - 1)) * w,
    h - 6 - ((v - min) / (max - min)) * (h - 12),
  ]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-14" preserveAspectRatio="none">
      <defs>
        <linearGradient id="nw-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3D7FE8" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#3D7FE8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill="url(#nw-fill)" />
      <path d={line} fill="none" stroke="#3D7FE8" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function DashboardPreview() {
  return (
    <div
      role="img"
      aria-label="The Fiscora web dashboard, shown with sample data"
      className="rounded-2xl overflow-hidden border border-white/10 bg-[#18181B] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8),0_0_80px_-30px_rgba(52,211,153,0.25)] select-none"
    >
      {/* Browser chrome */}
      <div className="flex items-center gap-3 px-4 py-2.5 bg-[#18181B] border-b border-white/10">
        <div className="flex gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
        </div>
        <div className="flex-1 flex justify-center">
          <div className="px-4 py-1 rounded-md bg-white/5 text-[11px] text-slate-400 w-full max-w-xs text-center truncate">
            fiscora / dashboard
          </div>
        </div>
        <div className="w-12" />
      </div>

      <div className="flex bg-[#ECEEF4] text-left">
        {/* Sidebar */}
        <aside className="flex flex-col w-48 bg-[#0D1B3E] shrink-0">
          <div className="flex items-center gap-2.5 px-4 py-4 border-b border-white/10">
            <div className="w-7 h-7 bg-[#3D7FE8] rounded-lg flex items-center justify-center">
              <Wallet size={14} className="text-white" />
            </div>
            <span className="text-white font-bold text-sm tracking-tight">Fiscora</span>
          </div>
          <nav className="px-2.5 py-3 space-y-0.5">
            {NAV.map(({ label, icon: Icon, active }) => (
              <div
                key={label}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium ${
                  active ? 'bg-[#EEF1F8] text-[#0D1B3E]' : 'text-white/55'
                }`}
              >
                <Icon size={14} className={active ? 'text-[#3D7FE8]' : ''} />
                {label}
              </div>
            ))}
          </nav>
        </aside>

        {/* Main */}
        <div className="flex-1 min-w-0 p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-lg font-bold text-[#0D1B3E] leading-tight">Dashboard</p>
              <p className="text-[11px] text-[#7B8399]">Overview of your financial health</p>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E4E7EF] text-[11px] text-[#7B8399] w-44">
              <Search size={12} />
              Search transactions
            </div>
          </div>

          {/* Net worth */}
          <div className="card p-4 flex items-center gap-4">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#0D1B3E]/10 shrink-0">
              <Scale size={17} className="text-[#0D1B3E]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-[#7B8399]">Net worth</p>
              <p className="text-xl font-bold text-[#0D1B3E]">{inr(842350)}</p>
              <p className="text-[11px] text-[#7B8399] truncate">
                Assets {inr(1018600)} · Liabilities {inr(176250)}
                <span className="text-[#1A7A4A]"> · +{inr(38400)} since 12 Sep</span>
              </p>
            </div>
            <div className="w-52 shrink-0">
              <Sparkline />
            </div>
            <ChevronRight size={16} className="text-[#7B8399]" />
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { t: "This Month's Expenses", v: 42180, s: 'Income', sv: inr(95000), c: '#C0293E', I: Receipt, up: false },
              { t: 'Loan Position', v: 12500, s: '↑ Net Receivable', sv: `Owed: ${inr(0)}`, c: '#3D7FE8', I: Landmark, up: true },
              { t: 'Investment Portfolio', v: 360000, s: 'Expected Maturity', sv: inr(412880), c: '#1A7A4A', I: TrendingUp, up: true },
            ].map(({ t, v, s, sv, c, I, up }) => (
              <div key={t} className="card p-3.5">
                <div className="flex items-start justify-between mb-2.5">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${c}15` }}>
                    <I size={15} style={{ color: c }} />
                  </div>
                  {up ? <TrendingUp size={12} className="text-[#1A7A4A]" /> : <TrendingDown size={12} className="text-[#C0293E]" />}
                </div>
                <p className="text-[11px] text-[#7B8399]">{t}</p>
                <p className="text-lg font-bold text-[#0D1B3E] mb-1">{inr(v)}</p>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#7B8399]">{s}</span>
                  <span className="font-medium text-[#0D1B3E]">{sv}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-5 gap-3">
            {/* Recent activity */}
            <div className="card p-4 col-span-3">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold text-[#0D1B3E]">Recent Activity</p>
                <span className="text-[10px] text-[#3D7FE8]">View all →</span>
              </div>
              <div className="divide-y divide-[#E4E7EF]">
                {ACTIVITY.map((a) => (
                  <div key={a.title} className="flex items-center gap-2.5 py-2">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${a.loan ? 'bg-[#3D7FE8]/10' : a.amount > 0 ? 'bg-[#1A7A4A]/10' : 'bg-[#C0293E]/10'}`}>
                      {a.loan ? (
                        <Landmark size={12} className="text-[#3D7FE8]" />
                      ) : (
                        <Receipt size={12} className={a.amount > 0 ? 'text-[#1A7A4A]' : 'text-[#C0293E]'} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#0D1B3E] truncate">{a.title}</p>
                      <p className="text-[10px] text-[#7B8399] truncate">{a.sub}</p>
                    </div>
                    <p className={`text-xs font-semibold ${a.amount < 0 ? 'text-[#C0293E]' : 'text-[#1A7A4A]'}`}>
                      {a.amount < 0 ? '-' : '+'}
                      {inr(a.amount)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="col-span-2 space-y-3">
              {/* Budgets */}
              <div className="card p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-semibold text-[#0D1B3E]">Budgets · December</p>
                  <span className="text-[10px] text-[#1A7A4A] font-medium">Safe to spend {inr(14200)}</span>
                </div>
                <div className="space-y-2.5">
                  {BUDGETS.map((b) => {
                    const pct = Math.min(100, (b.spent / b.limit) * 100);
                    const color = pct >= 90 ? '#E8A33D' : '#3D7FE8';
                    return (
                      <div key={b.name}>
                        <div className="flex justify-between text-[10px] mb-1">
                          <span className="font-medium text-[#0D1B3E]">{b.name}</span>
                          <span className="text-[#7B8399]">
                            {inr(b.spent)} / {inr(b.limit)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#F0F2F6] overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bills */}
              <div className="card p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-[#0D1B3E]">Upcoming bills</p>
                  <RefreshCw size={11} className="text-[#7B8399]" />
                </div>
                {BILLS.map((b) => (
                  <div key={b.name} className="flex items-center justify-between py-1.5">
                    <div>
                      <p className="text-xs font-medium text-[#0D1B3E]">{b.name}</p>
                      <p className="text-[10px] text-[#7B8399]">{b.due}</p>
                    </div>
                    <p className="text-xs font-semibold text-[#0D1B3E]">{inr(b.amount)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
