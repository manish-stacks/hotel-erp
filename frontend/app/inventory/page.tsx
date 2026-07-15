"use client";
// app/inventory/page.tsx — full inventory management (Tailwind UI)
import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { PageHeader, Modal, Field, EmptyState } from "@/components/ui";
import api, { formatCurrency, formatDateTime } from "@/lib/api";
import {
  Package,
  Plus,
  AlertTriangle,
  Pencil,
  Truck,
  History,
} from "lucide-react";

type Tab = "items" | "low" | "suppliers" | "transactions";
const emptyItem = {
  id: 0,
  category_id: "",
  name: "",
  sku: "",
  unit: "kg",
  min_qty: "0",
  max_qty: "",
  unit_cost: "0",
};
const emptySupplier = {
  name: "",
  phone: "",
  email: "",
  address: "",
  gstin: "",
};

export default function InventoryPage() {
  const [tab, setTab] = useState<Tab>("items");
  const [items, setItems] = useState<any[]>([]);
  const [low, setLow] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [txns, setTxns] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [itemModal, setItemModal] = useState<"new" | "edit" | null>(null);
  const [itemForm, setItemForm] = useState({ ...emptyItem });
  const [stockItem, setStockItem] = useState<any>(null);
  const [stock, setStock] = useState({
    quantity: "",
    unit_cost: "",
    supplier_id: "",
    notes: "",
  });
  const [supModal, setSupModal] = useState(false);
  const [supForm, setSupForm] = useState({ ...emptySupplier });
  const [busy, setBusy] = useState(false);

  function loadItems() {
    api.get("/inventory").then((r) => setItems(r.data.data));
  }
  function loadLow() {
    api.get("/inventory/low-stock").then((r) => setLow(r.data.data));
  }
  function loadSuppliers() {
    api.get("/suppliers").then((r) => setSuppliers(r.data.data));
  }
  function loadTxns() {
    api
      .get("/inventory/transactions")
      .then((r) => setTxns(r.data.data))
      .catch(() => setTxns([]));
  }

  useEffect(() => {
    Promise.all([
      api.get("/inventory"),
      api.get("/inventory/categories").catch(() => ({ data: { data: [] } })),
      api.get("/suppliers").catch(() => ({ data: { data: [] } })),
    ])
      .then(([i, c, s]) => {
        setItems(i.data.data);
        setCategories(c.data.data);
        setSuppliers(s.data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (tab === "low") loadLow();
    if (tab === "transactions") loadTxns();
  }, [tab]);

  function openNew() {
    setItemForm({ ...emptyItem });
    setItemModal("new");
  }
  function openEdit(it: any) {
    setItemForm({
      id: it.id,
      category_id: String(it.category_id),
      name: it.name,
      sku: it.sku || "",
      unit: it.unit,
      min_qty: String(it.min_qty),
      max_qty: it.max_qty != null ? String(it.max_qty) : "",
      unit_cost: String(it.unit_cost),
    });
    setItemModal("edit");
  }

  async function saveItem() {
    if (
      !itemForm.name.trim() ||
      !itemForm.unit ||
      (itemModal === "new" && !itemForm.category_id)
    ) {
      alert("Category, name and unit are required");
      return;
    }
    setBusy(true);
    try {
      const payload: any = {
        name: itemForm.name.trim(),
        unit: itemForm.unit,
        min_qty: parseFloat(itemForm.min_qty) || 0,
        max_qty: itemForm.max_qty ? parseFloat(itemForm.max_qty) : undefined,
        unit_cost: parseFloat(itemForm.unit_cost) || 0,
      };
      if (itemModal === "new") {
        payload.category_id = parseInt(itemForm.category_id);
        payload.sku = itemForm.sku || undefined;
        await api.post("/inventory", payload);
      } else {
        await api.put(`/inventory/${itemForm.id}`, payload);
      }
      setItemModal(null);
      loadItems();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function doStockIn() {
    if (!stockItem || !stock.quantity) {
      alert("Enter quantity");
      return;
    }
    setBusy(true);
    try {
      await api.post(`/inventory/${stockItem.id}/stock-in`, {
        quantity: parseFloat(stock.quantity),
        unit_cost: stock.unit_cost ? parseFloat(stock.unit_cost) : undefined,
        supplier_id: stock.supplier_id
          ? parseInt(stock.supplier_id)
          : undefined,
        notes: stock.notes || undefined,
      });
      setStockItem(null);
      setStock({ quantity: "", unit_cost: "", supplier_id: "", notes: "" });
      loadItems();
      if (tab === "low") loadLow();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveSupplier() {
    if (!supForm.name.trim()) {
      alert("Supplier name required");
      return;
    }
    setBusy(true);
    try {
      await api.post("/suppliers", supForm);
      setSupModal(false);
      setSupForm({ ...emptySupplier });
      loadSuppliers();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed");
    } finally {
      setBusy(false);
    }
  }

  const rows = tab === "low" ? low : items;
  const TABS: [Tab, string, any][] = [
    ["items", "All Items", Package],
    ["low", "Low Stock", AlertTriangle],
    ["suppliers", "Suppliers", Truck],
    ["transactions", "Transactions", History],
  ];

  return (
    <AppLayout>
      <PageHeader
        title="Inventory"
        subtitle="Stock, suppliers & movements"
        icon={<Package size={20} />}
        actions={
          tab === "suppliers" ? (
            <button
              className="btn-primary inline-flex items-center gap-1.5"
              onClick={() => setSupModal(true)}
            >
              <Plus size={15} /> New Supplier
            </button>
          ) : (
            <button
              className="btn-primary inline-flex items-center gap-1.5"
              onClick={openNew}
            >
              <Plus size={15} /> New Item
            </button>
          )
        }
      />

      {/* Tabs */}
      <div className="flex gap-1.5 border-b border-[var(--border)] bg-[var(--bg-secondary)] px-10 py-3.5">
        {TABS.map(([t, label, Icon]) => {
          const active = tab === t;
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={[
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-primary)] hover:text-[var(--text-secondary)]",
              ].join(" ")}
            >
              <Icon size={13} /> {label}
            </button>
          );
        })}
      </div>

      <div className="p-10">
        {loading ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">
            Loading…
          </div>
        ) : tab === "suppliers" ? (
          suppliers.length === 0 ? (
            <EmptyState icon="🚚" title="No suppliers yet" />
          ) : (
            <div className="overflow-hidden rounded-xl border border-[var(--border)]">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--bg-secondary)] text-left text-xs uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Phone</th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">GSTIN</th>
                    <th className="px-4 py-3 font-medium">Address</th>
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((s) => (
                    <tr
                      key={s.id}
                      className="border-t border-[var(--border)] transition-colors hover:bg-[var(--bg-secondary)]/60"
                    >
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        {s.name}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {s.phone || "—"}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {s.email || "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                        {s.gstin || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                        {s.address || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === "transactions" ? (
          txns.length === 0 ? (
            <EmptyState icon="📜" title="No stock movements" />
          ) : (
            <div className="overflow-hidden rounded-xl border border-[var(--border)]">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--bg-secondary)] text-left text-xs uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Item</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Qty</th>
                    <th className="px-4 py-3 font-medium">Cost</th>
                    <th className="px-4 py-3 font-medium">By</th>
                  </tr>
                </thead>
                <tbody>
                  {txns.map((t) => (
                    <tr
                      key={t.id}
                      className="border-t border-[var(--border)] transition-colors hover:bg-[var(--bg-secondary)]/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-[var(--text-muted)]">
                        {formatDateTime(t.created_at)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        {t.item_name}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={[
                            "inline-block rounded-full px-2.5 py-0.5 text-[11px] capitalize",
                            t.transaction_type === "consumption"
                              ? "bg-[var(--danger)]/10 text-[var(--danger)]"
                              : "bg-[var(--success)]/10 text-[var(--success)]",
                          ].join(" ")}
                        >
                          {t.transaction_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {t.quantity} {t.unit}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {t.total_cost ? formatCurrency(t.total_cost) : "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                        {t.performed_by_name || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : rows.length === 0 ? (
          <EmptyState
            icon="📦"
            title={tab === "low" ? "Nothing low on stock 🎉" : "No items yet"}
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--border)]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--bg-secondary)] text-left text-xs uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3 font-medium">Item</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Min</th>
                  <th className="px-4 py-3 font-medium">Unit Cost</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const isLow =
                    Number(item.current_qty) <= Number(item.min_qty);
                  const pct =
                    Number(item.min_qty) > 0
                      ? (Number(item.current_qty) / Number(item.min_qty)) *
                        100
                      : 100;
                  return (
                    <tr
                      key={item.id}
                      className="border-t border-[var(--border)] transition-colors hover:bg-[var(--bg-secondary)]/60"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-[var(--text-primary)]">
                          {item.name}
                        </div>
                        {item.sku && (
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {item.sku}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {item.category_name}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[var(--border)]">
                            <div
                              className={[
                                "h-full rounded-full",
                                isLow
                                  ? "bg-[var(--danger)]"
                                  : "bg-[var(--success)]",
                              ].join(" ")}
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                          <span
                            className={[
                              "text-[13px] font-semibold",
                              isLow
                                ? "text-[var(--danger)]"
                                : "text-[var(--text-primary)]",
                            ].join(" ")}
                          >
                            {item.current_qty} {item.unit}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">
                        {item.min_qty} {item.unit}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {formatCurrency(Number(item.unit_cost))}
                      </td>
                      <td className="px-4 py-3">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--warning)]">
                            <AlertTriangle size={12} /> Low
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-[var(--success)]">
                            ✓ OK
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => {
                              setStockItem(item);
                              setStock({
                                quantity: "",
                                unit_cost: String(item.unit_cost || ""),
                                supplier_id: "",
                                notes: "",
                              });
                            }}
                            className="rounded-md border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--accent-light)] transition-colors hover:bg-[var(--accent-light)]/10"
                          >
                            + Stock
                          </button>
                          <button
                            onClick={() => openEdit(item)}
                            className="inline-flex items-center rounded-md border border-[var(--border)] px-2.5 py-1 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-primary)]"
                          >
                            <Pencil size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New / Edit item */}
      <Modal
        open={itemModal !== null}
        onClose={() => setItemModal(null)}
        title={itemModal === "edit" ? "Edit Item" : "New Inventory Item"}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setItemModal(null)}>
              Cancel
            </button>
            <button className="btn-primary" onClick={saveItem} disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <Field label="Item Name" required>
              <input
                value={itemForm.name}
                onChange={(e) =>
                  setItemForm((p) => ({ ...p, name: e.target.value }))
                }
              />
            </Field>
          </div>
          <Field label="Category" required>
            <select
              value={itemForm.category_id}
              onChange={(e) =>
                setItemForm((p) => ({ ...p, category_id: e.target.value }))
              }
              disabled={itemModal === "edit"}
            >
              <option value="">Select…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Unit" required>
            <select
              value={itemForm.unit}
              onChange={(e) =>
                setItemForm((p) => ({ ...p, unit: e.target.value }))
              }
            >
              {["kg", "g", "litre", "ml", "pcs", "box", "packet", "bottle"].map(
                (u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ),
              )}
            </select>
          </Field>
          {itemModal === "new" && (
            <Field label="SKU">
              <input
                value={itemForm.sku}
                onChange={(e) =>
                  setItemForm((p) => ({ ...p, sku: e.target.value }))
                }
              />
            </Field>
          )}
          <Field label="Min Qty">
            <input
              type="number"
              value={itemForm.min_qty}
              onChange={(e) =>
                setItemForm((p) => ({ ...p, min_qty: e.target.value }))
              }
            />
          </Field>
          <Field label="Max Qty">
            <input
              type="number"
              value={itemForm.max_qty}
              onChange={(e) =>
                setItemForm((p) => ({ ...p, max_qty: e.target.value }))
              }
            />
          </Field>
          <Field label="Unit Cost (₹)">
            <input
              type="number"
              value={itemForm.unit_cost}
              onChange={(e) =>
                setItemForm((p) => ({ ...p, unit_cost: e.target.value }))
              }
            />
          </Field>
        </div>
      </Modal>

      {/* Stock In */}
      <Modal
        open={!!stockItem}
        onClose={() => setStockItem(null)}
        title={`Stock In — ${stockItem?.name || ""}`}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setStockItem(null)}>
              Cancel
            </button>
            <button className="btn-primary" onClick={doStockIn} disabled={busy}>
              {busy ? "Saving…" : "Add Stock"}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label={`Quantity (${stockItem?.unit || ""})`} required>
            <input
              type="number"
              value={stock.quantity}
              onChange={(e) =>
                setStock((p) => ({ ...p, quantity: e.target.value }))
              }
              min="0.01"
              step="0.01"
              autoFocus
            />
          </Field>
          <Field label="Unit Cost (₹)">
            <input
              type="number"
              value={stock.unit_cost}
              onChange={(e) =>
                setStock((p) => ({ ...p, unit_cost: e.target.value }))
              }
            />
          </Field>
          <Field label="Supplier">
            <select
              value={stock.supplier_id}
              onChange={(e) =>
                setStock((p) => ({ ...p, supplier_id: e.target.value }))
              }
            >
              <option value="">—</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Notes">
            <input
              value={stock.notes}
              onChange={(e) =>
                setStock((p) => ({ ...p, notes: e.target.value }))
              }
            />
          </Field>
        </div>
      </Modal>

      {/* New Supplier */}
      <Modal
        open={supModal}
        onClose={() => setSupModal(false)}
        title="New Supplier"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setSupModal(false)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={saveSupplier}
              disabled={busy}
            >
              {busy ? "Saving…" : "Add"}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <Field label="Name" required>
              <input
                value={supForm.name}
                onChange={(e) =>
                  setSupForm((p) => ({ ...p, name: e.target.value }))
                }
              />
            </Field>
          </div>
          <Field label="Phone">
            <input
              value={supForm.phone}
              onChange={(e) =>
                setSupForm((p) => ({ ...p, phone: e.target.value }))
              }
            />
          </Field>
          <Field label="Email">
            <input
              value={supForm.email}
              onChange={(e) =>
                setSupForm((p) => ({ ...p, email: e.target.value }))
              }
            />
          </Field>
          <Field label="GSTIN">
            <input
              value={supForm.gstin}
              onChange={(e) =>
                setSupForm((p) => ({ ...p, gstin: e.target.value }))
              }
            />
          </Field>
          <Field label="Address">
            <input
              value={supForm.address}
              onChange={(e) =>
                setSupForm((p) => ({ ...p, address: e.target.value }))
              }
            />
          </Field>
        </div>
      </Modal>
    </AppLayout>
  );
}