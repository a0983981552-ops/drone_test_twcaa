import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Phone,
  Mail,
  MessageCircle,
  CheckCircle2,
  AlertCircle,
  Send,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api.js';

export default function CourseLeadModal({ context, onClose, onOpenPrivacy }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [lineId, setLineId] = useState('');
  const [consentAgreed, setConsentAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');

  useEffect(() => {
    if (context) {
      setName(context.initialName || localStorage.getItem('uav_last_name') || '');
      setPhone('');
      setEmail('');
      setLineId('');
      setConsentAgreed(false);
      setError('');
      setSubmittedMsg('');
    }
  }, [context]);

  if (!context) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('請輸入您的姓名。');
      return;
    }
    if (!phone.trim()) {
      setError('請輸入您的聯絡號碼。');
      return;
    }
    if (!consentAgreed) {
      setError('請先勾選同意個人資料使用條款，方可送出資料。');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitCourseLead({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        lineId: lineId.trim(),
        consentAgreed: true,
        source: context.source || 'home',
        examSubject: context.examSubject || '',
        examScore: context.examScore ?? null,
        examPassed: context.examPassed ?? null,
      });
      setSubmittedMsg(res.message || '已收到您的報名諮詢資料，我們將儘速與您聯繫！');
    } catch (err) {
      setError(err.message || '送出失敗，請稍後再試。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between bg-slate-900 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">無人機專業操作證培訓課程報名／諮詢</h2>
              <p className="mt-0.5 text-xs text-slate-300">
                填寫聯絡方式，由專業課程團隊為您提供最新開課梯次與考照輔導資訊
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {submittedMsg ? (
          <div className="p-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h3 className="mt-4 text-xl font-extrabold text-slate-900">資料已成功送出！</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{submittedMsg}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              返回測驗平台
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            {/* Required: Name */}
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                姓名 <span className="text-rose-600">* 必填</span>
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="請輸入您的姓名"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
            </div>

            {/* Required: Phone */}
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                聯絡號碼 <span className="text-rose-600">* 必填</span>
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="例如：0912-345-678"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
            </div>

            {/* Optional: Email */}
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Email <span className="font-normal text-slate-400">（選填）</span>
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="例如：example@gmail.com"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
            </div>

            {/* Optional: Line ID */}
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Line ID <span className="font-normal text-slate-400">（選填）</span>
              </label>
              <div className="relative">
                <MessageCircle className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={lineId}
                  onChange={(e) => setLineId(e.target.value)}
                  placeholder="請輸入您的 Line ID 以便快速聯繫"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
            </div>

            {/* Mandatory Consent Checkbox */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={consentAgreed}
                  onChange={(e) => setConsentAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span className="text-xs leading-relaxed text-slate-700">
                  <strong className="text-slate-900">【必填同意】</strong>
                  我已詳閱並同意本平台蒐集、處理及使用本人上述填寫之個人資料，作為無人機操作證培訓課程諮詢、開課通知與後續聯繫使用。
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenPrivacy();
                    }}
                    className="ml-1 inline-flex items-center gap-0.5 font-semibold text-sky-700 underline hover:text-sky-900"
                  >
                    <ShieldCheck className="h-3 w-3" />
                    查看隱私權與個資保護政策
                  </button>
                </span>
              </label>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={submitting || !consentAgreed}
                className="flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>{submitting ? '傳送中...' : '同意並送出報名資料'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
