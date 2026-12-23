import { newId, type Entry, type EntryKind, type PersonType, type Site } from './book';
import { toDay } from './format';

const rs = (rupees: number) => rupees * 100;

type SampleEntry = [kind: EntryKind, daysAgo: number, rupees: number, note?: string, person?: number];

interface SampleSite {
  name: string;
  clientName: string;
  agreed: number;
  startedDaysAgo: number;
  people: [name: string, type: PersonType, agreed?: number][];
  entries: SampleEntry[];
}

// Every name and amount here is made up.
const SITES: SampleSite[] = [
  {
    name: 'Two-floor house, Sample Nagar',
    clientName: 'Sample Client A',
    agreed: 1850000,
    startedDaysAgo: 150,
    people: [
      ['Mason (sample)', 'subcontractor', 420000],
      ['Cement and steel shop (sample)', 'supplier'],
      ['Plumber (sample)', 'worker', 90000],
    ],
    entries: [
      ['client_payment', 148, 400000, 'Bank transfer'],
      ['work', 120, 310000, 'Cement and steel, first load', 1],
      ['paid', 118, 250000, 'Bank transfer', 1],
      ['client_payment', 105, 350000, 'UPI'],
      ['work', 90, 220000, 'Ground floor walls and slab', 0],
      ['paid', 88, 200000, 'Cash', 0],
      ['extra', 75, 45000, 'Front gate and higher compound wall'],
      ['expense', 60, 18500, 'Water tanker and scaffolding hire'],
      ['client_payment', 50, 400000, 'Bank transfer'],
      ['work', 40, 140000, 'First floor walls', 0],
      ['paid', 38, 130000, 'UPI', 0],
      ['extra', 30, 28000, 'Better bathroom tiles'],
      ['paid', 12, 20000, 'Advance for pipes', 2],
      ['expense', 6, 7250, 'Transport'],
    ],
  },
  {
    name: 'Flat interior, Example Heights',
    clientName: 'Sample Client B',
    agreed: 720000,
    startedDaysAgo: 60,
    people: [
      ['Carpenter (sample)', 'subcontractor', 260000],
      ['Plywood shop (sample)', 'supplier'],
    ],
    entries: [
      ['client_payment', 58, 200000, 'UPI'],
      ['work', 45, 148000, 'Plywood and laminate', 1],
      ['paid', 44, 100000, 'UPI', 1],
      ['work', 25, 120000, 'Kitchen units', 0],
      ['paid', 24, 90000, 'Cash', 0],
      ['extra', 15, 36000, 'Loft above wardrobe'],
      ['expense', 9, 4800, 'Handles and hinges'],
    ],
  },
];

/** Fresh made-up sites, dated back from `now` so they always look current. */
export function sampleSites(now = new Date()): Site[] {
  const daysAgo = (n: number) => toDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
  return SITES.map((s) => {
    const people = s.people.map(([name, type, agreed]) => ({
      id: newId(),
      name,
      type,
      ...(agreed && { agreedPaise: rs(agreed) }),
    }));
    const entries = s.entries.map(([kind, ago, rupees, note, person]): Entry => ({
      id: newId(),
      kind,
      amountPaise: rs(rupees),
      date: daysAgo(ago),
      ...(note && { note }),
      ...(person !== undefined && { personId: people[person].id }),
    }));
    return {
      id: newId(),
      name: s.name,
      clientName: s.clientName,
      agreedPaise: rs(s.agreed),
      startDate: daysAgo(s.startedDaysAgo),
      sample: true,
      people,
      entries,
    };
  });
}
