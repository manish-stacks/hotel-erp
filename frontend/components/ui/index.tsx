'use client';
// components/ui/index.tsx — shared UI primitives (LuxStay navy & brass theme)

import { ReactNode, ChangeEvent } from 'react';
import { X } from 'lucide-react';

// ── Page Header ───────────────────────────────────────────────
interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  icon?: ReactNode;
}
export function PageHeader({ title, subtitle, actions, icon }: PageHeaderProps) {
  return (
    <div className="border-b border-[var(--border)] bg-[var(--bg-secondary)] px-10 pb-7 pt-9">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {icon && (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-glow)] text-[var(--accent)]">
              {icon}
            </div>
          )}
          <div>
            <h1 className="font-display text-[26px] font-semibold leading-tight text-[var(--text-primary)]">{title}</h1>
            {subtitle && <p className="mt-1 text-[13px] text-[var(--text-muted)]">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex gap-2.5">{actions}</div>}
      </div>
    </div>
  );
}

// ── KPI Card ──────────────────────────────────────────────────
interface KpiCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: ReactNode;
  color?: string;
  trend?: { value: number; positive?: boolean };
}
export function KpiCard({ label, value, subtext, icon, color = 'var(--accent)', trend }: KpiCardProps) {
  return (
    <div className="card relative overflow-hidden p-7">
      <div
        className="pointer-events-none absolute -right-3 -top-3 h-24 w-24 rounded-full opacity-[0.08]"
        style={{ background: color }}
      />
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">{label}</p>
          <p className="font-display mt-2.5 text-[30px] font-bold leading-none text-[var(--text-primary)]">{value}</p>
          {subtext && <p className="mt-2 text-[13px] text-[var(--text-secondary)]">{subtext}</p>}
          {trend && (
            <p
              className="mt-2 text-xs font-medium"
              style={{ color: trend.positive ? 'var(--success)' : 'var(--danger)' }}
            >
              {trend.positive ? '▲' : '▼'} {Math.abs(trend.value)}%
            </p>
          )}
        </div>
        {icon && (
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
            style={{ background: `${color}1a`, color }}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Status Badge ──────────────────────────────────────────────
const STATUS_STYLES: Record<string, { bg: string; color: string }> = {
  available:   { bg: '#eaf6ef', color: '#0f7a52' },
  occupied:    { bg: '#fbeae8', color: '#b3382c' },
  reserved:    { bg: '#e9f0fa', color: '#2b5a9e' },
  cleaning:    { bg: '#faf1e0', color: '#b8740b' },
  maintenance: { bg: '#f1efe9', color: '#7a7e6e' },
  confirmed:   { bg: '#eaf6ef', color: '#0f7a52' },
  checked_in:  { bg: '#e9f0fa', color: '#2b5a9e' },
  checked_out: { bg: '#f1efe9', color: '#7a7e6e' },
  cancelled:   { bg: '#fbeae8', color: '#b3382c' },
  pending:     { bg: '#faf1e0', color: '#b8740b' },
  paid:        { bg: '#eaf6ef', color: '#0f7a52' },
  partial:     { bg: '#faf1e0', color: '#b8740b' },
  issued:      { bg: '#e9f0fa', color: '#2b5a9e' },
  new:         { bg: '#f7f0df', color: '#b8860b' },
  preparing:   { bg: '#faf1e0', color: '#b8740b' },
  ready:       { bg: '#eaf6ef', color: '#0f7a52' },
  served:      { bg: '#f1efe9', color: '#7a7e6e' },
  accepted:    { bg: '#e9f0fa', color: '#2b5a9e' },
  present:     { bg: '#eaf6ef', color: '#0f7a52' },
  absent:      { bg: '#fbeae8', color: '#b3382c' },
  half_day:    { bg: '#faf1e0', color: '#b8740b' },
  regular:     { bg: '#f1efe9', color: '#7a7e6e' },
  vip:         { bg: '#faf1e0', color: '#b8740b' },
  platinum:    { bg: '#f7f0df', color: '#b8860b' },
  // Laundry
  collected:   { bg: '#e9f0fa', color: '#2b5a9e' },
  in_wash:     { bg: '#faf1e0', color: '#b8740b' },
  delivered:   { bg: '#eaf6ef', color: '#0f7a52' },
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] || { bg: '#f1efe9', color: '#7a7e6e' };
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide"
      style={{ background: style.bg, color: style.color }}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

// ── Modal ─────────────────────────────────────────────────────
interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  width?: number;
  children: ReactNode;
  footer?: ReactNode;
}
export function Modal({ open, onClose, title, width = 560, children, footer }: ModalProps) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal animate-fade-in" style={{ maxWidth: width }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-5">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
          <button
            onClick={onClose}
            className="flex rounded-md p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2.5 border-t border-[var(--border)] px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Form field ────────────────────────────────────────────────
interface FieldProps {
  label: string;
  required?: boolean;
  children: ReactNode;
  hint?: string;
}
export function Field({ label, required, children, hint }: FieldProps) {
  return (
    <div className="mb-5">
      <label>
        {label}
        {required && <span className="ml-0.5 text-[var(--danger)]">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
}

// ── Empty state ───────────────────────────────────────────────
export function EmptyState({ icon, title, description }: { icon?: ReactNode; title: string; description?: string }) {
  return (
    <div className="px-6 py-20 text-center text-[var(--text-muted)]">
      {icon && <div className="mb-4 text-5xl">{icon}</div>}
      <p className="font-display mb-2 text-lg font-semibold text-[var(--text-secondary)]">{title}</p>
      {description && <p className="text-[13px]">{description}</p>}
    </div>
  );
}

// ── Loading spinner ───────────────────────────────────────────
export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <div
      className="animate-spin rounded-full border-2 border-[var(--border)]"
      style={{ width: size, height: size, borderTopColor: 'var(--accent)' }}
    />
  );
}

// ── Photo / document capture ──────────────────────────────────
// Reads a chosen (or camera-captured) image as a base64 data URL.
// Works on mobile: `capture="environment"` opens the rear camera.
interface PhotoInputProps {
  label: string;
  value?: string | null;                 // data URL or existing /uploads path
  onChange: (dataUrl: string | null) => void;
  required?: boolean;
}
export function PhotoInput({ label, value, onChange, required }: PhotoInputProps) {
  const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1$/, '') || '';
  const preview = value
    ? (value.startsWith('data:') ? value : `${API}${value}`)
    : null;

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result as string);
    reader.readAsDataURL(file);
  }

  return (
    <div className="mb-5">
      <label>
        {label}{required && <span className="ml-0.5 text-[var(--danger)]">*</span>}
      </label>
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 12,
          border: '1px dashed var(--border)', borderRadius: 10, padding: 10,
          background: 'var(--bg-secondary)',
        }}
      >
        <div style={{
          width: 72, height: 52, borderRadius: 8, overflow: 'hidden', flexShrink: 0,
          background: 'var(--bg-hover)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', fontSize: 11, color: 'var(--text-muted)',
        }}>
          {preview
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={preview} alt={label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : 'No image'}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label className="btn-ghost" style={{ padding: '6px 12px', fontSize: 12, margin: 0 }}>
            {preview ? 'Replace' : 'Upload'}
            <input type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
          </label>
          <label className="btn-ghost" style={{ padding: '6px 12px', fontSize: 12, margin: 0 }}>
            Camera
            <input type="file" accept="image/*" capture="environment" onChange={handleFile} style={{ display: 'none' }} />
          </label>
          {preview && (
            <button type="button" className="btn-ghost" style={{ padding: '6px 12px', fontSize: 12 }}
              onClick={() => onChange(null)}>Remove</button>
          )}
        </div>
      </div>
    </div>
  );
}
