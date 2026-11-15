export default function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    draft: 'bg-[#7B8399]/10 text-[#7B8399]',
    sent: 'bg-amber-500/10 text-amber-700',
    paid: 'bg-[#1A7A4A]/10 text-[#1A7A4A]',
  };
  return (
    <span className={`inline-block text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${styles[status] ?? ''}`}>
      {status}
    </span>
  );
}
