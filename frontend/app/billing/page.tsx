'use client';
// app/billing/page.tsx
import { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, StatusBadge, Modal, Field, EmptyState } from '@/components/ui';
import api, { formatDate, formatCurrency } from '@/lib/api';
import { Receipt, Download, Plus, CreditCard } from 'lucide-react';

export default function BillingPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showPayment, setShowPayment] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [payment, setPayment] = useState({ amount: '', payment_mode: 'cash' });
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    const p = filter ? `?status=${filter}` : '';
    api.get(`/invoices${p}&limit=50`).then(r => setInvoices(r.data.data)).finally(() => setLoading(false));
  }
  useEffect(() => { load(); }, [filter]);

  async function recordPayment() {
    setSaving(true);
    try {
      await api.post(`/invoices/${selected.id}/payment`, { amount: parseFloat(payment.amount), payment_mode: payment.payment_mode });
      setShowPayment(false); load();
    } catch(e:any) { alert(e?.response?.data?.error?.message || 'Failed'); }
    finally { setSaving(false); }
  }

  async function downloadPdf(id: number, num: string) {
    const r = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([r.data]));
    const a = document.createElement('a'); a.href = url; a.download = `Invoice-${num}.pdf`; a.click();
  }

  return (
    <AppLayout>
      <PageHeader title="Billing & Invoices" subtitle="Manage payments and invoices" icon={<Receipt size={20} />} />
      <div style={{ padding: '14px 40px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6 }}>
        {['','issued','partial','paid','cancelled'].map(s => (
          <button key={s} onClick={() => setFilter(s)} style={{ padding: '5px 14px', borderRadius: 20, fontSize: 12, border: '1px solid', cursor: 'pointer', background: filter === s ? 'var(--accent)' : 'transparent', borderColor: filter === s ? 'var(--accent)' : 'var(--border)', color: filter === s ? 'white' : 'var(--text-muted)' }}>
            {s || 'All'}
          </button>
        ))}
      </div>
      <div style={{ padding: 40 }}>
        {loading ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>Loading…</div> :
        invoices.length === 0 ? <EmptyState icon="🧾" title="No invoices found" /> : (
          <div className="card">
            <table>
              <thead><tr><th>Invoice</th><th>Guest</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead>
              <tbody>
                {invoices.map((inv: any) => (
                  <tr key={inv.id}>
                    <td><span style={{ fontFamily: 'monospace', color: 'var(--accent-light)', fontWeight: 600, fontSize: 13 }}>{inv.invoice_number}</span></td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{inv.guest_name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{inv.guest_phone}</div>
                    </td>
                    <td style={{ fontWeight: 600 }}>{formatCurrency(inv.total_amount)}</td>
                    <td style={{ color: 'var(--success)' }}>{formatCurrency(inv.paid_amount)}</td>
                    <td style={{ color: inv.balance_due > 0 ? 'var(--danger)' : 'var(--success)', fontWeight: 600 }}>{formatCurrency(inv.balance_due)}</td>
                    <td><StatusBadge status={inv.status} /></td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 13 }}>{formatDate(inv.created_at)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {inv.balance_due > 0 && (
                          <button onClick={() => { setSelected(inv); setPayment({ amount: String(inv.balance_due), payment_mode: 'cash' }); setShowPayment(true); }} style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981', border: 'none', borderRadius: 6, padding: '4px 8px', fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}>
                            <CreditCard size={11} /> Pay
                          </button>
                        )}
                        <button onClick={() => downloadPdf(inv.id, inv.invoice_number)} style={{ background: 'rgba(99,102,241,0.15)', color: 'var(--accent-light)', border: 'none', borderRadius: 6, padding: '4px 8px', fontSize: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}>
                          <Download size={11} /> PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Modal open={showPayment} onClose={() => setShowPayment(false)} title="Record Payment"
        footer={<><button className="btn-ghost" onClick={() => setShowPayment(false)}>Cancel</button><button className="btn-primary" onClick={recordPayment} disabled={saving}>{saving ? 'Saving…' : 'Record'}</button></>}>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>Invoice: <strong>{selected?.invoice_number}</strong> · Balance: <strong style={{ color: 'var(--danger)' }}>{formatCurrency(selected?.balance_due || 0)}</strong></p>
        <Field label="Amount (₹)" required><input type="number" value={payment.amount} onChange={e => setPayment(p => ({...p, amount: e.target.value}))} /></Field>
        <Field label="Payment Mode">
          <select value={payment.payment_mode} onChange={e => setPayment(p => ({...p, payment_mode: e.target.value}))}>
            <option value="cash">Cash</option><option value="upi">UPI</option>
            <option value="card">Card</option><option value="net_banking">Net Banking</option>
          </select>
        </Field>
      </Modal>
    </AppLayout>
  );
}
