import { useEffect, useState } from 'react';
import { Key, Plus, Trash2, Ban, Copy, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';

interface ApiKey {
  id: string;
  name: string;
  key: string;
  isActive: boolean;
  lastUsedAt?: string;
  createdAt: string;
}

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [justCreated, setJustCreated] = useState<ApiKey | null>(null);
  const [copied, setCopied] = useState(false);

  async function load() {
    try {
      const { data } = await api.get('/api-keys');
      setKeys(data.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const { data } = await api.post('/api-keys', { name: newName.trim() });
      setJustCreated(data.data);
      setShowNew(false);
      setNewName('');
      load();
    } catch {
      toast.error('Failed to create API key');
    } finally {
      setCreating(false);
    }
  }

  async function revoke(id: string) {
    if (!confirm('Revoke this API key? It will stop working immediately.')) return;
    await api.patch(`/api-keys/${id}/revoke`);
    toast.success('API key revoked');
    load();
  }

  async function deleteKey(id: string) {
    if (!confirm('Delete this API key permanently?')) return;
    await api.delete(`/api-keys/${id}`);
    toast.success('API key deleted');
    load();
  }

  function copyKey(key: string) {
    navigator.clipboard.writeText(key);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">API Keys</h1>
          <p className="text-sm text-gray-500 mt-0.5">Use these keys to authenticate with the KazeSend API</p>
        </div>
        <button
          onClick={() => { setShowNew(true); setJustCreated(null); }}
          className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={16} /> New key
        </button>
      </div>

      {/* Create form */}
      {showNew && (
        <form onSubmit={create} className="bg-white border border-gray-200 rounded-xl p-4 mb-4 flex gap-3 items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-600 mb-1">Key name</label>
            <input
              autoFocus
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="e.g. Production server"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="submit"
            disabled={creating || !newName.trim()}
            className="bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            {creating ? 'Creating…' : 'Create'}
          </button>
          <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700">
            Cancel
          </button>
        </form>
      )}

      {/* Newly created key — show once */}
      {justCreated && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-4">
          <p className="text-sm font-medium text-emerald-800 mb-2">Key created — copy it now. You won't see it again.</p>
          <div className="flex items-center gap-2 bg-white border border-emerald-200 rounded-lg px-3 py-2">
            <code className="flex-1 text-xs text-gray-800 font-mono break-all">{justCreated.key}</code>
            <button onClick={() => copyKey(justCreated.key)} className="text-emerald-600 hover:text-emerald-800 flex-shrink-0">
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
          </div>
        </div>
      )}

      {/* Keys list */}
      <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
        {loading ? (
          <div className="p-8 text-center text-gray-400 text-sm">Loading…</div>
        ) : keys.length === 0 ? (
          <div className="p-8 text-center">
            <Key size={32} className="text-gray-200 mx-auto mb-2" />
            <p className="text-gray-400 text-sm">No API keys yet</p>
          </div>
        ) : (
          keys.map(k => (
            <div key={k.id} className="flex items-center gap-4 px-4 py-3">
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${k.isActive ? 'bg-emerald-500' : 'bg-gray-300'}`} />
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${k.isActive ? 'text-gray-900' : 'text-gray-400 line-through'}`}>{k.name}</p>
                <p className="text-xs text-gray-400 font-mono">{k.key.slice(0, 16)}…</p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-xs text-gray-400">
                  {k.lastUsedAt ? `Last used ${new Date(k.lastUsedAt).toLocaleDateString()}` : 'Never used'}
                </p>
                <p className="text-xs text-gray-300">Created {new Date(k.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {k.isActive && (
                  <button
                    onClick={() => revoke(k.id)}
                    title="Revoke"
                    className="p-1.5 text-gray-400 hover:text-yellow-600 hover:bg-yellow-50 rounded-lg transition-colors"
                  >
                    <Ban size={15} />
                  </button>
                )}
                <button
                  onClick={() => deleteKey(k.id)}
                  title="Delete"
                  className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mt-4 p-4 bg-gray-50 rounded-xl text-xs text-gray-500">
        <p className="font-medium text-gray-700 mb-1">Usage</p>
        <p>Include your API key in the <code className="bg-gray-200 px-1 rounded">Authorization</code> header:</p>
        <code className="block mt-1 bg-white border border-gray-200 rounded px-2 py-1 font-mono">Authorization: Bearer ks_live_…</code>
      </div>
    </div>
  );
}
