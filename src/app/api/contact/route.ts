import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';

/*
 * Contact form → email through Resend (https://resend.com/docs/api-reference/emails/send-email).
 *
 * Environment (server only):
 *   RESEND_API_KEY        required
 *   CONTACT_TO_EMAIL      inbox that receives the messages (defaults to the address shown on the site)
 *   CONTACT_FROM_EMAIL    sender on a domain verified in Resend, e.g. "Worrakan.dev <contact@worrakan.dev>"
 *                         (defaults to Resend's test sender, which only delivers to the Resend account's own email)
 *   CONTACT_FORM_SECRET   optional, signs the form tokens (derived from RESEND_API_KEY when missing)
 *   TURNSTILE_SECRET_KEY  optional, turns on the Cloudflare Turnstile check
 *                         (with NEXT_PUBLIC_TURNSTILE_SITE_KEY at build time for the widget)
 *
 * Bot protection, cheapest first:
 *   1. hidden honeypot field: bots fill it, people never see it
 *   2. signed form token from GET: a direct POST without loading the form fails
 *   3. minimum fill time: the token must be at least 3 s old (and under 2 h)
 *   4. same-origin requests only
 *   5. rate limit per IP (per server instance, best effort)
 *   6. content rules: lengths, valid email, at most 3 links
 *   7. Cloudflare Turnstile, when its keys are set
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DEFAULT_TO = 'wasu550.jak2541@gmail.com';
const DEFAULT_FROM = 'Worrakan.dev <onboarding@resend.dev>';
const MIN_FILL_MS = 3_000;
const MAX_TOKEN_AGE_MS = 2 * 60 * 60 * 1000;
const LIMITS = [
  { windowMs: 10 * 60 * 1000, max: 3 },
  { windowMs: 24 * 60 * 60 * 1000, max: 10 },
];

/* ---------- tokens ---------- */

function secret(): string | null {
  const s = process.env.CONTACT_FORM_SECRET || process.env.RESEND_API_KEY;
  return s ? createHash('sha256').update(`contact-form:${s}`).digest('hex') : null;
}

const sign = (payload: string, key: string) => createHmac('sha256', key).update(payload).digest('base64url');

function issueToken(key: string) {
  const payload = `${Date.now()}.${randomBytes(9).toString('base64url')}`;
  return `${payload}.${sign(payload, key)}`;
}

/** age in ms of a valid token, or null */
function tokenAge(token: unknown, key: string): number | null {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = Buffer.from(sign(payload, key));
  const given = Buffer.from(parts[2]);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const issued = Number(parts[0]);
  return Number.isFinite(issued) ? Date.now() - issued : null;
}

// a token can be used once (per server instance)
const usedTokens = new Map<string, number>();

/* ---------- rate limit ---------- */

const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const longest = Math.max(...LIMITS.map((l) => l.windowMs));
  const list = (hits.get(ip) ?? []).filter((t) => now - t < longest);
  const blocked = LIMITS.some((l) => list.filter((t) => now - t < l.windowMs).length >= l.max);
  if (!blocked) list.push(now);
  hits.set(ip, list);
  // keep memory bounded
  if (hits.size > 5000) for (const k of [...hits.keys()].slice(0, 1000)) hits.delete(k);
  for (const [tok, at] of usedTokens) if (now - at > MAX_TOKEN_AGE_MS) usedTokens.delete(tok);
  return blocked;
}

function clientIp(req: NextRequest) {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
}

function sameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin) return true; // some privacy setups strip it; the token still has to be valid
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/* ---------- validation ---------- */

const EMAIL_RE = /^[^\s@<>()[\],;:"]+@[^\s@<>()[\],;:"]+\.[a-z]{2,}$/i;

function validate(body: Record<string, unknown>) {
  const name = String(body.name ?? '').trim();
  const email = String(body.email ?? '').trim();
  const subject = String(body.subject ?? '').trim();
  const message = String(body.message ?? '').trim();
  const errors: Record<string, string> = {};
  if (name.length < 2 || name.length > 80) errors.name = 'name';
  if (!EMAIL_RE.test(email) || email.length > 200) errors.email = 'email';
  if (subject.length > 120) errors.subject = 'subject';
  if (message.length < 10 || message.length > 4000) errors.message = 'message';
  const links = (message.match(/https?:\/\/|www\./gi) ?? []).length;
  if (links > 3) errors.message = 'links';
  // one-line fields must not carry header tricks
  if (/[\r\n]/.test(name + subject)) errors.name = 'name';
  return { data: { name, email, subject, message }, errors };
}

async function turnstileOk(token: unknown, ip: string) {
  const key = process.env.TURNSTILE_SECRET_KEY;
  if (!key) return true;
  if (typeof token !== 'string' || !token) return false;
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ secret: key, response: token, remoteip: ip }),
  }).catch(() => null);
  const json = (await res?.json().catch(() => null)) as { success?: boolean } | null;
  return !!json?.success;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function emailHtml(d: { name: string; email: string; subject: string; message: string }, meta: string) {
  return `<div style="font-family:ui-monospace,Menlo,monospace;background:#F4EFE3;padding:24px">
  <div style="max-width:560px;margin:auto;background:#fff;border:3px solid #0A0A0A;box-shadow:6px 6px 0 #0A0A0A">
    <div style="background:#0A0A0A;color:#FFD60A;padding:10px 16px;font-weight:700">POST /contact · worrakan.dev</div>
    <div style="padding:16px;color:#0A0A0A;font-size:14px;line-height:1.6">
      <p style="margin:0 0 4px"><b>from:</b> ${esc(d.name)} &lt;${esc(d.email)}&gt;</p>
      <p style="margin:0 0 12px"><b>subject:</b> ${esc(d.subject || '(none)')}</p>
      <div style="white-space:pre-wrap;border-top:2px dashed #0A0A0A;padding-top:12px">${esc(d.message)}</div>
    </div>
    <div style="background:#FFD60A;border-top:3px solid #0A0A0A;padding:8px 16px;font-size:11px">${esc(meta)} · reply to answer</div>
  </div>
</div>`;
}

/* ---------- handlers ---------- */

/** a fresh form token; the form asks for one when it mounts */
export async function GET() {
  const key = secret();
  if (!key) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  return NextResponse.json(
    { token: issueToken(key), turnstile: !!process.env.TURNSTILE_SECRET_KEY },
    { headers: { 'cache-control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  const key = secret();
  const apiKey = process.env.RESEND_API_KEY;
  if (!key || !apiKey) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  if (!sameOrigin(req)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'bad_request' }, { status: 400 });

  // honeypot: answer like it worked so the bot moves on
  if (typeof body.website === 'string' && body.website.trim() !== '') return NextResponse.json({ ok: true });

  const age = tokenAge(body.token, key);
  if (age == null || age > MAX_TOKEN_AGE_MS) return NextResponse.json({ error: 'expired' }, { status: 400 });
  if (age < MIN_FILL_MS) return NextResponse.json({ error: 'too_fast' }, { status: 400 });
  if (usedTokens.has(body.token as string)) return NextResponse.json({ error: 'expired' }, { status: 400 });

  const ip = clientIp(req);
  if (rateLimited(ip)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const { data, errors } = validate(body);
  if (Object.keys(errors).length) return NextResponse.json({ error: 'invalid', fields: errors }, { status: 422 });

  if (!(await turnstileOk(body.turnstileToken, ip))) return NextResponse.json({ error: 'captcha' }, { status: 400 });

  usedTokens.set(body.token as string, Date.now());

  const when = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Bangkok' });
  const meta = `${when} (Bangkok) · lang ${String(body.lang ?? '-').slice(0, 5)}`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM,
      to: [process.env.CONTACT_TO_EMAIL || DEFAULT_TO],
      reply_to: data.email,
      subject: `[worrakan.dev] ${data.subject || `Message from ${data.name}`}`.slice(0, 150),
      text: `From: ${data.name} <${data.email}>\nSubject: ${data.subject || '-'}\n\n${data.message}\n\n-- ${meta}`,
      html: emailHtml(data, meta),
    }),
  }).catch(() => null);

  if (!res?.ok) {
    usedTokens.delete(body.token as string); // let them try again
    console.error('Resend failed', res?.status, await res?.text().catch(() => ''));
    return NextResponse.json({ error: 'send_failed' }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
