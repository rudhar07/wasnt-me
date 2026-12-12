import { ROOM_CODE_RE } from '@wasnt-me/server/protocol';
import { caseFileImage, OG_SIZE, OG_TYPE } from '../_og/caseFile';

// A room's invite preview: the case file with the room code typed on its tab.
export const alt = "Wasn't Me: you've been called in. A case file stamped WASN'T ME.";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default async function RoomOpengraphImage({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  return caseFileImage({
    tab: ROOM_CODE_RE.test(code) ? `CASE NO. ${code}` : 'CASE FILE',
    lines: ['Someone did it.', 'Tap to join the investigation.'],
  });
}
