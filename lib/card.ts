// Digital business card: shared by the editor and the public card page.

export type CardTheme = 'navy' | 'blue' | 'green' | 'maroon' | 'light';

/** What anyone with the link can see. */
export interface PublicCard {
  name: string | null;
  title: string | null;
  businessName: string | null;
  tagline: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  upiId: string | null;
  gstin: string | null;
  theme: CardTheme;
}

/** The owner's card. */
export interface BusinessCard extends PublicCard {
  slug: string | null;
  isPublic: boolean;
  /** False for a draft filled in from the business profile. */
  saved: boolean;
}

export const CARD_THEMES: Record<CardTheme, { label: string; from: string; to: string; text: string; muted: string }> = {
  navy: { label: 'Navy', from: '#0D1B3E', to: '#1E3A7A', text: '#FFFFFF', muted: '#C3CCE0' },
  blue: { label: 'Blue', from: '#1D4FAE', to: '#2F6BD0', text: '#FFFFFF', muted: '#DCE7FB' },
  green: { label: 'Green', from: '#0D5C37', to: '#1A7A4A', text: '#FFFFFF', muted: '#D3EADD' },
  maroon: { label: 'Maroon', from: '#6B1524', to: '#9A2236', text: '#FFFFFF', muted: '#F3D6DB' },
  light: { label: 'Light', from: '#FFFFFF', to: '#EEF1F8', text: '#0D1B3E', muted: '#5B6480' },
};

export const themeOf = (card: Pick<PublicCard, 'theme'>) => CARD_THEMES[card.theme] ?? CARD_THEMES.navy;

export const cardTitle = (c: PublicCard) => c.name || c.businessName || 'Business card';

export const cardPath = (slug: string) => `/c/${slug}`;

/** "9876543210" -> "+91 98765 43210" */
export const displayPhone = (phone: string) => `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;

export const displayWebsite = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

/** Only http(s) links are ever rendered, whatever the server sent. */
export const safeWebsite = (url: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);

export const whatsappLink = (phone: string) => `https://wa.me/91${phone}`;

export const mapsLink = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/** Opens the visitor's UPI app with the payee filled in; they enter the amount. */
export const upiLink = (c: PublicCard) =>
  `upi://pay?pa=${encodeURIComponent(c.upiId ?? '')}&pn=${encodeURIComponent(c.businessName || c.name || '')}&cu=INR`;

const escapeVCard = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** vCard 3.0, which both Android and iPhone contacts import. */
export function buildVCard(c: PublicCard, link?: string | null): string {
  const e = escapeVCard;
  const full = cardTitle(c);
  const words = (c.name ?? '').trim().split(/\s+/).filter(Boolean);
  const last = words.length > 1 ? words[words.length - 1] : '';
  const first = words.length > 1 ? words.slice(0, -1).join(' ') : words[0] ?? '';
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${e(last)};${e(first)};;;`,
    `FN:${e(full)}`,
    c.businessName && `ORG:${e(c.businessName)}`,
    c.title && `TITLE:${e(c.title)}`,
    c.phone && `TEL;TYPE=CELL:+91${c.phone}`,
    c.email && `EMAIL;TYPE=INTERNET:${e(c.email)}`,
    c.website && `URL:${e(c.website)}`,
    c.address && `ADR;TYPE=WORK:;;${e(c.address)};;;;`,
    (c.tagline || link) && `NOTE:${e([c.tagline, link].filter(Boolean).join('\n'))}`,
    'END:VCARD',
  ];
  return lines.filter(Boolean).join('\r\n') + '\r\n';
}

/** Safe file name for the contact download. */
export const vCardFileName = (c: PublicCard) =>
  `${cardTitle(c).normalize('NFKD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'contact'}.vcf`;
