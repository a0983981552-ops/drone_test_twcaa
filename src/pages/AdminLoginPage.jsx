import React, { useState } from 'react';
import { ShieldCheck, Lock, User, AlertCircle, LogIn } from 'lucide-react';
import { api, setAdminToken } from '../api.js';

export default function AdminLoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('superuser');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.adminLogin(username, password);
      setAdminToken(res.token);
      onLoginSuccess(res.admin);
    } catch (err) {
      setError(err.message || '登入失敗，請檢查帳號與密碼。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        <div className="bg-slate-900 px-7 py-7 text-center text-white">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-400">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-xl font-bold">管理員後台登入</h1>
          <p className="mt-1 text-xs text-slate-400">
            題庫匯入更新・系統參數設定・考生成績查閱
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-7">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">管理員帳號</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                placeholder="請輸入管理員帳號"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">管理員密碼</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="請輸入密碼"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{loading ? '驗證中...' : '登入管理後台'}</span>
          </button>

          <p className="text-center text-[11px] text-slate-400">
            預設初始帳號：<span className="font-mono-num font-semibold text-slate-600">superuser</span>
            　初始密碼：<span className="font-mono-num font-semibold text-slate-600">123456</span>
            <br />
            登入後可於「帳號安全」分頁修改密碼
          </p>
        </form>
      </div>
    </div>
  );
}
