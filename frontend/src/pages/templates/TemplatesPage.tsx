import { useEffect, useRef, useState } from 'react';
import { FileText, Plus, Trash2, CheckCircle, Clock, XCircle, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';

interface Template {
  id: string;
  name: string;
  category: string;
  language: string;
  status: string;
  components: Array<{ type: string; text?: string }>;
  createdAt: string;
}

interface WAAccount {
  id: string;
  displayName: string;
  phoneNumber: string;
}

const statusIcon: Record<string, React.ReactNode> = {
  APPROVED: <CheckCircle size={14} className="text-emerald-500" />,
  PENDING: <Clock size={14} className="text-yellow-500" />,
  REJECTED: <XCircle size={14} className="text-red-500" />,
};

const categoryColors: Record<string, string> = {
  MARKETING: 'bg-purple-100 text-purple-700',
  UTILITY: 'bg-blue-100 text-blue-700',
  AUTHENTICATION: 'bg-orange-100 text-orange-700',
};

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [accounts, setAccounts] = useState<WAAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [form, setForm] = useState({
    whatsappAccountId: '',
    name: '',
    category: 'MARKETING',
    language: 'en_US',
    headerText: '',
    bodyText: '',
    footerText: '',
    bodyExamples: [] as string[],
  });

  function extractVars(text: string): number {
    const matches = text.match(/\{\{(\d+)\}\}/g) || [];
    const nums = matches.map(m => parseInt(m.replace(/\D/g, '')));
    return nums.length ? Math.max(...nums) : 0;
  }

  function insertVariable() {
    const ta = bodyRef.current;
    if (!ta) return;
    const nextNum = extractVars(form.bodyText) + 1;
    const tag = `{{${nextNum}}}`;
    const start = ta.selectionStart ?? form.bodyText.length;
    const end = ta.selectionEnd ?? form.bodyText.length;
    const newBody = form.bodyText.slice(0, start) + tag + form.bodyText.slice(end);
    const count = extractVars(newBody);
    setForm(f => ({ ...f, bodyText: newBody, bodyExamples: Array.from({ length: count }, (_, i) => f.bodyExamples[i] || '') }));
    setTimeout(() => { ta.focus(); ta.setSelectionRange(start + tag.length, start + tag.length); }, 0);
  }

  function previewBody(): string {
    if (!form.bodyText) return '';
    return form.bodyText.replace(/\{\{(\d+)\}\}/g, (_, n) => {
      const ex = form.bodyExamples[parseInt(n) - 1];
      return ex ? `[${ex}]` : `{{${n}}}`;
    });
  }

  async function load() {
    setLoading(true);
    try {
      const [tRes, aRes] = await Promise.all([
        api.get('/templates'),
        api.get('/whatsapp-accounts'),
      ]);
      setTemplates(tRes.data.data);
      setAccounts(aRes.data.data);
      if (aRes.data.data.length > 0 && !form.whatsappAccountId) {
        setForm(f => ({ ...f, whatsappAccountId: aRes.data.data[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function createTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!form.bodyText.trim()) { toast.error('Body text is required'); return; }

    const varCount = extractVars(form.bodyText);
    if (varCount > 0 && form.bodyExamples.filter(Boolean).length < varCount) {
      toast.error(`Please fill example values for all ${varCount} variable(s)`);
      return;
    }

    const components: object[] = [];
    if (form.headerText.trim()) {
      components.push({ type: 'HEADER', format: 'TEXT', text: form.headerText.trim() });
    }
    const bodyComp: Record<string, unknown> = { type: 'BODY', text: form.bodyText.trim() };
    if (varCount > 0) {
      bodyComp.example = { body_text: [form.bodyExamples.slice(0, varCount)] };
    }
    components.push(bodyComp);
    if (form.footerText.trim()) {
      components.push({ type: 'FOOTER', text: form.footerText.trim() });
    }

    setSubmitting(true);
    try {
      await api.post('/templates', {
        whatsappAccountId: form.whatsappAccountId,
        name: form.name,
        category: form.category,
        language: form.language,
        components,
      });
      toast.success('Template submitted for review');
      setShowCreate(false);
      setForm(f => ({ ...f, name: '', headerText: '', bodyText: '', footerText: '', bodyExamples: [] }));
      load();
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function syncFromMeta() {
    setSyncing(true);
    try {
      const { data } = await api.post('/templates/sync');
      setTemplates(data.data.templates);
      toast.success(data.message || 'Synced from Meta');
    } catch {
      toast.error('Sync failed');
    } finally {
      setSyncing(false);
    }
  }

  async function deleteTemplate(id: string) {
    if (!confirm('Delete this template?')) return;
    try {
      await api.delete(`/templates/${id}`);
      toast.success('Template deleted');
      load();
    } catch {
      toast.error('Failed to delete');
    }
  }

  const getBody = (t: Template) =>
    t.components.find(c => c.type === 'BODY')?.text || '—';

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-start justify-between mb-6 gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">Templates</h1>
          <p className="text-gray-500 text-sm mt-0.5">WhatsApp message templates for campaigns</p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={syncFromMeta}
            disabled={syncing}
            className="flex items-center gap-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium px-3 py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            <RefreshCw size={15} className={syncing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Sync from Meta</span>
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-3 py-2 rounded-lg transition-colors"
          >
            <Plus size={16} />
            <span className="hidden sm:inline">New template</span>
          </button>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 md:p-4 mb-6 text-sm text-blue-800">
        <strong>Note:</strong> Templates must be approved by Meta before use. Use <code className="bg-blue-100 px-1 rounded">{'{{1}}'}</code>, <code className="bg-blue-100 px-1 rounded">{'{{2}}'}</code> etc. for dynamic variables in the body.
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading…</div>
      ) : templates.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <FileText size={40} className="text-gray-200 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No templates yet</p>
          <p className="text-gray-400 text-sm mt-1">Create a template to use in campaigns</p>
        </div>
      ) : (
        <>
          {/* Mobile card list */}
          <div className="md:hidden space-y-3">
            {templates.map((t) => (
              <div key={t.id} className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <p className="font-medium text-gray-900 text-sm font-mono break-all">{t.name}</p>
                  <button
                    onClick={() => deleteTemplate(t.id)}
                    className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors flex-shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <p className="text-sm text-gray-600 line-clamp-2 mb-3">{getBody(t)}</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${categoryColors[t.category] || 'bg-gray-100 text-gray-600'}`}>
                    {t.category}
                  </span>
                  <span className="text-xs text-gray-500">{t.language}</span>
                  <div className="flex items-center gap-1 text-xs text-gray-600 ml-auto">
                    {statusIcon[t.status] || <Clock size={12} className="text-gray-400" />}
                    {t.status}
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
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Language</th>
                  <th className="px-4 py-3">Body Preview</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {templates.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900 text-sm font-mono">{t.name}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${categoryColors[t.category] || 'bg-gray-100 text-gray-600'}`}>
                        {t.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{t.language}</td>
                    <td className="px-4 py-3 text-sm text-gray-600 max-w-xs truncate">{getBody(t)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-sm">
                        {statusIcon[t.status] || <Clock size={14} className="text-gray-400" />}
                        <span className="text-gray-600">{t.status}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{new Date(t.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => deleteTemplate(t.id)}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-gray-900 mb-5">Create Template</h2>
            <form onSubmit={createTemplate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">WhatsApp Account</label>
                <select
                  value={form.whatsappAccountId}
                  onChange={e => setForm(f => ({ ...f, whatsappAccountId: e.target.value }))}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {accounts.map(a => (
                    <option key={a.id} value={a.id}>{a.displayName} ({a.phoneNumber})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Template Name <span className="text-gray-400 font-normal">(lowercase, underscores only)</span></label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') }))}
                  placeholder="welcome_message"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="MARKETING">Marketing</option>
                    <option value="UTILITY">Utility</option>
                    <option value="AUTHENTICATION">Authentication</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Language</label>
                  <select
                    value={form.language}
                    onChange={e => setForm(f => ({ ...f, language: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="en_US">English (US)</option>
                    <option value="en_GB">English (UK)</option>
                    <option value="hi">Hindi</option>
                    <option value="mr">Marathi</option>
                    <option value="gu">Gujarati</option>
                    <option value="ta">Tamil</option>
                    <option value="te">Telugu</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Header <span className="text-gray-400 font-normal">(optional)</span></label>
                <input
                  type="text"
                  value={form.headerText}
                  onChange={e => setForm(f => ({ ...f, headerText: e.target.value }))}
                  placeholder="Header text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-medium text-gray-700">Body <span className="text-red-500">*</span></label>
                  <button
                    type="button"
                    onClick={insertVariable}
                    className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium px-2.5 py-1 rounded-md transition-colors"
                  >
                    + Insert Variable
                  </button>
                </div>
                <textarea
                  ref={bodyRef}
                  value={form.bodyText}
                  onChange={e => {
                    const bodyText = e.target.value;
                    const count = (() => { const m = bodyText.match(/\{\{(\d+)\}\}/g) || []; return m.length ? Math.max(...m.map(x => parseInt(x.replace(/\D/g,'')))) : 0; })();
                    setForm(f => ({ ...f, bodyText, bodyExamples: Array.from({ length: count }, (_, i) => f.bodyExamples[i] || '') }));
                  }}
                  placeholder={"Hello {{1}}, your order {{2}} is ready!"}
                  rows={4}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
                <p className="text-xs text-gray-400 mt-1">Click "Insert Variable" to add <code className="bg-gray-100 px-1 rounded">{'{{1}}'}</code>, <code className="bg-gray-100 px-1 rounded">{'{{2}}'}</code>… at cursor position</p>
              </div>

              {form.bodyExamples.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                  <p className="text-xs font-semibold text-amber-800 mb-2">Fill example values — required by Meta for review</p>
                  {form.bodyExamples.map((ex, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className="flex-shrink-0 w-24 text-xs text-amber-700">
                        <span className="font-mono bg-amber-100 px-1.5 py-0.5 rounded">{`{{${i+1}}}`}</span>
                      </div>
                      <input
                        type="text"
                        value={ex}
                        onChange={e => setForm(f => {
                          const bodyExamples = [...f.bodyExamples];
                          bodyExamples[i] = e.target.value;
                          return { ...f, bodyExamples };
                        })}
                        placeholder={`e.g. ${['John', 'ORD-1234', 'Monday', '10:00 AM', 'Mumbai'][i] ?? 'sample value'}`}
                        required
                        className="flex-1 px-2 py-1.5 border border-amber-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
                      />
                    </div>
                  ))}
                </div>
              )}

              {form.bodyText && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                  <p className="text-xs font-medium text-gray-500 mb-1.5">Preview</p>
                  <div className="bg-white border border-gray-200 rounded-lg p-3 text-sm text-gray-800 whitespace-pre-wrap">
                    {form.headerText && <p className="font-bold mb-1">{form.headerText}</p>}
                    <p>{previewBody()}</p>
                    {form.footerText && <p className="text-xs text-gray-400 mt-1">{form.footerText}</p>}
                  </div>
                  {form.bodyExamples.some(Boolean) && (
                    <p className="text-xs text-gray-400 mt-1.5">Variables shown with your example values in [brackets]</p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Footer <span className="text-gray-400 font-normal">(optional)</span></label>
                <input
                  type="text"
                  value={form.footerText}
                  onChange={e => setForm(f => ({ ...f, footerText: e.target.value }))}
                  placeholder="Reply STOP to unsubscribe"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} disabled={submitting} className="flex-1 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 disabled:opacity-50">Cancel</button>
                <button type="submit" disabled={submitting} className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-2">
                  {submitting && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  {submitting ? 'Submitting…' : 'Submit for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
