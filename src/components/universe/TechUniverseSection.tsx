'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRightIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useLanguage } from '@/contexts/LanguageContext';
import { loadPublicProjects, type DisplayProject } from '@/lib/projects';
import type { BootStep } from './GalaxyCanvas';
import ScrambleText from '@/components/ScrambleText';
import type { GalaxyLink, GalaxyNode } from './GalaxyCanvas';
import { canonicalTech } from '@/data/techStack';
import UniverseFallback from './UniverseFallback';

/**
 * Can this browser make a WebGL context? Tried on a throwaway canvas (then released) before three.js
 * is mounted. `?webgl=off` forces the 2D view, for testing.
 */
function webglAvailable(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('webgl') === 'off') return false;
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl || gl.isContextLost()) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

// three.js (~150 kB gz) is downloaded only when this section is about to be seen
const loadGalaxy = () => import('./GalaxyCanvas');
const GalaxyCanvas = dynamic(loadGalaxy, { ssr: false });

const BOOT_LINES: { step: BootStep | 'fetch'; th: string; en: string }[] = [
  { step: 'fetch', th: 'ดึงข้อมูลผลงาน', en: 'fetching projects' },
  { step: 'engine', th: 'เปิด WebGL renderer', en: 'starting webgl renderer' },
  { step: 'layout', th: 'จัดตำแหน่งกราฟ', en: 'solving force layout' },
  { step: 'scene', th: 'สร้างโหนดและเส้นเชื่อม', en: 'building nodes + links' },
  { step: 'labels', th: 'วาดป้ายชื่อ', en: 'drawing labels' },
  { step: 'shaders', th: 'คอมไพล์ shader', en: 'compiling shaders' },
];
const ORDER = ['fetch', 'engine', 'layout', 'scene', 'labels', 'shaders', 'ready'];

interface Graph {
  nodes: GalaxyNode[];
  links: GalaxyLink[];
  projects: DisplayProject[];
  /** node index → indices of linked nodes */
  neighbours: number[][];
}

function buildGraph(projects: DisplayProject[]): Graph {
  const nodes: GalaxyNode[] = projects.map((p) => ({ id: p.id, label: p.title, kind: 'project', weight: 1 }));
  const techIndex = new Map<string, number>();
  const links: GalaxyLink[] = [];
  projects.forEach((p, pi) => {
    // "Tailwind" and "Tailwind CSS" are one node
    for (const tech of new Set(p.tech.map(canonicalTech))) {
      let ti = techIndex.get(tech);
      if (ti === undefined) {
        ti = nodes.length;
        techIndex.set(tech, ti);
        nodes.push({ id: `tech:${tech}`, label: tech, kind: 'tech', weight: 0 });
      }
      nodes[ti].weight++;
      links.push({ source: pi, target: ti });
    }
  });
  const neighbours = nodes.map(() => [] as number[]);
  links.forEach(({ source, target }) => {
    neighbours[source].push(target);
    neighbours[target].push(source);
  });
  return { nodes, links, projects, neighbours };
}

export default function TechUniverseSection() {
  const { t } = useLanguage();
  const reducedMotion = !!useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  const [graph, setGraph] = useState<Graph | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  // 3D unavailable: no WebGL, renderer creation failed, or the GPU context was lost → 2D view
  const [failed, setFailed] = useState(false);
  const [boot, setBoot] = useState<{ progress: number; step: BootStep | 'fetch' }>({ progress: 0, step: 'fetch' });
  const [ready, setReady] = useState(false);

  // Fetch the three.js chunk while the browser is idle after the page loads,
  // so it is already parsed when the visitor scrolls here
  useEffect(() => {
    const ric = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 1500));
    const id = ric(() => void loadGalaxy(), { timeout: 4000 });
    return () => (window.cancelIdleCallback ?? clearTimeout)(id as number);
  }, []);

  // Start loading data + three.js a little before the section scrolls in
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: '1200px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    if (!webglAvailable()) setFailed(true);
    let active = true;
    loadPublicProjects().then((list) => active && setGraph(buildGraph(list)));
    return () => {
      active = false;
    };
  }, [near]);

  const stats = useMemo(() => {
    if (!graph) return null;
    const techs = graph.nodes.filter((n) => n.kind === 'tech').sort((a, b) => b.weight - a.weight);
    return { projects: graph.projects.length, techs: techs.length, links: graph.links.length, top: techs.slice(0, 3) };
  }, [graph]);

  const shown = selected ?? hovered;
  const node = graph && shown != null ? graph.nodes[shown] : null;

  return (
    <section
      id="universe"
      className="relative px-4 sm:px-6 py-16 sm:py-20 bg-brut-cream text-brut-ink border-y-[4px] border-brut-ink overflow-hidden"
    >
      <div aria-hidden className="absolute inset-0 opacity-[0.10] brut-dots pointer-events-none animate-brut-drift" />

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-8 sm:mb-10">
          <span className="code-tag mb-4">three.js --render tech-universe</span>
          <h3 className="brut-heading text-3xl sm:text-4xl md:text-5xl">
            <ScrambleText text={t('จักรวาล', 'TECH')} />{' '}
            <span className="inline-block bg-brut-pink text-brut-ink px-3 py-1 brut-border brut-shadow-md rotate-1">
              <ScrambleText text={t('เทคโนโลยี', 'UNIVERSE')} />
            </span>
          </h3>
          <p className="mt-3 text-sm sm:text-base font-medium max-w-2xl mx-auto">
            {t(
              'ผลงานทุกชิ้น (กล่องเหลือง) เชื่อมกับเทคโนโลยีที่ใช้ (ทรงกลม) — ลากเพื่อหมุน ชี้เพื่อดูความเชื่อมโยง คลิกเพื่อซูมเข้าไป',
              'Every project (yellow cube) wired to the tech it runs on (spheres) — drag to orbit, hover to trace, click to dive in',
            )}
          </p>
        </div>

        {/* Stage */}
        <div className="relative bg-brut-ink text-brut-cream brut-border brut-shadow-lg overflow-hidden">
          {/* Terminal title bar / HUD */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-brut-ink text-brut-cream font-mono-brut text-[10px] sm:text-[11px] border-b-2 border-brut-cream/20">
            <span className="w-2.5 h-2.5 rounded-full bg-brut-pink" />
            <span className="w-2.5 h-2.5 rounded-full bg-brut-yellow" />
            <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
            <span className="ml-2 text-brut-cream/70 truncate">~/universe --interactive</span>
            {stats && (
              <span className="ml-auto flex items-center gap-3 shrink-0">
                <span className="hidden sm:inline">nodes {stats.projects + stats.techs}</span>
                <span className="hidden sm:inline">links {stats.links}</span>
                {failed ? (
                  <span className="bg-brut-yellow text-brut-ink font-bold px-1.5">2d · svg</span>
                ) : (
                  <span className="bg-brut-yellow text-brut-ink font-bold px-1.5 tabular-nums">
                    <span ref={fpsRef}>--</span> fps
                  </span>
                )}
              </span>
            )}
          </div>

          <div
            ref={stageRef}
            className="relative h-[460px] sm:h-[560px] lg:h-[640px] overflow-hidden bg-brut-ink"
          >
            {failed ? (
              graph ? (
                <UniverseFallback
                  nodes={graph.nodes}
                  links={graph.links}
                  neighbours={graph.neighbours}
                  hovered={hovered}
                  selected={selected}
                  onHover={setHovered}
                  onSelect={setSelected}
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center font-mono-brut text-xs text-brut-cream/60">
                  {t('กำลังโหลดผลงาน…', 'loading projects…')}
                </div>
              )
            ) : graph ? (
              <GalaxyCanvas
                nodes={graph.nodes}
                links={graph.links}
                selected={selected}
                reducedMotion={reducedMotion}
                onHover={setHovered}
                onSelect={setSelected}
                onError={() => setFailed(true)}
                onProgress={(progress, step) => setBoot({ progress, step })}
                onReady={() => setReady(true)}
                fpsRef={fpsRef}
              />
            ) : null}

            {/* Boot screen until the first frame is drawn */}
            <AnimatePresence>
              {!ready && !failed && (
                <motion.div
                  key="boot"
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 1.04 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className="absolute inset-0 z-10 flex items-center justify-center bg-brut-ink p-4"
                >
                  <BootScreen progress={boot.progress} step={boot.step} t={t} />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Legend + hint */}
            <div className="pointer-events-none absolute left-3 top-3 sm:left-4 sm:top-4 font-mono-brut text-[10px] sm:text-[11px] space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 bg-brut-yellow" /> {t('ผลงาน', 'project')}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-brut-cream" /> {t('เทคโนโลยี', 'technology')}
              </div>
            </div>
            <p className="pointer-events-none absolute left-3 bottom-3 sm:left-4 sm:bottom-4 font-mono-brut text-[10px] sm:text-[11px] text-brut-cream/50 hidden sm:block">
              {failed
                ? t('มุมมอง 2D (ไม่มี WebGL) · ชี้เพื่อดูความเชื่อมโยง · คลิกเพื่อเลือก', '2d view (no webgl) · hover ◎ trace · click ⊕ focus')
                : 'drag ⟲ orbit · hover ◎ trace · click ⊕ focus'}
            </p>

            {/* Info panel */}
            <AnimatePresence>
              {graph && node && shown != null && (
                <motion.div
                  key={shown}
                  initial={{ opacity: 0, y: 16, rotate: -2 }}
                  animate={{ opacity: 1, y: 0, rotate: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  className="absolute left-2 right-2 bottom-2 sm:left-auto sm:bottom-auto sm:top-4 sm:right-4 sm:w-80 bg-white text-brut-ink brut-border brut-shadow-md"
                >
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-brut-ink text-brut-yellow font-mono-brut text-[10px] border-b-2 border-brut-ink">
                    <span>{node.kind === 'project' ? 'project' : 'tech'}</span>
                    <span className="text-brut-cream/50">{selected != null ? '· focused' : '· hover'}</span>
                    {selected != null && (
                      <button
                        onClick={() => setSelected(null)}
                        className="ml-auto text-brut-cream hover:text-brut-pink"
                        aria-label={t('ปิด', 'Close')}
                      >
                        <XMarkIcon className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="p-3 sm:p-4">
                    {node.kind === 'project' ? (
                      <ProjectInfo
                        project={graph.projects[shown]}
                        techs={graph.neighbours[shown]}
                        graph={graph}
                        onPick={setSelected}
                      />
                    ) : (
                      <TechInfo name={node.label} projects={graph.neighbours[shown]} graph={graph} onPick={setSelected} />
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Quick stats */}
        {stats && (
          <div className="mt-10 sm:mt-12 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 font-mono-brut">
            {[
              { k: t('ผลงาน', 'projects'), v: stats.projects },
              { k: t('เทคโนโลยี', 'technologies'), v: stats.techs },
              { k: t('การเชื่อมโยง', 'connections'), v: stats.links },
              { k: t('ใช้บ่อยสุด', 'most used'), v: stats.top[0]?.label ?? '-' },
            ].map(({ k, v }, i) => (
              <motion.div
                key={k}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08, type: 'spring', stiffness: 260, damping: 22 }}
                whileHover={{ y: -4, rotate: i % 2 === 0 ? -2 : 2 }}
                className={`brut-border brut-shadow-sm px-4 py-3 ${['bg-white', 'bg-brut-yellow', 'bg-white', 'bg-brut-pink'][i]}`}
              >
                <p className="text-[10px] sm:text-xs text-zinc-600">{'// '}{k}</p>
                <p className="text-lg sm:text-2xl font-black truncate tabular-nums">{v}</p>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ProjectInfo({
  project,
  techs,
  graph,
  onPick,
}: {
  project: DisplayProject;
  techs: number[];
  graph: Graph;
  onPick: (i: number) => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      <h4 className="font-black uppercase leading-tight">{project.title}</h4>
      <p className="text-xs sm:text-sm text-zinc-700 mt-1 line-clamp-3">{t(project.descriptionTh, project.descriptionEn)}</p>
      <div className="flex flex-wrap gap-1 mt-3">
        {techs.map((ti) => (
          <button
            key={ti}
            onClick={() => onPick(ti)}
            className="font-mono-brut text-[10px] px-1.5 py-0.5 bg-brut-cream brut-border-2 hover:bg-brut-yellow"
          >
            {graph.nodes[ti].label}
          </button>
        ))}
      </div>
      {project.demoLink && (
        <a
          href={project.demoLink}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 bg-brut-ink text-brut-yellow font-bold text-xs px-3 py-1.5 brut-border-2 brut-shadow-sm brut-hover"
        >
          {t('เยี่ยมชมเว็บไซต์', 'Visit site')} <ArrowUpRightIcon className="w-3.5 h-3.5" strokeWidth={2.5} />
        </a>
      )}
    </>
  );
}

function TechInfo({
  name,
  projects,
  graph,
  onPick,
}: {
  name: string;
  projects: number[];
  graph: Graph;
  onPick: (i: number) => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      <h4 className="font-black uppercase leading-tight">{name}</h4>
      <p className="text-xs text-zinc-700 mt-1">
        {t(`ใช้ใน ${projects.length} ผลงาน`, `Used in ${projects.length} project${projects.length > 1 ? 's' : ''}`)}
      </p>
      <ul className="mt-2 space-y-1 max-h-36 overflow-y-auto">
        {projects.map((pi) => (
          <li key={pi}>
            <button onClick={() => onPick(pi)} className="text-left text-xs sm:text-sm font-semibold hover:text-brut-pink">
              ▸ {graph.nodes[pi].label}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function BootScreen({
  progress,
  step,
  t,
}: {
  progress: number;
  step: BootStep | 'fetch';
  t: (th: string, en: string) => string;
}) {
  const at = ORDER.indexOf(step);
  const pct = Math.round(progress * 100);
  return (
    <div className="w-full max-w-sm bg-brut-ink text-brut-cream font-mono-brut text-[11px] sm:text-xs">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-3 h-3 bg-brut-yellow animate-spin [animation-duration:1.6s]" />
        <span className="font-bold text-brut-yellow">{t('กำลังสร้างจักรวาล', 'booting universe')}</span>
        <span className="ml-auto tabular-nums">{pct}%</span>
      </div>
      <div className="h-4 brut-border-2 border-brut-cream bg-brut-ink p-0.5 mb-4">
        <div
          className="h-full bg-brut-yellow transition-[width] duration-300 ease-out bg-[repeating-linear-gradient(-45deg,transparent_0_6px,rgba(10,10,10,.25)_6px_12px)]"
          style={{ width: `${Math.max(pct, 4)}%` }}
        />
      </div>
      <ul className="space-y-1">
        {BOOT_LINES.map((line, i) => {
          const done = i < at;
          const active = i === at;
          return (
            <li key={line.step} className={done ? 'text-brut-cream/60' : active ? 'text-brut-cream' : 'text-brut-cream/25'}>
              <span className={done ? 'text-green-400' : active ? 'text-brut-yellow' : ''}>{done ? '[ok]' : active ? '[..]' : '[  ]'}</span>{' '}
              {t(line.th, line.en)}
              {active && <span className="inline-block w-2 h-3 ml-1 align-middle bg-brut-yellow animate-brut-blink" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
