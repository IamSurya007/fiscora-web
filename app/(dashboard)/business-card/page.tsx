'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Copy, Download, ExternalLink, RefreshCw, Share2, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { apiError } from '@/lib/ledger';
import { buildVCard, CARD_THEMES, cardPath, cardTitle, vCardFileName, type BusinessCard, type CardTheme } from '@/lib/card';
import CardFace from '@/components/card/CardFace';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { SkeletonCard } from '@/components/ui/Skeleton';

type TextField = 'name' | 'title' | 'businessName' | 'tagline' | 'phone' | 'email' | 'website' | 'address' | 'upiId' | 'gstin';

const FIELDS: { key: TextField; label: string; max: number; hint?: string; placeholder?: string; type?: string }[] = [
  { key: 'name', label: 'Your name', max: 80 },
  { key: 'title', label: 'Role', max: 80, placeholder: 'Owner' },
  { key: 'businessName', label: 'Business name', max: 120 },
  { key: 'website', label: 'Website', max: 200, placeholder: 'yourshop.in' },
  { key: 'phone', label: 'Mobile', max: 16, type: 'tel', placeholder: '98765 43210' },
  { key: 'email', label: 'Email', max: 160, type: 'email' },
  { key: 'tagline', label: 'What you do', max: 160, placeholder: 'Home-style catering for small events' },
  { key: 'address', label: 'Address', max: 300 },
  { key: 'upiId', label: 'UPI ID', max: 100, placeholder: 'name@bank', hint: 'Lets people pay you from the card. Leave empty to hide it.' },
  { key: 'gstin', label: 'GSTIN', max: 15, hint: 'Leave empty to hide it.' },
];

function download(name: string, href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
}

/** Digital business card: edit it, then share it by QR code, contact file or link. */
export default function BusinessCardPage() {
  const [saved, setSaved] = useState<BusinessCard | null>(null);
  const [form, setForm] = useState<BusinessCard | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<'save' | 'publish' | 'reset' | null>(null);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const load = useCallback(() => {
    api
      .get<BusinessCard>('/business-card')
      .then((r) => { setSaved(r.data); setForm(r.data); setFailed(false); })
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  if (failed) {
    return (
      <div className="card p-8 text-center text-sm text-[#7B8399] space-y-3">
        <p>Could not load your card.</p>
        <Button size="sm" variant="secondary" onClick={load}>Try again</Button>
      </div>
    );
  }
  if (!form || !saved) {
    return <div className="grid lg:grid-cols-2 gap-6"><SkeletonCard lines={8} /><SkeletonCard lines={5} /></div>;
  }

  const dirty = !saved.saved || FIELDS.some(({ key }) => (form[key] ?? '') !== (saved[key] ?? '')) || form.theme !== saved.theme;
  const empty = !form.name?.trim() && !form.businessName?.trim();
  const link = saved.isPublic && saved.slug ? `${window.location.origin}${cardPath(saved.slug)}` : null;
  // Until it is published the QR holds the contact itself, which works offline.
  const vCard = buildVCard(saved, link);
  const qrValue = link ?? vCard;

  const send = async (kind: 'save' | 'publish' | 'reset', run: () => Promise<{ data: BusinessCard }>, done: string) => {
    setBusy(kind);
    try {
      const { data } = await run();
      setSaved(data);
      setForm(data);
      toast.success(done);
    } catch (err) {
      toast.error(apiError(err, 'Could not save your card'));
    } finally {
      setBusy(null);
    }
  };

  const body = () => ({ ...Object.fromEntries(FIELDS.map(({ key }) => [key, form[key]?.trim() || null])), theme: form.theme });
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void send('save', () => api.put('/business-card', body()), 'Card saved');
  };
  const publish = (isPublic: boolean) =>
    send('publish', () => api.put('/business-card', { ...body(), isPublic }), isPublic ? 'Your card is live' : 'Link turned off');
  const reset = () => {
    if (!window.confirm('Make a new link? The current link and any QR codes you have printed will stop working.')) return;
    void send('reset', () => api.post('/business-card/reset-link'), 'New link ready');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link!);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy. Select the link and copy it.');
    }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    // Closing the share sheet rejects; that is not an error.
    await navigator.share({ title: cardTitle(saved), url: link! }).catch(() => {});
  };
  const saveContact = () => {
    const url = URL.createObjectURL(new Blob([vCard], { type: 'text/vcard' }));
    download(vCardFileName(saved), url);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-bold text-[#0D1B3E]">Business card</h1>
        <p className="text-sm text-[#7B8399] mt-1">Share your contact details with a QR code, a contact file or a link</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <form onSubmit={save} className="card p-5 space-y-4 order-2 lg:order-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIELDS.map(({ key, label, max, hint, placeholder, type }) => (
              <div key={key} className={key === 'tagline' || key === 'address' ? 'sm:col-span-2' : undefined}>
                <Input
                  id={`card-${key}`}
                  label={label}
                  hint={hint}
                  placeholder={placeholder}
                  maxLength={max}
                  inputMode={type === 'tel' ? 'tel' : undefined}
                  value={form[key] ?? ''}
                  onChange={(e) => setForm({ ...form, [key]: key === 'gstin' ? e.target.value.toUpperCase() : e.target.value })}
                />
              </div>
            ))}
          </div>
          <fieldset>
            <legend className="text-xs font-medium text-[#7B8399] mb-2">Colour</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CARD_THEMES) as CardTheme[]).map((key) => {
                const t = CARD_THEMES[key];
                return (
                  <label key={key} className="cursor-pointer">
                    <input type="radio" name="card-theme" className="peer sr-only" checked={form.theme === key} onChange={() => setForm({ ...form, theme: key })} />
                    <span className="flex items-center gap-2 rounded-full border border-[#E4E7EF] py-1 pl-1 pr-3 text-xs text-[#0D1B3E] peer-checked:border-[#3D7FE8] peer-checked:ring-1 peer-checked:ring-[#3D7FE8] peer-focus-visible:ring-2">
                      <span className="h-6 w-6 rounded-full border border-[#E4E7EF]" style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})` }} />
                      {t.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div className="flex items-center justify-end gap-3">
            {empty && <p className="text-xs text-[#C0293E]">Add your name or business name</p>}
            <Button type="submit" loading={busy === 'save'} disabled={!dirty || empty || busy !== null}>Save card</Button>
          </div>
        </form>

        <div className="space-y-4 order-1 lg:order-2">
          <CardFace card={{ ...form, phone: form.phone?.replace(/\D/g, '').slice(-10) || null }} />

          {!saved.saved ? (
            <p className="card p-4 text-sm text-[#7B8399]">We filled this in from your business profile. Check it and save to get your QR code.</p>
          ) : (
            <div className="card p-5 space-y-4">
              {dirty && <p className="text-xs text-[#7B8399]">Save your changes to update the QR code and link.</p>}
              <div className="flex flex-col sm:flex-row gap-5">
                <div className="self-center rounded-xl border border-[#E4E7EF] bg-white p-3 shrink-0">
                  <QRCodeSVG value={qrValue} size={148} fgColor="#0D1B3E" level="M" title="QR code for your business card" />
                  {/* Larger copy with a white margin, for printing. */}
                  <QRCodeCanvas ref={qrRef} value={qrValue} size={1024} marginSize={4} level="M" className="!hidden" />
                </div>
                <div className="space-y-3 min-w-0">
                  <p className="text-sm text-[#0D1B3E]">
                    {link ? 'Scanning opens your card online. It always shows your latest details.' : 'Scanning adds you to their contacts. It works without internet.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => qrRef.current && download('business-card-qr.png', qrRef.current.toDataURL('image/png'))}>
                      <Download size={14} /> QR image
                    </Button>
                    <Button size="sm" variant="secondary" onClick={saveContact}><UserPlus size={14} /> Contact file</Button>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#E4E7EF] pt-4 space-y-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-[#3D7FE8]"
                    checked={saved.isPublic}
                    disabled={busy !== null || empty}
                    onChange={(e) => publish(e.target.checked)}
                  />
                  <span>
                    <span className="block text-sm font-medium text-[#0D1B3E]">Share with a link</span>
                    <span className="block text-xs text-[#7B8399]">Anyone with the link can see everything on this card. Your accounts and transactions stay private.</span>
                  </span>
                </label>
                {link && (
                  <>
                    <p className="rounded-lg bg-[#F0F2F6] px-3 py-2 text-xs text-[#0D1B3E] break-all">{link}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={share}><Share2 size={14} /> Share</Button>
                      <Button size="sm" variant="secondary" onClick={copy}><Copy size={14} /> Copy link</Button>
                      <Button size="sm" variant="ghost" onClick={() => window.open(link, '_blank', 'noopener')}><ExternalLink size={14} /> Open</Button>
                      <Button size="sm" variant="ghost" onClick={reset} loading={busy === 'reset'}><RefreshCw size={14} /> New link</Button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
