/** De route naar een website: elke tussenstap met netwerk, reactietijd en geschatte plaats. */
import { LRUCache } from 'lru-cache';
import type { Conclusie, Hop, Plaats } from './soorten.ts';
import { landnaam, ms, nietGevonden, plaats } from './duiding.ts';
import type { Uitkomst } from './globalping.ts';

const RIPE = process.env.RIPESTAT_API ?? 'https://stat.ripe.net/data';
const cache = new LRUCache<string, { v: unknown }>({ max: 5000, ttl: 24 * 3600_000 });

export const isEigen = (ip: string) => /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|f[cd]|fe80:)/i.test(ip);

async function ripe(call: string, resource: string): Promise<unknown> {
  const k = `${call}:${resource}`;
  const c = cache.get(k);
  if (c) return c.v;
  try {
    const r = await fetch(`${RIPE}/${call}/data.json?resource=${encodeURIComponent(resource)}&sourceapp=zutphen-online-radar`, { signal: AbortSignal.timeout(4000), cache: 'no-store' });
    if (!r.ok) return null;
    const v = (await r.json())?.data ?? null;
    cache.set(k, { v });
    return v;
  } catch {
    return null; // zonder plaats of netwerknaam is de route nog steeds bruikbaar
  }
}

export function afstandKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/** Licht legt in glasvezel heen en terug ongeveer 100 km per milliseconde af. Een plaats die verder ligt, kan niet kloppen. */
export const kanKloppen = (start: Plaats, plek: { lat: number; lon: number }, rtt: number) => afstandKm(start, plek) <= rtt * 100 + 50;

/** RIPEstat zet er een technische naam voor: "CLOUDFLARENET - Cloudflare, Inc." en "KABELFOON DELTA Fiber Nederland B.V.". */
export const netwerknaam = (holder: string) => holder.replace(/^[A-Z0-9_-]+\s+(-\s+)?(?=.*[a-z])/, '').trim();

export async function duidRoute(doel: string, u: Uitkomst[]): Promise<{ start: Plaats; hops: Hop[]; conclusie: Conclusie }> {
  const { probe, result: r } = u[0];
  const start = plaats(probe);
  if (nietGevonden(u)) return { start, hops: [], conclusie: { toon: 'fout', kop: 'Deze naam is niet gevonden', tekst: `${doel} heeft geen adres op internet. Controleer of de naam goed is getypt.` } };
  type Ruw = { resolvedAddress: string | null; resolvedHostname: string | null; asn?: number[]; stats?: { avg: number | null; min: number | null; loss: number } };
  const ruw = (r.hops ?? []) as Ruw[];
  const laatsteMet = ruw.findLastIndex((h) => h.resolvedAddress);
  const hops = await Promise.all(
    ruw.slice(0, laatsteMet + 1).map(async (h, i): Promise<Hop> => {
      const ip = h.resolvedAddress, rtt = h.stats?.avg ?? null;
      // Adressen in het eigen netwerk van het meetpunt gaan niemand iets aan.
      if (ip && isEigen(ip)) return { nr: i + 1, adres: null, naam: null, netwerk: null, ms: rtt, verlies: h.stats?.loss ?? 0, eigen: true, plek: null };
      if (!ip) return { nr: i + 1, adres: null, naam: null, netwerk: null, ms: null, verlies: 100, eigen: false, plek: null };
      const [as, geo] = (await Promise.all([h.asn?.[0] ? ripe('as-overview', `AS${h.asn[0]}`) : null, ripe('maxmind-geo-lite', ip)])) as [
        { holder?: string } | null,
        { located_resources?: { locations?: { country?: string; city?: string; latitude?: number; longitude?: number }[] }[] } | null,
      ];
      const l = geo?.located_resources?.[0]?.locations?.[0];
      const plek = l?.country && /^[A-Z]{2}$/.test(l.country) && typeof l.latitude === 'number' && typeof l.longitude === 'number' ? { stad: l.city || null, land: landnaam(l.country), lat: l.latitude, lon: l.longitude } : null;
      return { nr: i + 1, adres: ip, naam: h.resolvedHostname && h.resolvedHostname !== ip ? h.resolvedHostname : null, netwerk: as?.holder ? netwerknaam(as.holder) : h.asn?.[0] ? `AS${h.asn[0]}` : null, ms: rtt, verlies: h.stats?.loss ?? 0, eigen: false, plek: plek && kanKloppen(start, plek, h.stats?.min ?? rtt ?? 0) ? plek : null };
    }),
  );
  const eind = hops[hops.length - 1];
  const aan = !!eind?.adres && eind.adres === r.resolvedAddress;
  const wie = start.node ? 'Zutphen' : start.stad;
  let conclusie: Conclusie;
  if (!hops.length) conclusie = { toon: 'fout', kop: 'De route kon niet worden gemeten', tekst: 'Geen enkele tussenstap gaf antwoord.' };
  else if (!aan) conclusie = { toon: 'info', kop: 'Het laatste stuk is niet zichtbaar', tekst: `Van ${wie} naar ${doel} zijn ${hops.length} stappen te zien. De website zelf antwoordt niet op deze meting. Dat komt vaak door een firewall en hoeft geen storing te zijn.` };
  else {
    const netten = new Set(ruw.map((h) => h.asn?.[0]).filter(Boolean)).size;
    const kop = `In ${hops.length} stappen van ${wie} naar ${doel}`;
    conclusie = eind.verlies > 20 // vijf pakketjes: één kwijt zegt nog niets
      ? { toon: 'let-op', kop, tekst: `Bij de website kwam ${Math.round(eind.verlies)}% van de pakketjes niet terug. Herhaal de meting om te zien of dat zo blijft.` }
      : { toon: 'goed', kop, tekst: `Heen en terug duurt ${ms(eind.ms ?? 0)}, ${netten ? `via ${netten} ${netten === 1 ? 'netwerk' : 'netwerken'}` : 'gemeten op poort 443'}.${eind.verlies > 0 ? ' Eén pakketje kwam niet terug. Dat gebeurt wel vaker.' : ' Onderweg raakte er niets kwijt.'}` };
  }
  return { start, hops, conclusie };
}
