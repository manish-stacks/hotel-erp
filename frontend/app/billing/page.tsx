"use client";
// app/billing/page.tsx — invoices, payments, PDF & expenses
import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import {
  PageHeader,
  StatusBadge,
  Modal,
  Field,
  EmptyState,
} from "@/components/ui";
import api, { formatCurrency, formatDate } from "@/lib/api";
import { Receipt, Plus, Download, Wallet, Trash2 } from "lucide-react";
import type { CSSProperties } from "react";

const PAY_MODES = ["cash", "upi", "card", "net_banking", "cheque"];

async function downloadPdf(id: number, num: string) {
  try {
    const res = await api.get(`/invoices/${id}/pdf`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Invoice-${num}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    alert("Could not download the PDF.");
  }
}

export default function BillingPage() {
  const [tab, setTab] = useState<"invoices" | "expenses">("invoices");
  const [invoices, setInvoices] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [expCats, setExpCats] = useState<any[]>([]);
  const [guests, setGuests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<any>(null);
  const [payFor, setPayFor] = useState<any>(null);
  const [pay, setPay] = useState({ amount: "", payment_mode: "cash" });
  const [showInv, setShowInv] = useState(false);
  const [inv, setInv] = useState<any>({
    guest_id: "",
    invoice_type: "misc",
    items: [{ description: "", quantity: "1", unit_price: "" }],
  });
  const [showExp, setShowExp] = useState(false);
  const [exp, setExp] = useState({
    category_id: "",
    description: "",
    amount: "",
    expense_date: new Date().toISOString().slice(0, 10),
    payment_mode: "cash",
  });
  const [busy, setBusy] = useState(false);

  function loadInvoices() {
    api.get("/invoices?limit=100").then((r) => setInvoices(r.data.data));
  }
  function loadExpenses() {
    api
      .get("/expenses")
      .then((r) => setExpenses(r.data.data))
      .catch(() => setExpenses([]));
  }

  useEffect(() => {
    Promise.all([
      api.get("/invoices?limit=100"),
      api.get("/guests?limit=200").catch(() => ({ data: { data: [] } })),
      api.get("/expense-categories").catch(() => ({ data: { data: [] } })),
    ])
      .then(([i, g, c]) => {
        setInvoices(i.data.data);
        setGuests(g.data.data);
        setExpCats(c.data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (tab === "expenses") loadExpenses();
  }, [tab]);

  async function openDetail(id: number) {
    try {
      const r = await api.get(`/invoices/${id}`);
      setDetail(r.data.data);
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed");
    }
  }

  async function recordPayment() {
    if (!payFor) return;
    const amt = parseFloat(pay.amount);
    if (!amt || amt <= 0) {
      alert("Enter a valid amount");
      return;
    }
    setBusy(true);
    try {
      await api.post(`/invoices/${payFor.id}/payment`, {
        amount: amt,
        payment_mode: pay.payment_mode,
      });
      setPayFor(null);
      setPay({ amount: "", payment_mode: "cash" });
      loadInvoices();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed");
    } finally {
      setBusy(false);
    }
  }

  function setLine(i: number, k: string, v: string) {
    setInv((p: any) => ({
      ...p,
      items: p.items.map((it: any, idx: number) =>
        idx === i ? { ...it, [k]: v } : it,
      ),
    }));
  }
  const addLine = () =>
    setInv((p: any) => ({
      ...p,
      items: [...p.items, { description: "", quantity: "1", unit_price: "" }],
    }));
  const rmLine = (i: number) =>
    setInv((p: any) => ({
      ...p,
      items: p.items.filter((_: any, idx: number) => idx !== i),
    }));

  async function createInvoice() {
    if (!inv.guest_id) {
      alert("Select a guest");
      return;
    }
    const items = inv.items
      .filter((it: any) => it.description.trim() && it.unit_price)
      .map((it: any) => ({
        description: it.description.trim(),
        quantity: parseFloat(it.quantity) || 1,
        unit_price: parseFloat(it.unit_price),
        item_type: "other",
      }));
    if (!items.length) {
      alert("Add at least one line item");
      return;
    }
    setBusy(true);
    try {
      await api.post("/invoices", {
        guest_id: parseInt(inv.guest_id),
        invoice_type: inv.invoice_type,
        items,
      });
      setShowInv(false);
      setInv({
        guest_id: "",
        invoice_type: "misc",
        items: [{ description: "", quantity: "1", unit_price: "" }],
      });
      loadInvoices();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function createExpense() {
    if (!exp.category_id || !exp.description.trim() || !exp.amount) {
      alert("Category, description and amount required");
      return;
    }
    setBusy(true);
    try {
      await api.post("/expenses", {
        ...exp,
        category_id: parseInt(exp.category_id),
        amount: parseFloat(exp.amount),
      });
      setShowExp(false);
      setExp({
        category_id: "",
        description: "",
        amount: "",
        expense_date: new Date().toISOString().slice(0, 10),
        payment_mode: "cash",
      });
      loadExpenses();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed");
    } finally {
      setBusy(false);
    }
  }

  const invTotal = inv.items.reduce(
    (s: number, it: any) =>
      s + (parseFloat(it.quantity) || 0) * (parseFloat(it.unit_price) || 0),
    0,
  );

  return (
    <AppLayout>
      <PageHeader
        title="Billing & Accounts"
        subtitle="Invoices, payments & expenses"
        icon={<Receipt size={20} />}
        actions={
          tab === "invoices" ? (
            <button className="btn-primary" onClick={() => setShowInv(true)}>
              <Plus size={15} /> New Invoice
            </button>
          ) : (
            <button className="btn-primary" onClick={() => setShowExp(true)}>
              <Plus size={15} /> New Expense
            </button>
          )
        }
      />

      {/* <div
        style={{
          padding: "14px 40px",
          background: "var(--bg-secondary)",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          gap: 6,
        }}
      >
        {(["invoices", "expenses"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} style={pill(tab === t)}>
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div> */}

      <div style={{ padding: 40 }}>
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
        ) : tab === "invoices" ? (
          invoices.length === 0 ? (
            <EmptyState icon="🧾" title="No invoices yet" />
          ) : (
            <div className="overflow-hidden rounded-xl border border-[var(--border)]">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--bg-secondary)] text-left text-xs uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="px-4 py-3 font-medium">Invoice</th>
                    <th className="px-4 py-3 font-medium">Guest</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Total</th>
                    <th className="px-4 py-3 font-medium">Paid</th>
                    <th className="px-4 py-3 font-medium">Balance</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((i) => (
                    <tr
                      key={i.id}
                      style={{ cursor: "pointer" }}
                      onClick={() => openDetail(i.id)}
                      className="border-t border-[var(--border)] transition-colors hover:bg-[var(--bg-secondary)]/60"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        <div
                          style={{
                            fontWeight: 600,
                            fontFamily: "monospace",
                            color: "var(--accent-light)",
                          }}
                        >
                          {i.invoice_number}
                        </div>
                        <div
                          style={{ fontSize: 11, color: "var(--text-muted)" }}
                        >
                          {formatDate(i.created_at)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{i.guest_name}</td>
                      <td
                         className="px-4 py-3 text-[var(--text-secondary)]"
                      >
                        {i.invoice_type}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {formatCurrency(Number(i.total_amount))}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {formatCurrency(Number(i.paid_amount))}
                      </td>
                      <td
                        className="px-4 py-3 text-[var(--text-secondary)]"
                        style={{
                          color:
                            Number(i.balance_due) > 0
                              ? "var(--danger)"
                              : "var(--success)",
                          fontWeight: 600,
                        }}
                      >
                        {formatCurrency(Number(i.balance_due))}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        <StatusBadge status={i.status} />
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]" onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: "flex", gap: 6 }}>
                          {Number(i.balance_due) > 0 && (
                            <button
                              onClick={() => {
                                setPayFor(i);
                                setPay({
                                  amount: String(i.balance_due),
                                  payment_mode: "cash",
                                });
                              }}
                              style={miniBtn("#8b5cf6")}
                            >
                              <Wallet size={12} /> Pay
                            </button>
                          )}
                          <button
                            onClick={() => downloadPdf(i.id, i.invoice_number)}
                            style={miniBtn("var(--text-secondary)")}
                          >
                            <Download size={12} /> PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : expenses.length === 0 ? (
          <EmptyState icon="💸" title="No expenses recorded" />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--border)]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--bg-secondary)] text-left text-xs uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Mode</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((e) => (
                  <tr key={e.id} className="border-t border-[var(--border)] transition-colors hover:bg-[var(--bg-secondary)]/60">
                    <td className="px-4 py-3 text-[var(--text-muted)]" style={{ fontSize: 12 }}>
                      {formatDate(e.expense_date)}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {e.category_name}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{e.description}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]" style={{ textTransform: "uppercase", fontSize: 12 }}>
                      {e.payment_mode}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]" style={{ color: "var(--danger)", fontWeight: 600 }}>
                      {formatCurrency(Number(e.amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Invoice detail */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Invoice ${detail.invoice_number}` : ""}
        width={560}
        footer={
          <>
            {detail && (
              <button
                className="btn-ghost"
                onClick={() => downloadPdf(detail.id, detail.invoice_number)}
              >
                <Download size={14} /> Download PDF
              </button>
            )}
            <button className="btn-primary" onClick={() => setDetail(null)}>
              Close
            </button>
          </>
        }
      >
        {detail && (
          <div>
            <div
              style={{
                fontSize: 13,
                color: "var(--text-muted)",
                marginBottom: 12,
              }}
            >
              {detail.guest_name} · {detail.phone}{" "}
              {detail.room_number ? `· Room ${detail.room_number}` : ""}
            </div>
            <table style={{ width: "100%", fontSize: 13, marginBottom: 12 }}>
              <thead>
                <tr style={{ color: "var(--text-muted)", textAlign: "left" }}>
                  <th>Item</th>
                  <th>Qty</th>
                  <th style={{ textAlign: "right" }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {detail.items?.map((it: any) => (
                  <tr key={it.id}>
                    <td style={{ padding: "4px 0" }}>{it.description}</td>
                    <td>{it.quantity}</td>
                    <td style={{ textAlign: "right" }}>
                      {formatCurrency(Number(it.total))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div
              style={{ borderTop: "1px solid var(--border)", paddingTop: 8 }}
            >
              {[
                ["Subtotal", detail.subtotal],
                ["CGST", detail.cgst_amount],
                ["SGST", detail.sgst_amount],
                ["Total", detail.total_amount],
                ["Paid", detail.paid_amount],
                ["Balance", detail.balance_due],
              ].map(([l, v]) => (
                <div
                  key={l as string}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: l === "Total" ? 15 : 13,
                    fontWeight: l === "Total" || l === "Balance" ? 700 : 400,
                    padding: "2px 0",
                    color:
                      l === "Balance" && Number(v) > 0
                        ? "var(--danger)"
                        : "var(--text-primary)",
                  }}
                >
                  <span>{l}</span>
                  <span>{formatCurrency(Number(v))}</span>
                </div>
              ))}
            </div>
            {detail.payments?.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "var(--text-muted)",
                    marginBottom: 6,
                  }}
                >
                  PAYMENTS
                </div>
                {detail.payments.map((p: any) => (
                  <div
                    key={p.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: 12,
                      padding: "3px 0",
                    }}
                  >
                    <span>
                      {formatDate(p.payment_date)} ·{" "}
                      {p.payment_mode?.toUpperCase()}
                    </span>
                    <span>{formatCurrency(Number(p.amount))}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Record payment */}
      <Modal
        open={!!payFor}
        onClose={() => setPayFor(null)}
        title="Record Payment"
        width={420}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setPayFor(null)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={recordPayment}
              disabled={busy}
            >
              {busy ? "Saving…" : "Record"}
            </button>
          </>
        }
      >
        <div
          style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 12 }}
        >
          {payFor?.invoice_number} · Balance{" "}
          {payFor && formatCurrency(Number(payFor.balance_due))}
        </div>
        <Field label="Amount (₹)" required>
          <input
            type="number"
            value={pay.amount}
            onChange={(e) => setPay((p) => ({ ...p, amount: e.target.value }))}
          />
        </Field>
        <Field label="Payment Mode">
          <select
            value={pay.payment_mode}
            onChange={(e) =>
              setPay((p) => ({ ...p, payment_mode: e.target.value }))
            }
          >
            {PAY_MODES.map((m) => (
              <option key={m} value={m}>
                {m.replace("_", " ").toUpperCase()}
              </option>
            ))}
          </select>
        </Field>
      </Modal>

      {/* New invoice */}
      <Modal
        open={showInv}
        onClose={() => setShowInv(false)}
        title="New Invoice"
        width={620}
        footer={
          <>
            <span style={{ marginRight: "auto", fontWeight: 600 }}>
              Subtotal: {formatCurrency(invTotal)}
            </span>
            <button className="btn-ghost" onClick={() => setShowInv(false)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={createInvoice}
              disabled={busy}
            >
              {busy ? "Creating…" : "Create"}
            </button>
          </>
        }
      >
        <div
          style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16 }}
        >
          <Field label="Guest" required>
            <select
              value={inv.guest_id}
              onChange={(e) =>
                setInv((p: any) => ({ ...p, guest_id: e.target.value }))
              }
            >
              <option value="">Select guest…</option>
              {guests.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} — {g.phone}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Type">
            <select
              value={inv.invoice_type}
              onChange={(e) =>
                setInv((p: any) => ({ ...p, invoice_type: e.target.value }))
              }
            >
              <option value="misc">Misc</option>
              <option value="room">Room</option>
              <option value="food">Food</option>
              <option value="combined">Combined</option>
            </select>
          </Field>
        </div>
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: "var(--text-muted)",
            margin: "4px 0 8px",
          }}
        >
          LINE ITEMS
        </div>
        {inv.items.map((it: any, i: number) => (
          <div
            key={i}
            style={{
              display: "grid",
              gridTemplateColumns: "3fr 1fr 1.3fr auto",
              gap: 8,
              marginBottom: 8,
              alignItems: "center",
            }}
          >
            <input
              placeholder="Description"
              value={it.description}
              onChange={(e) => setLine(i, "description", e.target.value)}
            />
            <input
              type="number"
              placeholder="Qty"
              value={it.quantity}
              onChange={(e) => setLine(i, "quantity", e.target.value)}
            />
            <input
              type="number"
              placeholder="Unit ₹"
              value={it.unit_price}
              onChange={(e) => setLine(i, "unit_price", e.target.value)}
            />
            <button
              className="btn-ghost"
              style={{ padding: "6px 8px" }}
              onClick={() => rmLine(i)}
              disabled={inv.items.length === 1}
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
        <button
          className="btn-ghost"
          style={{ fontSize: 12 }}
          onClick={addLine}
        >
          <Plus size={13} /> Add line
        </button>
      </Modal>

      {/* New expense */}
      <Modal
        open={showExp}
        onClose={() => setShowExp(false)}
        title="New Expense"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setShowExp(false)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={createExpense}
              disabled={busy}
            >
              {busy ? "Saving…" : "Record"}
            </button>
          </>
        }
      >
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}
        >
          <Field label="Category" required>
            <select
              value={exp.category_id}
              onChange={(e) =>
                setExp((p) => ({ ...p, category_id: e.target.value }))
              }
            >
              <option value="">Select…</option>
              {expCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Amount (₹)" required>
            <input
              type="number"
              value={exp.amount}
              onChange={(e) =>
                setExp((p) => ({ ...p, amount: e.target.value }))
              }
            />
          </Field>
          <div style={{ gridColumn: "1 / -1" }}>
            <Field label="Description" required>
              <input
                value={exp.description}
                onChange={(e) =>
                  setExp((p) => ({ ...p, description: e.target.value }))
                }
              />
            </Field>
          </div>
          <Field label="Date">
            <input
              type="date"
              value={exp.expense_date}
              onChange={(e) =>
                setExp((p) => ({ ...p, expense_date: e.target.value }))
              }
            />
          </Field>
          <Field label="Payment Mode">
            <select
              value={exp.payment_mode}
              onChange={(e) =>
                setExp((p) => ({ ...p, payment_mode: e.target.value }))
              }
            >
              {PAY_MODES.map((m) => (
                <option key={m} value={m}>
                  {m.replace("_", " ").toUpperCase()}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Modal>
    </AppLayout>
  );
}

function pill(active: boolean): CSSProperties {
  return {
    padding: "6px 16px",
    borderRadius: 20,
    fontSize: 13,
    border: "1px solid",
    cursor: "pointer",
    background: active ? "var(--accent)" : "transparent",
    borderColor: active ? "var(--accent)" : "var(--border)",
    color: active ? "white" : "var(--text-muted)",
  };
}
function miniBtn(color: string): CSSProperties {
  return {
    background: "transparent",
    color,
    border: "1px solid var(--border)",
    borderRadius: 6,
    padding: "4px 10px",
    fontSize: 12,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: 4,
  };
}
