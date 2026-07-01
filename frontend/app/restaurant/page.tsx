'use client';
// app/restaurant/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, StatusBadge, Modal, Field } from '@/components/ui';
import api, { formatCurrency } from '@/lib/api';
import { UtensilsCrossed, Plus, ShoppingCart } from 'lucide-react';

export default function RestaurantPage() {
  const [tables, setTables] = useState<any[]>([]);
  const [menu, setMenu]     = useState<any[]>([]);
  const [tab, setTab]       = useState<'tables' | 'menu'>('tables');
  const [loading, setLoading] = useState(true);
  const [showOrder, setShowOrder] = useState(false);
  const [selectedTable, setSelectedTable] = useState<any>(null);
  const [cart, setCart]     = useState<{id: number; name: string; price: number; qty: number}[]>([]);
  const [placing, setPlacing] = useState(false);

  function load() {
    setLoading(true);
    Promise.all([api.get('/restaurant/tables'), api.get('/restaurant/menu?available_only=1')])
      .then(([t, m]) => { setTables(t.data.data); setMenu(m.data.data); })
      .finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, []);

  function addToCart(item: any) {
    setCart(c => {
      const existing = c.find(i => i.id === item.id);
      if (existing) return c.map(i => i.id === item.id ? {...i, qty: i.qty + 1} : i);
      return [...c, { id: item.id, name: item.name, price: item.price, qty: 1 }];
    });
  }

  async function placeOrder() {
    if (!cart.length || !selectedTable) return;
    setPlacing(true);
    try {
      await api.post('/kot', {
        order_type: 'dine_in',
        table_id: selectedTable.id,
        items: cart.map(i => ({ menu_item_id: i.id, quantity: i.qty })),
      });
      setShowOrder(false); setCart([]); load();
    } catch(e:any) { alert(e?.response?.data?.error?.message || 'Failed'); }
    finally { setPlacing(false); }
  }

  const tableStatusColors: Record<string, string> = { available: '#10b981', occupied: '#ef4444', reserved: '#3b82f6', cleaning: '#f59e0b' };

  const byCategory = menu.reduce((acc: any, item) => {
    acc[item.category_name] = acc[item.category_name] || [];
    acc[item.category_name].push(item);
    return acc;
  }, {});

  return (
    <AppLayout>
      <PageHeader title="Restaurant" subtitle="Tables and menu management" icon={<UtensilsCrossed size={20} />} />
      <div style={{ padding: '14px 40px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6 }}>
        {(['tables', 'menu'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '5px 16px', borderRadius: 20, fontSize: 13, border: '1px solid', cursor: 'pointer', background: tab === t ? 'var(--accent)' : 'transparent', borderColor: tab === t ? 'var(--accent)' : 'var(--border)', color: tab === t ? 'white' : 'var(--text-muted)' }}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      <div style={{ padding: 40 }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading…</div> :
        tab === 'tables' ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            {tables.map((t: any) => (
              <div key={t.id} className="card" style={{ width: 160, padding: 14, cursor: 'pointer', borderTop: `3px solid ${tableStatusColors[t.status] || '#64748b'}` }}
                onClick={() => { if (t.status !== 'occupied') return; setSelectedTable(t); setCart([]); setShowOrder(true); }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>T{t.table_number.replace('T','')}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{t.capacity} seats · {t.section}</div>
                <StatusBadge status={t.status} />
                {t.current_bill > 0 && <div style={{ marginTop: 8, fontSize: 13, color: 'var(--accent-light)', fontWeight: 600 }}>Bill: {formatCurrency(t.current_bill)}</div>}
                {t.status === 'available' && (
                  <button onClick={(e) => { e.stopPropagation(); setSelectedTable(t); setCart([]); setShowOrder(true); }} style={{ marginTop: 8, width: '100%', background: 'var(--accent)', color: 'white', border: 'none', borderRadius: 6, padding: '5px 0', fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    <Plus size={12} /> New Order
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          Object.entries(byCategory).map(([cat, items]: any) => (
            <div key={cat} style={{ marginBottom: 28 }}>
              <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 12, textTransform: 'uppercase' }}>{cat}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px,1fr))', gap: 12 }}>
                {items.map((item: any) => (
                  <div key={item.id} className="card" style={{ padding: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{item.name}</span>
                      <span style={{ width: 16, height: 16, borderRadius: 3, border: `2px solid ${item.is_veg ? '#10b981' : '#ef4444'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: item.is_veg ? '#10b981' : '#ef4444', display: 'block' }} />
                      </span>
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent-light)', marginTop: 6 }}>₹{item.price}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{item.prep_time_mins} min</div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Order Modal */}
      <Modal open={showOrder} onClose={() => setShowOrder(false)} title={`New Order — ${selectedTable?.table_number}`} width={700}
        footer={<><button className="btn-ghost" onClick={() => setShowOrder(false)}>Cancel</button><button className="btn-primary" onClick={placeOrder} disabled={placing || !cart.length}>{placing ? 'Placing…' : `Place Order (${cart.reduce((s,i)=>s+i.qty,0)} items)`}</button></>}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10 }}>Menu</p>
            <div style={{ maxHeight: 400, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {menu.map((item: any) => (
                <div key={item.id} onClick={() => addToCart(item)} style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--bg-secondary)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid var(--border)' }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--accent)')}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}>
                  <span style={{ fontSize: 13 }}>{item.name}</span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent-light)' }}>₹{item.price}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10 }}>Cart</p>
            {cart.length === 0 ? <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Tap items to add…</p> :
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {cart.map(item => (
                <div key={item.id} style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--bg-secondary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13 }}>{item.name}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button onClick={() => setCart(c => c.map(i => i.id === item.id ? {...i, qty: Math.max(1, i.qty-1)} : i))} style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--border)', border: 'none', cursor: 'pointer', color: 'var(--text-primary)' }}>−</button>
                    <span style={{ fontWeight: 600 }}>{item.qty}</span>
                    <button onClick={() => addToCart(item)} style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--accent)', border: 'none', cursor: 'pointer', color: 'white' }}>+</button>
                  </div>
                </div>
              ))}
              <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: 'var(--text-primary)' }}>
                <span>Total</span>
                <span style={{ color: 'var(--accent-light)' }}>₹{cart.reduce((s,i) => s + i.price * i.qty, 0).toFixed(0)}</span>
              </div>
            </div>}
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
