'use client';

import { useEffect, useMemo, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, LineString } from 'geojson';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Hop, Plaats } from '@/lib/soorten';

const B = 600, H = 320;
type Punt = { lat: number; lon: number; naam: string; nrs: number[] };

function Kaart({ start, hops }: { start: Plaats; hops: Hop[] }) {
  const [land, setLand] = useState<FeatureCollection | null>(null);
  useEffect(() => {
    let weg = false;
    fetch('/kaart.json').then((r) => r.json()).then((t: Topology<{ countries: GeometryCollection }>) => { if (!weg) setLand(feature(t, t.objects.countries) as FeatureCollection); }).catch(() => {});
    return () => { weg = true; };
  }, []);
  const punten = useMemo(() => {
    const p: Punt[] = [{ lat: start.lat, lon: start.lon, naam: start.stad, nrs: [0] }];
    for (const h of hops) {
      if (!h.plek) continue;
      const l = p[p.length - 1], naam = h.plek.stad ?? h.plek.land;
      if (Math.abs(l.lat - h.plek.lat) < 0.15 && Math.abs(l.lon - h.plek.lon) < 0.15) l.nrs.push(h.nr);
      else p.push({ lat: h.plek.lat, lon: h.plek.lon, naam, nrs: [h.nr] });
    }
    return p;
  }, [start, hops]);
  const { pad, proj } = useMemo(() => {
    const lijn = { type: 'MultiPoint' as const, coordinates: punten.map((p) => [p.lon, p.lat]) };
    const pr = geoMercator().fitExtent([[60, 50], [B - 60, H - 50]], lijn);
    // Niet te ver inzoomen: buurlanden in beeld maken een korte route herkenbaar.
    if (!Number.isFinite(pr.scale()) || pr.scale() > 5500) {
      const m = (k: 'lon' | 'lat') => (Math.min(...punten.map((p) => p[k])) + Math.max(...punten.map((p) => p[k]))) / 2;
      pr.scale(5500).center([m('lon'), m('lat')]).translate([B / 2, H / 2]);
    }
    return { pad: geoPath(pr), proj: pr };
  }, [punten]);
  if (punten.length < 2) return <p className="p-5 text-gray-700">Van deze route is geen betrouwbare plaats bekend, dus er is geen kaart.</p>;
  const lijn: LineString = { type: 'LineString', coordinates: punten.map((p) => [p.lon, p.lat]) };
  // Stippen met het nummer van de stap; de namen staan in de lijst. Plaatsen die elkaar raken krijgen één stip.
  const xy = (p: Punt) => proj([p.lon, p.lat]) ?? [0, 0];
  const dichtbij = (a: Punt, b: Punt) => Math.hypot(xy(a)[0] - xy(b)[0], xy(a)[1] - xy(b)[1]) < 32;
  const stippen: Punt[] = [];
  for (const p of punten) {
    const al = stippen.find((q) => dichtbij(p, q));
    if (al) al.nrs.push(...p.nrs); else stippen.push({ ...p, nrs: [...p.nrs] });
  }
  const label = (nrs: number[]) => { const n = [...new Set(nrs.filter(Boolean))]; return n.length > 1 ? `${n[0]}+` : `${n[0]}`; };
  return (
    <figure>
      <svg viewBox={`0 0 ${B} ${H}`} className="w-full h-auto bg-sky-50 block" role="img" aria-label={`Kaart van de route: ${punten.map((p) => p.naam).join(', ')}`}>
        <g fill="#e5e7eb" stroke="#fff" strokeWidth={1}>{land?.features.map((f, i) => <path key={i} d={pad(f) ?? ''} />)}</g>
        <path d={pad(lijn) ?? ''} fill="none" stroke="#0056b3" strokeWidth={3} strokeLinejoin="round" />
        {stippen.map((p, i) => {
          const [x, y] = xy(p);
          return i === 0 ? (
            <g key="start">
              <circle cx={x} cy={y} className="[r:12px] sm:[r:8px]" fill="#15803d" stroke="#fff" strokeWidth={2} />
              <text x={x} y={y} dy={34} textAnchor="middle" className="text-[22px] sm:text-[14px]" fontWeight={700} fill="#14532d" stroke="#fff" strokeWidth={4} paintOrder="stroke">{p.naam}</text>
            </g>
          ) : (
            <g key={p.nrs[0]}>
              <circle cx={x} cy={y} className="[r:17px] sm:[r:12px]" fill="#0056b3" stroke="#fff" strokeWidth={2} />
              <text x={x} y={y} dy="0.35em" textAnchor="middle" className="text-[17px] sm:text-[12px]" fontWeight={700} fill="#fff">{label(p.nrs)}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="px-5 pt-3 text-sm text-gray-600">De nummers verwijzen naar de stappen hieronder. De plaatsen zijn een schatting (RIPEstat, GeoLite). Wat door de gemeten tijd niet kan kloppen, is weggelaten.</figcaption>
    </figure>
  );
}

export default function Route({ start, hops }: { start: Plaats; hops: Hop[] }) {
  return (
    <>
      <Kaart start={start} hops={hops} />
      <ol className="divide-y divide-gray-200 mt-2">
        {hops.map((h) => (
          <li key={h.nr} className="px-5 py-3 grid grid-cols-[2rem_1fr_auto] gap-3 items-baseline">
            <span className="text-gray-500 tabular-nums">{h.nr}</span>
            <div className="min-w-0">
              <p className="text-gray-900 font-medium break-words">{h.eigen ? 'Eigen netwerk van het meetpunt' : h.adres ? (h.netwerk ?? 'Onbekend netwerk') : 'Deze stap antwoordt niet'}</p>
              {h.adres && <p className="text-sm text-gray-600 break-all">{[h.plek && [h.plek.stad, h.plek.land].filter(Boolean).join(', '), h.naam ?? h.adres].filter(Boolean).join(' · ')}</p>}
            </div>
            <span className="tabular-nums text-gray-900 whitespace-nowrap">{h.ms !== null ? `${h.ms.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} ms` : ''}</span>
          </li>
        ))}
      </ol>
      <p className="px-5 py-4 text-sm text-gray-600">Een stap die niet antwoordt is geen probleem, zolang de stappen erna het wel doen.</p>
    </>
  );
}
