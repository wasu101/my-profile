'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GalaxyLink, GalaxyNode } from './GalaxyCanvas';

/*
 * 2D view of the tech universe for browsers without WebGL (or after the GPU context is lost).
 * Projects in one column, technologies in the other, a line for every project → tech link.
 * Hover / focus traces a node's links, click selects it (same state as the 3D view, so the
 * info panel and the stats work unchanged). Colours are the theme tokens, so it follows the theme switch.
 */

type Line = { d: string; source: number; target: number };

export default function UniverseFallback({
  nodes,
  links,
  neighbours,
  hovered,
  selected,
  onHover,
  onSelect,
}: {
  nodes: GalaxyNode[];
  links: GalaxyLink[];
  neighbours: number[][];
  hovered: number | null;
  selected: number | null;
  onHover: (i: number | null) => void;
  onSelect: (i: number | null) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const dotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const projects = nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.kind === 'project');
  const techs = nodes
    .map((n, i) => ({ n, i }))
    .filter(({ n }) => n.kind === 'tech')
    .sort((a, b) => b.n.weight - a.n.weight || a.n.label.localeCompare(b.n.label));

  // lines run between the node markers, so they are measured from the laid-out DOM
  const measure = useCallback(() => {
    const box = boxRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const at = (i: number) => {
      const el = dotRefs.current[i];
      if (!el) return null;
      const d = el.getBoundingClientRect();
      return { x: d.left - r.left + d.width / 2, y: d.top - r.top + d.height / 2 };
    };
    const next: Line[] = [];
    links.forEach(({ source, target }) => {
      const a = at(source);
      const b = at(target);
      if (!a || !b) return;
      const mx = (a.x + b.x) / 2;
      next.push({ d: `M${a.x},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`, source, target });
    });
    setSize({ w: box.scrollWidth, h: box.scrollHeight });
    setLines(next);
  }, [links]);

  useLayoutEffect(measure, [measure, nodes]);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  const active = selected ?? hovered;
  const lit = active == null ? null : new Set([active, ...neighbours[active]]);
  const isLit = (i: number) => lit == null || lit.has(i);
  const linkLit = (l: Line) => active != null && (l.source === active || l.target === active);

  const item = (i: number, label: string, kind: 'project' | 'tech', count?: number) => {
    const on = isLit(i);
    const current = i === active;
    return (
      <li key={i}>
        <button
          type="button"
          onMouseEnter={() => onHover(i)}
          onMouseLeave={() => onHover(null)}
          onFocus={() => onHover(i)}
          onBlur={() => onHover(null)}
          onClick={() => onSelect(selected === i ? null : i)}
          aria-pressed={selected === i}
          className={`group flex w-full items-center gap-2 py-1 text-left font-mono-brut text-[11px] sm:text-xs transition-opacity duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--c-yellow)] ${
            kind === 'tech' ? 'flex-row-reverse text-right' : ''
          } ${on ? 'opacity-100' : 'opacity-30'}`}
        >
          <span
            aria-hidden
            className={`shrink-0 border-2 transition-transform duration-200 ${
              kind === 'project' ? 'h-3.5 w-3.5' : 'h-3 w-3 rounded-full'
            } ${current ? 'scale-150' : 'group-hover:scale-125'}`}
            style={{
              background: kind === 'project' || current ? 'var(--c-yellow)' : 'var(--bg)',
              borderColor: current ? 'var(--bg)' : kind === 'project' ? 'var(--c-yellow)' : 'var(--bg)',
            }}
          />
          <span className={`min-w-0 truncate ${current ? 'font-bold underline underline-offset-4' : ''}`}>{label}</span>
          {count != null && <span className="shrink-0 tabular-nums opacity-60">×{count}</span>}
          {/* links attach at the inner end of the label, so they never cross the text */}
          <span
            ref={(el) => {
              dotRefs.current[i] = el;
            }}
            aria-hidden
            className="h-px w-1 shrink-0"
          />
        </button>
      </li>
    );
  };

  return (
    <div
      ref={boxRef}
      className="absolute inset-0 overflow-y-auto px-3 pb-20 pt-14 sm:px-8 sm:pb-12 sm:pt-16 text-brut-cream"
      onMouseLeave={() => onHover(null)}
    >
      <svg aria-hidden className="pointer-events-none absolute left-0 top-0" width={size.w} height={size.h}>
        {/* faint grid, Swiss style */}
        <defs>
          <pattern id="uni-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M48 0H0V48" fill="none" stroke="var(--bg)" strokeOpacity="0.06" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#uni-grid)" />
        {lines.map((l, k) => (
          <path
            key={k}
            d={l.d}
            fill="none"
            stroke={linkLit(l) ? 'var(--c-yellow)' : 'var(--bg)'}
            strokeOpacity={linkLit(l) ? 1 : active == null ? 0.22 : 0.06}
            strokeWidth={linkLit(l) ? 2.5 : 1.25}
            style={{ transition: 'stroke-opacity .2s, stroke-width .2s' }}
          />
        ))}
      </svg>

      <div className="relative grid grid-cols-2 gap-x-10 sm:gap-x-40 lg:gap-x-64">
        <div className="flex flex-col">
          <p className="mb-2 border-t-2 border-brut-cream/40 pt-1 font-mono-brut text-[10px] uppercase tracking-widest text-brut-cream/60">
            projects · {projects.length}
          </p>
          <ul className="flex flex-1 flex-col justify-around gap-1 sm:gap-2">{projects.map(({ n, i }) => item(i, n.label, 'project'))}</ul>
        </div>
        <div>
          <p className="mb-2 border-t-2 border-brut-cream/40 pt-1 text-right font-mono-brut text-[10px] uppercase tracking-widest text-brut-cream/60">
            technologies · {techs.length}
          </p>
          <ul className="flex flex-col">{techs.map(({ n, i }) => item(i, n.label, 'tech', n.weight))}</ul>
        </div>
      </div>
    </div>
  );
}
