import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Permanent_Marker } from 'next/font/google';
import { ErrorReporter } from '@/components/ErrorReporter';
import { MotionProvider } from '@/components/MotionProvider';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains' });
// Handwritten kicker tags ("3 cases. zero sign-ups."), like a note scrawled on a case file.
const marker = Permanent_Marker({ subsets: ['latin'], weight: '400', variable: '--font-permanent-marker' });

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
    <html lang="en" className={`${inter.variable} ${mono.variable} ${marker.variable}`} suppressHydrationWarning>
      <head>
        {/* Apply "Fewer animations" before the first paint, so nothing flickers in on load. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem("wm:motion")==="fewer")document.documentElement.setAttribute("data-motion","reduced")}catch(e){}})()`,
          }}
        />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <ErrorReporter />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
