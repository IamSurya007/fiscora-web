'use client';

import { Download, Info } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import PageHeader from '@/components/layout/PageHeader';
import Amount, { HeroAmount } from '@/components/ui/Amount';
import Button from '@/components/ui/Button';
import { Row, Rows, SectionCard, Stat, Stats } from '@/components/ui/Card';
import { FilterSelect, Input, Select, Switch } from '@/components/ui/Field';
import ProgressBar from '@/components/ui/ProgressBar';
import { Async, RowsSkeleton, StatsSkeleton } from '@/components/ui/States';
import { useFormatINR, useHideAmounts } from '@/context/HideAmountsContext';
import api, { apiMessage } from '@/lib/api';
import { parseNumber, toPaise } from '@/lib/amount';
import { fullDay, istToday, shortDay } from '@/lib/dates';
import { notify } from '@/lib/notify';
import { fyOf, previousFy, type AdvanceTaxDate, type TaxMeter, type TaxProfile, type TaxSummary } from '@/lib/tax';
import { useGet } from '@/lib/useGet';
import { useSave } from '@/lib/useSave';

const REGIMES: { value: TaxProfile['regime']; label: string }[] = [
  { value: '44ADA', label: '44ADA, professionals (50% presumptive)' },
  { value: '44AD', label: '44AD, business (6% / 8% presumptive)' },
  { value: 'regular', label: 'Regular (books of account)' },
];

export default function TaxView() {
  const current = fyOf();
  const [fy, setFy] = useState(current);
  const [downloading, setDownloading] = useState(false);
  const query = useGet<TaxSummary>('/tax/summary', { fy });
  const s = query.data;

  const downloadCsv = async () => {
    setDownloading(true);
    try {
      const r = await api.get<Blob>('/tax/export', { params: { fy }, responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiscora-tax-${fy}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      // An error to a file request comes back as a file too, so its text is not readable here.
      notify.error(apiMessage({ ...(err as object), response: { status: (err as { response?: { status?: number } }).response?.status } }, "Couldn't download the file. Try again."));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Tax"
        action={
          <Button type="button" onClick={() => void downloadCsv()} loading={downloading} id="tax-export-btn">
            {!downloading && <Download size={16} aria-hidden />}
            <span className="max-[479px]:sr-only"><span className="sr-only">Download </span>CSV for CA</span>
          </Button>
        }
      />
      <div className="space-y-3 md:space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <FilterSelect
            id="tax-year"
            label="Financial year"
            options={[current, previousFy(current), previousFy(previousFy(current))].map((f) => ({ value: f, label: `FY ${f}` }))}
            value={fy}
            onChange={setFy}
          />
          <p className="flex min-w-0 flex-1 basis-64 items-start gap-1.5 text-caption text-text-secondary">
            <Info size={14} aria-hidden className="mt-px shrink-0" />
            Estimates only, not tax advice. Limits and rates come from secondary sources. Check them on incometax.gov.in or cbic-gst.gov.in, or with your CA, before filing or paying.
          </p>
        </div>

        <section aria-label="Set aside" className="card p-4">
          <Async query={query} what="your tax summary" skeleton={<div className="min-h-55 sm:min-h-32"><StatsSkeleton stats={3} /></div>}>
            {(d) => (
              <>
                <p className="text-caption text-text-secondary">Set aside for tax ({d.setAside.percent}%)</p>
                <HeroAmount value={d.setAside.amount} />
                <p className="text-caption text-text-secondary">Suggested, of business receipts {fy === current ? `so far (1 Apr to ${shortDay(istToday())})` : '(1 Apr to 31 Mar)'}</p>
                <Stats className="mt-4">
                  <Stat label={`Gross receipts (${d.receipts.count}), with TDS`}><Amount value={d.receipts.gross} /></Stat>
                  <Stat label="In cash">
                    <Amount value={d.receipts.cash} /> <span className="text-caption font-normal text-text-secondary">{(d.receipts.cashShare * 100).toFixed(1)}%</span>
                  </Stat>
                  <Stat label={d.presumptiveIncome === null ? 'Taxable income' : `Presumptive income, section ${d.regime}`}>
                    {d.presumptiveIncome === null ? <span className="font-normal text-text-secondary">From your books</span> : <Amount value={d.presumptiveIncome} />}
                  </Stat>
                </Stats>
              </>
            )}
          </Async>
        </section>

        {!query.error && (
          <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-2">
            <div className="space-y-3 md:space-y-4">
              <SectionCard title="Limits">
                {s ? <div className="space-y-4 px-4 pb-4 pt-1">{s.meters.map((m) => <Meter key={m.key} meter={m} />)}</div> : <RowsSkeleton rows={2} />}
              </SectionCard>
              <SectionCard title="TDS deducted by clients" action={s && <Amount value={s.tds.total} className="text-stat text-navy" />}>
                {s ? <Tds tds={s.tds} /> : <RowsSkeleton rows={2} />}
              </SectionCard>
            </div>
            <SectionCard title="Advance tax">{s ? <AdvanceTax tax={s.advanceTax} /> : <RowsSkeleton rows={4} />}</SectionCard>
          </div>
        )}

        {s && <Profile profile={s.profile} onSaved={query.reload} />}
      </div>
    </>
  );
}

const levelText = { ok: 'text-text-secondary', warning: 'text-warning-text', exceeded: 'text-expense-red' } as const;

function Meter({ meter: m }: { meter: TaxMeter }) {
  const { hidden } = useHideAmounts();
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-x-3">
        <span>{m.label}</span>
        <span className={levelText[m.level]}>
          <Amount value={m.value} /> of <Amount value={m.limit} />
          {!hidden && `, ${m.percent}%`}
        </span>
      </div>
      <ProgressBar className="mt-2" label={m.label} value={m.percent} over={m.level === 'exceeded'} hideValue={hidden} />
      {/* The server's message can hold amounts of its own. */}
      {m.message && !hidden && <p className={`mt-1.5 text-caption ${levelText[m.level]}`}>{m.message}</p>}
    </div>
  );
}

function Tds({ tds }: { tds: TaxSummary['tds'] }) {
  const formatINR = useFormatINR();
  return (
    <>
      <p className="px-4 pb-2 text-caption text-text-secondary">
        Check this against Form 26AS or AIS. Professional fees usually carry {toPaise(tds.rate * 100)}% TDS (194J) once a client pays you over {formatINR(tds.thresholdPerPayer)} in
        the year. Record TDS on a business income transaction.
      </p>
      {tds.byPayer.length === 0 ? (
        <p className="px-4 pb-4 text-text-secondary">No business receipts yet this year.</p>
      ) : (
        <Rows plain>
          {tds.byPayer.map((p) => (
            <Row
              key={p.payer}
              title={p.payer}
              caption={p.checkTds ? <span className="text-warning-text">Over the limit, no TDS recorded</span> : undefined}
              value={<Amount value={p.gross} />}
              valueCaption={<>TDS <Amount value={p.tds} /></>}
            />
          ))}
        </Rows>
      )}
    </>
  );
}

function AdvanceTax({ tax: a }: { tax: TaxSummary['advanceTax'] }) {
  const today = istToday();
  const timeline = (dates: AdvanceTaxDate[], own: boolean) => (
    <ol>
      {dates.map((d) => {
        const next = own && a.next?.date === d.date;
        const past = d.date < today;
        return (
          <li
            key={d.date}
            className={`flex min-h-10 flex-wrap items-center justify-between gap-x-3 border-t border-border-light py-2 ${past ? 'text-text-secondary' : next ? 'font-medium' : ''}`}
          >
            <span>
              {fullDay(d.date)}
              {past ? ', passed' : next ? ', next' : ''}
            </span>
            <span className="text-right">
              {d.cumulativePercent}% in all
              {next && <>, about <Amount value={toPaise((a.estimatedAnnualTax * d.cumulativePercent) / 100)} /></>}
            </span>
          </li>
        );
      })}
    </ol>
  );
  return (
    <div className="space-y-4 px-4 pb-4 pt-1">
      <div>
        <p className="text-caption text-text-secondary">Estimated tax for the year</p>
        <p className="text-stat"><Amount value={a.estimatedAnnualTax} /></p>
        <p className="mt-1 text-caption text-text-secondary">
          Receipts projected to the end of the year × your set-aside %.
          {!a.applies && ' Below ₹10,000, advance tax usually does not apply.'}
        </p>
      </div>
      <div>
        <h3 className="pb-2 font-medium">{a.presumptiveRule ? 'Your schedule: all by 15 March (44AD, 44ADA)' : 'Your schedule: regular instalments'}</h3>
        {timeline(a.schedule, true)}
      </div>
      <div>
        <h3 className="pb-2 text-text-secondary">{a.presumptiveRule ? 'Regular instalments (optional for you)' : 'Presumptive rule (only for 44AD and 44ADA)'}</h3>
        {timeline(a.presumptiveRule ? a.regularSchedule : a.presumptiveSchedule, false)}
      </div>
      <p className="text-caption text-text-secondary">Amounts are before any advance tax or TDS already paid.</p>
    </div>
  );
}

function Profile({ profile, onSaved }: { profile: TaxProfile; onSaved: () => void }) {
  const [form, setForm] = useState(() => ({ ...profile, setAsidePercent: String(profile.setAsidePercent) }));
  const [saved, setSaved] = useState(profile.saved);
  const [problem, setProblem] = useState<string>();
  const { busy, error, save } = useSave();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const percent = parseNumber(form.setAsidePercent);
    if (percent === undefined || !(percent >= 0 && percent <= 100)) return setProblem('Enter a number from 0 to 100');
    void save(async () => {
      const { regime, businessType, gstRegistered } = form;
      const { data } = await api.put<TaxProfile>('/tax/profile', { regime, businessType, setAsidePercent: percent, gstRegistered });
      setForm({ ...data, setAsidePercent: String(data.setAsidePercent) });
      setSaved(true);
      notify.success('Tax profile saved');
      onSaved();
    });
  };

  return (
    <SectionCard title="Tax profile" className="print:hidden">
      <form noValidate onSubmit={submit} className="space-y-3.5 px-4 pb-4 pt-1">
        {!saved && <p className="text-text-secondary">These are the usual settings. Save them to turn on advance tax reminders.</p>}
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <Select id="tax-regime" label="Scheme" options={REGIMES} value={form.regime} onChange={(e) => setForm({ ...form, regime: e.target.value as TaxProfile['regime'] })} />
          <Select
            id="tax-business-type"
            label="You supply"
            options={[{ value: 'services', label: 'Services' }, { value: 'goods', label: 'Goods' }]}
            value={form.businessType}
            onChange={(e) => setForm({ ...form, businessType: e.target.value as TaxProfile['businessType'] })}
          />
          <Input
            id="tax-set-aside"
            label="Set aside, % of receipts"
            inputMode="decimal"
            value={form.setAsidePercent}
            error={problem}
            onChange={(e) => {
              setForm({ ...form, setAsidePercent: e.target.value });
              setProblem(undefined);
            }}
          />
        </div>
        <Switch id="tax-gst" label="Registered for GST" checked={form.gstRegistered} onChange={(gstRegistered) => setForm({ ...form, gstRegistered })} />
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p role="alert" className="min-w-0 flex-1 text-meta text-expense-red empty:hidden">{error}</p>
          <Button type="submit" variant="secondary" loading={busy} id="tax-save-btn">{busy ? 'Saving' : 'Save profile'}</Button>
        </div>
      </form>
    </SectionCard>
  );
}
