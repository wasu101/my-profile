'use client';
import type { CSSProperties, ReactNode } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { skills } from '@/data/techStack';
import { cn } from '@/lib/utils';

/* eslint-disable @next/next/no-img-element -- tiny remote SVG logos, repeated */

/**
 * Seamless running strip. Pure CSS transform (GPU, no JS per frame);
 * the content is rendered twice and the track slides by half its width.
 * Stops for prefers-reduced-motion via .animate-brut-marquee in globals.css.
 */
export function Marquee({
  children,
  duration = 30,
  reverse = false,
  className,
  trackClassName,
}: {
  children: ReactNode;
  duration?: number;
  reverse?: boolean;
  className?: string;
  trackClassName?: string;
}) {
  const style: CSSProperties = {
    animationDuration: `${duration}s`,
    animationDirection: reverse ? 'reverse' : 'normal',
  };
  return (
    <div className={cn('group overflow-hidden whitespace-nowrap select-none', className)}>
      <div
        className={cn('flex w-max animate-brut-marquee will-change-transform group-hover:[animation-play-state:paused]', trackClassName)}
        style={style}
      >
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Logos + names of the whole tech stack */
export function TechMarquee({ reverse = false, className }: { reverse?: boolean; className?: string }) {
  return (
    <Marquee
      duration={45}
      reverse={reverse}
      className={cn('relative z-10 bg-brut-ink text-brut-cream border-y-[4px] border-brut-ink py-3', className)}
    >
      {skills.map((tech) => (
        <span key={tech.name} className="inline-flex items-center gap-2.5 mx-4 sm:mx-6 font-mono-brut font-bold text-sm sm:text-base uppercase">
          <span className="w-7 h-7 sm:w-8 sm:h-8 bg-white brut-border-2 p-1 flex items-center justify-center">
            {tech.logo && <img src={tech.logo} alt="" width={24} height={24} className="w-full h-full object-contain" loading="lazy" />}
          </span>
          {tech.name}
          <span className="text-brut-yellow ml-4 sm:ml-6">✦</span>
        </span>
      ))}
    </Marquee>
  );
}

const statements = {
  intro: {
    th: ['FULL STACK DEVELOPER', 'IT SPECIALIST', 'พร้อมรับงานใหม่', 'PYTHON × NEXT.JS', 'BUILD · SHIP · REPEAT'],
    en: ['FULL STACK DEVELOPER', 'IT SPECIALIST', 'OPEN FOR WORK', 'PYTHON × NEXT.JS', 'BUILD · SHIP · REPEAT'],
  },
  work: {
    th: ['ผลงานจริง', 'ใช้งานจริง', 'ลูกค้าจริง', 'SHIPPED TO PRODUCTION', 'ZERO TO DEPLOY'],
    en: ['REAL PROJECTS', 'REAL USERS', 'SHIPPED TO PRODUCTION', 'ZERO TO DEPLOY', 'CLEAN CODE'],
  },
  contact: {
    th: ['มาร่วมงานกัน', 'ทักมาคุยได้เลย', "LET'S BUILD SOMETHING", 'ตอบกลับไว'],
    en: ["LET'S WORK TOGETHER", 'SAY HELLO', "LET'S BUILD SOMETHING", 'FAST REPLY'],
  },
};

/** Big bold running words */
export function TextMarquee({
  set,
  tone = 'yellow',
  reverse = false,
  className,
}: {
  set: keyof typeof statements;
  tone?: 'yellow' | 'pink' | 'ink' | 'cream';
  reverse?: boolean;
  className?: string;
}) {
  const { language } = useLanguage();
  const words = statements[set][language];
  const tones = {
    yellow: 'bg-brut-yellow text-brut-ink',
    pink: 'bg-brut-pink text-brut-ink',
    ink: 'bg-brut-ink text-brut-cream',
    cream: 'bg-brut-cream text-brut-ink',
  };
  const star = tone === 'ink' ? 'text-brut-yellow' : tone === 'pink' ? 'text-brut-cream' : 'text-brut-pink';
  // repeat so one copy is always wider than the screen
  const items = [...words, ...words];
  return (
    <Marquee
      duration={32}
      reverse={reverse}
      className={cn('relative z-10 border-y-[4px] border-brut-ink py-2.5 sm:py-3', tones[tone], className)}
    >
      {items.map((w, i) => (
        <span key={i} className="inline-flex items-center brut-heading text-xl sm:text-3xl md:text-4xl mx-4 sm:mx-6">
          {w}
          <span className={cn('ml-8 sm:ml-12 text-lg sm:text-2xl', star)}>✦</span>
        </span>
      ))}
    </Marquee>
  );
}

/** Two tilted strips crossing each other, running in opposite directions */
export function CrossMarquee({ set = 'work' }: { set?: keyof typeof statements }) {
  return (
    <div className="relative h-36 sm:h-44 overflow-hidden bg-brut-cream" aria-hidden>
      <div className="absolute inset-x-[-5%] top-1/2 -translate-y-1/2 -rotate-[4deg]">
        <TextMarquee set={set} tone="pink" />
      </div>
      <div className="absolute inset-x-[-5%] top-1/2 -translate-y-1/2 rotate-[3deg]">
        <TechMarquee reverse />
      </div>
    </div>
  );
}
