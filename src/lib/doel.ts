/**
 * Maakt van wat een bezoeker intypt een kale domeinnaam.
 *
 * Alleen domeinnamen: geen IP-adressen, poorten, paden of interne namen. De metingen vertrekken onder andere vanaf ons eigen
 * internetadres in Zutphen. Er mag dus niets mee opgevraagd worden wat een gewone bezoeker van een website niet zou opvragen.
 */
export class DoelFout extends Error {}

const INTERN = /(^|\.)(localhost|local|localdomain|internal|intranet|lan|home|corp|private|test|example|invalid|onion|arpa)$/;
const LABEL = /^(?!-)[a-z0-9_-]{1,63}(?<!-)$/;

export function leesDoel(invoer: unknown): string {
  if (typeof invoer !== 'string' || !invoer.trim()) throw new DoelFout('Vul een domeinnaam in, bijvoorbeeld zutphen.online.');
  const ruw = invoer.trim();
  if (ruw.length > 300 || /\s/.test(ruw)) throw new DoelFout('Dat is geen geldige domeinnaam. Vul bijvoorbeeld zutphen.online in.');
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(ruw) && !/^https?:\/\//i.test(ruw)) throw new DoelFout('Alleen websites (http of https) kunnen worden gemeten.');
  let host: string;
  try {
    // De URL-klasse zet ook namen met accenten om (café.nl wordt xn--caf-dma.nl) en knipt pad, poort en gebruikersnaam eraf.
    host = new URL(/^https?:\/\//i.test(ruw) ? ruw : `https://${ruw}`).hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    throw new DoelFout('Dat is geen geldige domeinnaam. Vul bijvoorbeeld zutphen.online in.');
  }
  if (host.startsWith('[') || /^[\d.]+$/.test(host)) throw new DoelFout('Vul een domeinnaam in, geen IP-adres.');
  const delen = host.split('.');
  if (host.length > 253 || delen.length < 2 || !delen.every((d) => LABEL.test(d)) || !/^(xn--[a-z0-9-]+|[a-z]{2,})$/.test(delen[delen.length - 1]))
    throw new DoelFout('Dat is geen volledige domeinnaam. Vul bijvoorbeeld zutphen.online in.');
  if (INTERN.test(host)) throw new DoelFout('Alleen openbare websites kunnen worden gemeten.');
  return host;
}

/** Horen twee namen bij dezelfde website? www.voorbeeld.nl en voorbeeld.nl wel, een heel andere naam niet. */
export function zelfdeSite(a: string, b: string): boolean {
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);
}
