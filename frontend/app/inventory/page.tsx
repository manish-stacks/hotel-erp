'use client';
// app/inventory/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, Modal, Field, EmptyState } from '@/components/ui';
import api from '@/lib/api';
import { Package, Plus, AlertTriangle } from 'lucide-react';

export default function InventoryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showStock, setShowStock] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [qty, setQty] = useState('');
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    api.get('/inventory').then(r => setItems(r.data.data)).finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, []);

  async function stockIn() {
    if (!qty || !selectedItem) return;
    setSaving(true);
    try {
      await api.post(`/inventory/${selectedItem.id}/stock-in`, { quantity: parseFloat(qty) });
      setShowStock(false); setQty(''); load();
    } catch(e:any) { alert(e?.response?.data?.error?.message || 'Failed'); }
    finally { setSaving(false); }
  }

  const byCategory = items.reduce((acc: any, item) => {
    acc[item.category_name] = acc[item.category_name] || [];
    acc[item.category_name].push(item);
    return acc;
  }, {});

  return (
    <AppLayout>
      <PageHeader title="Inventory" subtitle="Stock management" icon={<Package size={20} />} />
      <div style={{ padding: 40 }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading…</div> :
        Object.entries(byCategory).map(([cat, catItems]: any) => (
          <div key={cat} style={{ marginBottom: 28 }}>
            <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 12, textTransform: 'uppercase' }}>{cat}</h3>
            <div className="card">
              <table>
                <thead><tr><th>Item</th><th>SKU</th><th>Current Stock</th><th>Min Level</th><th>Unit Cost</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {catItems.map((item: any) => {
                    const pct = item.min_qty > 0 ? (item.current_qty / item.min_qty) * 100 : 100;
                    const low = item.current_qty <= item.min_qty;
                    return (
                      <tr key={item.id}>
                        <td><div style={{ fontWeight: 500 }}>{item.name}</div></td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{item.sku || '—'}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ width: 60, height: 6, borderRadius: 3, background: 'var(--border)' }}>
                              <div style={{ width: `${Math.min(100, pct)}%`, height: '100%', borderRadius: 3, background: low ? 'var(--danger)' : 'var(--success)' }} />
                            </div>
                            <span style={{ fontSize: 13, fontWeight: 600, color: low ? 'var(--danger)' : 'var(--text-primary)' }}>
                              {item.current_qty} {item.unit}
                            </span>
                          </div>
                        </td>
                        <td style={{ color: 'var(--text-muted)' }}>{item.min_qty} {item.unit}</td>
                        <td>₹{item.unit_cost}</td>
                        <td>
                          {low ? <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--warning)', fontSize: 12 }}>
                            <AlertTriangle size={12} /> Low Stock
                          </span> : <span style={{ color: 'var(--success)', fontSize: 12 }}>✓ OK</span>}
                        </td>
                        <td>
                          <button onClick={() => { setSelectedItem(item); setShowStock(true); }} style={{ background: 'rgba(99,102,241,0.15)', color: 'var(--accent-light)', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>
                            + Stock In
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
      <Modal open={showStock} onClose={() => setShowStock(false)} title={`Stock In — ${selectedItem?.name}`}
        footer={<><button className="btn-ghost" onClick={() => setShowStock(false)}>Cancel</button><button className="btn-primary" onClick={stockIn} disabled={saving}>{saving ? 'Saving…' : 'Add Stock'}</button></>}>
        <Field label={`Quantity (${selectedItem?.unit})`} required>
          <input type="number" value={qty} onChange={e => setQty(e.target.value)} min="0.01" step="0.01" autoFocus />
        </Field>
      </Modal>
    </AppLayout>
  );
}
