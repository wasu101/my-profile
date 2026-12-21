'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getCurrentUser, fetchUserAttributes, signOut } from 'aws-amplify/auth';

/** Guards admin pages: redirects to the login page when nobody is signed in. */
export default function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [email, setEmail] = useState<string | null>(null);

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

  if (!email) {
    return (
      <div className="min-h-screen flex items-center justify-center font-mono-brut">
        <span className="bg-white brut-border-2 brut-shadow-sm px-4 py-2">checking session ...</span>
      </div>
    );
  }

  const nav = [
    { href: '/admin', label: 'ผลงาน' },
    { href: '/admin/password', label: 'เปลี่ยนรหัสผ่าน' },
  ];

  return (
    <div className="min-h-screen pb-16">
      <header className="bg-brut-ink text-brut-cream border-b-[4px] border-brut-ink">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <span className="font-mono-brut font-bold text-brut-yellow">~/admin</span>
          <nav className="flex gap-2">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1 text-sm font-bold brut-border-2 ${
                  pathname === item.href ? 'bg-brut-yellow text-brut-ink' : 'bg-transparent text-brut-cream border-brut-cream/40'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="font-mono-brut text-brut-cream/70 hidden sm:inline">{email}</span>
            <Link href="/" className="underline">ดูเว็บไซต์</Link>
            <button
              onClick={async () => {
                await signOut();
                router.replace('/admin/login');
              }}
              className="bg-brut-pink text-brut-ink font-bold px-3 py-1 brut-border-2"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-8">{children}</main>
    </div>
  );
}
