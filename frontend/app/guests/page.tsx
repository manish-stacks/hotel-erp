"use client";
// app/guests/page.tsx
import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import {
  PageHeader,
  StatusBadge,
  Modal,
  Field,
  EmptyState,
  PhotoInput,
} from "@/components/ui";
import api, { formatDate } from "@/lib/api";
import { Guest } from "@/types";
import { Users, Plus, Search, Star } from "lucide-react";

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  nationality: "Indian",
  id_type: "aadhaar",
  id_number: "",
  id_doc_url: null as string | null,
  id_doc_back_url: null as string | null,
  photo_url: null as string | null,
};

export default function GuestsPage() {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [search, setSearch] = useState("");
  const [tier, setTier] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any | null>(null);
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState<any>({});
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);

  const API_BASE =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1$/, "") || "";
  const imgSrc = (u?: string | null) =>
    u ? (u.startsWith("data:") ? u : `${API_BASE}${u}`) : null;

  async function openGuest(id: number) {
    setEditing(false);
    try {
      const r = await api.get(`/guests/${id}`);
      setSelected(r.data.data);
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed");
    }
  }
  function startEdit() {
    if (!selected) return;
    setEdit({
      name: selected.name,
      email: selected.email || "",
      address: selected.address || "",
      city: selected.city || "",
      nationality: selected.nationality || "",
      id_type: selected.id_type || "aadhaar",
      id_number: selected.id_number || "",
      tier: selected.tier || 'regular',
      id_doc_url: undefined,
      id_doc_back_url: undefined,
      photo_url: undefined,
    });
    setEditing(true);
  }
  async function saveEdit() {
    if (!selected) return;
    setSaving(true);
    try {
      await api.put(`/guests/${selected.id}`, edit);
      const r = await api.get(`/guests/${selected.id}`);
      setSelected(r.data.data);
      setEditing(false);
      load();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed");
    } finally {
      setSaving(false);
    }
  }

  function load() {
    setLoading(true);
    const p = new URLSearchParams({ limit: "100" });
    if (search) p.set("search", search);
    if (tier) p.set("tier", tier);
    api
      .get(`/guests?${p}`)
      .then((r) => setGuests(r.data.data))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, [search, tier]);

  async function create() {
    if (!form.name.trim() || !form.phone.trim()) {
      alert("Name and phone are required");
      return;
    }
    setSaving(true);
    try {
      await api.post("/guests", form);
      setShowNew(false);
      setForm({ ...emptyForm });
      load();
    } catch (e: any) {
      alert(e?.response?.data?.error?.message || "Failed");
    } finally {
      setSaving(false);
    }
  }

  const TIER_COLORS: Record<string, string> = {
    regular: "#94a3b8",
    vip: "#f59e0b",
    platinum: "#818cf8",
  };

  return (
    <AppLayout>
      <PageHeader
        title="Guests"
        subtitle={`${guests.length} total guests`}
        icon={<Users size={20} />}
        actions={
          <button className="btn-primary" onClick={() => setShowNew(true)}>
            <Plus size={15} /> Add Guest
          </button>
        }
      />

      <div
        style={{
          padding: "14px 40px",
          background: "var(--bg-secondary)",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          gap: 12,
        }}
      >
        <div style={{ position: "relative", flex: 1, maxWidth: 320 }}>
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
            placeholder="Search name, phone, email…"
            style={{ paddingLeft: 32 }}
          />
        </div>
        <select
          value={tier}
          onChange={(e) => setTier(e.target.value)}
          style={{ width: 140 }}
        >
          <option value="">All tiers</option>
          <option value="regular">Regular</option>
          <option value="vip">VIP</option>
          <option value="platinum">Platinum</option>
        </select>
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
            Loading…
          </div>
        ) : guests.length === 0 ? (
          <EmptyState icon="👥" title="No guests found" />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--border)]">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--bg-secondary)] text-left text-xs uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Nationality</th>
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Tier</th>
                  <th className="px-4 py-3 font-medium">Bookings</th>
                  <th className="px-4 py-3 font-medium">Total Spent</th>
                </tr>
              </thead>
              <tbody>
                {guests.map((g) => (
                  <tr
                    key={g.id}
                    className="border-t border-[var(--border)] transition-colors hover:bg-[var(--bg-secondary)]/60"
                    style={{ cursor: "pointer" }}
                    onClick={() => openGuest(g.id)}
                  >
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            background: `${TIER_COLORS[g.tier]}22`,
                            border: `1px solid ${TIER_COLORS[g.tier]}`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 13,
                            fontWeight: 700,
                            color: TIER_COLORS[g.tier],
                            flexShrink: 0,
                          }}
                        >
                          {g.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 500 }}>{g.name}</div>
                          {g.email && (
                            <div
                              style={{
                                fontSize: 11,
                                color: "var(--text-muted)",
                              }}
                            >
                              {g.email}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {g.phone}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      {g.nationality || "—"}
                    </td>
                    <td
                      className="px-4 py-3 text-[var(--text-secondary)]"
                      style={{ fontSize: 12 }}
                    >
                      {g.id_type ? `${g.id_type}: ${g.id_number}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      <span
                        style={{
                          color: TIER_COLORS[g.tier],
                          fontWeight: 600,
                          fontSize: 12,
                        }}
                      >
                        {g.tier === "platinum"
                          ? "💎"
                          : g.tier === "vip"
                            ? "⭐"
                            : ""}{" "}
                        {g.tier.toUpperCase()}
                      </span>
                    </td>
                    <td
                      className="px-4 py-3 text-[var(--text-secondary)]"
                      style={{ textAlign: "center" }}
                    >
                      {g.total_bookings || 0}
                    </td>
                    <td
                      className="px-4 py-3 text-[var(--text-secondary)]"
                      style={{ color: "var(--accent-light)", fontWeight: 600 }}
                    >
                      ₹{(g.total_spent || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Guest Modal */}
      <Modal
        open={showNew}
        onClose={() => setShowNew(false)}
        title="Add New Guest"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setShowNew(false)}>
              Cancel
            </button>
            <button className="btn-primary" onClick={create} disabled={saving}>
              {saving ? "Saving…" : "Add Guest"}
            </button>
          </>
        }
      >
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}
        >
          <Field label="Full Name" required>
            <input
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </Field>
          <Field label="Phone" required>
            <input
              value={form.phone}
              onChange={(e) =>
                setForm((p) => ({ ...p, phone: e.target.value }))
              }
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              value={form.email}
              onChange={(e) =>
                setForm((p) => ({ ...p, email: e.target.value }))
              }
            />
          </Field>
          <Field label="Nationality">
            <input
              value={form.nationality}
              onChange={(e) =>
                setForm((p) => ({ ...p, nationality: e.target.value }))
              }
            />
          </Field>
          <Field label="ID Type">
            <select
              value={form.id_type}
              onChange={(e) =>
                setForm((p) => ({ ...p, id_type: e.target.value }))
              }
            >
              <option value="aadhaar">Aadhaar</option>
              <option value="passport">Passport</option>
              <option value="driving_license">Driving License</option>
              <option value="pan">PAN</option>
              <option value="voter_id">Voter ID</option>
            </select>
          </Field>
          <Field label="ID Number">
            <input
              value={form.id_number}
              onChange={(e) =>
                setForm((p) => ({ ...p, id_number: e.target.value }))
              }
            />
          </Field>
        </div>

        <div
          style={{ borderTop: "1px solid var(--border)", margin: "4px 0 16px" }}
        />
        <p
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: "var(--text-secondary)",
            marginBottom: 12,
          }}
        >
          ID Verification — capture front &amp; back of the guest&apos;s ID
        </p>
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}
        >
          <PhotoInput
            label="ID — Front"
            value={form.id_doc_url}
            onChange={(v) => setForm((p) => ({ ...p, id_doc_url: v }))}
          />
          <PhotoInput
            label="ID — Back"
            value={form.id_doc_back_url}
            onChange={(v) => setForm((p) => ({ ...p, id_doc_back_url: v }))}
          />
          <PhotoInput
            label="Guest Photo (optional)"
            value={form.photo_url}
            onChange={(v) => setForm((p) => ({ ...p, photo_url: v }))}
          />
        </div>
      </Modal>
      {/* Guest Detail / Edit Modal */}
      <Modal
        open={!!selected}
        onClose={() => {
          setSelected(null);
          setEditing(false);
        }}
        width={640}
        title={
          selected ? (editing ? `Edit — ${selected.name}` : selected.name) : ""
        }
        footer={
          selected &&
          (editing ? (
            <>
              <button className="btn-ghost" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={saveEdit}
                disabled={saving}
              >
                {saving ? "Saving…" : "Save Changes"}
              </button>
            </>
          ) : (
            <>
              <button className="btn-ghost" onClick={() => setSelected(null)}>
                Close
              </button>
              <button className="btn-primary" onClick={startEdit}>
                Edit Guest
              </button>
            </>
          ))
        }
      >
        {selected && !editing && (
          <div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
                marginBottom: 16,
              }}
            >
              {[
                ["Phone", selected.phone],
                ["Email", selected.email],
                ["Nationality", selected.nationality],
                ["Tier", selected.tier],
                [
                  "ID",
                  selected.id_type
                    ? `${selected.id_type}: ${selected.id_number}`
                    : "—",
                ],
                ["City", selected.city],
              ].map(([l, v]) => (
                <div key={l as string}>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    {l}
                  </div>
                  <div style={{ fontWeight: 500 }}>{(v as string) || "—"}</div>
                </div>
              ))}
            </div>
            {(selected.id_doc_url ||
              selected.id_doc_back_url ||
              selected.photo_url) && (
              <>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "var(--text-muted)",
                    marginBottom: 8,
                  }}
                >
                  ID DOCUMENTS
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: 12,
                    marginBottom: 16,
                    flexWrap: "wrap",
                  }}
                >
                  {[
                    ["Front", selected.id_doc_url],
                    ["Back", selected.id_doc_back_url],
                    ["Photo", selected.photo_url],
                  ].map(
                    ([lbl, u]) =>
                      imgSrc(u as string) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <div key={lbl as string}>
                          <div
                            style={{
                              fontSize: 11,
                              color: "var(--text-muted)",
                              marginBottom: 4,
                            }}
                          >
                            {lbl}
                          </div>
                          <img
                            src={imgSrc(u as string) as string}
                            alt={lbl as string}
                            style={{
                              width: 150,
                              height: 100,
                              objectFit: "cover",
                              borderRadius: 8,
                              border: "1px solid var(--border)",
                            }}
                          />
                        </div>
                      ),
                  )}
                </div>
              </>
            )}
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--text-muted)",
                marginBottom: 8,
              }}
            >
              BOOKING HISTORY
            </div>
            {selected.booking_history?.length ? (
              <table style={{ width: "100%", fontSize: 12 }}>
                <thead>
                  <tr style={{ color: "var(--text-muted)", textAlign: "left" }}>
                    <th>Ref</th>
                    <th>Room</th>
                    <th>Dates</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.booking_history.map((b: any) => (
                    <tr key={b.id}>
                      <td style={{ fontFamily: "monospace" }}>
                        {b.booking_ref}
                      </td>
                      <td>
                        {b.room_number} · {b.room_type}
                      </td>
                      <td>
                        {formatDate(b.checkin_date)} →{" "}
                        {formatDate(b.checkout_date)}
                      </td>
                      <td>₹{Number(b.total_room_amount).toLocaleString()}</td>
                      <td>
                        <StatusBadge status={b.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                No bookings yet.
              </div>
            )}
          </div>
        )}
        {selected && editing && (
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}
          >
            <Field label="Full Name">
              <input
                value={edit.name}
                onChange={(e) =>
                  setEdit((p: any) => ({ ...p, name: e.target.value }))
                }
              />
            </Field>
            <Field label="Email">
              <input
                value={edit.email}
                onChange={(e) =>
                  setEdit((p: any) => ({ ...p, email: e.target.value }))
                }
              />
            </Field>
            <Field label="Nationality">
              <input
                value={edit.nationality}
                onChange={(e) =>
                  setEdit((p: any) => ({ ...p, nationality: e.target.value }))
                }
              />
            </Field>
            <Field label="Loyalty Tier" hint="VIP / Platinum guests can get special treatment">
              <select value={edit.tier} onChange={(e) => setEdit((p: any) => ({ ...p, tier: e.target.value }))}>
                <option value="regular">Regular</option>
                <option value="vip">VIP</option>
                <option value="platinum">Platinum</option>
              </select>
            </Field>
            <Field label="City">
              <input
                value={edit.city}
                onChange={(e) =>
                  setEdit((p: any) => ({ ...p, city: e.target.value }))
                }
              />
            </Field>
            <Field label="ID Type">
              <select
                value={edit.id_type}
                onChange={(e) =>
                  setEdit((p: any) => ({ ...p, id_type: e.target.value }))
                }
              >
                <option value="aadhaar">Aadhaar</option>
                <option value="passport">Passport</option>
                <option value="driving_license">Driving License</option>
                <option value="pan">PAN</option>
                <option value="voter_id">Voter ID</option>
              </select>
            </Field>
            <Field label="ID Number">
              <input
                value={edit.id_number}
                onChange={(e) =>
                  setEdit((p: any) => ({ ...p, id_number: e.target.value }))
                }
              />
            </Field>
            <div style={{ gridColumn: "1 / -1" }}>
              <Field label="Address">
                <input
                  value={edit.address}
                  onChange={(e) =>
                    setEdit((p: any) => ({ ...p, address: e.target.value }))
                  }
                />
              </Field>
            </div>
            <PhotoInput
              label="Replace ID Front"
              value={edit.id_doc_url}
              onChange={(v) => setEdit((p: any) => ({ ...p, id_doc_url: v }))}
            />
            <PhotoInput
              label="Replace ID Back"
              value={edit.id_doc_back_url}
              onChange={(v) =>
                setEdit((p: any) => ({ ...p, id_doc_back_url: v }))
              }
            />
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
