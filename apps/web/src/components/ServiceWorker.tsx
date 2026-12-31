'use client';

import { useEffect } from 'react';

/**
 * Installs public/sw.js, which shows the "No signal at the desk" page instead of the browser's
 * error page when a page can't load offline. Production builds only (in dev it would get in
 * the way of hot reload), from this site's own /sw.js, once the page has finished loading so it
 * never competes with the game for the network. If the browser says no, nothing changes.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
    };
    if (document.readyState === 'complete') {
      register();
      return;
    }
    window.addEventListener('load', register, { once: true });
    return () => window.removeEventListener('load', register);
  }, []);
  return null;
}
