'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getCurrentUser, fetchUserAttributes, signOut } from 'aws-amplify/auth';
import { ExternalLink, FolderKanban, KeyRound, LogOut, Menu, Settings, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const nav = [
  { href: '/admin', label: 'ผลงาน', icon: FolderKanban },
  { href: '/admin/settings', label: 'ตั้งค่าเว็บไซต์', icon: Settings },
  { href: '/admin/password', label: 'เปลี่ยนรหัสผ่าน', icon: KeyRound },
];

/**
 * AdminLTE-style layout: dark sidebar, white top navbar, content header with breadcrumb.
 * Also guards the page: redirects to the login page when nobody is signed in.
 */
export default function AdminShell({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [email, setEmail] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await getCurrentUser();
        const attrs = await fetchUserAttributes().catch(() => ({} as Record<string, string>));
        if (active) setEmail(attrs.email ?? 'admin');
      } catch {
        router.replace('/admin/login');
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  // Close the mobile menu after navigating
  useEffect(() => setMobileOpen(false), [pathname]);

  const logout = async () => {
    await signOut();
    router.replace('/admin/login');
  };

  if (!email) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9]">
        <div className="flex items-center gap-3 text-[#6c757d]">
          <span className="w-5 h-5 rounded-full border-2 border-[#007bff] border-t-transparent animate-spin" />
          กำลังตรวจสอบสิทธิ์ ...
        </div>
      </div>
    );
  }

  const toggleMenu = () => {
    if (window.matchMedia('(min-width: 1024px)').matches) setCollapsed((v) => !v);
    else setMobileOpen((v) => !v);
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-[#212529] text-[15px]">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-64 bg-[#343a40] text-[#c2c7d0] shadow-[0_14px_28px_rgba(0,0,0,.25),0_10px_10px_rgba(0,0,0,.22)] transition-transform duration-300',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'lg:-translate-x-full' : 'lg:translate-x-0',
        )}
      >
        <div className="h-14 flex items-center gap-3 px-4 border-b border-[#4b545c]">
          <span className="w-8 h-8 rounded-full bg-[#007bff] text-white flex items-center justify-center font-bold shadow">W</span>
          <span className="text-white text-lg font-light">
            <b className="font-bold">worrakan</b>.dev
          </span>
          <button onClick={() => setMobileOpen(false)} className="ml-auto lg:hidden" aria-label="ปิดเมนู">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-3 px-4 py-4 border-b border-[#4b545c]">
          <span className="w-9 h-9 shrink-0 rounded-full bg-[#6c757d] text-white flex items-center justify-center font-semibold uppercase">
            {email[0]}
          </span>
          <div className="min-w-0">
            <p className="text-white text-sm truncate">{email}</p>
            <p className="text-xs text-[#28a745] flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#28a745]" /> Online
            </p>
          </div>
        </div>

        <nav className="p-2 space-y-1 text-sm">
          <p className="px-3 pt-2 pb-1 text-[11px] uppercase tracking-wider text-[#6c757d]">เมนูหลัก</p>
          {nav.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-3 rounded px-3 py-2.5 transition-colors',
                  active ? 'bg-[#007bff] text-white shadow' : 'hover:bg-white/10 hover:text-white',
                )}
              >
                <Icon className="w-4 h-4" /> {label}
              </Link>
            );
          })}
          <p className="px-3 pt-4 pb-1 text-[11px] uppercase tracking-wider text-[#6c757d]">อื่น ๆ</p>
          <a href="/" target="_blank" className="flex items-center gap-3 rounded px-3 py-2.5 hover:bg-white/10 hover:text-white">
            <ExternalLink className="w-4 h-4" /> ดูเว็บไซต์
          </a>
          <button onClick={logout} className="w-full flex items-center gap-3 rounded px-3 py-2.5 hover:bg-white/10 hover:text-white text-left">
            <LogOut className="w-4 h-4" /> ออกจากระบบ
          </button>
        </nav>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} aria-hidden />
      )}

      {/* Main */}
      <div className={cn('min-h-screen flex flex-col transition-[padding] duration-300 pb-7', !collapsed && 'lg:pl-64')}>
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-[#dee2e6] flex items-center gap-2 px-3">
          <button onClick={toggleMenu} className="p-2 rounded text-[#6c757d] hover:bg-black/5" aria-label="เปิด/ปิดเมนู">
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/admin" className="hidden sm:block px-2 text-sm text-[#6c757d] hover:text-[#212529]">หน้าหลัก</Link>
          <a href="/" target="_blank" className="hidden sm:block px-2 text-sm text-[#6c757d] hover:text-[#212529]">เว็บไซต์</a>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden md:inline text-sm text-[#6c757d]">{email}</span>
            <button onClick={logout} className="p-2 rounded text-[#6c757d] hover:bg-black/5" aria-label="ออกจากระบบ" title="ออกจากระบบ">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="px-4 sm:px-6 pt-5 pb-4 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl sm:text-[1.8rem] font-normal mr-auto">{title}</h1>
          {actions}
          <ol className="w-full sm:w-auto flex items-center gap-2 text-sm text-[#6c757d]">
            <li>
              <Link href="/admin" className="text-[#007bff] hover:underline">Admin</Link>
            </li>
            <li aria-hidden>/</li>
            <li>{title}</li>
          </ol>
        </div>

        <main className="flex-1 px-4 sm:px-6 pb-6">{children}</main>

        <footer className="bg-white border-t border-[#dee2e6] px-4 sm:px-6 py-3 text-sm text-[#869099] flex justify-between">
          <span>
            Copyright © {new Date().getFullYear()} <span className="text-[#007bff]">worrakan.dev</span>
          </span>
          <span className="hidden sm:inline"><b>Admin</b> v1.0</span>
        </footer>
      </div>
    </div>
  );
}
