"use client";
// app/laundry/page.tsx — laundry order tracking (pending → collected → in_wash → ready → delivered)
import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import {
  PageHeader,
  StatusBadge,
  Modal,
  Field,
  EmptyState,
} from "@/components/ui";
import api, { formatCurrency, formatDateTime } from "@/lib/api";
import { Droplets, RefreshCw, Plus, ArrowRight } from "lucide-react";

const STATUS_FLOW = ["pending", "collected", "in_wash", "ready", "delivered"];
const FILTERS = [
  "all",
  "pending",
  "collected",
  "in_wash",
  "ready",
  "delivered",
];

function nextStatus(s: string): string | null {
  const i = STATUS_FLOW.indexOf(s);
  return i >= 0 && i < STATUS_FLOW.length - 1 ? STATUS_FLOW[i + 1] : null;
}

const emptyForm = {
  booking_id: "",
  guest_id: "",
  items_detail: "",
  item_count: "1",
  amount: "",
  pickup_time: "",
  delivery_time: "",
  notes: "",
};

export default function LaundryPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [showNew, setShowNew] = useState(false);
  const [guests, setGuests] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    const q = filter === "all" ? "" : `?status=${filter}`;
    api
      .get(`/laundry${q}`)
      .then((r) => setOrders(r.data.data))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load(); /* eslint-disable-next-line */
  }, [filter]);
  useEffect(() => {
    api
      .get("/guests?limit=200")
      .then((r) => setGuests(r.data.data))
      .catch(() => {});
    api
      .get("/bookings?status=checked_in&limit=100")
      .then((r) => setBookings(r.data.data))
      .catch(() => {});
  }, []);

  function setF(k: string, v: string) {
    setForm((p) => ({ ...p, [k]: v }));
  }

  async function advance(o: any) {
    const next = nextStatus(o.status);
    if (!next) return;
    const body: any = { status: next };
    if (next === "delivered")
      body.actual_delivery = new Date()
        .toISOString()
        .slice(0, 19)
        .replace("T", " ");
    try {
      await api.patch(`/laundry/${o.id}`, body);
      load();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed to update");
    }
  }

  async function createOrder() {
    if (!form.items_detail.trim()) {
      alert("Please describe the items");
      return;
    }
    setSaving(true);
    try {
      await api.post("/laundry", {
        booking_id: form.booking_id ? parseInt(form.booking_id) : undefined,
        guest_id: form.guest_id ? parseInt(form.guest_id) : undefined,
        items_detail: form.items_detail.trim(),
        item_count: parseInt(form.item_count) || 1,
        amount: parseFloat(form.amount) || 0,
        pickup_time: form.pickup_time || undefined,
        delivery_time: form.delivery_time || undefined,
        notes: form.notes || undefined,
      });
      setShowNew(false);
      setForm({ ...emptyForm });
      load();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed to create order");
    } finally {
      setSaving(false);
    }
  }

  const counts = STATUS_FLOW.reduce(
    (acc, s) => {
      acc[s] = orders.filter((o) => o.status === s).length;
      return acc;
    },
    {} as Record<string, number>,
  );
  const revenue = orders.reduce((s, o) => s + (parseFloat(o.amount) || 0), 0);

  return (
    <AppLayout>
      <PageHeader
        title="Laundry"
        subtitle="Guest laundry pickup & delivery tracking"
        icon={<Droplets size={20} />}
        actions={
          <>
            <button className="btn-ghost" onClick={load}>
              <RefreshCw size={14} />
            </button>
            <button className="btn-primary" onClick={() => setShowNew(true)}>
              <Plus size={15} /> New Order
            </button>
          </>
        }
      />

      <div style={{ padding: 40 }}>
        {/* Filter pills */}
        <div
          style={{
            display: "flex",
            gap: 8,
            marginBottom: 20,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={filter === f ? "btn-primary" : "btn-ghost"}
              style={{
                padding: "6px 14px",
                fontSize: 12,
                textTransform: "capitalize",
              }}
            >
              {f.replace(/_/g, " ")}
              {f !== "all" && counts[f] > 0 ? ` (${counts[f]})` : ""}
            </button>
          ))}
          <span
            style={{
              marginLeft: "auto",
              fontSize: 13,
              color: "var(--text-secondary)",
            }}
          >
            Total on screen:{" "}
            <strong style={{ color: "var(--text-primary)" }}>
              {formatCurrency(revenue)}
            </strong>
          </span>
        </div>

        {loading ? (
          <div
            style={{
              textAlign: "center",
              padding: 40,
              color: "var(--text-muted)",
            }}
          >
            Loading…
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon="🧺"
            title="No laundry orders"
            description="Create a new order to start tracking."
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--border)]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--bg-secondary)] text-left text-xs uppercase tracking-wide text-[var(--text-muted)]">
                  {[
                    "Order #",
                    "Guest",
                    "Room",
                    "Items",
                    "Qty",
                    "Amount",
                    "Pickup",
                    "Delivery",
                    "Status",
                    "",
                  ].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const next = nextStatus(o.status);
                  return (
                    <tr
                      key={o.id}
                      className="border-t border-[var(--border)] transition-colors hover:bg-[var(--bg-secondary)]/60"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        {o.order_number}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {o.guest_name || "—"}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {o.room_number ? `Room ${o.room_number}` : "—"}
                      </td>
                      <td
                        className="px-4 py-3 text-[var(--text-secondary)]"
                        style={{
                          padding: "12px 16px",
                          maxWidth: 220,
                          color: "var(--text-secondary)",
                        }}
                      >
                        {o.items_detail}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{o.item_count}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {formatCurrency(parseFloat(o.amount) || 0)}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]"
                      >
                        {o.pickup_time ? formatDateTime(o.pickup_time) : "—"}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {o.actual_delivery
                          ? formatDateTime(o.actual_delivery)
                          : o.delivery_time
                            ? formatDateTime(o.delivery_time)
                            : "—"}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        <StatusBadge status={o.status} />
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]" style={{ textAlign: "right" }}>
                        {next && (
                          <button
                            onClick={() => advance(o)}
                            className="btn-ghost"
                            style={{
                              padding: "5px 10px",
                              fontSize: 12,
                              textTransform: "capitalize",
                            }}
                          >
                            {next.replace(/_/g, " ")} <ArrowRight size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={showNew}
        onClose={() => setShowNew(false)}
        title="New Laundry Order"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setShowNew(false)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={createOrder}
              disabled={saving}
            >
              {saving ? "Creating…" : "Create Order"}
            </button>
          </>
        }
      >
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}
        >
          <Field
            label="Booking (in-house)"
            hint="Links the order to a room folio"
          >
            <select
              value={form.booking_id}
              onChange={(e) => {
                const bid = e.target.value;
                const b = bookings.find((x) => String(x.id) === bid);
                setForm((p) => ({
                  ...p,
                  booking_id: bid,
                  guest_id: b?.guest_id ? String(b.guest_id) : p.guest_id,
                }));
              }}
            >
              <option value="">Walk-in / none</option>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.room_number ? `Room ${b.room_number}` : `Booking #${b.id}`}
                  {b.guest_name ? ` — ${b.guest_name}` : ""}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Guest">
            <select
              value={form.guest_id}
              onChange={(e) => setF("guest_id", e.target.value)}
            >
              <option value="">Select guest…</option>
              {guests.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                  {g.phone ? ` · ${g.phone}` : ""}
                </option>
              ))}
            </select>
          </Field>

          <div style={{ gridColumn: "1 / -1" }}>
            <Field
              label="Items"
              required
              hint="e.g. 3 shirts, 2 trousers, 1 saree — press/dry-clean"
            >
              <textarea
                rows={2}
                value={form.items_detail}
                onChange={(e) => setF("items_detail", e.target.value)}
                placeholder="Describe the garments…"
              />
            </Field>
          </div>

          <Field label="Item Count">
            <input
              type="number"
              min="1"
              value={form.item_count}
              onChange={(e) => setF("item_count", e.target.value)}
            />
          </Field>
          <Field label="Amount (₹)">
            <input
              type="number"
              min="0"
              step="1"
              value={form.amount}
              onChange={(e) => setF("amount", e.target.value)}
              placeholder="0"
            />
          </Field>

          <Field label="Pickup Time">
            <input
              type="datetime-local"
              value={form.pickup_time}
              onChange={(e) => setF("pickup_time", e.target.value)}
            />
          </Field>
          <Field label="Expected Delivery">
            <input
              type="datetime-local"
              value={form.delivery_time}
              onChange={(e) => setF("delivery_time", e.target.value)}
            />
          </Field>

          <div style={{ gridColumn: "1 / -1" }}>
            <Field label="Notes">
              <input
                value={form.notes}
                onChange={(e) => setF("notes", e.target.value)}
                placeholder="Special instructions (optional)"
              />
            </Field>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
