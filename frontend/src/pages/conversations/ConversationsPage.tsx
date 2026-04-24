import { useEffect, useState, useRef } from 'react';
import {
  MessageSquare, Send, CheckCheck, Check, Clock, AlertCircle,
  Paperclip, Zap, Tag, X, ArrowLeft, Search, UserCircle,
  Play, FileText, LayoutTemplate, Mail, CalendarDays,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { io } from 'socket.io-client';
import api from '../../api/client';
import { useAuthStore } from '../../store/auth.store';

interface Label { id: string; name: string; color: string }
interface Agent { id: string; firstName: string; lastName: string }
interface Template {
  id: string; name: string; language: string;
  components: Array<{ type: string; format?: string; text?: string; buttons?: Array<{ type: string; text: string; url?: string }> }>;
}
interface Conversation {
  id: string;
  contact: { id: string; name?: string; phone: string; email?: string | null; tags: string[]; createdAt: string; optedOut: boolean };
  status: string;
  unreadCount: number;
  lastMessageAt?: string;
  labels?: { label: Label }[];
  assignedAgent?: Agent | null;
  messages?: Array<{ content: Record<string, unknown>; type: string; direction: string }>;
}
interface Message {
  id: string; direction: 'INBOUND' | 'OUTBOUND'; type: string;
  content: Record<string, unknown>; status: string; createdAt: string;
  sentBy?: { firstName: string; lastName: string };
}

const AVATAR_COLORS = [
  'bg-violet-100 text-violet-700', 'bg-sky-100 text-sky-700',
  'bg-emerald-100 text-emerald-700', 'bg-orange-100 text-orange-700',
  'bg-pink-100 text-pink-700', 'bg-amber-100 text-amber-700',
  'bg-cyan-100 text-cyan-700', 'bg-rose-100 text-rose-700',
];
function avatarColor(s: string) {
  return AVATAR_COLORS[(s.charCodeAt(0) + (s.charCodeAt(1) || 0)) % AVATAR_COLORS.length];
}
function formatConvTime(d?: string) {
  if (!d) return '';
  const date = new Date(d), today = new Date(), yest = new Date(today);
  yest.setDate(yest.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === yest.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { day: 'numeric', month: 'short' });
}
function lastMsgPreview(conv: Conversation) {
  const m = conv.messages?.[0];
  if (!m) return '';
  const t = (m.type || 'text').toLowerCase();
  if (t === 'text') return (m.content?.body as string) || '';
  if (t === 'image') return '📷 Photo';
  if (t === 'video') return '🎥 Video';
  if (t === 'audio') return '🎵 Voice message';
  if (t === 'document') return `📄 ${(m.content?.filename as string) || 'Document'}`;
  if (t === 'template') return '⚡ Template';
  if (t === 'location') return '📍 Location';
  return 'Message';
}
function dateSep(date: Date) {
  const today = new Date(), yest = new Date(today);
  yest.setDate(yest.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yest.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' });
}
function use24hWindow(lastInboundAt: string | null) {
  const calc = () => {
    if (!lastInboundAt) return { label: '—', pct: 0, closed: true };
    const rem = 24 * 3600000 - (Date.now() - new Date(lastInboundAt).getTime());
    if (rem <= 0) return { label: 'Window closed', pct: 0, closed: true };
    const h = Math.floor(rem / 3600000), m = Math.floor((rem % 3600000) / 60000);
    return { label: `${h}h ${m}m left`, pct: (rem / (24 * 3600000)) * 100, closed: false };
  };
  const [info, setInfo] = useState(calc);
  useEffect(() => {
    setInfo(calc());
    const t = setInterval(() => setInfo(calc()), 30000);
    return () => clearInterval(t);
  }, [lastInboundAt]); // eslint-disable-line
  return info;
}

function MediaBlob({ mediaId, conversationId, render }: {
  mediaId: string; conversationId: string;
  render: (src: string, loading: boolean) => React.ReactNode;
}) {
  const [src, setSrc] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let url = '';
    api.get(`/media/${mediaId}?conversationId=${conversationId}`, { responseType: 'blob' })
      .then(({ data }) => { url = URL.createObjectURL(data); setSrc(url); })
      .catch(() => setSrc('')).finally(() => setLoading(false));
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [mediaId, conversationId]);
  return <>{render(src, loading)}</>;
}

function renderMessageContent(msg: Message, conversationId: string, templates: Template[]) {
  const { type, content, direction } = msg;
  const isOut = direction === 'OUTBOUND';
  const mediaId = content.id as string | undefined;
  const caption = content.caption as string | undefined;
  const body = content.body as string | undefined;

  if (type === 'TEMPLATE') {
    const tplName = content.name as string | undefined;
    const msgComponents = content.components as Array<{ type: string; parameters?: Array<{ type: string; text?: string }> }> | undefined;
    const tpl = templates.find(t => t.name === tplName);
    const bodyComp = tpl?.components?.find(c => c.type?.toUpperCase() === 'BODY');
    const headerComp = tpl?.components?.find(c => c.type?.toUpperCase() === 'HEADER' && c.format === 'TEXT');
    const footerComp = tpl?.components?.find(c => c.type?.toUpperCase() === 'FOOTER');
    const buttonsComp = tpl?.components?.find(c => c.type?.toUpperCase() === 'BUTTONS');
    let resolvedBody = bodyComp?.text || body || tplName || 'Template message';
    if (msgComponents) {
      const mb = msgComponents.find(c => c.type?.toLowerCase() === 'body');
      mb?.parameters?.forEach((p, i) => { if (p.text) resolvedBody = resolvedBody.replace(`{{${i + 1}}}`, p.text); });
    }
    const parts = resolvedBody.split(/({{[^}]+}})/g);
    const renderedBody = parts.map((part, idx) =>
      /^{{[^}]+}}$/.test(part)
        ? <span key={idx} className={`inline-block px-1 rounded text-[11px] font-mono mx-0.5 ${isOut ? 'bg-white/20 text-white/80' : 'bg-gray-200 text-gray-500'}`}>{part}</span>
        : part
    );
    const buttons = buttonsComp?.buttons as Array<{ type: string; text: string }> | undefined;
    return (
      <div>
        <p className={`text-[10px] font-semibold uppercase tracking-wide mb-2 flex items-center gap-1 ${isOut ? 'text-white/60' : 'text-gray-400'}`}>
          <LayoutTemplate size={9} /> Template · {tplName || '—'}
        </p>
        {headerComp?.text && <p className={`text-sm font-bold mb-1 ${isOut ? 'text-white' : 'text-gray-900'}`}>{headerComp.text}</p>}
        <p className="break-words text-sm leading-relaxed">{renderedBody}</p>
        {footerComp?.text && <p className={`text-xs mt-1.5 ${isOut ? 'text-white/50' : 'text-gray-400'}`}>{footerComp.text}</p>}
        {buttons && buttons.length > 0 && (
          <div className={`mt-2 pt-2 border-t flex flex-col gap-1 ${isOut ? 'border-white/20' : 'border-gray-100'}`}>
            {buttons.map((btn, i) => (
              <div key={i} className={`text-xs text-center py-1.5 rounded-lg font-medium ${isOut ? 'bg-white/15 text-white' : 'bg-gray-50 text-emerald-600 border border-gray-200'}`}>
                {btn.text}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
  if (type === 'TEXT' || !mediaId) {
    return <p className="break-words text-sm leading-relaxed">{body || (mediaId ? null : `[${type}]`)}</p>;
  }
  if (type === 'IMAGE') {
    return (
      <MediaBlob mediaId={mediaId} conversationId={conversationId} render={(src, loading) =>
        loading ? <div className="w-48 h-36 bg-white/20 animate-pulse rounded-lg" /> :
        src ? <div><img src={src} alt="image" className="rounded-lg max-w-full max-h-64 cursor-pointer" onClick={() => window.open(src, '_blank')} />{caption && <p className="mt-1 text-sm">{caption}</p>}</div> :
        <p className="text-xs opacity-60">[image unavailable]</p>
      } />
    );
  }
  if (type === 'VIDEO') {
    return (
      <MediaBlob mediaId={mediaId} conversationId={conversationId} render={(src, loading) =>
        loading ? <div className="w-48 h-36 bg-white/20 animate-pulse rounded-lg flex items-center justify-center"><Play size={24} className="opacity-40" /></div> :
        src ? <div><video controls src={src} className="rounded-lg max-w-full max-h-64" />{caption && <p className="mt-1 text-sm">{caption}</p>}</div> :
        <p className="text-xs opacity-60">[video unavailable]</p>
      } />
    );
  }
  if (type === 'AUDIO') {
    return (
      <MediaBlob mediaId={mediaId} conversationId={conversationId} render={(src, loading) =>
        loading ? <div className="w-48 h-8 bg-white/20 animate-pulse rounded-full" /> :
        src ? <audio controls src={src} className="max-w-full" style={{ minWidth: 180 }} /> :
        <p className="text-xs opacity-60">[audio unavailable]</p>
      } />
    );
  }
  if (type === 'DOCUMENT') {
    const filename = (content.filename as string) || 'document';
    return (
      <MediaBlob mediaId={mediaId} conversationId={conversationId} render={(src, loading) =>
        loading ? <div className="w-40 h-10 bg-white/20 animate-pulse rounded-lg" /> :
        <a href={src || '#'} download={filename} className={`flex items-center gap-2 text-sm underline ${isOut ? 'text-white' : 'text-emerald-600'}`} onClick={e => { if (!src) e.preventDefault(); }}>
          <FileText size={15} />{filename}
        </a>
      } />
    );
  }
  return <p className="text-xs opacity-60 break-words">{body || `[${type}]`}</p>;
}

function StatusIcon({ status }: { status: string }) {
  if (status === 'READ') return <CheckCheck size={13} style={{ color: '#53BDEB' }} />;
  if (status === 'DELIVERED') return <CheckCheck size={13} className="text-white/70" />;
  if (status === 'SENT') return <Check size={13} className="text-white/70" />;
  if (status === 'FAILED') return <AlertCircle size={13} className="text-red-300" />;
  return <Clock size={12} className="text-white/50" />;
}

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [quickReplies, setQuickReplies] = useState<{ id: string; title: string; body: string }[]>([]);
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [qrFilter, setQrFilter] = useState('');
  const [allLabels, setAllLabels] = useState<Label[]>([]);
  const [filterLabelId, setFilterLabelId] = useState<string | null>(null);
  const [filterSearch, setFilterSearch] = useState('');
  const [showLabelPicker, setShowLabelPicker] = useState(false);
  const [showAssignPicker, setShowAssignPicker] = useState(false);
  const [teamMembers, setTeamMembers] = useState<Agent[]>([]);
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);
  const [lastInboundAt, setLastInboundAt] = useState<string | null>(null);

  useEffect(() => {
    const h = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);

  const role = useAuthStore(s => s.organization?.role) || 'AGENT';
  const currentUserId = useAuthStore(s => s.user?.id);
  const orgId = useAuthStore(s => s.organization?.id);

  type Tab = 'all' | 'unread' | 'mine' | 'unassigned';
  const [activeTab, setActiveTab] = useState<Tab>((role === 'AGENT' ? 'mine' : 'all') as Tab);
  const inboxParam = activeTab === 'unread' ? (role === 'AGENT' ? 'mine' : 'all') : activeTab;

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const pendingStatusRef = useRef<Map<string, string>>(new Map());
  const selectedRef = useRef<Conversation | null>(null);
  selectedRef.current = selected;

  async function loadConversations() {
    setLoading(true);
    try {
      const p = new URLSearchParams({ limit: '50', inbox: inboxParam });
      if (filterLabelId) p.set('labelId', filterLabelId);
      if (filterSearch.trim()) p.set('search', filterSearch.trim());
      const { data } = await api.get(`/conversations?${p}`);
      setConversations(data.data.conversations);
    } finally { setLoading(false); }
  }

  async function loadMessages(convId: string) {
    const { data } = await api.get(`/conversations/${convId}/messages`);
    const msgs = data.data.messages as Message[];
    setMessages(msgs);
    const li = [...msgs].reverse().find(m => m.direction === 'INBOUND');
    setLastInboundAt(li?.createdAt || null);
  }

  useEffect(() => {
    api.get('/quick-replies').then(({ data }) => setQuickReplies(data.data)).catch(() => {});
    api.get('/labels').then(({ data }) => setAllLabels(data.data)).catch(() => {});
    api.get('/team').then(({ data }) => setTeamMembers(data.data.map((m: { user: Agent }) => ({ id: m.user.id, firstName: m.user.firstName, lastName: m.user.lastName })))).catch(() => {});
    api.get('/templates').then(({ data }) => setTemplates(data.data)).catch(() => {});
  }, []);

  useEffect(() => { loadConversations(); }, [filterLabelId, activeTab]); // eslint-disable-line
  useEffect(() => {
    const t = setTimeout(() => loadConversations(), 300);
    return () => clearTimeout(t);
  }, [filterSearch]); // eslint-disable-line

  useEffect(() => {
    if (!orgId) return;
    const token = localStorage.getItem('accessToken') || '';
    const socket = io('/', { path: '/socket.io', transports: ['websocket', 'polling'], auth: { token } });
    socket.on('connect', () => { if (selectedRef.current?.id) socket.emit('join-conversation', selectedRef.current.id); });
    socket.on('new-message', ({ conversationId, direction }: { conversationId: string; direction?: string }) => {
      loadConversations();
      if (direction !== 'OUTBOUND' && selectedRef.current?.id === conversationId) loadMessages(conversationId);
    });
    socket.on('message-status', ({ messageId, status }: { messageId: string; status: string }) => {
      setMessages(prev => {
        const found = prev.some(m => m.id === messageId);
        if (!found) { pendingStatusRef.current.set(messageId, status); return prev; }
        return prev.map(m => m.id === messageId ? { ...m, status } : m);
      });
    });
    return () => { socket.disconnect(); };
  }, [orgId]); // eslint-disable-line

  useEffect(() => {
    if (messages.length > 0) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]); // eslint-disable-line

  useEffect(() => {
    if (!selected) return;
    loadMessages(selected.id);
    if (window.innerWidth >= 768) setTimeout(() => textInputRef.current?.focus(), 100);
  }, [selected?.id]); // eslint-disable-line

  async function sendMessage(e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) {
    e?.preventDefault();
    if (!text.trim() || !selected) return;
    const tempId = `temp-${Date.now()}`;
    const opt: Message = { id: tempId, direction: 'OUTBOUND', type: 'TEXT', content: { body: text.trim() }, status: 'QUEUED', createdAt: new Date().toISOString() };
    setMessages(prev => [...prev, opt]);
    setText(''); setSending(true);
    setTimeout(() => textInputRef.current?.focus(), 0);
    try {
      const { data } = await api.post('/messages/send', { conversationId: selected.id, type: 'TEXT', content: { body: opt.content.body } });
      const real = data.data as Message;
      const buf = pendingStatusRef.current.get(real.id);
      if (buf) pendingStatusRef.current.delete(real.id);
      setMessages(prev => prev.map(m => m.id === tempId ? { ...opt, ...real, ...(buf ? { status: buf } : {}) } : m));
      loadConversations();
    } catch {
      setMessages(prev => prev.filter(m => m.id !== tempId));
      setText(opt.content.body as string);
      toast.error('Failed to send message');
    } finally { setSending(false); }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file); fd.append('conversationId', selected.id);
      const { data } = await api.post('/media/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const { mediaId, mimeType, filename } = data.data;
      let msgType = 'DOCUMENT';
      if (mimeType.startsWith('image/')) msgType = 'IMAGE';
      else if (mimeType.startsWith('video/')) msgType = 'VIDEO';
      else if (mimeType.startsWith('audio/')) msgType = 'AUDIO';
      const cnt: Record<string, string> = { id: mediaId, mime_type: mimeType };
      if (msgType === 'DOCUMENT') cnt.filename = filename;
      await api.post('/messages/send', { conversationId: selected.id, type: msgType, content: cnt });
      await loadMessages(selected.id); loadConversations();
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to send file');
    } finally { setUploading(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  }

  const displayConvs = activeTab === 'unread' ? conversations.filter(c => c.unreadCount > 0) : conversations;
  const unreadCount = conversations.filter(c => c.unreadCount > 0).length;
  const contactInitial = selected ? (selected.contact.name || selected.contact.phone)[0].toUpperCase() : '';
  const contactColor = selected ? avatarColor(selected.contact.name || selected.contact.phone) : '';
  const windowInfo = use24hWindow(lastInboundAt);

  const tabs: { key: Tab; label: string; badge?: number }[] = [
    { key: 'all', label: 'All' },
    { key: 'unread', label: 'Unread', badge: unreadCount || undefined },
    { key: 'mine', label: 'Mine' },
    { key: 'unassigned', label: 'Unassigned' },
  ];

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-gray-50">

      {/* ── LEFT: Conversation List ── */}
      <div className={`${mobileView === 'chat' ? 'hidden md:flex' : 'flex'} w-full md:w-80 bg-white border-r border-gray-100 flex-col flex-shrink-0`}>
        {/* Header + search */}
        <div className="px-4 pt-4 pb-3 border-b border-gray-100">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-gray-900">Inbox</h2>
            {conversations.length > 0 && (
              <span className="text-xs bg-gray-100 text-gray-500 font-semibold px-2 py-0.5 rounded-full">{conversations.length}</span>
            )}
          </div>
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={filterSearch} onChange={e => setFilterSearch(e.target.value)}
              placeholder="Search conversations, contacts…"
              className="w-full pl-8 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:bg-white transition-all" />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100 px-1">
          {tabs.map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={`flex-1 py-2.5 text-[11px] font-semibold transition-colors relative flex items-center justify-center gap-1 ${activeTab === tab.key ? 'text-emerald-600' : 'text-gray-400 hover:text-gray-600'}`}>
              {tab.label}
              {tab.badge ? (
                <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 leading-none ${activeTab === tab.key ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-600'}`}>{tab.badge}</span>
              ) : null}
              {activeTab === tab.key && <span className="absolute bottom-0 left-1 right-1 h-0.5 bg-emerald-500 rounded-t-full" />}
            </button>
          ))}
        </div>

        {/* Label filters */}
        {allLabels.length > 0 && (
          <div className="px-3 py-2 flex gap-1.5 flex-wrap border-b border-gray-50">
            <button onClick={() => setFilterLabelId(null)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${!filterLabelId ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>All</button>
            {allLabels.map(l => (
              <button key={l.id} onClick={() => setFilterLabelId(filterLabelId === l.id ? null : l.id)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium text-white transition-opacity ${filterLabelId === l.id ? 'opacity-100 ring-2 ring-offset-1 ring-gray-300' : 'opacity-70 hover:opacity-100'}`}
                style={{ backgroundColor: l.color }}>{l.name}</button>
            ))}
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div>
              {[1,2,3,4,5].map(i => (
                <div key={i} className="px-4 py-3.5 flex gap-3 border-b border-gray-50">
                  <div className="w-10 h-10 rounded-full bg-gray-100 animate-pulse flex-shrink-0" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 bg-gray-100 animate-pulse rounded w-3/4" />
                    <div className="h-2.5 bg-gray-100 animate-pulse rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : displayConvs.length === 0 ? (
            <div className="p-10 text-center">
              <MessageSquare size={32} className="text-gray-200 mx-auto mb-2" />
              <p className="text-gray-400 text-sm font-medium">{activeTab === 'unread' ? 'No unread messages' : 'No conversations'}</p>
            </div>
          ) : displayConvs.map(c => {
            const init = (c.contact.name || c.contact.phone)[0].toUpperCase();
            const color = avatarColor(c.contact.name || c.contact.phone);
            const isSel = selected?.id === c.id;
            return (
              <button key={c.id} onClick={() => { setSelected(c); setMobileView('chat'); }}
                className={`w-full text-left px-4 py-3.5 transition-colors border-b border-gray-50 flex items-start gap-3 ${isSel ? 'bg-emerald-50 border-l-[3px] border-l-emerald-500' : 'hover:bg-gray-50 border-l-[3px] border-l-transparent'}`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5 ${color}`}>{init}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <p className={`text-sm font-semibold truncate ${isSel ? 'text-emerald-900' : 'text-gray-900'}`}>{c.contact.name || c.contact.phone}</p>
                    <span className="text-[11px] text-gray-400 flex-shrink-0">{formatConvTime(c.lastMessageAt)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs text-gray-400 truncate flex-1">{lastMsgPreview(c) || c.contact.phone}</p>
                    {c.unreadCount > 0 && (
                      <span className="bg-emerald-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 flex-shrink-0">{c.unreadCount}</span>
                    )}
                  </div>
                  {c.labels && c.labels.length > 0 && (
                    <div className="flex gap-1 mt-1.5 flex-wrap">
                      {c.labels.slice(0, 3).map(({ label }) => (
                        <span key={label.id} className="px-1.5 py-0.5 rounded-full text-white text-[10px] font-medium" style={{ backgroundColor: label.color }}>{label.name}</span>
                      ))}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── MIDDLE: Chat ── */}
      {selected ? (
        <div className={`${mobileView === 'list' ? 'hidden md:flex' : 'flex'} flex-col flex-1 min-w-0 overflow-hidden`}
          style={{
            ...(isMobile && mobileView === 'chat' ? { position: 'fixed' as const, top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, overflow: 'hidden' } : {}),
            background: 'linear-gradient(180deg, #f0fdf4 0%, #f8fafc 100%)',
          }}>

          {/* Chat header */}
          <div className="bg-white border-b border-gray-100 shadow-sm flex-shrink-0" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
            <div className="px-3 md:px-4 h-14 flex items-center gap-2.5">
              <button onClick={() => setMobileView('list')} className="md:hidden p-1.5 -ml-1 text-gray-500 hover:bg-gray-100 rounded-lg flex-shrink-0"><ArrowLeft size={20} /></button>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${contactColor}`}>{contactInitial}</div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-gray-900 text-sm truncate leading-tight">{selected.contact.name || selected.contact.phone}</p>
                <p className="text-xs text-gray-400 truncate leading-tight">{selected.contact.phone}</p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {/* Label picker */}
                <div className="relative">
                  <button onClick={() => { setShowLabelPicker(v => !v); setShowAssignPicker(false); }} title="Add label"
                    className={`p-1.5 rounded-lg transition-colors ${showLabelPicker ? 'bg-gray-100 text-gray-700' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}><Tag size={16} /></button>
                  {showLabelPicker && (
                    <div className="absolute right-0 top-9 bg-white border border-gray-200 rounded-xl shadow-lg z-20 min-w-40 py-1">
                      {allLabels.length === 0 ? <p className="text-xs text-gray-400 px-3 py-2">No labels yet</p> : allLabels.map(l => {
                        const applied = selected.labels?.some(sl => sl.label.id === l.id);
                        return (
                          <button key={l.id} onClick={async () => {
                            if (applied) {
                              await api.delete(`/labels/conversations/${selected.id}/${l.id}`);
                              const u = { ...selected, labels: selected.labels!.filter(sl => sl.label.id !== l.id) };
                              setSelected(u); setConversations(prev => prev.map(c => c.id === selected.id ? u : c));
                            } else {
                              await api.post(`/labels/conversations/${selected.id}`, { labelId: l.id });
                              const u = { ...selected, labels: [...(selected.labels || []), { label: l }] };
                              setSelected(u); setConversations(prev => prev.map(c => c.id === selected.id ? u : c));
                            }
                            setShowLabelPicker(false);
                          }} className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 ${applied ? 'opacity-60' : ''}`}>
                            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: l.color }} />
                            {l.name}
                            {applied && <span className="ml-auto text-xs text-emerald-500">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                {/* Assign picker */}
                <div className="relative">
                  <button onClick={() => { setShowAssignPicker(v => !v); setShowLabelPicker(false); }} title="Assign"
                    className={`p-1.5 rounded-lg transition-colors ${selected.assignedAgent ? 'bg-blue-50 text-blue-500' : showAssignPicker ? 'bg-gray-100 text-gray-700' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}><UserCircle size={16} /></button>
                  {showAssignPicker && (
                    <div className="absolute right-0 top-9 bg-white border border-gray-200 rounded-xl shadow-lg z-20 min-w-44 py-1">
                      <p className="text-xs text-gray-400 px-3 py-1.5 border-b border-gray-100">Assign to</p>
                      {currentUserId && selected.assignedAgent?.id !== currentUserId && (
                        <button onClick={async () => {
                          const me = teamMembers.find(m => m.id === currentUserId);
                          await api.patch(`/conversations/${selected.id}/assign`, { agentId: currentUserId });
                          const u = { ...selected, assignedAgent: me || { id: currentUserId, firstName: 'Me', lastName: '' } };
                          setSelected(u); setConversations(prev => prev.map(c => c.id === selected.id ? u : c)); setShowAssignPicker(false);
                        }} className="w-full text-left px-3 py-2 text-sm hover:bg-emerald-50 text-emerald-700 flex items-center gap-2 font-medium">
                          <span className="w-6 h-6 bg-emerald-100 rounded-full flex items-center justify-center text-xs">me</span>Assign to me
                        </button>
                      )}
                      <button onClick={async () => {
                        await api.patch(`/conversations/${selected.id}/assign`, { agentId: null });
                        const u = { ...selected, assignedAgent: null };
                        setSelected(u); setConversations(prev => prev.map(c => c.id === selected.id ? u : c)); setShowAssignPicker(false);
                      }} className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 ${!selected.assignedAgent ? 'text-gray-400' : 'text-gray-700'}`}>
                        <span className="w-6 h-6 bg-gray-100 rounded-full flex items-center justify-center text-xs">—</span>
                        Unassigned {!selected.assignedAgent && <span className="ml-auto text-xs text-emerald-500">✓</span>}
                      </button>
                      {teamMembers.map(m => (
                        <button key={m.id} onClick={async () => {
                          await api.patch(`/conversations/${selected.id}/assign`, { agentId: m.id });
                          const u = { ...selected, assignedAgent: m };
                          setSelected(u); setConversations(prev => prev.map(c => c.id === selected.id ? u : c)); setShowAssignPicker(false);
                        }} className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center gap-2 text-gray-700">
                          <span className="w-6 h-6 bg-emerald-100 rounded-full flex items-center justify-center text-xs text-emerald-700 font-semibold">{m.firstName[0]}{m.lastName[0]}</span>
                          {m.firstName} {m.lastName}
                          {selected.assignedAgent?.id === m.id && <span className="ml-auto text-xs text-emerald-500">✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <span className={`hidden sm:inline-flex px-2 py-0.5 text-xs font-semibold rounded-full ${selected.status === 'OPEN' ? 'bg-emerald-100 text-emerald-700' : selected.status === 'RESOLVED' ? 'bg-gray-100 text-gray-500' : 'bg-amber-100 text-amber-700'}`}>{selected.status}</span>
                <button onClick={async () => {
                  const ns = selected.status === 'RESOLVED' ? 'OPEN' : 'RESOLVED';
                  await api.patch(`/conversations/${selected.id}`, { status: ns });
                  setSelected({ ...selected, status: ns });
                  setConversations(prev => prev.map(c => c.id === selected.id ? { ...c, status: ns } : c));
                }} className={`text-xs px-3 py-1.5 rounded-xl font-semibold transition-colors flex-shrink-0 ${selected.status === 'RESOLVED' ? 'bg-gray-100 hover:bg-gray-200 text-gray-600' : 'bg-emerald-500 hover:bg-emerald-600 text-white'}`}>
                  {selected.status === 'RESOLVED' ? 'Reopen' : 'Resolve'}
                </button>
              </div>
            </div>
            {selected.labels && selected.labels.length > 0 && (
              <div className="px-4 pb-2.5 flex gap-1.5 flex-wrap">
                {selected.labels.map(({ label }) => (
                  <span key={label.id} className="flex items-center gap-1 px-2 py-0.5 rounded-full text-white text-[11px] font-medium" style={{ backgroundColor: label.color }}>
                    {label.name}
                    <button onClick={async () => {
                      await api.delete(`/labels/conversations/${selected.id}/${label.id}`);
                      const u = { ...selected, labels: selected.labels!.filter(l => l.label.id !== label.id) };
                      setSelected(u); setConversations(prev => prev.map(c => c.id === selected.id ? u : c));
                    }}><X size={9} /></button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto min-h-0 px-3 md:px-5 py-4">
            {messages.map((msg, i) => {
              const isOut = msg.direction === 'OUTBOUND';
              const prev = messages[i - 1];
              const isFirst = !prev || prev.direction !== msg.direction;
              const msgDate = new Date(msg.createdAt);
              const prevDate = prev ? new Date(prev.createdAt) : null;
              const showSep = !prevDate || msgDate.toDateString() !== prevDate.toDateString();
              return (
                <div key={msg.id}>
                  {showSep && (
                    <div className="flex items-center gap-3 my-4">
                      <div className="flex-1 h-px bg-gray-200" />
                      <span className="text-[11px] text-gray-400 font-medium whitespace-nowrap px-3 py-1 bg-white rounded-full border border-gray-100 shadow-sm">{dateSep(msgDate)}</span>
                      <div className="flex-1 h-px bg-gray-200" />
                    </div>
                  )}
                  <div className={`flex ${isOut ? 'justify-end' : 'justify-start'} ${isFirst ? 'mt-3' : 'mt-0.5'}`}>
                    <div className={`max-w-[75%] md:max-w-md px-3.5 py-2 text-sm shadow-sm ${isOut ? `bg-emerald-500 text-white ${isFirst ? 'rounded-2xl rounded-br-md' : 'rounded-2xl'}` : `bg-white text-gray-900 border border-gray-100 ${isFirst ? 'rounded-2xl rounded-bl-md' : 'rounded-2xl'}`}`}>
                      {renderMessageContent(msg, selected.id, templates)}
                      <div className="flex items-center gap-1 mt-0.5 justify-end">
                        <span className={`text-[11px] ${isOut ? 'text-white/60' : 'text-gray-400'}`}>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {isOut && <StatusIcon status={msg.status} />}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Composer */}
          <div className="bg-white border-t border-gray-100 px-3 py-3" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
            {showQuickReplies && (
              <div className="mb-2 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
                <div className="px-3 py-2 border-b border-gray-100 bg-gray-50">
                  <input autoFocus value={qrFilter} onChange={e => setQrFilter(e.target.value)} placeholder="Search quick replies…" className="w-full text-sm focus:outline-none bg-transparent" />
                </div>
                <div className="max-h-48 overflow-y-auto">
                  {quickReplies.filter(r => !qrFilter || r.title.toLowerCase().includes(qrFilter.toLowerCase()) || r.body.toLowerCase().includes(qrFilter.toLowerCase())).map(r => (
                    <button key={r.id} type="button" onClick={() => { setText(r.body); setShowQuickReplies(false); setQrFilter(''); }}
                      className="w-full text-left px-4 py-2.5 hover:bg-emerald-50 transition-colors border-b border-gray-50 last:border-0">
                      <p className="text-sm font-medium text-gray-900">{r.title}</p>
                      <p className="text-xs text-gray-500 truncate mt-0.5">{r.body}</p>
                    </button>
                  ))}
                  {quickReplies.filter(r => !qrFilter || r.title.toLowerCase().includes(qrFilter.toLowerCase()) || r.body.toLowerCase().includes(qrFilter.toLowerCase())).length === 0 && (
                    <p className="text-sm text-gray-400 px-4 py-3">No quick replies found</p>
                  )}
                </div>
              </div>
            )}
            <div className="flex items-center gap-2">
              <input ref={fileInputRef} type="file" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.txt" className="hidden" onChange={handleFileSelect} />
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} title="Attach file"
                className="text-gray-400 hover:text-gray-600 disabled:opacity-40 p-2 rounded-full hover:bg-gray-100 transition-colors flex-shrink-0">
                {uploading ? <div className="w-[18px] h-[18px] border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" /> : <Paperclip size={18} />}
              </button>
              <button type="button" onClick={() => { setShowQuickReplies(v => !v); setQrFilter(''); }} title="Quick replies (/)"
                className={`p-2 rounded-full transition-colors flex-shrink-0 ${showQuickReplies ? 'bg-amber-100 text-amber-600' : 'text-gray-400 hover:text-amber-600 hover:bg-amber-50'}`}>
                <Zap size={18} />
              </button>
              <input ref={textInputRef} value={text}
                onChange={e => {
                  const v = e.target.value; setText(v);
                  if (v === '/') { setShowQuickReplies(true); setQrFilter(''); }
                  else if (showQuickReplies && v.startsWith('/')) setQrFilter(v.slice(1));
                  else if (!v.startsWith('/')) setShowQuickReplies(false);
                }}
                onKeyDown={e => {
                  if (e.key === 'Escape') { setShowQuickReplies(false); setQrFilter(''); }
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(e); }
                }}
                placeholder="Type a message or / for quick replies…"
                autoComplete="off" autoCorrect="off" autoCapitalize="sentences" spellCheck inputMode="text"
                className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:bg-white transition-all"
              />
              <button type="button" disabled={sending || !text.trim()} onClick={sendMessage}
                className="bg-emerald-500 hover:bg-emerald-600 disabled:bg-gray-200 disabled:text-gray-400 text-white p-2.5 rounded-full transition-all flex-shrink-0 shadow-sm">
                <Send size={17} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="hidden md:flex flex-1 items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <MessageSquare size={28} className="text-emerald-400" />
            </div>
            <p className="text-gray-600 font-semibold">Select a conversation</p>
            <p className="text-gray-400 text-sm mt-1">Choose from the list on the left</p>
          </div>
        </div>
      )}

      {/* ── RIGHT: Contact Profile (xl screens only) ── */}
      {selected && (
        <div className="hidden xl:flex w-72 flex-col bg-white border-l border-gray-100 flex-shrink-0 overflow-y-auto">
          {/* Avatar + name */}
          <div className="px-5 pt-6 pb-4 text-center border-b border-gray-100">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-3 ${contactColor}`}>{contactInitial}</div>
            <p className="font-bold text-gray-900 text-base leading-tight">{selected.contact.name || selected.contact.phone}</p>
            <p className="text-sm text-gray-400 mt-0.5">{selected.contact.phone}</p>
            {selected.contact.tags && selected.contact.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 justify-center mt-3">
                {selected.contact.tags.map((tag, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-700">{tag}</span>
                ))}
              </div>
            )}
          </div>

          {/* Conversation */}
          <div className="px-5 py-4 border-b border-gray-100">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">Conversation</p>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Status</span>
                <span className={`flex items-center gap-1.5 font-semibold text-xs px-2.5 py-1 rounded-full ${selected.status === 'OPEN' ? 'bg-emerald-100 text-emerald-700' : selected.status === 'RESOLVED' ? 'bg-gray-100 text-gray-600' : 'bg-amber-100 text-amber-700'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${selected.status === 'OPEN' ? 'bg-emerald-500' : selected.status === 'RESOLVED' ? 'bg-gray-400' : 'bg-amber-500'}`} />
                  {selected.status.charAt(0) + selected.status.slice(1).toLowerCase()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Assigned</span>
                <span className="text-gray-900 font-medium text-xs">
                  {selected.assignedAgent
                    ? selected.assignedAgent.id === currentUserId ? 'You' : `${selected.assignedAgent.firstName} ${selected.assignedAgent.lastName}`
                    : <span className="text-gray-400">Unassigned</span>}
                </span>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-gray-500">24h window</span>
                  <span className={`text-xs font-semibold ${windowInfo.closed ? 'text-red-500' : windowInfo.pct < 25 ? 'text-red-500' : windowInfo.pct < 50 ? 'text-amber-500' : 'text-emerald-600'}`}>
                    {windowInfo.label}
                  </span>
                </div>
                {!windowInfo.closed ? (
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${windowInfo.pct > 50 ? 'bg-emerald-500' : windowInfo.pct > 25 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${windowInfo.pct}%` }} />
                  </div>
                ) : (
                  <div className="h-1.5 bg-red-100 rounded-full" />
                )}
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="px-5 py-4">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">Contact</p>
            <div className="space-y-3 text-sm">
              {selected.contact.email && (
                <div className="flex items-start gap-2.5">
                  <Mail size={14} className="text-gray-400 mt-0.5 flex-shrink-0" />
                  <span className="text-gray-700 break-all text-xs">{selected.contact.email}</span>
                </div>
              )}
              <div className="flex items-center gap-2.5">
                <CalendarDays size={14} className="text-gray-400 flex-shrink-0" />
                <span className="text-gray-500 text-xs">Since <span className="text-gray-700 font-medium">{new Date(selected.contact.createdAt).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Opted-in</span>
                <span className={`text-xs font-semibold ${selected.contact.optedOut ? 'text-red-500' : 'text-emerald-600'}`}>{selected.contact.optedOut ? 'No' : 'Yes'}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
