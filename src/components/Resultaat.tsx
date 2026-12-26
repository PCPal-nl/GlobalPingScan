'use client';

import dynamic from 'next/dynamic';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { CdnRij, DnsRij, LandRij, Plaats, SnelheidRij, SslRij, Toon, Uitslag } from '@/lib/soorten';

// De wereldkaart wordt pas opgehaald als iemand een route meet.
const Route = dynamic(() => import('./Route'), { loading: () => <p className="p-6 text-gray-600">De kaart wordt geladen…</p> });

const TOON: Record<Toon, { vak: string; icoon: typeof Info; kleur: string }> = {
  goed: { vak: 'bg-green-50 border-green-200', icoon: CheckCircle2, kleur: 'text-green-700' },
  info: { vak: 'bg-blue-50 border-blue-200', icoon: Info, kleur: 'text-blue-700' },
  'let-op': { vak: 'bg-amber-50 border-amber-200', icoon: AlertTriangle, kleur: 'text-amber-700' },
  fout: { vak: 'bg-red-50 border-red-200', icoon: XCircle, kleur: 'text-red-700' },
};
const getal = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('nl-NL', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} s` : `${Math.round(n)} ms`);

function Plek({ p }: { p: Plaats }) {
  return (
    <div className="min-w-0">
      <p className="font-semibold text-gray-900">{p.stad}{p.node && <span className="ml-2 align-middle text-xs font-semibold bg-[var(--accent)] text-white px-2 py-0.5 rounded">Onze node</span>}</p>
      <p className="text-sm text-gray-600 break-words">{p.land} · {p.netwerk}</p>
    </div>
  );
}
const Rijen = ({ children }: { children: React.ReactNode }) => <ul className="divide-y divide-gray-200">{children}</ul>;
const Fout = ({ t }: { t: string }) => <p className="text-red-700 font-medium">{t}</p>;

const FASEN = [
  ['dns', 'Naam opzoeken', 'bg-sky-400'], ['verbinden', 'Verbinden', 'bg-blue-600'], ['beveiligen', 'Beveiligen', 'bg-indigo-800'],
  ['wachten', 'Wachten op de server', 'bg-amber-500'], ['download', 'Downloaden', 'bg-green-600'],
] as const;

function Snelheid({ rijen, adres }: { rijen: SnelheidRij[]; adres: string }) {
  const geenPagina = (r: SnelheidRij) => (r.status ?? 0) >= 400;
  const max = Math.max(1, ...rijen.map((r) => (geenPagina(r) ? 0 : (r.tijden?.totaal ?? 0))));
  return (
    <>
      <div className="px-5 pt-5 text-sm text-gray-700">
        <p className="mb-3 break-all">Gemeten pagina: <strong>{adres}</strong></p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">{FASEN.map(([k, n, c]) => <li key={k} className="flex items-center gap-1.5"><span className={`w-3 h-3 rounded-sm ${c}`} aria-hidden />{n}</li>)}</ul>
      </div>
      <Rijen>
        {rijen.map((r, i) => (
          <li key={i} className="p-5">
            <div className="flex justify-between gap-4 mb-2"><Plek p={r.plaats} />{!r.tijden ? <Fout t={r.fout!} /> : geenPagina(r) ? <p className="font-semibold text-amber-800 text-right">Geen pagina (code {r.status})</p> : <p className="text-xl font-bold text-gray-900 tabular-nums whitespace-nowrap">{getal(r.tijden.totaal)}</p>}</div>
            {r.tijden && !geenPagina(r) && (
              <>
                <div className="flex h-3 rounded bg-gray-100 overflow-hidden" aria-hidden>{FASEN.map(([k, , c]) => <span key={k} className={c} style={{ width: `${(r.tijden![k] / max) * 100}%` }} />)}</div>
                <p className="mt-1.5 text-sm text-gray-600 tabular-nums">{FASEN.map(([k, n]) => `${n} ${getal(r.tijden![k])}`).join(' · ')}</p>
              </>
            )}
          </li>
        ))}
      </Rijen>
      <p className="px-5 pb-5 text-sm text-gray-600">Dit is de tijd voor de pagina zelf. Afbeeldingen en scripts laden daarna.</p>
    </>
  );
}

const GROEP = ['bg-green-50 border-green-300', 'bg-amber-50 border-amber-300', 'bg-sky-50 border-sky-300', 'bg-purple-50 border-purple-300'];
function Dns({ rijen, type }: { rijen: DnsRij[]; type: string }) {
  const meer = new Set(rijen.map((r) => r.groep).filter((g) => g !== null)).size > 1;
  return (
    <Rijen>
      {rijen.map((r, i) => (
        <li key={i} className="p-5 grid gap-2 md:grid-cols-[14rem_1fr]">
          <Plek p={r.plaats} />
          {r.fout ? <Fout t={r.fout} /> : r.antwoorden.length === 0 ? <p className="text-gray-600">Geen {type}-record</p> : (
            <div className={`rounded-lg border px-3 py-2 ${meer ? GROEP[(r.groep ?? 0) % GROEP.length] : 'bg-gray-50 border-gray-200'}`}>
              {meer && <p className="text-sm font-semibold text-gray-800">Antwoord {(r.groep ?? 0) + 1}</p>}
              <ul className="font-mono text-sm text-gray-900 break-all">{r.antwoorden.map((a, j) => <li key={j}>{a}</li>)}</ul>
            </div>
          )}
        </li>
      ))}
    </Rijen>
  );
}

const STAND = { bereikbaar: ['Bereikbaar', 'bg-green-100 text-green-800'], wisselend: ['Wisselend', 'bg-amber-100 text-amber-900'], geweigerd: ['Geweigerd door de site', 'bg-amber-100 text-amber-900'], onbereikbaar: ['Niet bereikbaar', 'bg-red-100 text-red-800'], onbekend: ['Geen uitkomst', 'bg-gray-200 text-gray-800'] } as const;
function Censuur({ rijen }: { rijen: LandRij[] }) {
  return (
    <Rijen>
      {rijen.map((r, i) => (
        <li key={r.landcode} className="p-5">
          <div className="flex flex-wrap justify-between gap-2 mb-1"><p className="font-semibold text-gray-900">{r.land}{i === 0 && <span className="font-normal text-gray-600"> (ter vergelijking)</span>}</p><span className={`text-sm font-semibold px-3 py-0.5 rounded-full ${STAND[r.stand][1]}`}>{STAND[r.stand][0]}</span></div>
          {i > 0 && <p className="text-sm text-gray-700 mb-2">{r.uitleg}</p>}
          <ul className="text-sm text-gray-600 space-y-0.5">{r.metingen.map((m, j) => <li key={j}>{m.plaats.stad}, {m.plaats.netwerk}: {m.ok ? `${m.tekst.toLowerCase()}${m.ms ? ` in ${getal(m.ms)}` : ''}` : <span className="text-red-700">{m.tekst.toLowerCase()}</span>}</li>)}</ul>
        </li>
      ))}
    </Rijen>
  );
}

const AFSTAND = { dichtbij: ['Dichtbij', 'text-green-700'], redelijk: ['Redelijk dichtbij', 'text-gray-800'], ver: ['Ver weg', 'text-amber-700'] } as const;
function Cdn({ rijen }: { rijen: CdnRij[] }) {
  return (
    <Rijen>
      {rijen.map((r, i) => (
        <li key={i} className="p-5 grid gap-2 md:grid-cols-[14rem_1fr_auto] md:items-center">
          <Plek p={r.plaats} />
          {r.fout ? <Fout t={r.fout} /> : <p className="text-gray-800">{r.cdn ? <>{r.cdn}{r.locatie && <>, antwoord uit <strong>{r.locatie}</strong></>}</> : 'Geen CDN herkend'}</p>}
          {r.afstand && <p className={`font-semibold tabular-nums ${AFSTAND[r.afstand][1]}`}>{AFSTAND[r.afstand][0]} ({getal(r.ms!)})</p>}
        </li>
      ))}
    </Rijen>
  );
}

function Ssl({ rijen }: { rijen: SslRij[] }) {
  const datum = (d: string) => new Date(d).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Amsterdam' });
  return (
    <Rijen>
      {rijen.map((r, i) => (
        <li key={i} className="p-5 grid gap-2 md:grid-cols-[14rem_1fr_auto] md:items-center">
          <Plek p={r.plaats} />
          {r.verloopt ? <p className="text-gray-800">Geldig tot <strong>{datum(r.verloopt)}</strong><span className="block text-sm text-gray-600">{[r.uitgever, r.protocol?.replace('TLSv', 'TLS ')].filter(Boolean).join(' · ')}</span></p> : <span />}
          <p className={`font-semibold ${r.geldig ? 'text-green-700' : 'text-red-700'}`}>{r.geldig ? 'In orde' : r.fout}</p>
        </li>
      ))}
    </Rijen>
  );
}

export default function Resultaat({ u }: { u: Uitslag }) {
  const t = TOON[u.conclusie.toon], Icoon = t.icoon;
  const tijd = new Date(u.gemeten).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' });
  const leeg = u.soort === 'route' ? !u.hops.length : !u.rijen.length;
  return (
    <section aria-label={`Uitslag voor ${u.doel}`}>
      <div className={`border rounded-2xl p-5 mb-4 flex gap-4 ${t.vak}`}>
        <Icoon className={`w-7 h-7 shrink-0 ${t.kleur}`} aria-hidden />
        <div>
          <h2 className="text-xl font-bold text-gray-900 text-balance">{u.conclusie.kop}</h2>
          <p className="text-gray-800 mt-1">{u.conclusie.tekst}</p>
          <p className="text-sm text-gray-600 mt-2">{u.doel}, gemeten om {tijd}{!u.vanuitZutphen && '. Onze node in Zutphen deed nu niet mee; een ander Nederlands meetpunt nam het over'}</p>
        </div>
      </div>
      {!leeg && (
        <div className="border border-gray-200 rounded-2xl overflow-hidden">
          {u.soort === 'snelheid' ? <Snelheid rijen={u.rijen} adres={u.adres} /> : u.soort === 'dns' ? <Dns rijen={u.rijen} type={u.type} /> : u.soort === 'route' ? <Route start={u.start} hops={u.hops} /> : u.soort === 'censuur' ? <Censuur rijen={u.rijen} /> : u.soort === 'cdn' ? <Cdn rijen={u.rijen} /> : <Ssl rijen={u.rijen} />}
        </div>
      )}
    </section>
  );
}
