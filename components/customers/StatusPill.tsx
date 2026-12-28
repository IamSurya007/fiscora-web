import { StatusPill } from '@/components/ui/Card';
import type { InvoiceStatus } from '@/lib/ledger';

export const invoiceStatus = { draft: 'Draft', sent: 'Unpaid', paid: 'Paid' } as const;
const tones = { draft: 'plain', sent: 'warning', paid: 'success' } as const;

export default function InvoiceStatusPill({ status }: { status: InvoiceStatus }) {
  return <StatusPill tone={tones[status] ?? 'plain'}>{invoiceStatus[status] ?? status}</StatusPill>;
}
