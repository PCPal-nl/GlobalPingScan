/** Voert de metingen uit. Zelfde vraag binnen een minuut: zelfde antwoord, zonder opnieuw te meten. */
import { LRUCache } from 'lru-cache';
import { zelfdeSite } from './doel.ts';
import { duidCdn, duidCensuur, duidDns, duidSnelheid, duidSsl, eerstNederland, nietGevonden } from './duiding.ts';
import { isNode, MeetFout, meetMetZutphen, type Plek, type Uitkomst } from './globalping.ts';
import { duidRoute } from './route.ts';
import type { DnsType, Soort, Uitslag } from './soorten.ts';

const WERELD: Plek[] = ['EU', 'NA', 'SA', 'AS', 'AF', 'OC'].map((continent) => ({ continent, limit: 1 }));
const STEDEN: Plek[] = ['Frankfurt', 'London', 'New York', 'Tokyo', 'Sydney'].map((city) => ({ city, limit: 1 }));
const LANDEN: Plek[] = ['CN', 'RU', 'IR', 'TR'].map((country) => ({ country, limit: 2 }));

/** Waar stuurt de website bezoekers naartoe? Alleen volgen binnen dezelfde website. */
export function doorverwijzing(u: Uitkomst[], host: string): URL | null {
  const r = u[0]?.result;
  if (r?.status !== 'finished' || ![301, 302, 303, 307, 308].includes(r.statusCode)) return null;
  const kop = Object.entries(r.headers ?? {}).find(([k]) => k.toLowerCase() === 'location')?.[1];
  try {
    const naar = new URL(String(Array.isArray(kop) ? kop[0] : kop), `https://${host}/`);
    return /^https?:$/.test(naar.protocol) && !naar.port && !naar.username && zelfdeSite(naar.hostname, host) && naar.href.length < 400 ? naar : null;
  } catch {
    return null;
  }
}

async function snelheid(doel: string) {
  let u = eerstNederland(await meetMetZutphen('http', doel, STEDEN, { protocol: 'HTTPS' }));
  let adres = `https://${doel}/`, zonderHttps = false;
  if (u.every((x) => x.result.status !== 'finished') && !nietGevonden(u)) {
    const http = eerstNederland(await meetMetZutphen('http', doel, STEDEN, { protocol: 'HTTP' }));
    if (http.some((x) => x.result.status === 'finished')) { u = http; adres = `http://${doel}/`; zonderHttps = true; }
  }
  // Een doorverwijzing is geen pagina: meet waar de bezoeker echt uitkomt.
  for (let i = 0; i < 2; i++) {
    const naar = doorverwijzing(u, doel);
    if (!naar || naar.href === adres) break;
    try {
      const verzoek = naar.pathname === '/' && !naar.search ? {} : { request: { path: naar.pathname, ...(naar.search ? { query: naar.search.slice(1) } : {}) } };
      const v = eerstNederland(await meetMetZutphen('http', naar.hostname, STEDEN, { protocol: naar.protocol === 'https:' ? 'HTTPS' : 'HTTP', ...verzoek }));
      if (!v.some((x) => x.result.status === 'finished')) break;
      u = v; adres = naar.href; zonderHttps = naar.protocol === 'http:';
    } catch (e) {
      console.error('Doorverwijzing niet gemeten:', naar.href, e instanceof Error ? e.message : e);
      break;
    }
  }
  return { u, extra: { adres, ...duidSnelheid(new URL(adres).hostname, u, zonderHttps) } };
}

async function voerUit(soort: Soort, doel: string, type: DnsType): Promise<Uitslag> {
  const af = <T extends object>(u: Uitkomst[], extra: T) => ({ soort, doel, gemeten: new Date().toISOString(), vanuitZutphen: u.some((x) => isNode(x.probe)), ...extra }) as unknown as Uitslag;
  const http = async (plekken: Plek[]) => eerstNederland(await meetMetZutphen('http', doel, plekken, { protocol: 'HTTPS' }));
  switch (soort) {
    case 'snelheid': { const { u, extra } = await snelheid(doel); return af(u, extra); }
    case 'dns': { const u = eerstNederland(await meetMetZutphen('dns', doel, WERELD.map((p) => ({ ...p, limit: p.continent === 'AF' || p.continent === 'OC' ? 1 : 2 })), { query: { type } })); return af(u, { type, ...duidDns(doel, type, u) }); }
    case 'route': { const u = await meetMetZutphen('mtr', doel, [], { protocol: 'TCP', port: 443, packets: 5 }); return af(u, await duidRoute(doel, u)); }
    case 'censuur': { const u = await http(LANDEN); return af(u, duidCensuur(doel, u)); }
    case 'cdn': { const u = await http(WERELD); return af(u, duidCdn(doel, u)); }
    case 'ssl': { const u = await http(WERELD); return af(u, duidSsl(doel, u)); }
    default: throw new MeetFout('soort', 'Deze test bestaat niet.', 404);
  }
}

const klaar = new LRUCache<string, Uitslag>({ max: 500, ttl: 60_000 });
const lopend = new Map<string, Promise<Uitslag>>();
const sleutel = (s: Soort, d: string, t: DnsType) => `${s}:${d}:${s === 'dns' ? t : ''}`;

export const alBekend = (s: Soort, d: string, t: DnsType) => klaar.has(sleutel(s, d, t)) || lopend.has(sleutel(s, d, t));
export async function meetSoort(s: Soort, d: string, t: DnsType): Promise<Uitslag> {
  const k = sleutel(s, d, t), c = klaar.get(k);
  if (c) return c;
  let p = lopend.get(k);
  if (!p) {
    p = voerUit(s, d, t).then((r) => { klaar.set(k, r); return r; }).finally(() => lopend.delete(k));
    lopend.set(k, p);
  }
  return p;
}
