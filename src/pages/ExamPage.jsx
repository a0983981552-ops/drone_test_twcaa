import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Clock,
  Flag,
  ChevronLeft,
  ChevronRight,
  Send,
  AlertTriangle,
  LayoutList,
  Square,
  CheckCircle2,
  User,
} from 'lucide-react';

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function ExamPage({ session, onSubmitExam, submitting }) {
  const questions = session?.questions || [];
  const totalSeconds = session?.durationSeconds || 1800;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [viewMode, setViewMode] = useState('single'); // 'single' | 'all'
  const [remaining, setRemaining] = useState(totalSeconds);
  const [showConfirm, setShowConfirm] = useState(false);

  const submittedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const remainingRef = useRef(remaining);
  remainingRef.current = remaining;

  const triggerSubmit = useCallback(
    (auto = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const elapsed = Math.max(1, totalSeconds - remainingRef.current);
      onSubmitExam({
        subject: session.subject,
        examineeName: session.examineeName,
        examineeCode: session.examineeCode,
        questionIds: questions.map((q) => q.id),
        answers: answersRef.current,
        durationSeconds: elapsed,
        autoSubmitted: auto,
      });
    },
    [onSubmitExam, questions, session, totalSeconds]
  );

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setTimeout(() => triggerSubmit(true), 50);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [triggerSubmit]);

  // Warn before browser refresh/close
  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (!submittedRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Keyboard shortcuts in single mode
  useEffect(() => {
    if (viewMode !== 'single' || showConfirm) return;
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const curQ = questions[currentIdx];
      if (!curQ) return;
      if (e.key === 'ArrowRight') {
        setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else {
        const k = e.key.toUpperCase();
        if (['A', 'B', 'C', 'D'].includes(k)) {
          setAnswers((prev) => ({ ...prev, [curQ.id]: k }));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, showConfirm, currentIdx, questions]);

  const answeredCount = Object.keys(answers).length;
  const unansweredCount = questions.length - answeredCount;
  const flaggedCount = Object.values(flagged).filter(Boolean).length;
  const progressPct = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;

  const isLowTime = remaining <= 300 && remaining > 60;
  const isCriticalTime = remaining <= 60;

  const selectOption = (qId, key) => {
    setAnswers((prev) => ({ ...prev, [qId]: key }));
  };

  const toggleFlag = (qId) => {
    setFlagged((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const renderQuestionCard = (q, idx) => {
    const selected = answers[q.id];
    const isFlagged = Boolean(flagged[q.id]);

    return (
      <div
        key={q.id}
        id={`exam-q-${idx}`}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="font-mono-num flex h-8 min-w-[2.25rem] items-center justify-center rounded-lg bg-slate-900 px-2 text-sm font-bold text-white">
              第 {q.index} 題
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {q.chapterName}
            </span>
          </div>
          <button
            type="button"
            onClick={() => toggleFlag(q.id)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              isFlagged
                ? 'border-amber-300 bg-amber-50 text-amber-700'
                : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
            }`}
          >
            <Flag className={`h-3.5 w-3.5 ${isFlagged ? 'fill-amber-500 text-amber-500' : ''}`} />
            <span>{isFlagged ? '已標記待確認' : '標記此題'}</span>
          </button>
        </div>

        <h2 className="mt-5 text-lg font-bold leading-relaxed text-slate-900 sm:text-xl">
          {q.question}
        </h2>

        <div className="mt-5 space-y-3">
          {q.options.map((opt) => {
            const isSelected = selected === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => selectOption(q.id, opt.key)}
                className={`flex w-full items-start gap-3.5 rounded-xl border-2 p-4 text-left transition-all ${
                  isSelected
                    ? 'border-sky-600 bg-sky-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <span
                  className={`font-mono-num mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold transition ${
                    isSelected
                      ? 'bg-sky-600 text-white'
                      : 'border border-slate-300 bg-slate-50 text-slate-700'
                  }`}
                >
                  {opt.key}
                </span>
                <span className="pt-0.5 text-sm leading-relaxed font-medium text-slate-800 sm:text-base">
                  {opt.text}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const currentQ = questions[currentIdx];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Top Exam Status Bar */}
      <div className="sticky top-[65px] z-30 mb-6 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-md backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-lg bg-slate-900 px-3 py-1 text-sm font-bold text-white">
              {session.subjectName}
            </span>
            <span className="flex items-center gap-1.5 text-sm font-medium text-slate-600">
              <User className="h-4 w-4 text-slate-400" />
              {session.examineeName}
              {session.examineeCode && session.examineeCode !== '-' && (
                <span className="font-mono-num rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                  {session.examineeCode}
                </span>
              )}
            </span>
            <span className="hidden text-xs text-slate-400 md:inline">
              每題 {session.pointsPerQuestion} 分・{session.passingScore} 分及格
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 transition ${
                  viewMode === 'single'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Square className="h-3.5 w-3.5" />
                單題模式
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 transition ${
                  viewMode === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                全卷模式
              </button>
            </div>

            {/* Timer */}
            <div
              className={`font-mono-num flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-base font-bold ${
                isCriticalTime
                  ? 'animate-pulse border-rose-300 bg-rose-50 text-rose-700'
                  : isLowTime
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-slate-50 text-slate-900'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatTime(remaining)}</span>
            </div>

            {/* Submit Button */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowConfirm(true)}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? '批改中...' : '交卷評分'}</span>
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-3 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-sky-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="font-mono-num text-xs font-semibold text-slate-600">
            已答 {answeredCount} / {questions.length} 題 ({progressPct}%)
          </span>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Question Area */}
        <div className="lg:col-span-8 xl:col-span-9">
          {viewMode === 'single' && currentQ ? (
            <>
              {renderQuestionCard(currentQ, currentIdx)}

              {/* Prev / Next Navigation */}
              <div className="mt-5 flex items-center justify-between">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  上一題
                </button>
                <span className="hidden text-xs text-slate-400 sm:inline">
                  提示：可使用鍵盤 A / B / C / D 作答，← / → 切換題目
                </span>
                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                    className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
                  >
                    下一題
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowConfirm(true)}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    完成並交卷
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-5">
              {questions.map((q, idx) => renderQuestionCard(q, idx))}
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setShowConfirm(true)}
                  className="flex items-center gap-2 rounded-xl bg-emerald-600 px-8 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-emerald-700"
                >
                  <Send className="h-5 w-5" />
                  <span>確認交卷評分（已答 {answeredCount}/{questions.length}）</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Question Navigator Sidebar */}
        <aside className="lg:col-span-4 xl:col-span-3">
          <div className="sticky top-[195px] rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">題號導覽卡</h3>
            <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-600" /> 已作答 ({answeredCount})
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm border border-slate-300 bg-white" /> 未作答 ({unansweredCount})
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> 標記 ({flaggedCount})
              </span>
            </div>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isAnswered = Boolean(answers[q.id]);
                const isFlagged = Boolean(flagged[q.id]);
                const isCurrent = viewMode === 'single' && idx === currentIdx;

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      if (viewMode === 'single') {
                        setCurrentIdx(idx);
                      } else {
                        document
                          .getElementById(`exam-q-${idx}`)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                    }}
                    className={`font-mono-num relative flex h-10 items-center justify-center rounded-lg text-xs font-bold transition ${
                      isCurrent
                        ? 'ring-2 ring-slate-900 ring-offset-1 ' +
                          (isAnswered ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-900')
                        : isAnswered
                          ? 'bg-sky-600 text-white hover:bg-sky-700'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {q.index}
                    {isFlagged && (
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Confirm Submit Modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                  unansweredCount > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {unansweredCount > 0 ? (
                  <AlertTriangle className="h-6 w-6" />
                ) : (
                  <CheckCircle2 className="h-6 w-6" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">確認交卷並立即評分？</h3>
                <p className="text-xs text-slate-500">交卷後將立即計算成績並顯示所有錯題解析</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
              <div className="flex justify-between py-1">
                <span>已作答題數</span>
                <span className="font-mono-num font-bold text-sky-700">
                  {answeredCount} / {questions.length} 題
                </span>
              </div>
              {unansweredCount > 0 && (
                <div className="flex justify-between py-1 text-rose-700">
                  <span>尚未作答題數</span>
                  <span className="font-mono-num font-bold">{unansweredCount} 題</span>
                </div>
              )}
              {flaggedCount > 0 && (
                <div className="flex justify-between py-1 text-amber-700">
                  <span>已標記待確認</span>
                  <span className="font-mono-num font-bold">{flaggedCount} 題</span>
                </div>
              )}
              <div className="flex justify-between py-1">
                <span>剩餘時間</span>
                <span className="font-mono-num font-bold">{formatTime(remaining)}</span>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                繼續檢查
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setShowConfirm(false);
                  triggerSubmit(false);
                }}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? '評分中...' : '確認交卷'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
