import { NextResponse } from 'next/server';
import { pollMeasurement } from '@/lib/globalping';
import { LRUCache } from 'lru-cache';

// In-memory cache for badge results. Max 500 items, TTL 60 minutes.
const cache = new LRUCache<string, { latency: number | null, isOffline: boolean }>({
  max: 500,
  ttl: 1000 * 60 * 60, // 60 minutes
});

// Helper function to generate the SVG string
function generateSvg(latency: number | null, isOffline: boolean): string {
  let color = '#ef4444'; // Red (Offline/Error)
  let text = 'Offline ❌';
  let msText = '';

  if (!isOffline && latency !== null) {
    if (latency < 30) {
      color = '#10b981'; // Green
      text = 'Supersnel vanuit Zutphen ⚡';
    } else if (latency <= 100) {
      color = '#3b82f6'; // Blue
      text = 'Snel vanuit Zutphen 👍';
    } else {
      color = '#f97316'; // Orange
      text = 'Bereikbaar vanuit Zutphen 🌐';
    }
    msText = `${Math.round(latency)}ms`;
  }

  // Base characters width approximation, emojis typically take more space
  const emojiCount = (text.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Emoji}/gu) || []).length;
  const leftWidth = 10 + (text.length - emojiCount) * 7.5 + emojiCount * 14;
  const rightWidth = msText ? 20 + msText.length * 8 : 0;
  const totalWidth = leftWidth + rightWidth;

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-label="Zutphen.Online: ${latency !== null ? latency + 'ms' : 'Offline'}">
  <title>Zutphen.Online: ${latency !== null ? latency + 'ms' : 'Offline'}</title>
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r">
    <rect width="${totalWidth}" height="20" rx="3" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${leftWidth}" height="20" fill="${color}"/>
    ${msText ? `<rect x="${leftWidth}" width="${rightWidth}" height="20" fill="#334155"/>` : ''}
    <rect width="${totalWidth}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="110">
    <text aria-hidden="true" x="${leftWidth * 5}" y="150" fill="#010101" fill-opacity=".3" transform="scale(.1)" textLength="${leftWidth * 10 - 150}">${text}</text>
    <text x="${leftWidth * 5}" y="140" transform="scale(.1)" fill="#fff" textLength="${leftWidth * 10 - 150}">${text}</text>
    ${msText ? `
      <text aria-hidden="true" x="${leftWidth * 10 + rightWidth * 5}" y="150" fill="#010101" fill-opacity=".3" transform="scale(.1)" textLength="${rightWidth * 10 - 200}">${msText}</text>
      <text x="${leftWidth * 10 + rightWidth * 5}" y="140" transform="scale(.1)" fill="#fff" textLength="${rightWidth * 10 - 200}">${msText}</text>
    ` : ''}
  </g>
</svg>`.trim();
}


export async function GET(
  request: Request,
  { params }: { params: Promise<{ domain: string }> }
) {
  try {
    const { domain } = await params;

    if (!domain) {
      return new NextResponse('Domain parameter missing', { status: 400 });
    }

    // Sanitize domain
    const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase();

    // Check cache
    const cachedResult = cache.get(cleanDomain);
    if (cachedResult) {
      const svg = generateSvg(cachedResult.latency, cachedResult.isOffline);
      return new NextResponse(svg, {
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'public, max-age=3600' // Cache at CDN/Browser for 1 hour too
        },
      });
    }

    // Make request to Globalping
    const token = process.env.GLOBALPING_API_TOKEN;
    if (!token) {
      console.error('GLOBALPING_API_TOKEN is not configured');
      return new NextResponse('Internal Server Error', { status: 500 });
    }

    const response = await fetch('https://api.globalping.io/v1/measurements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        type: 'ping',
        target: cleanDomain,
        locations: [
          { city: 'Zutphen' }
        ]
      }),
    });

    if (!response.ok) {
      console.error('Error starting measurement for badge:', await response.text());
      // Return offline badge
      const svg = generateSvg(null, true);
      return new NextResponse(svg, {
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'public, max-age=60' // Only cache errors for 1 minute
        },
      });
    }

    const { id } = await response.json();
    const result = await pollMeasurement(id, token);

    // Extract latency
    let latency: number | null = null;
    let isOffline = true;

    if (result && result.results && Array.isArray(result.results) && result.results.length > 0) {
      const pingData = result.results[0]?.result;
      if (pingData && pingData.status === 'finished' && pingData.stats && pingData.stats.avg !== null) {
        latency = pingData.stats.avg;
        isOffline = false;
      }
    }

    // Store in cache
    cache.set(cleanDomain, { latency, isOffline });

    // Generate SVG
    const svg = generateSvg(latency, isOffline);

    return new NextResponse(svg, {
      headers: {
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'public, max-age=3600'
      },
    });

  } catch (error) {
    console.error('Error in badge API:', error);
    const svg = generateSvg(null, true);
    return new NextResponse(svg, {
      headers: {
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'public, max-age=60'
      },
    });
  }
}
