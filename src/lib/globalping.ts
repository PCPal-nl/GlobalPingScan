/** Koppeling met Globalping: een meting starten, op het resultaat wachten en weten of ons meetpunt in Zutphen online is. */
const API = process.env.GLOBALPING_API ?? 'https://api.globalping.io/v1';
export const NODE_TAG = process.env.ZUTPHEN_NODE_TAG ?? 'u-PCPal-nl';
const WACHT_MS = 500; // voorschrift van Globalping: niet vaker dan elke 500 ms
const MAX_MS = 30_000;

export class MeetFout extends Error {
  readonly code: string;
  readonly http: number;
  constructor(code: string, bericht: string, http = 502) {
    super(bericht);
    this.code = code;
    this.http = http;
  }
}

export type Plek = { magic?: string; country?: string; continent?: string; city?: string; tags?: string[]; limit?: number };
export type Probe = { continent: string; country: string; city: string; network: string; asn: number; latitude: number; longitude: number; tags: string[] };
// Het antwoord verschilt per soort meting; elke test leest zelf uit wat hij nodig heeft.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Uitkomst = { probe: Probe; result: any };

const slaap = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function roep(pad: string, init: RequestInit = {}): Promise<Response> {
  const token = process.env.GLOBALPING_API_TOKEN;
  try {
    return await fetch(API + pad, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Zutphen.Online Netwerk Radar (https://scan.zutphen.online)', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  } catch (e) {
    console.error('Globalping onbereikbaar:', e);
    throw new MeetFout('onbereikbaar', 'Het meetnetwerk reageert nu niet. Probeer het zo opnieuw.', 503);
  }
}

export async function meet(type: 'http' | 'dns' | 'ping' | 'mtr', target: string, locations: Plek[], measurementOptions: object = {}): Promise<Uitkomst[]> {
  const start = await roep('/measurements', { method: 'POST', body: JSON.stringify({ type, target, locations, measurementOptions }) });
  if (!start.ok) {
    const fout = (await start.json().catch(() => ({})))?.error ?? {};
    console.error('Globalping weigert de meting:', start.status, JSON.stringify(fout).slice(0, 400));
    if (fout.type === 'no_probes_found') throw new MeetFout('geen-meetpunt', 'Er is nu geen meetpunt beschikbaar voor deze test. Probeer het zo opnieuw.', 503);
    if (start.status === 429) throw new MeetFout('druk', 'Het meetnetwerk is nu te druk. Probeer het later opnieuw.', 503);
    if (start.status === 400) throw new MeetFout('doel', 'Deze website kan niet worden gemeten. Controleer de naam.', 400);
    throw new MeetFout('weigering', 'De meting kon niet worden gestart. Probeer het zo opnieuw.');
  }
  const { id } = await start.json();
  const einde = Date.now() + MAX_MS;
  let laatste: { status: string; results?: Uitkomst[] } | null = null;
  while (Date.now() < einde) {
    await slaap(WACHT_MS);
    const r = await roep(`/measurements/${id}`);
    if (!r.ok) {
      if (r.status === 429 || r.status >= 500) { await slaap(1000); continue; }
      throw new MeetFout('resultaat', 'Het resultaat kon niet worden opgehaald. Probeer het opnieuw.');
    }
    laatste = await r.json();
    if (laatste!.status !== 'in-progress') break;
  }
  // Te laat: wat er wel binnen is, is ook bruikbaar.
  const klaar = (laatste?.results ?? []).filter((x) => x.result?.status && x.result.status !== 'in-progress');
  if (!klaar.length) throw new MeetFout('te-laat', 'De meting duurde te lang. Probeer het opnieuw.', 504);
  return klaar;
}

// --- ons eigen meetpunt ---------------------------------------------------------------------------------------------------
type Node = { online: boolean | null; gecontroleerd: number };
let node: Node = { online: null, gecontroleerd: 0 };
let bezig: Promise<void> | null = null;

async function controleer() {
  try {
    const r = await roep('/probes');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const lijst = (await r.json()) as { tags: string[] }[];
    node = { online: lijst.some((p) => p.tags.includes(NODE_TAG)), gecontroleerd: Date.now() };
  } catch (e) {
    console.error('Stand van het meetpunt onbekend:', e);
    node = { online: node.online, gecontroleerd: Date.now() - 4 * 60_000 }; // over een minuut opnieuw
  }
}

/** Is de node in Zutphen online? null = nog niet vastgesteld. Hooguit eens per 5 minuten opgevraagd. */
export async function nodeOnline(): Promise<boolean | null> {
  if (Date.now() - node.gecontroleerd > 5 * 60_000) {
    bezig ??= controleer().finally(() => { bezig = null; });
    if (node.online === null) await bezig;
  }
  return node.online;
}

export const ZUTPHEN: Plek = { magic: NODE_TAG, limit: 1 };
export const NEDERLAND: Plek = { country: 'NL', tags: ['eyeball-network'], limit: 1 };
export const isNode = (p: Probe) => p.tags.includes(NODE_TAG);

/**
 * Meten vanuit Zutphen, met een ander Nederlands meetpunt als onze node er even niet is. Globalping slaat een ontbrekend meetpunt
 * stil over als er nog andere plekken in het verzoek staan; daarom wordt achteraf gekeken of Nederland er echt bij zit.
 */
export async function meetMetZutphen(type: 'http' | 'dns' | 'ping' | 'mtr', target: string, overig: Plek[], opties: object = {}): Promise<Uitkomst[]> {
  if ((await nodeOnline()) === false) return meet(type, target, [NEDERLAND, ...overig], opties);
  try {
    const r = await meet(type, target, [ZUTPHEN, ...overig], opties);
    if (r.some((x) => isNode(x.probe))) return r;
    return [...(await meet(type, target, [NEDERLAND], opties)), ...r];
  } catch (e) {
    if (e instanceof MeetFout && e.code === 'geen-meetpunt') return meet(type, target, [NEDERLAND, ...overig], opties);
    throw e;
  }
}

export async function tegoed(): Promise<number | null> {
  const r = await roep('/limits');
  if (!r.ok) return null;
  return (await r.json())?.credits?.remaining ?? null;
}
