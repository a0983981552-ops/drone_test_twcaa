import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  Home,
  BookOpen,
  Clock,
  Lightbulb,
  User,
  Award,
  BarChart3,
} from 'lucide-react';
import CoursePromoSection from '../components/CoursePromoSection.jsx';

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m} 分 ${s} 秒`;
}

export default function ResultPage({ result, onRetry, onHome, onOpenBank, onOpenCourseModal }) {
  const wrongItems = (result?.details || []).filter((d) => !d.isCorrect);
  const [filter, setFilter] = useState(wrongItems.length > 0 ? 'wrong' : 'all');

  if (!result) return null;

  const displayItems = filter === 'wrong' ? wrongItems : result.details || [];
  const chapterStats = result.chapterStats || {};

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {/* Score Summary Banner */}
      <section
        className={`relative overflow-hidden rounded-3xl p-6 text-white shadow-xl sm:p-9 ${
          result.passed
            ? 'bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950'
            : 'bg-gradient-to-br from-slate-900 via-slate-900 to-rose-950'
        }`}
      >
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-sky-200">
                {result.subjectName} 學科測驗結果
              </span>
              {result.autoSubmitted && (
                <span className="rounded-full bg-amber-500/25 px-3 py-1 text-xs font-semibold text-amber-200">
                  時間到自動交卷
                </span>
              )}
            </div>

            <div className="mt-4 flex items-center gap-4">
              <div className="font-mono-num text-6xl font-extrabold tracking-tight sm:text-7xl">
                {result.score}
                <span className="ml-1 text-2xl font-semibold text-slate-300">分</span>
              </div>
              <div
                className={`rounded-2xl border-2 px-4 py-2 text-center ${
                  result.passed
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                    : 'border-rose-400 bg-rose-500/20 text-rose-300'
                }`}
              >
                <div className="text-xl font-extrabold tracking-wide">
                  {result.passed ? '測驗及格' : '未達及格'}
                </div>
                <div className="text-xs opacity-90">及格門檻 {result.passingScore} 分</div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-300">
              <span className="flex items-center gap-1.5">
                <User className="h-4 w-4 text-slate-400" />
                考生：{result.examineeName}（辨識碼：{result.examineeCode}）
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-slate-400" />
                作答耗時：{formatDuration(result.durationSeconds)}
              </span>
            </div>
          </div>

          {/* Right Mini Stats */}
          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-center backdrop-blur-sm">
            <div>
              <div className="text-xs text-slate-400">總題數</div>
              <div className="font-mono-num mt-1 text-2xl font-bold">{result.totalQuestions}</div>
            </div>
            <div className="border-x border-white/10 px-3">
              <div className="text-xs text-emerald-300">答對</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-emerald-400">
                {result.correctCount}
              </div>
            </div>
            <div>
              <div className="text-xs text-rose-300">答錯</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-rose-400">
                {result.wrongCount}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-7 flex flex-wrap gap-3 border-t border-white/10 pt-5">
          <button
            type="button"
            onClick={onRetry}
            className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-sky-400"
          >
            <RotateCcw className="h-4 w-4" />
            再測一次「{result.subjectName}」
          </button>
          <button
            type="button"
            onClick={() => onOpenBank(result.subject)}
            className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            <BookOpen className="h-4 w-4" />
            前往題庫複習
          </button>
          <button
            type="button"
            onClick={onHome}
            className="flex items-center gap-2 rounded-xl border border-white/20 bg-transparent px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
          >
            <Home className="h-4 w-4" />
            返回首頁
          </button>
        </div>
      </section>

      {/* Chapter Accuracy Breakdown */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <BarChart3 className="h-5 w-5 text-sky-600" />
          四大章節作答能力分析
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((ch) => {
            const stat = chapterStats[ch] || chapterStats[String(ch)];
            if (!stat || stat.total === 0) return null;
            const pct = Math.round((stat.correct / stat.total) * 100);
            const barColor =
              pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-amber-500' : 'bg-rose-500';
            return (
              <div key={ch} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <div className="text-xs font-semibold text-slate-500">
                  {stat.name.replace(/^第[一二三四]章\s*/, '')}
                </div>
                <div className="mt-1.5 flex items-baseline justify-between">
                  <span className="font-mono-num text-xl font-extrabold text-slate-900">
                    {pct}%
                  </span>
                  <span className="font-mono-num text-xs font-medium text-slate-500">
                    答對 {stat.correct} / {stat.total}
                  </span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-200">
                  <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dynamic Course Promo Section (Above Question Review & Explanations) */}
      <CoursePromoSection
        variant="result"
        result={result}
        onOpenModal={onOpenCourseModal}
      />

      {/* Review Filter Tabs */}
      <section className="mt-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">
            試題檢討與理由說明
          </h2>
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-sm font-semibold shadow-xs">
            <button
              type="button"
              onClick={() => setFilter('wrong')}
              className={`rounded-lg px-4 py-1.5 transition ${
                filter === 'wrong'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              只看錯題 ({wrongItems.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-lg px-4 py-1.5 transition ${
                filter === 'all'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              全部題目 ({result.totalQuestions})
            </button>
          </div>
        </div>

        {displayItems.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-10 text-center">
            <Award className="mx-auto h-12 w-12 text-emerald-600" />
            <h3 className="mt-3 text-lg font-bold text-emerald-900">太棒了！本次測驗完全無錯題！</h3>
            <p className="mt-1 text-sm text-emerald-700">
              您可以切換至「全部題目」複習每一題的詳細解析與法規依據。
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {displayItems.map((item) => (
              <div
                key={item.id}
                className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${
                  item.isCorrect ? 'border-slate-200' : 'border-rose-200'
                }`}
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 ${
                    item.isCorrect ? 'bg-emerald-50/70' : 'bg-rose-50/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {item.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-600" />
                    )}
                    <span className="font-mono-num text-sm font-bold text-slate-900">
                      第 {item.index} 題
                    </span>
                    <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      {item.chapterName}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-bold">
                    <span className={item.isCorrect ? 'text-emerald-700' : 'text-rose-700'}>
                      您的作答：{item.userAnswer ? `(${item.userAnswer})` : '未作答'}
                    </span>
                    <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-white">
                      正確答案：({item.correctAnswer})
                    </span>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  <h3 className="text-base font-bold leading-relaxed text-slate-900 sm:text-lg">
                    {item.question}
                  </h3>

                  <div className="mt-4 space-y-2">
                    {['A', 'B', 'C', 'D'].map((key) => {
                      const isCorrectOpt = key === item.correctAnswer;
                      const isUserWrong = !item.isCorrect && key === item.userAnswer;
                      return (
                        <div
                          key={key}
                          className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${
                            isCorrectOpt
                              ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-950'
                              : isUserWrong
                                ? 'border-rose-300 bg-rose-50 font-medium text-rose-900'
                                : 'border-slate-100 bg-slate-50/50 text-slate-700'
                          }`}
                        >
                          <span
                            className={`font-mono-num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                              isCorrectOpt
                                ? 'bg-emerald-600 text-white'
                                : isUserWrong
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {key}
                          </span>
                          <span className="pt-0.5 leading-relaxed">{item.options[key]}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Explanation / Reasoning Box */}
                  <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50/70 p-4">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                      <Lightbulb className="h-4 w-4 text-sky-600" />
                      解析與理由說明
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                      {item.explanation}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
