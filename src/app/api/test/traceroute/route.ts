import { NextResponse } from 'next/server';
import { pollMeasurement } from '@/lib/globalping';
import { checkRateLimit } from '@/lib/rateLimit';

const isPrivateIp = (ip: string) => {
  return /^(10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.|192\.168\.|127\.|169\.254\.|::1|fe80:)/.test(ip);
};

export async function POST(request: Request) {
  try {
    // Rate Limiting check
    const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';
    if (!checkRateLimit(ip)) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const body = await request.json();
    const { target } = body;

    if (!target) {
      return NextResponse.json({ error: 'Target is required' }, { status: 400 });
    }

    // Clean up domain/URL
    const cleanTarget = target.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
    const token = process.env.GLOBALPING_API_TOKEN;
    if (!token) {
      console.error('GLOBALPING_API_TOKEN is not configured');
      return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }

    // Make request to Globalping
    const response = await fetch('https://api.globalping.io/v1/measurements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        type: 'traceroute',
        target: cleanTarget,
        locations: [
          { city: 'Zutphen' }
        ],
        measurementOptions: {
          protocol: 'TCP',
          port: 443,
        }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Error starting traceroute measurement:', errorText);
      return NextResponse.json({ error: 'Failed to start traceroute measurement' }, { status: 500 });
    }

    const { id } = await response.json();
    const result = await pollMeasurement(id, token);

    if (result && result.results && Array.isArray(result.results) && result.results.length > 0) {
      const tracerouteData = result.results[0]?.result;

      if (tracerouteData && tracerouteData.status === 'finished' && tracerouteData.hops) {
        const hops = tracerouteData.hops;

        // Extract unique, valid IPs
        const validHops = hops
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .filter((hop: any) => hop.resolvedAddress && !isPrivateIp(hop.resolvedAddress) && hop.resolvedAddress !== '*')
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((hop: any) => ({
            ip: hop.resolvedAddress,
            rtt: hop.timings && hop.timings.length > 0 ? hop.timings[0].rtt : 0,
          }));

        // Deduplicate IPs
        const uniqueHopsMap = new Map();
        for (const hop of validHops) {
          if (!uniqueHopsMap.has(hop.ip)) {
            uniqueHopsMap.set(hop.ip, hop);
          }
        }
        const uniqueHops = Array.from(uniqueHopsMap.values());

        // Batch IP-API request
        if (uniqueHops.length > 0) {
          // IP-API batch limit is 100 per request, uniqueHops should generally be << 100 for a traceroute
          const batchRequest = uniqueHops.map(hop => ({ query: hop.ip, fields: 'lat,lon,city,country,status,query' }));

          const geoResponse = await fetch('http://ip-api.com/batch', {
            method: 'POST',
            body: JSON.stringify(batchRequest),
            headers: { 'Content-Type': 'application/json' },
          });

          if (geoResponse.ok) {
            const geoData = await geoResponse.json();

            // Merge Geo data with Hops
            const mappedHops = uniqueHops.map((hop, index) => {
              const geo = geoData[index];
              if (geo && geo.status === 'success') {
                return {
                  ...hop,
                  lat: geo.lat,
                  lon: geo.lon,
                  city: geo.city,
                  country: geo.country
                };
              }
              return null;
            }).filter(Boolean); // Remove hops without successful geo lookup

            // Add Zutphen start point if there are mapped hops
            const finalHops = mappedHops;

            return NextResponse.json({
               success: true,
               target: cleanTarget,
               hops: finalHops,
               rawOutput: tracerouteData.rawOutput
            });
          } else {
             console.error('GeoIP batch request failed:', await geoResponse.text());
             // Return without geo data if it fails but we have hops
             return NextResponse.json({
               success: true,
               target: cleanTarget,
               hops: uniqueHops,
               rawOutput: tracerouteData.rawOutput
            });
          }
        } else {
           return NextResponse.json({
               success: true,
               target: cleanTarget,
               hops: [],
               rawOutput: tracerouteData.rawOutput
            });
        }
      } else {
         return NextResponse.json({ error: 'Traceroute failed or returned no hops' }, { status: 500 });
      }
    } else {
       return NextResponse.json({ error: 'No measurement results found' }, { status: 500 });
    }

  } catch (error) {
    console.error('Error in traceroute API:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
