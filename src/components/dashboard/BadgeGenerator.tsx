'use client';

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export default function BadgeGenerator() {
  const [domain, setDomain] = useState('');
  const [copied, setCopied] = useState(false);
  const [previewDomain, setPreviewDomain] = useState('');

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!domain) return;

    // Clean up domain if user pastes full URL
    const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase();
    setPreviewDomain(cleanDomain);
    setCopied(false);
  };

  const getEmbedCode = () => {
    if (!previewDomain) return '';
    const badgeUrl = `${window.location.origin}/api/badge/${previewDomain}`;
    return `<a href="${window.location.origin}" target="_blank">\n  <img src="${badgeUrl}" alt="Getest vanuit Zutphen" />\n</a>`;
  };

  const copyToClipboard = () => {
    const code = getEmbedCode();
    if (code) {
      navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      <div className="mb-6">
        <h3 className="text-xl font-bold text-gray-900 mb-2">Genereer je eigen &quot;Getest vanuit Zutphen&quot; Badge</h3>
        <p className="text-gray-600">
          Laat je bezoekers zien hoe snel jouw website laadt vanuit Zutphen.
          Vul je domeinnaam in en kopieer de code om de badge op je website te plaatsen.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="flex gap-4">
        <input
          type="text"
          placeholder="bijv. jouwwinkel.nl"
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          className="flex-1 bg-white border border-gray-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all text-gray-900 shadow-sm"
        />
        <button
          type="submit"
          className="bg-[var(--accent)] hover:bg-[#004494] text-white px-6 py-3 rounded-xl font-bold transition-all shadow-md"
        >
          Genereer Preview
        </button>
      </form>

      {previewDomain && (
        <div className="mt-8 p-6 bg-white rounded-xl border border-gray-200 shadow-sm space-y-6">
          <div>
            <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">Live Preview</h4>
            <div className="bg-gray-50 p-8 rounded-lg flex items-center justify-center border border-gray-200 shadow-inner">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/badge/${previewDomain}`}
                alt="Badge Preview"
                className="drop-shadow-md"
                onError={(e) => {
                  // Fallback if image fails to load during preview
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wider">HTML Embed Code</h4>
              <button
                onClick={copyToClipboard}
                className="flex items-center gap-2 text-sm text-[var(--accent)] hover:text-[#004494] font-medium transition-colors"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Gekopieerd!' : 'Kopieer code'}
              </button>
            </div>
            <div className="relative group">
              <pre className="bg-gray-100 p-4 rounded-lg overflow-x-auto text-sm text-gray-800 border border-gray-200 font-mono shadow-inner">
                <code>{getEmbedCode()}</code>
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
