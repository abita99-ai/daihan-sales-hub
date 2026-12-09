import React, { useState } from 'react';
import { Lock, Mail, ShieldCheck, KeyRound } from 'lucide-react';
import { useHub } from '../context/HubContext';

export const LoginScreen: React.FC = () => {
  const { currentUser, login, completePasswordChange, logout } = useHub();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  if (currentUser && currentUser.mustChangePassword) {
    const handlePassSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (newPass.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (newPass !== confirmPass) {
        setError('Passwords do not match.');
        return;
      }
      setError('');
      completePasswordChange(newPass);
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 px-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Mandatory Password Update</h1>
              <p className="text-xs text-slate-500">First-login security check for {currentUser.email}</p>
            </div>
          </div>
          <form onSubmit={handlePassSubmit} className="space-y-4 mt-6">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">New Password (min. 8 chars)</label>
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
              <input
                type="password"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 outline-none"
                required
              />
            </div>
            {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
            <button
              type="submit"
              className="w-full py-2.5 bg-sky-700 hover:bg-sky-800 text-white font-semibold rounded-xl text-sm transition"
            >
              Update Password & Enter Hub
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-700"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = login(email, password);
    if (!res.ok) setError(res.error || 'Login failed');
    else setError('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0b1f33] via-[#0f2942] to-[#163d61] px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-[#0f2942] text-sky-400 flex items-center justify-center font-extrabold text-xl">
            D
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Daihan Scientific Global Sales Hub</h1>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Closed B2B Partner Platform
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Partner / HQ Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 outline-none"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 outline-none"
                required
              />
            </div>
          </div>
          {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
          <button
            type="submit"
            className="w-full py-2.5 bg-[#0f2942] hover:bg-[#173b5e] text-white font-semibold rounded-xl text-sm transition cursor-pointer"
          >
            Sign In
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Demo / Quick Test Accounts
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail('admin@daihan-sci.com');
                setPassword('password123');
                setError('');
              }}
              className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-sky-400 hover:bg-sky-50 transition"
            >
              <div className="text-xs font-bold text-slate-800">Admin (PO)</div>
              <div className="text-[11px] text-slate-500 truncate">admin@daihan-sci.com</div>
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail('partner.eu@labdist.de');
                setPassword('changeme123');
                setError('');
              }}
              className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-sky-400 hover:bg-sky-50 transition"
            >
              <div className="text-xs font-bold text-slate-800">Reseller (1st Login)</div>
              <div className="text-[11px] text-slate-500 truncate">partner.eu@labdist.de</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
