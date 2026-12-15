'use client';

// Vercel Web Analytics (page views and referrers, no cookies). Room codes are taken out of every
// address, the admin page isn't counted, and nothing is sent when the browser asks not to be tracked.
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';
import { scrubRoomUrl, trackingAllowed } from '@/lib/track';

function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  if (!trackingAllowed()) return null;
  try {
    if (new URL(event.url).pathname.startsWith('/admin')) return null;
  } catch {
    return null;
  }
  return { ...event, url: scrubRoomUrl(event.url) };
}

export function WebAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
