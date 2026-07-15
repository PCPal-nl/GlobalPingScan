'use client';

import { Server, CheckCircle2, XCircle } from 'lucide-react';
import { motion } from 'framer-motion';

export default function DnsResults({ results }: { results: any /* eslint-disable-line @typescript-eslint/no-explicit-any */ }) {
  if (!results || !results.results) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <h3 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
        <Server className="text-[var(--accent)]" />
        DNS Propagatie Live-Check
      </h3>

      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="p-4 text-sm font-bold text-gray-700">Locatie</th>
                <th className="p-4 text-sm font-bold text-gray-700">Netwerk</th>
                <th className="p-4 text-sm font-bold text-gray-700">Resolved IP(s)</th>
                <th className="p-4 text-sm font-bold text-gray-700">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {results.results.map((r: any /* eslint-disable-line @typescript-eslint/no-explicit-any */, idx: number) => {
                const isSuccess = r.result.status === 'finished' && r.result.answers && r.result.answers.length > 0;
                const ips = r.result.answers?.map((a: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) => a.value).join(', ') || '-';

                return (
                  <tr key={idx} className="hover:bg-gray-50 transition-colors">
                    <td className="p-4">
                      <div className="font-bold text-gray-900">{r.probe.city || r.probe.country}</div>
                      <div className="text-xs text-gray-500">{r.probe.continent}</div>
                    </td>
                    <td className="p-4 text-sm text-gray-600 font-medium">
                      {r.probe.network}
                    </td>
                    <td className="p-4 font-mono text-sm text-[var(--accent)]">
                      {isSuccess ? ips : <span className="text-gray-400">Geen records</span>}
                    </td>
                    <td className="p-4">
                      {isSuccess ? (
                        <div className="flex items-center gap-2 text-green-600">
                          <CheckCircle2 className="w-5 h-5" />
                          <span className="text-sm font-bold">OK</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-red-600">
                          <XCircle className="w-5 h-5" />
                          <span className="text-sm font-bold">Fout / Niet gevonden</span>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}
