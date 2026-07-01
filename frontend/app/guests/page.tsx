'use client';
// app/guests/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, StatusBadge, Modal, Field, EmptyState } from '@/components/ui';
import api, { formatDate } from '@/lib/api';
import { Guest } from '@/types';
import { Users, Plus, Search, Star } from 'lucide-react';

export default function GuestsPage() {
  const [guests, setGuests]   = useState<Guest[]>([]);
  const [search, setSearch]   = useState('');
  const [tier, setTier]       = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Guest | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', nationality: 'Indian', id_type: 'aadhaar', id_number: '' });
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    const p = new URLSearchParams({ limit: '100' });
    if (search) p.set('search', search);
    if (tier) p.set('tier', tier);
    api.get(`/guests?${p}`).then(r => setGuests(r.data.data)).finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, [search, tier]);

  async function create() {
    setSaving(true);
    try {
      await api.post('/guests', form);
      setShowNew(false);
      load();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
    finally { setSaving(false); }
  }

  const TIER_COLORS: Record<string, string> = { regular: '#94a3b8', vip: '#f59e0b', platinum: '#818cf8' };

  return (
    <AppLayout>
      <PageHeader title="Guests" subtitle={`${guests.length} total guests`} icon={<Users size={20} />}
        actions={<button className="btn-primary" onClick={() => setShowNew(true)}><Plus size={15} /> Add Guest</button>} />

      <div style={{ padding: '14px 40px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', gap: 12 }}>
        <div style={{ position: 'relative', flex: 1, maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, phone, email…" style={{ paddingLeft: 32 }} />
        </div>
        <select value={tier} onChange={e => setTier(e.target.value)} style={{ width: 140 }}>
          <option value="">All tiers</option>
          <option value="regular">Regular</option>
          <option value="vip">VIP</option>
          <option value="platinum">Platinum</option>
        </select>
      </div>

      <div style={{ padding: 40 }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading…</div> :
        guests.length === 0 ? <EmptyState icon="👥" title="No guests found" /> : (
          <div className="card">
            <table>
              <thead><tr><th>Name</th><th>Phone</th><th>Nationality</th><th>ID</th><th>Tier</th><th>Bookings</th><th>Total Spent</th></tr></thead>
              <tbody>
                {guests.map(g => (
                  <tr key={g.id} style={{ cursor: 'pointer' }} onClick={() => setSelected(g)}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: `${TIER_COLORS[g.tier]}22`, border: `1px solid ${TIER_COLORS[g.tier]}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: TIER_COLORS[g.tier], flexShrink: 0 }}>
                          {g.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 500 }}>{g.name}</div>
                          {g.email && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{g.email}</div>}
                        </div>
                      </div>
                    </td>
                    <td>{g.phone}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{g.nationality || '—'}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{g.id_type ? `${g.id_type}: ${g.id_number}` : '—'}</td>
                    <td>
                      <span style={{ color: TIER_COLORS[g.tier], fontWeight: 600, fontSize: 12 }}>
                        {g.tier === 'platinum' ? '💎' : g.tier === 'vip' ? '⭐' : ''} {g.tier.toUpperCase()}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>{g.total_bookings || 0}</td>
                    <td style={{ color: 'var(--accent-light)', fontWeight: 600 }}>₹{(g.total_spent || 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Guest Modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="Add New Guest"
        footer={<><button className="btn-ghost" onClick={() => setShowNew(false)}>Cancel</button><button className="btn-primary" onClick={create} disabled={saving}>{saving ? 'Saving…' : 'Add Guest'}</button></>}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Field label="Full Name" required><input value={form.name} onChange={e => setForm(p => ({...p, name: e.target.value}))} /></Field>
          <Field label="Phone" required><input value={form.phone} onChange={e => setForm(p => ({...p, phone: e.target.value}))} /></Field>
          <Field label="Email"><input type="email" value={form.email} onChange={e => setForm(p => ({...p, email: e.target.value}))} /></Field>
          <Field label="Nationality"><input value={form.nationality} onChange={e => setForm(p => ({...p, nationality: e.target.value}))} /></Field>
          <Field label="ID Type">
            <select value={form.id_type} onChange={e => setForm(p => ({...p, id_type: e.target.value}))}>
              <option value="aadhaar">Aadhaar</option><option value="passport">Passport</option>
              <option value="driving_license">Driving License</option><option value="pan">PAN</option><option value="voter_id">Voter ID</option>
            </select>
          </Field>
          <Field label="ID Number"><input value={form.id_number} onChange={e => setForm(p => ({...p, id_number: e.target.value}))} /></Field>
        </div>
      </Modal>
    </AppLayout>
  );
}
