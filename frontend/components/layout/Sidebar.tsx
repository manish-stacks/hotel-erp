'use client';
// components/layout/Sidebar.tsx — navy "lobby desk" panel against the white floor
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import {
  LayoutDashboard, BedDouble, CalendarCheck, Users, UtensilsCrossed,
  ChefHat, Package, Receipt, UserCog, Shirt, BarChart3, Settings,
  LogOut, Crown, Droplets, ScrollText,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/dashboard',    label: 'Dashboard',    icon: LayoutDashboard, module: 'dashboard' },
  { href: '/rooms',        label: 'Rooms',        icon: BedDouble,       module: 'rooms' },
  { href: '/bookings',     label: 'Reservations', icon: CalendarCheck,   module: 'bookings' },
  { href: '/guests',       label: 'Guests',       icon: Users,           module: 'guests' },
  { href: '/restaurant',   label: 'Restaurant',   icon: UtensilsCrossed, module: 'restaurant' },
  { href: '/kitchen',      label: 'Kitchen / KOT',icon: ChefHat,         module: 'kitchen' },
  { href: '/inventory',    label: 'Inventory',    icon: Package,         module: 'inventory' },
  { href: '/billing',      label: 'Billing',      icon: Receipt,         module: 'billing' },
  { href: '/staff',        label: 'Staff',        icon: UserCog,         module: 'staff' },
  { href: '/housekeeping', label: 'Housekeeping', icon: Shirt,           module: 'rooms' },
  { href: '/laundry',      label: 'Laundry',      icon: Droplets,        module: 'bookings' },
  { href: '/reports',      label: 'Reports',      icon: BarChart3,       module: 'reports' },
  { href: '/logs',         label: 'System Logs',  icon: ScrollText,      module: 'settings' },
  { href: '/settings',     label: 'Settings',     icon: Settings,        module: 'settings' },
];

const ROLE_LABELS: Record<string, string> = {
  owner: 'Owner', manager: 'Manager', receptionist: 'Receptionist',
  cashier: 'Cashier', waiter: 'Waiter', chef: 'Chef',
  housekeeping: 'Housekeeping', accountant: 'Accountant',
};

export default function Sidebar() {
  const pathname = usePathname();
  const { user, logout, hasPermission } = useAuth();

  return (
    <aside
      className="fixed left-0 top-0 z-40 flex min-h-screen w-64 flex-col"
      style={{ background: 'var(--navy)' }}
    >
      {/* Logo */}
      <div className="border-b border-white/10 px-6 py-7">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/15">
            <Crown size={19} style={{ color: 'var(--accent-light)' }} />
          </div>
          <div>
            <div className="font-display text-[17px] font-semibold leading-none text-white">LuxStay</div>
            <div className="mt-1 text-[10px] tracking-[0.18em] text-white/40">HOTEL ERP</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-5">
        {NAV_ITEMS.map(({ href, label, icon: Icon, module }) => {
          if (user && !hasPermission(module, 'view')) return null;
          const active = pathname.startsWith(href);
          return (
            <Link key={href} href={href} className="block no-underline">
              <div
                className={`mb-1 flex items-center gap-3 rounded-lg border-l-2 px-3.5 py-2.5 text-[13.5px] transition-colors
                  ${active
                    ? 'border-[var(--accent)] bg-white/[0.06] font-semibold text-[var(--accent-light)]'
                    : 'border-transparent font-normal text-white/55 hover:bg-white/[0.04] hover:text-white/85'
                  }`}
              >
                <Icon size={16} />
                {label}
              </div>
            </Link>
          );
        })}
      </nav>

      {/* User section */}
      {user && (
        <div className="border-t border-white/10 px-3 py-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.05] px-3.5 py-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-[var(--navy)]"
              style={{ background: 'var(--accent-light)' }}
            >
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="overflow-hidden text-ellipsis whitespace-nowrap text-[13px] font-semibold text-white">
                {user.name}
              </div>
              <div className="text-[11px] font-medium text-[var(--accent-light)]">
                {ROLE_LABELS[user.role] || user.role}
              </div>
            </div>
            <button
              onClick={logout}
              title="Logout"
              className="flex items-center rounded-md p-1 text-white/40 transition-colors hover:text-white"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
