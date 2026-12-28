import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, Globe, IndianRupee, Mail, MapPin, MessageCircle, Phone, UserPlus } from 'lucide-react';
import CardFace from '@/components/card/CardFace';
import { cardPath, cardTitle, mapsLink, safeWebsite, upiLink, whatsappLink } from '@/lib/card';
import { getCard } from './getCard';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const card = await getCard((await params).slug).catch(() => null);
  if (!card) return { title: 'Business card', robots: { index: false } };
  const title = cardTitle(card);
  const description =
    [card.title, card.name ? card.businessName : null, card.tagline].filter(Boolean).join(' · ') || 'Digital business card';
  return {
    title,
    description,
    openGraph: { title, description, type: 'profile' },
    // Shared by link, so it should not turn up in search results.
    robots: { index: false, follow: false },
  };
}

/** A published business card. Public: anyone with the link can open it. */
export default async function PublicCardPage({ params }: Props) {
  const { slug } = await params;
  const card = await getCard(slug);
  if (!card) notFound();

  const website = safeWebsite(card.website);
  const links = [
    card.phone && { href: `tel:+91${card.phone}`, label: 'Call', icon: Phone },
    card.phone && { href: whatsappLink(card.phone), label: 'WhatsApp', icon: MessageCircle, external: true },
    card.email && { href: `mailto:${card.email}`, label: 'Email', icon: Mail },
    website && { href: website, label: 'Website', icon: Globe, external: true },
    card.address && { href: mapsLink(card.address), label: 'Directions', icon: MapPin, external: true },
    // The card above does not show the UPI ID.
    card.upiId && { href: upiLink(card), label: 'Pay by UPI', detail: `UPI ID: ${card.upiId}`, icon: IndianRupee },
  ]
    .filter((l) => !!l)
    .map((l) => ({ detail: undefined, external: false, ...l }));

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8">
      <div className="w-full max-w-md space-y-3">
        <h1 className="sr-only">{cardTitle(card)}</h1>
        <CardFace card={card} />
        {/* A real file response: iPhone ignores script-made downloads of contacts. */}
        <a
          href={`${cardPath(slug)}/contact`}
          className="flex h-11 items-center justify-center gap-2 rounded-full bg-navy px-4 font-medium text-white"
        >
          <UserPlus size={16} aria-hidden /> Save to contacts
        </a>
        {links.length > 0 && (
          <ul className="card rows [--row-inset:46px]">
            {links.map(({ href, label, detail, icon: Icon, external }) => (
              <li key={label}>
                <a
                  href={href}
                  className="flex min-h-13 items-center gap-3 rounded-card px-4 py-2 hover:bg-row-hover focus-visible:-outline-offset-2"
                  {...(external && { target: '_blank', rel: 'noopener noreferrer nofollow' })}
                >
                  <Icon size={18} className="shrink-0 text-text-secondary" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{label}</span>
                    {detail && <span className="block text-caption text-text-secondary wrap-anywhere">{detail}</span>}
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-text-secondary" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="pt-4 text-center text-caption text-text-secondary">
          Made with <Link href="/" className="font-medium text-link underline">Fiscora</Link>
        </p>
      </div>
    </main>
  );
}
