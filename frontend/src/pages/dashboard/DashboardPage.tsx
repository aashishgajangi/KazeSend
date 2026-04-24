import { useEffect, useState } from 'react';
import { MessageSquare, Users, Megaphone, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';
import { useAuthStore } from '../../store/auth.store';

interface Stats {
  conversations: number;
  contacts: number;
  campaigns: number;
  messagesSent: number;
}

export default function DashboardPage() {
  const { user, organization } = useAuthStore();
  const [stats, setStats] = useState<Stats>({ conversations: 0, contacts: 0, campaigns: 0, messagesSent: 0 });

  useEffect(() => {
    api.get('/stats').then(({ data }) => {
      setStats(data.data);
    }).catch(() => toast.error('Failed to load dashboard stats'));
  }, []);

  const cards = [
    { label: 'Total Conversations', value: stats.conversations, icon: MessageSquare, color: 'bg-blue-50 text-blue-600' },
    { label: 'Contacts', value: stats.contacts, icon: Users, color: 'bg-emerald-50 text-emerald-600' },
    { label: 'Campaigns', value: stats.campaigns, icon: Megaphone, color: 'bg-purple-50 text-purple-600' },
    { label: 'Messages Sent', value: stats.messagesSent, icon: TrendingUp, color: 'bg-orange-50 text-orange-600' },
  ];

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Good morning, {user?.firstName} 👋
        </h1>
        <p className="text-gray-500 mt-1">{organization?.name} · WhatsApp Business Dashboard</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm text-gray-500 font-medium">{label}</p>
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
                <Icon size={18} />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900">{value.toLocaleString()}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Quick actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: 'New Conversation', href: '/conversations', color: 'bg-emerald-500 hover:bg-emerald-600' },
            { label: 'Import Contacts', href: '/contacts', color: 'bg-blue-500 hover:bg-blue-600' },
            { label: 'Create Campaign', href: '/campaigns', color: 'bg-purple-500 hover:bg-purple-600' },
          ].map(({ label, href, color }) => (
            <a
              key={label}
              href={href}
              className={`${color} text-white text-sm font-semibold py-3 px-4 rounded-lg text-center transition-colors`}
            >
              {label}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
