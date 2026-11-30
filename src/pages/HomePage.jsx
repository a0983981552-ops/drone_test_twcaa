import React from 'react';
import {
  Clock,
  FileText,
  Award,
  BookOpen,
  PlayCircle,
  CheckCircle2,
  Layers,
  Shield,
  Calendar,
} from 'lucide-react';
import CoursePromoSection from '../components/CoursePromoSection.jsx';

const SHORT_CHAPTERS = {
  1: '民航法規',
  2: '飛行原理',
  3: '氣象',
  4: '緊急處置',
};

const SUBJECT_ACCENTS = {
  normal: {
    ring: 'hover:border-sky-400',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    btn: 'bg-sky-600 hover:bg-sky-700 text-white',
    bar: 'bg-sky-600',
  },
  pro: {
    ring: 'hover:border-indigo-400',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    btn: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    bar: 'bg-indigo-600',
  },
  renewal: {
    ring: 'hover:border-teal-400',
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
    btn: 'bg-teal-600 hover:bg-teal-700 text-white',
    bar: 'bg-teal-600',
  },
};

export default function HomePage({ config, onSelectExam, onOpenBank, onOpenCourseModal }) {
  const subjects = config?.subjects || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 px-6 py-8 text-white shadow-xl sm:px-10 sm:py-11">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300">
              <Shield className="h-3.5 w-3.5" />
              <span>交通部民用航空局學科測驗模擬系統</span>
            </div>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
              {config?.siteTitle || '遙控無人機操作證學科測驗平台'}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              完整收錄普通操作證、專業操作證與屆期換證官方題庫與專業解析。支援依四大章節隨機抽題、倒數計時作答、考後立即判讀得分與錯題理由說明，並提供題庫閱覽與自我練習區。
            </p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-300">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                四大章節配比隨機抽題
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                保留原 (A)-(D) 選項順序
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                每題皆附法規與原理詳解
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col">
            <div className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4 backdrop-blur-sm">
              <div className="text-xs text-slate-400">現有題庫總量</div>
              <div className="font-mono-num mt-1 text-3xl font-extrabold text-white">
                {subjects.reduce((acc, s) => acc + (s.bankTotal || 0), 0).toLocaleString()}
                <span className="ml-1 text-sm font-medium text-slate-400">題</span>
              </div>
              <div className="mt-1 text-xs text-sky-300">
                涵蓋民航法規・飛行原理・氣象・緊急處置
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenBank('normal')}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <BookOpen className="h-4 w-4" />
              <span>直接進入題庫閱覽區</span>
            </button>
          </div>
        </div>
      </section>

      {/* Subject Cards */}
      <section className="mt-8">
        <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold text-slate-900">選擇學科測驗科目</h2>
            <p className="text-sm text-slate-500">
              比照民航局學科測驗標準（滿分 100 分，80 分及格，答錯不倒扣）
            </p>
          </div>
          {config?.requireExamineeInfo && (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
              本系統已啟用考前填寫「姓名與辨識碼」
            </span>
          )}
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {subjects.map((subj) => {
            const accent = SUBJECT_ACCENTS[subj.key] || SUBJECT_ACCENTS.normal;
            const quotas = subj.chapterQuotas || {};
            const pointsPerQ = subj.questionCount ? Number((100 / subj.questionCount).toFixed(2)) : 5;

            return (
              <div
                key={subj.key}
                className={`group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${accent.ring}`}
              >
                <div className={`h-1.5 w-full ${accent.bar}`} />
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${accent.badge}`}
                    >
                      {subj.badge || '學科測驗'}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-slate-400">
                      <Calendar className="h-3.5 w-3.5" />
                      {subj.updatedDate || '最新版'}
                    </span>
                  </div>

                  <h3 className="mt-3 text-2xl font-extrabold text-slate-900">{subj.name}</h3>
                  <p className="mt-1.5 text-sm text-slate-500">{subj.subtitle}</p>

                  {/* Key metrics */}
                  <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                    <div>
                      <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
                        <FileText className="h-3 w-3" /> 測驗題數
                      </div>
                      <div className="font-mono-num mt-0.5 text-base font-bold text-slate-900">
                        {subj.questionCount} 題
                      </div>
                      <div className="text-[11px] text-slate-400">每題 {pointsPerQ} 分</div>
                    </div>
                    <div className="border-x border-slate-200">
                      <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" /> 測驗限時
                      </div>
                      <div className="font-mono-num mt-0.5 text-base font-bold text-slate-900">
                        {subj.durationMinutes} 分
                      </div>
                      <div className="text-[11px] text-slate-400">倒數計時</div>
                    </div>
                    <div>
                      <div className="flex items-center justify-center gap-1 text-[11px] text-slate-500">
                        <Award className="h-3 w-3" /> 及格標準
                      </div>
                      <div className="font-mono-num mt-0.5 text-base font-bold text-emerald-700">
                        {subj.passingScore} 分
                      </div>
                      <div className="text-[11px] text-slate-400">題庫 {subj.bankTotal} 題</div>
                    </div>
                  </div>

                  {/* Chapter breakdown */}
                  <div className="mt-4">
                    <div className="flex items-center gap-1 text-xs font-semibold text-slate-500">
                      <Layers className="h-3.5 w-3.5" />
                      四章抽題配置（抽題／題庫）
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
                      {[1, 2, 3, 4].map((ch) => (
                        <div
                          key={ch}
                          className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5"
                        >
                          <span className="text-slate-600">{SHORT_CHAPTERS[ch]}</span>
                          <span className="font-mono-num font-bold text-slate-800">
                            {quotas[String(ch)] ?? 0}
                            <span className="font-normal text-slate-400">
                              /{subj.chapterCounts?.[ch] ?? 0}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-6 flex flex-col gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => onSelectExam(subj)}
                      disabled={!subj.bankTotal}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold shadow-sm transition disabled:opacity-50 ${accent.btn}`}
                    >
                      <PlayCircle className="h-4 w-4" />
                      <span>開始模擬測驗</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenBank(subj.key)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <BookOpen className="h-4 w-4 text-slate-500" />
                      <span>瀏覽題庫 ({subj.bankTotal} 題)</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Course Promotion Poster Section (Below the 3 Exam Subject Cards) */}
      <CoursePromoSection variant="home" onOpenModal={onOpenCourseModal} />
    </div>
  );
}
