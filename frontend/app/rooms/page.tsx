'use client';
// app/rooms/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, StatusBadge, Modal, Field, EmptyState } from '@/components/ui';
import api, { formatCurrency } from '@/lib/api';
import { Room, RoomType } from '@/types';
import { BedDouble, Plus, LayoutGrid, List, Filter } from 'lucide-react';

const STATUS_FILTERS = ['all', 'available', 'occupied', 'reserved', 'cleaning', 'maintenance'];

export default function RoomsPage() {
  const [rooms, setRooms]         = useState<Room[]>([]);
  const [types, setTypes]         = useState<RoomType[]>([]);
  const [filter, setFilter]       = useState('all');
  const [viewMode, setViewMode]   = useState<'grid' | 'list'>('grid');
  const [loading, setLoading]     = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newRoom, setNewRoom]     = useState({ room_number: '', room_type_id: '', floor: '' });
  const [saving, setSaving]       = useState(false);

  function loadRooms() {
    setLoading(true);
    // const params = filter !== 'all' ? `?status=${filter}` : '';
    const params = filter !== 'all' ? `?status=${filter}&limit=100` : `?limit=100`;
    Promise.all([
      api.get(`/rooms${params}`),
      api.get('/rooms/types'),
    ]).then(([r, t]) => {
      setRooms(r.data.data);
      setTypes(t.data.data);
    }).finally(() => setLoading(false));
  }

  useEffect(() => { loadRooms(); }, [filter]);

  async function createRoom() {
    if (!newRoom.room_number || !newRoom.room_type_id || !newRoom.floor) return;
    setSaving(true);
    try {
      await api.post('/rooms', { ...newRoom, floor: parseInt(newRoom.floor), room_type_id: parseInt(newRoom.room_type_id) });
      setShowModal(false);
      setNewRoom({ room_number: '', room_type_id: '', floor: '' });
      loadRooms();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || 'Failed to create room');
    } finally { setSaving(false); }
  }

  async function updateStatus(roomId: number, status: string) {
    await api.patch(`/rooms/${roomId}/status`, { status });
    loadRooms();
  }

  const STATUS_COLORS: Record<string, string> = {
    available: '#10b981', occupied: '#ef4444', reserved: '#3b82f6',
    cleaning: '#f59e0b', maintenance: '#64748b', out_of_service: '#374151',
  };

  return (
    <AppLayout>
      <PageHeader
        title="Room Management"
        subtitle={`${rooms.length} rooms · ${rooms.filter(r => r.status === 'available').length} available`}
        icon={<BedDouble size={20} />}
        actions={
          <>
            <button className="btn-ghost" onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}>
              {viewMode === 'grid' ? <List size={15} /> : <LayoutGrid size={15} />}
              {viewMode === 'grid' ? 'List' : 'Grid'}
            </button>
            <button className="btn-primary" onClick={() => setShowModal(true)}>
              <Plus size={15} /> Add Room
            </button>
          </>
        }
      />

      {/* Filters */}
      <div style={{ padding: '14px 40px', borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)', display: 'flex', gap: 8 }}>
        {STATUS_FILTERS.map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{
            padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 500,
            border: '1px solid', cursor: 'pointer', transition: 'all 0.15s',
            background: filter === f ? 'var(--accent)' : 'transparent',
            borderColor: filter === f ? 'var(--accent)' : 'var(--border)',
            color: filter === f ? 'white' : 'var(--text-muted)',
          }}>
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div style={{ padding: 40 }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading rooms…</div>
        ) : rooms.length === 0 ? (
          <EmptyState icon="🛏️" title="No rooms found" description="Try changing the filter" />
        ) : viewMode === 'grid' ? (
          /* Grid view — grouped by floor */
          Object.entries(
            rooms.reduce((acc: Record<number, Room[]>, r) => {
              acc[r.floor] = acc[r.floor] || [];
              acc[r.floor].push(r);
              return acc;
            }, {})
          ).sort(([a], [b]) => Number(a) - Number(b)).map(([floor, floorRooms]) => (
            <div key={floor} style={{ marginBottom: 28 }}>
              <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Floor {floor}
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                {floorRooms.map(room => (
                  <div key={room.id} className="card" style={{
                    width: 160, padding: 14, cursor: 'pointer',
                    borderLeft: `3px solid ${STATUS_COLORS[room.status] || '#64748b'}`,
                    transition: 'transform 0.15s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.transform = 'translateY(-2px)')}
                  onMouseLeave={e => (e.currentTarget.style.transform = 'none')}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{room.room_number}</span>
                      <StatusBadge status={room.status} />
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{room.type_name}</p>
                    <p style={{ fontSize: 13, color: 'var(--accent-light)', marginTop: 6, fontWeight: 600 }}>
                      {formatCurrency(room.current_rate || room.base_rate)}/night
                    </p>
                    {room.current_guest && (
                      <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 6, borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                        👤 {room.current_guest.name}
                      </p>
                    )}
                    {/* Quick status change */}
                    <select
                      value={room.status}
                      onChange={e => { e.stopPropagation(); updateStatus(room.id, e.target.value); }}
                      style={{ marginTop: 8, fontSize: 11, padding: '3px 6px', borderRadius: 4 }}
                      onClick={e => e.stopPropagation()}
                    >
                      {['available','occupied','reserved','cleaning','maintenance','out_of_service'].map(s => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          ))
        ) : (
          /* List view */
          <div className="card">
            <table>
              <thead>
                <tr>
                  <th>Room</th><th>Floor</th><th>Type</th><th>Rate/Night</th>
                  <th>Status</th><th>Current Guest</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map(room => (
                  <tr key={room.id}>
                    <td><strong>{room.room_number}</strong></td>
                    <td>{room.floor}</td>
                    <td>{room.type_name}</td>
                    <td style={{ color: 'var(--accent-light)' }}>{formatCurrency(room.current_rate || room.base_rate)}</td>
                    <td><StatusBadge status={room.status} /></td>
                    <td style={{ color: 'var(--text-secondary)' }}>{room.current_guest?.name || '—'}</td>
                    <td>
                      <select value={room.status} onChange={e => updateStatus(room.id, e.target.value)}
                        style={{ fontSize: 12, padding: '3px 6px', width: 'auto' }}>
                        {['available','occupied','reserved','cleaning','maintenance','out_of_service'].map(s => (
                          <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Room Modal */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add New Room"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn-primary" onClick={createRoom} disabled={saving}>
              {saving ? 'Creating…' : 'Create Room'}
            </button>
          </>
        }
      >
        <Field label="Room Number" required>
          <input value={newRoom.room_number} onChange={e => setNewRoom(p => ({ ...p, room_number: e.target.value }))}
            placeholder="e.g. 101" />
        </Field>
        <Field label="Floor" required>
          <input type="number" value={newRoom.floor}
            onChange={e => setNewRoom(p => ({ ...p, floor: e.target.value }))} placeholder="1" min="1" />
        </Field>
        <Field label="Room Type" required>
          <select value={newRoom.room_type_id}
            onChange={e => setNewRoom(p => ({ ...p, room_type_id: e.target.value }))}>
            <option value="">Select type…</option>
            {types.map(t => (
              <option key={t.id} value={t.id}>{t.name} — {formatCurrency(t.base_rate)}/night</option>
            ))}
          </select>
        </Field>
      </Modal>
    </AppLayout>
  );
}
