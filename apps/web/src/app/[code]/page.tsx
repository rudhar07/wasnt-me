import { ROOM_CODE_RE } from '@wasnt-me/server/protocol';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { RoomScreen } from '@/components/RoomScreen';

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const code = (await params).code.toUpperCase();
  // Not a room code: the page is a 404, so don't title it (or preview it) as "Case <whatever was typed>".
  if (!ROOM_CODE_RE.test(code)) notFound();
  const title = `Case ${code} · Wasn't Me`;
  const description = 'You’ve been called in. Someone did it — find out who, how, where and when.';
  // The picture comes from ./opengraph-image (the case file with this room's code on its tab);
  // Next adds it to og:image and twitter:image itself.
  return {
    title,
    description,
    openGraph: { title, description, siteName: "Wasn't Me", type: 'website', url: `/${code}` },
    twitter: { card: 'summary_large_image', title, description },
    robots: { index: false },
  };
}

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const upper = code.toUpperCase();
  if (!ROOM_CODE_RE.test(upper)) notFound();
  if (upper !== code) redirect(`/${upper}`);
  return <RoomScreen code={upper} />;
}
