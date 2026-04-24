import { useEffect, useState } from 'react';
import { Outlet, Navigate, useLocation, NavLink } from 'react-router-dom';
import { Menu, LayoutDashboard, MessageSquare, Users, MoreHorizontal } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import Sidebar from './Sidebar';

const bottomNav = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Home' },
  { to: '/conversations', icon: MessageSquare, label: 'Inbox' },
  { to: '/contacts', icon: Users, label: 'Contacts' },
];

export default function AppLayout() {
  const { isAuthenticated, user, rehydrating, rehydrate } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const isConversations = location.pathname === '/conversations';

  useEffect(() => {
    if (isAuthenticated && !user) rehydrate();
  }, [isAuthenticated, user, rehydrate]);

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (rehydrating || (isAuthenticated && !user)) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — always visible on desktop, slide-in on mobile */}
      <div className={`fixed left-0 top-0 h-screen z-40 transition-transform duration-200 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}>
        <Sidebar onClose={() => setSidebarOpen(false)} />
      </div>

      <main className="flex-1 md:ml-64 flex flex-col h-screen">
        {/* Mobile top bar — always visible on mobile */}
        <div className="md:hidden bg-white border-b border-gray-200 px-4 h-14 flex items-center gap-3 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg -ml-1"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-emerald-500 rounded flex items-center justify-center flex-shrink-0">
              <svg viewBox="0 0 130 130" width="17" height="17">
                <path d="M32 28 h66 a14 14 0 0 1 14 14 v42 a14 14 0 0 1 -14 14 h-38 l-22 18 v-18 h-6 a14 14 0 0 1 -14 -14 v-42 a14 14 0 0 1 14 -14 z" fill="#fff"/>
                <path d="M56 46 v42 M56 66 L78 46 M56 66 L80 88" stroke="#10B981" strokeWidth="6" strokeLinecap="round" fill="none"/>
              </svg>
            </div>
            <span className="font-bold text-gray-900 text-sm">KazeSend</span>
          </div>
        </div>

        {/* Page content */}
        <div className={`flex-1 flex flex-col min-h-0 ${isConversations ? 'overflow-hidden' : 'overflow-auto'}`}>
          <Outlet />
        </div>

        {/* Mobile bottom navigation */}
        <nav
          className="md:hidden bg-white border-t border-gray-200 flex-shrink-0 flex items-stretch"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          {bottomNav.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-emerald-600' : 'text-gray-400'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={21} strokeWidth={isActive ? 2.2 : 1.8} />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
          <button
            onClick={() => setSidebarOpen(true)}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium text-gray-400"
          >
            <MoreHorizontal size={21} strokeWidth={1.8} />
            <span>More</span>
          </button>
        </nav>
      </main>
    </div>
  );
}
