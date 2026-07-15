import React from 'react';
import { Lock, LockOpen, CheckCircle, XCircle } from 'lucide-react';

interface SSLResultsProps {
  results: Record<string, unknown>;
}

export default function SSLPropagatie({ results }: SSLResultsProps) {
  if (!results || !results.results || !Array.isArray(results.results)) {
    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const parseSSL = (locationData: any) => {
    if (!locationData.result) {
      return { status: 'error', message: 'Geen data' };
    }

    if (locationData.result.status === 'failed') {
       return { status: 'error', message: locationData.result.rawOutput || 'Netwerkfout' };
    }

    const tls = locationData.result.tls;
    if (!tls) {
      return { status: 'error', message: 'Geen TLS data gevonden (is het een HTTPS verbinding?)' };
    }

    const validTo = new Date(tls.expiresAt);
    const now = new Date();
    const diffTime = validTo.getTime() - now.getTime();
    const daysLeft = isNaN(diffTime) ? undefined : Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // Check if valid or if there are any specific errors
    let isError = false;
    let message = 'Geldig';

    if (daysLeft !== undefined) {
      if (daysLeft <= 0) {
        isError = true;
        message = 'Verlopen';
      } else if (daysLeft < 7) {
        message = 'Verloopt binnenkort';
      }
    } else {
      isError = true;
      message = 'Datum onbekend';
    }

    if (tls.error) {
       isError = true;
       message = tls.error;
    }

    return {
      status: isError ? 'error' : 'valid',
      daysLeft,
      issuer: tls.issuer?.O || 'Onbekend',
      message
    };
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
    const parsed = parseSSL(r);
    return {
      continent: r.probe?.continent || 'Unknown',
      city: r.probe?.city || 'Unknown',
      country: r.probe?.country || 'Unknown',
      ...parsed
    };
  });

  // Determine global status
  let hasErrors = false;
  const allDays = [];

  for (const loc of locations) {
    if (loc.status === 'error') {
       hasErrors = true;
    }
    if (loc.daysLeft !== undefined) {
      allDays.push(loc.daysLeft);
    }
  }

  // Detect anomaly: difference > 1 day could indicate propagation issues
  const minDays = allDays.length > 0 ? Math.min(...allDays) : 0;
  const maxDays = allDays.length > 0 ? Math.max(...allDays) : 0;
  const hasAnomaly = (maxDays - minDays) > 2; // >2 days diff is likely an anomaly in propagation

  const globalStatusHealthy = !hasErrors && !hasAnomaly;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Lock className="text-[var(--accent)] w-6 h-6" />
          <h3 className="text-xl font-bold text-gray-900">Wereldwijde SSL/TLS Edge Checker</h3>
        </div>
      </div>

      <div className="p-8 border-b border-gray-100 flex flex-col items-center text-center">
        {globalStatusHealthy ? (
           <div className="flex flex-col items-center">
              <CheckCircle className="w-16 h-16 text-green-500 mb-4" />
              <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Certificaat Wereldwijd Geldig ✅</h2>
              <p className="text-gray-600">Alle edgeservers serveren een geldig, consistent SSL certificaat.</p>
           </div>
        ) : (
           <div className="flex flex-col items-center">
              <XCircle className="w-16 h-16 text-red-500 mb-4" />
              <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Problemen Gedetecteerd ❌</h2>
              {hasAnomaly && !hasErrors ? (
                 <p className="text-orange-600 font-medium">Propagatieprobleem: verschillen in vervaldatum tussen locaties.</p>
              ) : (
                 <p className="text-red-600 font-medium">Fouten of ongeldige certificaten gedetecteerd op één of meerdere locaties.</p>
              )}
           </div>
        )}
      </div>

      <div className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {locations.map((loc: any, idx: number) => {
            const isError = loc.status === 'error';
            // Mark red if it's the outlier (significantly lower than the max)
            const isAnomaly = loc.daysLeft !== undefined && (maxDays - loc.daysLeft) > 2;
            const highlightRed = isError || isAnomaly;

            return (
              <div
                key={idx}
                className={`p-5 rounded-xl border ${
                  highlightRed ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-gray-50'
                } flex flex-col justify-between`}
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className="font-bold text-lg text-gray-900 block">{getContinentName(loc.continent)}</span>
                    <span className="text-sm text-gray-500">{loc.city}, {loc.country}</span>
                  </div>
                  {highlightRed ? (
                     <LockOpen className="w-5 h-5 text-red-500" />
                  ) : (
                     <Lock className="w-5 h-5 text-green-500" />
                  )}
                </div>

                <div className="mt-2 text-sm">
                  {loc.status === 'error' ? (
                     <p className="text-red-600 font-medium break-words">Fout: {loc.message}</p>
                  ) : (
                    <div className="space-y-1">
                      <p className="text-gray-700"><span className="font-medium text-gray-900">Issuer:</span> {loc.issuer}</p>
                      <p className="text-gray-700">
                        <span className="font-medium text-gray-900">Resterend:</span>{' '}
                        <span className={highlightRed ? 'text-red-600 font-bold' : 'text-green-600 font-semibold'}>
                           {loc.daysLeft} dagen
                        </span>
                      </p>
                      {isAnomaly && (
                        <p className="text-red-500 text-xs mt-2 italic">Wijkt af van andere servers!</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
