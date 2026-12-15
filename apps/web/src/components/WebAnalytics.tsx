'use client';

// Vercel Web Analytics (page views and referrers, no cookies). Room codes are taken out of every
// address, only the start page and rooms are counted, and nothing is sent when the browser asks not to be tracked.
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';
import { scrubRoomUrl, trackingAllowed } from '@/lib/track';

function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  if (!trackingAllowed()) return null;
  const url = scrubRoomUrl(event.url);
  return url ? { ...event, url } : null;
}

export function WebAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
