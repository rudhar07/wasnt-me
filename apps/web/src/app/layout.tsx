import type { Metadata, Viewport } from 'next';
import { Anton, Atkinson_Hyperlegible, Courier_Prime, Kalam } from 'next/font/google';
import { ErrorReporter } from '@/components/ErrorReporter';
import { MotionProvider } from '@/components/MotionProvider';
import { ServiceWorker } from '@/components/ServiceWorker';
import { WebAnalytics } from '@/components/WebAnalytics';
import { LOW_POWER_HEAD_SCRIPT } from '@/lib/lowPower';
import './globals.css';

// The evidence desk, in four faces: Anton for headlines and stamps, one typewriter (Courier
// Prime: clean strokes and a real bold, where the old distressed typewriter smudged at small
// sizes) for labels, chrome, card names and tags, Atkinson Hyperlegible for body text and dense
// data, Kalam for handwriting (rounder and easier to read than a thin, narrow script).
const typewriter = Courier_Prime({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-typewriter' });
const anton = Anton({ subsets: ['latin'], weight: '400', variable: '--font-anton' });
const hand = Kalam({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-hand-face' });
// A clean, very legible sans for body text and dense UI: prose, the notebook grid, card lists.
const ui = Atkinson_Hyperlegible({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-atkinson' });
const fontVars = [typewriter, anton, hand, ui].map((f) => f.variable).join(' ');

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Wasn't Me",
  description: 'Someone did it. Everyone says it wasn’t them. A multiplayer deduction party game for 3–6 players.',
  // The picture is ./opengraph-image (the case file on the desk); Next adds it to both cards.
  openGraph: {
    title: "Wasn't Me · Someone did it.",
    description: 'Everyone says it wasn’t them. Open a case, send the code, find out who, how, where and when.',
    siteName: "Wasn't Me",
    type: 'website',
    url: '/',
  },
  // Added to an iPhone's home screen: opens full screen under its own name.
  appleWebApp: { capable: true, title: "Wasn't Me", statusBarStyle: 'black' },
  twitter: {
    card: 'summary_large_image',
    title: "Wasn't Me · Someone did it.",
    description: 'Everyone says it wasn’t them. Open a case, send the code, find out who, how, where and when.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Always the desk at night.
  themeColor: '#14110D',
  // Draw under the notch/home bar; fixed bars pad themselves with env(safe-area-inset-*).
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`night ${fontVars}`} suppressHydrationWarning>
      <head>
        {/* Apply "Fewer animations" and the text size (and low-power mode on a small phone) before
            the first paint, so nothing flickers in or jumps on load. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem("wm:motion")==="fewer")document.documentElement.setAttribute("data-motion","reduced");var t=localStorage.getItem("wm:text");if(t==="large"||t==="larger")document.documentElement.setAttribute("data-text",t)}catch(e){}${LOW_POWER_HEAD_SCRIPT}})()`,
          }}
        />
      </head>
      <body className="desk min-h-dvh font-sans antialiased">
        <ErrorReporter />
        <MotionProvider>{children}</MotionProvider>
        <WebAnalytics />
        <ServiceWorker />
      </body>
    </html>
  );
}
