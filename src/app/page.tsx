import Radar from '@/components/Radar';
import Stand from '@/components/Stand';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="max-w-6xl w-full mx-auto px-4 pt-6 md:pt-8 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pcpal-logo.webp" alt="PCPal" width={65} height={64} className="h-16 w-auto" />
          <div className="border-l-2 border-gray-200 pl-4">
            <p className="text-2xl font-bold tracking-tight text-gray-900">Zutphen.Online</p>
            <p className="text-[var(--accent)] font-medium text-sm tracking-widest uppercase">Netwerk Radar</p>
          </div>
        </div>
        <Stand />
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 flex-1 pt-10 md:pt-16 pb-16">
        <div className="text-center mb-10">
          <h1 className="text-4xl md:text-5xl font-extrabold mb-5 tracking-tight text-gray-900 text-balance">
            Meet je website vanuit <span className="text-[var(--accent)]">Zutphen</span> &amp; de Wereld
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Test direct de laadsnelheid en bereikbaarheid van je website, via het wereldwijde Globalping-netwerk en onze eigen node in Zutphen. Hosting die werkt. Punt.
          </p>
        </div>
        <Radar />
      </main>

      <footer className="bg-gray-50 border-t border-gray-200 py-10">
        <div className="max-w-6xl mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm text-gray-600">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/pcpal-logo.webp" alt="PCPal" width={49} height={48} loading="lazy" className="h-12 w-auto mb-3" />
            <p>ICT mét Aandacht.</p>
          </div>
          <div>
            <h2 className="font-bold text-base text-gray-900 mb-3">Contact</h2>
            <ul className="space-y-2">
              <li className="font-medium text-gray-900">Jelle van der Pal</li>
              <li>ICT-ondernemer</li>
              <li>Telefoon: <a className="link" href="tel:+31617911614">0617911614</a></li>
              <li><a className="link" href="https://pcpal.nl/contact/" target="_blank" rel="noopener">Stuur een bericht</a></li>
              <li><a className="link" href="https://pcpal.nl" target="_blank" rel="noopener">pcpal.nl</a></li>
            </ul>
          </div>
          <div>
            <h2 className="font-bold text-base text-gray-900 mb-3">Over Zutphen.Online</h2>
            <p className="leading-relaxed mb-3">
              De Netwerk Radar maakt de prestaties en beschikbaarheid van je website inzichtelijk. De metingen openen alleen de openbare voorpagina van de website die je invult.
            </p>
            <p><a className="link" href="https://zutphen.online" target="_blank" rel="noopener">Hosting uit Zutphen</a> · <a className="link" href="https://pcpal.nl/privacy-statement-eu/" target="_blank" rel="noopener">Privacy</a> · <a className="link" href="https://globalping.io" target="_blank" rel="noopener">Globalping</a></p>
          </div>
        </div>
      </footer>
    </div>
  );
}
