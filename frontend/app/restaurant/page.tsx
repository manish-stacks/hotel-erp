'use client';
// app/restaurant/page.tsx — tables (status + dine-in orders) + full menu management
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, Modal, Field, EmptyState } from '@/components/ui';
import api, { formatCurrency } from '@/lib/api';
import { UtensilsCrossed, Plus, Pencil, Trash2 } from 'lucide-react';
import type { CSSProperties } from 'react';

const TABLE_STATUS = ['available', 'occupied', 'reserved', 'cleaning'];
const emptyMenu = { id: 0, category_id: '', name: '', price: '', description: '', is_veg: '1', prep_time_mins: '15' };

export default function RestaurantPage() {
  const [tab, setTab] = useState<'tables' | 'menu'>('menu');
  const [tables, setTables] = useState<any[]>([]);
  const [menu, setMenu] = useState<any[]>([]);
  const [cats, setCats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [orderTable, setOrderTable] = useState<any>(null);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [placing, setPlacing] = useState(false);

  const [menuModal, setMenuModal] = useState<'new' | 'edit' | null>(null);
  const [mf, setMf] = useState({ ...emptyMenu });
  const [busy, setBusy] = useState(false);

  function loadTables() { api.get('/restaurant/tables').then(r => setTables(r.data.data)); }
  function loadMenu()   { api.get('/restaurant/menu').then(r => setMenu(r.data.data)); }

  useEffect(() => {
    Promise.all([
      api.get('/restaurant/tables'),
      api.get('/restaurant/menu'),
      api.get('/restaurant/categories').catch(() => ({ data: { data: [] } })),
    ]).then(([t, m, c]) => { setTables(t.data.data); setMenu(m.data.data); setCats(c.data.data); })
      .finally(() => setLoading(false));
  }, []);

  async function setTableStatus(id: number, status: string) {
    try { await api.patch(`/restaurant/tables/${id}`, { status }); loadTables(); }
    catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
  }

  function bump(id: number, d: number) {
    setCart(c => { const q = (c[id] || 0) + d; const n = { ...c }; if (q <= 0) delete n[id]; else n[id] = q; return n; });
  }
  async function placeOrder() {
    if (!orderTable) return;
    const items = Object.entries(cart).map(([id, q]) => ({ menu_item_id: parseInt(id), quantity: q }));
    if (!items.length) { alert('Add items'); return; }
    setPlacing(true);
    try {
      await api.post('/kot', { order_type: 'dine_in', table_id: orderTable.id, items });
      setOrderTable(null); setCart({}); loadTables();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
    finally { setPlacing(false); }
  }

  function openNewMenu() { setMf({ ...emptyMenu }); setMenuModal('new'); }
  function openEditMenu(m: any) {
    setMf({ id: m.id, category_id: String(m.category_id), name: m.name, price: String(m.price),
      description: m.description || '', is_veg: String(m.is_veg), prep_time_mins: String(m.prep_time_mins || 15) });
    setMenuModal('edit');
  }
  async function saveMenu() {
    if (!mf.name.trim() || !mf.price || (menuModal === 'new' && !mf.category_id)) { alert('Category, name and price required'); return; }
    setBusy(true);
    try {
      const payload: any = { name: mf.name.trim(), price: parseFloat(mf.price), description: mf.description || undefined };
      if (menuModal === 'new') {
        payload.category_id = parseInt(mf.category_id);
        payload.is_veg = parseInt(mf.is_veg);
        payload.prep_time_mins = parseInt(mf.prep_time_mins) || 15;
        await api.post('/restaurant/menu', payload);
      } else {
        payload.category_id = parseInt(mf.category_id);
        await api.put(`/restaurant/menu/${mf.id}`, payload);
      }
      setMenuModal(null); loadMenu();
    } catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
    finally { setBusy(false); }
  }
  async function toggleAvail(m: any) {
    try { await api.put(`/restaurant/menu/${m.id}`, { is_available: m.is_available ? 0 : 1 }); loadMenu(); }
    catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
  }
  async function deleteMenu(m: any) {
    if (!confirm(`Remove "${m.name}" from the menu?`)) return;
    try { await api.delete(`/restaurant/menu/${m.id}`); loadMenu(); }
    catch (e: any) { alert(e?.response?.data?.error?.message || 'Failed'); }
  }

  const tableColors: Record<string, string> = { available: '#10b981', occupied: '#ef4444', reserved: '#3b82f6', cleaning: '#f59e0b' };
  const byCat = menu.reduce((acc: any, m) => { (acc[m.category_name] = acc[m.category_name] || []).push(m); return acc; }, {});
  const cartTotal = menu.reduce((s, m) => s + (cart[m.id] || 0) * (parseFloat(m.price) || 0), 0);

  return (
    <AppLayout>
      <PageHeader title="Restaurant" subtitle="Tables & menu management" icon={<UtensilsCrossed size={20} />}
        actions={tab === 'menu' ? <button className="btn-primary" onClick={openNewMenu}><Plus size={15} /> New Dish</button> : undefined} />

      {/* <div style={{ padding: '14px 40px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6 }}>
        {(['tables', 'menu'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={pill(tab === t)}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </div> */}

      <div style={{ padding: 40 }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading…</div> :

        tab === 'tables' ? (
          tables.length === 0 ? <EmptyState icon="🍽️" title="No tables configured" /> :
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            {tables.map(t => (
              <div key={t.id} className="card" style={{ width: 180, padding: 16, borderTop: `3px solid ${tableColors[t.status] || '#64748b'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 17, fontWeight: 700 }}>Table {t.table_number}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.capacity} seats</span>
                </div>
                {Number(t.current_bill) > 0 && <div style={{ fontSize: 13, color: 'var(--accent-light)', fontWeight: 600, marginTop: 6 }}>{formatCurrency(Number(t.current_bill))}</div>}
                <select value={t.status} onChange={e => setTableStatus(t.id, e.target.value)} style={{ marginTop: 10, fontSize: 12 }}>
                  {TABLE_STATUS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <button className="btn-primary" style={{ width: '100%', marginTop: 8, padding: '6px 0', fontSize: 12, justifyContent: 'center' }}
                  onClick={() => { setOrderTable(t); setCart({}); }}>Take Order</button>
              </div>
            ))}
          </div>

        ) : (
          Object.keys(byCat).length === 0 ? <EmptyState icon="📖" title="No menu items yet" /> :
          Object.entries(byCat).map(([cat, list]: any) => (
            <div key={cat} style={{ marginBottom: 24 }}>
              <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 10, textTransform: 'uppercase' }}>{cat}</h3>
              <div className="overflow-hidden rounded-xl border border-[var(--border)]"><table className="w-full border-collapse text-sm">
                <thead><tr><th className="px-4 py-3 font-medium">Dish</th><th className="px-4 py-3 font-medium">Veg</th><th className="px-4 py-3 font-medium">Price</th><th className="px-4 py-3 font-medium">Available</th><th className="px-4 py-3 font-medium">Actions</th></tr></thead>
                <tbody>{list.map((m: any) => (
                  <tr key={m.id} className="border-t border-[var(--border)] hover:bg-[var(--bg-secondary)]/60">
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]"><div style={{ fontWeight: 500 }}>{m.name}</div>{m.description && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{m.description}</div>}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{Number(m.is_veg) ? '🟢' : '🔴'}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]" style={{ fontWeight: 600 }}>{formatCurrency(Number(m.price))}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      <button onClick={() => toggleAvail(m)} style={{ cursor: 'pointer', border: 'none', background: 'transparent', fontSize: 12, color: m.is_available ? 'var(--success)' : 'var(--text-muted)', fontWeight: 600 }}>
                        {m.is_available ? '✓ Yes' : '✕ No'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn-ghost" style={{ padding: '4px 8px' }} onClick={() => openEditMenu(m)}>
                          <Pencil size={12} />
                        </button>
                        <button className="btn-ghost" style={{ padding: '4px 8px', color: 'var(--danger)' }} onClick={() => deleteMenu(m)}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}</tbody>
              </table></div>
            </div>
          ))
        )}
      </div>

      {/* Take order */}
      <Modal open={!!orderTable} onClose={() => setOrderTable(null)} title={`Order — Table ${orderTable?.table_number || ''}`} width={560}
        footer={<><span style={{ marginRight: 'auto', fontWeight: 600 }}>Total: {formatCurrency(cartTotal)}</span>
          <button className="btn-ghost" onClick={() => setOrderTable(null)}>Cancel</button>
          <button className="btn-primary" onClick={placeOrder} disabled={placing}>{placing ? 'Placing…' : 'Place Order'}</button></>}>
        <div style={{ maxHeight: 360, overflowY: 'auto', display: 'grid', gap: 6 }}>
          {menu.filter(m => m.is_available).map(m => (
            <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8 }}>
              <div style={{ flex: 1 }}><div style={{ fontWeight: 500, fontSize: 14 }}>{m.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{m.category_name} · {formatCurrency(Number(m.price))}</div></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button className="btn-ghost" style={{ padding: '2px 10px' }} onClick={() => bump(m.id, -1)}>−</button>
                <span style={{ minWidth: 20, textAlign: 'center', fontWeight: 600 }}>{cart[m.id] || 0}</span>
                <button className="btn-ghost" style={{ padding: '2px 10px' }} onClick={() => bump(m.id, 1)}>+</button>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {/* New / Edit dish */}
      <Modal open={menuModal !== null} onClose={() => setMenuModal(null)} title={menuModal === 'edit' ? 'Edit Dish' : 'New Dish'}
        footer={<><button className="btn-ghost" onClick={() => setMenuModal(null)}>Cancel</button>
          <button className="btn-primary" onClick={saveMenu} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div style={{ gridColumn: '1 / -1' }}><Field label="Dish Name" required><input value={mf.name} onChange={e => setMf(p => ({ ...p, name: e.target.value }))} /></Field></div>
          <Field label="Category" required><select value={mf.category_id} onChange={e => setMf(p => ({ ...p, category_id: e.target.value }))}>
            <option value="">Select…</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></Field>
          <Field label="Price (₹)" required><input type="number" value={mf.price} onChange={e => setMf(p => ({ ...p, price: e.target.value }))} /></Field>
          <Field label="Type"><select value={mf.is_veg} onChange={e => setMf(p => ({ ...p, is_veg: e.target.value }))}><option value="1">Veg</option><option value="0">Non-veg</option></select></Field>
          <Field label="Prep Time (mins)"><input type="number" value={mf.prep_time_mins} onChange={e => setMf(p => ({ ...p, prep_time_mins: e.target.value }))} /></Field>
          <div style={{ gridColumn: '1 / -1' }}><Field label="Description"><input value={mf.description} onChange={e => setMf(p => ({ ...p, description: e.target.value }))} /></Field></div>
        </div>
      </Modal>
    </AppLayout>
  );
}

function pill(active: boolean): CSSProperties {
  return { padding: '6px 16px', borderRadius: 20, fontSize: 13, border: '1px solid', cursor: 'pointer',
    background: active ? 'var(--accent)' : 'transparent', borderColor: active ? 'var(--accent)' : 'var(--border)', color: active ? 'white' : 'var(--text-muted)' };
}
