/** Gedeeld tussen server en pagina: welke metingen er zijn en hoe hun uitkomst eruitziet. */
export const SOORTEN = ['snelheid', 'dns', 'route', 'censuur', 'cdn', 'ssl'] as const;
export type Soort = (typeof SOORTEN)[number];
export const DNS_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT'] as const;
export type DnsType = (typeof DNS_TYPES)[number];

export type Toon = 'goed' | 'let-op' | 'fout' | 'info';
export type Conclusie = { toon: Toon; kop: string; tekst: string };
export type Plaats = { stad: string; land: string; landcode: string; netwerk: string; node: boolean; lat: number; lon: number };

export type SnelheidRij = {
  plaats: Plaats; fout: string | null; status: number | null;
  tijden: { dns: number; verbinden: number; beveiligen: number; wachten: number; download: number; totaal: number } | null;
};
export type DnsRij = { plaats: Plaats; antwoorden: string[]; groep: number | null; ttl: number | null; ms: number | null; fout: string | null };
export type Hop = { nr: number; adres: string | null; naam: string | null; netwerk: string | null; ms: number | null; verlies: number; eigen: boolean; plek: { stad: string | null; land: string; lat: number; lon: number } | null };
export type LandStand = 'bereikbaar' | 'wisselend' | 'geweigerd' | 'onbereikbaar' | 'onbekend';
export type LandRij = { land: string; landcode: string; stand: LandStand; uitleg: string; metingen: { plaats: Plaats; ok: boolean; tekst: string; ms: number | null }[] };
export type CdnRij = { plaats: Plaats; cdn: string | null; locatie: string | null; ms: number | null; afstand: 'dichtbij' | 'redelijk' | 'ver' | null; fout: string | null };
export type SslRij = { plaats: Plaats; geldig: boolean; fout: string | null; uitgever: string | null; verloopt: string | null; dagen: number | null; protocol: string | null; vingerafdruk: string | null };

type Basis = { doel: string; gemeten: string; vanuitZutphen: boolean; conclusie: Conclusie };
export type Uitslag = Basis &
  (
    | { soort: 'snelheid'; adres: string; rijen: SnelheidRij[] }
    | { soort: 'dns'; type: DnsType; rijen: DnsRij[] }
    | { soort: 'route'; start: Plaats; hops: Hop[] }
    | { soort: 'censuur'; rijen: LandRij[] }
    | { soort: 'cdn'; rijen: CdnRij[] }
    | { soort: 'ssl'; rijen: SslRij[] }
  );
