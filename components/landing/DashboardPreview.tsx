import { CalendarClock, ChartNoAxesColumn, HandCoins, House, Landmark, PieChart, Receipt, Scale, TrendingUp, Users, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import Logo from '@/components/layout/Logo';
import { formatINR } from '@/lib/formatters';

/**
 * A static picture of the web dashboard for the landing page, drawn with the
 * dashboard's own layout and colours but filled with sample data. It makes no
 * API calls, so it renders the same for signed-out visitors.
 */
const NAV: [string, LucideIcon][] = [
  ['Dashboard', House],
  ['Transactions', Receipt],
  ['Accounts', Landmark],
  ['Bills', CalendarClock],
  ['Month review', ChartNoAxesColumn],
  ['Budgets', PieChart],
  ['Net worth', Scale],
  ['Investments', TrendingUp],
  ['Loans', HandCoins],
  ['Customers', Users],
];

const ACTIVITY = [
  { title: 'Swiggy', sub: 'Food and drinks, 28 Dec', amount: 486 },
  { title: 'Acme Labs', sub: 'Salary, 27 Dec', amount: 95000, income: true },
  { title: 'BigBasket', sub: 'Groceries, 26 Dec', amount: 1846.5 },
  { title: 'Airtel', sub: 'Mobile, 24 Dec', amount: 599 },
];

const BUDGETS = [
  { name: 'Food and drinks', left: 2760, limit: 10000 },
  { name: 'Shopping', left: 540, limit: 6000 },
  { name: 'Transport', left: 2480, limit: 4000 },
];

const BILLS = [
  { name: 'HDFC credit card', due: 'Due tomorrow', amount: 12340 },
  { name: 'Home loan', due: 'Due 5 Jan', amount: 21450 },
];

const TREND = [804, 806, 811, 809, 815, 818, 816, 822, 827, 825, 831, 836, 842];
const line = TREND.map((v, i) => `${(i / (TREND.length - 1)) * 200},${50 - ((v - 804) / 38) * 44}`).join(' ');

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="card p-4">
    <p className="mb-2 text-meta font-medium text-text-secondary">{title}</p>
    {children}
  </div>
);

const Line = ({ title, sub, value }: { title: string; sub: string; value: ReactNode }) => (
  <div className="flex items-center gap-3 border-t border-border-light py-2 first-of-type:border-t-0">
    <span className="min-w-0 flex-1">
      <span className="block truncate font-medium">{title}</span>
      <span className="block truncate text-caption text-text-secondary">{sub}</span>
    </span>
    <span className="font-medium">{value}</span>
  </div>
);

export default function DashboardPreview() {
  return (
    <div role="img" aria-label="The Fiscora web dashboard, shown with sample data" className="select-none overflow-hidden rounded-sheet border border-border-light bg-page text-left">
      <div className="flex">
        <div className="w-48 shrink-0 border-r border-border-light bg-card p-3">
          <div className="px-2 pb-4 pt-2"><Logo /></div>
          {NAV.map(([label, Icon], i) => (
            <div key={label} className={`flex h-9 items-center gap-2.5 rounded-full px-3 ${i === 0 ? 'bg-active-nav font-medium' : 'text-text-secondary'}`}>
              <Icon size={16} />
              {label}
            </div>
          ))}
        </div>
        <div className="min-w-0 flex-1 p-5">
          <p className="mb-4 text-title">Dashboard</p>
          <div className="grid grid-cols-[1.6fr_1fr] items-start gap-4">
            <div className="space-y-4">
              <Card title="December 2026">
                <p className="text-caption text-text-secondary">Spent</p>
                <p className="text-hero">{formatINR(42180)}</p>
                <div className="mt-3 flex gap-8">
                  <span><span className="block text-caption text-text-secondary">Income</span><span className="text-stat">{formatINR(95000)}</span></span>
                  <span><span className="block text-caption text-text-secondary">Left</span><span className="text-stat">{formatINR(52820)}</span></span>
                </div>
              </Card>
              <Card title="Recent transactions">
                {ACTIVITY.map((a) => (
                  <Line key={a.title} title={a.title} sub={a.sub} value={<span className={a.income ? 'text-income-green' : ''}>{a.income && '+'}{formatINR(a.amount)}</span>} />
                ))}
              </Card>
            </div>
            <div className="space-y-4">
              <Card title="Net worth">
                <p className="text-title">{formatINR(842350)}</p>
                <svg viewBox="0 0 200 56" className="mt-2 h-14 w-full" preserveAspectRatio="none">
                  <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="text-accent" />
                </svg>
              </Card>
              <Card title="Budgets">
                {BUDGETS.map((b) => (
                  <div key={b.name} className="py-1.5">
                    <div className="flex justify-between"><span>{b.name}</span><span className="text-text-secondary">{formatINR(b.left)} left</span></div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border-light">
                      <div className="h-full rounded-full bg-navy" style={{ width: `${100 - (b.left / b.limit) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </Card>
              <Card title="Bills">
                {BILLS.map((b) => <Line key={b.name} title={b.name} sub={b.due} value={formatINR(b.amount)} />)}
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
