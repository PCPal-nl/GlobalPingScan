import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rateLimit';
import { pollMeasurement } from '@/lib/globalping';

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for') || 'unknown';

  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: 'Rate limit exceeded. Max 5 tests per hour.' }, { status: 429 });
  }

  const token = process.env.GLOBALPING_API_TOKEN;
  if (!token) {
    return NextResponse.json({ error: 'Globalping API token niet geconfigureerd' }, { status: 500 });
  }

  try {
    const { target } = await request.json();

    if (!target) {
      return NextResponse.json({ error: 'Target URL is verplicht' }, { status: 400 });
    }

    // Strip http/https and trailing slashes for the target if provided
    const cleanTarget = target.replace(/^https?:\/\//, '').replace(/\/$/, '');

    const response = await fetch('https://api.globalping.io/v1/measurements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        type: 'http',
        target: cleanTarget,
        locations: [
          { city: 'Zutphen' },
          { city: 'New York' },
          { city: 'Tokyo' },
          { city: 'Sydney' }
        ]
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Error starting measurement:', errText);
      return NextResponse.json({ error: 'Kon meting niet starten' }, { status: response.status });
    }

    const { id } = await response.json();

    // Poll for the result until it's finished
    const result = await pollMeasurement(id, token);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error in HTTP test:', error);
    return NextResponse.json({ error: 'Interne serverfout' }, { status: 500 });
  }
}
