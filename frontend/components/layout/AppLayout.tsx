'use client';
// components/layout/AppLayout.tsx
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Crown } from 'lucide-react';
import Sidebar from './Sidebar';
import { useAuth } from '@/lib/auth';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user && pathname !== '/login') {
      router.replace('/login');
    }
  }, [user, loading, pathname, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--bg-primary)]">
        <div
          className="pulse-dot flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{ background: 'var(--navy)' }}
        >
          <Crown size={26} style={{ color: 'var(--accent-light)' }} />
        </div>
        <div className="text-sm text-[var(--text-muted)]">Loading LuxStay ERP…</div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-64 min-h-screen min-w-0 flex-1 overflow-x-hidden bg-[var(--bg-primary)]">
        {children}
      </main>
    </div>
  );
}
