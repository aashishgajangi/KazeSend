import { Link } from 'react-router-dom';
import { MessageSquare, Users, Megaphone, CheckCircle, ArrowRight, Shield, Zap } from 'lucide-react';

function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <div
      className="bg-emerald-500 rounded-xl flex items-center justify-center flex-shrink-0"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 130 130" width={size * 0.7} height={size * 0.7}>
        <path d="M32 28 h66 a14 14 0 0 1 14 14 v42 a14 14 0 0 1 -14 14 h-38 l-22 18 v-18 h-6 a14 14 0 0 1 -14 -14 v-42 a14 14 0 0 1 14 -14 z" fill="#fff" />
        <path d="M56 46 v42 M56 66 L78 46 M56 66 L80 88" stroke="#10B981" strokeWidth="6" strokeLinecap="round" fill="none" />
      </svg>
    </div>
  );
}

function Wordmark({ size = 'text-xl' }: { size?: string }) {
  return (
    <span className={`font-bold ${size} tracking-tight`}>
      <span className="text-gray-900">kaze</span><span className="text-emerald-500">send</span>
    </span>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-gray-100 z-50">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <LogoMark size={34} />
            <Wordmark size="text-lg" />
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors px-3 py-2">
              Sign in
            </Link>
            <Link
              to="/register"
              className="bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
            >
              Get started free
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 pt-24 pb-28 text-center">
        <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 text-xs font-semibold px-3.5 py-1.5 rounded-full mb-8 border border-emerald-100">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          WhatsApp Business API Platform
        </div>
        <h1 className="text-5xl md:text-6xl font-bold text-gray-900 leading-[1.1] tracking-tight mb-6 max-w-3xl mx-auto">
          Send smarter messages<br />
          <span className="text-emerald-500">at scale</span>
        </h1>
        <p className="text-lg text-gray-500 mb-10 max-w-xl mx-auto leading-relaxed">
          Manage conversations, run bulk campaigns, and automate customer communication — all from one dashboard.
        </p>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold px-6 py-3 rounded-xl transition-colors text-sm shadow-sm shadow-emerald-200"
          >
            Start for free
            <ArrowRight size={15} />
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-gray-700 hover:text-gray-900 font-medium px-6 py-3 rounded-xl border border-gray-200 hover:border-gray-300 transition-colors text-sm bg-white"
          >
            Sign in
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="py-20" style={{ background: '#F7F8FA' }}>
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-gray-900 tracking-tight mb-3">Everything you need</h2>
            <p className="text-gray-500 text-base max-w-lg mx-auto">Built for businesses that rely on WhatsApp to connect with customers.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { icon: MessageSquare, title: 'Shared Inbox', desc: 'All WhatsApp conversations in one place. Assign chats, leave notes, and reply as a team.' },
              { icon: Megaphone, title: 'Bulk Campaigns', desc: 'Send approved template messages to thousands of contacts. Track delivered, read, and failed in real time.' },
              { icon: Users, title: 'Contact Management', desc: 'Organize contacts with labels, search by name or phone, and keep your audience clean.' },
              { icon: Shield, title: 'Secure & Reliable', desc: 'HMAC-verified webhooks, forward-only status transitions, and row-level org isolation.' },
              { icon: Zap, title: 'Quick Replies', desc: 'Save canned responses for common questions and reply faster without typing everything from scratch.' },
              { icon: CheckCircle, title: 'Delivery Tracking', desc: 'Real-time tick updates — single, double, and blue — directly in your chat view.' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="bg-white rounded-2xl p-6 border border-gray-100 hover:border-emerald-100 hover:shadow-sm transition-all">
                <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center mb-4">
                  <Icon size={19} className="text-emerald-600" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-1.5 text-sm">{title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24">
        <div className="max-w-6xl mx-auto px-6">
          <div className="bg-emerald-500 rounded-3xl px-10 py-14 text-center relative overflow-hidden">
            <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 20% 50%, #fff 0%, transparent 60%), radial-gradient(circle at 80% 20%, #fff 0%, transparent 50%)' }} />
            <div className="relative">
              <h2 className="text-3xl font-bold text-white mb-3 tracking-tight">Ready to get started?</h2>
              <p className="text-emerald-100 mb-8 text-base max-w-md mx-auto">Create your account and connect your WhatsApp Business number in minutes.</p>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 bg-white hover:bg-gray-50 text-emerald-600 font-semibold px-7 py-3 rounded-xl transition-colors text-sm shadow-md"
              >
                Create free account
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            {/* Brand */}
            <div className="md:col-span-2">
              <Link to="/" className="inline-flex items-center gap-2.5 mb-4">
                <LogoMark size={36} />
                <span className="text-xl font-bold tracking-tight">
                  <span className="text-gray-900">kaze</span><span className="text-emerald-500">send</span>
                </span>
              </Link>
              <p className="text-gray-500 text-sm leading-relaxed max-w-xs">
                WhatsApp Business messaging platform for modern teams.
              </p>
            </div>
            {/* Product links */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-4">Product</h4>
              <div className="space-y-2.5 text-sm text-gray-500">
                <Link to="/register" className="block hover:text-gray-900 transition-colors">Get started free</Link>
                <Link to="/login" className="block hover:text-gray-900 transition-colors">Sign in</Link>
              </div>
            </div>
            {/* Legal links */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-4">Legal</h4>
              <div className="space-y-2.5 text-sm text-gray-500">
                <Link to="/privacy" className="block hover:text-gray-900 transition-colors">Privacy Policy</Link>
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-gray-100">
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-gray-400">
            <span>© {new Date().getFullYear()} KazeSend. All rights reserved.</span>
            <span className="hidden md:block">WhatsApp Business API Platform</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
