import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';
import {
  LayoutDashboard, Users, FolderKanban, Headphones,
  Package, Wifi, DollarSign, ShoppingCart, FileText,
  BarChart3, Settings,   UserCircle, Building2, FileSpreadsheet,
  Calendar, Bell, ClipboardList, Clock, ChevronLeft, ChevronRight, User, PenSquare, Receipt, Truck, Mail, Wallet,
} from 'lucide-react';

const menuItems = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['super_admin', 'ceo', 'managing_director', 'accountant', 'engineer', 'marketing_officer'] },
  { path: '/profile', label: 'Profile', icon: User, roles: ['super_admin', 'ceo', 'managing_director', 'accountant', 'engineer', 'marketing_officer', 'customer'] },
  { path: '/crm', label: 'CRM', icon: Users, roles: ['super_admin', 'ceo', 'managing_director', 'marketing_officer'] },
  { path: '/projects', label: 'Projects', icon: FolderKanban, roles: ['super_admin', 'ceo', 'managing_director', 'engineer', 'customer'] },
  { path: '/tickets', label: 'Support', icon: Headphones, roles: ['super_admin', 'ceo', 'managing_director', 'engineer', 'customer'] },
  { path: '/employees', label: 'Employees', icon: UserCircle, roles: ['super_admin', 'ceo', 'managing_director'] },
  { path: '/attendance', label: 'Attendance', icon: Clock, roles: ['super_admin', 'ceo', 'managing_director'] },
  { path: '/inventory', label: 'Inventory', icon: Package, roles: ['super_admin', 'ceo', 'managing_director', 'accountant', 'engineer'] },
  { path: '/isp', label: 'ISP Management', icon: Wifi, roles: ['super_admin', 'ceo', 'managing_director'] },
  { path: '/finance', label: 'Finance', icon: DollarSign, roles: ['super_admin', 'ceo', 'managing_director', 'accountant', 'customer'] },
  { path: '/contracts', label: 'Contracts', icon: ClipboardList, roles: ['super_admin', 'ceo', 'managing_director', 'accountant', 'marketing_officer'] },
  { path: '/documents', label: 'Documents', icon: FileText, roles: ['super_admin', 'ceo', 'managing_director', 'engineer', 'marketing_officer', 'customer'] },
  { path: '/delivery-notes', label: 'Delivery Notes', icon: Truck, roles: ['super_admin', 'ceo', 'managing_director', 'accountant', 'engineer', 'marketing_officer'] },
  { path: '/calendar', label: 'Calendar', icon: Calendar, roles: ['super_admin', 'ceo', 'managing_director', 'engineer', 'marketing_officer'] },
  { path: '/letters', label: 'Official Letters', icon: PenSquare, roles: ['super_admin', 'ceo', 'managing_director', 'marketing_officer', 'accountant'] },
  { path: '/organization', label: 'Org Chart', icon: Building2, roles: ['super_admin', 'ceo', 'managing_director', 'accountant', 'engineer', 'marketing_officer'] },
  { path: '/reports', label: 'Reports', icon: BarChart3, roles: ['super_admin', 'ceo', 'managing_director', 'accountant'] },
  { path: '/vfd', label: 'TRA Receipts', icon: Receipt, roles: ['super_admin', 'ceo', 'managing_director', 'accountant'] },
  { path: '/mail', label: 'Mail', icon: Mail, roles: ['super_admin', 'ceo', 'managing_director', 'accountant', 'engineer', 'marketing_officer'] },
  { path: '/payroll', label: 'Payroll', icon: Wallet, roles: ['super_admin', 'ceo', 'managing_director', 'accountant', 'engineer', 'marketing_officer'] },
];

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export default function Sidebar({ mobileOpen, onClose, collapsed, onToggleCollapse }: SidebarProps) {
  const { user } = useAuth();
  const collapsedRail = collapsed && !mobileOpen;

  const filteredItems = menuItems.filter(
    (item) => user && item.roles.includes(user.role)
  );

  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] lg:hidden" onClick={onClose} />
      )}
      <aside
        className={cn(
          'fixed left-0 top-0 z-50 flex h-dvh flex-col border-r border-surface-200 bg-white pt-[env(safe-area-inset-top)] transition-all duration-300 dark:border-surface-700 dark:bg-surface-800',
          collapsedRail ? 'w-16' : 'w-[min(18rem,calc(100vw-3.5rem))] sm:w-64',
          'max-lg:transition-transform max-lg:duration-300',
          mobileOpen ? 'max-lg:translate-x-0' : 'max-lg:-translate-x-full'
        )}
      >
      <div className={cn('flex h-16 items-center overflow-hidden border-b border-surface-200 px-3 dark:border-surface-700', collapsedRail ? 'justify-center' : 'justify-between')}>
        {!collapsedRail ? (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <img src="/logo.png" alt="K-CONNECT" className="h-8 w-auto max-w-[92px] shrink-0 object-contain" />
              <span className="truncate text-sm font-bold tracking-tight text-surface-900 dark:text-surface-50">K-CONNECT</span>
            </div>
            <button onClick={onToggleCollapse} aria-label="Collapse sidebar" className="icon-btn hidden lg:inline-flex">
              <ChevronLeft size={18} />
            </button>
          </>
        ) : (
          <img src="/logo.png" alt="K-CONNECT" className="h-7 w-7 shrink-0 object-contain" />
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto overscroll-contain p-3">
        {filteredItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={onClose}
            className={({ isActive }) =>
              cn(
                'sidebar-link group',
                isActive && 'active',
                collapsedRail && 'justify-center px-2'
              )
            }
            title={collapsedRail ? item.label : undefined}
          >
            <item.icon size={20} className="shrink-0" />
            {!collapsedRail && <span className="truncate">{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-surface-200 p-3 dark:border-surface-700">
        {collapsedRail && (
          <button onClick={onToggleCollapse} aria-label="Expand sidebar" className="icon-btn mb-2 w-full">
            <ChevronRight size={18} />
          </button>
        )}
        {user && ['super_admin', 'ceo', 'managing_director', 'accountant', 'engineer', 'marketing_officer', 'customer'].includes(user.role) && (
          <NavLink
            to="/settings"
            onClick={onClose}
            className={({ isActive }) =>
              cn('sidebar-link', isActive && 'active', collapsedRail && 'justify-center px-2')
            }
            title={collapsedRail ? 'Settings' : undefined}
          >
            <Settings size={20} className="shrink-0" />
            {!collapsedRail && <span className="truncate">Settings</span>}
          </NavLink>
        )}
      </div>
      </aside>
    </>
  );
}
