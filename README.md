# Zutphen.Online Netwerk Radar

De website [scan.zutphen.online](https://scan.zutphen.online): meet hoe snel en bereikbaar een website is, vanuit onze eigen Globalping-node in Zutphen en meetpunten over de hele wereld.

| Test | Wat hij doet |
|---|---|
| Snelheidstest | Laadtijd van de pagina vanuit Zutphen, Frankfurt, Londen, New York, Tokio en Sydney, opgesplitst per fase. Volgt doorverwijzingen binnen dezelfde website. |
| DNS Propagatie | Vergelijkt de antwoorden van naamservers in alle werelddelen (A, AAAA, CNAME, MX, NS, TXT). |
| Traceroute Map | De route vanuit Zutphen met netwerk, reactietijd en geschatte plaats per stap. |
| Censuur Scanner | Vergelijkt China, Rusland, Iran en Turkije met Nederland, en maakt verschil tussen een blokkade en een website die zelf weigert. |
| CDN Routing | Welk CDN antwoordt, uit welke stad, en hoe dichtbij dat is. |
| SSL Checker | Geldigheid en einddatum van het certificaat, per werelddeel. |
| Badge | `/api/badge/<domein>` geeft een SVG met de reactietijd vanuit Zutphen. |

## Opbouw

- `src/lib/doel.ts`: maakt van invoer een kale domeinnaam. IP-adressen, poorten, paden en interne namen worden geweigerd.
- `src/lib/limiet.ts`: maximum per bezoeker, per website en voor het geheel.
- `src/lib/globalping.ts`: koppeling met Globalping, en de stand van onze node. Is die weg, dan meet een ander Nederlands meetpunt.
- `src/lib/metingen.ts`: voert de metingen uit. Dezelfde vraag binnen een minuut wordt één keer gemeten.
- `src/lib/duiding.ts` en `src/lib/route.ts`: van meetgegevens naar gewone taal.
- `src/components`: de pagina.

## Gebruik

Node 22.18 of nieuwer.

```bash
npm ci
npm test        # tegen een nagebootst Globalping, stuurt niets naar buiten
npm run build
npm start
```

Instellingen in `.env.local`:

| Naam | Uitleg |
|---|---|
| `GLOBALPING_API_TOKEN` | Token van [dash.globalping.io](https://dash.globalping.io). Zonder token geldt de lagere limiet per IP-adres. |
| `ZUTPHEN_NODE_TAG` | Label van de eigen node, standaard `u-PCPal-nl`. |

De site verwacht een proxy ervoor die het echte adres van de bezoeker als laatste in `X-Forwarded-For` zet.

## Uitbrengen

Een push naar `main` komt vanzelf live:

1. GitHub Actions (`.github/workflows/uitgave.yml`) controleert of er geen sleutels in de code staan, draait de tests, bouwt de site met `maak-pakket.sh` en zet het resultaat als uitgave klaar.
2. De webserver kijkt elke 2 minuten of er een nieuwe uitgave is. Hij controleert de controlesom, draait de nieuwe versie eerst proef naast de oude en wisselt pas als die werkt. Lukt het niet, dan blijft de oude versie staan.

De laatste vijf uitgaven blijven bewaard. Het token en andere instellingen staan alleen op de webserver en horen nooit in deze repository, want die is openbaar.
