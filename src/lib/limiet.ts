import { LRUCache } from 'lru-cache';

const MINUUT = 60_000;
/** Per bezoeker, en voor de hele site samen (beschermt de credits en het internetadres waarvandaan we meten). */
export const PER_BEZOEKER = 20;
export const VENSTER_MIN = 10;
const PER_UUR_TOTAAL = 400;
const PER_DOEL_PER_UUR = 40;

const tellers = new LRUCache<string, number[]>({ max: 5000, ttl: 60 * MINUUT });

function tel(sleutel: string, max: number, vensterMs: number, nu: number): number | null {
  const recent = (tellers.get(sleutel) ?? []).filter((t) => t > nu - vensterMs);
  if (recent.length >= max) return Math.max(1, Math.ceil((recent[0] + vensterMs - nu) / MINUUT));
  recent.push(nu);
  tellers.set(sleutel, recent);
  return null;
}

/**
 * Het adres van de bezoeker. Apache zet het echte adres als laatste in X-Forwarded-For; alles daarvoor kan de bezoeker zelf hebben
 * meegestuurd of wisselt per verzoek. Bij IPv6 telt het /64-netwerk, want daarbinnen kan één aansluiting eindeloos wisselen.
 */
export function bezoeker(headers: Headers): string {
  const ip = (headers.get('x-forwarded-for') ?? '').split(',').pop()?.trim() || 'onbekend';
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [voor, na] = ip.split('::');
  const a = voor ? voor.split(':') : [];
  const b = na !== undefined && na ? na.split(':') : [];
  const vol = na === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return vol.slice(0, 4).map((d) => d.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

/** Geeft een melding als het maximum bereikt is, anders null. */
export function overLimiet(ip: string, doel: string, nu = Date.now()): string | null {
  const wacht = tel(`b:${ip}`, PER_BEZOEKER, VENSTER_MIN * MINUUT, nu);
  if (wacht) return `Je hebt het maximum van ${PER_BEZOEKER} metingen per ${VENSTER_MIN} minuten bereikt. Probeer het over ${wacht} ${wacht === 1 ? 'minuut' : 'minuten'} opnieuw.`;
  if (tel(`d:${doel}`, PER_DOEL_PER_UUR, 60 * MINUUT, nu)) return 'Deze website is het afgelopen uur al vaak gemeten. Probeer het later opnieuw.';
  if (tel('totaal', PER_UUR_TOTAAL, 60 * MINUUT, nu)) return 'Het is nu erg druk. Probeer het over een paar minuten opnieuw.';
  return null;
}
