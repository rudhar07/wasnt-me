import type { MetadataRoute } from 'next';

/**
 * Lets phones and computers install the game: its own home-screen icon (Alibi on the desk), and
 * it opens full screen in the desk's colours with no browser bar. Next links it from every page.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: "Wasn't Me",
    short_name: "Wasn't Me",
    description: 'Someone did it. Everyone says it wasn’t them. A multiplayer deduction party game for 3–6 players.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#14110D',
    theme_color: '#14110D',
    categories: ['games', 'entertainment'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
