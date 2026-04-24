import { useEffect, useState } from 'react';
import { Zap, Plus, Pencil, Trash2, X, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';

interface QuickReply {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

export default function QuickRepliesPage() {
  const [replies, setReplies] = useState<QuickReply[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', body: '' });
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get('/quick-replies');
      setReplies(data.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function startEdit(r: QuickReply) {
    setEditingId(r.id);
    setForm({ title: r.title, body: r.body });
    setShowAdd(false);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm({ title: '', body: '' });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingId) {
        const { data } = await api.put(`/quick-replies/${editingId}`, form);
        setReplies(prev => prev.map(r => r.id === editingId ? data.data : r));
        setEditingId(null);
        toast.success('Updated');
      } else {
        const { data } = await api.post('/quick-replies', form);
        setReplies(prev => [...prev, data.data]);
        setShowAdd(false);
        toast.success('Quick reply created');
      }
      setForm({ title: '', body: '' });
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteReply(id: string) {
    if (!confirm('Delete this quick reply?')) return;
    try {
      await api.delete(`/quick-replies/${id}`);
      setReplies(prev => prev.filter(r => r.id !== id));
      toast.success('Deleted');
    } catch {
      toast.error('Failed to delete');
    }
  }

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Quick Replies</h1>
          <p className="text-gray-500 text-sm mt-0.5">Saved responses — type <code className="bg-gray-100 px-1 rounded text-xs">/</code> in any conversation to use them</p>
        </div>
        <button
          onClick={() => { setShowAdd(true); setEditingId(null); setForm({ title: '', body: '' }); }}
          className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors"
        >
          <Plus size={16} /> New Quick Reply
        </button>
      </div>

      {(showAdd || editingId) && (
        <div className="bg-white border border-emerald-200 rounded-xl p-5 mb-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">{editingId ? 'Edit Quick Reply' : 'New Quick Reply'}</h3>
          <form onSubmit={save} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Shortcut / Title</label>
              <input
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                placeholder="e.g. greeting, pricing, support"
                required
                maxLength={100}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Message Body</label>
              <textarea
                value={form.body}
                onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
                placeholder="Hello! Thanks for reaching out. How can I help you today?"
                required
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={editingId ? cancelEdit : () => setShowAdd(false)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">
                <X size={14} className="inline mr-1" />Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white rounded-lg text-sm font-semibold flex items-center gap-2">
                {submitting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check size={14} />}
                {submitting ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading…</div>
      ) : replies.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <Zap size={40} className="text-gray-200 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No quick replies yet</p>
          <p className="text-gray-400 text-sm mt-1">Save common responses to reply faster</p>
        </div>
      ) : (
        <div className="space-y-2">
          {replies.map((r) => (
            <div key={r.id} className={`bg-white border rounded-xl p-4 flex items-start gap-4 ${editingId === r.id ? 'border-emerald-300' : 'border-gray-200'}`}>
              <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                <Zap size={15} className="text-yellow-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900">{r.title}</p>
                <p className="text-sm text-gray-500 mt-0.5 whitespace-pre-wrap">{r.body}</p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={() => startEdit(r)} className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded transition-colors">
                  <Pencil size={14} />
                </button>
                <button onClick={() => deleteReply(r.id)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
