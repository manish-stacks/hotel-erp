'use client';
// app/staff/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, StatusBadge, EmptyState } from '@/components/ui';
import api from '@/lib/api';
import { UserCog } from 'lucide-react';

const SHIFT_COLORS: Record<string, string> = { morning: '#10b981', afternoon: '#3b82f6', evening: '#f59e0b', night: '#6366f1' };

export default function StaffPage() {
  const [staff, setStaff] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [tab, setTab] = useState<'directory' | 'attendance'>('directory');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/staff'), api.get('/attendance')])
      .then(([s, a]) => { setStaff(s.data.data); setAttendance(a.data.data); })
      .finally(() => setLoading(false));
  }, []);

  async function markAttendance(staffId: number, status: string) {
    const today = new Date().toISOString().slice(0,10);
    try {
      await api.post('/attendance', { staff_id: staffId, date: today, status });
      const r = await api.get('/attendance');
      setAttendance(r.data.data);
    } catch(e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
  }

  const getStatus = (staffId: number) => attendance.find(a => a.staff_id === staffId)?.status || 'not_marked';

  return (
    <AppLayout>
      <PageHeader title="Staff Management" subtitle={`${staff.length} staff members`} icon={<UserCog size={20} />} />
      <div style={{ padding: '14px 40px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6 }}>
        {(['directory', 'attendance'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '5px 16px', borderRadius: 20, fontSize: 13, border: '1px solid', cursor: 'pointer', background: tab === t ? 'var(--accent)' : 'transparent', borderColor: tab === t ? 'var(--accent)' : 'var(--border)', color: tab === t ? 'white' : 'var(--text-muted)' }}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      <div style={{ padding: 40 }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading…</div> :
        staff.length === 0 ? <EmptyState icon="👥" title="No staff found" /> :
        tab === 'directory' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px,1fr))', gap: 16 }}>
            {staff.map((s: any) => (
              <div key={s.id} className="card" style={{ padding: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                  <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--accent-glow)', border: '1px solid var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 700, color: 'var(--accent-light)' }}>
                    {s.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{s.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.employee_code}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 12, background: 'rgba(99,102,241,0.15)', color: 'var(--accent-light)' }}>{s.dept_name}</span>
                  {s.role && <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 12, background: 'rgba(59,130,246,0.15)', color: '#3b82f6' }}>{s.role}</span>}
                  <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 12, background: `${SHIFT_COLORS[s.shift] || '#10b981'}22`, color: SHIFT_COLORS[s.shift] || '#10b981' }}>{s.shift}</span>
                </div>
                <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)' }}>{s.phone}</div>
                <div style={{ marginTop: 4, fontSize: 12, display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Today:</span>
                  <StatusBadge status={s.today_status || 'not_marked'} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card">
            <table>
              <thead><tr><th>Staff</th><th>Department</th><th>Shift</th><th>Today's Status</th><th>Mark</th></tr></thead>
              <tbody>
                {staff.map((s: any) => {
                  const status = getStatus(s.id);
                  return (
                    <tr key={s.id}>
                      <td><div style={{ fontWeight: 500 }}>{s.name}</div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.employee_code}</div></td>
                      <td style={{ color: 'var(--text-secondary)' }}>{s.dept_name}</td>
                      <td><span style={{ fontSize: 12, color: SHIFT_COLORS[s.shift] }}>{s.shift}</span></td>
                      <td><StatusBadge status={status} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {['present','absent','half_day'].map(st => (
                            <button key={st} onClick={() => markAttendance(s.id, st)} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, border: '1px solid var(--border)', cursor: 'pointer', background: status === st ? 'var(--accent)' : 'transparent', color: status === st ? 'white' : 'var(--text-muted)' }}>
                              {st.replace('_',' ')}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
