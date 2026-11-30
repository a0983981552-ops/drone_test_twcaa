import React, { useState } from 'react';
import { X, Clock, FileCheck2, Award, User, Hash, AlertCircle, Play } from 'lucide-react';

const SHORT_CHAPTERS = {
  1: '法規',
  2: '飛行原理',
  3: '氣象',
  4: '緊急處置',
};

export default function ExamSetupModal({
  subject,
  requireExamineeInfo,
  onClose,
  onStart,
  loading,
  error,
}) {
  const [name, setName] = useState(() => localStorage.getItem('uav_last_name') || '');
  const [code, setCode] = useState(() => localStorage.getItem('uav_last_code') || '');
  const [localError, setLocalError] = useState('');

  if (!subject) return null;

  const pointsPerQ = Number((100 / subject.questionCount).toFixed(2));
  const quotas = subject.chapterQuotas || { 1: 5, 2: 5, 3: 5, 4: 5 };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanCode = code.trim();
    if (requireExamineeInfo && (!cleanName || !cleanCode)) {
      setLocalError('系統已啟用強制填寫，請完整輸入「考生姓名」與「辨識碼」。');
      return;
    }
    setLocalError('');
    if (cleanName) localStorage.setItem('uav_last_name', cleanName);
    if (cleanCode) localStorage.setItem('uav_last_code', cleanCode);
    onStart({
      subject: subject.key,
      examineeName: cleanName,
      examineeCode: cleanCode,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between bg-slate-900 px-6 py-5 text-white">
          <div>
            <span className="inline-block rounded-full bg-sky-500/20 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
              {subject.badge || '模擬測驗'}
            </span>
            <h2 className="mt-1.5 text-xl font-bold">{subject.name} 學科模擬測驗</h2>
            <p className="mt-0.5 text-xs text-slate-300">
              依四大章節隨機抽題・選項順序不打亂・計時結束自動交卷
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {/* Exam Specs Summary */}
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center">
            <div>
              <div className="flex items-center justify-center gap-1 text-xs text-slate-500">
                <FileCheck2 className="h-3.5 w-3.5 text-sky-600" />
                抽題總數
              </div>
              <div className="font-mono-num mt-0.5 text-lg font-bold text-slate-900">
                {subject.questionCount} 題
              </div>
              <div className="text-[11px] text-slate-500">每題 {pointsPerQ} 分</div>
            </div>
            <div className="border-x border-slate-200">
              <div className="flex items-center justify-center gap-1 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5 text-sky-600" />
                測驗時間
              </div>
              <div className="font-mono-num mt-0.5 text-lg font-bold text-slate-900">
                {subject.durationMinutes} 分鐘
              </div>
              <div className="text-[11px] text-slate-500">倒數計時</div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-xs text-slate-500">
                <Award className="h-3.5 w-3.5 text-emerald-600" />
                及格標準
              </div>
              <div className="font-mono-num mt-0.5 text-lg font-bold text-emerald-700">
                {subject.passingScore} 分
              </div>
              <div className="text-[11px] text-slate-500">滿分 100 分</div>
            </div>
          </div>

          {/* 4-Chapter Quotas */}
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-500">四大章節抽題配比：</div>
            <div className="mt-1.5 grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((ch) => (
                <div
                  key={ch}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center"
                >
                  <div className="text-[11px] text-slate-500">{SHORT_CHAPTERS[ch]}</div>
                  <div className="font-mono-num text-sm font-bold text-slate-800">
                    {quotas[String(ch)] ?? 0} 題
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Examinee Info Inputs */}
          <div className="mt-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">考生基本資料</h3>
              {requireExamineeInfo ? (
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  必填項目
                </span>
              ) : (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  選填（可留空直接開始）
                </span>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                考生姓名 {requireExamineeInfo && <span className="text-rose-600">*</span>}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="請輸入姓名（例如：王小明）"
                  required={requireExamineeInfo}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                辨識碼 {requireExamineeInfo && <span className="text-rose-600">*</span>}
              </label>
              <div className="relative">
                <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="例如：身分證末四碼、學員編號或員工代號"
                  required={requireExamineeInfo}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
            </div>
          </div>

          {(localError || error) && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{localError || error}</span>
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-60"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{loading ? '正在抽題組卷...' : '開始計時作答'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
