'use client';
import { motion } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import ScrambleText from '@/components/ScrambleText';
import { Marquee } from '@/components/Marquee';
import DevArt, { ART_CAPTIONS, ART_NAMES, type ArtName } from '@/components/art/DevArt';

/*
 * Poster wall: the dev posters on an asymmetric grid, Swiss-poster style.
 * Two posters take a 2×2 block on wider screens; the rest fill single cells.
 */

const WALL: ArtName[] = [
  'terminal', 'git', 'braces', 'api', 'stack', 'cloud',
  'database', 'tree', 'mobile', 'pipeline', 'debug', 'keyboard',
];
const BIG = new Set<ArtName>(['terminal', 'pipeline']);

export default function GallerySection() {
  const { t, language } = useLanguage();
  return (
    <section id="gallery" className="relative px-4 sm:px-6 py-16 sm:py-24 bg-brut-cream border-y-[4px] border-brut-ink overflow-hidden">
      <div className="relative z-10 max-w-7xl mx-auto">
        <div className="grid gap-6 md:grid-cols-12 md:items-end mb-10 sm:mb-14">
          <motion.div
            className="md:col-span-7"
            initial={{ opacity: 0, y: -16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <span className="code-tag mb-4">section/gallery</span>
            <h3 className="brut-heading text-4xl sm:text-5xl md:text-7xl">
              <ScrambleText text={t('โปสเตอร์', 'DEV')} />
              <br />
              <span className="bg-brut-yellow inline-block px-3 py-1 brut-border brut-shadow-sm mt-2">
                <ScrambleText text={t('สายโค้ด', 'POSTERS')} />
              </span>
            </h3>
          </motion.div>
          <motion.p
            className="md:col-span-5 text-sm sm:text-base font-medium leading-relaxed text-zinc-700 md:border-l-2 md:border-brut-ink md:pl-5"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            {t(
              'สิ่งที่ผมทำทุกวัน วาดเป็นโปสเตอร์เรขาคณิต: เทอร์มินัล, Git, API, ฐานข้อมูล, คลาวด์ ไปจนถึงกาแฟแก้วที่สาม',
              'What I work with every day, drawn as geometric posters: terminals, Git, APIs, databases, the cloud, and the third coffee.',
            )}
          </motion.p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 [grid-auto-flow:dense]">
          {WALL.map((name, i) => {
            const [th, en, sub] = ART_CAPTIONS[name];
            const big = BIG.has(name);
            return (
              <motion.figure
                key={name}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: (i % 4) * 0.06 }}
                className={big ? 'col-span-2 row-span-2' : ''}
              >
                <div className="brut-border brut-shadow-md brut-hover bg-white overflow-hidden">
                  <DevArt name={name} n={i + 1} />
                </div>
                <figcaption className="mt-2 flex items-baseline justify-between gap-2 border-t-2 border-brut-ink pt-1.5">
                  <span className="font-bold text-xs sm:text-sm uppercase tracking-tight truncate">
                    <span className="text-brut-pink font-mono-brut mr-1.5">{String(i + 1).padStart(2, '0')}</span>
                    {language === 'th' ? th : en}
                  </span>
                  <span className="hidden sm:inline font-mono-brut text-[10px] text-zinc-500 truncate">{sub}</span>
                </figcaption>
              </motion.figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** every poster in a running strip, between sections */
export function PosterMarquee({ reverse = false }: { reverse?: boolean }) {
  const names = reverse ? [...ART_NAMES].reverse() : ART_NAMES;
  return (
    <Marquee duration={70} reverse={reverse} className="relative z-10 bg-brut-ink border-y-[4px] border-brut-ink py-4">
      {names.map((name) => (
        <span key={name} className="mx-2 sm:mx-3 inline-block w-28 sm:w-36 brut-border-2 bg-white overflow-hidden">
          <DevArt name={name} />
        </span>
      ))}
    </Marquee>
  );
}
