import { useEffect, useState } from 'react';
import { Settings, Plus, Copy, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';

interface WAAccount {
  id: string;
  displayName: string;
  phoneNumber: string;
  phoneNumberId: string;
  wabaId: string;
  isActive: boolean;
  webhookVerifyToken: string;
}

export default function SettingsPage() {
  const [accounts, setAccounts] = useState<WAAccount[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [copied, setCopied] = useState('');
  const [form, setForm] = useState({
    phoneNumberId: '',
    wabaId: '',
    displayName: '',
    phoneNumber: '',
    accessToken: '',
  });

  async function loadAccounts() {
    const { data } = await api.get('/whatsapp-accounts');
    setAccounts(data.data);
  }

  useEffect(() => { loadAccounts(); }, []);

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/whatsapp-accounts', form);
      toast.success('WhatsApp account connected!');
      setShowAdd(false);
      setForm({ phoneNumberId: '', wabaId: '', displayName: '', phoneNumber: '', accessToken: '' });
      loadAccounts();
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed');
    }
  }

  function copyToken(token: string, id: string) {
    navigator.clipboard.writeText(token);
    setCopied(id);
    setTimeout(() => setCopied(''), 2000);
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 text-sm mt-0.5">Manage your WhatsApp accounts and configurations</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-semibold text-gray-900">WhatsApp Accounts</h2>
            <p className="text-sm text-gray-500 mt-0.5">Connected phone numbers via Meta Cloud API</p>
          </div>
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            <Plus size={16} /> Connect number
          </button>
        </div>

        {accounts.length === 0 ? (
          <div className="border-2 border-dashed border-gray-200 rounded-lg p-8 text-center">
            <Settings size={32} className="text-gray-300 mx-auto mb-2" />
            <p className="text-gray-500 text-sm">No WhatsApp accounts connected</p>
            <p className="text-gray-400 text-xs mt-1">Connect your first phone number to start sending messages</p>
          </div>
        ) : (
          <div className="space-y-3">
            {accounts.map((a) => (
              <div key={a.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${a.isActive ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                  <div>
                    <p className="font-medium text-sm text-gray-900">{a.displayName}</p>
                    <p className="text-xs text-gray-500">{a.phoneNumber} · ID: {a.phoneNumberId}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-right mr-2">
                    <p className="text-xs text-gray-500 mb-1">Webhook verify token</p>
                    <div className="flex items-center gap-1">
                      <code className="text-xs bg-gray-100 px-2 py-0.5 rounded font-mono">
                        {a.webhookVerifyToken.substring(0, 12)}…
                      </code>
                      <button
                        onClick={() => copyToken(a.webhookVerifyToken, a.id)}
                        className="p-1 text-gray-400 hover:text-gray-600"
                      >
                        {copied === a.id ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Webhook instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-blue-900 mb-2">Webhook Configuration</h3>
        <p className="text-sm text-blue-700 mb-3">Configure this URL in your Meta App webhook settings:</p>
        <code className="block bg-white border border-blue-200 rounded px-3 py-2 text-xs text-blue-900 font-mono">
          https://kazesend.com/webhook/whatsapp
        </code>
        <p className="text-xs text-blue-600 mt-2">Subscribe to: <strong>messages</strong> field on <strong>whatsapp_business_account</strong></p>
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md mx-4">
            <h2 className="text-lg font-bold text-gray-900 mb-5">Connect WhatsApp Number</h2>
            <form onSubmit={addAccount} className="space-y-4">
              {[
                { key: 'phoneNumberId', label: 'Phone Number ID', placeholder: '1037627959442725' },
                { key: 'wabaId', label: 'WhatsApp Business Account ID', placeholder: '27666150692973518' },
                { key: 'displayName', label: 'Display Name', placeholder: 'KazeSend' },
                { key: 'phoneNumber', label: 'Phone Number', placeholder: '+91 84520 45979' },
                { key: 'accessToken', label: 'Access Token', placeholder: 'EAAc…' },
              ].map(({ key, label, placeholder }) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                  <input
                    type={key === 'accessToken' ? 'password' : 'text'}
                    value={form[key as keyof typeof form]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    placeholder={placeholder}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              ))}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="flex-1 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-semibold">Connect</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
