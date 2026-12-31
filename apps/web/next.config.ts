import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The dev-mode badge sits on top of the action bar on phones; error overlays still show.
  devIndicators: false,
  // Workspace packages are shipped as TypeScript source.
  transpilePackages: ['@wasnt-me/engine', '@wasnt-me/server'],
  experimental: {
    // The stylesheet comes inside the page instead of as a second request: on a slow phone
    // network it was fighting the fonts for the same bandwidth, and nothing paints until it lands.
    inlineCss: true,
  },
  // Let phones on the same Wi-Fi load the dev server (http://<your-LAN-IP>:3000).
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*', '*.local'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
        ],
      },
      {
        // The icon sprite's URL carries its content hash (components/icons/sprite.ts): keep it for good.
        source: '/icons.svg',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        // The service worker (offline page): always checked against the server, so a change
        // reaches phones on their next visit rather than whenever a cached copy expires.
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }],
      },
    ];
  },
};

export default nextConfig;
