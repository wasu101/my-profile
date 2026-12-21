'use client';
import { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';
import { useLanguage } from '@/contexts/LanguageContext';
import ScrambleText from '@/components/ScrambleText';
import {
  StarIcon,
  CodeBracketIcon,
  UserGroupIcon,
  ArrowPathRoundedSquareIcon,
  ArrowUpTrayIcon,
  ExclamationCircleIcon,
  ChatBubbleLeftRightIcon,
} from '@heroicons/react/24/outline';

const fmt = (n: number) => n.toLocaleString('en-US');

/**
 * Counts up once when scrolled into view and always ends on exactly `value`
 * (a tween with a fixed end, then the exact number is written). Reduced motion: the final number at once.
 * tabular-nums keeps every digit the same width, so nothing shifts while it counts.
 */
function AnimatedNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const reduce = useReducedMotion();
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    if (!inView || reduce || safe === 0) return;
    const controls = animate(0, safe, {
      duration: Math.min(1.4, 0.6 + Math.log10(safe + 1) * 0.25),
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setShown(Math.round(v)),
      onComplete: () => setShown(safe),
    });
    return () => {
      controls.stop();
      setShown(safe); // never left mid-count
    };
  }, [inView, safe, reduce]);

  // reduced motion (or nothing to count): the exact number straight away; otherwise 0 until in view
  const n = reduce || safe === 0 ? safe : shown ?? 0;
  return (
    <span ref={ref} className="tabular-nums">
      {fmt(n)}
    </span>
  );
}

/** share of total in whole percents that add up to exactly 100 (largest remainder) */
function sharePercents(counts: number[], total: number) {
  if (total <= 0) return counts.map(() => 0);
  const raw = counts.map((c) => (c / total) * 100);
  const out = raw.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  raw
    .map((r, i) => ({ i, rem: r - Math.floor(r) }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i)
    .forEach(({ i }) => {
      if (left > 0) {
        out[i]++;
        left--;
      }
    });
  return out;
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572A5',
  'Jupyter Notebook': '#DA5B0B', CSS: '#563d7c', HTML: '#e34c26',
  Shell: '#89e051', Dockerfile: '#384d54', Go: '#00ADD8',
  Rust: '#dea584', Java: '#b07219', 'C#': '#178600', PHP: '#4F5D95',
  Ruby: '#701516', Swift: '#F05138', Kotlin: '#A97BFF', Dart: '#00B4AB',
  Vue: '#41b883', SCSS: '#c6538c', MDX: '#fcb32c',
};

const cardPalette = ['bg-white', 'bg-brut-yellow', 'bg-white', 'bg-brut-pink'];

interface ContributionDay { date: string; contributionCount: number; level: number; }
interface Contributions {
  totalContributions: number;
  source: 'graphql' | 'public';
  breakdown: {
    totalCommits: number; totalPRs: number; totalIssues: number;
    totalRepos: number; totalReviews: number;
  } | null;
  weeks: { contributionDays: ContributionDay[] }[];
}
interface GitHubStatsData {
  repos: number; followers: number; following: number; stars: number; forks: number;
  topLanguages: { name: string; count: number }[];
  /** repos with a primary language (older cached responses may not have it) */
  languageTotal?: number;
  contributions: Contributions | null;
}

// GitHub's light-theme contribution colours, level 0 → 4
const LEVEL_COLORS = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'];

function HeatCell({ day, label }: { day: ContributionDay; label: string }) {
  return (
    <div
      title={label}
      aria-label={label}
      className="w-[11px] h-[11px] rounded-[2px] outline outline-1 -outline-offset-1 outline-black/[0.06]"
      style={{ background: LEVEL_COLORS[day.level] ?? LEVEL_COLORS[0] }}
    />
  );
}

const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function GitHubStats() {
  const { t } = useLanguage();
  const [data, setData] = useState<GitHubStatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const graphRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // one cached server response (revalidated hourly) is the only source; nothing is rendered on the
    // server, so hydration never sees numbers that could differ from what the client shows
    let active = true;
    fetch('/api/github-stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: GitHubStatsData | null) => {
        if (!active) return;
        setData(d && Array.isArray(d.topLanguages) ? d : null);
        setLoading(false);
      })
      .catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const statCards = data ? [
    { label: t('Repositories', 'REPOSITORIES'), value: data.repos, icon: CodeBracketIcon },
    { label: t('Stars ทั้งหมด', 'TOTAL STARS'), value: data.stars, icon: StarIcon },
    { label: t('Forks', 'FORKS'), value: data.forks, icon: ArrowPathRoundedSquareIcon },
    { label: t('Followers', 'FOLLOWERS'), value: data.followers, icon: UserGroupIcon },
  ] : [];

  const breakdown = data?.contributions?.breakdown;
  const contribCards = breakdown ? [
    { label: 'COMMITS', value: breakdown.totalCommits, icon: ArrowUpTrayIcon },
    { label: 'PULL REQUESTS', value: breakdown.totalPRs, icon: ArrowPathRoundedSquareIcon },
    { label: 'REVIEWS', value: breakdown.totalReviews, icon: ChatBubbleLeftRightIcon },
    { label: 'ISSUES', value: breakdown.totalIssues, icon: ExclamationCircleIcon },
    { label: t('Repos สร้างใหม่', 'NEW REPOS'), value: breakdown.totalRepos, icon: CodeBracketIcon },
  ] : [];

  // Like GitHub on small screens: show the most recent weeks first
  useEffect(() => {
    const el = graphRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [data]);

  const dayLabel = (d: ContributionDay) => {
    const date = new Date(`${d.date}T00:00:00`).toLocaleDateString(t('th-TH', 'en-US'), { day: 'numeric', month: 'short', year: 'numeric' });
    return d.contributionCount === 0
      ? t(`ไม่มี contribution วันที่ ${date}`, `No contributions on ${date}`)
      : t(`${d.contributionCount} contributions วันที่ ${date}`, `${d.contributionCount} contribution${d.contributionCount > 1 ? 's' : ''} on ${date}`);
  };

  // Share of all own repos with a primary language; repos outside the top list are summed as "Other",
  // so the column adds up to 100%
  const languageRows = (() => {
    if (!data) return [];
    const listed = data.topLanguages.reduce((a, l) => a + l.count, 0);
    const total = Math.max(data.languageTotal ?? listed, listed);
    const rows = [...data.topLanguages];
    if (total > listed) rows.push({ name: 'Other', count: total - listed });
    const pcts = sharePercents(rows.map((r) => r.count), total);
    return rows.map((r, i) => ({ ...r, pct: pcts[i] }));
  })();
  const languageRepos = languageRows.reduce((a, l) => a + l.count, 0);

  const monthPositions: { label: string; col: number }[] = [];
  if (data?.contributions) {
    let lastMonth = -1;
    data.contributions.weeks.forEach((week, col) => {
      const firstDay = week.contributionDays[0];
      if (firstDay) {
        const month = new Date(firstDay.date).getMonth();
        if (month !== lastMonth) {
          monthPositions.push({ label: MONTH_LABELS[month], col });
          lastMonth = month;
        }
      }
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
      className="mb-12"
    >
      <div className="text-center mb-8">
        <span className="code-tag mb-3 inline-flex">git remote -v · @wasu101</span>
        <h4 className="brut-heading text-2xl sm:text-3xl mt-2">
          <ScrambleText text={t('กิจกรรมบน GitHub', 'GITHUB ACTIVITY')} />
        </h4>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 justify-center">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="w-36 h-28 bg-white brut-border brut-shadow-sm animate-pulse" />
            ))}
          </div>
          <div className="h-36 bg-white brut-border brut-shadow-sm animate-pulse max-w-4xl mx-auto" />
        </div>
      ) : !data ? (
        <p className="text-center text-sm font-medium">
          {t('ไม่สามารถโหลดข้อมูลได้', 'Unable to load stats')}
        </p>
      ) : (
        <>
          {/* Repo stats */}
          <div className="flex flex-wrap gap-3 sm:gap-4 justify-center mb-5">
            {statCards.map(({ label, value, icon: Icon }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06, duration: 0.35 }}
                whileHover={{ y: -4, rotate: i % 2 === 0 ? -2 : 2 }}
                className={`flex flex-col items-start gap-1 brut-border brut-shadow-sm w-32 sm:w-40 py-3 px-3 font-mono-brut ${cardPalette[i % cardPalette.length]}`}
              >
                <div className="flex items-center gap-2 w-full">
                  <span className="w-6 h-6 bg-brut-ink text-brut-yellow brut-border-2 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[10px] text-zinc-500 lowercase truncate">{label.toLowerCase()}:</span>
                </div>
                <span className="text-2xl sm:text-3xl font-black tabular-nums leading-none font-mono-brut">
                  <AnimatedNumber value={value} />
                </span>
                <span className="text-[10px] text-zinc-600 lowercase">{'// '}<span className="text-brut-pink">git</span> {label.toLowerCase().split(' ')[0]}</span>
              </motion.div>
            ))}
          </div>

          {/* Contribution stats */}
          {contribCards.length > 0 && (
            <div className="flex flex-wrap gap-3 sm:gap-4 justify-center mb-8">
              {contribCards.map(({ label, value, icon: Icon }, i) => (
                <motion.div
                  key={label}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.25 + i * 0.06, duration: 0.35 }}
                  whileHover={{ y: -4, rotate: i % 2 === 0 ? 2 : -2 }}
                  className={`flex flex-col items-start gap-1 brut-border brut-shadow-sm w-32 sm:w-40 py-3 px-3 font-mono-brut ${cardPalette[(i + 1) % cardPalette.length]}`}
                >
                  <div className="flex items-center gap-2 w-full">
                    <span className="w-6 h-6 bg-brut-ink text-brut-yellow brut-border-2 flex items-center justify-center flex-shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[10px] text-zinc-500 lowercase truncate">{label.toLowerCase()}:</span>
                  </div>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums leading-none font-mono-brut">
                    <AnimatedNumber value={value} />
                  </span>
                  <span className="text-[10px] text-zinc-600 lowercase">{'// '}<span className="text-brut-pink">+</span> {label.toLowerCase().split(' ')[0]}</span>
                </motion.div>
              ))}
            </div>
          )}

          {/* Contribution graph */}
          {data.contributions && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4 }}
              className="max-w-5xl mx-auto bg-white brut-border brut-shadow-md mb-6 overflow-hidden"
            >
              {/* Terminal title bar */}
              <div className="flex items-center gap-2 px-3 py-1.5 bg-brut-ink text-brut-cream font-mono-brut text-[10px] sm:text-[11px] border-b-2 border-brut-ink">
                <span className="w-2.5 h-2.5 rounded-full bg-brut-pink" />
                <span className="w-2.5 h-2.5 rounded-full bg-brut-yellow" />
                <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
                <span className="ml-2 truncate">git log --graph --since=&quot;1 year ago&quot;</span>
              </div>

              <div className="px-4 sm:px-6 pt-4 sm:pt-5">
                <p className="text-base sm:text-xl font-bold">
                  <span className="tabular-nums"><AnimatedNumber value={data.contributions.totalContributions} /></span>{' '}
                  <span className="font-medium">{t('contributions ในปีที่ผ่านมา', 'contributions in the last year')}</span>
                </p>
              </div>

              <div ref={graphRef} className="px-4 sm:px-6 py-4 overflow-x-auto">
                <div className="min-w-max mx-auto w-max text-[10px] sm:text-[11px] text-zinc-600">
                  {/* Month labels */}
                  <div className="flex gap-[3px] mb-1.5 ml-8">
                    {data.contributions.weeks.map((_, col) => {
                      const mp = monthPositions.find((m) => m.col === col);
                      return (
                        <div key={col} className="w-[11px] flex-shrink-0 leading-none overflow-visible whitespace-nowrap">
                          {mp ? mp.label : ''}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex gap-[3px]">
                    <div className="flex flex-col gap-[3px] w-8 shrink-0">
                      {['', 'Mon', '', 'Wed', '', 'Fri', ''].map((d, i) => (
                        <div key={i} className="h-[11px] leading-[11px]">{d}</div>
                      ))}
                    </div>
                    {data.contributions.weeks.map((week, wi) => (
                      <div
                        key={wi}
                        // A first week that starts mid-week sits at the bottom, like GitHub
                        className={`flex flex-col gap-[3px] ${wi === 0 ? 'justify-end' : ''}`}
                      >
                        {week.contributionDays.map((day) => (
                          <HeatCell key={day.date} day={day} label={dayLabel(day)} />
                        ))}
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 justify-between">
                    <a
                      href="https://github.com/wasu101"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-brut-ink hover:underline"
                    >
                      @wasu101 · {t('ดูบน GitHub', 'view on GitHub')} ↗
                    </a>
                    <div className="flex items-center gap-[3px]">
                      <span className="mr-1">{t('น้อย', 'Less')}</span>
                      {LEVEL_COLORS.map((c) => (
                        <div key={c} className="w-[11px] h-[11px] rounded-[2px] outline outline-1 -outline-offset-1 outline-black/[0.06]" style={{ background: c }} />
                      ))}
                      <span className="ml-1">{t('มาก', 'More')}</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Top Languages */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
            className="max-w-2xl mx-auto bg-brut-ink text-brut-cream brut-border brut-shadow-md overflow-hidden font-mono-brut"
          >
            {/* Title bar */}
            <div className="flex items-center gap-2 px-3 py-1.5 border-b-2 border-brut-cream/20 text-[10px] sm:text-[11px]">
              <span className="w-2.5 h-2.5 rounded-full bg-brut-pink" />
              <span className="w-2.5 h-2.5 rounded-full bg-brut-yellow" />
              <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
              <span className="ml-2 text-brut-cream/70 truncate">cloc --top-languages</span>
            </div>
            <p className="px-4 sm:px-5 pt-3 text-[10px] sm:text-[11px] text-brut-cream/60">
              {'// '}
              {t(
                `สัดส่วนจาก ${languageRepos} repo ตามภาษาหลัก · รวม 100%`,
                `share of ${languageRepos} repos by primary language · sums to 100%`,
              )}
            </p>

            <div className="p-4 sm:p-5">
              <div className="flex flex-col gap-2.5">
                {languageRows.map(({ name, count, pct }, i) => {
                  const color = LANG_COLORS[name] ?? '#6b7280';
                  return (
                    <div key={name} className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs">
                      <span className="text-brut-pink w-4 flex-shrink-0">{String(i + 1).padStart(2, '0')}</span>
                      <span className="w-2.5 h-2.5 border border-brut-cream/40 flex-shrink-0" style={{ background: color }} />
                      <span className="font-bold w-20 sm:w-28 truncate text-brut-yellow">{name}</span>
                      <div title={`${count} repo${count > 1 ? 's' : ''}`} className="flex-1 h-2.5 bg-brut-cream/10 border border-brut-cream/30 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          whileInView={{ width: `${pct}%` }}
                          viewport={{ once: true }}
                          transition={{ delay: 0.2 + i * 0.04, duration: 0.6 }}
                          className="h-full"
                          style={{ background: color }}
                        />
                      </div>
                      <span className="font-bold w-10 text-right text-brut-cream/80 tabular-nums">{pct}%</span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 pt-4 border-t border-dashed border-brut-cream/20 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[10px] text-brut-cream/50">
                  {'// '}<span className="text-brut-pink">$</span> total: <span className="tabular-nums">{data.topLanguages.length}</span> languages
                </span>
                <a
                  href="https://github.com/wasu101"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-brut-yellow text-brut-ink font-mono-brut font-black text-[11px] sm:text-xs px-3 py-1.5 brut-border-2 brut-shadow-sm brut-hover lowercase"
                >
                  <span className="text-brut-pink">$</span>
                  <CodeBracketIcon className="w-3.5 h-3.5" />
                  open --github
                </a>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </motion.div>
  );
}
