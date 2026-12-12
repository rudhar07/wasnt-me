import { caseFileImage, OG_SIZE, OG_TYPE } from './_og/caseFile';

// The site's link preview: the case file on the night desk (see _og/caseFile).
export const alt = "Wasn't Me: a manila case file stamped WASN'T ME. Someone did it. Everyone says it wasn't them.";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function OpengraphImage() {
  return caseFileImage({
    tab: 'CASE FILE',
    lines: ['Someone did it.', 'Everyone says it wasn’t them.'],
  });
}
