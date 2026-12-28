'use client';

import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';

/** A closed group under a list, such as "Paid (3)". */
export default function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <h2>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="tap inline-flex h-9 items-center gap-1 rounded-full px-1 text-meta font-medium text-text-secondary hover:text-navy">
          {title}
          <ChevronDown size={16} aria-hidden className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
      </h2>
      {open && <div className="mt-2">{children}</div>}
    </section>
  );
}

/** The heading and cards of one group of loans or investments. */
export const CardGroup = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title}>
    <h2 className="mb-2 px-1 text-meta font-medium text-text-secondary">{title}</h2>
    <Cards>{children}</Cards>
  </section>
);

export const Cards = ({ children }: { children: ReactNode }) => (
  <ul className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(auto-fill,minmax(340px,1fr))] md:gap-4">{children}</ul>
);
