import React, { useState } from 'react';
import { ArrowLeft, Lock, Mail, User as UserIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';

export function AuthPages({ mode }: { mode: 'login' | 'register' }) {
  const { setPage, setSession, styles, showToast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredStyle, setPreferredStyle] = useState('modern-minimalist');
  const [defaultBudget, setDefaultBudget] = useState('250000');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await api.register({
          name,
          email,
          password,
          preferredStyle,
          defaultBudgetInr: Number(defaultBudget) || 250000,
        });
        setSession(res.token, res.user);
        showToast(`Welcome to Design Nest, ${res.user.name}.`, 'success');
        setPage('dashboard');
      } else {
        const res = await api.login({ email, password });
        setSession(res.token, res.user);
        showToast(`Welcome back, ${res.user.name}.`, 'success');
        setPage('dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#121110] text-[#181715] dark:text-[#F5F2EC] flex flex-col justify-center px-6 py-12">
      <div className="max-w-md w-full mx-auto">
        <button
          onClick={() => setPage('landing')}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#6B6359] dark:text-[#9E9589] hover:text-[#181715] dark:hover:text-[#F5F2EC] mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Design Nest</span>
        </button>

        <div className="p-8 rounded-xl border border-[#E5DFD5] dark:border-[#2A2723] bg-white dark:bg-[#191714]">
          <p className="text-xs font-medium text-[#9A7843] dark:text-[#C9A76C] mb-1">
            {mode === 'login' ? 'Client & Designer Access' : 'Create Studio Account'}
          </p>
          <h1 className="font-display text-3xl font-semibold mb-2">
            {mode === 'login' ? 'Sign in to Design Nest' : 'Join Design Nest'}
          </h1>
          <p className="text-xs text-[#6B6359] dark:text-[#9E9589] mb-6">
            Save room analyses, 2D floor plans, 3D configurations, and INR budgets securely to your workspace.
          </p>

          {error && (
            <div className="mb-5 p-3 rounded-lg border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium mb-1.5">Full Name</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E8579]" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Mehta"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110] focus:outline-none focus:border-[#B08D57]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E8579]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@studio.in"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110] focus:outline-none focus:border-[#B08D57]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E8579]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110] focus:outline-none focus:border-[#B08D57]"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-medium mb-1.5">Preferred Style</label>
                  <select
                    value={preferredStyle}
                    onChange={(e) => setPreferredStyle(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110] focus:outline-none focus:border-[#B08D57]"
                  >
                    {styles.map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Default Budget (₹)</label>
                  <input
                    type="number"
                    min={25000}
                    step={5000}
                    value={defaultBudget}
                    onChange={(e) => setDefaultBudget(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono-tabular rounded-lg border border-[#D7CFC2] dark:border-[#34302A] bg-[#FAF9F6] dark:bg-[#121110] focus:outline-none focus:border-[#B08D57]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#181715] dark:bg-[#C9A76C] text-white dark:text-[#121110] text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E5DFD5] dark:border-[#2A2723] flex items-center justify-between text-xs text-[#6B6359] dark:text-[#9E9589]">
            <span>{mode === 'login' ? 'New to Design Nest?' : 'Already have an account?'}</span>
            <button
              onClick={() => setPage(mode === 'login' ? 'register' : 'login')}
              className="font-semibold text-[#9A7843] dark:text-[#C9A76C] hover:underline cursor-pointer"
            >
              {mode === 'login' ? 'Register Account' : 'Sign In'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
