import { Globe, Mail, MapPin, Phone } from 'lucide-react';
import { displayPhone, displayWebsite, themeOf, type PublicCard } from '@/lib/card';

/** The card itself: used by the editor's live preview and the public page. */
export default function CardFace({ card }: { card: PublicCard }) {
  const t = themeOf(card);
  const main = card.name || card.businessName || 'Your name';
  const rows = [
    card.phone && { icon: Phone, text: displayPhone(card.phone) },
    card.email && { icon: Mail, text: card.email },
    card.website && { icon: Globe, text: displayWebsite(card.website) },
    card.address && { icon: MapPin, text: card.address },
  ].filter((r) => !!r);

  return (
    <div
      className="w-full rounded-2xl p-6 flex flex-col justify-between gap-6 min-h-56 shadow-lg border border-[#0D1B3E]/10 break-words"
      style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})`, color: t.text }}
    >
      <div>
        {card.name && card.businessName && (
          <p className="text-sm font-semibold" style={{ color: t.muted }}>{card.businessName}</p>
        )}
        <p className="text-2xl font-bold leading-tight mt-1">{main}</p>
        {card.title && <p className="text-sm mt-1" style={{ color: t.muted }}>{card.title}</p>}
        {card.tagline && <p className="text-sm mt-3">{card.tagline}</p>}
      </div>
      {(rows.length > 0 || card.gstin) && (
        <div className="space-y-1.5 text-sm">
          {rows.map(({ icon: Icon, text }) => (
            <p key={text} className="flex items-start gap-2 min-w-0">
              <Icon size={15} className="mt-0.5 shrink-0" style={{ color: t.muted }} aria-hidden />
              <span className="min-w-0 whitespace-pre-line [overflow-wrap:anywhere]">{text}</span>
            </p>
          ))}
          {card.gstin && <p className="text-xs pt-1" style={{ color: t.muted }}>GSTIN {card.gstin}</p>}
        </div>
      )}
    </div>
  );
}
