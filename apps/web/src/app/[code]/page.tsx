import { ROOM_CODE_RE } from '@wasnt-me/server/protocol';
import { notFound, redirect } from 'next/navigation';
import { RoomScreen } from '@/components/RoomScreen';

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const upper = code.toUpperCase();
  if (!ROOM_CODE_RE.test(upper)) notFound();
  if (upper !== code) redirect(`/${upper}`);
  return <RoomScreen code={upper} />;
}
