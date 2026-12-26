import assert from 'node:assert/strict';
import test, { after, beforeEach } from 'node:test';
import { http, mis, nep, NODE, start } from './nep-globalping.ts';

const stop = await start();
const { meetSoort } = await import('../src/lib/metingen.ts');
const { haalBadge, teken } = await import('../src/lib/badge.ts');
const { meet, MeetFout } = await import('../src/lib/globalping.ts');
after(stop);
beforeEach(() => { nep.verzoeken = []; nep.nodeAan = true; nep.startCode = 202; nep.antwoord = () => http(); });
let n = 0;
const vers = () => `site${n++}.nl`;

test('snelheid: Zutphen vooraan, vijf steden erbij, en tweemaal vragen is een keer meten', async () => {
  const d = vers(), [a, b] = await Promise.all([meetSoort('snelheid', d, 'A'), meetSoort('snelheid', d, 'A')]);
  assert.ok(a.soort === 'snelheid' && a.rijen.length === 6 && a.rijen[0].plaats.node && a.vanuitZutphen);
  assert.equal(a, b); assert.equal(nep.verzoeken.length, 1);
});
test('snelheid: volgt een doorverwijzing binnen de site, niet naar een andere site', async () => {
  const d = vers();
  nep.antwoord = (v) => (v.target === d ? http({ statusCode: 301, headers: { location: `https://www.${d}/nl/?a=1` } }) : http());
  const a = await meetSoort('snelheid', d, 'A');
  assert.ok(a.soort === 'snelheid' && a.adres === `https://www.${d}/nl/?a=1`);
  assert.deepEqual(nep.verzoeken[1].measurementOptions, { protocol: 'HTTPS', request: { path: '/nl/', query: 'a=1' } });
  const e = vers(); nep.verzoeken = [];
  nep.antwoord = () => http({ statusCode: 302, headers: { location: 'https://elders.nl/' } });
  await meetSoort('snelheid', e, 'A');
  assert.equal(nep.verzoeken.length, 1);
});
test('snelheid: site zonder https wordt via http gemeten en dat staat erbij', async () => {
  nep.antwoord = (v) => (v.measurementOptions.protocol === 'HTTPS' ? mis('connect ECONNREFUSED') : http());
  const a = await meetSoort('snelheid', vers(), 'A');
  assert.ok(a.soort === 'snelheid' && a.adres.startsWith('http://')); assert.match(a.conclusie.tekst, /geen beveiligde verbinding/);
});
test('route: eigen adressen verborgen, onmogelijke plaats weg, netwerknaam erbij', async () => {
  const hop = (ip: string | null, avg: number) => ({ resolvedAddress: ip, resolvedHostname: ip === '192.168.0.1' ? '_gateway' : null, asn: ip && !ip.startsWith('192.') ? [64500] : [], stats: { avg, min: avg, loss: 0 } });
  nep.antwoord = () => ({ status: 'finished', resolvedAddress: '203.0.113.9', hops: [hop('192.168.0.1', 1), hop(null, 0), hop('198.51.100.7', 8), hop('198.51.100.8', 8), hop('203.0.113.9', 9)] });
  const a = await meetSoort('route', vers(), 'A');
  assert.ok(a.soort === 'route');
  assert.ok(!JSON.stringify(a).includes('192.168') && !JSON.stringify(a).includes('_gateway')); assert.equal(a.hops[0].eigen, true);
  assert.equal(a.hops[2].plek?.stad, 'Amsterdam'); assert.equal(a.hops[2].netwerk, 'Libnet B.V.');
  assert.equal(a.hops[3].plek, null, 'land onbekend'); assert.equal(a.hops[4].plek, null, 'Newark in 9 ms kan niet'); assert.match(a.conclusie.kop, /In 5 stappen van Zutphen/);
});
test('netwerknamen en verlies', async () => {
  const { netwerknaam } = await import('../src/lib/route.ts');
  assert.equal(netwerknaam('CLOUDFLARENET - Cloudflare, Inc.'), 'Cloudflare, Inc.'); assert.equal(netwerknaam('KABELFOON DELTA Fiber Nederland B.V.'), 'DELTA Fiber Nederland B.V.'); assert.equal(netwerknaam('SURFNET'), 'SURFNET');
  for (const [loss, toon] of [[20, 'goed'], [60, 'let-op']] as const) {
    nep.antwoord = () => ({ status: 'finished', resolvedAddress: '198.51.100.7', hops: [{ resolvedAddress: '198.51.100.7', asn: [], stats: { avg: 8, min: 8, loss } }] });
    assert.equal((await meetSoort('route', vers(), 'A')).conclusie.toon, toon);
  }
});
test('fouten van Globalping worden gewone zinnen', async () => {
  for (const [code, tekst] of [[422, /geen meetpunt/], [429, /te druk/], [400, /kan niet worden gemeten/], [500, /niet worden gestart/]] as const) {
    nep.startCode = code;
    await assert.rejects(meet('http', 'a.nl', [{ country: 'DE' }]), (e: Error) => e instanceof MeetFout && tekst.test(e.message));
  }
});
test('badge: meet op poort 443, storing bij ons is geen "niet bereikbaar"', async () => {
  nep.antwoord = () => ({ status: 'finished', stats: { min: 7.4, avg: 9, rcv: 3 } });
  const d = vers(), b = await haalBadge(d, () => true);
  assert.deepEqual(b, { tijd: 7.4, node: true, stand: 'goed' }); assert.match(teken(b), /Supersnel vanuit Zutphen ⚡.*7 ms/);
  assert.deepEqual([nep.verzoeken[0].type, nep.verzoeken[0].measurementOptions], ['ping', { protocol: 'TCP', port: 443, packets: 3 }]);
  await haalBadge(d, () => { throw new Error('uit de cache, dus geen limiet nodig'); });
  nep.startCode = 500; assert.equal((await haalBadge(vers(), () => true)).stand, 'onbekend');
  nep.startCode = 202; assert.equal((await haalBadge(vers(), () => false)).stand, 'onbekend');
  nep.antwoord = () => ({ status: 'finished', stats: { min: null, avg: null, rcv: 0 } }); assert.equal((await haalBadge(vers(), () => true)).stand, 'weg');
});
test('node valt weg terwijl wij denken dat hij er is: ander Nederlands meetpunt, en dat wordt gezegd', async () => {
  nep.nodeAan = false;
  const a = await meetSoort('snelheid', vers(), 'A');
  assert.ok(a.soort === 'snelheid' && !a.vanuitZutphen && a.rijen[0].plaats.landcode === 'NL'); assert.doesNotMatch(a.conclusie.kop, /Zutphen/);
  nep.antwoord = () => ({ status: 'finished', stats: { min: 9, avg: 9, rcv: 3 } });
  assert.match(teken(await haalBadge(vers(), () => true)), /vanuit Nederland/);
  assert.ok(NODE.tags.length);
});
