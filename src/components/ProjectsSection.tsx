'use client';
import ProjectCard from './ProjectCard';
import { motion, useMotionValue, animate } from "framer-motion";
import { useLanguage } from "@/contexts/LanguageContext";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import { useState, useCallback, useRef, useEffect } from "react";
import AnimatedBlobs from "@/components/AnimatedBlobs";
import { loadPublicProjects, type DisplayProject } from "@/lib/projects";
import ScrambleText from '@/components/ScrambleText';

const ProjectsSection = () => {
  const { t } = useLanguage();

  const [items, setItems] = useState<DisplayProject[] | null>(null);

  useEffect(() => {
    let active = true;
    loadPublicProjects().then((list) => {
      if (active) setItems(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const projects = (items ?? []).map((p) => ({
    title: p.title,
    description: t(p.descriptionTh, p.descriptionEn),
    tech: p.tech,
    demoLink: p.demoLink,
    image: p.image,
  }));

  const total = projects.length;
  const CLONES = Math.min(3, total);
  const cloned = [...projects.slice(-CLONES), ...projects, ...projects.slice(0, CLONES)];

  const virtualIdxRef = useRef(CLONES);
  const [realIdx, setRealIdx] = useState(0);
  const x = useMotionValue(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const cardWidthRef = useRef(0);
  const isMoving = useRef(false);
  // card size comes from the space actually left between the arrows (not the screen width),
  // so a card is never cut off on phones
  const [cardW, setCardW] = useState(0);
  const [gap, setGap] = useState(24);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (!w) return;
      const perView = w < 560 ? 1 : w < 900 ? 2 : 3;
      const g = w < 560 ? 16 : 24;
      // keep room for the card's offset shadow on the right
      const cw = Math.min(Math.floor((w - 8 - g * (perView - 1)) / perView), 420);
      setGap(g);
      setCardW(cw);
      cardWidthRef.current = cw + g;
      // stay on the same project after a resize
      x.set(-virtualIdxRef.current * cardWidthRef.current);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [x, CLONES]);

  useEffect(() => {
    virtualIdxRef.current = CLONES;
    x.set(-CLONES * cardWidthRef.current);
  }, [x, CLONES]);

  const goTo = useCallback((vIdx: number, instant = false) => {
    const cw = cardWidthRef.current;
    if (!cw || !total) return;
    const targetX = -vIdx * cw;
    if (instant) {
      x.set(targetX);
    } else {
      isMoving.current = true;
      animate(x, targetX, {
        duration: 0.32,
        ease: [0.4, 0, 0.2, 1],
        onComplete: () => {
          let newV = vIdx;
          if (vIdx >= CLONES + total) newV = CLONES + ((vIdx - CLONES) % total);
          else if (vIdx < CLONES) newV = CLONES + total - 1 - (CLONES - 1 - vIdx);
          if (newV !== vIdx) {
            x.set(-newV * cw);
            virtualIdxRef.current = newV;
          }
          isMoving.current = false;
        },
      });
    }
    virtualIdxRef.current = vIdx;
    setRealIdx(((vIdx - CLONES) % total + total) % total);
  }, [total, x, CLONES]);

  const next = useCallback(() => { if (!isMoving.current) goTo(virtualIdxRef.current + 1); }, [goTo]);
  const prev = useCallback(() => { if (!isMoving.current) goTo(virtualIdxRef.current - 1); }, [goTo]);
  const jumpTo = useCallback((real: number) => { goTo(CLONES + real); }, [goTo, CLONES]);

  return (
    <section id="projects" className="relative px-4 sm:px-6 py-16 sm:py-20 bg-brut-cyan border-y-[4px] border-brut-ink overflow-hidden">
      <div className="absolute inset-0 opacity-[0.10] brut-dots pointer-events-none animate-brut-drift" />
      <AnimatedBlobs variant="projects" />
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-10 sm:mb-14">
          <span className="code-tag mb-4">
            git log --oneline projects/
          </span>
          <h3 className="brut-heading text-3xl sm:text-4xl md:text-5xl">
            <ScrambleText text={t('ผลงาน', 'FEATURED')} />{' '}
            <span className="inline-block bg-brut-lime text-brut-ink px-3 py-1 brut-border brut-shadow-md -rotate-1">
              <ScrambleText text={t('โดดเด่น', 'WORK')} />
            </span>
          </h3>
          <p className="mt-3 text-sm sm:text-base font-medium">
            {t('โครงการและระบบที่ได้พัฒนาขึ้น', 'Projects and systems I have built')}
          </p>
        </div>

        {/* Carousel */}
        <div className="flex items-center gap-2 sm:gap-4">
          <button
            onClick={prev}
            aria-label="Previous"
            className="flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 bg-brut-yellow text-brut-ink brut-border brut-shadow-sm brut-hover flex items-center justify-center"
          >
            <ChevronLeftIcon className="w-5 h-5" strokeWidth={3} />
          </button>

          <div ref={viewportRef} className="relative overflow-hidden flex-1 min-w-0 py-3">
            <motion.div
              ref={trackRef}
              style={{ x, gap, touchAction: 'pan-y' }}
              className="flex will-change-transform"
              // swipe left / right on touch screens
              onPanEnd={(_, info) => {
                if (Math.abs(info.offset.x) < 40 || Math.abs(info.offset.x) < Math.abs(info.offset.y)) return;
                if (info.offset.x < 0) next();
                else prev();
              }}
            >
              {items === null && (
                <div className="w-full py-16 text-center font-mono-brut text-sm">
                  <span className="bg-white brut-border-2 brut-shadow-sm px-3 py-1">loading projects ...</span>
                </div>
              )}
              {cloned.map((project, i) => {
                const realI = ((i - CLONES) % total + total) % total;
                return (
                  <div
                    key={`${i}-${project.title}`}
                    className="flex-shrink-0"
                    style={{ width: cardW || undefined }}
                  >
                    <ProjectCard {...project} index={realI} />
                  </div>
                );
              })}
            </motion.div>
          </div>

          <button
            onClick={next}
            aria-label="Next"
            className="flex-shrink-0 w-10 h-10 sm:w-12 sm:h-12 bg-brut-yellow text-brut-ink brut-border brut-shadow-sm brut-hover flex items-center justify-center"
          >
            <ChevronRightIcon className="w-5 h-5" strokeWidth={3} />
          </button>
        </div>

        {/* Counter + Dots */}
        <div className="flex flex-col items-center gap-3 mt-8">
          <div className="font-mono-brut text-xs text-brut-ink/70 bg-white brut-border-2 brut-shadow-sm px-3 py-1">
            <span className="text-brut-pink">commit</span>{' '}
            <span className="text-zinc-500">[</span>
            <span className="text-brut-ink font-bold">{String(realIdx + 1).padStart(2, '0')}</span>
            <span className="text-zinc-500">/</span>
            <span className="text-zinc-500">{String(total).padStart(2, '0')}</span>
            <span className="text-zinc-500">]</span>
          </div>
          <div className="flex justify-center gap-2 flex-wrap max-w-md mx-auto">
            {projects.map((_, i) => (
              <button
                key={i}
                onClick={() => jumpTo(i)}
                aria-label={`Go to project ${i + 1}`}
                className={`h-3 brut-border-2 transition-all duration-200 ${
                  i === realIdx ? 'w-10 bg-brut-yellow' : 'w-3 bg-brut-ink/30 hover:bg-brut-pink'
                }`}
              />
            ))}
          </div>
        </div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
          className="text-center mt-14"
        >
          <div className="bg-brut-yellow brut-border brut-shadow-lg p-6 sm:p-8 max-w-3xl mx-auto -rotate-1">
            <h4 className="brut-heading text-2xl sm:text-3xl mb-3">
              <ScrambleText text={t('สนใจร่วมงานกัน?', 'WANT TO COLLABORATE?')} />
            </h4>
            <p className="font-medium mb-6 max-w-xl mx-auto text-sm sm:text-base">
              {t(
                'หากคุณมีโปรเจคที่น่าสนใจหรือต้องการให้ช่วยพัฒนาระบบ อย่าลังเลที่จะติดต่อมา',
                'If you have an interesting project or need help developing a system, feel free to reach out'
              )}
            </p>
            <motion.a
              href="#contact"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-2 bg-brut-ink text-brut-cream font-extrabold uppercase px-6 py-3 brut-border brut-shadow-md brut-hover"
            >
              {t('ติดต่อเลย →', 'CONTACT NOW →')}
            </motion.a>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default ProjectsSection;
