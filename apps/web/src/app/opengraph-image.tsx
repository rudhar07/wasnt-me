import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Link preview for WhatsApp/Slack/iMessage shares. Plain shapes and text only (no external fetches).
export const alt = "Wasn't Me: someone did it. Everyone says it wasn't them.";
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpengraphImage() {
  // Alibi, from the same SVG as the favicon.
  const svg = await readFile(join(process.cwd(), 'src/app/icon.svg'));
  const alibi = `data:image/svg+xml;base64,${svg.toString('base64')}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px',
          position: 'relative',
          background: '#0a0e13',
          color: '#e6edf3',
          fontFamily: 'sans-serif',
        }}
      >
        <img src={alibi} width={300} height={284} style={{ position: 'absolute', right: 56, top: 190 }} alt="" />
        <div style={{ display: 'flex', fontSize: 28, letterSpacing: 8, color: '#ff5a36', textTransform: 'uppercase' }}>
          A deduction party game · 3–6 players
        </div>
        <div style={{ display: 'flex', fontSize: 140, fontWeight: 900, marginTop: 24 }}>
          Wasn<span style={{ color: '#ff5a36' }}>’</span>t Me
        </div>
        <div style={{ display: 'flex', fontSize: 40, color: '#8fa1b3', marginTop: 16, maxWidth: 720 }}>
          Someone did it. Everyone says it wasn’t them.
        </div>
        <div style={{ display: 'flex', gap: 16, marginTop: 48 }}>
          {['WHO', 'HOW', 'WHERE', 'WHEN'].map((w) => (
            <div
              key={w}
              style={{
                display: 'flex',
                padding: '14px 26px',
                border: '3px solid #ff5a36',
                borderRadius: 16,
                fontSize: 30,
                letterSpacing: 4,
                color: '#e6edf3',
              }}
            >
              {w}?
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
