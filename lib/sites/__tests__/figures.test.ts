import { describe, expect, it } from 'vitest';
import { addEntry, deleteEntry, type Entry, type Site } from '../book';
import { bookTotals, siteFigures } from '../figures';

let n = 0;
const entry = (kind: Entry['kind'], amountPaise: number, personId?: string): Entry => ({
  id: `e${++n}`, kind, amountPaise, date: '2026-12-01', ...(personId && { personId }),
});

const site = (entries: Entry[], over: Partial<Site> = {}): Site => ({
  id: 's1', name: 'House', clientName: 'Client', agreedPaise: 1000000_00, startDate: '2026-11-01',
  people: [{ id: 'mason', name: 'Mason', type: 'worker' }, { id: 'shop', name: 'Shop', type: 'supplier' }],
  entries, ...over,
});

describe('siteFigures', () => {
  it('follows every rule in the spec', () => {
    const f = siteFigures(site([
      entry('client_payment', 400000_00), entry('extra', 50000_00), entry('work', 200000_00, 'mason'),
      entry('paid', 150000_00, 'mason'), entry('work', 90000_00, 'shop'), entry('paid', 90000_00, 'shop'),
      entry('expense', 5000_00),
    ]));
    expect(f).toMatchObject({
      agreed: 1000000_00, extras: 50000_00, contractTotal: 1050000_00, clientPaid: 400000_00, clientBalance: 650000_00,
      paidOut: 245000_00, cash: 155000_00, costs: 295000_00, contractLessCosts: 755000_00, owed: 50000_00, advances: 0,
    });
  });

  it('keeps an advance apart from what another person is owed', () => {
    const f = siteFigures(site([entry('paid', 30000_00, 'mason'), entry('work', 20000_00, 'shop')]));
    expect(f.people.map((p) => p.balance)).toEqual([-30000_00, 20000_00]);
    expect(f).toMatchObject({ owed: 20000_00, advances: 30000_00 });
  });

  it('does not count a payment to a person as a cost', () => {
    const f = siteFigures(site([entry('paid', 30000_00, 'mason')]));
    expect(f).toMatchObject({ costs: 0, paidOut: 30000_00, cash: -30000_00 });
  });

  it('shows a client overpayment as a negative balance', () => {
    expect(siteFigures(site([entry('client_payment', 1000500_00)])).clientBalance).toBe(-500_00);
  });

  it('allows an agreed amount of zero', () => {
    const f = siteFigures(site([entry('extra', 100)], { agreedPaise: 0 }));
    expect(f).toMatchObject({ contractTotal: 100, clientBalance: 100 });
  });

  it('adds paise exactly', () => {
    // 0.1 + 0.2 in rupees would not be 0.3.
    expect(siteFigures(site([entry('expense', 10), entry('expense', 20)])).costs).toBe(30);
  });

  it('returns to the earlier figures when an entry is deleted', () => {
    const before = site([entry('work', 700_50, 'mason')]);
    const extra = entry('paid', 200_25, 'mason');
    const after = addEntry(before, extra);
    expect(siteFigures(after).owed).toBe(500_25);
    expect(siteFigures(deleteEntry(after, extra.id))).toEqual(siteFigures(before));
  });
});

describe('bookTotals', () => {
  it('adds active sites and keeps finished ones apart', () => {
    const t = bookTotals({ sites: [
      site([entry('client_payment', 1_00)]), site([entry('client_payment', 2_00)], { id: 's2' }),
      site([entry('work', 9_00, 'mason')], { id: 's3', finished: true }),
    ] });
    expect(t.active).toMatchObject({ count: 2, cash: 3_00, toCollect: 1999997_00, owed: 0 });
    expect(t.finished).toMatchObject({ count: 1, owed: 9_00 });
  });

  it('does not let one overpaid client hide what another owes', () => {
    const t = bookTotals({ sites: [
      site([entry('client_payment', 5_00)], { agreedPaise: 0 }), site([], { id: 's2', agreedPaise: 8_00 }),
    ] });
    expect(t.active).toMatchObject({ toCollect: 8_00, clientsPaidExtra: 5_00 });
  });

  it('never mixes made-up sites into real money', () => {
    const sample = site([entry('client_payment', 7_00)], { id: 'x', sample: true });
    expect(bookTotals({ sites: [sample] })).toMatchObject({ sampleOnly: true, active: { count: 1, cash: 7_00 } });
    expect(bookTotals({ sites: [sample, site([])] })).toMatchObject({
      sampleOnly: false, sampleLeftOut: true, active: { count: 1, cash: 0 },
    });
  });
});
