import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#F0F2F5' }}>
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex flex-col items-center gap-3">
            <div className="w-14 h-14 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-100">
              <svg viewBox="0 0 130 130" width="34" height="34">
                <path d="M32 28 h66 a14 14 0 0 1 14 14 v42 a14 14 0 0 1 -14 14 h-38 l-22 18 v-18 h-6 a14 14 0 0 1 -14 -14 v-42 a14 14 0 0 1 14 -14 z" fill="#fff" />
                <path d="M56 46 v42 M56 66 L78 46 M56 66 L80 88" stroke="#10B981" strokeWidth="6" strokeLinecap="round" fill="none" />
              </svg>
            </div>
            <span className="text-2xl font-bold tracking-tight">
              <span className="text-gray-900">kaze</span><span className="text-emerald-500">send</span>
            </span>
          </Link>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          {sent ? (
            <div className="text-center space-y-4">
              <div className="w-14 h-14 bg-emerald-50 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle size={28} className="text-emerald-500" />
              </div>
              <div>
                <p className="font-semibold text-gray-900">Check your email</p>
                <p className="text-sm text-gray-500 mt-1.5 leading-relaxed">
                  If <strong className="text-gray-700">{email}</strong> has an account, a reset link has been sent. Check your spam folder too.
                </p>
              </div>
              <Link to="/login" className="inline-block text-sm text-emerald-600 font-semibold hover:text-emerald-700 mt-2">
                ← Back to sign in
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-lg font-semibold text-gray-900 mb-1">Reset your password</h1>
              <p className="text-sm text-gray-500 mb-6">We'll send a reset link to your email</p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Email address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent transition-all"
                    placeholder="you@company.com"
                    required
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
                >
                  {loading ? 'Sending…' : 'Send reset link'}
                </button>
              </form>
            </>
          )}
        </div>

        {!sent && (
          <p className="text-center text-sm text-gray-500 mt-5">
            <Link to="/login" className="text-emerald-600 font-semibold hover:text-emerald-700">← Back to sign in</Link>
          </p>
        )}
      </div>
    </div>
  );
}
