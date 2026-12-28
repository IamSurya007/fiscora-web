'use client';

import clsx from 'clsx';
import { Copy, Download, ExternalLink, RefreshCw, Share2, UserPlus } from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { useRef, useState, type FormEvent } from 'react';
import CardFace from '@/components/card/CardFace';
import PageHeader from '@/components/layout/PageHeader';
import Button from '@/components/ui/Button';
import { SectionCard } from '@/components/ui/Card';
import { confirmAction } from '@/components/ui/confirm';
import { Input, Switch } from '@/components/ui/Field';
import Menu from '@/components/ui/Menu';
import { Async, RowsSkeleton } from '@/components/ui/States';
import api, { apiMessage } from '@/lib/api';
import { buildVCard, CARD_THEMES, cardPath, cardTitle, vCardFileName, type BusinessCard, type CardTheme } from '@/lib/card';
import { notify } from '@/lib/notify';
import { useGet } from '@/lib/useGet';

type TextField = 'name' | 'title' | 'businessName' | 'tagline' | 'phone' | 'email' | 'website' | 'address' | 'upiId' | 'gstin';

const FIELDS: { key: TextField; label: string; max: number; hint?: string; placeholder?: string; type?: 'tel' | 'email' | 'url' }[] = [
  { key: 'name', label: 'Your name', max: 80 },
  { key: 'title', label: 'Role', max: 80, placeholder: 'Owner' },
  { key: 'businessName', label: 'Business name', max: 120 },
  { key: 'website', label: 'Website', max: 200, placeholder: 'yourshop.in', type: 'url' },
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
export default function BusinessCardView() {
  const query = useGet<BusinessCard>('/business-card');
  return (
    <>
      <PageHeader title="Business card" />
      {query.data ? (
        <Editor saved={query.data} onSaved={(card) => query.setData(() => card)} />
      ) : (
        <div className="card py-3">
          <Async query={query} what="your business card" skeleton={<RowsSkeleton rows={6} />}>{() => null}</Async>
        </div>
      )}
    </>
  );
}

function Editor({ saved, onSaved }: { saved: BusinessCard; onSaved: (card: BusinessCard) => void }) {
  const [form, setForm] = useState(saved);
  const [busy, setBusy] = useState<'save' | 'publish' | 'reset' | null>(null);
  const [error, setError] = useState<string>();
  const qrRef = useRef<HTMLCanvasElement>(null);

  const dirty = !saved.saved || FIELDS.some(({ key }) => (form[key] ?? '') !== (saved[key] ?? '')) || form.theme !== saved.theme;
  const empty = !form.name?.trim() && !form.businessName?.trim();
  const link = saved.isPublic && saved.slug ? `${window.location.origin}${cardPath(saved.slug)}` : null;
  // Until it is published the QR holds the contact itself, which works offline.
  const vCard = buildVCard(saved, link);
  const qrValue = link ?? vCard;

  const send = async (kind: 'save' | 'publish' | 'reset', run: () => Promise<{ data: BusinessCard }>, done: string) => {
    if (busy) return;
    setBusy(kind);
    setError(undefined);
    try {
      const { data } = await run();
      onSaved(data);
      setForm(data);
      notify.success(done);
    } catch (err) {
      const message = apiMessage(err, "Couldn't save your card. Your changes are still here.");
      if (kind === 'save') setError(message);
      else notify.error(message);
    } finally {
      setBusy(null);
    }
  };

  const body = () => ({ ...Object.fromEntries(FIELDS.map(({ key }) => [key, form[key]?.trim() || null])), theme: form.theme });
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (empty) return setError('Add your name or business name.');
    void send('save', () => api.put('/business-card', body()), 'Card saved');
  };
  const publish = (isPublic: boolean) =>
    send('publish', () => api.put('/business-card', { ...body(), isPublic }), isPublic ? 'Your card is live' : 'Link turned off');
  const reset = async () => {
    const sure = await confirmAction({
      title: 'Make a new link?',
      body: 'The current link and any QR codes you have printed will stop working.',
      confirmLabel: 'Make new link',
      danger: true,
    });
    if (sure) void send('reset', () => api.post('/business-card/reset-link'), 'New link ready');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link!);
      notify.success('Link copied');
    } catch {
      notify.error("Couldn't copy. Select the link and copy it.");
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
    <div className="grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-2">
      <form noValidate onSubmit={save} aria-label="Your card" className="card space-y-3.5 p-4 max-lg:order-2">
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {FIELDS.map(({ key, label, max, hint, placeholder, type }) => (
            <Input
              key={key}
              id={`card-${key}`}
              className={key === 'tagline' || key === 'address' ? 'md:col-span-2' : undefined}
              label={label}
              hint={hint}
              placeholder={placeholder}
              maxLength={max}
              inputMode={type}
              autoComplete="off"
              value={form[key] ?? ''}
              onChange={(e) => {
                setForm({ ...form, [key]: key === 'gstin' ? e.target.value.toUpperCase() : e.target.value });
                setError(undefined);
              }}
            />
          ))}
        </div>
        <fieldset>
          <legend className="mb-2 text-meta font-medium text-text-secondary">Colour</legend>
          <div className="flex flex-wrap gap-2 pointer-coarse:gap-y-3">
            {(Object.keys(CARD_THEMES) as CardTheme[]).map((key) => {
              const t = CARD_THEMES[key];
              return (
                <label key={key} className="tap relative cursor-pointer">
                  <input type="radio" name="card-theme" className="peer sr-only" checked={form.theme === key} onChange={() => setForm({ ...form, theme: key })} />
                  <span
                    className={clsx(
                      'flex h-8 items-center gap-2 rounded-full pl-1 pr-3 text-meta font-medium peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-link',
                      form.theme === key ? 'bg-navy text-white' : 'bg-input-fill',
                    )}
                  >
                    <span className="size-6 rounded-full border border-border-light" style={{ background: t.from }} />
                    {t.label}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p role="alert" className="min-w-0 flex-1 text-meta text-expense-red empty:hidden">{error}</p>
          <Button type="submit" loading={busy === 'save'} disabled={!dirty || busy !== null} id="card-save-btn">Save card</Button>
        </div>
      </form>

      <div className="space-y-3 md:space-y-4 lg:sticky lg:top-4">
        <CardFace card={{ ...form, phone: form.phone?.replace(/\D/g, '').slice(-10) || null }} />

        {!saved.saved ? (
          <p className="card p-4 text-text-secondary">We filled this in from your business profile. Check it and save to get your QR code.</p>
        ) : (
          <SectionCard
            title="Share"
            action={link && <Menu label="Actions for the link" items={[{ label: 'New link', icon: RefreshCw, disabled: busy !== null, onSelect: () => void reset() }]} />}
          >
            <div className="space-y-4 px-4 pb-4 pt-1">
              {dirty && <p className="text-meta text-text-secondary">Save your changes to update the QR code and link.</p>}
              <div className="flex flex-wrap items-center gap-4">
                <div className="mx-auto shrink-0 sm:mx-0">
                  <QRCodeSVG value={qrValue} size={148} fgColor="currentColor" level="M" title="QR code for your business card" />
                  {/* Larger copy with a white margin, for printing. */}
                  <QRCodeCanvas ref={qrRef} value={qrValue} size={1024} marginSize={4} level="M" className="hidden!" />
                </div>
                <div className="min-w-0 flex-1 basis-48 space-y-3">
                  <p>{link ? 'Scanning opens your card online. It always shows your latest details.' : 'Scanning adds you to their contacts. It works without internet.'}</p>
                  <div className="flex flex-wrap gap-2 pointer-coarse:gap-y-3">
                    <Button type="button" size="sm" variant="secondary" onClick={() => qrRef.current && download('business-card-qr.png', qrRef.current.toDataURL('image/png'))}>
                      <Download size={14} aria-hidden /> QR image
                    </Button>
                    <Button type="button" size="sm" variant="secondary" onClick={saveContact}>
                      <UserPlus size={14} aria-hidden /> Contact file
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-border-light pt-3">
                <Switch
                  id="card-public"
                  label="Share with a link"
                  hint="Anyone with the link can see everything on this card. Your accounts and transactions stay private."
                  checked={saved.isPublic}
                  disabled={busy !== null || empty}
                  onChange={(on) => void publish(on)}
                />
                {link && (
                  <>
                    <p className="rounded-field bg-input-fill px-3 py-2 text-meta break-all">{link}</p>
                    <div className="flex flex-wrap gap-2 pointer-coarse:gap-y-3">
                      <Button type="button" size="sm" variant="secondary" onClick={() => void share()}><Share2 size={14} aria-hidden /> Share</Button>
                      <Button type="button" size="sm" variant="secondary" onClick={() => void copy()}><Copy size={14} aria-hidden /> Copy link</Button>
                      <Button type="button" size="sm" variant="secondary" onClick={() => window.open(link, '_blank', 'noopener')}><ExternalLink size={14} aria-hidden /> Open</Button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </SectionCard>
        )}
      </div>
    </div>
  );
}
