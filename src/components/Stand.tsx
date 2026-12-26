'use client';

import { useEffect, useState } from 'react';

/** Staat onze node in Zutphen aan? Wordt echt opgevraagd, en elke 5 minuten ververst zolang de pagina zichtbaar is. */
export default function Stand() {
  const [d, setD] = useState<{ node: boolean | null; credits: number | null } | null>(null);
  useEffect(() => {
    let weg = false;
    const haal = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch('/api/profile');
        if (r.ok && !weg) setD(await r.json());
      } catch { /* de volgende keer opnieuw */ }
    };
    haal();
    const t = setInterval(haal, 300_000);
    return () => { weg = true; clearInterval(t); };
  }, []);
  const [kleur, tekst] = !d || d.node === null ? ['bg-gray-400', 'wordt gecontroleerd'] : d.node ? ['bg-green-600', 'online'] : ['bg-amber-500', 'even niet bereikbaar'];
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 rounded-full border border-gray-200 text-sm text-gray-700" aria-live="polite">
      <span className="flex items-center gap-2"><span className={`w-2.5 h-2.5 rounded-full ${kleur}`} aria-hidden /> Node Zutphen: <strong className="font-semibold">{tekst}</strong></span>
      {d?.credits != null && <span className="text-gray-500 tabular-nums">Credits: {d.credits.toLocaleString('nl-NL')}</span>}
    </div>
  );
}
