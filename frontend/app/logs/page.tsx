'use client';
// app/logs/page.tsx — system logs: WhatsApp, audit trail, night audit
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, StatusBadge, EmptyState } from '@/components/ui';
import api, { formatCurrency, formatDate, formatDateTime } from '@/lib/api';
import { ScrollText } from 'lucide-react';

type Tab = 'whatsapp' | 'audit' | 'night';

export default function LogsPage() {
  const [tab, setTab] = useState<Tab>('audit');
  const [wa, setWa] = useState<any[]>([]);
  const [audit, setAudit] = useState<any[]>([]);
  const [night, setNight] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const url = tab === 'whatsapp' ? '/whatsapp/logs' : tab === 'audit' ? '/audit-logs?limit=100' : '/night-audit';
    api.get(url)
      .then(r => { const d = r.data.data; if (tab === 'whatsapp') setWa(d); else if (tab === 'audit') setAudit(d); else setNight(d); })
      .catch(() => { if (tab === 'whatsapp') setWa([]); else if (tab === 'audit') setAudit([]); else setNight([]); })
      .finally(() => setLoading(false));
  }, [tab]);

  const TABS: [Tab, string][] = [['whatsapp', 'WhatsApp'], ['audit', 'Audit Trail'], ['night', 'Night Audit']];

  return (
    <AppLayout>
      <PageHeader title="System Logs" subtitle="Communications, audit trail & night audit" icon={<ScrollText size={20} />} />

      {/* <div style={{ padding: '14px 40px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6 }}>
        {TABS.map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} style={pill(tab === t)}>{label}</button>
        ))}
      </div> */}

      <div style={{ padding: 40 }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading…</div> :

        tab === 'whatsapp' ? (
          wa.length === 0 ? <EmptyState icon="💬" title="No WhatsApp messages logged" /> :
          <div className="card"><table>
            <thead><tr><th>Time</th><th>Phone</th><th>Type</th><th>Message</th><th>Status</th></tr></thead>
            <tbody>{wa.map(m => (
              <tr key={m.id}>
                <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDateTime(m.created_at)}</td>
                <td style={{ fontFamily: 'monospace' }}>{m.phone}</td>
                <td style={{ textTransform: 'capitalize' }}>{String(m.message_type).replace(/_/g, ' ')}</td>
                <td style={{ maxWidth: 320, color: 'var(--text-secondary)', fontSize: 12 }}>{m.message_body || '—'}</td>
                <td><StatusBadge status={m.status} /></td>
              </tr>
            ))}</tbody>
          </table></div>

        ) : tab === 'audit' ? (
          audit.length === 0 ? <EmptyState icon="🛡️" title="No audit records" /> :
          <div className="card"><table>
            <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Module</th><th>Entity</th><th>IP</th></tr></thead>
            <tbody>{audit.map(a => (
              <tr key={a.id}>
                <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDateTime(a.created_at)}</td>
                <td>{a.user_name || '—'}</td>
                <td style={{ fontWeight: 500 }}>{a.action}</td>
                <td style={{ textTransform: 'capitalize' }}>{a.module}</td>
                <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{a.entity_type ? `${a.entity_type}#${a.entity_id ?? ''}` : '—'}</td>
                <td style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-muted)' }}>{a.ip_address || '—'}</td>
              </tr>
            ))}</tbody>
          </table></div>

        ) : (
          night.length === 0 ? <EmptyState icon="🌙" title="No night-audit runs yet" description="The night-audit cron generates these at midnight." /> :
          <div className="card"><table>
            <thead><tr><th>Date</th><th>Room</th><th>F&amp;B</th><th>Laundry</th><th>Revenue</th><th>Expenses</th><th>Occupancy</th><th>In / Out</th></tr></thead>
            <tbody>{night.map(n => (
              <tr key={n.id}>
                <td style={{ fontWeight: 500 }}>{formatDate(n.audit_date)}</td>
                <td>{formatCurrency(Number(n.room_revenue))}</td>
                <td>{formatCurrency(Number(n.fnb_revenue))}</td>
                <td>{formatCurrency(Number(n.laundry_revenue))}</td>
                <td style={{ fontWeight: 600, color: 'var(--success)' }}>{formatCurrency(Number(n.total_revenue))}</td>
                <td style={{ color: 'var(--danger)' }}>{formatCurrency(Number(n.total_expenses))}</td>
                <td>{Number(n.occupancy_pct).toFixed(0)}%</td>
                <td style={{ color: 'var(--text-muted)' }}>{n.checkins_count} / {n.checkouts_count}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </AppLayout>
  );
}

function pill(active: boolean): CSSProperties {
  return { padding: '6px 16px', borderRadius: 20, fontSize: 13, border: '1px solid', cursor: 'pointer',
    background: active ? 'var(--accent)' : 'transparent', borderColor: active ? 'var(--accent)' : 'var(--border)', color: active ? 'white' : 'var(--text-muted)' };
}
