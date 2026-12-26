import { NextResponse } from 'next/server';
import { nodeOnline, tegoed } from '@/lib/globalping';

export const dynamic = 'force-dynamic';
let vorige: { node: boolean | null; credits: number | null; tot: number } | null = null;

/** Stand van het meetpunt in Zutphen en het tegoed. Hooguit eens per minuut echt opgevraagd. */
export async function GET() {
  if (!vorige || vorige.tot < Date.now()) {
    const [node, credits] = await Promise.all([nodeOnline(), tegoed().catch(() => null)]);
    vorige = { node, credits, tot: Date.now() + 60_000 };
  }
  return NextResponse.json({ node: vorige.node, credits: vorige.credits }, { headers: { 'Cache-Control': 'no-store' } });
}
