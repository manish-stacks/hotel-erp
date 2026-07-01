'use client';
// app/kitchen/page.tsx
import { useEffect, useState, useCallback } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, StatusBadge } from '@/components/ui';
import api from '@/lib/api';
import { KotOrder } from '@/types';
import { ChefHat, RefreshCw, Clock, AlertTriangle } from 'lucide-react';

const COLUMNS = [
  { key: 'new',       label: 'New Orders',   color: '#818cf8' },
  { key: 'accepted',  label: 'Accepted',     color: '#3b82f6' },
  { key: 'preparing', label: 'Preparing',    color: '#f59e0b' },
  { key: 'ready',     label: 'Ready',        color: '#10b981' },
];

const NEXT_STATUS: Record<string, string> = {
  new: 'accepted', accepted: 'preparing', preparing: 'ready', ready: 'served',
};

export default function KitchenPage() {
  const [orders, setOrders] = useState<KotOrder[]>([]);
  const [stats, setStats]   = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    Promise.all([api.get('/kot/live'), api.get('/kot/stats/today')])
      .then(([o, s]) => { setOrders(o.data.data); setStats(s.data.data); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000); // auto-refresh every 30s
    return () => clearInterval(interval);
  }, [load]);

  async function advance(kotId: number, currentStatus: string) {
    const next = NEXT_STATUS[currentStatus];
    if (!next) return;
    try {
      await api.patch(`/kot/${kotId}/status`, { status: next });
      load();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Update failed'); }
  }

  async function cancel(kotId: number) {
    if (!confirm('Cancel this order?')) return;
    try { await api.patch(`/kot/${kotId}/status`, { status: 'cancelled' }); load(); }
    catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
  }

  const byStatus = (status: string) => orders.filter(o => o.status === status);

  const urgencyColor = (mins: number) =>
    mins > 30 ? '#ef4444' : mins > 20 ? '#f59e0b' : 'var(--text-muted)';

  return (
    <AppLayout>
      <PageHeader
        title="Kitchen / KOT"
        subtitle="Live kitchen display"
        icon={<ChefHat size={20} />}
        actions={
          <button className="btn-ghost" onClick={load}>
            <RefreshCw size={14} /> Refresh
          </button>
        }
      />

      {/* Stats bar */}
      {stats && (
        <div style={{
          padding: '10px 28px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)',
          display: 'flex', gap: 24,
        }}>
          {[
            { label: 'Active', value: stats.active, color: '#818cf8' },
            { label: 'Served Today', value: stats.served, color: '#10b981' },
            { label: 'Avg Prep', value: `${Math.round(stats.avg_prep_minutes || 0)} min`, color: '#f59e0b' },
            { label: "Today's Revenue", value: `₹${parseInt(stats.today_revenue || 0).toLocaleString()}`, color: 'var(--success)' },
          ].map(s => (
            <div key={s.label} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ fontSize: 20, fontWeight: 700, color: s.color }}>{s.value}</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Kanban */}
      <div style={{ padding: 24, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, height: 'calc(100vh - 200px)', overflowY: 'auto' }}>
        {COLUMNS.map(col => (
          <div key={col.key} style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {/* Column header */}
            <div style={{
              padding: '10px 14px', borderRadius: '10px 10px 0 0',
              background: `${col.color}18`, borderTop: `2px solid ${col.color}`,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: col.color }}>{col.label}</span>
              <span style={{
                background: col.color, color: 'white', borderRadius: 12,
                fontSize: 11, fontWeight: 700, padding: '1px 8px',
              }}>
                {byStatus(col.key).length}
              </span>
            </div>

            {/* Cards */}
            <div style={{
              flex: 1, overflowY: 'auto', padding: '8px 0',
              background: 'var(--bg-secondary)', borderRadius: '0 0 10px 10px',
              border: '1px solid var(--border)', borderTop: 'none',
              minHeight: 300,
            }}>
              {byStatus(col.key).length === 0 ? (
                <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)', fontSize: 13 }}>
                  No orders
                </div>
              ) : byStatus(col.key).map(order => (
                <div key={order.id} className="card" style={{
                  margin: '6px 8px', padding: 12,
                  borderLeft: `3px solid ${order.priority === 'urgent' ? '#ef4444' : order.priority === 'high' ? '#f59e0b' : col.color}`,
                }}>
                  {/* Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <span style={{ fontSize: 12, fontWeight: 700, fontFamily: 'monospace', color: 'var(--text-primary)' }}>
                        {order.kot_number}
                      </span>
                      {order.priority !== 'normal' && (
                        <AlertTriangle size={12} color={order.priority === 'urgent' ? '#ef4444' : '#f59e0b'}
                          style={{ marginLeft: 6, display: 'inline' }} />
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: urgencyColor(order.age_minutes || 0), fontSize: 11 }}>
                      <Clock size={10} />
                      {order.age_minutes || 0}m
                    </div>
                  </div>

                  {/* Table / type */}
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    {order.table_number ? `Table ${order.table_number}` : order.order_type.replace('_', ' ')}
                    {order.waiter_name && ` · ${order.waiter_name}`}
                  </div>

                  {/* Items */}
                  <div style={{ marginTop: 8, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                    {order.items?.map((item, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                        <span style={{ color: 'var(--text-primary)' }}>{item.item_name}</span>
                        <span style={{ fontWeight: 700, color: 'var(--accent-light)' }}>×{item.quantity}</span>
                      </div>
                    ))}
                    {order.notes && (
                      <div style={{ fontSize: 11, color: '#f59e0b', marginTop: 4, fontStyle: 'italic' }}>
                        📝 {order.notes}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                    {NEXT_STATUS[order.status] && (
                      <button onClick={() => advance(order.id, order.status)} style={{
                        flex: 1, background: col.color, color: 'white', border: 'none',
                        borderRadius: 6, padding: '5px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer',
                      }}>
                        → {NEXT_STATUS[order.status]}
                      </button>
                    )}
                    {order.status === 'new' && (
                      <button onClick={() => cancel(order.id)} style={{
                        background: 'rgba(239,68,68,0.15)', color: '#ef4444', border: 'none',
                        borderRadius: 6, padding: '5px 8px', fontSize: 11, cursor: 'pointer',
                      }}>✕</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}
