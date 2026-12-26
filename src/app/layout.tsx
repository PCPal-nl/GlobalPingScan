import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'], preload: false });

const titel = 'Zutphen.Online Netwerk Radar | by PCPal';
const omschrijving = 'Meet gratis hoe snel en bereikbaar je website is, vanuit Zutphen en de rest van de wereld. Met DNS, route, certificaat en CDN.';

export const metadata: Metadata = {
  metadataBase: new URL('https://scan.zutphen.online'),
  title: titel,
  description: omschrijving,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'nl_NL', url: '/', siteName: 'Zutphen.Online', title: titel, description: omschrijving },
  twitter: { card: 'summary', title: titel, description: omschrijving },
};
export const viewport: Viewport = { themeColor: '#0056b3' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
