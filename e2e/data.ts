// Made-up data. The clock in every test is 28 Dec 2026, 10:00 in India.
import type { Account, Expense, Investment, Loan } from '@/types';

export const NOW = '2026-12-28T10:00:00+05:30';
export const LONG_NAME = 'Shri Venkateshwara Traders and Wholesale Provision Merchants (Branch 2), Koramangala 5th Block';
export const HTML_NAME = '<img src=x onerror=alert(1)> & "Sons"';

export const accounts = (): Account[] => [
  { id: 'a1', name: 'HDFC Bank', type: 'bank', currentBalance: 184250.75, accountNumberLast4: '4321', colorValue: 4282204136, ownership: 'personal' },
  { id: 'a2', name: 'ICICI Amazon Pay', type: 'credit_card', currentBalance: 12340, creditLimit: 150000, dueDay: 5, accountNumberLast4: '9087', colorValue: 4294218760, ownership: 'personal' },
  { id: 'a3', name: 'Cash', type: 'cash', currentBalance: 2300, colorValue: 4280015434, ownership: 'personal' },
  { id: 'a4', name: 'Axis Current', type: 'bank', currentBalance: 66120, accountNumberLast4: '7710', colorValue: 4287106042, ownership: 'business' },
];

let n = 0;
export const expense = (e: Partial<Expense>): Expense => ({
  id: `t${++n}`, amount: 100, category: 'Food & Dining', categoryId: 'food', subcategoryId: null, date: NOW, method: 'UPI', source: 'MANUAL',
  accountId: 'a1', isCountedAsSpend: true, scope: 'personal', createdAt: NOW, ...e,
});
const day = (d: number, time = '12:30:00') => new Date(`2026-12-${String(d).padStart(2, '0')}T${time}+05:30`).toISOString();

export const expenses = (): Expense[] => [
  expense({ id: 'review', amount: 1846.5, merchant: 'BigBasket', category: 'Groceries', categoryId: 'groceries', date: day(28, '09:12:00'), source: 'SMS', needsReview: true }),
  expense({ id: 'coffee', amount: 460, merchant: 'Third Wave Coffee', date: day(28, '08:40:00'), note: 'Filter coffee and toast' }),
  expense({ id: 'cab', amount: 318, merchant: 'Uber', category: 'Transport', categoryId: 'transport', date: day(27), source: 'SMS', accountId: 'a2' }),
  expense({ id: 'transfer', amount: 5000, merchant: '', category: 'Transfer', categoryId: null, date: day(27), transferAccountId: 'a3' }),
  expense({ id: 'salary', amount: -95000, merchant: 'Acme Labs', category: 'Income', categoryId: 'income', subcategoryId: 'income.salary', date: day(26) }),
  expense({
    id: 'split', amount: 4310, merchant: 'Reliance Smart', category: 'Groceries', categoryId: 'groceries', date: day(25),
    splits: [{ categoryId: 'groceries', amount: 2860 }, { categoryId: 'housing', amount: 1450 }],
  }),
  expense({ id: 'uncounted', amount: 2499, merchant: 'Myntra', category: 'Shopping', categoryId: 'shopping', date: day(24), isCountedAsSpend: false }),
  expense({ id: 'business', amount: 12000, merchant: 'WeWork', category: 'Shopping', categoryId: 'shopping', date: day(23), scope: 'business', accountId: 'a4' }),
  expense({ id: 'long', amount: 9999.99, merchant: LONG_NAME, category: 'Shopping', categoryId: 'shopping', date: day(22) }),
  expense({ id: 'html', amount: 50, merchant: HTML_NAME, date: day(21) }),
  expense({ id: 'coffee2', amount: 380, merchant: 'Third Wave Coffee', date: day(20) }),
  expense({ id: 'rent', amount: 28000, merchant: 'House rent', category: 'Housing', categoryId: 'housing', date: day(1) }),
];

const emis = (count: number, amount: number, from: [number, number, number]) =>
  Array.from({ length: count }, (_, i) => ({ id: `r${i}`, date: new Date(Date.UTC(from[0], from[1] - 1 + i, from[2])).toISOString().slice(0, 10), amount }));

export const loans = (): Loan[] => [
  {
    id: 'car', type: 'TAKEN', name: 'HDFC car loan', principal: 700000, total: 861688.11, interestRate: 8.5, isEmi: true, tenureMonths: 60, emiAmount: 14362,
    emiStartDate: '2025-04-26', emiDayOfMonth: 26, status: 'ACTIVE', repayments: emis(20, 14362, [2025, 4, 26]), createdAt: '2025-03-26T00:00:00.000Z',
  },
  {
    id: 'personal', type: 'TAKEN', name: 'Personal loan', principal: 200000, total: 230472, interestRate: 14, isEmi: true, tenureMonths: 24, emiAmount: 9603,
    emiStartDate: '2026-10-05', emiDayOfMonth: 5, status: 'ACTIVE', repayments: [], createdAt: '2026-09-05T00:00:00.000Z',
  },
  { id: 'due7', type: 'TAKEN', name: 'Meera', principal: 15000, total: 15000, status: 'ACTIVE', repaymentDate: '2027-01-04', repayments: [], createdAt: '2026-12-01T00:00:00.000Z' },
  { id: 'due8', type: 'TAKEN', name: 'Arjun', principal: 8000, total: 8000, status: 'ACTIVE', repaymentDate: '2027-01-05', repayments: [], createdAt: '2026-12-01T00:00:00.000Z' },
  { id: 'lent', type: 'GIVEN', name: 'Rahul', principal: 20000, total: 20000, status: 'ACTIVE', repaymentDate: '2026-12-18', repayments: [{ id: 'g1', date: '2026-12-10', amount: 5000, note: 'Cash' }], createdAt: '2026-10-01T00:00:00.000Z' },
  { id: 'nodate', type: 'GIVEN', name: 'Priya', principal: 3000, total: 3000, status: 'ACTIVE', repayments: [], createdAt: '2026-12-01T00:00:00.000Z' },
  { id: 'done', type: 'TAKEN', name: 'Phone EMI', principal: 24000, total: 24000, status: 'PAID', repayments: [{ id: 'p1', date: '2026-06-01', amount: 24000 }], createdAt: '2025-06-01T00:00:00.000Z' },
];

export const investments = (): Investment[] => [
  { id: 'matured', type: 'FD', name: 'Axis FD', principal: 50000, monthlyAmount: 0, durationMonths: 12, startDate: '2025-12-20', maturityDate: '2026-12-20', maturityAmount: 53400, institution: 'Axis Bank' },
  { id: 'sip', type: 'SIP', name: 'Parag Parikh Flexi Cap', monthlyAmount: 10000, principal: 1200000, durationMonths: 120, startDate: '2025-04-05', maturityDate: '2035-04-05', maturityAmount: 1200000, currentValue: 226400 },
  { id: 'sip2', type: 'SIP', name: 'Nifty 50 index', monthlyAmount: 5000, principal: 300000, durationMonths: 60, startDate: '2026-06-10', maturityDate: '2031-06-10', maturityAmount: 412431, interestRate: 12 },
  { id: 'rd', type: 'RD', name: 'SBI RD', monthlyAmount: 3000, principal: 72000, durationMonths: 24, startDate: '2026-02-15', maturityDate: '2028-02-15', maturityAmount: 77400, interestRate: 7, institution: 'SBI' },
  { id: 'fd', type: 'FD', name: 'HDFC FD', principal: 200000, monthlyAmount: 0, durationMonths: 24, startDate: '2026-01-10', maturityDate: '2028-01-10', maturityAmount: 230200, interestRate: 7.1, institution: 'HDFC Bank' },
  { id: 'mf', type: 'MF', name: 'Axis Bluechip', principal: 50000, monthlyAmount: 0, durationMonths: 36, startDate: '2025-08-01', maturityDate: '2028-08-01', maturityAmount: 50000, currentValue: 58200 },
  { id: 'ppf', type: 'PPF', name: 'PPF', principal: 150000, monthlyAmount: 0, durationMonths: 180, startDate: '2024-04-01', maturityDate: '2039-04-01', maturityAmount: 150000 },
];

interface Limit { category: string; limit: number; rollover: boolean; spent: number; carry?: number }
/** As in cards.html: ₹57,370 of ₹78,000 with Health left out. */
export const budgets = (): Limit[] => [
  { category: 'food', limit: 10000, spent: 4320, rollover: false },
  { category: 'groceries', limit: 15000, spent: 12400, rollover: false },
  { category: 'transport', limit: 8000, spent: 9150, rollover: false },
  { category: 'shopping', limit: 45000, spent: 31500, rollover: false },
  { category: 'health', limit: 0, spent: 1800, rollover: false },
];

export const parties = () => [
  { id: 'c1', name: 'Lakshmi Stores', phone: '9876543210', gstin: '29ABCDE1234F1Z5', createdAt: NOW, balance: 18450.5 },
  { id: 'c2', name: LONG_NAME, phone: null, gstin: null, createdAt: NOW, balance: 2300 },
  { id: 'c3', name: 'Ravi Electricals', phone: '9812345678', gstin: null, createdAt: NOW, balance: -1500 },
  { id: 'c4', name: 'Anand Tailors', phone: '9900112233', gstin: null, createdAt: NOW, balance: 0 },
];

export const invoice = (lines: number, over: object = {}) => {
  const items = Array.from({ length: lines }, (_, i) => ({ description: i ? `Item ${i + 1}, assorted provisions` : 'Basmati rice, 25 kg bag', hsnSac: '1006', qty: 2, rate: 1250.5, gstRate: 5 }));
  const rows = items.map((i) => ({ ...i, taxable: 2501, cgst: 62.53, sgst: 62.53, igst: 0, total: 2626.06 }));
  const subtotal = 2501 * lines;
  const cgst = Math.round(6253 * lines) / 100;
  return {
    id: 'i1', partyId: 'c1', number: 'INV-2026-0042', date: '2026-12-24', dueDate: '2027-01-08', status: 'sent', items, sellerGstin: '29AAAAA0000A1Z5', placeOfSupply: null,
    notes: 'Pay by UPI: shop@bank', party: { ...parties()[0] }, seller: { businessName: 'Surabhi Foods', gstin: '29AAAAA0000A1Z5', address: '12, 4th Cross, Bengaluru', phone: '9845012345' },
    totals: { lines: rows, subtotal, cgst, sgst: cgst, igst: 0, taxTotal: 2 * cgst, total: Math.round((subtotal + 2 * cgst) * 100) / 100, gstApplicable: true, interState: false, title: 'Tax Invoice' },
    ...over,
  };
};
export const invoices = () => [
  { id: 'i1', partyId: 'c1', partyName: 'Lakshmi Stores', number: 'INV-2026-0042', date: '2026-12-24', dueDate: '2027-01-08', status: 'sent', total: 2626.06 },
  { id: 'i2', partyId: 'c3', partyName: 'Ravi Electricals', number: 'INV-2026-0041', date: '2026-12-11', dueDate: null, status: 'paid', total: 8400 },
];
export const entries = () => [
  { id: 'e1', partyId: 'c1', date: '2026-12-24', amount: 2626.06, direction: 'gave', note: 'Invoice INV-2026-0042', invoiceId: 'i1' },
  { id: 'e2', partyId: 'c1', date: '2026-12-20', amount: 5000, direction: 'got', note: null, invoiceId: null },
  { id: 'e3', partyId: 'c1', date: '2026-12-02', amount: 20824.44, direction: 'gave', note: '10 bags of rice', invoiceId: null },
];

export const bills = () => [
  { kind: 'loan', name: 'HDFC car loan', amount: 14362, dueDate: '2026-12-26', overdue: true, direction: 'out' },
  { kind: 'loan', name: 'Personal loan', amount: 9603, dueDate: '2026-12-28', overdue: false, direction: 'out' },
  { kind: 'recurring', name: 'Airtel', amount: 599, dueDate: '2026-12-29', overdue: false, direction: 'out' },
  { kind: 'card', name: 'ICICI Amazon Pay', amount: 12340, dueDate: '2027-01-02', overdue: false, direction: 'out' },
];

export const card = {
  name: 'Asha Nair', title: 'Owner', businessName: 'Surabhi Foods', tagline: 'Home-style catering for small events', phone: '9845012345', email: 'asha@surabhi.example',
  website: 'https://surabhi.example', address: '12, 4th Cross, Indiranagar, Bengaluru 560038', upiId: 'surabhi@bank', gstin: '29AAAAA0000A1Z5', theme: 'navy',
};

const advance = [['2026-06-15', 15], ['2026-09-15', 45], ['2026-12-15', 75], ['2027-03-15', 100]].map(([date, cumulativePercent]) => ({ date, cumulativePercent }));
export const tax = (fy: string) => ({
  fy, regime: '44ADA',
  receipts: { received: 1080000, gross: 1200000, cash: 24000, digital: 1176000, cashShare: 0.02, tds: 120000, count: 9, byPayer: [] },
  presumptiveIncome: 600000,
  meters: [
    { key: 'presumptive', label: '44ADA limit', value: 1200000, limit: 5000000, percent: 24, level: 'ok', message: null },
    { key: 'gst', label: 'GST registration', value: 1690000, limit: 2000000, percent: 84.5, level: 'warning', message: 'Close to the limit for services. Plan for GST registration.' },
  ],
  setAside: { percent: 10, amount: 120000 },
  advanceTax: {
    presumptiveRule: false, schedule: advance, regularSchedule: advance, presumptiveSchedule: [{ date: '2027-03-15', cumulativePercent: 100 }],
    next: { date: '2027-03-15', cumulativePercent: 100 }, estimatedAnnualTax: 162000, estimatedDueByNext: 162000, applies: true,
  },
  tds: { total: 120000, rate: 0.1, thresholdPerPayer: 50000, byPayer: [{ payer: 'Acme Labs', gross: 900000, tds: 90000, checkTds: false }, { payer: 'Zed Studio', gross: 300000, tds: 0, checkTds: true }] },
  profile: { regime: '44ADA', businessType: 'services', setAsidePercent: 10, gstRegistered: false, saved: false },
  disclaimer: 'Estimates only.',
});

export const monthReview = (month: string) => {
  const spent = 57370;
  const cat = (categoryId: string, name: string, s: number, p: number) => ({ categoryId, name, spent: s, prevSpent: p, change: s - p, changePct: p ? Math.round(((s - p) / p) * 100) : null, share: Math.round((s / spent) * 100) });
  const top = [cat('shopping', 'Shopping', 31500, 28000), cat('groceries', 'Groceries', 12400, 14100), cat('transport', 'Transport', 9150, 5200), cat('food', 'Food & Dining', 4320, 6100)];
  return {
    month, income: 95000, spent, net: 95000 - spent, savingsRate: 40, previous: { income: 95000, spent: 53400 }, comparedWith: 'sameDays', spentChangePct: 7, incomeChangePct: 0,
    daysInMonth: 31, daysElapsed: 28, dailyAverage: 2048.93, noSpendDays: 6,
    daily: Array.from({ length: 31 }, (_, i) => ({ day: i + 1, spent: i === 0 ? 28000 : i > 27 || i % 5 === 3 ? 0 : 700 + ((i * 397) % 1500) })),
    trend: ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', month].map((m, i) => ({ month: m, spent: 42000 + ((i * 7919) % 16000), income: 95000 })),
    topCategories: top, biggestUp: top[2], biggestDown: top[3],
    biggest: [
      { id: 'rent', date: '2026-12-01', amount: 28000, merchant: 'House rent', category: 'Housing' },
      { id: 'long', date: '2026-12-22', amount: 9999.99, merchant: LONG_NAME, category: 'Shopping' },
      { id: 'split', date: '2026-12-25', amount: 4310, merchant: 'Reliance Smart', category: 'Groceries' },
    ],
    transactionCount: 42,
  };
};

export const netWorth = () => ({
  assets: 911700.75, liabilities: 837340.11, netWorth: 74360.64,
  breakdown: {
    byType: { bank: 250370.75, cash: 2300, wallet: 0, other: 0, investments: 641030, loansGiven: 18000, creditCards: 12340, loansTaken: 825000.11 },
    accounts: [
      { id: 'a1', name: 'HDFC Bank', type: 'bank', side: 'asset', value: 184250.75 },
      { id: 'a4', name: 'Axis Current', type: 'bank', side: 'asset', value: 66120 },
      { id: 'a3', name: 'Cash', type: 'cash', side: 'asset', value: 2300 },
      { id: 'a2', name: 'ICICI Amazon Pay', type: 'credit_card', side: 'liability', value: 12340 },
    ],
    investments: [{ id: 'fd', name: 'HDFC FD', type: 'FD', side: 'asset', value: 641030 }],
    loans: [
      { id: 'car', name: 'HDFC car loan', type: 'TAKEN', side: 'liability', value: 825000.11 },
      { id: 'lent', name: 'Rahul', type: 'GIVEN', side: 'asset', value: 18000 },
    ],
  },
});

export const history = (days: number) =>
  Array.from({ length: Math.min(days, 120) }, (_, i, all = Math.min(days, 120)) => {
    const d = new Date(Date.UTC(2026, 11, 28 - (all - 1 - i)));
    const net = 74360.64 - (all - 1 - i) * 410 + ((i * 7919) % 3000);
    return { date: d.toISOString().slice(0, 10), assets: 900000, liabilities: 900000 - net, netWorth: i === all - 1 ? 74360.64 : net, live: i === all - 1 };
  });
