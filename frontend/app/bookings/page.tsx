'use client';
// app/bookings/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, StatusBadge, Modal, Field, EmptyState } from '@/components/ui';
import api, { formatDate, formatCurrency } from '@/lib/api';
import { Booking, Guest, Room } from '@/types';
import { CalendarCheck, Plus, Search, ArrowDownCircle, ArrowUpCircle, X } from 'lucide-react';

const STATUS_TABS = ['all', 'pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled'];

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filter, setFilter]     = useState('all');
  const [search, setSearch]     = useState('');
  const [loading, setLoading]   = useState(true);
  const [showNew, setShowNew]   = useState(false);
  const [guests, setGuests]     = useState<Guest[]>([]);
  const [rooms, setRooms]       = useState<Room[]>([]);
  const [form, setForm]         = useState({
    guest_id: '', room_id: '', booking_type: 'walkin',
    checkin_date: '', checkout_date: '', adults: '1', children: '0',
    advance_paid: '0', special_requests: '',
  });
  const [saving, setSaving]     = useState(false);

  function loadBookings() {
    setLoading(true);
    const params = new URLSearchParams({ limit: '50' });
    if (filter !== 'all') params.set('status', filter);
    api.get(`/bookings?${params}`).then(r => setBookings(r.data.data)).finally(() => setLoading(false));
  }

  useEffect(() => { loadBookings(); }, [filter]);

  function openNew() {
    Promise.all([
      api.get('/guests?limit=200'),
      api.get('/rooms?status=available&limit=100'),
    ]).then(([g, r]) => { setGuests(g.data.data); setRooms(r.data.data); });
    setShowNew(true);
  }

  async function createBooking() {
    setSaving(true);
    try {
      await api.post('/bookings', {
        ...form,
        guest_id: parseInt(form.guest_id), room_id: parseInt(form.room_id),
        adults: parseInt(form.adults), children: parseInt(form.children),
        advance_paid: parseFloat(form.advance_paid),
      });
      setShowNew(false);
      loadBookings();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || 'Failed to create booking');
    } finally { setSaving(false); }
  }

  async function checkIn(id: number) {
    if (!confirm('Confirm check-in for this booking?')) return;
    try { await api.post(`/bookings/${id}/checkin`); loadBookings(); }
    catch (e: any) { alert(e?.response?.data?.error?.message || 'Check-in failed'); }
  }

  async function checkOut(id: number) {
    if (!confirm('Confirm check-out? This will generate the final invoice.')) return;
    try { await api.post(`/bookings/${id}/checkout`); loadBookings(); }
    catch (e: any) { alert(e?.response?.data?.error?.message || 'Check-out failed'); }
  }

  const filtered = bookings.filter(b =>
    b.guest_name.toLowerCase().includes(search.toLowerCase()) ||
    b.booking_ref.toLowerCase().includes(search.toLowerCase()) ||
    b.room_number.includes(search)
  );

  const f = form;
  const setF = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  return (
    <AppLayout>
      <PageHeader
        title="Reservations"
        subtitle="Manage all hotel bookings"
        icon={<CalendarCheck size={20} />}
        actions={
          <button className="btn-primary" onClick={openNew}>
            <Plus size={15} /> New Booking
          </button>
        }
      />

      {/* Tabs + Search */}
      <div style={{ padding: '14px 40px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {STATUS_TABS.map(s => (
            <button key={s} onClick={() => setFilter(s)} style={{
              padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 500,
              border: '1px solid', cursor: 'pointer',
              background: filter === s ? 'var(--accent)' : 'transparent',
              borderColor: filter === s ? 'var(--accent)' : 'var(--border)',
              color: filter === s ? 'white' : 'var(--text-muted)',
            }}>
              {s.charAt(0).toUpperCase() + s.slice(1).replace('_', ' ')}
            </button>
          ))}
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search guest, ref, room…"
            style={{ paddingLeft: 32 }} />
        </div>
      </div>

      <div style={{ padding: 40 }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading bookings…</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon="📋" title="No bookings found" />
        ) : (
          <div className="card">
            <table>
              <thead>
                <tr>
                  <th>Ref</th><th>Guest</th><th>Room</th>
                  <th>Check-in</th><th>Check-out</th><th>Nights</th>
                  <th>Amount</th><th>Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(b => (
                  <tr key={b.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontFamily: 'monospace', color: 'var(--accent-light)' }}>{b.booking_ref}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{b.booking_type}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{b.guest_name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{b.guest_phone}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{b.room_number}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{b.room_type}</div>
                    </td>
                    <td>{formatDate(b.checkin_date)}</td>
                    <td>{formatDate(b.checkout_date)}</td>
                    <td style={{ textAlign: 'center' }}>{b.nights}</td>
                    <td style={{ color: 'var(--accent-light)', fontWeight: 600 }}>
                      {formatCurrency(b.total_room_amount)}
                    </td>
                    <td><StatusBadge status={b.status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {b.status === 'confirmed' && (
                          <button onClick={() => checkIn(b.id)} style={{
                            background: 'rgba(59,130,246,0.15)', color: '#3b82f6', border: 'none',
                            borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: 4,
                          }}>
                            <ArrowDownCircle size={12} /> Check-In
                          </button>
                        )}
                        {b.status === 'checked_in' && (
                          <button onClick={() => checkOut(b.id)} style={{
                            background: 'rgba(16,185,129,0.15)', color: '#10b981', border: 'none',
                            borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: 4,
                          }}>
                            <ArrowUpCircle size={12} /> Check-Out
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Booking Modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="New Reservation" width={620}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setShowNew(false)}>Cancel</button>
            <button className="btn-primary" onClick={createBooking} disabled={saving}>
              {saving ? 'Creating…' : 'Create Booking'}
            </button>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Field label="Guest" required>
            <select value={f.guest_id} onChange={e => setF('guest_id', e.target.value)}>
              <option value="">Select guest…</option>
              {guests.map(g => <option key={g.id} value={g.id}>{g.name} — {g.phone}</option>)}
            </select>
          </Field>
          <Field label="Room" required>
            <select value={f.room_id} onChange={e => setF('room_id', e.target.value)}>
              <option value="">Select available room…</option>
              {rooms.map(r => <option key={r.id} value={r.id}>{r.room_number} — {r.type_name} (₹{r.base_rate}/night)</option>)}
            </select>
          </Field>
          <Field label="Check-in Date" required>
            <input type="date" value={f.checkin_date} onChange={e => setF('checkin_date', e.target.value)}
              min={new Date().toISOString().slice(0,10)} />
          </Field>
          <Field label="Check-out Date" required>
            <input type="date" value={f.checkout_date} onChange={e => setF('checkout_date', e.target.value)}
              min={f.checkin_date || new Date().toISOString().slice(0,10)} />
          </Field>
          <Field label="Adults">
            <input type="number" value={f.adults} min="1" max="6" onChange={e => setF('adults', e.target.value)} />
          </Field>
          <Field label="Children">
            <input type="number" value={f.children} min="0" max="4" onChange={e => setF('children', e.target.value)} />
          </Field>
          <Field label="Booking Type">
            <select value={f.booking_type} onChange={e => setF('booking_type', e.target.value)}>
              <option value="walkin">Walk-in</option>
              <option value="advance">Advance</option>
              <option value="online">Online</option>
              <option value="group">Group</option>
            </select>
          </Field>
          <Field label="Advance Paid (₹)">
            <input type="number" value={f.advance_paid} min="0" onChange={e => setF('advance_paid', e.target.value)} />
          </Field>
        </div>
        <Field label="Special Requests">
          <textarea value={f.special_requests} onChange={e => setF('special_requests', e.target.value)}
            rows={2} placeholder="Any special requests or notes…" />
        </Field>
      </Modal>
    </AppLayout>
  );
}
