'use client';
import type { ComponentProps, ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/* AdminLTE / Bootstrap-like building blocks for the back office */

export const inputClass =
  'w-full rounded border border-[#ced4da] bg-white px-3 py-2 text-sm text-[#495057] outline-none transition focus:border-[#80bdff] focus:ring-4 focus:ring-[#007bff]/20 disabled:bg-[#e9ecef]';

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="block text-sm font-semibold mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-[#6c757d] mt-1">{hint}</span>}
    </label>
  );
}

export function TextInput(props: ComponentProps<'input'>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

export function TextArea(props: ComponentProps<'textarea'>) {
  return <textarea {...props} className={cn(inputClass, 'min-h-24 resize-y', props.className)} />;
}

export function Select(props: ComponentProps<'select'>) {
  return <select {...props} className={cn(inputClass, 'pr-8', props.className)} />;
}

/** Input with an icon box on the right, like AdminLTE's input-group */
export function IconInput({ icon, ...props }: ComponentProps<'input'> & { icon: ReactNode }) {
  return (
    <div className="flex">
      <input {...props} className={cn(inputClass, 'rounded-r-none', props.className)} />
      <span className="flex items-center px-3 border border-l-0 border-[#ced4da] rounded-r bg-[#e9ecef] text-[#495057]">
        {icon}
      </span>
    </div>
  );
}

export type Variant = 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info' | 'default';
const variants: Record<Variant, string> = {
  primary: 'bg-[#007bff] border-[#007bff] text-white hover:bg-[#0069d9]',
  secondary: 'bg-[#6c757d] border-[#6c757d] text-white hover:bg-[#5a6268]',
  success: 'bg-[#28a745] border-[#28a745] text-white hover:bg-[#218838]',
  danger: 'bg-[#dc3545] border-[#dc3545] text-white hover:bg-[#c82333]',
  warning: 'bg-[#ffc107] border-[#ffc107] text-[#1f2d3d] hover:bg-[#e0a800]',
  info: 'bg-[#17a2b8] border-[#17a2b8] text-white hover:bg-[#138496]',
  default: 'bg-[#f8f9fa] border-[#ddd] text-[#444] hover:bg-[#e9ecef]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ComponentProps<'button'> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded border font-medium transition-colors focus:outline-none focus:ring-4 focus:ring-[#007bff]/25 disabled:opacity-60 disabled:pointer-events-none',
        size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-sm',
        variants[variant],
        className,
      )}
    />
  );
}

const alertTones = {
  error: 'bg-[#f8d7da] border-[#f5c6cb] text-[#721c24]',
  ok: 'bg-[#d4edda] border-[#c3e6cb] text-[#155724]',
  info: 'bg-[#d1ecf1] border-[#bee5eb] text-[#0c5460]',
};

export function Alert({
  tone = 'error',
  children,
  onClose,
}: {
  tone?: keyof typeof alertTones;
  children: ReactNode;
  onClose?: () => void;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded border px-4 py-3 text-sm', alertTones[tone])}
    >
      <div className="flex-1">{children}</div>
      {onClose && (
        <button onClick={onClose} aria-label="ปิด" className="opacity-60 hover:opacity-100">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

const outline: Record<Variant, string> = {
  primary: 'border-t-[#007bff]',
  secondary: 'border-t-[#6c757d]',
  success: 'border-t-[#28a745]',
  danger: 'border-t-[#dc3545]',
  warning: 'border-t-[#ffc107]',
  info: 'border-t-[#17a2b8]',
  default: 'border-t-transparent',
};

/** AdminLTE "card card-outline" */
export function Card({
  title,
  tools,
  footer,
  variant = 'primary',
  children,
  bodyClassName,
  className,
}: {
  title?: ReactNode;
  tools?: ReactNode;
  footer?: ReactNode;
  variant?: Variant;
  children: ReactNode;
  bodyClassName?: string;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'bg-white rounded border-t-[3px] shadow-[0_0_1px_rgba(0,0,0,.125),0_1px_3px_rgba(0,0,0,.2)]',
        outline[variant],
        className,
      )}
    >
      {(title || tools) && (
        <header className="flex flex-wrap items-center gap-3 px-5 py-3 border-b border-black/10">
          {title && <h3 className="text-lg font-normal mr-auto">{title}</h3>}
          {tools}
        </header>
      )}
      <div className={cn('p-5', bodyClassName)}>{children}</div>
      {footer && <footer className="px-5 py-3 border-t border-black/10 bg-black/[0.03] text-sm">{footer}</footer>}
    </section>
  );
}

const badgeTones: Record<Variant, string> = {
  primary: 'bg-[#007bff] text-white',
  secondary: 'bg-[#6c757d] text-white',
  success: 'bg-[#28a745] text-white',
  danger: 'bg-[#dc3545] text-white',
  warning: 'bg-[#ffc107] text-[#1f2d3d]',
  info: 'bg-[#17a2b8] text-white',
  default: 'bg-[#e9ecef] text-[#495057]',
};

export function Badge({ variant = 'default', children, className }: { variant?: Variant; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold leading-tight whitespace-nowrap', badgeTones[variant], className)}>
      {children}
    </span>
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
