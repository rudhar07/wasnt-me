import { ROOM_CODE_RE } from '@wasnt-me/server/protocol';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { RoomScreen } from '@/components/RoomScreen';

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const code = (await params).code.toUpperCase();
  const title = `Join room ${code} · Wasn't Me`;
  const description = 'You’ve been invited to a round of Wasn’t Me. Someone did it. Everyone says it wasn’t them.';
  return { title, description, openGraph: { title, description }, robots: { index: false } };
}

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const upper = code.toUpperCase();
  if (!ROOM_CODE_RE.test(upper)) notFound();
  if (upper !== code) redirect(`/${upper}`);
  return <RoomScreen code={upper} />;
}
