'use client';
// app/staff/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, StatusBadge, Modal, Field, EmptyState } from '@/components/ui';
import api from '@/lib/api';
import { UserCog, Plus, Settings2, Trash2, CalendarOff, ShieldCheck } from 'lucide-react';
import { formatDate } from '@/lib/api';

const SHIFT_COLORS: Record<string, string> = { morning: '#10b981', afternoon: '#3b82f6', evening: '#f59e0b', night: '#6366f1' };

const emptyNew = {
  department_id: '', name: '', phone: '', email: '',
  shift: 'morning', date_of_joining: new Date().toISOString().slice(0, 10),
  salary: '', role_name: '', password: '',
};

export default function StaffPage() {
  const [staff, setStaff] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [tab, setTab] = useState<'directory' | 'attendance' | 'leaves'>('directory');
  const [leaves, setLeaves] = useState<any[]>([]);
  const [showLeave, setShowLeave] = useState(false);
  const [lf, setLf] = useState({ staff_id: '', leave_type: 'casual', from_date: '', to_date: '', reason: '' });
  const [loading, setLoading] = useState(true);

  const [showNew, setShowNew] = useState(false);
  const [nf, setNf] = useState({ ...emptyNew });
  const [saving, setSaving] = useState(false);

  const [manage, setManage] = useState<any | null>(null);
  const [permCatalog, setPermCatalog] = useState<any[]>([]);
  const [permStaff, setPermStaff] = useState<any | null>(null);
  const [permEnabled, setPermEnabled] = useState<Set<number>>(new Set());
  const [permCustom, setPermCustom] = useState(false);
  const [permHasLogin, setPermHasLogin] = useState(true);
  const [permBusy, setPermBusy] = useState(false);
  const [mRole, setMRole] = useState('');
  const [mShift, setMShift] = useState('');
  const [mBusy, setMBusy] = useState(false);

  function loadStaff() { api.get('/staff').then(r => setStaff(r.data.data)); }

  useEffect(() => {
    Promise.all([
      api.get('/staff'), api.get('/attendance'),
      api.get('/departments').catch(() => ({ data: { data: [] } })),
      api.get('/roles').catch(() => ({ data: { data: [] } })),
      api.get('/permissions').catch(() => ({ data: { data: [] } })),
    ]).then(([s, a, d, r, p]) => {
      setStaff(s.data.data); setAttendance(a.data.data);
      setDepartments(d.data.data); setRoles(r.data.data); setPermCatalog(p.data.data);
    }).finally(() => setLoading(false));
  }, []);

  async function markAttendance(staffId: number, status: string) {
    const today = new Date().toISOString().slice(0, 10);
    try {
      await api.post('/attendance', { staff_id: staffId, date: today, status });
      const r = await api.get('/attendance');
      setAttendance(r.data.data);
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
  }

  async function createStaff() {
    if (!nf.department_id || !nf.name.trim() || !nf.phone.trim()) { alert('Department, name and phone are required'); return; }
    setSaving(true);
    try {
      await api.post('/staff', {
        ...nf,
        department_id: parseInt(nf.department_id),
        salary: nf.salary ? parseFloat(nf.salary) : undefined,
        // email + role_name + password together create a login account
        email: nf.email || undefined, role_name: nf.role_name || undefined, password: nf.password || undefined,
      });
      setShowNew(false); setNf({ ...emptyNew }); loadStaff();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed to add staff'); }
    finally { setSaving(false); }
  }

  function openManage(s: any) { setManage(s); setMRole(s.role || ''); setMShift(s.shift || 'morning'); }

  async function openPermissions(s: any) {
    setManage(null); setPermStaff(s); setPermEnabled(new Set()); setPermCustom(false); setPermHasLogin(true);
    try {
      const r = await api.get(`/staff/${s.id}/permissions`);
      const d = r.data.data;
      setPermHasLogin(d.has_login !== false);
      setPermCustom(!!d.custom);
      setPermEnabled(new Set((d.enabled || []).map(Number)));
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); setPermStaff(null); }
  }
  function togglePerm(id: number) {
    setPermEnabled(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  async function savePermissions() {
    if (!permStaff) return;
    setPermBusy(true);
    try {
      await api.put(`/staff/${permStaff.id}/permissions`, { custom: true, permission_ids: [...permEnabled] });
      setPermStaff(null); loadStaff();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
    finally { setPermBusy(false); }
  }
  async function resetPermissions() {
    if (!permStaff) return;
    if (!confirm('Reset this staff member to their role\'s default permissions?')) return;
    setPermBusy(true);
    try {
      await api.put(`/staff/${permStaff.id}/permissions`, { custom: false });
      setPermStaff(null); loadStaff();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
    finally { setPermBusy(false); }
  }
  async function saveManage() {
    if (!manage) return;
    setMBusy(true);
    try {
      await api.put(`/staff/${manage.id}`, { role_name: mRole || undefined, shift: mShift || undefined });
      setManage(null); loadStaff();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Update failed'); }
    finally { setMBusy(false); }
  }
  async function removeStaff() {
    if (!manage) return;
    if (!confirm(`Remove ${manage.name}? Their login will be disabled.`)) return;
    setMBusy(true);
    try { await api.delete(`/staff/${manage.id}`); setManage(null); loadStaff(); }
    catch (e: any) { alert(e?.response?.data?.error?.message || 'Remove failed'); }
    finally { setMBusy(false); }
  }

  function loadLeaves() { api.get('/leaves').then(r => setLeaves(r.data.data)).catch(() => setLeaves([])); }
  useEffect(() => { if (tab === 'leaves') loadLeaves(); /* eslint-disable-next-line */ }, [tab]);

  async function requestLeave() {
    if (!lf.staff_id || !lf.from_date || !lf.to_date) { alert('Staff and dates are required'); return; }
    try {
      await api.post('/leaves', { ...lf, staff_id: parseInt(lf.staff_id) });
      setShowLeave(false); setLf({ staff_id: '', leave_type: 'casual', from_date: '', to_date: '', reason: '' }); loadLeaves();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
  }
  async function setLeaveStatus(id: number, status: string) {
    try { await api.patch(`/leaves/${id}`, { status }); loadLeaves(); }
    catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
  }

  const getStatus = (staffId: number) => attendance.find(a => a.staff_id === staffId)?.status || 'not_marked';

  return (
    <AppLayout>
      <PageHeader title="Staff Management" subtitle={`${staff.length} staff members`} icon={<UserCog size={20} />}
        actions={tab === 'leaves'
          ? <button className="btn-primary" onClick={() => setShowLeave(true)}><CalendarOff size={15} /> Request Leave</button>
          : <button className="btn-primary" onClick={() => setShowNew(true)}><Plus size={15} /> Add Staff</button>} />

      <div style={{ padding: '14px 40px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6 }}>
        {(['directory', 'attendance', 'leaves'] as const).map(t => (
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
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{s.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.employee_code}</div>
                  </div>
                  <button className="btn-ghost" style={{ padding: '5px 8px' }} onClick={() => openManage(s)} title="Manage">
                    <Settings2 size={14} />
                  </button>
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
        ) : tab === 'attendance' ? (
          <div className="card">
            <table>
              <thead><tr><th>Staff</th><th>Department</th><th>Shift</th><th>Today&apos;s Status</th><th>Mark</th></tr></thead>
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
                          {['present', 'absent', 'half_day'].map(st => (
                            <button key={st} onClick={() => markAttendance(s.id, st)} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, border: '1px solid var(--border)', cursor: 'pointer', background: status === st ? 'var(--accent)' : 'transparent', color: status === st ? 'white' : 'var(--text-muted)' }}>
                              {st.replace('_', ' ')}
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
        ) : (
          leaves.length === 0 ? <EmptyState icon="🌴" title="No leave requests" /> :
          <div className="card"><table>
            <thead><tr><th>Staff</th><th>Type</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{leaves.map((l: any) => (
              <tr key={l.id}>
                <td><div style={{ fontWeight: 500 }}>{l.staff_name}</div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{l.dept_name}</div></td>
                <td style={{ textTransform: 'capitalize' }}>{l.leave_type}</td>
                <td>{formatDate(l.from_date)}</td>
                <td>{formatDate(l.to_date)}</td>
                <td style={{ color: 'var(--text-muted)', fontSize: 12, maxWidth: 200 }}>{l.reason || '—'}</td>
                <td><StatusBadge status={l.status} /></td>
                <td>
                  {l.status === 'pending' ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => setLeaveStatus(l.id, 'approved')} style={{ fontSize: 11, padding: '3px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', background: 'rgba(15,122,82,0.15)', color: 'var(--success)', fontWeight: 600 }}>Approve</button>
                      <button onClick={() => setLeaveStatus(l.id, 'rejected')} style={{ fontSize: 11, padding: '3px 10px', borderRadius: 6, border: '1px solid var(--border)', cursor: 'pointer', background: 'transparent', color: 'var(--danger)' }}>Reject</button>
                    </div>
                  ) : <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{l.approved_by_name ? `by ${l.approved_by_name}` : '—'}</span>}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>

      {/* Request Leave Modal */}
      <Modal open={showLeave} onClose={() => setShowLeave(false)} title="Request Leave"
        footer={<><button className="btn-ghost" onClick={() => setShowLeave(false)}>Cancel</button>
          <button className="btn-primary" onClick={requestLeave}>Submit</button></>}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Field label="Staff" required>
            <select value={lf.staff_id} onChange={e => setLf(p => ({ ...p, staff_id: e.target.value }))}>
              <option value="">Select…</option>{staff.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Type">
            <select value={lf.leave_type} onChange={e => setLf(p => ({ ...p, leave_type: e.target.value }))}>
              <option value="casual">Casual</option><option value="sick">Sick</option>
              <option value="earned">Earned</option><option value="unpaid">Unpaid</option>
            </select>
          </Field>
          <Field label="From" required><input type="date" value={lf.from_date} onChange={e => setLf(p => ({ ...p, from_date: e.target.value }))} /></Field>
          <Field label="To" required><input type="date" value={lf.to_date} onChange={e => setLf(p => ({ ...p, to_date: e.target.value }))} /></Field>
          <div style={{ gridColumn: '1 / -1' }}><Field label="Reason"><input value={lf.reason} onChange={e => setLf(p => ({ ...p, reason: e.target.value }))} /></Field></div>
        </div>
      </Modal>

      {/* Add Staff Modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="Add Staff Member" width={600}
        footer={<><button className="btn-ghost" onClick={() => setShowNew(false)}>Cancel</button>
          <button className="btn-primary" onClick={createStaff} disabled={saving}>{saving ? 'Adding…' : 'Add Staff'}</button></>}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Field label="Full Name" required><input value={nf.name} onChange={e => setNf(p => ({ ...p, name: e.target.value }))} /></Field>
          <Field label="Phone" required><input value={nf.phone} onChange={e => setNf(p => ({ ...p, phone: e.target.value }))} /></Field>
          <Field label="Department" required>
            <select value={nf.department_id} onChange={e => setNf(p => ({ ...p, department_id: e.target.value }))}>
              <option value="">Select…</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Shift">
            <select value={nf.shift} onChange={e => setNf(p => ({ ...p, shift: e.target.value }))}>
              <option value="morning">Morning</option><option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option><option value="night">Night</option>
            </select>
          </Field>
          <Field label="Joining Date" required><input type="date" value={nf.date_of_joining} onChange={e => setNf(p => ({ ...p, date_of_joining: e.target.value }))} /></Field>
          <Field label="Salary (₹)"><input type="number" value={nf.salary} onChange={e => setNf(p => ({ ...p, salary: e.target.value }))} /></Field>
        </div>

        <div style={{ borderTop: '1px solid var(--border)', margin: '4px 0 16px' }} />
        <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 12 }}>
          Login access (optional) — fill all three to create a system account with a role
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
          <Field label="Email"><input type="email" value={nf.email} onChange={e => setNf(p => ({ ...p, email: e.target.value }))} /></Field>
          <Field label="Role">
            <select value={nf.role_name} onChange={e => setNf(p => ({ ...p, role_name: e.target.value }))}>
              <option value="">No login</option>
              {roles.filter(r => r.name !== 'owner').map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
            </select>
          </Field>
          <Field label="Password"><input type="text" value={nf.password} onChange={e => setNf(p => ({ ...p, password: e.target.value }))} placeholder="Temp password" /></Field>
        </div>
      </Modal>

      {/* Manage Staff Modal */}
      <Modal open={!!manage} onClose={() => setManage(null)} title={`Manage — ${manage?.name || ''}`} width={440}
        footer={<>
          <button className="btn-ghost" onClick={removeStaff} disabled={mBusy} style={{ marginRight: 'auto', color: 'var(--danger)' }}>
            <Trash2 size={14} /> Remove
          </button>
          <button className="btn-ghost" onClick={() => setManage(null)}>Cancel</button>
          <button className="btn-primary" onClick={saveManage} disabled={mBusy}>{mBusy ? 'Saving…' : 'Save'}</button>
        </>}>
        <Field label="Role" hint={manage?.role ? undefined : 'This staff member has no login account yet.'}>
          <select value={mRole} onChange={e => setMRole(e.target.value)} disabled={!manage?.role}>
            {roles.filter(r => r.name !== 'owner').map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
          </select>
        </Field>
        <Field label="Shift">
          <select value={mShift} onChange={e => setMShift(e.target.value)}>
            <option value="morning">Morning</option><option value="afternoon">Afternoon</option>
            <option value="evening">Evening</option><option value="night">Night</option>
          </select>
        </Field>
        {manage?.role && (
          <button className="btn-ghost" style={{ width: '100%', justifyContent: 'center', marginTop: 4 }} onClick={() => openPermissions(manage)}>
            <ShieldCheck size={14} /> Edit Access Permissions
          </button>
        )}
      </Modal>

      {/* Access Permissions Modal */}
      <Modal open={!!permStaff} onClose={() => setPermStaff(null)} width={560}
        title={`Access Permissions — ${permStaff?.name || ''}`}
        footer={permHasLogin ? <>
          <button className="btn-ghost" onClick={resetPermissions} disabled={permBusy} style={{ marginRight: 'auto' }}>Reset to role default</button>
          <button className="btn-ghost" onClick={() => setPermStaff(null)}>Cancel</button>
          <button className="btn-primary" onClick={savePermissions} disabled={permBusy}>{permBusy ? 'Saving…' : 'Save Permissions'}</button>
        </> : <button className="btn-primary" onClick={() => setPermStaff(null)}>Close</button>}>
        {!permHasLogin ? (
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>This staff member has no login account, so there are no permissions to manage. Assign a role first (with email + password).</p>
        ) : (
          <div>
            <p style={{ fontSize: 12, color: permCustom ? 'var(--accent-light)' : 'var(--text-muted)', marginBottom: 14 }}>
              {permCustom ? '● Using custom permissions for this staff member.' : '○ Currently inheriting from role. Any change below switches to a custom set.'}
            </p>
            {Object.entries(permCatalog.reduce((acc: any, p: any) => { (acc[p.module] || (acc[p.module] = [])).push(p); return acc; }, {})).map(([mod, list]: any) => (
              <div key={mod} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: 6 }}>{mod}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {list.map((p: any) => {
                    const on = permEnabled.has(p.id);
                    return (
                      <button key={p.id} onClick={() => togglePerm(p.id)} style={{
                        fontSize: 12, padding: '4px 12px', borderRadius: 16, cursor: 'pointer',
                        border: '1px solid', textTransform: 'capitalize',
                        background: on ? 'var(--accent)' : 'transparent',
                        borderColor: on ? 'var(--accent)' : 'var(--border)',
                        color: on ? 'white' : 'var(--text-muted)',
                      }}>{on ? '✓ ' : ''}{p.action}</button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
