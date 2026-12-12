import { ROOM_CODE_RE } from '@wasnt-me/server/protocol';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * Checks the room code before anything is sent. The page's loading.tsx streams the case loader
 * (and a 200) straight away, so a notFound() or redirect() in the page itself comes too late to
 * set the status: /zz would answer 200 with a 404 page inside. Here, outside that Suspense
 * boundary, a bad code is a real 404 and a lowercase one a real redirect to the capitals.
 */
export default async function RoomLayout({ children, params }: { children: ReactNode; params: Promise<{ code: string }> }) {
  const { code } = await params;
  const upper = code.toUpperCase();
  if (!ROOM_CODE_RE.test(upper)) notFound();
  if (upper !== code) redirect(`/${upper}`);
  return children;
}
