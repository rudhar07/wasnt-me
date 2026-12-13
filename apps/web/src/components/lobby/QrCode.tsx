'use client';

import { useMemo } from 'react';
import { qrMatrix } from './qr';

/**
 * The invite link as a QR code, printed in ink. Draw it on something light (a polaroid): the
 * quiet zone around it is left transparent so the paper shows through.
 */
export function QrCode({ text, className }: { text: string; className?: string }) {
  const { d, size } = useMemo(() => {
    let m: boolean[][];
    try {
      m = qrMatrix(text);
    } catch {
      return { d: '', size: 0 };
    }
    let path = '';
    m.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (dark) path += `M${x + 2} ${y + 2}h1v1h-1z`;
      }),
    );
    return { d: path, size: m.length + 4 };
  }, [text]);
  if (!d) return null;
  return (
    <svg aria-hidden viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className={className}>
      <path d={d} fill="currentColor" />
    </svg>
  );
}
