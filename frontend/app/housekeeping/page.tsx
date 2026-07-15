'use client';
// app/housekeeping/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, StatusBadge, Modal, Field, EmptyState } from '@/components/ui';
import api from '@/lib/api';
import { Shirt, RefreshCw, Plus } from 'lucide-react';

export default function HousekeepingPage() {
  const [tasks, setTasks]     = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [rooms, setRooms]     = useState<any[]>([]);
  const [staff, setStaff]     = useState<any[]>([]);
  const [form, setForm]       = useState({ room_id: '', assigned_to: '', task_type: 'daily_clean', priority: 'normal', scheduled_for: new Date().toISOString().slice(0,10) });
  const [saving, setSaving]   = useState(false);

  function load() {
    setLoading(true);
    api.get('/housekeeping').then(r => setTasks(r.data.data)).finally(() => setLoading(false));
  }
  useEffect(() => {
    load();
    api.get('/rooms?limit=100').then(r => setRooms(r.data.data));
    api.get('/staff/assignable').then(r => setStaff(r.data.data));
  }, []);

  async function updateStatus(id: number, status: string) {
    try { await api.patch(`/housekeeping/${id}`, { status }); load(); }
    catch(e:any) { alert(e?.response?.data?.error?.message || 'Failed'); }
  }

  async function createTask() {
    setSaving(true);
    try { await api.post('/housekeeping', { ...form, room_id: parseInt(form.room_id), assigned_to: form.assigned_to ? parseInt(form.assigned_to) : undefined }); setShowNew(false); load(); }
    catch(e:any) { alert(e?.response?.data?.error?.message || 'Failed'); }
    finally { setSaving(false); }
  }

  const PRIORITY_COLORS: Record<string, string> = { low: '#64748b', normal: '#94a3b8', high: '#f59e0b', urgent: '#ef4444' };

  return (
    <AppLayout>
      <PageHeader title="Housekeeping" subtitle="Today's cleaning schedule" icon={<Shirt size={20} />}
        actions={<><button className="btn-ghost" onClick={load}><RefreshCw size={14} /></button><button className="btn-primary" onClick={() => setShowNew(true)}><Plus size={15} /> New Task</button></>} />
      <div style={{ padding: 40 }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading…</div> :
        tasks.length === 0 ? <EmptyState icon="🧹" title="No tasks for today" /> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px,1fr))', gap: 14 }}>
            {tasks.map((t: any) => (
              <div key={t.id} className="card" style={{ padding: 14, borderLeft: `3px solid ${PRIORITY_COLORS[t.priority] || '#94a3b8'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: 15 }}>Room {t.room_number}</span>
                  <StatusBadge status={t.status} />
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                  {t.task_type.replace(/_/g, ' ')} · {t.room_type}
                </div>
                {t.assigned_to_name && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>👤 {t.assigned_to_name}</div>}
                {t.notes && <div style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', marginBottom: 8 }}>{t.notes}</div>}
                {t.status !== 'completed' && t.status !== 'skipped' && (
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    {t.status === 'pending' && <button onClick={() => updateStatus(t.id, 'in_progress')} style={{ flex: 1, background: 'rgba(59,130,246,0.15)', color: '#3b82f6', border: 'none', borderRadius: 6, padding: '5px 0', fontSize: 12, cursor: 'pointer' }}>Start</button>}
                    {t.status === 'in_progress' && <button onClick={() => updateStatus(t.id, 'completed')} style={{ flex: 1, background: 'rgba(16,185,129,0.15)', color: '#10b981', border: 'none', borderRadius: 6, padding: '5px 0', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>✓ Complete</button>}
                    <button onClick={() => updateStatus(t.id, 'skipped')} style={{ background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border)', borderRadius: 6, padding: '5px 10px', fontSize: 12, cursor: 'pointer' }}>Skip</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <Modal open={showNew} onClose={() => setShowNew(false)} title="Create Housekeeping Task"
        footer={<><button className="btn-ghost" onClick={() => setShowNew(false)}>Cancel</button><button className="btn-primary" onClick={createTask} disabled={saving}>{saving ? 'Creating…' : 'Create'}</button></>}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Field label="Room" required><select value={form.room_id} onChange={e => setForm(p => ({...p, room_id: e.target.value}))}><option value="">Select room…</option>{rooms.map(r => <option key={r.id} value={r.id}>{r.room_number} — {r.type_name}</option>)}</select></Field>
          <Field label="Assign To"><select value={form.assigned_to} onChange={e => setForm(p => ({...p, assigned_to: e.target.value}))}><option value="">Unassigned</option>{staff.map(s => <option key={s.id} value={s.user_id || s.id}>{s.name}</option>)}</select></Field>
          <Field label="Task Type"><select value={form.task_type} onChange={e => setForm(p => ({...p, task_type: e.target.value}))}><option value="daily_clean">Daily Clean</option><option value="checkout_clean">Checkout Clean</option><option value="deep_clean">Deep Clean</option><option value="turndown">Turndown</option><option value="inspection">Inspection</option></select></Field>
          <Field label="Priority"><select value={form.priority} onChange={e => setForm(p => ({...p, priority: e.target.value}))}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></Field>
          <Field label="Scheduled For"><input type="date" value={form.scheduled_for} onChange={e => setForm(p => ({...p, scheduled_for: e.target.value}))} /></Field>
        </div>
      </Modal>
    </AppLayout>
  );
}
