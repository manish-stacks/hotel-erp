'use client';
// app/reports/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/ui';
import api, { formatCurrency } from '@/lib/api';
import { BarChart3, TrendingUp, Percent } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

export default function ReportsPage() {
  const [tab, setTab]     = useState<'pnl' | 'revenue' | 'food'>('pnl');
  const [data, setData]   = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = today.slice(0, 7) + '-01';
  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo]     = useState(today);

  function load() {
    setLoading(true);
    const endpoint = tab === 'pnl' ? `/reports/pnl?from=${from}&to=${to}` :
                     tab === 'revenue' ? `/reports/revenue?from=${from}&to=${to}&group_by=day` :
                     `/reports/food-sales?from=${from}&to=${to}`;
    api.get(endpoint).then(r => setData(r.data.data)).finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, [tab, from, to]);

  return (
    <AppLayout>
      <PageHeader title="Reports & Analytics" subtitle="Financial and operational reports" icon={<BarChart3 size={20} />} />
      <div style={{ padding: '14px 40px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['pnl', 'revenue', 'food'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ padding: '5px 16px', borderRadius: 20, fontSize: 12, border: '1px solid', cursor: 'pointer', background: tab === t ? 'var(--accent)' : 'transparent', borderColor: tab === t ? 'var(--accent)' : 'var(--border)', color: tab === t ? 'white' : 'var(--text-muted)' }}>
              {t === 'pnl' ? 'P&L' : t === 'revenue' ? 'Revenue' : 'Food Sales'}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginLeft: 'auto' }}>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>From:</span>
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} style={{ width: 140 }} />
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>To:</span>
          <input type="date" value={to} onChange={e => setTo(e.target.value)} style={{ width: 140 }} />
        </div>
      </div>
      <div style={{ padding: 40 }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading…</div> :
        !data ? null :
        tab === 'pnl' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px,1fr))', gap: 20 }}>
            {[
              { label: 'Total Revenue', value: formatCurrency(data.revenue), color: 'var(--success)', icon: '📈' },
              { label: 'Total Expenses', value: formatCurrency(data.expense), color: 'var(--danger)', icon: '📉' },
              { label: 'Net Profit', value: formatCurrency(data.net_profit), color: data.net_profit >= 0 ? 'var(--success)' : 'var(--danger)', icon: '💰' },
              { label: 'Profit Margin', value: `${data.margin_pct}%`, color: 'var(--accent-light)', icon: '📊' },
            ].map(card => (
              <div key={card.label} className="card" style={{ padding: 24 }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>{card.icon}</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: card.color }}>{card.value}</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{card.label}</div>
              </div>
            ))}
          </div>
        ) : tab === 'revenue' ? (
          <div className="card" style={{ padding: 24 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 20, color: 'var(--text-secondary)' }}>Daily Revenue</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data}>
                <XAxis dataKey="period" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }} formatter={(v: any) => [formatCurrency(Number(v)), 'Revenue']} />
                <Bar dataKey="total" fill="var(--accent)" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="card">
            <table>
              <thead><tr><th>Item</th><th>Category</th><th>Qty Sold</th><th>Revenue</th></tr></thead>
              <tbody>
                {data.map((item: any) => (
                  <tr key={item.item_name}>
                    <td style={{ fontWeight: 500 }}>{item.item_name}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{item.category}</td>
                    <td style={{ textAlign: 'center', fontWeight: 600 }}>{item.total_qty}</td>
                    <td style={{ color: 'var(--accent-light)', fontWeight: 600 }}>{formatCurrency(item.total_revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
