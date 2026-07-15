'use client';

import { useState } from 'react';
import { CreditsWidget } from '@/components/dashboard/CreditsWidget';
import { Zap, Search, Server, Map as MapIcon } from 'lucide-react';
import HttpResults from '@/components/dashboard/HttpResults';
import DnsResults from '@/components/dashboard/DnsResults';
import BadgeGenerator from '@/components/dashboard/BadgeGenerator';
import TracerouteResults from '@/components/dashboard/TracerouteResults';
import CensorshipScanner from '@/components/dashboard/CensorshipScanner';
import AnycastValidator from '@/components/dashboard/AnycastValidator';
import SSLPropagatie from '@/components/dashboard/SSLPropagatie';
import { Award, Shield, Globe, Lock } from 'lucide-react';

export default function Home() {
  const [target, setTarget] = useState('');
  const [activeTab, setActiveTab] = useState<'http' | 'dns' | 'badge' | 'traceroute' | 'censorship' | 'anycast' | 'ssl'>('http');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;

    setLoading(true);
    setResults(null);
    setError(null);

    try {
      let endpoint = '';
      if (activeTab === 'http') endpoint = '/api/test/http';
      else if (activeTab === 'dns') endpoint = '/api/test/dns';
      else if (activeTab === 'traceroute') endpoint = '/api/test/traceroute';
      else if (activeTab === 'censorship') endpoint = '/api/test/censorship';
      else if (activeTab === 'anycast') endpoint = '/api/test/anycast';
      else if (activeTab === 'ssl') endpoint = '/api/test/ssl-check';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Er is een fout opgetreden bij het testen.');
      }

      setResults(data);
    } catch (err ) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-white text-gray-800 font-sans selection:bg-[var(--accent)] selection:text-white flex flex-col">
      <div className="max-w-6xl mx-auto px-4 py-8 flex-1 w-full">
        {/* Header */}
        <header className="flex flex-col md:flex-row justify-between items-center mb-16 gap-6">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/pcpal-logo.jpg" alt="PCPal Logo" className="h-16 w-auto object-contain" />
            <div className="border-l-2 border-gray-200 pl-4">
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">Zutphen.Online</h1>
              <p className="text-[var(--accent)] font-medium text-sm tracking-widest uppercase">Netwerk Radar</p>
            </div>
          </div>
          <CreditsWidget />
        </header>

        {/* Hero Section */}
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-extrabold mb-6 tracking-tight text-gray-900">
            Meet je website vanuit <span className="text-[var(--accent)]">Zutphen</span> & de Wereld
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Test direct de laadsnelheid en bereikbaarheid van je webapplicatie. Gebruik makend van ons wereldwijde Globalping netwerk en onze lokale Zutphen probe. Hosting die werkt. Punt.
          </p>
        </div>

        {/* Control Panel */}
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 md:p-8 shadow-sm max-w-4xl mx-auto mb-12">
          {/* Tabs */}
          <div className="flex flex-wrap gap-2 mb-8 bg-gray-100 p-1 rounded-xl w-fit mx-auto md:mx-0 border border-gray-200">
            <button
              onClick={() => setActiveTab('http')}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${activeTab === 'http' ? 'bg-[var(--accent)] text-white shadow' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200'}`}
            >
              <Zap className="w-4 h-4" />
              Snelheidstest
            </button>
            <button
              onClick={() => setActiveTab('dns')}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${activeTab === 'dns' ? 'bg-[var(--accent)] text-white shadow' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200'}`}
            >
              <Server className="w-4 h-4" />
              DNS Propagatie
            </button>
            <button
              onClick={() => setActiveTab('traceroute')}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${activeTab === 'traceroute' ? 'bg-[var(--accent)] text-white shadow' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200'}`}
            >
              <MapIcon className="w-4 h-4" />
              Traceroute Map
            </button>
            <button
              onClick={() => setActiveTab('censorship')}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${activeTab === 'censorship' ? 'bg-[var(--accent)] text-white shadow' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200'}`}
            >
              <Shield className="w-4 h-4" />
              Censuur Scanner
            </button>
            <button
              onClick={() => setActiveTab('anycast')}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${activeTab === 'anycast' ? 'bg-[var(--accent)] text-white shadow' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200'}`}
            >
              <Globe className="w-4 h-4" />
              CDN Routing
            </button>
            <button
              onClick={() => setActiveTab('ssl')}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${activeTab === 'ssl' ? 'bg-[var(--accent)] text-white shadow' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200'}`}
            >
              <Lock className="w-4 h-4" />
              SSL Checker
            </button>
            <button
              onClick={() => setActiveTab('badge')}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${activeTab === 'badge' ? 'bg-[var(--accent)] text-white shadow' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200'}`}
            >
              <Award className="w-4 h-4" />
              Badge
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === 'badge' ? (
            <BadgeGenerator />
          ) : (
            <>
              <form onSubmit={handleScan} className="flex flex-col md:flex-row gap-4 relative">
                <div className="relative flex-1 group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Search className="w-5 h-5 text-gray-400 group-focus-within:text-[var(--accent)] transition-colors" />
                  </div>
                  <input
                    type="text"
                    placeholder="Bijv. zutphen.online of jouwwinkel.nl"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    className="w-full pl-12 pr-4 py-4 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent text-lg placeholder-gray-400 transition-all shadow-sm text-gray-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !target}
                  className="bg-[var(--accent)] hover:bg-[#004494] text-white px-8 py-4 rounded-xl font-bold text-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md flex items-center justify-center min-w-[200px]"
                >
                  {loading ? (
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Scannen...</span>
                    </div>
                  ) : (
                    'Scan Mijn Website'
                  )}
                </button>
              </form>

              {error && (
                <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center gap-2">
                  <span className="font-bold">Fout:</span> {error}
                </div>
              )}
            </>
          )}
        </div>

        {/* Results Area */}
        <div className="max-w-4xl mx-auto pb-16">
          {loading && !results && (
            <div className="space-y-4 animate-pulse">
              <div className="h-48 bg-gray-100 rounded-2xl border border-gray-200"></div>
              <div className="h-64 bg-gray-100 rounded-2xl border border-gray-200"></div>
            </div>
          )}

          {!loading && results && activeTab === 'http' && (
            <HttpResults results={results} />
          )}

          {!loading && results && activeTab === 'dns' && (
            <DnsResults results={results} />
          )}

          {!loading && results && activeTab === 'traceroute' && (
            <TracerouteResults results={results} />
          )}

          {!loading && results && activeTab === 'censorship' && (
            <CensorshipScanner results={results} />
          )}

          {!loading && results && activeTab === 'anycast' && (
            <AnycastValidator results={results} />
          )}

          {!loading && results && activeTab === 'ssl' && (
            <SSLPropagatie results={results} />
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-50 border-t border-gray-200 py-12 mt-auto">
        <div className="max-w-6xl mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/pcpal-logo.jpg" alt="PCPal Logo" className="h-12 w-auto mb-4 object-contain" />
            <p className="text-gray-600 text-sm">
              ICT mét Aandacht.
            </p>
          </div>
          <div>
            <h4 className="font-bold text-gray-900 mb-4">Contact</h4>
            <ul className="space-y-2 text-sm text-gray-600">
              <li className="font-medium text-gray-900">Jelle van der Pal</li>
              <li>ICT-ondernemer</li>
              <li>📞 0617911614</li>
              <li>✉️ <a href="mailto:jelle@pcpal.nl" className="hover:text-[var(--accent)] transition-colors">jelle@pcpal.nl</a></li>
              <li>🌐 <a href="https://www.pcpal.nl" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--accent)] transition-colors">www.pcpal.nl</a></li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-gray-900 mb-4">Over Zutphen.Online</h4>
            <p className="text-gray-600 text-sm leading-relaxed">
              Zutphen.Online Netwerk Radar is een professionele tool om de prestaties en beschikbaarheid van je webapplicaties inzichtelijk te maken. Transparant, overzichtelijk en beheersbaar.
            </p>
          </div>
        </div>
      </footer>
    </main>
  );
}
