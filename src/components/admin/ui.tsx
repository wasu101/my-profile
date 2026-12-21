'use client';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const inputClass =
  'w-full bg-white brut-border-2 px-3 py-2 font-medium outline-none focus:bg-brut-yellow/30 disabled:opacity-60';

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block font-mono-brut text-xs font-bold uppercase mb-1">{label}</span>
      {children}
      {hint && <span className="block text-xs text-zinc-600 mt-1">{hint}</span>}
    </label>
  );
}

export function TextInput(props: ComponentProps<'input'>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

export function TextArea(props: ComponentProps<'textarea'>) {
  return <textarea {...props} className={cn(inputClass, 'min-h-24', props.className)} />;
}

type Tone = 'ink' | 'yellow' | 'pink' | 'white';
const tones: Record<Tone, string> = {
  ink: 'bg-brut-ink text-brut-yellow',
  yellow: 'bg-brut-yellow text-brut-ink',
  pink: 'bg-brut-pink text-brut-ink',
  white: 'bg-white text-brut-ink',
};

export function Button({ tone = 'ink', className, ...props }: ComponentProps<'button'> & { tone?: Tone }) {
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-bold text-sm px-4 py-2 brut-border-2 brut-shadow-sm brut-hover disabled:opacity-50 disabled:pointer-events-none',
        tones[tone],
        className,
      )}
    />
  );
}

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'ok'; children: ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('brut-border-2 px-3 py-2 text-sm font-medium', tone === 'error' ? 'bg-brut-red/20' : 'bg-brut-lime')}
    >
      {children}
    </div>
  );
}

export const PASSWORD_HINT =
  'อย่างน้อย 8 ตัวอักษร มีตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก ตัวเลข และสัญลักษณ์';

export const errorMessage = (err: unknown) => {
  const e = err as { name?: string; message?: string };
  switch (e?.name) {
    case 'NotAuthorizedException':
      return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
    case 'UserNotFoundException':
      return 'ไม่พบบัญชีนี้';
    case 'InvalidPasswordException':
      return `รหัสผ่านไม่ตรงตามเงื่อนไข: ${PASSWORD_HINT}`;
    case 'LimitExceededException':
    case 'TooManyRequestsException':
      return 'ลองหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่';
    default:
      return e?.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่';
  }
};
