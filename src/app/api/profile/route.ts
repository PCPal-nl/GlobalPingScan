import { NextResponse } from 'next/server';

export async function GET() {
  const token = process.env.GLOBALPING_API_TOKEN;

  if (!token) {
    return NextResponse.json({ error: 'Globalping API token niet geconfigureerd' }, { status: 500 });
  }

  try {
    const response = await fetch('https://api.globalping.io/v1/limits', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      // Ensure we always get fresh credits
      cache: 'no-store',
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Globalping API Error:', errText);
      return NextResponse.json({ error: 'Kon profielgegevens niet ophalen' }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching profile:', error);
    return NextResponse.json({ error: 'Interne serverfout' }, { status: 500 });
  }
}
