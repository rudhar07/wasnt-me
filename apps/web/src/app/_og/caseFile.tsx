import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// The link preview (WhatsApp/iMessage/Slack/X): a manila case file lying on the night desk under
// the lamp, stamped WASN'T ME, with Alibi peeking over its edge. Shared by the home page image
// and each room's invite image (which types the room code on the folder tab).

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = 'image/png';

const DESK = '#0B0907';
const PAPER = '#CFC2A5';
const PAPER_LO = '#A89A7C';
const INK = '#1C1A17';
const RED = '#A3322A';

type Font = { name: string; data: ArrayBuffer; style: 'normal'; weight: 400 };

/**
 * One Google font, subset to the characters drawn. Asked for without a browser user agent, Google
 * serves TrueType (which the image renderer reads; it can't read woff2). Any failure (offline
 * build, Google down) just leaves the font out, and the image falls back to the default sans.
 */
const fontCache = new Map<string, Font>();

async function googleFont(family: string, drawn: string): Promise<Font | null> {
  const text = [...new Set(drawn)].sort().join('');
  // Kept once downloaded, so each room's invite image doesn't go back to Google twice per font.
  // Only successes are kept: a blip at Google shouldn't stick the fallback font on every later image.
  const key = `${family}\n${text}`;
  const hit = fontCache.get(key);
  if (hit) return hit;
  const font = await downloadFont(family, text);
  if (font) fontCache.set(key, font);
  return font;
}

async function downloadFont(family: string, text: string): Promise<Font | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url, { signal: AbortSignal.timeout(4000) })).text();
    const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!src) return null;
    const res = await fetch(src, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    return { name: family, data: await res.arrayBuffer(), style: 'normal', weight: 400 };
  } catch {
    return null;
  }
}

export async function caseFileImage({ tab, lines }: { tab: string; lines: string[] }): Promise<ImageResponse> {
  const stamp = "WASN'T ME";
  // Every letter a room code can use, so the subset (and the cache key) is the same for every room.
  const typed = [tab, ...lines, 'WHO · HOW · WHERE · WHEN', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].join('');
  const [anton, elite, svg] = await Promise.all([
    googleFont('Anton', stamp),
    googleFont('Special Elite', typed),
    // Alibi, from the same SVG as the favicon (AlibiShapes rendered to a file).
    readFile(join(process.cwd(), 'src/app/icon.svg')),
  ]);
  const fonts = [anton, elite].filter((f): f is Font => !!f);
  const alibi = `data:image/svg+xml;base64,${svg.toString('base64')}`;
  const display = anton ? 'Anton' : 'sans-serif';
  const typewriter = elite ? 'Special Elite' : 'monospace';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          background: `radial-gradient(ellipse 70% 80% at 42% 45%, #2a2118 0%, #17120D 45%, ${DESK} 100%)`,
        }}
      >
        {/* The folder: a back flap with its tab, then the front cover a little lower. */}
        <div
          style={{
            position: 'absolute',
            left: 70,
            top: 64,
            width: 860,
            height: 520,
            display: 'flex',
            flexDirection: 'column',
            transform: 'rotate(-2deg)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignSelf: 'flex-start',
              flexShrink: 0,
              marginLeft: 36,
              padding: '12px 30px 10px',
              lineHeight: 1.1,
              background: PAPER_LO,
              borderTopLeftRadius: 14,
              borderTopRightRadius: 14,
              color: INK,
              fontFamily: typewriter,
              fontSize: 34,
              letterSpacing: 3,
            }}
          >
            {tab}
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flexGrow: 1,
              padding: '40px 56px 36px',
              minHeight: 0,
              background: `linear-gradient(170deg, #D9CDB2 0%, ${PAPER} 55%, #BFB193 100%)`,
              borderRadius: 10,
              borderTopLeftRadius: 0,
              boxShadow: '0 30px 60px rgba(0,0,0,0.55), 0 4px 10px rgba(0,0,0,0.4)',
              color: INK,
            }}
          >
            {/* The rubber stamp. */}
            <div
              style={{
                display: 'flex',
                alignSelf: 'flex-start',
                padding: '4px 34px 10px',
                border: `9px solid ${RED}`,
                borderRadius: 14,
                color: RED,
                fontFamily: display,
                // The fallback sans is much wider than Anton: smaller, so the stamp stays on the folder.
                fontSize: anton ? 128 : 96,
                lineHeight: 1.1,
                whiteSpace: 'nowrap',
                letterSpacing: 4,
                transform: 'rotate(-5deg)',
                opacity: 0.92,
              }}
            >
              {stamp}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', marginTop: 44, maxWidth: 560 }}>
              {lines.map((l, i) => (
                <div
                  key={l}
                  style={{
                    display: 'flex',
                    fontFamily: typewriter,
                    fontSize: i === 0 ? 40 : 32,
                    lineHeight: 1.25,
                    marginTop: i === 0 ? 0 : 10,
                    color: i === 0 ? INK : '#4a3f30',
                  }}
                >
                  {l}
                </div>
              ))}
            </div>
            <div
              style={{
                display: 'flex',
                marginTop: 'auto',
                fontFamily: typewriter,
                fontSize: 26,
                letterSpacing: 6,
                color: RED,
              }}
            >
              WHO · HOW · WHERE · WHEN
            </div>
          </div>
        </div>
        <img src={alibi} width={360} height={341} style={{ position: 'absolute', right: 40, bottom: 34 }} alt="" />
      </div>
    ),
    // An empty `fonts` list would replace the renderer's built-in font and leave it with none at all
    // (it throws "No fonts are loaded"), so with neither Google font it gets no list and uses its own.
    {
      ...OG_SIZE,
      ...(fonts.length ? { fonts } : {}),
      // The picture only changes with the room code and a new deploy (which changes the ?hash on its
      // URL and clears the CDN), so let the CDN keep it: otherwise every chat app's preview fetch
      // draws it again from scratch, a couple of seconds each on a cold server. A picture drawn
      // without the desk fonts (Google didn't answer) isn't kept, so the next fetch tries again.
      ...(fonts.length === 2 ? { headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400' } } : {}),
    },
  );
}
