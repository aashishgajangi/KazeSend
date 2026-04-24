import { useEffect, useState } from 'react';
import { Tag, Plus, Pencil, Trash2, X, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';

interface Label { id: string; name: string; color: string; _count?: { conversationLabels: number } }

const COLORS = ['#ef4444','#f97316','#eab308','#22c55e','#06b6d4','#6366f1','#ec4899','#8b5cf6','#64748b'];

export default function LabelsPage() {
  const [labels, setLabels] = useState<Label[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', color: '#6366f1' });
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    try { const { data } = await api.get('/labels'); setLabels(data.data); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  function startEdit(l: Label) { setEditingId(l.id); setForm({ name: l.name, color: l.color }); setShowAdd(false); }
  function cancelEdit() { setEditingId(null); setForm({ name: '', color: '#6366f1' }); }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingId) {
        const { data } = await api.put(`/labels/${editingId}`, form);
        setLabels(prev => prev.map(l => l.id === editingId ? { ...l, ...data.data } : l));
        setEditingId(null);
        toast.success('Updated');
      } else {
        const { data } = await api.post('/labels', form);
        setLabels(prev => [...prev, data.data]);
        setShowAdd(false);
        toast.success('Label created');
      }
      setForm({ name: '', color: '#6366f1' });
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed');
    } finally { setSubmitting(false); }
  }

  async function del(id: string) {
    if (!confirm('Delete this label? It will be removed from all conversations.')) return;
    try {
      await api.delete(`/labels/${id}`);
      setLabels(prev => prev.filter(l => l.id !== id));
      toast.success('Deleted');
    } catch { toast.error('Failed to delete'); }
  }

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Labels</h1>
          <p className="text-gray-500 text-sm mt-0.5">Tag conversations to organize and filter them</p>
        </div>
        <button onClick={() => { setShowAdd(true); cancelEdit(); }}
          className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors">
          <Plus size={16} /> New Label
        </button>
      </div>

      {(showAdd || editingId) && (
        <div className="bg-white border border-emerald-200 rounded-xl p-5 mb-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">{editingId ? 'Edit Label' : 'New Label'}</h3>
          <form onSubmit={save} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Label Name</label>
              <input
                autoFocus
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Support, Sales, Urgent"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-2">Color</label>
              <div className="flex items-center gap-2 flex-wrap">
                {COLORS.map(c => (
                  <button key={c} type="button" onClick={() => setForm(f => ({ ...f, color: c }))}
                    className={`w-7 h-7 rounded-full transition-transform ${form.color === c ? 'ring-2 ring-offset-1 ring-gray-500 scale-110' : 'hover:scale-105'}`}
                    style={{ backgroundColor: c }} />
                ))}
                <div className="w-7 h-7 rounded-full border-2 border-dashed border-gray-300 ml-1" style={{ backgroundColor: form.color }} />
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button type="submit" disabled={submitting}
                className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors">
                <Check size={14} /> {editingId ? 'Save Changes' : 'Create Label'}
              </button>
              <button type="button" onClick={() => { setShowAdd(false); cancelEdit(); }}
                className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors">
                <X size={14} /> Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? <div className="text-center py-12 text-gray-400">Loading…</div>
        : labels.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <Tag size={40} className="text-gray-200 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No labels yet</p>
            <p className="text-gray-400 text-sm mt-1">Create labels like "Support", "Sales", "Urgent" to tag conversations</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {labels.map(l => (
              <div key={l.id} className={`bg-white border rounded-xl p-4 flex items-center gap-3 ${editingId === l.id ? 'border-emerald-300' : 'border-gray-200'}`}>
                <div className="w-9 h-9 rounded-full flex-shrink-0" style={{ backgroundColor: l.color }} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{l.name}</p>
                  <p className="text-xs text-gray-400">{l._count?.conversationLabels ?? 0} conversations</p>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => startEdit(l)} className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded transition-colors"><Pencil size={14} /></button>
                  <button onClick={() => del(l.id)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}
