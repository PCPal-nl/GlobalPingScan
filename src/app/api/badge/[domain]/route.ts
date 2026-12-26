import { haalBadge, teken } from '@/lib/badge';
import { DoelFout, leesDoel } from '@/lib/doel';
import { bezoeker, overLimiet } from '@/lib/limiet';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ domain: string }> }) {
  try {
    const doel = leesDoel(decodeURIComponent((await params).domain));
    const badge = await haalBadge(doel, () => overLimiet(`badge:${bezoeker(request.headers)}`, doel) === null);
    return new Response(teken(badge), {
      headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': `public, max-age=${badge.stand === 'goed' ? 3600 : 300}` },
    });
  } catch (e) {
    if (e instanceof DoelFout || e instanceof URIError) return new Response('Ongeldige domeinnaam', { status: 400 });
    console.error('Badge mislukt:', e);
    return new Response(teken({ tijd: null, node: true, stand: 'onbekend' }), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=60' } });
  }
}
