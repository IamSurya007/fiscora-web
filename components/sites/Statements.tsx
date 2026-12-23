'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { say } from './say';
import clsx from 'clsx';
import { Copy, MessageCircle, Printer } from 'lucide-react';
import type { Site } from '@/lib/sites/book';
import { siteFigures } from '@/lib/sites/figures';
import { formatDay, formatRs, phoneDigits, today } from '@/lib/sites/format';
import { clientStatement, linesOf, whatsappShareLink, whatsappText, type ClientStatement, type StatementLine } from '@/lib/sites/statement';
import { to } from './nav';
import { SiteFigureRows } from './SiteScreen';
import { BackLink, button, mutedText, Notice, Title } from './ui';
import { ADVANCE_NOTE, PERSON_LABEL, personBalance } from './words';

const printCss = (everyPage: string) => `
@page { size: A4; margin: 16mm 14mm; @top-center { content: "${everyPage}"; font: bold 9pt sans-serif; } }
@media print {
  html, body { background: #fff !important; }
  body { font-size: 11pt; }
  [data-rht-toaster] { display: none !important; }
}`;

/** Names the page, so a saved PDF gets a useful file name. */
function useTitle(title: string) {
  useEffect(() => {
    const before = document.title;
    document.title = title;
    return () => { document.title = before; };
  }, [title]);
}

function PrintButton() {
  return (
    <button type="button" className={button('primary')} onClick={() => window.print()}>
      <Printer size={20} aria-hidden /> Print or save as PDF
    </button>
  );
}

function Sheet({ children }: { children: ReactNode }) {
  return (
    <article className="space-y-5 rounded-xl border border-[#D5DAE5] bg-white p-[16px] sm:p-8 print:rounded-none print:border-0 print:p-0">
      {children}
    </article>
  );
}

const SampleBanner = () => (
  <p className="border-2 border-dashed border-[#0D1B3E] px-3 py-2 text-center font-bold">SAMPLE. Made-up site, people and amounts.</p>
);

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="break-after-avoid text-lg font-bold">{children}</h2>;
}

function Lines({ caption, lines, total, blank }: {
  caption: string;
  lines: { id: string; date?: string; what: string; amount: number }[];
  total?: [label: string, amount: number];
  blank?: string;
}) {
  if (!lines.length && !total) return <p className={mutedText}>{blank}</p>;
  // Rows that wrap, not a table: with large text a table would run off the side.
  return (
    <dl aria-label={caption}>
      {lines.map((l) => (
        <div key={l.id} className="flex break-inside-avoid flex-wrap justify-between gap-x-3 border-b border-[#D5DAE5] py-1.5">
          <dt className="min-w-0 [overflow-wrap:anywhere]">
            {l.what}{l.date && <span className={clsx('block text-sm', mutedText)}>{formatDay(l.date)}</span>}
          </dt>
          <dd className="ml-auto whitespace-nowrap tabular-nums">{formatRs(l.amount)}</dd>
        </div>
      ))}
      {total && (
        <div className="flex break-inside-avoid flex-wrap justify-between gap-x-3 py-2 font-bold">
          <dt>{total[0]}</dt>
          <dd className="ml-auto whitespace-nowrap tabular-nums">{formatRs(total[1])}</dd>
        </div>
      )}
    </dl>
  );
}

const named = (lines: StatementLine[], name: string) => lines.map((l) => ({ ...l, what: l.note ?? name }));

/** Takes only the client's side of the site, never the site itself. */
function ClientSheet({ statement: s, upTo }: { statement: ClientStatement; upTo: string }) {
  return (
    <Sheet>
      {s.sample && <SampleBanner />}
      <header>
        <Title>Client statement</Title>
        <p className="text-lg font-semibold [overflow-wrap:anywhere]">{s.siteName}</p>
        <p className="[overflow-wrap:anywhere]">Client: {s.clientName}</p>
        <p className={mutedText}>Started {formatDay(s.startDate)}. Up to {formatDay(upTo)}.</p>
      </header>
      <div className="rounded-xl border-2 border-[#0D1B3E] p-[12px]">
        {s.balance < 0 ? (
          <p className="text-xl font-bold">Client has paid {formatRs(-s.balance)} extra</p>
        ) : (
          <><p>Balance left to pay</p><p className="text-[length:min(1.5rem,7.5vw)] font-bold tabular-nums print:text-2xl">{formatRs(s.balance)}</p></>
        )}
        <p>Contract total {formatRs(s.contractTotal)}, paid {formatRs(s.paid)}</p>
      </div>
      <section className="space-y-1">
        <Heading>What was agreed</Heading>
        <Lines
          caption="Agreed amount and extra work"
          lines={[
            { id: 'agreed', what: 'Agreed amount', amount: s.agreed },
            ...s.extras.map((l) => ({ ...l, what: l.note ? `Extra: ${l.note}` : 'Extra work' })),
          ]}
          total={['Contract total', s.contractTotal]}
        />
      </section>
      <section className="space-y-1">
        <Heading>What was paid</Heading>
        <Lines caption="Payments from the client" lines={named(s.payments, 'Payment')} total={['Total paid', s.paid]} />
      </section>
    </Sheet>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false; // not allowed, or not an https page
  }
}

export function ClientStatementScreen({ site }: { site: Site }) {
  const statement = clientStatement(site);
  const upTo = today();
  const text = whatsappText(statement, upTo);
  const [copyFailed, setCopyFailed] = useState(false);
  useTitle(`Client statement - ${site.name}`);

  return (
    <div className="space-y-4">
      <style>{printCss('')}</style>
      <BackLink href={to.site(site.id)}>{site.name}</BackLink>
      <div className="space-y-4 print:hidden">
        <Notice>This page is safe to show the client. It has only the agreed amount, extras, their payments and the balance.</Notice>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <PrintButton />
          <a href={whatsappShareLink(text, site.clientPhone && phoneDigits(site.clientPhone))} target="_blank" rel="noopener noreferrer" className={button()}>
            <MessageCircle size={20} aria-hidden /> Send on WhatsApp
          </a>
          <button
            type="button"
            className={button()}
            onClick={async () => {
              const copied = await copyText(text);
              setCopyFailed(!copied);
              if (copied) say('Text copied');
            }}
          >
            <Copy size={20} aria-hidden /> Copy the text
          </button>
        </div>
      </div>
      <ClientSheet statement={statement} upTo={upTo} />
      <details className="rounded-xl border border-[#D5DAE5] bg-white p-4 print:hidden" open={copyFailed || undefined}>
        <summary className="min-h-6 cursor-pointer font-semibold">See the WhatsApp text</summary>
        {copyFailed && <p className="mt-2">The browser did not allow copying. Press and hold the text to copy it.</p>}
        <pre className="mt-3 select-text whitespace-pre-wrap font-sans [overflow-wrap:anywhere]">{text}</pre>
      </details>
    </div>
  );
}

const PRIVATE = 'PRIVATE. For the owner only. Do not give this to the client.';

export function OwnerStatementScreen({ site }: { site: Site }) {
  const f = siteFigures(site);
  const banner = <p className="bg-[#0D1B3E] px-3 py-2 text-center font-bold text-white [print-color-adjust:exact]">{PRIVATE}</p>;
  useTitle(`PRIVATE owner statement - ${site.name}`);

  return (
    <div className="space-y-4">
      <style>{printCss('PRIVATE. For the owner only.')}</style>
      <BackLink href={to.site(site.id)}>{site.name}</BackLink>
      <div className="flex flex-col gap-2 sm:flex-row print:hidden"><PrintButton /></div>
      <Sheet>
        {banner}
        {site.sample && <SampleBanner />}
        <header>
          <Title>Owner’s statement</Title>
          <p className="text-lg font-semibold [overflow-wrap:anywhere]">{site.name}</p>
          <p className="[overflow-wrap:anywhere]">Client: {site.clientName}{site.clientPhone && `, ${site.clientPhone}`}</p>
          <p className={mutedText}>Started {formatDay(site.startDate)}. Up to {formatDay(today())}.{site.finished && ' Finished.'}</p>
        </header>
        <section className="space-y-2">
          <Heading>Summary</Heading>
          <SiteFigureRows site={site} />
        </section>
        <section className="space-y-3">
          <Heading>Workers and suppliers</Heading>
          {!f.people.length && <p className={mutedText}>No one added.</p>}
          {f.people.map(({ person, work, paid, balance }) => (
            <div key={person.id} className="space-y-1">
              <div className="break-inside-avoid break-after-avoid">
                <h3 className="font-bold [overflow-wrap:anywhere]">
                  {person.name} <span className={clsx('font-normal', mutedText)}>({PERSON_LABEL[person.type]}{person.phone && `, ${person.phone}`})</span>
                </h3>
                <p><strong>{personBalance(balance)}.</strong> {balance < 0 && ADVANCE_NOTE}</p>
                <p>
                  {person.agreedPaise && `Agreed ${formatRs(person.agreedPaise)}. `}Bills or work done {formatRs(work)}. Paid {formatRs(paid)}.
                </p>
              </div>
              <Lines
                caption={`Entries for ${person.name}`}
                blank="No entries."
                lines={[
                  ...linesOf(site, 'work', person.id).map((l) => ({ ...l, what: `Bill or work: ${l.note ?? 'no note'}` })),
                  ...linesOf(site, 'paid', person.id).map((l) => ({ ...l, what: `Paid: ${l.note ?? 'no note'}` })),
                ].sort((a, b) => a.date.localeCompare(b.date))}
              />
            </div>
          ))}
        </section>
        <section className="space-y-1">
          <Heading>Other site expenses</Heading>
          <Lines caption="Other site expenses" lines={named(linesOf(site, 'expense'), 'Expense')} total={['Total', f.expenses]} />
        </section>
        <section className="space-y-1">
          <Heading>Extra work agreed with the client</Heading>
          <Lines caption="Extra work" lines={named(linesOf(site, 'extra'), 'Extra work')} total={['Total', f.extras]} />
        </section>
        <section className="space-y-1">
          <Heading>Client payments</Heading>
          <Lines caption="Client payments" lines={named(linesOf(site, 'client_payment'), 'Payment')} total={['Total', f.clientPaid]} />
        </section>
        {banner}
      </Sheet>
    </div>
  );
}
