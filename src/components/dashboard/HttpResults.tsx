'use client';

import { Activity, ServerCrash } from 'lucide-react';

import { motion } from 'framer-motion';

export default function HttpResults({ results }: { results: any /* eslint-disable-line @typescript-eslint/no-explicit-any */ }) {
  if (!results || !results.results) return null;

  const getFlag = (country: string) => {
    // A simple mapping or emoji generation for country codes
    return country === 'NL' ? '🇳🇱' : country === 'US' ? '🇺🇸' : country === 'JP' ? '🇯🇵' : country === 'AU' ? '🇦🇺' : '🏳️';
  };

  const getCity = (city: string) => city || 'Unknown City';

  const formatTiming = (ms: number | undefined) => {
    if (ms === undefined) return 'N/A';
    return `${ms} ms`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <h3 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
        <Activity className="text-[var(--accent)]" />
        Laadtijd Resultaten
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {results.results.map((r: any /* eslint-disable-line @typescript-eslint/no-explicit-any */, idx: number) => {
          const isZutphen = r.probe.city === 'Zutphen';
          const isSuccess = r.result.status === 'finished';

          return (
            <div
              key={idx}
              className={`p-6 rounded-2xl border ${isZutphen ? 'bg-blue-50 border-blue-200' : 'bg-white border-gray-200'} relative overflow-hidden shadow-sm`}
            >
              {isZutphen && (
                <div className="absolute top-0 right-0 bg-[var(--accent)] text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                  Lokaal (Zutphen)
                </div>
              )}

              <div className="flex justify-between items-start mb-4">
                <div>
                  <div className="text-3xl mb-2">{getFlag(r.probe.country)}</div>
                  <h4 className="text-lg font-bold text-gray-900">{getCity(r.probe.city)}</h4>
                  <p className="text-sm text-gray-500">{r.probe.country} - {r.probe.network}</p>
                </div>

                {isSuccess ? (
                  <div className="text-right">
                    <div className="text-2xl font-black text-green-600">
                      {formatTiming(r.result.timings?.total)}
                    </div>
                    <p className="text-xs text-gray-500 uppercase tracking-wide">Totale Tijd</p>
                  </div>
                ) : (
                  <div className="text-right flex flex-col items-end text-red-600">
                    <ServerCrash className="w-8 h-8 mb-1" />
                    <p className="text-xs font-bold uppercase">Gefaald</p>
                  </div>
                )}
              </div>

              {isSuccess && (
                <div className="grid grid-cols-3 gap-2 mt-6 p-3 bg-gray-50 rounded-xl border border-gray-200">
                  <div className="text-center">
                    <p className="text-xs text-gray-500 mb-1 font-medium">DNS</p>
                    <p className="text-sm font-bold text-gray-800">{formatTiming(r.result.timings?.dns)}</p>
                  </div>
                  <div className="text-center border-l border-r border-gray-200">
                    <p className="text-xs text-gray-500 mb-1 font-medium">TTFB</p>
                    <p className="text-sm font-bold text-gray-800">{formatTiming(r.result.timings?.firstByte)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-gray-500 mb-1 font-medium">Download</p>
                    <p className="text-sm font-bold text-gray-800">{formatTiming(r.result.timings?.download)}</p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
