import { describe, expect, it } from 'vitest';
import type { Entry, Site } from '../book';
import { clientStatement, whatsappShareLink, whatsappText } from '../statement';

const site: Site = {
  id: 's1', name: 'House', clientName: 'Asha', agreedPaise: 100000_00, startDate: '2026-11-01',
  people: [{ id: 'p1', name: 'SECRET-MASON', type: 'worker', phone: '9000000001', agreedPaise: 77777_00 }],
  entries: [
    { id: 'e1', kind: 'client_payment', amountPaise: 40000_00, date: '2026-12-02', note: 'UPI' },
    { id: 'e2', kind: 'extra', amountPaise: 5000_00, date: '2026-12-03', note: 'Gate' },
    { id: 'e3', kind: 'work', amountPaise: 33333_00, date: '2026-12-01', personId: 'p1', note: 'SECRET-WORK' },
    { id: 'e4', kind: 'paid', amountPaise: 22222_00, date: '2026-12-01', personId: 'p1', note: 'SECRET-PAID' },
    { id: 'e5', kind: 'expense', amountPaise: 11111_00, date: '2026-12-01', note: 'SECRET-EXPENSE' },
    { id: 'e6', kind: 'client_payment', amountPaise: 10000_00, date: '2026-11-05' },
  ],
};

describe('client statement', () => {
  it('shows the client their side, oldest first', () => {
    expect(clientStatement(site)).toMatchObject({
      agreed: 100000_00, contractTotal: 105000_00, paid: 50000_00, balance: 55000_00,
      payments: [{ id: 'e6' }, { id: 'e1' }], extras: [{ id: 'e2', note: 'Gate' }],
    });
  });

  it('is the same whatever the costs, workers and suppliers are', () => {
    const bare = { ...site, people: [], entries: site.entries.filter((e) => e.kind === 'client_payment' || e.kind === 'extra') };
    expect(clientStatement(site)).toEqual(clientStatement(bare));
    expect(whatsappText(clientStatement(site), '2026-12-24')).toBe(whatsappText(clientStatement(bare), '2026-12-24'));
    expect(JSON.stringify(clientStatement(site))).not.toContain('SECRET');
  });

  it('writes a plain WhatsApp summary', () => {
    expect(whatsappText(clientStatement(site), '2026-12-24').split('\n')).toEqual([
      'Statement for House', 'Client: Asha', 'Up to 24 Dec 2026', '',
      'Agreed amount: Rs 1,00,000', 'Extra work agreed:', '- 03 Dec 2026: Rs 5,000 (Gate)', 'Contract total: Rs 1,05,000', '',
      'Payments received:', '- 05 Nov 2026: Rs 10,000', '- 02 Dec 2026: Rs 40,000 (UPI)', 'Total paid: Rs 50,000', '',
      'Balance left to pay: Rs 55,000',
    ]);
  });

  it('says when the client has paid extra, and marks a sample', () => {
    const text = whatsappText(clientStatement({ ...site, agreedPaise: 0, sample: true }), '2026-12-24');
    expect(text).toContain('Client has paid Rs 45,000 extra');
    expect(text).toMatch(/^SAMPLE: made-up/);
  });

  it('adds up older lines when there are many', () => {
    const many = Array.from({ length: 20 }, (_, i): Entry => ({
      id: `m${i}`, kind: 'client_payment', amountPaise: 100, date: `2026-12-${String(i + 1).padStart(2, '0')}`,
    }));
    const text = whatsappText(clientStatement({ ...site, entries: many }), '2026-12-24');
    expect(text).toContain('- 8 earlier payments: Rs 8\n- 09 Dec 2026: Rs 1');
    expect(text).toContain('Total paid: Rs 20');
  });

  it('makes a link with or without a phone', () => {
    expect(whatsappShareLink('a & b', '919876543210')).toBe('https://wa.me/919876543210?text=a%20%26%20b');
    expect(whatsappShareLink('hi')).toBe('https://wa.me/?text=hi');
  });
});
