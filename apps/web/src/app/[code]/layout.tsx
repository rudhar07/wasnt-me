import { ROOM_CODE_RE } from '@wasnt-me/server/protocol';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * Checks the room code before anything is sent. The page's loading.tsx streams the case loader
 * (and a 200) straight away, so a notFound() in the page itself comes too late to set the status:
 * /zz would answer 200 with a 404 page inside. Here, outside that Suspense boundary, a bad code is
 * a real 404. A lowercase one simply opens its room (RoomScreen puts the capitals in the address
 * bar): a redirect from here can't see the link's query, so it dropped the utm_source with it.
 */
export default async function RoomLayout({ children, params }: { children: ReactNode; params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!ROOM_CODE_RE.test(code.toUpperCase())) notFound();
  return children;
}
