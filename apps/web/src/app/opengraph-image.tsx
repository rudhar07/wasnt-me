import { caseFileImage, OG_SIZE, OG_TYPE } from './_og/caseFile';

// The site's link preview: the case file on the night desk (see _og/caseFile).
export const alt = "Wasn't Me: a manila case file stamped WASN'T ME. Someone did it. Everyone says it wasn't them.";
export const size = OG_SIZE;
export const contentType = OG_TYPE;
// Drawn on request, not once at build: a build that couldn't reach Google Fonts would otherwise bake
// the fallback font into the site's preview until the next deploy. A good one is kept by the CDN
// (its Cache-Control), so this costs one draw per deploy, like the room previews.
export const dynamic = 'force-dynamic';

export default function OpengraphImage() {
  return caseFileImage({
    tab: 'CASE FILE',
    lines: ['Someone did it.', 'Everyone says it wasn’t them.'],
  });
}
