'use client';

import { useState } from 'react';
import { DoelFout, leesDoel } from '@/lib/doel';

function Code({ titel, code }: { titel: string; code: string }) {
  const [klaar, setKlaar] = useState<'ja' | 'nee' | null>(null);
  const kopieer = async () => {
    try { await navigator.clipboard.writeText(code); setKlaar('ja'); } catch { setKlaar('nee'); }
    setTimeout(() => setKlaar(null), 2500);
  };
  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <h3 className="font-semibold text-gray-900">{titel}</h3>
        <button type="button" onClick={kopieer} className="link text-sm" aria-live="polite">{klaar === 'ja' ? 'Gekopieerd' : klaar === 'nee' ? 'Selecteer de tekst zelf' : 'Kopieer'}</button>
      </div>
      <pre className="bg-gray-900 text-gray-100 rounded-lg p-3 text-sm whitespace-pre-wrap break-all font-mono">{code}</pre>
    </div>
  );
}

export default function BadgeMaker({ begin }: { begin: string }) {
  const [invoer, setInvoer] = useState(begin);
  const [domein, setDomein] = useState<string | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const maak = (e: React.FormEvent) => {
    e.preventDefault();
    try { setDomein(leesDoel(invoer)); setFout(null); } catch (err) { setDomein(null); setFout(err instanceof DoelFout ? err.message : 'Dat is geen geldige domeinnaam.'); }
  };
  const site = 'https://scan.zutphen.online', beeld = `${site}/api/badge/${domein}`;
  return (
    <div className="space-y-5">
      <form onSubmit={maak} className="flex flex-col md:flex-row gap-3">
        <label htmlFor="badge" className="sr-only">Adres van de website</label>
        <input id="badge" type="text" inputMode="url" autoCapitalize="none" spellCheck={false} required maxLength={300} value={invoer} onChange={(e) => setInvoer(e.target.value)} placeholder="Bijv. jouwwinkel.nl" className="flex-1 px-4 py-4 bg-white border border-gray-300 rounded-xl text-lg text-gray-900 placeholder-gray-500" />
        <button type="submit" disabled={!invoer.trim()} className="bg-[var(--accent)] hover:bg-[#004494] text-white px-8 py-4 rounded-xl font-bold text-lg transition-colors disabled:opacity-60 min-w-[200px]">Maak badge</button>
      </form>
      {fout && <p role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-800">{fout}</p>}
      {domein && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-5">
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">Zo ziet hij eruit</h3>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={domein} src={`/api/badge/${domein}`} alt={`Badge voor ${domein}`} height={20} className="h-5" />
            <p className="text-sm text-gray-600 mt-2">De badge meet hooguit één keer per uur opnieuw.</p>
          </div>
          <Code titel="Voor je website (HTML)" code={`<a href="${site}/" target="_blank" rel="noopener"><img src="${beeld}" alt="Getest vanuit Zutphen" height="20"></a>`} />
          <Code titel="Voor GitHub en andere Markdown" code={`[![Getest vanuit Zutphen](${beeld})](${site}/)`} />
        </div>
      )}
    </div>
  );
}
