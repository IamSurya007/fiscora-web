import { buildVCard, cardPath, vCardFileName } from '@/lib/card';
import { getCard } from '../getCard';

/** The card as a contact file (vCard). */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = await getCard(slug).catch(() => undefined);
  if (card === undefined) return new Response('Try again in a moment', { status: 502 });
  if (card === null) return new Response('Card not found', { status: 404 });
  return new Response(buildVCard(card, new URL(cardPath(slug), request.url).toString()), {
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': `attachment; filename="${vCardFileName(card)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
