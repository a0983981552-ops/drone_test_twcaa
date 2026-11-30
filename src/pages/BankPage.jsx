import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Eye,
  EyeOff,
  Lightbulb,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { api } from '../api.js';

const SUBJECT_TABS = [
  { key: 'normal', label: '普通操作證' },
  { key: 'pro', label: '專業操作證' },
  { key: 'renewal', label: '屆期換證' },
];

const CHAPTER_FILTERS = [
  { value: '', label: '全部章節' },
  { value: '1', label: '第一章 民用航空法及相關法規' },
  { value: '2', label: '第二章 基礎飛行原理' },
  { value: '3', label: '第三章 氣象' },
  { value: '4', label: '第四章 緊急處置與飛行決策' },
];

export default function BankPage({ initialSubject = 'normal' }) {
  const [subject, setSubject] = useState(initialSubject);
  const [chapter, setChapter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [studyMode, setStudyMode] = useState('study'); // 'study' (show answers) | 'practice' (hide until clicked)
  const [practicePicks, setPracticePicks] = useState({});
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1, chapterCounts: {} });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSubject(initialSubject);
    setChapter('');
    setPage(1);
  }, [initialSubject]);

  const loadBank = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getBank({
        subject,
        chapter,
        search,
        page,
        limit: 25,
      });
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [subject, chapter, search, page]);

  useEffect(() => {
    loadBank();
  }, [loadBank]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700">
            <BookOpen className="h-4 w-4" />
            <span>官方學科題庫閱覽區</span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            無人機學科題庫與詳解總覽
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            可依測驗科目與章節分類檢索，支援「背題模式」與「自我練習模式」即時切換。
          </p>
        </div>

        {/* Study vs Practice toggle */}
        <div className="flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-bold shadow-xs">
          <button
            type="button"
            onClick={() => setStudyMode('study')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
              studyMode === 'study'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            背題模式（顯示解答）
          </button>
          <button
            type="button"
            onClick={() => {
              setStudyMode('practice');
              setPracticePicks({});
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
              studyMode === 'practice'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            練習模式（點擊測驗）
          </button>
        </div>
      </div>

      {/* Subject Tabs + Search */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-2">
            {SUBJECT_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setSubject(tab.key);
                  setChapter('');
                  setPage(1);
                  setPracticePicks({});
                }}
                className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                  subject === tab.key
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="搜尋關鍵字（如：400呎、罰鍰、密度高度）"
              className="w-full rounded-xl border border-slate-300 py-2 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>

        {/* Chapter Filter Pills */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {CHAPTER_FILTERS.map((cf) => {
            const count = cf.value
              ? data.chapterCounts?.[cf.value] ?? 0
              : Object.values(data.chapterCounts || {}).reduce((a, b) => a + b, 0);
            const active = chapter === cf.value;
            return (
              <button
                key={cf.value || 'all'}
                type="button"
                onClick={() => {
                  setChapter(cf.value);
                  setPage(1);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-sky-600 bg-sky-50 text-sky-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {cf.label} <span className="font-mono-num opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      <div className="mt-4 flex items-center justify-between text-xs font-medium text-slate-500">
        <span>
          符合條件共 <strong className="font-mono-num text-slate-800">{data.total}</strong> 題
          （第 {data.page} / {data.totalPages} 頁）
        </span>
        {studyMode === 'practice' && (
          <span className="text-sky-700">點擊選項即可判斷對錯並顯示理由說明</span>
        )}
      </div>

      {/* Question List */}
      <div className="mt-4 space-y-4">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            載入題庫中...
          </div>
        ) : data.items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            找不到符合搜尋條件的題目。
          </div>
        ) : (
          data.items.map((item, idx) => {
            const displayNo = (data.page - 1) * data.limit + idx + 1;
            const userPick = practicePicks[item.id];
            const revealed = studyMode === 'study' || Boolean(userPick);

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                      #{displayNo}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      {item.chapterName}
                    </span>
                  </div>
                  {revealed && (
                    <span className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      正解：({item.answer})
                    </span>
                  )}
                </div>

                <h3 className="mt-3 text-base font-bold leading-relaxed text-slate-900">
                  {item.question}
                </h3>

                <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
                  {['A', 'B', 'C', 'D'].map((key) => {
                    const isCorrect = key === item.answer;
                    const isPicked = userPick === key;
                    const isWrongPick = studyMode === 'practice' && isPicked && !isCorrect;

                    let styleClass =
                      'border-slate-200 bg-slate-50/40 text-slate-700 hover:border-sky-300 hover:bg-sky-50/40';
                    if (revealed && isCorrect) {
                      styleClass = 'border-emerald-400 bg-emerald-50 font-semibold text-emerald-950';
                    } else if (isWrongPick) {
                      styleClass = 'border-rose-400 bg-rose-50 font-medium text-rose-900';
                    }

                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={studyMode === 'study'}
                        onClick={() => {
                          if (studyMode === 'practice') {
                            setPracticePicks((prev) => ({ ...prev, [item.id]: key }));
                          }
                        }}
                        className={`flex items-start gap-2.5 rounded-xl border p-3 text-left text-sm transition ${styleClass} ${
                          studyMode === 'study' ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      >
                        <span
                          className={`font-mono-num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                            revealed && isCorrect
                              ? 'bg-emerald-600 text-white'
                              : isWrongPick
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {key}
                        </span>
                        <span className="pt-0.5 leading-relaxed">{item.options[key]}</span>
                      </button>
                    );
                  })}
                </div>

                {revealed && (
                  <div className="mt-3.5 rounded-xl border border-sky-200/80 bg-sky-50/60 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                        <Lightbulb className="h-3.5 w-3.5 text-sky-600" />
                        解析與理由說明
                      </span>
                      {studyMode === 'practice' && userPick && (
                        <span
                          className={`flex items-center gap-1 text-xs font-bold ${
                            userPick === item.answer ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {userPick === item.answer ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" /> 答對了！
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3.5 w-3.5" /> 答錯（您選 {userPick}）
                            </>
                          )}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                      {item.explanation || '本題尚無解析說明。'}
                    </p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {data.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            上一頁
          </button>
          <span className="font-mono-num text-sm font-semibold text-slate-600">
            {page} / {data.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= data.totalPages}
            onClick={() => {
              setPage((p) => Math.min(data.totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            下一頁
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
