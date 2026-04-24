import { NavLink } from 'react-router-dom';
import {
  MessageSquare, Users, Megaphone, FileText,
  Settings, LayoutDashboard, Zap, LogOut, UsersRound, Tag, Key
} from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';

type NavItem = { to: string; icon: React.ElementType; label: string; roles?: string[] };

const nav: NavItem[] = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/conversations', icon: MessageSquare, label: 'Inbox' },
  { to: '/contacts', icon: Users, label: 'Contacts' },
  { to: '/campaigns', icon: Megaphone, label: 'Campaigns', roles: ['OWNER', 'ADMIN'] },
  { to: '/templates', icon: FileText, label: 'Templates', roles: ['OWNER', 'ADMIN'] },
  { to: '/quick-replies', icon: Zap, label: 'Quick Replies' },
  { to: '/labels', icon: Tag, label: 'Labels' },
  { to: '/team', icon: UsersRound, label: 'Team', roles: ['OWNER', 'ADMIN'] },
  { to: '/api-keys', icon: Key, label: 'API Keys', roles: ['OWNER', 'ADMIN'] },
  { to: '/settings', icon: Settings, label: 'Settings', roles: ['OWNER', 'ADMIN'] },
];

export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const { organization, user, clearAuth } = useAuthStore();
  const role = organization?.role || 'AGENT';
  const visibleNav = nav.filter(item => !item.roles || item.roles.includes(role));

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen">
      <div className="p-5 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <svg viewBox="0 0 130 130" width="22" height="22">
              <path d="M32 28 h66 a14 14 0 0 1 14 14 v42 a14 14 0 0 1 -14 14 h-38 l-22 18 v-18 h-6 a14 14 0 0 1 -14 -14 v-42 a14 14 0 0 1 14 -14 z" fill="#fff"/>
              <path d="M56 46 v42 M56 66 L78 46 M56 66 L80 88" stroke="#10B981" strokeWidth="6" strokeLinecap="round" fill="none"/>
            </svg>
          </div>
          <div>
            <p className="font-bold text-gray-900 text-sm">KazeSend</p>
            <p className="text-xs text-gray-500 truncate max-w-[140px]">{organization?.name}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {visibleNav.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-gray-200">
        <div className="flex items-center gap-3 px-3 py-2 mb-1">
          <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center text-xs font-bold text-gray-600">
            {user?.firstName?.[0]}{user?.lastName?.[0]}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{user?.firstName} {user?.lastName}</p>
            <p className="text-xs text-gray-500 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={clearAuth}
          className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
