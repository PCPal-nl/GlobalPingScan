import React from 'react';
import { Globe, AlertTriangle, CheckCircle } from 'lucide-react';

interface AnycastResultsProps {
  results: Record<string, unknown>;
}

export default function AnycastValidator({ results }: AnycastResultsProps) {
  if (!results || !results.results || !Array.isArray(results.results)) {
    return null;
  }

  // Simplified datacenter-to-continent mapping (IATA / custom codes used by CDNs)
  // This is a minimal heuristic to spot glaring mismatches (e.g. EU probe -> NA datacenter).
  const datacenterContinents: Record<string, string> = {
    // NA
    'IAD': 'NA', 'EWR': 'NA', 'ORD': 'NA', 'DFW': 'NA', 'LAX': 'NA', 'SFO': 'NA', 'SEA': 'NA', 'MIA': 'NA', 'ATL': 'NA', 'YTO': 'NA', 'YUL': 'NA',
    // EU
    'AMS': 'EU', 'FRA': 'EU', 'LHR': 'EU', 'CDG': 'EU', 'MAD': 'EU', 'MIL': 'EU', 'CPH': 'EU', 'ARN': 'EU', 'DUB': 'EU',
    // AS
    'NRT': 'AS', 'HND': 'AS', 'SIN': 'AS', 'HKG': 'AS', 'BOM': 'AS', 'DEL': 'AS', 'ICN': 'AS', 'TPE': 'AS', 'DXB': 'AS', // Middle east mapped to AS for simplicity
    // SA
    'GRU': 'SA', 'GIG': 'SA', 'SCL': 'SA', 'BOG': 'SA', 'EZE': 'SA',
    // AF
    'JNB': 'AF', 'CPT': 'AF', 'LOS': 'AF', 'NBO': 'AF',
    // OC
    'SYD': 'OC', 'MEL': 'OC', 'BNE': 'OC', 'PER': 'OC', 'AKL': 'OC'
  };

  const getExpectedContinent = (probeContinent: string) => probeContinent;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const parseHeaders = (locationData: any) => {
    if (!locationData.result || !locationData.result.rawHeaders) {
      return { cdn: 'Unknown', datacenter: 'N/A', status: 'Geen data', raw: '' };
    }

    const headers: string = locationData.result.rawHeaders;
    const lowerHeaders = headers.toLowerCase();

    // Check Cloudflare
    if (lowerHeaders.includes('cf-ray:')) {
      const match = lowerHeaders.match(/cf-ray:\s*[a-z0-9]+-([a-z]{3})/i);
      if (match && match[1]) {
        return { cdn: 'Cloudflare', datacenter: match[1].toUpperCase(), raw: match[0], status: 'found' };
      }
    }

    // Check Vercel
    if (lowerHeaders.includes('x-vercel-id:')) {
      const match = lowerHeaders.match(/x-vercel-id:\s*([a-z]{3})/i); // usually starts with region code e.g. lhr1, cdg1
      if (match && match[1]) {
        // usually 3 letters then a number, e.g. arn1, bom1, cdg1, cle1, cpt1, dub1, fra1, gru1, hkg1, hnd1, iad1, icn1, kix1, lhr1, pdx1, sfo1, sin1, syd1
        return { cdn: 'Vercel', datacenter: match[1].toUpperCase(), raw: match[0], status: 'found' };
      }
    }

    // Check AWS CloudFront
    if (lowerHeaders.includes('x-amz-cf-pop:')) {
      const match = lowerHeaders.match(/x-amz-cf-pop:\s*([a-z]{3})/i); // e.g. AMS50-C1
      if (match && match[1]) {
        return { cdn: 'AWS CloudFront', datacenter: match[1].toUpperCase(), raw: match[0], status: 'found' };
      }
    }

    // Add generic fallback if CDN headers are not found
    return { cdn: 'Onbekend', datacenter: 'N/A', status: 'not_found', raw: '' };
  };

  const getContinentName = (code: string) => {
    const map: Record<string, string> = {
      'NA': 'Noord-Amerika',
      'SA': 'Zuid-Amerika',
      'EU': 'Europa',
      'AS': 'Azië',
      'AF': 'Afrika',
      'OC': 'Oceanië'
    };
    return map[code] || code;
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const locations = results.results.map((r: any) => {
    const parsed = parseHeaders(r);
    const probeContinent = r.probe?.continent || 'Unknown';
    const expectedContinent = getExpectedContinent(probeContinent);

    let isSuboptimal = false;

    if (parsed.status === 'found' && parsed.datacenter !== 'N/A') {
      const actualContinent = datacenterContinents[parsed.datacenter.toUpperCase()];
      if (actualContinent && expectedContinent !== 'Unknown' && actualContinent !== expectedContinent) {
        isSuboptimal = true;
      }
    }

    return {
      probeCity: r.probe?.city || 'Unknown',
      probeCountry: r.probe?.country || 'Unknown',
      probeContinent,
      expectedContinent,
      isSuboptimal,
      ...parsed
    };
  });

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-gray-200 bg-gray-50 flex items-center gap-3">
        <Globe className="text-[var(--accent)] w-6 h-6" />
        <h3 className="text-xl font-bold text-gray-900">CDN Anycast Routing Validator</h3>
      </div>

      <div className="p-0 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-100 border-b border-gray-200 text-gray-700 text-sm">
              <th className="p-4 font-semibold">Probe Locatie</th>
              <th className="p-4 font-semibold">CDN Header & Datacenter</th>
              <th className="p-4 font-semibold">Efficiëntie Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-sm">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {locations.map((loc: any, idx: number) => (
              <tr key={idx} className="hover:bg-gray-50 transition-colors">
                <td className="p-4 align-middle">
                  <div className="font-medium text-gray-900">{loc.probeCity}, {loc.probeCountry}</div>
                  <div className="text-xs text-gray-500 mt-1">{getContinentName(loc.probeContinent)}</div>
                </td>
                <td className="p-4 align-middle">
                  {loc.status === 'found' ? (
                    <div>
                      <div className="font-bold text-[var(--accent)]">{loc.datacenter}</div>
                      <div className="text-xs text-gray-500 mt-1">{loc.cdn}</div>
                    </div>
                  ) : (
                    <span className="text-gray-400 italic">Geen bekende CDN headers gevonden</span>
                  )}
                </td>
                <td className="p-4 align-middle">
                  {loc.status !== 'found' ? (
                    <span className="text-gray-400">-</span>
                  ) : loc.isSuboptimal ? (
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-orange-50 border border-orange-200 text-orange-700">
                      <AlertTriangle className="w-4 h-4 text-orange-500" />
                      <span className="font-medium text-sm">Suboptimale routing ⚠️</span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-green-50 border border-green-200 text-green-700">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <span className="font-medium text-sm">Optimaal ✅</span>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
