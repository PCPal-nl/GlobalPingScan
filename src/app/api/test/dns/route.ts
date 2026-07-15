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

    const cleanTarget = target.replace(/^https?:\/\//, '').replace(/\/$/, '');

    const response = await fetch('https://api.globalping.io/v1/measurements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        type: 'dns',
        target: cleanTarget,
        locations: [
          { continent: 'EU', limit: 2 },
          { continent: 'NA', limit: 2 },
          { continent: 'SA', limit: 2 },
          { continent: 'AS', limit: 2 },
          { continent: 'AF', limit: 1 },
          { continent: 'OC', limit: 1 }
        ]
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Error starting DNS measurement:', errText);
      return NextResponse.json({ error: 'Kon meting niet starten' }, { status: response.status });
    }

    const { id } = await response.json();

    const result = await pollMeasurement(id, token);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error in DNS test:', error);
    return NextResponse.json({ error: 'Interne serverfout' }, { status: 500 });
  }
}
