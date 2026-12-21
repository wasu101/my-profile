'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';

const GLYPHS = '!<>-_\\/[]{}=+*^?#01';

/** Split into what the eye sees as letters, so Thai vowels and tone marks stay on their consonant */
function graphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);
  }
  return Array.from(text);
}

/**
 * Decodes the text from random glyphs, left to right, when it scrolls into view,
 * and again on hover. The real text keeps its space, so nothing around it moves.
 */
export default function ScrambleText({
  text,
  duration = 900,
  replayOnHover = true,
}: {
  text: string;
  duration?: number;
  replayOnHover?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const reduced = useReducedMotion();
  const chars = useMemo(() => graphemes(text), [text]);
  const [out, setOut] = useState<string | null>(null);
  const raf = useRef(0);

  const play = useCallback(() => {
    if (reduced) return;
    cancelAnimationFrame(raf.current);
    const start = performance.now();
    let last = 0;
    const step = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      // ~30 updates a second is enough to read as noise and keeps React work small
      if (now - last > 32 || p === 1) {
        last = now;
        const solved = Math.floor(p * chars.length);
        setOut(
          p === 1
            ? null
            : chars.map((ch, i) => (i < solved || ch.trim() === '' ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join(''),
        );
      }
      if (p < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [chars, duration, reduced]);

  useEffect(() => {
    if (inView) play();
  }, [inView, play]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <span
      ref={ref}
      aria-label={text}
      onMouseEnter={replayOnHover ? play : undefined}
      className="relative inline-block whitespace-nowrap"
    >
      {/* the real text holds the width; the scramble is drawn over it */}
      <span aria-hidden className={out === null ? undefined : 'invisible'}>
        {text}
      </span>
      {out !== null && (
        <span aria-hidden className="absolute inset-0 overflow-hidden">
          {out}
        </span>
      )}
    </span>
  );
}
