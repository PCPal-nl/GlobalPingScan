import assert from 'node:assert/strict';
import test from 'node:test';
import { DoelFout, leesDoel, zelfdeSite } from '../src/lib/doel.ts';
import { bezoeker, overLimiet, PER_BEZOEKER } from '../src/lib/limiet.ts';

test('maakt een kale domeinnaam van gewone invoer', () => {
  for (const [in_, uit] of [['zutphen.online', 'zutphen.online'], ['  HTTPS://WWW.Voorbeeld.NL/pagina?x=1#y ', 'www.voorbeeld.nl'], ['voorbeeld.nl/contact', 'voorbeeld.nl'], ['voorbeeld.nl:8443', 'voorbeeld.nl'], ['voorbeeld.nl.', 'voorbeeld.nl'], ['café.nl', 'xn--caf-dma.nl'], ['http://a:b@voorbeeld.nl', 'voorbeeld.nl']])
    assert.equal(leesDoel(in_), uit, in_);
});
test('weigert alles wat geen openbare website is', () => {
  for (const x of ['', '   ', null, 5, 'localhost', 'router.lan', 'nas.local', '192.168.0.1', '8.8.8.8', 'http://2130706433', '0x7f.1', '[::1]', 'ftp://voorbeeld.nl', 'javascript:alert(1)', 'geen domein.nl', 'zutphen', '-fout.nl', 'a..nl', `${'a'.repeat(64)}.nl`, 'x'.repeat(400)])
    assert.throws(() => leesDoel(x), DoelFout, String(x));
});
test('herkent dezelfde website', () => {
  assert.ok(zelfdeSite('www.a.nl', 'a.nl') && zelfdeSite('a.nl', 'www.a.nl'));
  assert.ok(!zelfdeSite('fouta.nl', 'a.nl') && !zelfdeSite('b.nl', 'a.nl'));
});
test('bezoeker: alleen het laatste adres telt, dus vervalsen helpt niet', () => {
  const h = (v: string) => new Headers({ 'x-forwarded-for': v });
  assert.equal(bezoeker(h('1.1.1.1, 172.70.0.1, 81.0.0.5')), '81.0.0.5');
  assert.equal(bezoeker(h('9.9.9.9, 172.71.9.9, 81.0.0.5')), '81.0.0.5');
  assert.equal(bezoeker(h('2a02:a45f:1:2:aaaa::1')), bezoeker(h('2a02:a45f:1:2:bbbb:1:2:3')));
  assert.notEqual(bezoeker(h('2a02:a45f:1:3::1')), bezoeker(h('2a02:a45f:1:2::1')));
  assert.equal(bezoeker(new Headers()), 'onbekend');
});
test('limiet per bezoeker, met een venster dat weer opengaat', () => {
  const nu = 1e12;
  for (let i = 0; i < PER_BEZOEKER; i++) assert.equal(overLimiet('1.2.3.4', `a${i}.nl`, nu + i), null);
  assert.match(overLimiet('1.2.3.4', 'b.nl', nu + 100)!, /over 10 minuten/);
  assert.equal(overLimiet('1.2.3.5', 'b.nl', nu + 100), null);
  assert.equal(overLimiet('1.2.3.4', 'b.nl', nu + 601_000), null);
});
