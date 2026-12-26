/** Van ruwe meetgegevens naar een antwoord in gewone taal. Alleen zuivere functies, zodat alles te testen is zonder netwerk. */
import type { CdnRij, Conclusie, DnsRij, DnsType, LandRij, LandStand, Plaats, SnelheidRij, SslRij } from './soorten.ts';
import { NODE_TAG, type Probe, type Uitkomst } from './globalping.ts';

const STAD: Record<string, string> = { London: 'Londen', Tokyo: 'Tokio', 'Sao Paulo': 'São Paulo', Moscow: 'Moskou', Paris: 'Parijs', Brussels: 'Brussel', 'Hong Kong': 'Hongkong' };
const landen = new Intl.DisplayNames(['nl'], { type: 'region' });
/** Landnaam bij een code. Bronnen geven soms '?' of iets anders dat geen landcode is. */
export const landnaam = (code: string) => (/^[A-Z]{2}$/.test(code) ? (landen.of(code) ?? code) : 'onbekend');
export const plaats = (p: Probe): Plaats => ({
  stad: STAD[p.city] ?? p.city, land: landnaam(p.country), landcode: p.country, netwerk: p.network, node: p.tags.includes(NODE_TAG), lat: p.latitude, lon: p.longitude,
});
export const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('nl-NL', { maximumFractionDigits: 1 })} seconden` : `${Math.round(n)} ms`);
const som = (r: string[], en = 'en') => (r.length < 2 ? (r[0] ?? '') : `${r.slice(0, -1).join(', ')} ${en} ${r[r.length - 1]}`);
/** "vanuit Zutphen", of eerlijk een andere plaats als onze node er niet bij was. */
const vanuit = (p: Plaats) => (p.node ? 'vanuit Zutphen' : `vanuit ${p.stad}`);
const kreeg = (n: number) => (n === 1 ? 'kreeg' : 'kregen');
const isGoed = (r: Uitkomst['result']) => r.status === 'finished';

/** Technische foutmelding van een meetpunt in gewone taal. */
export function foutTekst(r: Uitkomst['result']): string {
  const t = String(r.rawOutput ?? '');
  if (r.failureSource && r.failureSource !== 'target') return 'Dit meetpunt gaf geen resultaat';
  if (/ENOTFOUND|NXDOMAIN|ENODATA/i.test(t)) return 'De naam is niet gevonden';
  if (/ESERVFAIL|SERVFAIL|EREFUSED|EAI_AGAIN/i.test(t)) return 'De naamserver gaf een fout';
  if (/ECONNREFUSED/i.test(t)) return 'De verbinding is geweigerd';
  if (/ECONNRESET|socket hang up|EPIPE/i.test(t)) return 'De verbinding is verbroken';
  if (/TIMED?.?OUT|timeout/i.test(t)) return 'Geen antwoord binnen de tijd';
  if (/EHOSTUNREACH|ENETUNREACH/i.test(t)) return 'De server is niet te bereiken';
  if (/SSL|TLS|certificate|EPROTO/i.test(t)) return 'De beveiligde verbinding mislukte';
  return 'De meting is mislukt';
}
export const nietGevonden = (u: Uitkomst[]) => u.length > 0 && u.every((x) => !isGoed(x.result) && /ENOTFOUND|NXDOMAIN|ENODATA/i.test(String(x.result.rawOutput ?? '')));
const bestaatNiet = (doel: string): Conclusie => ({ toon: 'fout', kop: 'Deze naam is niet gevonden', tekst: `${doel} heeft geen adres op internet. Controleer of de naam goed is getypt.` });

/** Zutphen (of de Nederlandse vervanger) altijd vooraan. */
export function eerstNederland(u: Uitkomst[]): Uitkomst[] {
  const rang = (x: Uitkomst) => (x.probe.tags.includes(NODE_TAG) ? 0 : x.probe.country === 'NL' ? 1 : 2);
  return [...u].sort((a, b) => rang(a) - rang(b));
}

// --- snelheid -------------------------------------------------------------------------------------------------------------
export function duidSnelheid(doel: string, u: Uitkomst[], zonderHttps = false): { rijen: SnelheidRij[]; conclusie: Conclusie } {
  const rijen: SnelheidRij[] = u.map(({ probe, result: r }) => {
    const t = r.timings ?? {};
    return {
      plaats: plaats(probe), fout: isGoed(r) ? null : foutTekst(r), status: r.statusCode ?? null,
      tijden: isGoed(r) ? { dns: t.dns ?? 0, verbinden: t.tcp ?? 0, beveiligen: t.tls ?? 0, wachten: t.firstByte ?? 0, download: t.download ?? 0, totaal: t.total ?? 0 } : null,
    };
  });
  if (nietGevonden(u)) return { rijen, conclusie: bestaatNiet(doel) };
  const goed = rijen.filter((x) => x.tijden);
  if (!goed.length) return { rijen, conclusie: { toon: 'fout', kop: 'De website is niet bereikbaar', tekst: `Geen van de ${rijen.length} meetpunten kreeg antwoord van ${doel}.` } };
  const eerste = rijen[0].tijden ? rijen[0] : goed[0];
  const { totaal, wachten } = eerste.tijden!;
  if (eerste.status !== null && eerste.status >= 400)
    return { rijen, conclusie: { toon: 'let-op', kop: `De website antwoordt met foutcode ${eerste.status}`, tekst: eerste.status >= 500 ? 'De server geeft zelf een fout. De tijden zeggen dan weinig over de echte pagina.' : 'De website is er wel, maar laat dit meetpunt de pagina niet zien. De tijden gelden voor de foutmelding.' } };
  const geweigerd = goed.filter((x) => x.status !== null && x.status >= 400);
  const extra = [
    wachten > 500 && wachten > totaal / 2 ? 'De meeste tijd gaat op aan wachten op de server zelf. Daar valt de winst te halen.' : '',
    goed.length < rijen.length ? `${rijen.length - goed.length} van de ${rijen.length} meetpunten ${kreeg(rijen.length - goed.length)} geen antwoord.` : '',
    geweigerd.length ? `${som(geweigerd.map((x) => x.plaats.stad))} ${kreeg(geweigerd.length)} de pagina niet te zien (code ${[...new Set(geweigerd.map((x) => x.status))].join(' en ')}). Vaak is dat een beveiliging tegen automatische bezoekers.` : '',
    zonderHttps ? 'Let op: de website heeft geen beveiligde verbinding (https).' : '',
  ].filter(Boolean).join(' ');
  const [toon, woord]: [Conclusie['toon'], string] = totaal < 400 ? ['goed', 'snel'] : totaal < 1000 ? ['info', 'redelijk snel'] : ['let-op', 'traag'];
  return {
    rijen,
    conclusie: { toon: zonderHttps || goed.length < rijen.length ? 'let-op' : geweigerd.length && toon === 'goed' ? 'info' : toon, kop: `De pagina is er ${vanuit(eerste.plaats)} in ${ms(totaal)}`, tekst: `Dat is ${woord}. ${extra}`.trim() },
  };
}

// --- dns ------------------------------------------------------------------------------------------------------------------
export function duidDns(doel: string, type: DnsType, u: Uitkomst[]): { rijen: DnsRij[]; conclusie: Conclusie } {
  const rijen: DnsRij[] = u.map(({ probe, result: r }) => {
    const code = r.statusCodeName as string | null;
    // Bij een alias (CNAME) staan er ook andere soorten in het antwoord; alleen de gevraagde soort telt.
    const a = ((r.answers ?? []) as { type: string; ttl: number; value: string }[]).filter((x) => x.type === type);
    const fout = !isGoed(r) ? foutTekst(r) : code === 'NXDOMAIN' ? 'De naam bestaat niet' : code && code !== 'NOERROR' ? 'De naamserver gaf een fout' : null;
    return { plaats: plaats(probe), antwoorden: a.map((x) => x.value.replace(/\.$/, '')).sort(), groep: null, ttl: a.length ? Math.min(...a.map((x) => x.ttl)) : null, ms: r.timings?.total ?? null, fout };
  });
  const goed = rijen.filter((x) => !x.fout);
  const sleutels = [...new Set(goed.map((x) => x.antwoorden.join('\n')))];
  goed.forEach((x) => { x.groep = sleutels.indexOf(x.antwoorden.join('\n')); });
  const mis = rijen.length - goed.length;
  if (!goed.length) return { rijen, conclusie: rijen.every((x) => x.fout === 'De naam bestaat niet') ? bestaatNiet(doel) : { toon: 'fout', kop: 'Geen antwoord van de naamservers', tekst: `Geen enkel meetpunt kreeg een antwoord voor ${doel}.` } };
  if (sleutels.length === 1 && sleutels[0] === '') return { rijen, conclusie: { toon: 'info', kop: `Er is geen ${type}-record`, tekst: `${doel} bestaat, maar heeft geen gegevens van dit type.` } };
  const staart = mis ? ` ${mis} van de ${rijen.length} meetpunten ${kreeg(mis)} geen antwoord.` : '';
  if (sleutels.length === 1) return { rijen, conclusie: { toon: mis ? 'let-op' : 'goed', kop: 'Overal hetzelfde antwoord', tekst: `${goed.length} meetpunten over de hele wereld zien dezelfde ${type}-gegevens.${staart}` } };
  const ttl = Math.max(...goed.map((x) => x.ttl ?? 0));
  return {
    rijen,
    conclusie: {
      toon: 'info', kop: `Er zijn ${sleutels.length} verschillende antwoorden`,
      tekst: `Heb je net iets gewijzigd, dan staat het oude antwoord op sommige plekken nog in het geheugen${ttl ? `, hooguit nog ${duur(ttl)}` : ''}. ${type === 'A' || type === 'AAAA' ? 'Gebruikt de site een CDN, dan zijn verschillende adressen per werelddeel normaal.' : ''}${staart}`.trim(),
    },
  };
}
export const duur = (s: number) => (s >= 7200 ? `${Math.round(s / 3600)} uur` : s >= 120 ? `${Math.round(s / 60)} minuten` : `${s} seconden`);

// --- censuur --------------------------------------------------------------------------------------------------------------
type Punt = { land: string; ok: boolean; soort: 'ok' | 'geweigerd' | 'netwerk' | 'vals' | 'leeg'; tekst: string; ms: number | null; plaats: Plaats };
export function duidCensuur(doel: string, u: Uitkomst[]): { rijen: LandRij[]; conclusie: Conclusie } {
  const thuis = u[0];
  const basisStatus: number | null = thuis && isGoed(thuis.result) ? thuis.result.statusCode : null;
  const basisVertrouwd = thuis?.result.tls?.authorized !== false;
  const punt = ({ probe, result: r }: Uitkomst): Punt => {
    const p = { land: probe.country, plaats: plaats(probe), ms: r.timings?.total ?? null };
    if (!isGoed(r)) {
      const eigen = r.failureSource && r.failureSource !== 'target';
      return { ...p, ok: false, soort: eigen ? 'leeg' : 'netwerk', tekst: foutTekst(r) };
    }
    if (r.tls && r.tls.authorized === false && basisVertrouwd) return { ...p, ok: false, soort: 'vals', tekst: 'Iemand anders antwoordt: het certificaat klopt niet' };
    if (r.statusCode >= 400 && r.statusCode !== basisStatus) return { ...p, ok: false, soort: 'geweigerd', tekst: `De website weigert dit bezoek (code ${r.statusCode})` };
    return { ...p, ok: true, soort: 'ok', tekst: 'Bereikbaar' };
  };
  const punten = u.map(punt);
  if (nietGevonden(u)) return { rijen: [], conclusie: bestaatNiet(doel) };
  const rijen: LandRij[] = [...new Set(punten.map((p) => p.land))].map((code) => {
    const m = punten.filter((p) => p.land === code);
    const telt = m.filter((p) => p.soort !== 'leeg');
    const goed = telt.filter((p) => p.ok).length;
    let stand: LandStand = 'onbekend';
    if (telt.length) stand = goed === telt.length ? 'bereikbaar' : goed ? 'wisselend' : telt.every((p) => p.soort === 'geweigerd') ? 'geweigerd' : 'onbereikbaar';
    const uitleg = { bereikbaar: 'De website opent zoals in Nederland.', wisselend: 'Het ene netwerk komt er wel bij, het andere niet.', geweigerd: 'Het verkeer komt aan, maar de website zelf laat dit land niet toe.', onbereikbaar: 'Het verkeer komt niet aan. Dat past bij een blokkade in het land of bij de provider.', onbekend: 'De meetpunten in dit land gaven nu geen resultaat.' }[stand];
    return { land: m[0].plaats.land, landcode: code, stand, uitleg, metingen: m.map(({ plaats: pl, ok, tekst, ms: t }) => ({ plaats: pl, ok, tekst, ms: t })) };
  });
  if (!punten[0]?.ok) return { rijen, conclusie: { toon: 'fout', kop: 'De website doet het ook in Nederland niet', tekst: `${doel} is nu ook ${vanuit(punten[0].plaats)} niet bereikbaar. Daardoor valt er over andere landen niets te zeggen.` } };
  const buiten = rijen.slice(1);
  const namen = (s: LandStand) => buiten.filter((r) => r.stand === s).map((r) => r.land);
  const dicht = namen('onbereikbaar'), nee = namen('geweigerd'), half = namen('wisselend'), leeg = namen('onbekend');
  if (!dicht.length && !nee.length && !half.length)
    return leeg.length === buiten.length
      ? { rijen, conclusie: { toon: 'info', kop: 'Geen uitkomst uit andere landen', tekst: 'De meetpunten in die landen gaven nu geen resultaat. Probeer het later opnieuw.' } }
      : { rijen, conclusie: { toon: 'goed', kop: 'Geen blokkade gevonden', tekst: `De website opent in ${som(namen('bereikbaar'))}, net als in Nederland.` } };
  return {
    rijen,
    conclusie: {
      toon: 'let-op', kop: dicht.length ? `Niet bereikbaar in ${som(dicht)}` : nee.length ? `De website weigert bezoek uit ${som(nee)}` : `Wisselend bereikbaar in ${som(half)}`,
      tekst: [dicht.length && nee.length ? `Bezoek uit ${som(nee)} wordt door de website zelf geweigerd.` : '', (dicht.length || nee.length) && half.length ? `Wisselend in ${som(half)}.` : '', 'Er wordt per land vanaf twee plekken gemeten. Dat geeft een aanwijzing, geen bewijs.'].filter(Boolean).join(' '),
    },
  };
}

// --- cdn ------------------------------------------------------------------------------------------------------------------
const VLIEGVELD: Record<string, string> = {
  AMS: 'Amsterdam', FRA: 'Frankfurt', LHR: 'Londen', CDG: 'Parijs', BRU: 'Brussel', DUS: 'Düsseldorf', HAM: 'Hamburg', MUC: 'München', MAD: 'Madrid', MXP: 'Milaan', ARN: 'Stockholm', CPH: 'Kopenhagen', DUB: 'Dublin', HEL: 'Helsinki', WAW: 'Warschau', VIE: 'Wenen', ZRH: 'Zürich', PRG: 'Praag', OSL: 'Oslo', LIS: 'Lissabon',
  IAD: 'Washington', EWR: 'Newark', JFK: 'New York', ORD: 'Chicago', DFW: 'Dallas', LAX: 'Los Angeles', SFO: 'San Francisco', SJC: 'San José', SEA: 'Seattle', MIA: 'Miami', ATL: 'Atlanta', DEN: 'Denver', BOS: 'Boston', YYZ: 'Toronto', YUL: 'Montréal', BUF: 'Buffalo',
  GRU: 'São Paulo', GIG: 'Rio de Janeiro', EZE: 'Buenos Aires', SCL: 'Santiago', BOG: 'Bogotá', LIM: 'Lima', NRT: 'Tokio', HND: 'Tokio', KIX: 'Osaka', SIN: 'Singapore', HKG: 'Hongkong', ICN: 'Seoul', TPE: 'Taipei', BOM: 'Mumbai', DEL: 'Delhi', DXB: 'Dubai', BKK: 'Bangkok', CGK: 'Jakarta',
  JNB: 'Johannesburg', CPT: 'Kaapstad', LOS: 'Lagos', NBO: 'Nairobi', CAI: 'Caïro', SYD: 'Sydney', MEL: 'Melbourne', BNE: 'Brisbane', PER: 'Perth', AKL: 'Auckland',
};
export function herkenCdn(headers: Record<string, string | string[]>): { cdn: string; code: string | null } | null {
  const h = (n: string) => { const v = headers[n] ?? headers[Object.keys(headers).find((k) => k.toLowerCase() === n) ?? '']; return Array.isArray(v) ? v.join(', ') : v ? String(v) : ''; };
  const code = (m: RegExpMatchArray | null) => (m ? m[1].toUpperCase() : null);
  if (h('cf-ray')) return { cdn: 'Cloudflare', code: code(h('cf-ray').match(/-([A-Z]{3})\b/i)) };
  if (h('x-amz-cf-pop')) return { cdn: 'Amazon CloudFront', code: code(h('x-amz-cf-pop').match(/^([A-Z]{3})/i)) };
  if (h('x-vercel-id')) return { cdn: 'Vercel', code: code(h('x-vercel-id').match(/^([a-z]{3})\d/i)) };
  if (/cache-/.test(h('x-served-by'))) return { cdn: 'Fastly', code: code(h('x-served-by').match(/-([A-Z]{3})\s*$/)) };
  if (/^BunnyCDN/i.test(h('server'))) return { cdn: 'Bunny', code: null };
  if (h('x-nf-request-id')) return { cdn: 'Netlify', code: null };
  if (h('akamai-grn') || /akamai/i.test(h('server') + h('x-cache'))) return { cdn: 'Akamai', code: null };
  if (h('x-azure-ref')) return { cdn: 'Azure Front Door', code: null };
  if (/\bgoogle\b/i.test(h('via'))) return { cdn: 'Google Cloud', code: null };
  return null;
}
export function duidCdn(doel: string, u: Uitkomst[]): { rijen: CdnRij[]; conclusie: Conclusie } {
  const rijen: CdnRij[] = u.map(({ probe, result: r }) => {
    const c = isGoed(r) ? herkenCdn(r.headers ?? {}) : null;
    const t: number | null = isGoed(r) ? (r.timings?.tcp ?? null) : null;
    return {
      plaats: plaats(probe), cdn: c?.cdn ?? null, locatie: c?.code ? (VLIEGVELD[c.code] ?? c.code) : null, ms: t,
      // Gemeten in plaats van geraden: wie binnen 30 ms antwoordt, staat dichtbij.
      afstand: t === null ? null : t < 30 ? 'dichtbij' : t < 100 ? 'redelijk' : 'ver', fout: isGoed(r) ? null : foutTekst(r),
    };
  });
  if (nietGevonden(u)) return { rijen, conclusie: bestaatNiet(doel) };
  const goed = rijen.filter((x) => !x.fout);
  if (!goed.length) return { rijen, conclusie: { toon: 'fout', kop: 'De website is niet bereikbaar', tekst: `Geen enkel meetpunt kreeg antwoord van ${doel}.` } };
  const namen = [...new Set(goed.map((x) => x.cdn).filter((x): x is string => !!x))];
  const dichtbij = goed.filter((x) => x.afstand === 'dichtbij').length;
  const ver = goed.filter((x) => x.afstand === 'ver').map((x) => x.plaats.stad);
  const zin = `${dichtbij} van de ${goed.length} meetpunten ${dichtbij === 1 ? 'krijgt' : 'krijgen'} antwoord van dichtbij.`;
  if (!namen.length) return { rijen, conclusie: { toon: 'info', kop: 'Geen bekend CDN herkend', tekst: `${zin}${ver.length ? ` Voor bezoekers bij ${som(ver)} staat de website ver weg.` : ''}` } };
  return { rijen, conclusie: { toon: ver.length ? 'info' : 'goed', kop: `De website loopt via ${som(namen)}`, tekst: `${zin}${ver.length ? ` Bij ${som(ver)} moet het verkeer ver reizen.` : ''}` } };
}

// --- certificaat ----------------------------------------------------------------------------------------------------------
const DAG = 86_400_000;
export function certFout(code: string | null | undefined): string {
  const c = String(code ?? '');
  if (/ALTNAME|does not match/i.test(c)) return 'Het certificaat is voor een andere naam';
  if (/EXPIRED/i.test(c)) return 'Het certificaat is verlopen';
  if (/SELF_SIGNED|self.signed/i.test(c)) return 'Het certificaat is zelf gemaakt en wordt niet vertrouwd';
  if (/UNABLE_TO_(VERIFY|GET)|issuer/i.test(c)) return 'Er ontbreekt een tussencertificaat, of de uitgever is onbekend';
  if (/NOT_YET/i.test(c)) return 'Het certificaat is nog niet geldig';
  return 'Het certificaat wordt niet vertrouwd';
}
export function duidSsl(doel: string, u: Uitkomst[], nu = Date.now()): { rijen: SslRij[]; conclusie: Conclusie } {
  let kort = false;
  const rijen: SslRij[] = u.map(({ probe, result: r }) => {
    const t = r.tls;
    const leeg = { plaats: plaats(probe), geldig: false, uitgever: null, verloopt: null, dagen: null, protocol: null, vingerafdruk: null };
    if (!isGoed(r)) return { ...leeg, fout: foutTekst(r) };
    if (!t) return { ...leeg, fout: 'Er is geen certificaat' };
    const eind = Date.parse(t.expiresAt), begin = Date.parse(t.createdAt);
    const dagen = Number.isNaN(eind) ? null : Math.floor((eind - nu) / DAG);
    const verlopen = dagen !== null && eind < nu;
    // Certificaten met een korte looptijd worden vanzelf vernieuwd; waarschuw pas als het laatste kwart van de looptijd bijna om is.
    if (dagen !== null && dagen <= 14 && (Number.isNaN(begin) || eind - nu < (eind - begin) / 4)) kort = true;
    return { ...leeg, geldig: t.authorized !== false && !verlopen, fout: t.authorized === false ? certFout(t.error) : verlopen ? 'Het certificaat is verlopen' : null, uitgever: t.issuer?.O ?? t.issuer?.CN ?? null, verloopt: Number.isNaN(eind) ? null : new Date(eind).toISOString(), dagen, protocol: t.protocol ?? null, vingerafdruk: t.fingerprint256 ?? null };
  });
  if (nietGevonden(u)) return { rijen, conclusie: bestaatNiet(doel) };
  const met = rijen.filter((x) => x.verloopt), slecht = met.filter((x) => !x.geldig);
  if (!met.length) return { rijen, conclusie: { toon: 'fout', kop: 'Geen beveiligde verbinding', tekst: `Geen enkel meetpunt kreeg een certificaat van ${doel}. Browsers tonen dan "Niet beveiligd".` } };
  if (slecht.length) return { rijen, conclusie: { toon: 'fout', kop: slecht.length === met.length ? 'Het certificaat klopt niet' : `Het certificaat klopt niet op ${slecht.length} van de ${met.length} plekken`, tekst: `${slecht[0].fout}. Bezoekers krijgen daar een waarschuwing van hun browser.` } };
  const dagen = Math.min(...met.map((x) => x.dagen ?? Infinity)), aantal = new Set(met.map((x) => x.vingerafdruk)).size;
  const rest = rijen.length > met.length ? ` ${rijen.length - met.length} van de ${rijen.length} meetpunten ${kreeg(rijen.length - met.length)} geen antwoord.` : '';
  const over = dagen === 1 ? 'nog 1 dag' : `nog ${dagen} dagen`;
  if (kort) return { rijen, conclusie: { toon: 'let-op', kop: `Het certificaat is ${over} geldig`, tekst: `Het had nu al vernieuwd moeten zijn. Controleer of dat automatisch gebeurt.${rest}` } };
  return { rijen, conclusie: { toon: rest ? 'let-op' : 'goed', kop: 'Het certificaat is in orde', tekst: `Het is ${over} geldig.${aantal > 1 ? ' Niet overal is het hetzelfde certificaat. Dat is normaal als meerdere servers de site aanbieden.' : ''}${rest}` } };
}
