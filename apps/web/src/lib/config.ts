/**
 * Where the room server lives.
 * - Set NEXT_PUBLIC_SERVER_URL in production (e.g. https://wasnt-me-server.<you>.workers.dev).
 * - In dev it defaults to the same hostname as the page on port 8787, so phones on the
 *   same Wi-Fi that open http://<LAN-IP>:3000 reach the server at http://<LAN-IP>:8787.
 */
export function serverConfig(): { httpOrigin: string; host: string; wsProtocol: 'ws' | 'wss' } {
  const configured = process.env.NEXT_PUBLIC_SERVER_URL;
  const url = configured
    ? new URL(configured)
    : new URL(`${window.location.protocol}//${window.location.hostname}:8787`);
  return {
    httpOrigin: url.origin,
    host: url.host,
    wsProtocol: url.protocol === 'https:' ? 'wss' : 'ws',
  };
}
