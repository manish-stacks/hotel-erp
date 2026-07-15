'use client';
// app/dashboard/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { KpiCard } from '@/components/ui';
import api, { formatCurrency } from '@/lib/api';
import { DashboardStats } from '@/types';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { BedDouble, Users, ChefHat, AlertCircle, ArrowUpRight, IndianRupee } from 'lucide-react';

export default function DashboardPage() {
  const [stats, setStats]   = useState<DashboardStats | null>(null);
  const [chart, setChart]   = useState<any[]>([]);
  const [low, setLow]       = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/stats'),
      api.get('/dashboard/revenue-chart?months=6'),
      api.get('/dashboard/low-stock'),
    ]).then(([s, c, l]) => {
      setStats(s.data.data);
      setChart(c.data.data);
      setLow(l.data.data);
    }).catch((err) => {
      const msg = err?.response?.status === 429
        ? 'Too many requests — please wait a moment and refresh.'
        : 'Could not load dashboard data. Please try again.';
      setError(msg);
    }).finally(() => setLoading(false));
  }, []);

  if (error) {
    return (
      <AppLayout>
        <div className="flex h-[60vh] items-center justify-center text-[var(--text-muted)]">
          {error}
        </div>
      </AppLayout>
    );
  }

  if (loading || !stats) {
    return (
      <AppLayout>
        <div className="flex h-[60vh] items-center justify-center text-[var(--text-muted)]">
          Loading dashboard…
        </div>
      </AppLayout>
    );
  }

  const roomPieData = [
    { name: 'Occupied',  value: stats.rooms.occupied,    color: '#b3382c' },
    { name: 'Available', value: stats.rooms.available,   color: '#0f7a52' },
    { name: 'Reserved',  value: stats.rooms.reserved,    color: '#2b5a9e' },
    { name: 'Cleaning',  value: stats.rooms.cleaning,    color: '#b8740b' },
    { name: 'Maint.',    value: stats.rooms.maintenance,  color: '#9499a8' },
  ].filter(d => d.value > 0);

  return (
    <AppLayout>
      {/* Header */}
      <div className="border-b border-[var(--border)] bg-[var(--bg-secondary)] px-10 pb-6 pt-9">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-[26px] font-semibold text-[var(--text-primary)]">Dashboard</h1>
            <p className="mt-1 text-[13px] text-[var(--text-muted)]">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
          <span className="badge badge-success pulse-dot">● Live</span>
        </div>
      </div>

      <div className="px-10 py-9">
        {/* KPI Grid */}
        <div className="mb-9 grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
          <KpiCard
            label="Occupancy Rate"
            value={`${stats.rooms.occupancy_pct}%`}
            subtext={`${stats.rooms.occupied}/${stats.rooms.total} rooms`}
            icon={<BedDouble size={20} />}
            color="var(--accent)"
          />
          <KpiCard
            label="Today's Revenue"
            value={formatCurrency(stats.revenue.today)}
            subtext={`MTD: ${formatCurrency(stats.revenue.mtd)}`}
            icon={<IndianRupee size={20} />}
            color="var(--success)"
          />
          <KpiCard
            label="In-House Guests"
            value={stats.bookings.inhouse}
            subtext={`+${stats.bookings.checkins_today ?? 0} check-ins today`}
            icon={<Users size={20} />}
            color="var(--info)"
          />
          <KpiCard
            label="Active KOTs"
            value={stats.restaurant.active_kots}
            subtext="Orders in kitchen"
            icon={<ChefHat size={20} />}
            color="var(--warning)"
          />
          <KpiCard
            label="Pending Payments"
            value={formatCurrency(stats.pending_payments)}
            subtext="Outstanding balance"
            icon={<AlertCircle size={20} />}
            color="var(--danger)"
          />
          <KpiCard
            label="Today's Check-outs"
            value={stats.bookings.checkouts_today}
            subtext="Expected departures"
            icon={<ArrowUpRight size={20} />}
            color="var(--navy)"
          />
        </div>

        {/* Charts Row */}
        <div className="mb-9 grid grid-cols-[2fr_1fr] gap-6">
          {/* Revenue Chart */}
          <div className="card p-7">
            <h3 className="font-display mb-5 text-base font-semibold text-[var(--text-primary)]">
              Revenue — Last 6 Months
            </h3>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chart}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="var(--accent)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false}
                  tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 10, fontSize: 13 }}
                  formatter={(v: any) => [formatCurrency(Number(v)), 'Revenue']}
                />
                <Area type="monotone" dataKey="total" stroke="var(--accent)" strokeWidth={2.5} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Room Status Pie */}
          <div className="card p-7">
            <h3 className="font-display mb-5 text-base font-semibold text-[var(--text-primary)]">
              Room Status
            </h3>
            <ResponsiveContainer width="100%" height={170}>
              <PieChart>
                <Pie data={roomPieData} cx="50%" cy="50%" innerRadius={48} outerRadius={74}
                  dataKey="value" paddingAngle={3}>
                  {roomPieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
              {roomPieData.map(d => (
                <div key={d.name} className="flex items-center gap-1.5 text-xs">
                  <div className="h-2 w-2 rounded-sm" style={{ background: d.color }} />
                  <span className="text-[var(--text-muted)]">{d.name}: {d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Low Stock Alerts */}
        {low.length > 0 && (
          <div className="card p-7">
            <div className="mb-4 flex items-center gap-2">
              <AlertCircle size={16} style={{ color: 'var(--warning)' }} />
              <h3 className="font-display text-base font-semibold" style={{ color: 'var(--warning)' }}>
                Low Stock Alerts ({low.length})
              </h3>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
              {low.slice(0, 8).map((item: any) => (
                <div
                  key={item.id}
                  className="rounded-xl border px-4 py-3"
                  style={{ background: 'var(--bg-secondary)', borderColor: 'rgba(184,116,11,0.2)' }}
                >
                  <p className="text-[13px] font-semibold text-[var(--text-primary)]">{item.name}</p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">{item.category_name}</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1 flex-1 rounded-full" style={{ background: 'var(--border)' }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, (item.current_qty / item.min_qty) * 100)}%`,
                          background: item.current_qty === 0 ? 'var(--danger)' : 'var(--warning)',
                        }}
                      />
                    </div>
                    <span className="whitespace-nowrap text-[11px] text-[var(--text-muted)]">
                      {item.current_qty}/{item.min_qty} {item.unit}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}