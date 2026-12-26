/** De badge "Getest vanuit Zutphen", voor op andere websites. */
import { LRUCache } from 'lru-cache';
import { isNode, meetMetZutphen } from './globalping.ts';

export type Badge = { tijd: number | null; node: boolean; stand: 'goed' | 'weg' | 'onbekend' };
const UUR = 3600_000;
const cache = new LRUCache<string, { badge: Badge; tot: number }>({ max: 2000, ttl: 24 * UUR });
const lopend = new Map<string, Promise<Badge>>();

const xml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function teken({ tijd, node, stand }: Badge): string {
  const plek = node ? 'Zutphen' : 'Nederland';
  const [kleur, links] = stand === 'onbekend' ? ['#64748b', 'Meting volgt'] : stand === 'weg' || tijd === null ? ['#b91c1c', `Niet bereikbaar vanuit ${plek}`]
    : tijd < 30 ? ['#047857', `Supersnel vanuit ${plek} ⚡`] : tijd <= 100 ? ['#1d4ed8', `Snel vanuit ${plek} 👍`] : ['#c2410c', `Bereikbaar vanuit ${plek} 🌐`];
  const rechts = stand === 'goed' && tijd !== null ? `${Math.max(1, Math.round(tijd))} ms` : '';
  const l = Math.round(16 + [...links].reduce((n, c) => n + (c.codePointAt(0)! > 0x2000 ? 14 : 6.6), 0));
  const r = rechts ? Math.round(16 + rechts.length * 6.8) : 0;
  const naam = xml(`Zutphen.Online: ${links}${rechts ? ` ${rechts}` : ''}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${l + r}" height="20" role="img" aria-label="${naam}"><title>${naam}</title><clipPath id="r"><rect width="${l + r}" height="20" rx="3"/></clipPath><g clip-path="url(#r)"><rect width="${l}" height="20" fill="${kleur}"/>${r ? `<rect x="${l}" width="${r}" height="20" fill="#334155"/>` : ''}</g><g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11"><text x="${l / 2}" y="14">${xml(links)}</text>${r ? `<text x="${l + r / 2}" y="14">${rechts}</text>` : ''}</g></svg>`;
}

/** Reactietijd op poort 443, dus van de website zelf. Een gewone ping wordt vaak geblokkeerd en meldde dan ten onrechte "offline". */
async function meetBadge(doel: string): Promise<Badge> {
  const [x] = await meetMetZutphen('ping', doel, [], { protocol: 'TCP', port: 443, packets: 3 });
  const s = x.result.stats;
  if (x.result.failureSource && x.result.failureSource !== 'target') throw new Error('meetpunt gaf geen resultaat');
  const tijd = x.result.status === 'finished' && s?.rcv > 0 ? (s.min ?? s.avg) : null;
  return { tijd, node: isNode(x.probe), stand: tijd === null ? 'weg' : 'goed' };
}

/** mag: false als deze bezoeker over de limiet is. Dan wordt alleen getoond wat al bekend is. */
export async function haalBadge(doel: string, mag: () => boolean): Promise<Badge> {
  const c = cache.get(doel);
  if (c && c.tot > Date.now()) return c.badge;
  let p = lopend.get(doel);
  if (!p) {
    if (!mag()) return c?.badge ?? { tijd: null, node: true, stand: 'onbekend' };
    p = meetBadge(doel)
      .then((badge) => { cache.set(doel, { badge, tot: Date.now() + (badge.stand === 'goed' ? UUR : UUR / 12) }); return badge; })
      .catch((e): Badge => {
        // Een storing bij ons zegt niets over de website van een ander: toon de vorige uitslag.
        console.error('Badge niet gemeten:', doel, e instanceof Error ? e.message : e);
        const badge: Badge = c?.badge ?? { tijd: null, node: true, stand: 'onbekend' };
        cache.set(doel, { badge, tot: Date.now() + 5 * 60_000 });
        return badge;
      })
      .finally(() => lopend.delete(doel));
    lopend.set(doel, p);
  }
  return p;
}
