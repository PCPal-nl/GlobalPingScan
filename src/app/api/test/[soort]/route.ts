import { NextResponse } from 'next/server';
import { DoelFout, leesDoel } from '@/lib/doel';
import { MeetFout } from '@/lib/globalping';
import { bezoeker, overLimiet } from '@/lib/limiet';
import { alBekend, meetSoort } from '@/lib/metingen';
import { DNS_TYPES, SOORTEN, type DnsType, type Soort } from '@/lib/soorten';

export const dynamic = 'force-dynamic';
const antwoord = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request, { params }: { params: Promise<{ soort: string }> }) {
  const soort = (await params).soort as Soort;
  if (!SOORTEN.includes(soort)) return antwoord({ error: 'Deze test bestaat niet.' }, 404);
  try {
    const invoer = await request.json().catch(() => null);
    const doel = leesDoel(invoer?.target);
    const type: DnsType = DNS_TYPES.includes(invoer?.type) ? invoer.type : 'A';
    if (!alBekend(soort, doel, type)) {
      const melding = overLimiet(bezoeker(request.headers), doel);
      if (melding) return antwoord({ error: melding }, 429);
    }
    return antwoord(await meetSoort(soort, doel, type));
  } catch (e) {
    if (e instanceof DoelFout) return antwoord({ error: e.message }, 400);
    if (e instanceof MeetFout) return antwoord({ error: e.message }, e.http);
    console.error(`Meting ${soort} mislukt:`, e);
    return antwoord({ error: 'Er ging iets mis bij het meten. Probeer het zo opnieuw.' }, 500);
  }
}
