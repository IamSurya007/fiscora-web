'use client';

import { useCallback, useEffect, useState } from 'react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { Download, AlertTriangle } from 'lucide-react';
import api from '@/lib/api';
import { formatDate } from '@/lib/formatters';
import { useFormatINR } from '@/context/HideAmountsContext';
import { fyOf, previousFy, type TaxProfile, type TaxSummary, type TaxMeter, type AdvanceTaxDate } from '@/lib/tax';
import { SkeletonCard } from '@/components/ui/Skeleton';

const REGIMES: { value: TaxProfile['regime']; label: string }[] = [
  { value: '44ADA', label: '44ADA — professionals (50% presumptive)' },
  { value: '44AD', label: '44AD — business (6% / 8% presumptive)' },
  { value: 'regular', label: 'Regular (books of account)' },
];

export default function TaxPage() {
  const formatINR = useFormatINR();
  const currentFy = fyOf();
  const [fy, setFy] = useState(currentFy);
  const [summary, setSummary] = useState<TaxSummary | null>(null);
  const [form, setForm] = useState<TaxProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // Callers set `loading` before calling.
  const load = useCallback(
    (which: string) =>
      api
        .get<TaxSummary>('/tax/summary', { params: { fy: which } })
        .then((r) => {
          setSummary(r.data);
          setForm((f) => f ?? r.data.profile);
        })
        .catch(() => toast.error('Failed to load tax summary'))
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    let cancelled = false;
    api
      .get<TaxSummary>('/tax/summary', { params: { fy } })
      .then((r) => {
        if (cancelled) return;
        setSummary(r.data);
        setForm((f) => f ?? r.data.profile);
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load tax summary');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fy]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const { regime, businessType, setAsidePercent, gstRegistered } = form;
      const r = await api.put<TaxProfile>('/tax/profile', { regime, businessType, setAsidePercent, gstRegistered });
      setForm(r.data);
      toast.success('Tax profile saved');
      setLoading(true);
      await load(fy);
    } catch {
      toast.error('Failed to save tax profile');
    } finally {
      setSaving(false);
    }
  }

  async function downloadCsv() {
    setDownloading(true);
    try {
      const r = await api.get<Blob>('/tax/export', { params: { fy }, responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiscora-tax-${fy}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to download CSV');
    } finally {
      setDownloading(false);
    }
  }

  const s = summary;

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0D1B3E]">Tax helper</h1>
          <p className="text-sm text-[#7B8399] mt-1">
            For freelancers and small businesses. Uses your <strong>business</strong> transactions for FY {fy} (1 Apr – 31 Mar).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={fy}
            onChange={(e) => {
              setLoading(true);
              setFy(e.target.value);
            }}
            className="text-sm border border-[#E4E7EF] rounded-lg px-3 py-2 bg-white text-[#0D1B3E]"
            aria-label="Financial year"
          >
            {[currentFy, previousFy(currentFy), previousFy(previousFy(currentFy))].map((f) => (
              <option key={f} value={f}>
                FY {f}
              </option>
            ))}
          </select>
          <button
            onClick={downloadCsv}
            disabled={downloading}
            className="inline-flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-lg bg-[#0D1B3E] text-white disabled:opacity-60"
          >
            <Download size={16} />
            {downloading ? 'Preparing…' : 'Download CSV for CA'}
          </button>
        </div>
      </div>

      <div className="flex gap-2 items-start rounded-lg border border-[#F2C94C] bg-[#FFF8E1] p-3 text-sm text-[#7A5B00]">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <p>
          Estimates only, not tax advice. Limits and rates come from secondary sources — verify on incometax.gov.in /
          cbic-gst.gov.in or with your CA before filing or paying.
        </p>
      </div>

      {loading && !s ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i} lines={1} />
          ))}
        </div>
      ) : s ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat label="Gross business receipts" value={formatINR(s.receipts.gross)} hint={`${s.receipts.count} receipts, incl. TDS`} />
            <Stat
              label="Cash share"
              value={`${(s.receipts.cashShare * 100).toFixed(1)}%`}
              hint={`${formatINR(s.receipts.cash)} in cash`}
            />
            <Stat
              label="Presumptive income (est.)"
              value={s.presumptiveIncome === null ? '—' : formatINR(s.presumptiveIncome)}
              hint={s.presumptiveIncome === null ? 'Regular regime: from your books' : `Section ${s.regime}`}
            />
            <Stat
              label={`Set aside for tax (${s.setAside.percent}%)`}
              value={formatINR(s.setAside.amount)}
              hint="Suggested, of receipts so far"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card p-5 space-y-5">
              <h2 className="text-sm font-semibold text-[#0D1B3E]">Threshold meters</h2>
              {s.meters.map((m) => (
                <MeterRow key={m.key} meter={m} />
              ))}
            </div>
            <AdvanceTaxCard s={s} />
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#0D1B3E]">TDS deducted by clients</h2>
              <span className="text-sm font-semibold text-[#0D1B3E]">{formatINR(s.tds.total)}</span>
            </div>
            <p className="text-xs text-[#7B8399] mb-3">
              Check this against Form 26AS / AIS. Professional fees usually carry {s.tds.rate * 100}% TDS (194J) once a client
              pays you over {formatINR(s.tds.thresholdPerPayer)} in the year. Record TDS on a business income transaction.
            </p>
            {s.tds.byPayer.length === 0 ? (
              <p className="text-sm text-[#7B8399]">No business receipts yet this FY.</p>
            ) : (
              <ul className="divide-y divide-[#E4E7EF] border-t border-[#E4E7EF]">
                {s.tds.byPayer.map((p) => (
                  <li key={p.payer} className="flex justify-between gap-3 py-2.5 text-sm">
                    <span className="text-[#0D1B3E] truncate">
                      {p.payer}
                      {p.checkTds && (
                        <span className="ml-2 text-xs text-[#B26A00]">over threshold, no TDS recorded</span>
                      )}
                    </span>
                    <span className="whitespace-nowrap text-[#0D1B3E]">
                      {formatINR(p.gross)} <span className="text-[#7B8399]">· TDS {formatINR(p.tds)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}

      {form && (
        <form onSubmit={saveProfile} className="card p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#0D1B3E]">Tax profile</h2>
            {!form.saved && <p className="text-xs text-[#7B8399] mt-1">Defaults shown — save to turn on advance-tax reminders.</p>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-sm text-[#0D1B3E] space-y-1">
              <span className="block text-xs text-[#7B8399]">Scheme</span>
              <select
                value={form.regime}
                onChange={(e) => setForm({ ...form, regime: e.target.value as TaxProfile['regime'] })}
                className="w-full border border-[#E4E7EF] rounded-lg px-3 py-2 bg-white"
              >
                {REGIMES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-[#0D1B3E] space-y-1">
              <span className="block text-xs text-[#7B8399]">You supply</span>
              <select
                value={form.businessType}
                onChange={(e) => setForm({ ...form, businessType: e.target.value as TaxProfile['businessType'] })}
                className="w-full border border-[#E4E7EF] rounded-lg px-3 py-2 bg-white"
              >
                <option value="services">Services</option>
                <option value="goods">Goods</option>
              </select>
            </label>
            <label className="text-sm text-[#0D1B3E] space-y-1">
              <span className="block text-xs text-[#7B8399]">Set aside for tax (% of receipts)</span>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={form.setAsidePercent}
                onChange={(e) => setForm({ ...form, setAsidePercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                className="w-full border border-[#E4E7EF] rounded-lg px-3 py-2"
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-[#0D1B3E] sm:mt-6">
              <input
                type="checkbox"
                checked={form.gstRegistered}
                onChange={(e) => setForm({ ...form, gstRegistered: e.target.checked })}
              />
              Registered for GST
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="text-sm font-medium px-4 py-2 rounded-lg bg-[#0D1B3E] text-white disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs text-[#7B8399] mb-1">{label}</p>
      <p className="text-2xl font-bold text-[#0D1B3E]">{value}</p>
      {hint && <p className="text-xs text-[#7B8399] mt-1">{hint}</p>}
    </div>
  );
}

const levelBar = { ok: 'bg-[#1A7A4A]', warning: 'bg-[#E6A100]', exceeded: 'bg-[#C0293E]' } as const;
const levelText = { ok: 'text-[#7B8399]', warning: 'text-[#B26A00]', exceeded: 'text-[#C0293E]' } as const;

function MeterRow({ meter: m }: { meter: TaxMeter }) {
  const formatINR = useFormatINR();
  return (
    <div>
      <div className="flex justify-between text-xs mb-1 gap-3">
        <span className="text-[#0D1B3E]">{m.label}</span>
        <span className={clsx('font-medium whitespace-nowrap', levelText[m.level])}>
          {m.percent}% · {formatINR(m.value)} / {formatINR(m.limit)}
        </span>
      </div>
      <div className="h-2 rounded-full bg-[#F0F2F6] overflow-hidden">
        <div className={clsx('h-full rounded-full', levelBar[m.level])} style={{ width: `${Math.min(100, m.percent)}%` }} />
      </div>
      {m.message && <p className={clsx('text-xs mt-1', levelText[m.level])}>{m.message}</p>}
    </div>
  );
}

function AdvanceTaxCard({ s }: { s: TaxSummary }) {
  const formatINR = useFormatINR();
  const a = s.advanceTax;
  const today = new Date().toISOString().substring(0, 10);
  const timeline = (dates: AdvanceTaxDate[], active: boolean) => (
    <ol className="space-y-2">
      {dates.map((d) => {
        const isNext = active && a.next?.date === d.date;
        const past = d.date < today;
        return (
          <li
            key={d.date}
            className={clsx(
              'flex justify-between text-sm rounded-lg px-3 py-2',
              isNext ? 'bg-[#EEF2FF] font-medium' : '',
              past ? 'text-[#7B8399] line-through' : 'text-[#0D1B3E]'
            )}
          >
            <span>{formatDate(d.date)}</span>
            <span>
              {d.cumulativePercent}% cumulative
              {isNext && ` · ~${formatINR((a.estimatedAnnualTax * d.cumulativePercent) / 100)}`}
            </span>
          </li>
        );
      })}
    </ol>
  );
  return (
    <div className="card p-5 space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-[#0D1B3E]">Advance tax</h2>
        <p className="text-xs text-[#7B8399] mt-1">
          Estimated tax for the year: {formatINR(a.estimatedAnnualTax)} (receipts projected to year end × set-aside %).
          {!a.applies && ' Below ₹10,000, advance tax usually does not apply.'}
        </p>
      </div>
      <div>
        <p className="text-xs font-semibold text-[#0D1B3E] mb-2">
          {a.presumptiveRule ? 'Presumptive (44AD/44ADA): 100% by 15 March — your schedule' : 'Regular instalments — your schedule'}
        </p>
        {timeline(a.schedule, true)}
      </div>
      <div>
        <p className="text-xs text-[#7B8399] mb-2">
          {a.presumptiveRule ? 'Regular instalments (optional for you)' : 'Presumptive rule (only for 44AD/44ADA)'}
        </p>
        {timeline(a.presumptiveRule ? a.regularSchedule : a.presumptiveSchedule, false)}
      </div>
      <p className="text-xs text-[#7B8399]">Amounts are before any advance tax or TDS already paid.</p>
    </div>
  );
}
