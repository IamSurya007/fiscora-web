/* eslint-disable @typescript-eslint/no-explicit-any */
import { SYSTEM_CATEGORIES } from '@/lib/categories.generated';
import * as data from './data';
import type { Expense } from '@/types';

export interface Req { method: string; path: string; query: Record<string, string>; body: any }
export interface Reply { status?: number; body?: unknown; delay?: number; /** Do the work, then cut the connection. */ lost?: boolean; /** Never reach the server. */ down?: boolean }
type Rule = { match: string | RegExp; reply: (req: Req) => Reply | undefined | void; times: number };

const fail = (status: number, message: unknown): Reply => ({ status, body: { statusCode: status, message } });

/** The API, in memory. Each test has its own; nothing here talks to a real server. */
export class MockApi {
  accounts: any[] = data.accounts();
  removed: any[] = [{ id: 'gone', name: 'SBI Savings', type: 'bank', removedAt: '2026-12-28T04:00:00.000Z', transactionCount: 12, account: { ...data.accounts()[0], id: 'gone', name: 'SBI Savings' } }];
  expenses: Expense[] = data.expenses();
  loans: any[] = data.loans();
  investments: any[] = data.investments();
  budgets: Record<string, any[]> = { all: data.budgets() };
  parties: any[] = data.parties();
  entries: any[] = data.entries();
  invoices: any[] = data.invoices();
  invoice: any = data.invoice(3);
  bills: any[] = data.bills();
  rules: any[] = [];
  netWorth: any = data.netWorth();
  history = data.history;
  card: any = { ...data.card, slug: 'asha-nair', isPublic: true, saved: true };
  businessProfile: any = { businessName: 'Surabhi Foods', gstin: '29AAAAA0000A1Z5', address: '12, 4th Cross, Bengaluru', phone: '9845012345' };
  sheets: any = { connected: true, sheetsId: 'sheet-1', lastSyncedAt: '2026-12-28T03:00:00.000Z' };
  chats: any[] = [];
  answer: string | ((q: string) => string) = 'You spent ₹57,370 this month.';
  log: Req[] = [];
  private rulesFor: Rule[] = [];
  private n = 0;

  /** Answers matching requests differently, [times] times or always. "GET /loans" or a pattern on the same text. */
  on(match: string | RegExp, reply: Reply | ((req: Req) => Reply | undefined | void), times = Infinity) {
    this.rulesFor.unshift({ match, reply: typeof reply === 'function' ? reply : () => reply, times });
    return this;
  }
  reset() {
    this.rulesFor = [];
  }
  calls(match: string | RegExp) {
    return this.log.filter((r) => this.matches(match, r));
  }
  private matches(match: string | RegExp, r: Req) {
    const line = `${r.method} ${r.path}`;
    return typeof match === 'string' ? match === line : match.test(line);
  }
  empty() {
    Object.assign(this, { accounts: [], expenses: [], loans: [], investments: [], budgets: { all: [] }, parties: [], entries: [], invoices: [], bills: [], history: () => [] });
    this.netWorth = { assets: 0, liabilities: 0, netWorth: 0, breakdown: { byType: { bank: 0, cash: 0, wallet: 0, other: 0, investments: 0, loansGiven: 0, creditCards: 0, loansTaken: 0 }, accounts: [], investments: [], loans: [] } };
    this.sheets = { connected: false };
    return this;
  }

  /** For a real API: logs the request and gives the first rule for it, if any. */
  ruleFor(req: Req): Reply | undefined {
    this.log.push(req);
    for (const rule of this.rulesFor) {
      const reply = rule.times > 0 && this.matches(rule.match, req) ? rule.reply(req) : undefined;
      if (!reply) continue;
      rule.times--;
      return reply;
    }
  }

  handle(req: Req): Reply {
    this.log.push(req);
    let extra: Reply = {};
    for (const rule of this.rulesFor) {
      const reply = rule.times > 0 && this.matches(rule.match, req) ? rule.reply(req) : undefined;
      if (!reply) continue;
      rule.times--;
      if (reply.lost) this.route(req);
      if (reply.status || reply.body !== undefined || reply.lost || reply.down) return { ...extra, ...reply };
      // Only a delay: an earlier rule or the usual answer gives the rest.
      extra = { ...reply, ...extra };
    }
    return { ...this.route(req), ...extra };
  }

  private create(list: any[], body: any, extra: object = {}) {
    const old = body.clientId && list.find((x) => x.clientId === body.clientId);
    if (old) return { status: 201, body: old };
    const item = { id: `new${++this.n}`, createdAt: data.NOW, ...extra, ...body };
    list.unshift(item);
    return { status: 201, body: item };
  }
  private item(list: any[], req: Req, id: string): Reply {
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) return fail(404, 'Not found');
    if (req.method === 'DELETE') return { body: list.splice(i, 1)[0] };
    if (req.method === 'PATCH') list[i] = { ...list[i], ...req.body };
    return { body: list[i] };
  }

  private signed(b: any) {
    if (b.amount === undefined) return b;
    const { isCredit, ...rest } = b;
    return { ...rest, amount: isCredit ? -Math.abs(b.amount) : Math.abs(b.amount) };
  }
  private month(e: Expense) {
    return new Date(new Date(e.date).getTime() + 330 * 60000).toISOString().slice(0, 7);
  }
  private counted = (e: Expense) => e.isCountedAsSpend !== false && !e.transferAccountId && e.scope !== 'business';

  private expenseList(q: Record<string, string>) {
    const text = (q.q ?? '').toLowerCase();
    const list = this.expenses
      .filter(
        (e) =>
          (!q.month || this.month(e) === q.month) &&
          (!q.categoryId || e.categoryId === q.categoryId || e.subcategoryId === q.categoryId) &&
          (!q.source || e.source === q.source) &&
          (q.needsReview !== 'true' || e.needsReview) &&
          (!text || `${e.merchant} ${e.note ?? ''} ${Math.abs(e.amount)}`.toLowerCase().includes(text)),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    const from = q.cursor ? list.findIndex((e) => e.id === q.cursor) + 1 : 0;
    return list.slice(from, from + Number(q.limit ?? 50));
  }

  private route(req: Req): Reply {
    const { method, query, body } = req;
    const [, a, b, c, d] = req.path.split('/').map(decodeURIComponent);
    const get = method === 'GET';
    switch (a) {
      case 'users':
        return c === 'export' ? { body: { user: 'made up' } } : { body: { id: 'u1' } };
      case 'categories':
        return { body: { categories: [] } };
      case 'accounts': {
        if (b === 'removed') return { body: this.removed.map((r) => ({ ...r, account: undefined })) };
        if (c === 'restore') {
          const back = this.removed.find((r) => r.id === b);
          this.removed = this.removed.filter((r) => r !== back);
          if (back) this.accounts.push(back.account);
          return { status: 201, body: { account: back?.account, restoredTransactions: back?.transactionCount ?? 0 } };
        }
        return b ? this.item(this.accounts, req, b) : get ? { body: this.accounts } : this.create(this.accounts, body);
      }
      case 'expenses': {
        if (b === 'summary') {
          const list = this.expenses.filter((e) => this.month(e) === query.month && this.counted(e));
          const sum = (l: Expense[]) => Math.round(l.reduce((t, e) => t + Math.abs(e.amount), 0) * 100) / 100;
          return { body: { totalExpenses: sum(list.filter((e) => e.amount > 0)), totalIncome: sum(list.filter((e) => e.amount < 0)) } };
        }
        if (b) return this.item(this.expenses, { ...req, body: body && this.signed(body) }, b);
        if (get) return { body: this.expenseList(query) };
        return this.create(this.expenses, this.signed(body), { source: 'MANUAL', scope: 'personal', isCountedAsSpend: true });
      }
      case 'loans': {
        if (b === 'summary') return { body: { totalOwed: 825000.11, totalToReceive: 18000 } };
        if (c === 'repayments') {
          const loan = this.loans.find((l) => l.id === b);
          loan.repayments ??= [];
          if (!loan.repayments.some((r: any) => r.id === body.id)) loan.repayments.push(body);
          return { status: 201, body: loan };
        }
        return b ? this.item(this.loans, req, b) : get ? { body: this.loans } : this.create(this.loans, body, { status: 'ACTIVE', repayments: [] });
      }
      case 'investments':
        return b ? this.item(this.investments, req, b) : get ? { body: this.investments } : this.create(this.investments, body);
      case 'budgets': {
        const list = this.budgets[b] ?? [];
        if (c === 'status') {
          const rows = (this.budgets[b] ?? this.budgets.all).map((x) => {
            const available = x.limit + (x.carry ?? 0);
            return { category: SYSTEM_CATEGORIES.find((s) => s.id === x.category)?.name ?? x.category, categoryId: x.category, month: this.budgets[b] ? b : 'all', limit: x.limit, rollover: x.rollover, carry: x.carry ?? 0, available, spent: x.spent ?? 0, remaining: available - (x.spent ?? 0), status: 'OK' };
          });
          return { body: { budgets: rows, safeToSpend: { fromBudgets: 20630, perDay: 5157, fromIncome: 11259.5, daysLeft: 4, upcomingBills: 26300 } } };
        }
        if (c) {
          list.find((x) => x.category === c).limit = body.limit;
          return { body: {} };
        }
        if (method === 'PUT') this.budgets[b] = body.budgets.map((x: any) => ({ spent: this.budgets.all.find((y) => y.category === x.category)?.spent ?? 0, ...x }));
        return { body: (this.budgets[b] ?? []).map(({ category, limit, rollover }) => ({ category, limit, rollover })) };
      }
      case 'bills':
        return { body: this.bills };
      case 'networth':
        return { body: b === 'history' ? this.history(Number(query.days ?? 90)) : this.netWorth };
      case 'insights':
        return { body: data.monthReview(query.month) };
      case 'sync': {
        if (!c) return { body: { records: this.rules, hasMore: false } };
        for (const op of body.operations) {
          this.rules = this.rules.filter((r) => r.clientId !== op.clientId);
          if (op.operationType !== 'DELETE') this.rules.push({ clientId: op.clientId, version: op.clientVersion, ...op.payload });
        }
        return { body: body.operations.map((o: any) => ({ clientId: o.clientId, status: 'applied' })) };
      }
      case 'parties': {
        if (!b) return get ? { body: this.parties } : this.create(this.parties, body, { balance: 0 });
        if (c === 'reminder') return { body: { url: 'https://wa.me/91999?text=hi' } };
        if (c === 'entries') return d ? this.item(this.entries, req, d) : this.create(this.entries, body, { partyId: b, invoiceId: null });
        const reply = this.item(this.parties, req, b);
        return get && !reply.status ? { body: { ...(reply.body as object), entries: this.entries.filter((e) => e.partyId === b) } } : reply;
      }
      case 'invoices': {
        if (!b) return get ? { body: this.invoices.filter((i) => !query.partyId || i.partyId === query.partyId) } : this.create(this.invoices, { ...body, number: 'INV-2026-0043', total: 1 });
        if (c === 'status') {
          this.invoice = { ...this.invoice, status: body.status };
          this.item(this.invoices, req, b);
          return { body: this.invoice };
        }
        if (method === 'DELETE') return this.item(this.invoices, req, b);
        return this.invoices.some((i) => i.id === b) ? { body: { ...this.invoice, id: b } } : fail(404, 'Invoice not found');
      }
      case 'business-profile':
        return { body: (this.businessProfile = get ? this.businessProfile : body) };
      case 'business-card':
        if (!get) this.card = { ...this.card, ...body, saved: true };
        return { body: this.card };
      case 'business': {
        const [from, to] = query.month ? [query.month, query.month] : [query.from, query.to];
        const year = from !== to;
        return {
          body: {
            from, to, revenue: 164000, expenses: 58250.5, netProfit: 105749.5, ownerDraws: 30000, owedToYou: 4200,
            expensesByCategory: [{ categoryId: 'housing', category: 'Rent', total: 36000, count: 3 }, { categoryId: 'work', category: 'Supplies', total: 22250.5, count: 7 }],
            months: Array.from({ length: year ? 12 : 1 }, (_, i) => ({ month: new Date(Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5)) - 1 + i, 1)).toISOString().slice(0, 7), revenue: 164000, expenses: 58250.5, netProfit: i % 4 ? 105749.5 : -8200 })),
          },
        };
      }
      case 'tax':
        return b === 'profile' ? { body: { ...body, saved: true } } : b === 'export' ? { body: 'date,amount' } : { body: data.tax(query.fy) };
      case 'sheets':
        if (b === 'disconnect') this.sheets = { connected: false };
        return { body: this.sheets };
      case 'privacy':
        return { body: { grievanceOfficer: { name: 'Asha Nair', email: 'privacy@fiscora.example' } } };
      case 'public':
        return c === 'asha-nair' ? { body: data.card } : c === 'name-only' ? { body: { ...Object.fromEntries(Object.keys(data.card).map((k) => [k, null])), name: 'Asha', theme: 'light' } }
          : c === 'long' ? { body: { ...data.card, name: 'A'.repeat(80), title: 'Senior '.repeat(11), businessName: 'B'.repeat(120), tagline: 'catering '.repeat(17), address: 'Road '.repeat(60), email: `${'e'.repeat(148)}@example.com`, website: `https://${'w'.repeat(180)}.example`, upiId: `${'u'.repeat(94)}@bank` } }
          : fail(404, 'No card');
      case 'rag': {
        if (b === 'ask') {
          const chat = this.chats.find((x) => x.id === body.conversationId) ?? { id: `chat${++this.n}`, title: body.question, lastMessageAt: data.NOW, preview: body.question };
          if (!this.chats.includes(chat)) this.chats.unshift(chat);
          const answer = typeof this.answer === 'function' ? this.answer(body.question) : this.answer;
          return { status: 201, body: { answer, sources: [], grounded: true, conversationId: chat.id, conversationTitle: chat.title, messageId: `m${++this.n}` } };
        }
        if (d === 'messages') {
          return { body: { title: 'Chat', messages: [{ id: 'q', role: 'user', content: 'How much did I spend?', sources: [], grounded: true, createdAt: data.NOW }, { id: 'w', role: 'assistant', content: typeof this.answer === 'string' ? this.answer : this.answer(''), sources: [], grounded: true, createdAt: data.NOW }] } };
        }
        if (c) return this.item(this.chats, req, c);
        const at = Number(query.cursor ?? 0);
        return { body: { items: this.chats.slice(at, at + 30), nextCursor: at + 30 < this.chats.length ? String(at + 30) : null } };
      }
    }
    return fail(404, `No mock for ${method} ${req.path}`);
  }
}
