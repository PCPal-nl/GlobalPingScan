'use client';

import { useEffect, useRef, useState } from 'react';
import { Award, Globe, Lock, Map as MapIcon, Search, Server, Shield, Zap, type LucideIcon } from 'lucide-react';
import { DNS_TYPES, SOORTEN, type DnsType, type Soort, type Uitslag } from '@/lib/soorten';
import BadgeMaker from './BadgeMaker';
import Resultaat from './Resultaat';

type Tab = Soort | 'badge';
const TABS: { id: Tab; naam: string; icoon: LucideIcon; uitleg: string }[] = [
  { id: 'snelheid', naam: 'Snelheidstest', icoon: Zap, uitleg: 'Hoe snel komt de pagina binnen, vanuit Zutphen en vijf wereldsteden?' },
  { id: 'dns', naam: 'DNS Propagatie', icoon: Server, uitleg: 'Ziet de hele wereld dezelfde DNS-gegevens? Handig na een wijziging of verhuizing.' },
  { id: 'route', naam: 'Traceroute Map', icoon: MapIcon, uitleg: 'Welke weg legt het verkeer af van Zutphen naar de website, en waar zit de vertraging?' },
  { id: 'censuur', naam: 'Censuur Scanner', icoon: Shield, uitleg: 'Opent de website ook in China, Rusland, Iran en Turkije? Vergeleken met Nederland.' },
  { id: 'cdn', naam: 'CDN Routing', icoon: Globe, uitleg: 'Krijgen bezoekers in elk werelddeel antwoord van een server in de buurt?' },
  { id: 'ssl', naam: 'SSL Checker', icoon: Lock, uitleg: 'Klopt het certificaat overal, en hoelang is het nog geldig?' },
  { id: 'badge', naam: 'Badge', icoon: Award, uitleg: 'Laat op je eigen website zien hoe snel die reageert vanuit Zutphen.' },
];

export default function Radar() {
  const [tab, setTab] = useState<Tab>('snelheid');
  const [doel, setDoel] = useState('');
  const [type, setType] = useState<DnsType>('A');
  const [bezig, setBezig] = useState<Soort | null>(null);
  // Elke test bewaart zijn eigen uitslag, zodat je kunt wisselen zonder iets kwijt te raken.
  const [uitslagen, setUitslagen] = useState<Partial<Record<Soort, Uitslag>>>({});
  const [fouten, setFouten] = useState<Partial<Record<Soort, string>>>({});
  const verzoek = useRef<AbortController | null>(null);
  const knoppen = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  // Een gedeelde link vult het formulier in. Meten begint pas als iemand op de knop drukt.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const t = q.get('test') as Tab, s = q.get('site');
     
    if (t && TABS.some((x) => x.id === t)) setTab(t);
    if (s) setDoel(s.slice(0, 253));
    return () => verzoek.current?.abort();
  }, []);

  const adresbalk = (t: Tab, s: string) => history.replaceState(null, '', `?${new URLSearchParams({ test: t, ...(s ? { site: s } : {}) })}`);
  const kies = (t: Tab) => { setTab(t); adresbalk(t, doel.trim()); };
  const toets = (e: React.KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const naar = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (naar === undefined) return;
    e.preventDefault();
    const t = TABS[(naar + TABS.length) % TABS.length].id;
    kies(t);
    knoppen.current[t]?.focus();
  };

  async function meet(e: React.FormEvent) {
    e.preventDefault();
    if (tab === 'badge') return;
    const soort = tab;
    verzoek.current?.abort();
    const c = new AbortController();
    verzoek.current = c;
    setBezig(soort);
    setFouten((f) => ({ ...f, [soort]: undefined }));
    try {
      const r = await fetch(`/api/test/${soort}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ target: doel, type }), signal: c.signal });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d) throw new Error(d?.error ?? 'De meting is mislukt. Probeer het zo opnieuw.');
      setUitslagen((u) => ({ ...u, [soort]: d }));
      setDoel(d.doel);
      adresbalk(soort, d.doel);
    } catch (err) {
      if (c.signal.aborted) return;
      setUitslagen((u) => ({ ...u, [soort]: undefined }));
      setFouten((f) => ({ ...f, [soort]: err instanceof TypeError ? 'Er is geen verbinding. Controleer je internet en probeer het opnieuw.' : (err as Error).message }));
    } finally {
      if (verzoek.current === c) setBezig(null);
    }
  }

  const huidig = TABS.find((t) => t.id === tab)!;
  const isTest = (SOORTEN as readonly string[]).includes(tab);
  const uitslag = isTest ? uitslagen[tab as Soort] : undefined, fout = isTest ? fouten[tab as Soort] : undefined;

  return (
    <>
      <section className="bg-gray-50 border border-gray-200 rounded-2xl p-4 md:p-8 max-w-4xl mx-auto mb-8" aria-label="Test kiezen en starten">
        <div role="tablist" aria-label="Soort test" onKeyDown={toets} className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 mb-6">
          {TABS.map(({ id, naam, icoon: Icoon }) => (
            <button key={id} ref={(el) => { knoppen.current[id] = el; }} role="tab" type="button" id={`tab-${id}`} aria-selected={tab === id} aria-controls="paneel" tabIndex={tab === id ? 0 : -1} onClick={() => kies(id)}
              className={`flex items-center gap-2 px-3 py-3 rounded-lg font-medium text-sm md:text-base text-left transition-colors ${tab === id ? 'bg-[var(--accent)] text-white' : 'text-gray-700 hover:bg-gray-200'}`}>
              <Icoon className="w-4 h-4 shrink-0" aria-hidden /> {naam}
            </button>
          ))}
        </div>
        <div role="tabpanel" id="paneel" aria-labelledby={`tab-${tab}`}>
          <p className="text-gray-700 mb-4">{huidig.uitleg}</p>
          {tab === 'badge' ? <BadgeMaker begin={doel} /> : (
            <form onSubmit={meet} className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <label htmlFor="doel" className="sr-only">Adres van de website</label>
                <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
                <input id="doel" type="text" inputMode="url" autoComplete="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} required maxLength={300} value={doel} onChange={(e) => setDoel(e.target.value)} placeholder="Bijv. zutphen.online of jouwwinkel.nl"
                  className="w-full pl-12 pr-4 py-4 bg-white border border-gray-300 rounded-xl text-lg text-gray-900 placeholder-gray-500" />
              </div>
              {tab === 'dns' && (
                <label className="flex items-center gap-2 bg-white border border-gray-300 rounded-xl px-4 py-3 md:py-0 text-gray-700">
                  <span className="text-sm">Type</span>
                  <select value={type} onChange={(e) => setType(e.target.value as DnsType)} className="bg-white text-gray-900 font-medium py-1 flex-1">{DNS_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
                </label>
              )}
              <button type="submit" disabled={bezig === tab || !doel.trim()} className="bg-[var(--accent)] hover:bg-[#004494] text-white px-8 py-4 rounded-xl font-bold text-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed min-w-[200px]">
                {bezig === tab ? 'Bezig met meten…' : 'Scan Mijn Website'}
              </button>
            </form>
          )}
        </div>
      </section>

      <div className="max-w-4xl mx-auto" aria-live="polite" aria-busy={bezig === tab}>
        {bezig === tab ? (
          <div className="border border-gray-200 rounded-2xl p-8 text-center text-gray-700">
            <div className="w-8 h-8 mx-auto mb-4 border-4 border-gray-200 border-t-[var(--accent)] rounded-full animate-spin" aria-hidden />
            {tab === 'route' ? 'De route wordt gemeten. Dat duurt iets langer dan de andere tests.' : 'De meetpunten zijn bezig. Dat duurt een paar seconden.'}
          </div>
        ) : fout ? (
          <p role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-800">{fout}</p>
        ) : uitslag ? <Resultaat u={uitslag} /> : null}
      </div>
    </>
  );
}
