import { useEffect, useState, useRef } from 'react';
import { Users, Plus, Search, Trash2, Upload, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';

interface Contact {
  id: string;
  phone: string;
  name?: string;
  email?: string;
  tags: string[];
  createdAt: string;
}

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const LIMIT = 50;
  const [showCreate, setShowCreate] = useState(false);
  const [editContact, setEditContact] = useState<Contact | null>(null);
  const [form, setForm] = useState({ phone: '', name: '', email: '' });
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function load(q?: string, p = page) {
    setLoading(true);
    try {
      const { data } = await api.get('/contacts', { params: { search: q, limit: LIMIT, page: p } });
      setContacts(data.data.contacts);
      setTotal(data.data.total);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(search, page); }, [page]); // eslint-disable-line

  useEffect(() => {
    setPage(1);
    const t = setTimeout(() => load(search, 1), 300);
    return () => clearTimeout(t);
  }, [search]); // eslint-disable-line

  async function createContact(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/contacts', form);
      toast.success('Contact created');
      setShowCreate(false);
      setForm({ phone: '', name: '', email: '' });
      load(search, page);
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed');
    }
  }

  async function importCSV(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
      const isHeader = lines[0].toLowerCase().includes('phone');
      const rows = isHeader ? lines.slice(1) : lines;
      const contacts = rows.map(row => {
        const [phone, name, email] = row.split(',').map(s => s.trim().replace(/^["']|["']$/g, ''));
        return { phone, name: name || undefined, email: email || undefined };
      }).filter(r => r.phone);
      await api.post('/contacts/import', { contacts });
      toast.success(`Imported ${contacts.length} contacts`);
      load(search);
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Import failed');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function updateContact(e: React.FormEvent) {
    e.preventDefault();
    if (!editContact) return;
    try {
      await api.patch(`/contacts/${editContact.id}`, form);
      toast.success('Contact updated');
      setEditContact(null);
      setForm({ phone: '', name: '', email: '' });
      load(search, page);
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed');
    }
  }

  async function deleteContact(id: string) {
    if (!confirm('Delete this contact?')) return;
    await api.delete(`/contacts/${id}`);
    toast.success('Deleted');
    load(search, page);
  }

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Contacts</h1>
          <p className="text-gray-500 text-sm mt-0.5">{total} total contacts</p>
        </div>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={importCSV} />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={importing}
            className="flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold px-3 py-2 rounded-lg border border-gray-200 transition-colors disabled:opacity-50"
          >
            <Upload size={15} /> <span className="hidden sm:inline">{importing ? 'Importing…' : 'Import CSV'}</span>
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-3 py-2 rounded-lg transition-colors"
          >
            <Plus size={15} /> <span className="hidden sm:inline">Add contact</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-3 md:p-4 border-b border-gray-100">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search contacts…"
              className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-400">Loading…</div>
        ) : contacts.length === 0 ? (
          <div className="p-12 text-center">
            <Users size={40} className="text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No contacts yet</p>
            <p className="text-gray-400 text-sm mt-1">Add your first contact to get started</p>
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-gray-50">
              {contacts.map((c) => (
                <div key={c.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="w-9 h-9 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 font-semibold text-sm flex-shrink-0">
                    {(c.name || c.phone)[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">{c.name || '—'}</p>
                    <p className="text-xs text-gray-500">{c.phone}</p>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <button onClick={() => { setEditContact(c); setForm({ phone: c.phone, name: c.name || '', email: c.email || '' }); }} className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded">
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => deleteContact(c.id)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {/* Desktop table */}
            <table className="hidden md:table w-full">
              <thead>
                <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wide border-b border-gray-100">
                  <th className="px-4 py-3">Name / Phone</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Tags</th>
                  <th className="px-4 py-3">Added</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 text-sm">{c.name || '—'}</p>
                      <p className="text-xs text-gray-500">{c.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{c.email || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-wrap">
                        {c.tags.map((t) => (
                          <span key={t} className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">{t}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{new Date(c.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => { setEditContact(c); setForm({ phone: c.phone, name: c.name || '', email: c.email || '' }); }} className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded transition-colors">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => deleteContact(c.id)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <p className="text-xs text-gray-500">
              {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {total}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(p => p - 1)}
                disabled={page === 1}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-xs text-gray-600 px-2">Page {page} of {totalPages}</span>
              <button
                onClick={() => setPage(p => p + 1)}
                disabled={page >= totalPages}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {(showCreate || editContact) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md mx-4">
            <h2 className="text-lg font-bold text-gray-900 mb-5">{editContact ? 'Edit Contact' : 'Add Contact'}</h2>
            <form onSubmit={editContact ? updateContact : createContact} className="space-y-4">
              {[
                { key: 'phone', label: 'Phone *', type: 'text', placeholder: '+91 98765 43210', required: !editContact },
                { key: 'name', label: 'Name', type: 'text', placeholder: 'John Doe', required: false },
                { key: 'email', label: 'Email', type: 'email', placeholder: 'john@example.com', required: false },
              ].map(({ key, label, type, placeholder, required }) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                  <input
                    type={type}
                    value={form[key as keyof typeof form]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    placeholder={placeholder}
                    required={required}
                    disabled={key === 'phone' && !!editContact}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-gray-50 disabled:text-gray-400"
                  />
                </div>
              ))}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => { setShowCreate(false); setEditContact(null); setForm({ phone: '', name: '', email: '' }); }} className="flex-1 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50">Cancel</button>
                <button type="submit" className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-semibold">{editContact ? 'Save Changes' : 'Add Contact'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
