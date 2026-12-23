import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Globe, IndianRupee, Mail, MapPin, MessageCircle, Phone, UserPlus } from 'lucide-react';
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

const action =
  'flex items-center gap-3 rounded-xl border border-[#E4E7EF] bg-white px-4 py-3 text-sm font-medium text-[#0D1B3E] hover:bg-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#3D7FE8]';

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
    card.upiId && { href: upiLink(card), label: 'Pay by UPI', icon: IndianRupee },
  ].filter((l) => !!l);

  return (
    <main className="min-h-screen flex flex-col items-center px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <h1 className="sr-only">{cardTitle(card)}</h1>
        <CardFace card={card} />
        {/* A real file response: iPhone ignores script-made downloads of contacts. */}
        <a
          href={`${cardPath(slug)}/contact`}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#2460C0] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1D4FAE] focus:outline-none focus:ring-2 focus:ring-[#3D7FE8] focus:ring-offset-2"
        >
          <UserPlus size={17} aria-hidden /> Save to contacts
        </a>
        <div className="grid grid-cols-2 gap-3">
          {links.map(({ href, label, icon: Icon, external }) => (
            <a key={label} href={href} className={action} {...(external && { target: '_blank', rel: 'noopener noreferrer nofollow' })}>
              <Icon size={17} className="text-[#3D7FE8] shrink-0" aria-hidden /> {label}
            </a>
          ))}
        </div>
        {card.upiId && (
          <p className="text-center text-xs text-[#5B6480] [overflow-wrap:anywhere]">UPI ID: {card.upiId}</p>
        )}
        <p className="pt-6 text-center text-xs text-[#5B6480]">
          Made with <Link href="/" className="font-semibold text-[#2460C0] hover:underline">Fiscora</Link>
        </p>
      </div>
    </main>
  );
}
