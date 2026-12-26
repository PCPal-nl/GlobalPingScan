import assert from 'node:assert/strict';
import test from 'node:test';
import { certFout, duidCdn, duidCensuur, duidDns, duidSnelheid, duidSsl, herkenCdn } from '../src/lib/duiding.ts';
import type { Uitkomst } from '../src/lib/globalping.ts';
import { http, mis, NODE, probe } from './nep-globalping.ts';

const nl = (r: object): Uitkomst => ({ probe: NODE, result: r });
const in_ = (land: string, r: object, stad = land): Uitkomst => ({ probe: probe(land, stad), result: r });
const tijd = (total: number, firstByte = 10) => http({ timings: { total, dns: 1, tcp: 1, tls: 1, firstByte, download: 1 } });

test('snelheid', () => {
  assert.equal(duidSnelheid('a.nl', [nl(tijd(200))]).conclusie.kop, 'De pagina is er vanuit Zutphen in 200 ms');
  assert.equal(duidSnelheid('a.nl', [nl(tijd(200))]).conclusie.toon, 'goed');
  const traag = duidSnelheid('a.nl', [nl(tijd(2300, 2000))]).conclusie;
  assert.equal(traag.toon, 'let-op'); assert.match(traag.kop, /2,3 seconden/); assert.match(traag.tekst, /wachten op de server/);
  assert.match(duidSnelheid('a.nl', [in_('NL', tijd(200), 'Arnhem')]).conclusie.kop, /vanuit Arnhem/);
  assert.match(duidSnelheid('a.nl', [nl(http({ statusCode: 403 }))]).conclusie.kop, /foutcode 403/);
  assert.match(duidSnelheid('a.nl', [nl(mis('queryA ENOTFOUND a.nl'))]).conclusie.kop, /niet gevonden/);
  assert.match(duidSnelheid('a.nl', [nl(mis('connect ECONNREFUSED')), in_('DE', mis('timeout'))]).conclusie.kop, /niet bereikbaar/);
  assert.match(duidSnelheid('a.nl', [nl(tijd(100)), in_('DE', mis('timeout'))]).conclusie.tekst, /1 van de 2 meetpunten kreeg/);
  const dicht = duidSnelheid('a.nl', [nl(tijd(100)), in_('US', http({ statusCode: 403 }), 'New York'), in_('JP', http({ statusCode: 403 }), 'Tokyo')]).conclusie;
  assert.equal(dicht.toon, 'info'); assert.match(dicht.tekst, /New York en Tokio kregen de pagina niet te zien \(code 403\)/);
});

const dns = (w: string[], ttl = 300, type = 'A') => ({ status: 'finished', statusCodeName: 'NOERROR', timings: { total: 9 }, answers: w.map((value) => ({ type, ttl, value })) });
test('dns', () => {
  const gelijk = duidDns('a.nl', 'A', [nl(dns(['2.2.2.2', '1.1.1.1'])), in_('DE', dns(['1.1.1.1', '2.2.2.2']))]);
  assert.equal(gelijk.conclusie.toon, 'goed', 'een andere volgorde is geen ander antwoord');
  const anders = duidDns('a.nl', 'A', [nl(dns(['1.1.1.1'], 7200)), in_('DE', dns(['3.3.3.3'], 60))]);
  assert.match(anders.conclusie.kop, /2 verschillende/); assert.match(anders.conclusie.tekst, /2 uur/); assert.deepEqual(anders.rijen.map((r) => r.groep), [0, 1]);
  assert.match(duidDns('a.nl', 'MX', [nl(dns([]))]).conclusie.kop, /geen MX-record/);
  assert.match(duidDns('a.nl', 'A', [nl({ status: 'finished', statusCodeName: 'NXDOMAIN', answers: [] })]).conclusie.kop, /niet gevonden/);
  assert.equal(duidDns('a.nl', 'A', [nl({ ...dns(['1.1.1.1']), answers: [{ type: 'CNAME', ttl: 5, value: 'b.nl.' }, { type: 'A', ttl: 60, value: '1.1.1.1' }] })]).rijen[0].antwoorden.length, 1);
});

test('censuur: vergelijken met Nederland', () => {
  const vier = (a: object, b: object) => duidCensuur('a.nl', [nl(http()), in_('CN', a), in_('CN', b), in_('RU', http()), in_('RU', http())]);
  assert.equal(vier(http(), http()).conclusie.toon, 'goed');
  assert.match(vier(mis('ECONNRESET'), mis('timeout')).conclusie.kop, /Niet bereikbaar in China/);
  assert.equal(vier(mis('timeout'), http()).rijen[1].stand, 'wisselend');
  assert.match(vier(http({ statusCode: 403 }), http({ statusCode: 403 })).conclusie.kop, /weigert bezoek uit China/);
  assert.equal(vier(http({ tls: { authorized: false } }), http({ tls: { authorized: false } })).rijen[1].stand, 'onbereikbaar');
  assert.equal(vier(mis('x', 'probe'), mis('x', 'probe')).rijen[1].stand, 'onbekend', 'een kapot meetpunt is geen blokkade');
  assert.match(duidCensuur('a.nl', [nl(mis('timeout')), in_('CN', mis('timeout'))]).conclusie.kop, /ook in Nederland niet/);
  assert.equal(duidCensuur('a.nl', [nl(http({ statusCode: 403 })), in_('CN', http({ statusCode: 403 }))]).rijen[1].stand, 'bereikbaar', 'zelfde antwoord als in Nederland');
});

test('cdn', () => {
  assert.deepEqual(herkenCdn({ 'CF-Ray': '9b1-AMS' }), { cdn: 'Cloudflare', code: 'AMS' });
  assert.deepEqual(herkenCdn({ 'x-amz-cf-pop': 'FRA56-P1' }), { cdn: 'Amazon CloudFront', code: 'FRA' });
  assert.deepEqual(herkenCdn({ 'x-vercel-id': 'fra1::iad1::x' }), { cdn: 'Vercel', code: 'FRA' });
  assert.deepEqual(herkenCdn({ 'x-served-by': 'cache-iad-1-IAD, cache-ams21054-AMS' }), { cdn: 'Fastly', code: 'AMS' });
  assert.equal(herkenCdn({ server: 'nginx' }), null);
  const u = duidCdn('a.nl', [nl(http({ headers: { 'cf-ray': 'x-AMS' } })), in_('AU', http({ timings: { tcp: 250 } }), 'Sydney')]);
  assert.match(u.conclusie.tekst, /1 van de 2 meetpunten krijgt antwoord van dichtbij\. Bij Sydney/); assert.equal(u.rijen[0].locatie, 'Amsterdam');
});

const nu = Date.parse('2026-12-26T12:00:00Z');
const cert = (eind: string, extra: object = {}, begin = '2026-10-01T00:00:00Z') => http({ tls: { authorized: true, createdAt: begin, expiresAt: eind, issuer: { O: 'X' }, fingerprint256: 'A', ...extra } });
test('certificaat', () => {
  assert.equal(duidSsl('a.nl', [nl(cert('2027-03-01T00:00:00Z'))], nu).conclusie.toon, 'goed');
  assert.match(duidSsl('a.nl', [nl(cert('2027-01-02T00:00:00Z'))], nu).conclusie.kop, /nog 6 dagen/);
  assert.equal(duidSsl('a.nl', [nl(cert('2026-12-31T00:00:00Z', {}, '2026-12-25T00:00:00Z'))], nu).conclusie.toon, 'goed', 'kort lopend certificaat is normaal');
  assert.match(duidSsl('a.nl', [nl(cert('2026-12-20T00:00:00Z', { authorized: false, error: 'CERT_HAS_EXPIRED' }))], nu).conclusie.tekst, /verlopen/);
  assert.match(duidSsl('a.nl', [nl(http({ tls: null }))], nu).conclusie.kop, /Geen beveiligde verbinding/);
  assert.match(duidSsl('a.nl', [nl(cert('2027-03-01T00:00:00Z')), in_('DE', cert('2027-03-01T00:00:00Z', { fingerprint256: 'B' }))], nu).conclusie.tekst, /Dat is normaal/);
  assert.match(certFout('ERR_TLS_CERT_ALTNAME_INVALID'), /andere naam/);
});
