"use client";
// app/reports/page.tsx
import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/ui";
import api, { formatCurrency } from "@/lib/api";
import { BarChart3 } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

type Tab = "pnl" | "revenue" | "food";

export default function ReportsPage() {
  const [tab, setTab] = useState<Tab>("pnl");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = today.slice(0, 7) + "-01";
  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo] = useState(today);

  function load() {
    setLoading(true);
    setData(null); // clear stale/mismatched-shape data before switching tabs
    const endpoint =
      tab === "pnl"
        ? `/reports/pnl?from=${from}&to=${to}`
        : tab === "revenue"
          ? `/reports/revenue?from=${from}&to=${to}&group_by=day`
          : `/reports/food-sales?from=${from}&to=${to}`;

    api
      .get(endpoint)
      .then((r) => setData(r.data.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, from, to]);

  const TABS: [Tab, string][] = [
    ["pnl", "P&L"],
    ["revenue", "Revenue"],
    ["food", "Food Sales"],
  ];

  return (
    <AppLayout>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Financial and operational reports"
        icon={<BarChart3 size={20} />}
      />

      {/* Tabs + date filters */}
      <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] bg-[var(--bg-secondary)] px-10 py-3.5">
        <div className="flex gap-1.5">
          {TABS.map(([t, label]) => {
            const active = tab === t;
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={[
                  "rounded-full border px-4 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-primary)] hover:text-[var(--text-secondary)]",
                ].join(" ")}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <span className="text-[13px] text-[var(--text-muted)]">From:</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-[140px]"
          />
          <span className="text-[13px] text-[var(--text-muted)]">To:</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-[140px]"
          />
        </div>
      </div>

      <div className="p-10">
        {loading ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">
            Loading…
          </div>
        ) : !data ? null : tab === "pnl" ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
            {[
              {
                label: "Total Revenue",
                value: formatCurrency(data.revenue),
                color: "var(--success)",
                icon: "📈",
              },
              {
                label: "Total Expenses",
                value: formatCurrency(data.expense),
                color: "var(--danger)",
                icon: "📉",
              },
              {
                label: "Net Profit",
                value: formatCurrency(data.net_profit),
                color:
                  data.net_profit >= 0 ? "var(--success)" : "var(--danger)",
                icon: "💰",
              },
              {
                label: "Profit Margin",
                value: `${data.margin_pct}%`,
                color: "var(--accent-light)",
                icon: "📊",
              },
            ].map((card) => (
              <div key={card.label} className="card p-6">
                <div className="mb-2 text-[28px]">{card.icon}</div>
                <div
                  className="text-[28px] font-extrabold"
                  style={{ color: card.color }}
                >
                  {card.value}
                </div>
                <div className="mt-1 text-[13px] text-[var(--text-muted)]">
                  {card.label}
                </div>
              </div>
            ))}
          </div>
        ) : tab === "revenue" ? (
          Array.isArray(data) ? (
            <div className="card p-6">
              <h3 className="mb-5 text-sm font-semibold text-[var(--text-secondary)]">
                Daily Revenue
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={data}>
                  <XAxis
                    dataKey="period"
                    tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--bg-card)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 13,
                    }}
                    formatter={(v: any) => [
                      formatCurrency(Number(v)),
                      "Revenue",
                    ]}
                  />
                  <Bar
                    dataKey="total"
                    fill="var(--accent)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-[var(--text-muted)]">
              No revenue data for this range.
            </div>
          )
        ) : Array.isArray(data) && data.length > 0 ? (
          <div className="overflow-hidden rounded-xl border border-[var(--border)]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--bg-secondary)] text-left text-xs uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3 font-medium">Item</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Qty Sold</th>
                  <th className="px-4 py-3 font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {data.map((item: any, idx: number) => (
                  <tr
                    key={`${item.item_name ?? "item"}-${item.category ?? "na"}-${idx}`}
                    className="border-t border-[var(--border)] transition-colors hover:bg-[var(--bg-secondary)]/60"
                  >
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                      {item.item_name}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {item.category}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-[var(--text-secondary)]">
                      {item.total_qty}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[var(--accent-light)]">
                      {formatCurrency(item.total_revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">
            No food sales data for this range.
          </div>
        )}
      </div>
    </AppLayout>
  );
}
