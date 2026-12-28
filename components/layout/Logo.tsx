import { Wallet } from 'lucide-react';

export default function Logo() {
  return (
    <span className="flex items-center gap-2 text-base font-semibold text-navy">
      <span aria-hidden className="grid size-6 place-items-center rounded-lg bg-navy text-white">
        <Wallet size={14} />
      </span>
      Fiscora
    </span>
  );
}
