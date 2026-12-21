'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PaperAirplaneIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'error'; code: string; fields?: Record<string, string> };

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const fieldClass =
  'w-full bg-white text-brut-ink brut-border-2 px-3 py-2.5 text-sm font-medium outline-none transition-shadow placeholder:text-zinc-400 focus:shadow-[4px_4px_0_0_var(--c-yellow)] focus:-translate-x-px focus:-translate-y-px aria-[invalid=true]:border-brut-pink aria-[invalid=true]:shadow-[4px_4px_0_0_var(--c-pink)]';

export default function ContactForm() {
  const { t, language } = useLanguage();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [website, setWebsite] = useState(''); // honeypot
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const token = useRef<string | null>(null);
  const [captchaOn, setCaptchaOn] = useState(false);
  const captchaToken = useRef<string | null>(null);
  const captchaBox = useRef<HTMLDivElement>(null);
  const captchaId = useRef<string | null>(null);

  /** a signed token from the server; its age proves a person spent a few seconds on the form */
  const fetchToken = useCallback(async () => {
    try {
      const res = await fetch('/api/contact', { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as { token: string; turnstile: boolean };
      token.current = json.token;
      setCaptchaOn(json.turnstile && !!TURNSTILE_SITE_KEY);
    } catch {
      token.current = null;
    }
  }, []);

  useEffect(() => {
    fetchToken();
  }, [fetchToken]);

  // Cloudflare Turnstile, only when both keys are configured
  useEffect(() => {
    if (!captchaOn || !captchaBox.current) return;
    let cancelled = false;
    const mount = () => {
      if (cancelled || !window.turnstile || !captchaBox.current || captchaId.current) return;
      captchaId.current = window.turnstile.render(captchaBox.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'light',
        callback: (tok: string) => (captchaToken.current = tok),
        'expired-callback': () => (captchaToken.current = null),
      });
    };
    if (window.turnstile) mount();
    else if (!document.getElementById('cf-turnstile')) {
      const s = document.createElement('script');
      s.id = 'cf-turnstile';
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = mount;
      document.head.appendChild(s);
    } else document.getElementById('cf-turnstile')!.addEventListener('load', mount);
    return () => {
      cancelled = true;
      if (captchaId.current && window.turnstile) window.turnstile.remove(captchaId.current);
      captchaId.current = null;
    };
  }, [captchaOn]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (status.kind === 'error' && status.fields?.[k]) setStatus({ kind: 'idle' });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (status.kind === 'sending') return;
    if (!token.current) await fetchToken();
    setStatus({ kind: 'sending' });
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...form,
          website,
          token: token.current,
          turnstileToken: captchaToken.current,
          lang: language,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; fields?: Record<string, string> };
      if (res.ok && json.ok) {
        setStatus({ kind: 'sent' });
        setForm({ name: '', email: '', subject: '', message: '' });
      } else {
        setStatus({ kind: 'error', code: json.error ?? String(res.status), fields: json.fields });
      }
    } catch {
      setStatus({ kind: 'error', code: 'network' });
    } finally {
      // every attempt uses a new token (and captcha)
      fetchToken();
      if (captchaId.current) window.turnstile?.reset(captchaId.current);
      captchaToken.current = null;
    }
  };

  const errorText = (code: string) =>
    ({
      too_fast: t('ส่งเร็วเกินไป ลองอีกครั้งในอีกสักครู่', 'That was too fast — please try again in a moment'),
      expired: t('ฟอร์มหมดอายุ ลองกดส่งอีกครั้ง', 'The form expired — please send again'),
      rate_limited: t('ส่งบ่อยเกินไป ลองใหม่ภายหลัง', 'Too many messages — please try again later'),
      captcha: t('ยืนยันว่าไม่ใช่บอทก่อนส่ง', 'Please complete the human check'),
      invalid: t('กรอกข้อมูลให้ครบและถูกต้อง', 'Please check the highlighted fields'),
      not_configured: t('ระบบส่งข้อความยังไม่พร้อม ติดต่อทางอีเมลแทนได้', 'Messaging is not set up yet — please email instead'),
      send_failed: t('ส่งไม่สำเร็จ ลองใหม่อีกครั้ง', 'Could not send — please try again'),
      network: t('เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ต', 'Network error — check your connection'),
    })[code] ?? t('เกิดข้อผิดพลาด ลองใหม่อีกครั้ง', 'Something went wrong — please try again');

  const bad = (k: string) => (status.kind === 'error' && !!status.fields?.[k]) || undefined;
  const sending = status.kind === 'sending';
  const code = status.kind === 'sent' ? '201 Created' : status.kind === 'error' ? 'ERR' : sending ? '...' : 'READY';

  return (
    <div className="max-w-full sm:max-w-2xl mx-auto mb-8 bg-brut-ink text-brut-cream brut-border brut-shadow-lg font-mono-brut">
      <div className="flex items-center gap-2 px-3 py-1.5 border-b-2 border-brut-yellow/40 text-[10px] sm:text-xs text-brut-cream/70">
        <span className="w-2.5 h-2.5 rounded-full bg-brut-pink" />
        <span className="w-2.5 h-2.5 rounded-full bg-brut-yellow" />
        <span className="w-2.5 h-2.5 rounded-full bg-green-400" />
        <span className="ml-2 truncate">POST /api/contact</span>
        <span
          className={cn(
            'ml-auto px-1.5 font-bold',
            status.kind === 'sent' && 'bg-brut-ok text-brut-ink',
            status.kind === 'error' && 'bg-brut-pink text-brut-ink',
            (status.kind === 'idle' || sending) && 'text-brut-ok',
          )}
        >
          ● {code}
        </span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {status.kind === 'sent' ? (
          <motion.div
            key="sent"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-5 sm:p-6 text-xs sm:text-sm leading-relaxed"
          >
            <p className="text-zinc-500">HTTP/1.1 <span className="text-brut-ok">201 Created</span></p>
            <p className="mt-3">
              <span className="text-zinc-500">&#123;</span> <span className="text-brut-yellow">&quot;status&quot;</span>:{' '}
              <span className="text-brut-ok">&quot;delivered&quot;</span>, <span className="text-brut-yellow">&quot;reply&quot;</span>:{' '}
              <span className="text-brut-ok">&quot;{t('จะตอบกลับทางอีเมลเร็วๆ นี้', 'soon, by email')}&quot;</span>{' '}
              <span className="text-zinc-500">&#125;</span>
            </p>
            <p className="mt-4 font-sans font-semibold text-brut-cream">
              {t('ขอบคุณที่ติดต่อมา! ได้รับข้อความแล้ว', 'Thanks for reaching out! Your message is in my inbox.')}
            </p>
            <button
              type="button"
              onClick={() => setStatus({ kind: 'idle' })}
              className="mt-5 inline-flex items-center gap-2 bg-brut-yellow text-brut-ink font-bold px-4 py-2 brut-border-2 brut-hover"
            >
              <ArrowPathIcon className="w-4 h-4" /> {t('ส่งอีกข้อความ', 'send another')}
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -8 }}
            onSubmit={onSubmit}
            noValidate
            className="p-4 sm:p-6 space-y-4 text-left"
          >
            <div className="grid sm:grid-cols-2 gap-4">
              <Label text="const name =" hint={t('ชื่อของคุณ', 'your name')}>
                <input
                  className={fieldClass}
                  value={form.name}
                  onChange={set('name')}
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  placeholder={t('สมชาย ใจดี', 'Jane Doe')}
                  aria-invalid={bad('name')}
                />
              </Label>
              <Label text="const email =" hint={t('ไว้ตอบกลับ', 'for my reply')}>
                <input
                  className={fieldClass}
                  type="email"
                  value={form.email}
                  onChange={set('email')}
                  required
                  maxLength={200}
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-invalid={bad('email')}
                />
              </Label>
            </div>
            <Label text="const subject =" hint={t('ไม่บังคับ', 'optional')}>
              <input
                className={fieldClass}
                value={form.subject}
                onChange={set('subject')}
                maxLength={120}
                placeholder={t('อยากทำเว็บไซต์ / ระบบ ...', 'Website / system project ...')}
                aria-invalid={bad('subject')}
              />
            </Label>
            <Label text="const message =" hint={`${form.message.length}/4000`}>
              <textarea
                className={cn(fieldClass, 'min-h-32 resize-y')}
                value={form.message}
                onChange={set('message')}
                required
                minLength={10}
                maxLength={4000}
                rows={5}
                placeholder={t('เล่ารายละเอียดงานคร่าวๆ ได้เลย', 'Tell me a bit about the project ...')}
                aria-invalid={bad('message')}
              />
            </Label>

            {/* honeypot: hidden from people and screen readers, bots fill it in */}
            <div aria-hidden className="absolute -left-[9999px] w-px h-px overflow-hidden">
              <label>
                Website
                <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
              </label>
            </div>

            {captchaOn && <div ref={captchaBox} className="min-h-[65px]" />}

            <AnimatePresence>
              {status.kind === 'error' && (
                <motion.p
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  role="alert"
                  className="text-xs sm:text-sm bg-brut-pink text-brut-ink font-bold px-3 py-2 brut-border-2"
                >
                  ✗ {errorText(status.code)}
                </motion.p>
              )}
            </AnimatePresence>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-3 justify-between pt-1">
              <p className="text-[10px] sm:text-[11px] text-brut-cream/50">
                {'// '}
                {t('ส่งตรงเข้าอีเมลของผม · ตอบกลับภายใน 1-2 วัน', 'goes straight to my inbox · reply within 1-2 days')}
              </p>
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center justify-center gap-2 bg-brut-yellow text-brut-ink font-extrabold px-5 py-3 brut-border-2 shadow-[4px_4px_0_0_var(--c-pink)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--c-pink)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all disabled:opacity-70 disabled:cursor-wait"
              >
                {sending ? (
                  <>
                    <span className="w-3 h-3 bg-brut-ink animate-spin" /> {t('กำลังส่ง ...', 'sending ...')}
                  </>
                ) : (
                  <>
                    <span className="text-brut-pink">$</span> send --message <PaperAirplaneIcon className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

function Label({ text, hint, children }: { text: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-[11px] sm:text-xs mb-1.5">
        <span>
          <span className="text-brut-pink">{text.split(' ')[0]}</span>{' '}
          <span className="font-bold text-brut-yellow">{text.split(' ')[1]}</span> =
        </span>
        {hint && <span className="text-brut-cream/60">{'// '}{hint}</span>}
      </span>
      {children}
    </label>
  );
}
