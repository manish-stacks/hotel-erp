'use client';
// app/settings/page.tsx
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { Settings, Hotel, User, ShieldCheck } from 'lucide-react';

export default function SettingsPage() {
  const { user } = useAuth();

  return (
    <AppLayout>
      <PageHeader title="Settings" subtitle="Hotel configuration and preferences" icon={<Settings size={20} />} />
      <div style={{ padding: 40, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px,1fr))', gap: 20 }}>

        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <Hotel size={18} color="var(--accent-light)" />
            <h3 style={{ fontSize: 14, fontWeight: 600 }}>Hotel Profile</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {[
              ['Hotel Name', process.env.NEXT_PUBLIC_HOTEL_NAME || 'LuxStay Hotels & Resorts'],
              ['API URL', process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'],
            ].map(([label, val]) => (
              <div key={label}>
                <label>{label}</label>
                <input readOnly value={val} style={{ opacity: 0.7 }} />
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <User size={18} color="var(--accent-light)" />
            <h3 style={{ fontSize: 14, fontWeight: 600 }}>My Account</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Name</div>
              <div style={{ fontWeight: 500 }}>{user?.name}</div>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Email</div>
              <div style={{ fontWeight: 500 }}>{user?.email}</div>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Role</div>
              <div style={{ fontWeight: 600, textTransform: 'capitalize', color: 'var(--accent-light)' }}>{user?.role}</div>
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <ShieldCheck size={18} color="var(--accent-light)" />
            <h3 style={{ fontSize: 14, fontWeight: 600 }}>Permissions</h3>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {user?.permissions?.map(p => (
              <span key={`${p.module}:${p.action}`} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, background: 'var(--bg-secondary)', border: '1px solid var(--border)', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                {p.module}:{p.action}
              </span>
            ))}
          </div>
        </div>

      </div>
    </AppLayout>
  );
}
