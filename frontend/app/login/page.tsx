'use client';
// app/login/page.tsx
import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { Crown, Eye, EyeOff, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('raj@luxstay.in');
  const [password, setPassword] = useState('Password@123');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await login(email, password);
      router.replace('/dashboard');
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Login failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[var(--bg-secondary)] p-5">
      {/* Background gradient orbs */}
      <div className="pointer-events-none fixed -left-48 -top-48 h-[600px] w-[600px] rounded-full bg-[radial-gradient(circle,rgba(184,134,11,0.07)_0%,transparent_70%)]" />
      <div className="pointer-events-none fixed -bottom-48 -right-48 h-[600px] w-[600px] rounded-full bg-[radial-gradient(circle,rgba(28,35,51,0.05)_0%,transparent_70%)]" />

      <div className="animate-fade-in relative w-full max-w-[440px]">
        {/* Card */}
        <div className="card p-9">
          <div className="mb-9 text-center">
            <div
              className="mx-auto mb-5 flex h-[68px] w-[68px] items-center justify-center rounded-2xl shadow-lg"
              style={{ background: 'var(--navy)', boxShadow: '0 10px 30px rgba(28,35,51,0.25)' }}
            >
              <Crown size={30} style={{ color: 'var(--accent-light)' }} />
            </div>
            <h1 className="font-display text-[28px] font-bold text-[var(--text-primary)]">LuxStay</h1>
            <p className="mt-2 text-sm tracking-wide text-[var(--text-muted)]">
              Sign in to your hotel management dashboard
            </p>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="mb-5">
              <label className="mb-2 block text-sm font-medium text-[var(--text-secondary)]">
                Email address
              </label>

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                autoFocus
                className="w-full rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-all placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-glow)]"
                placeholder="Enter your email"
              />
            </div>

            <div className="relative mb-6">
              <label className="mb-2 block text-sm font-medium text-[var(--text-secondary)]">
                Password
              </label>

              <input
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Enter your password"
                className="w-full rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 pr-11 text-sm text-[var(--text-primary)] outline-none transition-all placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-glow)]"
              />

              <button
                type="button"
                onClick={() => setShowPw((p) => !p)}
                className="absolute right-3 top-10 flex h-5 w-5 items-center justify-center border-none bg-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {error && (
              <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[var(--danger)]">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn-gold w-full justify-center py-3 text-[15px]"
              disabled={loading}
            >
              {loading && <Loader2 size={18} className="animate-spin" />}
              {loading ? "Signing in…" : "Sign In"}
            </button>
          </form>

          {/* Default credentials hint */}
          <div className="mt-6 rounded-lg border border-[var(--border)] bg-[var(--bg-hover)] px-4 py-3.5 text-xs">
            <p className="mb-2 font-semibold text-[var(--text-muted)]">Demo credentials:</p>
            {[
              ['Manager', 'raj@luxstay.in'],
              ['Receptionist', 'priya@luxstay.in'],
              ['Chef', 'lakshmi@luxstay.in'],
            ].map(([role, email]) => (
              <div key={email} className="mb-1 flex justify-between">
                <span className="text-[var(--text-muted)]">{role}</span>
                <button
                  className="border-none bg-none text-xs"
                  style={{ color: 'var(--accent)' }}
                  onClick={() => setEmail(email)}
                >{email}</button>
              </div>
            ))}
            <p className="mt-2 text-[var(--text-muted)]">
              All passwords: <code style={{ color: 'var(--accent)' }}>Password@123</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
