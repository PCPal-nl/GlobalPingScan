/** Nagebootst Globalping en RIPEstat, zodat de tests niets naar buiten sturen. */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export const NODE = { continent: 'EU', country: 'NL', city: 'Zutphen', network: 'DELTA Fiber', asn: 15435, latitude: 52.14, longitude: 6.2, tags: ['eyeball-network', 'u-PCPal-nl'] };
export const probe = (country: string, city: string, continent = 'EU', extra = {}) => ({ continent, country, city, network: `Net ${city}`, asn: 1, latitude: 50, longitude: 8, tags: ['datacenter-network'], ...extra });
export const http = (extra: object = {}) => ({ status: 'finished', statusCode: 200, headers: {}, timings: { total: 200, dns: 5, tcp: 10, tls: 20, firstByte: 150, download: 15 }, tls: { authorized: true, protocol: 'TLSv1.3', createdAt: '2026-12-01T00:00:00Z', expiresAt: '2027-03-01T00:00:00Z', issuer: { O: 'Uitgever' }, fingerprint256: 'AA' }, ...extra });
export const mis = (rawOutput: string, failureSource = 'target') => ({ status: 'failed', failureSource, rawOutput, timings: {} });

type Verzoek = { type: string; target: string; locations: Record<string, unknown>[]; measurementOptions: Record<string, unknown> };
export const nep = {
  verzoeken: [] as Verzoek[], nodeAan: true, startCode: 202,
  antwoord: (() => http()) as (v: Verzoek, p: typeof NODE) => object,
};

export async function start() {
  const metingen = new Map<string, { n: number; body: object }>();
  const s = createServer((q, a) => {
    let d = '';
    q.on('data', (x) => (d += x)).on('end', () => {
      const uit = (code: number, b: unknown) => { a.writeHead(code, { 'Content-Type': 'application/json' }); a.end(JSON.stringify(b)); };
      if (q.url === '/v1/probes') return uit(200, nep.nodeAan ? [NODE] : [probe('NL', 'Arnhem')]);
      if (q.url === '/v1/limits') return uit(200, { credits: { remaining: 1234 } });
      if (q.url!.startsWith('/ripe/as-overview')) return uit(200, { data: { holder: 'LIBNET - Libnet B.V.' } });
      if (q.url!.startsWith('/ripe/maxmind')) {
        const ip = new URL(q.url!, 'http://x').searchParams.get('resource');
        const l = ip === '198.51.100.8' ? { country: '?', city: '', latitude: 0, longitude: 0 } : ip === '203.0.113.9' ? { country: 'US', city: 'Newark', latitude: 40.7, longitude: -74.2 } : { country: 'NL', city: 'Amsterdam', latitude: 52.37, longitude: 4.9 };
        return uit(200, { data: { located_resources: [{ locations: [l] }] } });
      }
      if (q.method === 'POST') {
        const v = JSON.parse(d) as Verzoek;
        nep.verzoeken.push(v);
        if (nep.startCode !== 202) return uit(nep.startCode, { error: { type: nep.startCode === 422 ? 'no_probes_found' : 'x' } });
        const ps = v.locations.flatMap((l) => {
          if (l.magic === 'u-PCPal-nl') return nep.nodeAan ? [NODE] : [];
          const n = Number(l.limit ?? 1);
          return Array.from({ length: n }, (_, i) => probe(String(l.country ?? 'DE'), String(l.city ?? `${l.country ?? l.continent}${i}`), String(l.continent ?? 'EU'))) as (typeof NODE)[];
        });
        if (!ps.length) return uit(422, { error: { type: 'no_probes_found' } });
        const id = `m${metingen.size}`;
        metingen.set(id, { n: 0, body: { results: ps.map((p) => ({ probe: p, result: nep.antwoord(v, p) })) } });
        return uit(202, { id });
      }
      const m = metingen.get(q.url!.split('/').pop()!);
      if (!m) return uit(404, {});
      return uit(200, { status: m.n++ ? 'finished' : 'in-progress', ...m.body });
    });
  });
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  const b = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
  process.env.GLOBALPING_API = `${b}/v1`;
  process.env.RIPESTAT_API = `${b}/ripe`;
  return () => s.close();
}
