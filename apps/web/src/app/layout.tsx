import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { ErrorReporter } from '@/components/ErrorReporter';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains' });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Wasn't Me",
  description: 'Someone did it. Everyone says it wasn’t them. A multiplayer deduction party game for 3–6 players.',
  openGraph: {
    title: "Wasn't Me",
    description: 'Someone did it. Everyone says it wasn’t them. Create a room, share the code, find out whodunit.',
    siteName: "Wasn't Me",
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🤷</text></svg>",
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0a0e13',
  // Draw under the notch/home bar; fixed bars pad themselves with env(safe-area-inset-*).
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body className="min-h-dvh font-sans antialiased">
        <ErrorReporter />
        {children}
      </body>
    </html>
  );
}
