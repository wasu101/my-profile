'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

const HeroCanvas = dynamic(() => import('./HeroCanvas'), { ssr: false });

export const BACKDROP_READY_EVENT = 'site-backdrop-ready';
let ready = false;
export const isBackdropReady = () => ready;

/**
 * The three.js scene behind the whole home page. It sits above each section's background
 * and below its content (content wrappers are z-10), so it runs through every section.
 * Mounted once the page has painted, so it never delays the first view.
 */
export default function SiteBackdrop() {
  const reduced = !!useReducedMotion();
  const [mount, setMount] = useState(false);
  useEffect(() => {
    const ric = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 600));
    const id = ric(() => setMount(true), { timeout: 1500 });
    return () => (window.cancelIdleCallback ?? clearTimeout)(id as number);
  }, []);
  return (
    <div aria-hidden className="fixed inset-0 z-[1] pointer-events-none">
      {mount && (
        <HeroCanvas
          reducedMotion={reduced}
          onReady={() => {
            ready = true;
            window.dispatchEvent(new Event(BACKDROP_READY_EVENT));
          }}
        />
      )}
    </div>
  );
}
