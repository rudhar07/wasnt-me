import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The dev-mode badge sits on top of the action bar on phones; error overlays still show.
  devIndicators: false,
  // Workspace packages are shipped as TypeScript source.
  transpilePackages: ['@wasnt-me/engine', '@wasnt-me/server'],
  // Let phones on the same Wi-Fi load the dev server (http://<your-LAN-IP>:3000).
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*', '*.local'],
};

export default nextConfig;
