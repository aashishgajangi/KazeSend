import { useEffect, useState } from 'react';
import { Megaphone, Plus, Play, Pause, Trash2, ChevronDown, ChevronUp, Eye, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';

interface Campaign {
  id: string;
  name: string;
  description?: string;
  status: string;
  totalCount: number;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  scheduledAt?: string;
  startedAt?: string;
  createdAt: string;
  templateId?: string;
}

interface Template {
  id: string;
  name: string;
  status: string;
  components: Array<{ type: string; text?: string }>;
}

interface Contact {
  id: string;
  phone: string;
  name?: string;
}

const statusColors: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  SCHEDULED: 'bg-blue-100 text-blue-700',
  RUNNING: 'bg-emerald-100 text-emerald-700',
  PAUSED: 'bg-yellow-100 text-yellow-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-red-100 text-red-700',
};

function fmtScheduled(iso: string): string {
  const d = new Date(iso);
  const now = Date.now();
  const diff = d.getTime() - now;
  if (diff > 0) {
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    if (h > 24) return `in ${Math.floor(h / 24)}d`;
    if (h > 0) return `in ${h}h ${m}m`;
    return `in ${m}m`;
  }
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailCampaign, setDetailCampaign] = useState<null | {
    id: string; name: string;
    recipients: Array<{ id: string; phone: string; name?: string; status: string; message?: { status: string; errorMessage?: string } }>;
  }>(null);

  // Form state
  const [form, setForm] = useState({
    name: '',
    messageType: 'TEXT' as 'TEXT' | 'TEMPLATE',
    description: '',
    templateId: '',
    scheduledAt: '',
    recipientMode: 'manual' as 'manual' | 'contacts',
    phonesRaw: '',
    selectedContacts: [] as string[],
    defaultVars: [] as string[],
  });

  const templateVarsCount = () => {
    const tpl = templates.find(t => t.id === form.templateId);
    const body = tpl?.components.find(c => c.type === 'BODY')?.text || '';
    const matches = body.match(/\{\{\d+\}\}/g) || [];
    return [...new Set(matches)].length;
  };

  function getTemplateVarLabels(): string[] {
    const tpl = templates.find(t => t.id === form.templateId);
    const body = tpl?.components.find(c => c.type === 'BODY')?.text || '';
    const matches = body.match(/\{\{(\d+)\}\}/g) || [];
    const nums = [...new Set(matches.map(m => parseInt(m.replace(/\D/g, ''))))].sort((a, b) => a - b);
    return nums.map(n => `{{${n}}}`);
  }

  async function openDetail(id: string) {
    const { data } = await api.get(`/campaigns/${id}`);
    setDetailCampaign(data.data);
  }

  function parseError(raw?: string): string {
    if (!raw) return '';
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr[0]?.error_data?.details) return arr[0].error_data.details;
      if (Array.isArray(arr) && arr[0]?.title) return arr[0].title;
    } catch {}
    return raw.substring(0, 120);
  }

  async function load() {
    setLoading(true);
    try {
      const [cRes, tRes, conRes] = await Promise.all([
        api.get('/campaigns'),
        api.get('/templates'),
        api.get('/contacts?limit=200'),
      ]);
      setCampaigns(cRes.data.data);
      setTemplates(tRes.data.data.filter((t: Template) => t.status === 'APPROVED'));
      setContacts(conRes.data.data.contacts);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function buildRecipients() {
    const varsCount = templateVarsCount();
    if (form.recipientMode === 'manual') {
      return form.phonesRaw
        .split('\n')
        .map(l => l.trim())
        .filter(Boolean)
        .map(line => {
          const parts = line.split(',').map(s => s.trim());
          const variables: Record<string, string> = {};
          for (let i = 2; i < parts.length; i++) {
            variables[String(i - 1)] = parts[i];
          }
          // Fill remaining from defaultVars if not provided per-line
          for (let i = 1; i <= varsCount; i++) {
            if (!variables[String(i)] && form.defaultVars[i - 1]) {
              variables[String(i)] = form.defaultVars[i - 1];
            }
          }
          return { phone: parts[0], name: parts[1] || undefined, variables };
        });
    }
    return form.selectedContacts.map(id => {
      const c = contacts.find(x => x.id === id)!;
      const variables: Record<string, string> = {};
      form.defaultVars.forEach((v, i) => { if (v) variables[String(i + 1)] = v; });
      return { phone: c.phone, name: c.name, variables };
    });
  }

  async function createCampaign(e: React.FormEvent) {
    e.preventDefault();
    const recipients = buildRecipients();
    if (recipients.length === 0) { toast.error('Add at least one recipient'); return; }

    const payload: Record<string, unknown> = {
      name: form.name,
      description: form.description || undefined,
      templateId: form.messageType === 'TEMPLATE' && form.templateId ? form.templateId : undefined,
      scheduledAt: form.scheduledAt || undefined,
      recipients,
    };

    try {
      await api.post('/campaigns', payload);
      setShowCreate(false);
      resetForm();
      load();
      if (form.scheduledAt) {
        const d = new Date(form.scheduledAt);
        toast.success(`Campaign scheduled for ${d.toLocaleString()}`);
      } else {
        toast.success('Campaign saved as draft');
      }
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed');
    }
  }

  async function createAndLaunch(e: React.FormEvent) {
    e.preventDefault();
    const recipients = buildRecipients();
    if (recipients.length === 0) { toast.error('Add at least one recipient'); return; }
    const payload: Record<string, unknown> = {
      name: form.name,
      description: form.description || undefined,
      templateId: form.messageType === 'TEMPLATE' && form.templateId ? form.templateId : undefined,
      recipients,
    };
    try {
      const { data } = await api.post('/campaigns', payload);
      await api.post(`/campaigns/${data.data.id}/launch`);
      toast.success('Campaign launched!');
      setShowCreate(false);
      resetForm();
      load();
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed');
    }
  }

  function resetForm() {
    setForm({ name: '', messageType: 'TEXT', description: '', templateId: '', scheduledAt: '', recipientMode: 'manual', phonesRaw: '', selectedContacts: [], defaultVars: [] });
  }

  async function launch(id: string) {
    try {
      await api.post(`/campaigns/${id}/launch`);
      toast.success('Campaign launched!');
      load();
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed');
    }
  }

  async function pause(id: string) {
    try {
      await api.post(`/campaigns/${id}/pause`);
      toast.success('Campaign paused');
      load();
    } catch {
      toast.error('Failed');
    }
  }

  async function deleteCampaign(id: string) {
    if (!confirm('Delete this campaign?')) return;
    try {
      await api.delete(`/campaigns/${id}`);
      toast.success('Deleted');
      load();
    } catch {
      toast.error('Failed');
    }
  }

  const varsCount = templateVarsCount();

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Campaigns</h1>
          <p className="text-gray-500 text-sm mt-0.5">Broadcast messages to your contacts</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-3 md:px-4 py-2.5 rounded-lg transition-colors"
        >
          <Plus size={16} /> <span className="hidden sm:inline">New campaign</span>
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading…</div>
      ) : campaigns.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <Megaphone size={40} className="text-gray-200 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No campaigns yet</p>
          <p className="text-gray-400 text-sm mt-1">Create your first broadcast campaign</p>
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {campaigns.map((c) => (
              <div key={c.id} className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{c.name}</p>
                    <span className={`inline-block mt-1 px-2 py-0.5 text-xs font-medium rounded-full ${statusColors[c.status] || 'bg-gray-100 text-gray-600'}`}>{c.status}</span>
                  </div>
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button onClick={() => openDetail(c.id)} className="p-1.5 text-blue-500 hover:bg-blue-50 rounded" title="View"><Eye size={14} /></button>
                    {(c.status === 'DRAFT' || c.status === 'PAUSED') && <button onClick={() => launch(c.id)} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded" title="Launch"><Play size={14} /></button>}
                    {c.status === 'RUNNING' && <button onClick={() => pause(c.id)} className="p-1.5 text-yellow-600 hover:bg-yellow-50 rounded" title="Pause"><Pause size={14} /></button>}
                    {(['DRAFT','SCHEDULED','COMPLETED','FAILED'] as string[]).includes(c.status) && <button onClick={() => deleteCampaign(c.id)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded" title="Delete"><Trash2 size={14} /></button>}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center mt-3">
                  <div className="bg-gray-50 rounded-lg py-1.5">
                    <p className="text-xs text-gray-400">Sent</p>
                    <p className="text-sm font-semibold text-gray-700">{c.sentCount}</p>
                  </div>
                  <div className="bg-emerald-50 rounded-lg py-1.5">
                    <p className="text-xs text-gray-400">Delivered</p>
                    <p className={`text-sm font-semibold ${c.deliveredCount > 0 ? 'text-emerald-600' : 'text-gray-400'}`}>{c.deliveredCount}</p>
                  </div>
                  <div className="bg-red-50 rounded-lg py-1.5">
                    <p className="text-xs text-gray-400">Failed</p>
                    <p className={`text-sm font-semibold ${c.failedCount > 0 ? 'text-red-500' : 'text-gray-400'}`}>{c.failedCount}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wide border-b border-gray-100">
                  <th className="px-4 py-3">Campaign</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Recipients</th>
                  <th className="px-4 py-3">Sent</th>
                  <th className="px-4 py-3">Delivered</th>
                  <th className="px-4 py-3">Failed</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {campaigns.map((c) => (
                  <>
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => setExpandedId(expandedId === c.id ? null : c.id)} className="text-gray-400 hover:text-gray-600">
                            {expandedId === c.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                          <p className="font-medium text-gray-900 text-sm">{c.name}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${statusColors[c.status] || 'bg-gray-100 text-gray-600'}`}>{c.status}</span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">{c.totalCount}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{c.sentCount}</td>
                      <td className="px-4 py-3 text-sm"><span className={c.deliveredCount > 0 ? 'text-emerald-600 font-medium' : 'text-gray-400'}>{c.deliveredCount}</span></td>
                      <td className="px-4 py-3 text-sm"><span className={c.failedCount > 0 ? 'text-red-500 font-medium' : 'text-gray-400'}>{c.failedCount}</span></td>
                      <td className="px-4 py-3 text-sm">
                        {c.scheduledAt ? <span className="text-blue-600 font-medium" title={new Date(c.scheduledAt).toLocaleString()}>{fmtScheduled(c.scheduledAt)}</span> : <span className="text-gray-400">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          <button onClick={() => openDetail(c.id)} className="p-1.5 text-blue-500 hover:bg-blue-50 rounded transition-colors" title="View recipients"><Eye size={14} /></button>
                          {(c.status === 'DRAFT' || c.status === 'PAUSED') && <button onClick={() => launch(c.id)} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded transition-colors" title="Launch"><Play size={14} /></button>}
                          {c.status === 'RUNNING' && <button onClick={() => pause(c.id)} className="p-1.5 text-yellow-600 hover:bg-yellow-50 rounded transition-colors" title="Pause"><Pause size={14} /></button>}
                          {(['DRAFT','SCHEDULED','COMPLETED','FAILED'] as string[]).includes(c.status) && <button onClick={() => deleteCampaign(c.id)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors" title="Delete"><Trash2 size={14} /></button>}
                        </div>
                      </td>
                    </tr>
                    {expandedId === c.id && (
                      <tr key={`${c.id}-detail`} className="bg-gray-50">
                        <td colSpan={8} className="px-8 py-3">
                          <div className="flex gap-8 text-sm text-gray-600">
                            <span>Created: <strong>{new Date(c.createdAt).toLocaleDateString()}</strong></span>
                            {c.startedAt && <span>Started: <strong>{new Date(c.startedAt).toLocaleString()}</strong></span>}
                            {c.description && <span>Message: <strong>{c.description}</strong></span>}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {detailCampaign && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">{detailCampaign.name} — Recipients</h2>
              <button onClick={() => setDetailCampaign(null)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X size={18} className="text-gray-500" />
              </button>
            </div>
            {/* Summary bar */}
            <div className="flex gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs">
              {(['READ','DELIVERED','SENT','FAILED','QUEUED'] as const).map(s => {
                const count = detailCampaign.recipients.filter(r => (r.message?.status || r.status) === s).length;
                if (!count) return null;
                const colors: Record<string, string> = {
                  READ: 'text-blue-600 font-semibold',
                  DELIVERED: 'text-emerald-600 font-semibold',
                  SENT: 'text-teal-600',
                  FAILED: 'text-red-600 font-semibold',
                  QUEUED: 'text-gray-500',
                };
                return <span key={s} className={colors[s]}>{s}: {count}</span>;
              })}
            </div>
            <div className="overflow-y-auto flex-1">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white border-b border-gray-100">
                  <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wide">
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Failure reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {detailCampaign.recipients.map(r => {
                    const msgStatus = r.message?.status || r.status;
                    const errReason = parseError(r.message?.errorMessage);
                    const statusColor =
                      msgStatus === 'READ' ? 'text-blue-600 bg-blue-50' :
                      msgStatus === 'DELIVERED' ? 'text-emerald-600 bg-emerald-50' :
                      msgStatus === 'SENT' ? 'text-teal-600 bg-teal-50' :
                      msgStatus === 'FAILED' ? 'text-red-600 bg-red-50' :
                      'text-gray-500 bg-gray-100';
                    return (
                      <tr key={r.id} className={`hover:bg-gray-50 ${msgStatus === 'FAILED' ? 'bg-red-50/30' : ''}`}>
                        <td className="px-4 py-3 font-mono text-xs text-gray-700">{r.phone}</td>
                        <td className="px-4 py-3 text-gray-600">{r.name || '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusColor}`}>
                            {msgStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs max-w-xs">
                          {errReason
                            ? <span className="text-red-600">{errReason}</span>
                            : <span className="text-gray-300">—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-900 mb-5">New Campaign</h2>
            <form onSubmit={createCampaign} className="space-y-4">

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Campaign Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Summer Sale 2026"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Message Type</label>
                <div className="flex gap-3">
                  {(['TEXT', 'TEMPLATE'] as const).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, messageType: t }))}
                      className={`flex-1 py-2 text-sm font-medium rounded-lg border transition-colors ${form.messageType === t ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                    >
                      {t === 'TEXT' ? 'Plain Text' : 'Template'}
                    </button>
                  ))}
                </div>
              </div>

              {form.messageType === 'TEXT' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                  <textarea
                    value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder={"Hello {{name}}, check out our latest offer!"}
                    rows={3}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                  />
                  <p className="text-xs text-gray-400 mt-1">Use {'{{name}}'} etc. for variables from recipient data</p>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Select Template</label>
                  {templates.length === 0 ? (
                    <p className="text-sm text-yellow-600 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                      No approved templates yet. <a href="/templates" className="underline">Create one first</a>.
                    </p>
                  ) : (
                    <select
                      value={form.templateId}
                      onChange={e => {
                        const tpl = templates.find(t => t.id === e.target.value);
                        const body = tpl?.components.find(c => c.type === 'BODY')?.text || '';
                        const matches = body.match(/\{\{\d+\}\}/g) || [];
                        const count = [...new Set(matches)].length;
                        setForm(f => ({ ...f, templateId: e.target.value, defaultVars: Array(count).fill('') }));
                      }}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">Select a template…</option>
                      {templates.map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  )}
                  {varsCount > 0 && (
                    <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                      <p className="text-xs font-semibold text-amber-800">Variable values <span className="font-normal text-amber-600">(default for all recipients — override per-line in manual mode)</span></p>
                      {getTemplateVarLabels().map((label, i) => {
                        const isNameVar = i === 0;
                        return (
                          <div key={i} className="flex items-center gap-2">
                            <span className="flex-shrink-0 w-10 text-xs font-mono bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded text-center">{label}</span>
                            {isNameVar && form.recipientMode === 'contacts' ? (
                              <div className="flex-1 flex items-center gap-2 px-2 py-1.5 border border-amber-200 rounded-md bg-amber-100/50">
                                <span className="text-xs text-amber-700 font-medium">Auto — uses each contact's name</span>
                              </div>
                            ) : (
                              <input
                                type="text"
                                value={form.defaultVars[i] || ''}
                                onChange={e => setForm(f => {
                                  const defaultVars = [...f.defaultVars];
                                  defaultVars[i] = e.target.value;
                                  return { ...f, defaultVars };
                                })}
                                placeholder={['Customer name', 'Order ID', 'Delivery date', 'Amount'][i] ?? `Variable ${i + 1}`}
                                className="flex-1 px-2 py-1.5 border border-amber-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Schedule <span className="text-gray-400 font-normal">(optional — leave blank to run immediately)</span></label>
                <input
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Recipients</label>
                <div className="flex gap-3 mb-3">
                  {(['manual', 'contacts'] as const).map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, recipientMode: m }))}
                      className={`flex-1 py-1.5 text-sm font-medium rounded-lg border transition-colors ${form.recipientMode === m ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                    >
                      {m === 'manual' ? 'Enter manually' : `From contacts (${contacts.length})`}
                    </button>
                  ))}
                </div>

                {form.recipientMode === 'manual' ? (
                  <div>
                    <textarea
                      value={form.phonesRaw}
                      onChange={e => setForm(f => ({ ...f, phonesRaw: e.target.value }))}
                      placeholder={
                        varsCount > 0
                          ? `+919876543210, John, ${getTemplateVarLabels().map((_l, i) => ['John Doe', 'ORD-1234', '25 Apr'][i] ?? `val${i+1}`).join(', ')}\n+918765432109, Jane, ${getTemplateVarLabels().map((_l, i) => ['Jane Doe', 'ORD-5678', '26 Apr'][i] ?? `val${i+1}`).join(', ')}`
                          : '+919876543210, John Doe\n+918765432109\n+917654321098, Jane'
                      }
                      rows={5}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none font-mono"
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      {varsCount > 0
                        ? `One per line: phone, name, ${getTemplateVarLabels().join(', ')} — variables override defaults above`
                        : 'One per line: phone, name (name optional)'}
                    </p>
                  </div>
                ) : (
                  <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto">
                    {contacts.length === 0 ? (
                      <p className="p-4 text-sm text-gray-400 text-center">No contacts yet</p>
                    ) : (
                      <>
                        <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between">
                          <span className="text-xs text-gray-500">{form.selectedContacts.length} selected</span>
                          <button
                            type="button"
                            onClick={() => setForm(f => ({
                              ...f,
                              selectedContacts: f.selectedContacts.length === contacts.length ? [] : contacts.map(c => c.id)
                            }))}
                            className="text-xs text-emerald-600 hover:underline"
                          >
                            {form.selectedContacts.length === contacts.length ? 'Deselect all' : 'Select all'}
                          </button>
                        </div>
                        {contacts.map(c => (
                          <label key={c.id} className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={form.selectedContacts.includes(c.id)}
                              onChange={e => setForm(f => ({
                                ...f,
                                selectedContacts: e.target.checked
                                  ? [...f.selectedContacts, c.id]
                                  : f.selectedContacts.filter(x => x !== c.id)
                              }))}
                              className="accent-green-500"
                            />
                            <span className="text-sm text-gray-700">{c.name || c.phone}</span>
                            <span className="text-xs text-gray-400 ml-auto">{c.phone}</span>
                          </label>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => { setShowCreate(false); resetForm(); }} className="py-2 px-4 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50">Cancel</button>
                {form.scheduledAt ? (
                  <button type="submit" className="flex-1 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-semibold">
                    Schedule Campaign
                  </button>
                ) : (
                  <>
                    <button type="submit" className="flex-1 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 text-gray-700">
                      Save as Draft
                    </button>
                    <button type="button" onClick={createAndLaunch} className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-semibold">
                      Launch Now
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
