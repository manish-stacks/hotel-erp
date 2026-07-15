"use client";
// app/bookings/page.tsx
import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import {
  PageHeader,
  StatusBadge,
  Modal,
  Field,
  EmptyState,
} from "@/components/ui";
import api, { formatDate, formatCurrency } from "@/lib/api";
import { Booking, Guest, Room } from "@/types";
import {
  CalendarCheck,
  Plus,
  Search,
  ArrowDownCircle,
  ArrowUpCircle,
  Wallet,
  UtensilsCrossed,
  Printer,
} from "lucide-react";
import type { CSSProperties } from "react";

const STATUS_TABS = [
  "all",
  "pending",
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
];
const PAY_MODES = ["cash", "upi", "card", "net_banking", "cheque"];

// Fetch an auth-protected PDF as a blob and open it (window.open can't send the token).
async function openInvoicePdf(invoiceId: number) {
  try {
    const res = await api.get(`/invoices/${invoiceId}/pdf`, {
      responseType: "blob",
    });
    const url = URL.createObjectURL(res.data);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    alert("Could not open the invoice PDF.");
  }
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [form, setForm] = useState({
    guest_id: "",
    room_id: "",
    booking_type: "walkin",
    checkin_date: "",
    checkout_date: "",
    adults: "1",
    children: "0",
    advance_paid: "0",
    special_requests: "",
  });
  const [saving, setSaving] = useState(false);

  // Checkout / folio
  const [coBooking, setCoBooking] = useState<Booking | null>(null);
  const [folio, setFolio] = useState<any>(null);
  const [coMode, setCoMode] = useState("cash");
  const [coBusy, setCoBusy] = useState(false);

  // Collect payment
  const [payBooking, setPayBooking] = useState<Booking | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState("cash");
  const [payBusy, setPayBusy] = useState(false);

  // Add food (room service → folio)
  const [foodBooking, setFoodBooking] = useState<Booking | null>(null);
  const [menu, setMenu] = useState<any[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [foodBusy, setFoodBusy] = useState(false);

  function loadBookings() {
    setLoading(true);
    const params = new URLSearchParams({ limit: "50" });
    if (filter !== "all") params.set("status", filter);
    api
      .get(`/bookings?${params}`)
      .then((r) => setBookings(r.data.data))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadBookings(); /* eslint-disable-next-line */
  }, [filter]);

  function openNew() {
    api.get("/guests?limit=200").then((g) => setGuests(g.data.data));
    setShowNew(true);
  }

  // Only show rooms that are actually free for the chosen dates (prevents
  // double-booking an occupied/reserved room). Refetches when dates change.
  useEffect(() => {
    if (!showNew) return;
    if (form.checkin_date && form.checkout_date && form.checkin_date < form.checkout_date) {
      api
        .get(`/rooms/availability?checkin=${form.checkin_date}&checkout=${form.checkout_date}`)
        .then((r) => setRooms(r.data.data))
        .catch(() => setRooms([]));
    } else {
      api.get("/rooms?status=available&limit=100").then((r) => setRooms(r.data.data)).catch(() => setRooms([]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showNew, form.checkin_date, form.checkout_date]);

  async function createBooking() {
    setSaving(true);
    try {
      await api.post("/bookings", {
        ...form,
        guest_id: parseInt(form.guest_id),
        room_id: parseInt(form.room_id),
        adults: parseInt(form.adults),
        children: parseInt(form.children),
        advance_paid: parseFloat(form.advance_paid),
      });
      setShowNew(false);
      loadBookings();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed to create booking");
    } finally {
      setSaving(false);
    }
  }

  async function checkIn(id: number) {
    if (!confirm("Confirm check-in for this booking?")) return;
    try {
      await api.post(`/bookings/${id}/checkin`);
      loadBookings();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Check-in failed");
    }
  }

  // ── Checkout ──────────────────────────────────────────────
  async function openCheckout(b: Booking) {
    setCoBooking(b);
    setFolio(null);
    setCoMode("cash");
    try {
      const r = await api.get(`/bookings/${b.id}/folio`);
      setFolio(r.data.data);
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Could not load folio");
      setCoBooking(null);
    }
  }

  async function doCheckout() {
    if (!coBooking || !folio) return;
    setCoBusy(true);
    try {
      const balance = Number(folio.balance_due) || 0;
      const body: any =
        balance > 0 ? { settle_amount: balance, payment_mode: coMode } : {};
      const r = await api.post(`/bookings/${coBooking.id}/checkout`, body);
      const invId = r.data?.data?.invoice_id;
      setCoBooking(null);
      setFolio(null);
      loadBookings();
      if (invId) openInvoicePdf(invId); // print the final bill
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Check-out failed");
    } finally {
      setCoBusy(false);
    }
  }

  // ── Collect partial payment ───────────────────────────────
  function openPay(b: Booking) {
    setPayBooking(b);
    setPayAmount("");
    setPayMode("cash");
  }
  async function doPay() {
    if (!payBooking) return;
    const amt = parseFloat(payAmount);
    if (!amt || amt <= 0) {
      alert("Enter a valid amount");
      return;
    }
    setPayBusy(true);
    try {
      await api.post(`/bookings/${payBooking.id}/payment`, {
        amount: amt,
        payment_mode: payMode,
      });
      setPayBooking(null);
      loadBookings();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Payment failed");
    } finally {
      setPayBusy(false);
    }
  }

  // ── Add food to folio ─────────────────────────────────────
  async function openFood(b: Booking) {
    setFoodBooking(b);
    setCart({});
    try {
      const r = await api.get("/restaurant/menu?available_only=1");
      setMenu(r.data.data);
    } catch {
      setMenu([]);
    }
  }
  function bump(id: number, d: number) {
    setCart((c) => {
      const q = (c[id] || 0) + d;
      const n = { ...c };
      if (q <= 0) delete n[id];
      else n[id] = q;
      return n;
    });
  }
  async function postFood() {
    if (!foodBooking) return;
    const items = Object.entries(cart).map(([mid, q]) => ({
      menu_item_id: parseInt(mid),
      quantity: q,
    }));
    if (!items.length) {
      alert("Add at least one item");
      return;
    }
    setFoodBusy(true);
    try {
      await api.post("/kot", {
        order_type: "room_service",
        booking_id: foodBooking.id,
        items,
      });
      setFoodBooking(null);
      alert("Food order added to guest folio.");
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed to add food");
    } finally {
      setFoodBusy(false);
    }
  }

  const filtered = bookings.filter(
    (b) =>
      b.guest_name.toLowerCase().includes(search.toLowerCase()) ||
      b.booking_ref.toLowerCase().includes(search.toLowerCase()) ||
      b.room_number.includes(search),
  );

  const f = form;
  const setF = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));
  const cartTotal = menu.reduce(
    (s, m) => s + (cart[m.id] || 0) * (parseFloat(m.price) || 0),
    0,
  );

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
      <div
        style={{
          padding: "14px 40px",
          background: "var(--bg-secondary)",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", gap: 6 }}>
          {STATUS_TABS.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              style={{
                padding: "5px 14px",
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 500,
                border: "1px solid",
                cursor: "pointer",
                background: filter === s ? "var(--accent)" : "transparent",
                borderColor: filter === s ? "var(--accent)" : "var(--border)",
                color: filter === s ? "white" : "var(--text-muted)",
              }}
            >
              {s.charAt(0).toUpperCase() + s.slice(1).replace("_", " ")}
            </button>
          ))}
        </div>
        <div
          style={{
            position: "relative",
            flex: 1,
            minWidth: 200,
            maxWidth: 320,
          }}
        >
          <Search
            size={14}
            style={{
              position: "absolute",
              left: 10,
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-muted)",
            }}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest, ref, room…"
            style={{ paddingLeft: 32 }}
          />
        </div>
      </div>

      <div style={{ padding: 40 }}>
        {loading ? (
          <div
            style={{
              textAlign: "center",
              padding: 40,
              color: "var(--text-muted)",
            }}
          >
            Loading bookings…
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon="📋" title="No bookings found" />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--border)]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--bg-secondary)] text-left text-xs uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3 font-medium">Ref</th>
                  <th className="px-4 py-3 font-medium">Guest</th>
                  <th className="px-4 py-3 font-medium">Room</th>
                  <th className="px-4 py-3 font-medium">Check-in</th>
                  <th className="px-4 py-3 font-medium">Check-out</th>
                  <th className="px-4 py-3 font-medium">Nights</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id} className="border-t border-[var(--border)] transition-colors hover:bg-[var(--bg-secondary)]/60">
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                      <div
                        style={{
                          fontWeight: 600,
                          fontFamily: "monospace",
                          color: "var(--accent-light)",
                        }}
                      >
                        {b.booking_ref}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "var(--text-muted)",
                          marginTop: 1,
                        }}
                      >
                        {b.booking_type}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      <div style={{ fontWeight: 500 }}>{b.guest_name}</div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {b.guest_phone}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      <div style={{ fontWeight: 600 }}>{b.room_number}</div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {b.room_type}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{formatDate(b.checkin_date)}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{formatDate(b.checkout_date)}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]" style={{ textAlign: "center" }}>
                      {b.nights}
                    </td>
                    <td
                       className="px-4 py-3 text-[var(--text-secondary)]"
                    >
                      {formatCurrency(b.total_room_amount)}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      <div
                        style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
                      >
                        {b.status === "confirmed" && (
                          <button
                            onClick={() => checkIn(b.id)}
                            style={actBtn("#3b82f6")}
                          >
                            <ArrowDownCircle size={12} /> Check-In
                          </button>
                        )}
                        {b.status === "checked_in" && (
                          <>
                            <button
                              onClick={() => openFood(b)}
                              style={actBtn("#b8860b")}
                            >
                              <UtensilsCrossed size={12} /> Add Food
                            </button>
                            <button
                              onClick={() => openPay(b)}
                              style={actBtn("#8b5cf6")}
                            >
                              <Wallet size={12} /> Payment
                            </button>
                            <button
                              onClick={() => openCheckout(b)}
                              style={actBtn("#10b981")}
                            >
                              <ArrowUpCircle size={12} /> Check-Out
                            </button>
                          </>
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
      <Modal
        open={showNew}
        onClose={() => setShowNew(false)}
        title="New Reservation"
        width={620}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setShowNew(false)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={createBooking}
              disabled={saving}
            >
              {saving ? "Creating…" : "Create Booking"}
            </button>
          </>
        }
      >
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}
        >
          <Field label="Guest" required>
            <select
              value={f.guest_id}
              onChange={(e) => setF("guest_id", e.target.value)}
            >
              <option value="">Select guest…</option>
              {guests.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} — {g.phone}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Room" required>
            <select
              value={f.room_id}
              onChange={(e) => setF("room_id", e.target.value)}
            >
              <option value="">Select available room…</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.room_number} — {r.type_name} (₹{r.base_rate}/night)
                </option>
              ))}
            </select>
          </Field>
          <Field label="Check-in Date" required>
            <input
              type="date"
              value={f.checkin_date}
              onChange={(e) => setF("checkin_date", e.target.value)}
              min={new Date().toISOString().slice(0, 10)}
            />
          </Field>
          <Field label="Check-out Date" required>
            <input
              type="date"
              value={f.checkout_date}
              onChange={(e) => setF("checkout_date", e.target.value)}
              min={f.checkin_date || new Date().toISOString().slice(0, 10)}
            />
          </Field>
          <Field label="Adults">
            <input
              type="number"
              value={f.adults}
              min="1"
              max="6"
              onChange={(e) => setF("adults", e.target.value)}
            />
          </Field>
          <Field label="Children">
            <input
              type="number"
              value={f.children}
              min="0"
              max="4"
              onChange={(e) => setF("children", e.target.value)}
            />
          </Field>
          <Field label="Booking Type">
            <select
              value={f.booking_type}
              onChange={(e) => setF("booking_type", e.target.value)}
            >
              <option value="walkin">Walk-in</option>
              <option value="advance">Advance</option>
              <option value="online">Online</option>
              <option value="group">Group</option>
            </select>
          </Field>
          <Field label="Advance Paid (₹)">
            <input
              type="number"
              value={f.advance_paid}
              min="0"
              onChange={(e) => setF("advance_paid", e.target.value)}
            />
          </Field>
        </div>
        <Field label="Special Requests">
          <textarea
            value={f.special_requests}
            onChange={(e) => setF("special_requests", e.target.value)}
            rows={2}
            placeholder="Any special requests or notes…"
          />
        </Field>
      </Modal>

      {/* Checkout / Folio Modal */}
      <Modal
        open={!!coBooking}
        onClose={() => {
          setCoBooking(null);
          setFolio(null);
        }}
        title="Checkout — Final Bill"
        width={520}
        footer={
          <>
            <button
              className="btn-ghost"
              onClick={() => {
                setCoBooking(null);
                setFolio(null);
              }}
            >
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={doCheckout}
              disabled={coBusy || !folio}
            >
              {coBusy
                ? "Processing…"
                : folio && Number(folio.balance_due) > 0
                  ? `Collect ${formatCurrency(folio.balance_due)} & Check-Out`
                  : "Check-Out"}
            </button>
          </>
        }
      >
        {!folio ? (
          <div
            style={{
              padding: 20,
              textAlign: "center",
              color: "var(--text-muted)",
            }}
          >
            Loading folio…
          </div>
        ) : (
          <div>
            <div
              style={{
                fontSize: 13,
                color: "var(--text-muted)",
                marginBottom: 12,
              }}
            >
              {folio.guest_name} · Room {folio.room_number} · {folio.nights}{" "}
              night(s)
            </div>
            {[
              ["Room Charges", folio.room_amount],
              ["Food &amp; Beverage", folio.fnb_amount],
              ["Laundry", folio.laundry_amount],
              ["CGST (6%)", folio.cgst],
              ["SGST (6%)", folio.sgst],
            ].map(([l, v]) => (
              <Row key={l as string} label={l as string} value={Number(v)} />
            ))}
            <div
              style={{ borderTop: "1px solid var(--border)", margin: "8px 0" }}
            />
            <Row label="Total" value={Number(folio.total_amount)} bold />
            <Row
              label="Already Paid"
              value={Number(folio.advance_paid)}
              muted
            />
            <Row
              label="Balance Due"
              value={Number(folio.balance_due)}
              bold
              danger={Number(folio.balance_due) > 0}
            />

            {Number(folio.balance_due) > 0 && (
              <div style={{ marginTop: 16 }}>
                <Field label="Collect balance via">
                  <select
                    value={coMode}
                    onChange={(e) => setCoMode(e.target.value)}
                  >
                    {PAY_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m.replace("_", " ").toUpperCase()}
                      </option>
                    ))}
                  </select>
                </Field>
                <p style={{ fontSize: 12, color: "var(--warning)" }}>
                  Full payment is collected at checkout. Guest cannot be checked
                  out with a balance.
                </p>
              </div>
            )}
            {Number(folio.balance_due) <= 0 && (
              <p
                style={{
                  marginTop: 12,
                  fontSize: 13,
                  color: "var(--success)",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Printer size={14} /> Bill is fully paid — the invoice PDF will
                open for printing.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Collect Payment Modal */}
      <Modal
        open={!!payBooking}
        onClose={() => setPayBooking(null)}
        title="Collect Payment"
        width={420}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setPayBooking(null)}>
              Cancel
            </button>
            <button className="btn-primary" onClick={doPay} disabled={payBusy}>
              {payBusy ? "Saving…" : "Record Payment"}
            </button>
          </>
        }
      >
        <div
          style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 12 }}
        >
          {payBooking?.guest_name} · {payBooking?.booking_ref}
        </div>
        <Field label="Amount (₹)" required>
          <input
            type="number"
            min="1"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            placeholder="0"
          />
        </Field>
        <Field label="Payment Mode">
          <select value={payMode} onChange={(e) => setPayMode(e.target.value)}>
            {PAY_MODES.map((m) => (
              <option key={m} value={m}>
                {m.replace("_", " ").toUpperCase()}
              </option>
            ))}
          </select>
        </Field>
      </Modal>

      {/* Add Food Modal */}
      <Modal
        open={!!foodBooking}
        onClose={() => setFoodBooking(null)}
        title="Add Food to Guest Folio"
        width={560}
        footer={
          <>
            <span
              style={{ marginRight: "auto", fontSize: 13, fontWeight: 600 }}
            >
              Total: {formatCurrency(cartTotal)}
            </span>
            <button className="btn-ghost" onClick={() => setFoodBooking(null)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={postFood}
              disabled={foodBusy}
            >
              {foodBusy ? "Adding…" : "Add to Folio"}
            </button>
          </>
        }
      >
        <div
          style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 12 }}
        >
          {foodBooking?.guest_name} · Room {foodBooking?.room_number} — charges
          post to the room bill.
        </div>
        <div
          style={{ maxHeight: 360, overflowY: "auto", display: "grid", gap: 6 }}
        >
          {menu.length === 0 ? (
            <div style={{ color: "var(--text-muted)", fontSize: 13 }}>
              No menu items available.
            </div>
          ) : (
            menu.map((m) => (
              <div
                key={m.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 10px",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 500, fontSize: 14 }}>{m.name}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {m.category_name} · {formatCurrency(parseFloat(m.price))}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button
                    className="btn-ghost"
                    style={{ padding: "2px 10px" }}
                    onClick={() => bump(m.id, -1)}
                  >
                    −
                  </button>
                  <span
                    style={{
                      minWidth: 20,
                      textAlign: "center",
                      fontWeight: 600,
                    }}
                  >
                    {cart[m.id] || 0}
                  </span>
                  <button
                    className="btn-ghost"
                    style={{ padding: "2px 10px" }}
                    onClick={() => bump(m.id, 1)}
                  >
                    +
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </AppLayout>
  );
}

function actBtn(color: string): CSSProperties {
  return {
    background: `${color}26`,
    color,
    border: "none",
    borderRadius: 6,
    padding: "4px 10px",
    fontSize: 12,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: 4,
  };
}

function Row({
  label,
  value,
  bold,
  muted,
  danger,
}: {
  label: string;
  value: number;
  bold?: boolean;
  muted?: boolean;
  danger?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        padding: "4px 0",
        fontSize: bold ? 15 : 13,
        fontWeight: bold ? 700 : 400,
        color: danger
          ? "var(--danger)"
          : muted
            ? "var(--text-muted)"
            : "var(--text-primary)",
      }}
    >
      <span dangerouslySetInnerHTML={{ __html: label }} />
      <span>{formatCurrency(value)}</span>
    </div>
  );
}
