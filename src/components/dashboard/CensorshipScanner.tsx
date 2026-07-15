import React from 'react';
import { ShieldAlert, ShieldCheck, Clock } from 'lucide-react';

interface CensorshipResultsProps {
  results: Record<string, unknown>;
}

export default function CensorshipScanner({ results }: CensorshipResultsProps) {
  if (!results || !results.results || !Array.isArray(results.results)) {
    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const parseResult = (locationData: any) => {
    if (!locationData.result) {
      return { status: 'error', message: 'Geen data ontvangen', time: 0 };
    }

    const { status, rawOutput } = locationData.result;

    // Check if network error (e.g. timeout, connection reset)
    if (status === 'failed') {
      let message = 'Netwerkfout';
      if (rawOutput && typeof rawOutput === 'string') {
        const errorMatch = rawOutput.match(/Error:\s*([^\n]+)/i);
        if (errorMatch) {
          message = errorMatch[1];
        }
      }
      return { status: 'blocked', message, time: 0 };
    }

    const statusCode = locationData.result.statusCode;
    const time = locationData.result.timings?.total || 0;

    if (statusCode && statusCode >= 200 && statusCode < 400) {
      return { status: 'accessible', message: `HTTP ${statusCode}`, time };
    } else {
      let blockReason = `HTTP ${statusCode}`;
      if (statusCode === 403) blockReason = 'HTTP 403 - Forbidden';
      if (statusCode === 451) blockReason = 'HTTP 451 - Unavailable For Legal Reasons';

      return { status: 'blocked', message: blockReason, time };
    }
  };

  const getCountryName = (countryCode: string) => {
    const map: Record<string, string> = {
      'CN': 'China',
      'RU': 'Rusland',
      'IR': 'Iran',
      'NL': 'Zutphen / NL (Baseline)'
    };
    return map[countryCode] || countryCode;
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const locations = results.results.map((r: any) => {
    const parsed = parseResult(r);
    return {
      countryCode: r.probe?.country || 'Unknown',
      countryName: getCountryName(r.probe?.country),
      ...parsed
    };
  });

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-gray-200 bg-gray-50 flex items-center gap-3">
        <ShieldAlert className="text-[var(--accent)] w-6 h-6" />
        <h3 className="text-xl font-bold text-gray-900">Censuur Scanner (Global Blocking Check)</h3>
      </div>

      <div className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {locations.map((loc: any, idx: number) => {
            const isBlocked = loc.status === 'blocked';
            const isAccessible = loc.status === 'accessible';

            return (
              <div
                key={idx}
                className={`p-5 rounded-xl border ${
                  isBlocked ? 'border-red-200 bg-red-50' :
                  isAccessible ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'
                } flex flex-col justify-between`}
              >
                <div className="flex justify-between items-start mb-4">
                  <span className="font-bold text-lg text-gray-900">{loc.countryName}</span>
                  {isBlocked ? (
                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-700 text-sm font-semibold">
                      <ShieldAlert className="w-4 h-4" />
                      Geblokkeerd 🔴
                    </span>
                  ) : isAccessible ? (
                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-100 text-green-700 text-sm font-semibold">
                      <ShieldCheck className="w-4 h-4" />
                      Toegankelijk 🟢
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-200 text-gray-700 text-sm font-semibold">
                      Fout
                    </span>
                  )}
                </div>

                <div className="mt-2 text-sm">
                  {isBlocked ? (
                    <p className="text-red-600 font-medium break-words">
                      Reden: {loc.message}
                    </p>
                  ) : isAccessible ? (
                    <div className="flex items-center gap-4 text-green-700">
                      <p className="font-medium">{loc.message}</p>
                      {loc.time > 0 && (
                        <p className="flex items-center gap-1 text-green-600/80">
                          <Clock className="w-4 h-4" />
                          {loc.time}ms
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-gray-600 break-words">{loc.message}</p>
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
