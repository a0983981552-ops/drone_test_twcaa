import React, { useState, useEffect, useCallback } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Database,
  Settings,
  KeyRound,
  LogOut,
  Download,
  Search,
  Trash2,
  Eye,
  Edit3,
  Plus,
  CheckCircle2,
  AlertTriangle,
  X,
  Save,
  FileText,
  Users,
  Award,
  BarChart2,
  GraduationCap,
  Mail,
} from 'lucide-react';
import { api, setAdminToken } from '../api.js';

const SUBJECT_LABELS = {
  normal: '普通操作證',
  pro: '專業操作證',
  renewal: '屆期換證',
};

const CHAPTER_SHORT = {
  1: '第一章 法規',
  2: '第二章 飛行原理',
  3: '第三章 氣象',
  4: '第四章 緊急處置',
};

function formatSec(sec) {
  const m = Math.floor((sec || 0) / 60);
  const s = (sec || 0) % 60;
  return `${m}分${s}秒`;
}

export default function AdminDashboard({ admin, onLogout, onConfigChanged }) {
  const [tab, setTab] = useState('records');
  const [toast, setToast] = useState(null);

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const handleLogout = () => {
    setAdminToken('');
    onLogout();
  };

  // ================= TAB 1: EXAM RECORDS =================
  const [records, setRecords] = useState({ items: [], total: 0, totalPages: 1, summary: {} });
  const [recFilters, setRecFilters] = useState({ subject: '', passed: '', search: '', page: 1 });
  const [recLoading, setRecLoading] = useState(false);
  const [detailRecord, setDetailRecord] = useState(null);

  const loadRecords = useCallback(async () => {
    setRecLoading(true);
    try {
      const res = await api.getAdminRecords(recFilters);
      setRecords(res);
    } catch (err) {
      if (err.status === 401) handleLogout();
      else notify('error', err.message);
    } finally {
      setRecLoading(false);
    }
  }, [recFilters]);

  useEffect(() => {
    if (tab === 'records') loadRecords();
  }, [tab, loadRecords]);

  const openRecordDetail = async (id) => {
    try {
      const detail = await api.getAdminRecordDetail(id);
      setDetailRecord(detail);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const deleteRecord = async (id) => {
    if (!window.confirm('確定要刪除此筆考生成績紀錄？')) return;
    try {
      await api.deleteAdminRecord(id);
      notify('success', '已刪除測驗紀錄。');
      loadRecords();
    } catch (err) {
      notify('error', err.message);
    }
  };

  // ================= TAB 2: IMPORT =================
  const [importSubject, setImportSubject] = useState('normal');
  const [importFile, setImportFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [importing, setImporting] = useState(false);

  const handlePreviewImport = async () => {
    if (!importFile) {
      notify('error', '請先選擇要上傳的 .docx 或 .pdf 題庫檔案。');
      return;
    }
    setImporting(true);
    setPreviewData(null);
    try {
      const res = await api.previewImport(importSubject, importFile);
      setPreviewData(res);
      if (res.warnings?.length) {
        notify('warn', `解析完成，但發現 ${res.warnings.length} 項提醒，請先核對預覽。`);
      } else {
        notify('success', `解析成功！共匹配 ${res.matchedCount} 題，確認無誤後可點選正式匯入。`);
      }
    } catch (err) {
      notify('error', err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleCommitImport = async () => {
    if (!previewData?.questions?.length) return;
    const ok = window.confirm(
      `確定將「${SUBJECT_LABELS[previewData.subject]}」題庫更新為本次解析的 ${previewData.matchedCount} 題？\n（系統將自動保留舊題原有解析，原本該科目的舊題庫將被覆蓋）`
    );
    if (!ok) return;
    setImporting(true);
    try {
      const res = await api.commitImport({
        subject: previewData.subject,
        updatedDate: previewData.updatedDate,
        questions: previewData.questions,
      });
      notify('success', res.message);
      setPreviewData(null);
      setImportFile(null);
      onConfigChanged();
      loadSettings();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setImporting(false);
    }
  };

  // ================= TAB 3: QUESTIONS CRUD =================
  const [qFilters, setQFilters] = useState({
    subject: 'normal',
    chapter: '',
    search: '',
    missingExp: 'false',
    page: 1,
  });
  const [qList, setQList] = useState({ items: [], total: 0, totalPages: 1 });
  const [qLoading, setQLoading] = useState(false);
  const [editingQ, setEditingQ] = useState(null);

  const loadQuestions = useCallback(async () => {
    setQLoading(true);
    try {
      const res = await api.getAdminQuestions(qFilters);
      setQList(res);
    } catch (err) {
      if (err.status === 401) handleLogout();
      else notify('error', err.message);
    } finally {
      setQLoading(false);
    }
  }, [qFilters]);

  useEffect(() => {
    if (tab === 'questions') loadQuestions();
  }, [tab, loadQuestions]);

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    try {
      if (editingQ.id) {
        await api.updateQuestion(editingQ.id, editingQ);
        notify('success', '題目與解析已更新。');
      } else {
        await api.createQuestion(editingQ);
        notify('success', '已新增題目。');
      }
      setEditingQ(null);
      loadQuestions();
      onConfigChanged();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleDeleteQuestion = async (id) => {
    if (!window.confirm('確定要刪除此題？')) return;
    try {
      await api.deleteQuestion(id);
      notify('success', '已刪除題目。');
      loadQuestions();
      onConfigChanged();
    } catch (err) {
      notify('error', err.message);
    }
  };

  // ================= TAB 4: SETTINGS =================
  const [settingsData, setSettingsData] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const res = await api.getAdminSettings();
      setSettingsData(res);
    } catch (err) {
      if (err.status === 401) handleLogout();
      else notify('error', err.message);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveSettings = async () => {
    if (!settingsData) return;
    setSavingSettings(true);
    try {
      await api.saveAdminSettings({
        requireExamineeInfo: settingsData.requireExamineeInfo,
        siteTitle: settingsData.siteTitle,
        examConfigs: settingsData.examConfigs,
      });
      notify('success', '系統與測驗設定已儲存生效！');
      onConfigChanged();
    } catch (err) {
      notify('error', err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const updateExamConfigField = (subjKey, field, val) => {
    setSettingsData((prev) => ({
      ...prev,
      examConfigs: {
        ...prev.examConfigs,
        [subjKey]: {
          ...prev.examConfigs[subjKey],
          [field]: val,
        },
      },
    }));
  };

  const updateChapterQuota = (subjKey, ch, val) => {
    const num = Math.max(0, Number(val) || 0);
    setSettingsData((prev) => {
      const nextQuotas = {
        ...(prev.examConfigs[subjKey].chapterQuotas || {}),
        [String(ch)]: num,
      };
      const sum = [1, 2, 3, 4].reduce((a, c) => a + (Number(nextQuotas[String(c)]) || 0), 0);
      return {
        ...prev,
        examConfigs: {
          ...prev.examConfigs,
          [subjKey]: {
            ...prev.examConfigs[subjKey],
            chapterQuotas: nextQuotas,
            questionCount: sum > 0 ? sum : prev.examConfigs[subjKey].questionCount,
          },
        },
      };
    });
  };

  // ================= TAB 5: PASSWORD =================
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const handleChangePw = async (e) => {
    e.preventDefault();
    if (pwForm.next !== pwForm.confirm) {
      notify('error', '兩次輸入的新密碼不一致。');
      return;
    }
    try {
      const res = await api.changePassword(pwForm.current, pwForm.next);
      notify('success', res.message);
      setPwForm({ current: '', next: '', confirm: '' });
    } catch (err) {
      notify('error', err.message);
    }
  };

  // ================= TAB: COURSE LEADS =================
  const [leadsData, setLeadsData] = useState({
    items: [],
    summary: { total: 0, pending: 0, contacted: 0, enrolled: 0 },
    webhookConfigured: false,
  });
  const [leadFilters, setLeadFilters] = useState({ status: '', search: '' });
  const [leadsLoading, setLeadsLoading] = useState(false);

  const loadLeads = useCallback(async () => {
    setLeadsLoading(true);
    try {
      const res = await api.getAdminLeads(leadFilters);
      setLeadsData(res);
    } catch (err) {
      if (err.status === 401) handleLogout();
      else notify('error', err.message);
    } finally {
      setLeadsLoading(false);
    }
  }, [leadFilters]);

  useEffect(() => {
    if (tab === 'leads') loadLeads();
  }, [tab, loadLeads]);

  const handleUpdateLeadStatus = async (id, status) => {
    try {
      await api.updateAdminLeadStatus(id, status);
      notify('success', '已更新跟進狀態。');
      loadLeads();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleDeleteLead = async (id) => {
    if (!window.confirm('確定要刪除此筆課程報名資料？')) return;
    try {
      await api.deleteAdminLead(id);
      notify('success', '已刪除報名紀錄。');
      loadLeads();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const tabs = [
    { id: 'records', label: '考生成績紀錄', icon: FileSpreadsheet },
    { id: 'leads', label: '課程報名名單', icon: GraduationCap },
    { id: 'import', label: '匯入更新考題', icon: Upload },
    { id: 'questions', label: '題庫與解析管理', icon: Database },
    { id: 'settings', label: '系統與測驗設定', icon: Settings },
    { id: 'security', label: '帳號安全', icon: KeyRound },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-xl ${
            toast.type === 'error'
              ? 'bg-rose-600'
              : toast.type === 'warn'
                ? 'bg-amber-600'
                : 'bg-emerald-600'
          }`}
        >
          {toast.type === 'error' || toast.type === 'warn' ? (
            <AlertTriangle className="h-4 w-4" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-900 px-6 py-5 text-white shadow-lg">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">管理員後台控制台</h1>
            <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
              {settingsData?.dbMode === 'postgresql' ? '雲端 PostgreSQL 模式' : '本地 SQLite 模式'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            目前登入帳號：<span className="font-mono-num text-white">{admin?.username}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
        >
          <LogOut className="h-4 w-4" />
          登出管理後台
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                active
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: RECORDS ==================== */}
      {tab === 'records' && (
        <div className="mt-6 space-y-5">
          {/* KPIs */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Users className="h-4 w-4 text-sky-600" /> 應考總人次
              </div>
              <div className="font-mono-num mt-2 text-3xl font-extrabold text-slate-900">
                {records.summary?.totalAttempts ?? 0}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Award className="h-4 w-4 text-emerald-600" /> 整體及格率
              </div>
              <div className="font-mono-num mt-2 text-3xl font-extrabold text-emerald-700">
                {records.summary?.passRate ?? 0}%
                <span className="ml-2 text-xs font-medium text-slate-400">
                  ({records.summary?.passedCount ?? 0} 人次及格)
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <BarChart2 className="h-4 w-4 text-indigo-600" /> 平均測驗分數
              </div>
              <div className="font-mono-num mt-2 text-3xl font-extrabold text-indigo-700">
                {records.summary?.avgScore ?? 0}
                <span className="ml-1 text-sm font-medium text-slate-400">分</span>
              </div>
            </div>
          </div>

          {/* Filter & Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={recFilters.subject}
                onChange={(e) => setRecFilters((f) => ({ ...f, subject: e.target.value, page: 1 }))}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
              >
                <option value="">全部科目</option>
                <option value="normal">普通操作證</option>
                <option value="pro">專業操作證</option>
                <option value="renewal">屆期換證</option>
              </select>

              <select
                value={recFilters.passed}
                onChange={(e) => setRecFilters((f) => ({ ...f, passed: e.target.value, page: 1 }))}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
              >
                <option value="">全部結果</option>
                <option value="1">僅看及格</option>
                <option value="0">僅看未及格</option>
              </select>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={recFilters.search}
                  onChange={(e) =>
                    setRecFilters((f) => ({ ...f, search: e.target.value, page: 1 }))
                  }
                  placeholder="搜尋姓名或辨識碼"
                  className="rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
                />
              </div>
            </div>

            <a
              href={api.getExportCsvUrl({
                subject: recFilters.subject,
                passed: recFilters.passed,
                search: recFilters.search,
              })}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
            >
              <Download className="h-4 w-4" />
              匯出 CSV (Excel)
            </a>
          </div>

          {/* Records Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">時間</th>
                    <th className="px-4 py-3">測驗科目</th>
                    <th className="px-4 py-3">考生姓名</th>
                    <th className="px-4 py-3">辨識碼</th>
                    <th className="px-4 py-3">答對／總題</th>
                    <th className="px-4 py-3">得分</th>
                    <th className="px-4 py-3">結果</th>
                    <th className="px-4 py-3">耗時</th>
                    <th className="px-4 py-3 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recLoading ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                        載入中...
                      </td>
                    </tr>
                  ) : records.items.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                        尚無符合條件的考生測驗紀錄。
                      </td>
                    </tr>
                  ) : (
                    records.items.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="font-mono-num whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                          {String(r.submitted_at || '').slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{r.subject_name}</td>
                        <td className="px-4 py-3 font-medium text-slate-900">{r.examinee_name}</td>
                        <td className="font-mono-num px-4 py-3 text-slate-600">{r.examinee_code}</td>
                        <td className="font-mono-num px-4 py-3 text-slate-700">
                          {r.correct_count} / {r.total_questions}
                        </td>
                        <td className="font-mono-num px-4 py-3 font-bold text-slate-900">
                          {r.score}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              r.passed
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {r.passed ? '及格' : '未及格'}
                          </span>
                        </td>
                        <td className="font-mono-num px-4 py-3 text-xs text-slate-500">
                          {formatSec(r.duration_seconds)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openRecordDetail(r.id)}
                            className="mr-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" /> 明細
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRecord(r.id)}
                            className="inline-flex items-center rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: COURSE LEADS ==================== */}
      {tab === 'leads' && (
        <div className="mt-6 space-y-5">
          {/* Webhook Status Banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs ${
              leadsData.webhookConfigured
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              <Mail className="h-4 w-4 shrink-0" />
              <span>
                {leadsData.webhookConfigured
                  ? 'Email 即時通知（Google Apps Script Webhook）已啟用，有新報名時會同步寄信至您設定的信箱。'
                  : '尚未偵測到 MAIL_WEBHOOK_URL 環境變數：所有報名資料仍會安全儲存在下方名單中；若需同步即時寄送 Email 通知，請於 Render Environment 設定 MAIL_WEBHOOK_URL。'}
              </span>
            </div>
          </div>

          {/* KPIs */}
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="text-xs font-semibold text-slate-500">總報名／諮詢人數</div>
              <div className="font-mono-num mt-1.5 text-2xl font-extrabold text-slate-900">
                {leadsData.summary?.total ?? 0}
              </div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
              <div className="text-xs font-semibold text-amber-700">待聯繫</div>
              <div className="font-mono-num mt-1.5 text-2xl font-extrabold text-amber-700">
                {leadsData.summary?.pending ?? 0}
              </div>
            </div>
            <div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-xs">
              <div className="text-xs font-semibold text-sky-700">已聯繫</div>
              <div className="font-mono-num mt-1.5 text-2xl font-extrabold text-sky-700">
                {leadsData.summary?.contacted ?? 0}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
              <div className="text-xs font-semibold text-emerald-700">已報名</div>
              <div className="font-mono-num mt-1.5 text-2xl font-extrabold text-emerald-700">
                {leadsData.summary?.enrolled ?? 0}
              </div>
            </div>
          </div>

          {/* Filter & Export */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={leadFilters.status}
                onChange={(e) => setLeadFilters((f) => ({ ...f, status: e.target.value }))}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">全部狀態</option>
                <option value="pending">待聯繫</option>
                <option value="contacted">已聯繫</option>
                <option value="enrolled">已報名</option>
              </select>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={leadFilters.search}
                  onChange={(e) => setLeadFilters((f) => ({ ...f, search: e.target.value }))}
                  placeholder="搜尋姓名、電話、Email 或 Line"
                  className="rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
                />
              </div>
            </div>

            <a
              href={api.getExportLeadsCsvUrl()}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
            >
              <Download className="h-4 w-4" />
              匯出名單 CSV (Excel)
            </a>
          </div>

          {/* Leads Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">時間</th>
                    <th className="px-4 py-3">姓名</th>
                    <th className="px-4 py-3">聯絡號碼</th>
                    <th className="px-4 py-3">Email / Line</th>
                    <th className="px-4 py-3">來源與測驗成績</th>
                    <th className="px-4 py-3">通知</th>
                    <th className="px-4 py-3">跟進狀態</th>
                    <th className="px-4 py-3 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leadsLoading ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                        載入名單中...
                      </td>
                    </tr>
                  ) : leadsData.items.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                        尚無課程報名或諮詢資料。
                      </td>
                    </tr>
                  ) : (
                    leadsData.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="font-mono-num whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                          {String(item.created_at || '').slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">{item.name}</td>
                        <td className="font-mono-num whitespace-nowrap px-4 py-3 font-semibold text-sky-700">
                          {item.phone}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div>Email：{item.email || '-'}</div>
                          <div>Line：{item.line_id || '-'}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                            {item.source === 'result' ? '測驗結果頁' : '入口首頁'}
                          </span>
                          {item.exam_subject && (
                            <div className="mt-1">
                              {item.exam_subject}
                              {item.exam_score !== null && item.exam_score !== undefined
                                ? `・${item.exam_score} 分`
                                : ''}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              item.email_sent
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {item.email_sent ? '已寄信' : '僅存後台'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={item.status}
                            onChange={(e) => handleUpdateLeadStatus(item.id, e.target.value)}
                            className={`rounded-lg border px-2 py-1 text-xs font-bold ${
                              item.status === 'enrolled'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : item.status === 'contacted'
                                  ? 'border-sky-300 bg-sky-50 text-sky-800'
                                  : 'border-amber-300 bg-amber-50 text-amber-800'
                            }`}
                          >
                            <option value="pending">待聯繫</option>
                            <option value="contacted">已聯繫</option>
                            <option value="enrolled">已報名</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteLead(item.id)}
                            className="inline-flex items-center rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: IMPORT ==================== */}
      {tab === 'import' && (
        <div className="mt-6 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold text-slate-900">上傳最新民航局考題自動更新</h2>
            <p className="mt-1 text-sm text-slate-500">
              支援與民航局附件相同格式之 <strong>Word（.docx）</strong>、<strong>PDF（.pdf）</strong> 或{' '}
              <strong>純文字（.txt）</strong> 題庫檔。系統會自動辨識「分章節題庫」或「連續題號題庫（如屆期換證）」並進行題數／答案數校驗，同時自動沿用既有題目的解析說明。
            </p>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  1. 選擇要更新的測驗科目
                </label>
                <select
                  value={importSubject}
                  onChange={(e) => {
                    setImportSubject(e.target.value);
                    setPreviewData(null);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-900"
                >
                  <option value="normal">普通操作證</option>
                  <option value="pro">專業操作證</option>
                  <option value="renewal">屆期換證</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  2. 選擇題庫檔案（.docx / .pdf / .txt）
                </label>
                <input
                  type="file"
                  accept=".docx,.pdf,.txt,.md"
                  onChange={(e) => {
                    setImportFile(e.target.files?.[0] || null);
                    setPreviewData(null);
                  }}
                  className="block w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-slate-800"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                disabled={!importFile || importing}
                onClick={handlePreviewImport}
                className="flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-50"
              >
                <FileText className="h-4 w-4" />
                {importing ? '正在解析檔案...' : '步驟一：解析並預覽結果'}
              </button>
            </div>
          </div>

          {/* Preview Results Card */}
          {previewData && (
            <div className="rounded-2xl border-2 border-sky-200 bg-white p-6 shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700">
                    匯入預覽報告
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">
                    目標科目：{SUBJECT_LABELS[previewData.subject]}（檔案：{previewData.filename}）
                  </h3>
                  <p className="text-xs text-slate-500">
                    偵測格式：{previewData.formatDetected}
                    {previewData.updatedDate && `｜題庫更新日期：${previewData.updatedDate}`}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={importing || previewData.matchedCount === 0}
                  onClick={handleCommitImport}
                  className="flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  步驟二：確認寫入並更新題庫 ({previewData.matchedCount} 題)
                </button>
              </div>

              {/* Validation Metrics */}
              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <div className="text-xs text-slate-500">解析題目數</div>
                  <div className="font-mono-num mt-1 text-2xl font-extrabold text-slate-900">
                    {previewData.totalParsedQuestions}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <div className="text-xs text-slate-500">解析答案數</div>
                  <div
                    className={`font-mono-num mt-1 text-2xl font-extrabold ${
                      previewData.totalParsedQuestions === previewData.totalParsedAnswers
                        ? 'text-emerald-700'
                        : 'text-rose-600'
                    }`}
                  >
                    {previewData.totalParsedAnswers}
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3.5">
                  <div className="text-xs text-emerald-700">自動沿用既有解析</div>
                  <div className="font-mono-num mt-1 text-2xl font-extrabold text-emerald-800">
                    {previewData.inheritedExplanationCount} 題
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50 p-3.5">
                  <div className="text-xs text-amber-800">待補解析新題</div>
                  <div className="font-mono-num mt-1 text-2xl font-extrabold text-amber-800">
                    {previewData.missingExplanationCount} 題
                  </div>
                </div>
              </div>

              {/* 4-Chapter Summary */}
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[1, 2, 3, 4].map((ch) => (
                  <div
                    key={ch}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-slate-600">{CHAPTER_SHORT[ch]}</span>
                    <span className="font-mono-num font-bold text-slate-900">
                      {previewData.chapterSummary?.[ch] ?? 0} 題
                    </span>
                  </div>
                ))}
              </div>

              {/* Warnings */}
              {previewData.warnings?.length > 0 && (
                <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    解析注意事項：
                  </div>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5">
                    {previewData.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Sample 10 Questions */}
              <div className="mt-5">
                <h4 className="text-xs font-bold text-slate-600">前 10 題解析抽樣預覽：</h4>
                <div className="mt-2 max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {previewData.sampleQuestions.map((q, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-500">
                          #{i + 1}・{q.chapter_name}
                        </span>
                        <span className="rounded bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                          答案：{q.answer}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900">{q.question}</p>
                      <div className="mt-1.5 grid gap-1 text-slate-600 sm:grid-cols-2">
                        <div>(A) {q.option_a}</div>
                        <div>(B) {q.option_b}</div>
                        <div>(C) {q.option_c}</div>
                        <div>(D) {q.option_d}</div>
                      </div>
                      {q.explanation && (
                        <div className="mt-1.5 text-sky-800">
                          <strong>沿用解析：</strong>
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: QUESTIONS CRUD ==================== */}
      {tab === 'questions' && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={qFilters.subject}
                onChange={(e) => setQFilters((f) => ({ ...f, subject: e.target.value, page: 1 }))}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                <option value="normal">普通操作證</option>
                <option value="pro">專業操作證</option>
                <option value="renewal">屆期換證</option>
              </select>

              <select
                value={qFilters.chapter}
                onChange={(e) => setQFilters((f) => ({ ...f, chapter: e.target.value, page: 1 }))}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">全部章節</option>
                <option value="1">第一章 民航法規</option>
                <option value="2">第二章 基礎飛行原理</option>
                <option value="3">第三章 氣象</option>
                <option value="4">第四章 緊急處置與飛行決策</option>
              </select>

              <input
                type="text"
                value={qFilters.search}
                onChange={(e) => setQFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
                placeholder="搜尋題目或解析關鍵字..."
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />

              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <input
                  type="checkbox"
                  checked={qFilters.missingExp === 'true'}
                  onChange={(e) =>
                    setQFilters((f) => ({
                      ...f,
                      missingExp: e.target.checked ? 'true' : 'false',
                      page: 1,
                    }))
                  }
                  className="rounded border-slate-300"
                />
                僅看尚無解析
              </label>
            </div>

            <button
              type="button"
              onClick={() =>
                setEditingQ({
                  subject: qFilters.subject,
                  chapter: 1,
                  question: '',
                  option_a: '',
                  option_b: '',
                  option_c: '',
                  option_d: '',
                  answer: 'A',
                  explanation: '',
                })
              }
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              手動新增單題
            </button>
          </div>

          <div className="space-y-3">
            {qLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
                載入題目中...
              </div>
            ) : qList.items.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
                查無符合條件的題目。
              </div>
            ) : (
              qList.items.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-num rounded bg-slate-100 px-2 py-0.5 font-bold text-slate-600">
                        ID #{q.id}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                        {q.chapter_name}
                      </span>
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                        正解：({q.answer})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingQ({ ...q })}
                        className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> 編輯／改解析
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-2 text-sm font-bold text-slate-900">{q.question}</p>
                  <div className="mt-2 grid gap-1 text-xs text-slate-600 sm:grid-cols-2">
                    <div>(A) {q.option_a}</div>
                    <div>(B) {q.option_b}</div>
                    <div>(C) {q.option_c}</div>
                    <div>(D) {q.option_d}</div>
                  </div>
                  <div className="mt-2 rounded-lg bg-sky-50/70 px-3 py-2 text-xs text-slate-700">
                    <strong className="text-sky-900">解析：</strong>
                    {q.explanation || <span className="text-amber-700">（尚未填寫解析）</span>}
                  </div>
                </div>
              ))
            )}
          </div>

          {qList.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={qFilters.page <= 1}
                onClick={() => setQFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}
                className="rounded-xl border border-slate-300 bg-white px-4 py-1.5 text-xs font-bold disabled:opacity-40"
              >
                上一頁
              </button>
              <span className="font-mono-num text-xs font-semibold text-slate-600">
                {qFilters.page} / {qList.totalPages}（共 {qList.total} 題）
              </span>
              <button
                type="button"
                disabled={qFilters.page >= qList.totalPages}
                onClick={() =>
                  setQFilters((f) => ({ ...f, page: Math.min(qList.totalPages, f.page + 1) }))
                }
                className="rounded-xl border border-slate-300 bg-white px-4 py-1.5 text-xs font-bold disabled:opacity-40"
              >
                下一頁
              </button>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: SETTINGS ==================== */}
      {tab === 'settings' && settingsData && (
        <div className="mt-6 space-y-6">
          {/* Mandatory Examinee Info Toggle */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold text-slate-900">考生基本資料填寫控制</h2>
            <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  強制考生作答前輸入「姓名」與「辨識碼」
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  開啟時，考生必須完整填寫姓名與辨識碼才能進入測驗；關閉時，考生可留空直接以匿名方式測驗。
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettingsData((prev) => ({
                    ...prev,
                    requireExamineeInfo: !prev.requireExamineeInfo,
                  }))
                }
                className={`relative inline-flex h-8 w-16 shrink-0 items-center rounded-full transition-colors ${
                  settingsData.requireExamineeInfo ? 'bg-sky-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                    settingsData.requireExamineeInfo ? 'translate-x-9' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-bold text-slate-700">網站標題名稱</label>
              <input
                type="text"
                value={settingsData.siteTitle || ''}
                onChange={(e) =>
                  setSettingsData((prev) => ({ ...prev, siteTitle: e.target.value }))
                }
                className="w-full max-w-lg rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {/* Per-subject Configs */}
          <div className="grid gap-5 lg:grid-cols-3">
            {['normal', 'pro', 'renewal'].map((key) => {
              const cfg = settingsData.examConfigs[key];
              const bankStat = settingsData.bankStats?.[key] || { total: 0, chapters: {} };
              const quotas = cfg.chapterQuotas || { 1: 5, 2: 5, 3: 5, 4: 5 };
              return (
                <div
                  key={key}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-base font-extrabold text-slate-900">{cfg.name}</h3>
                    <span className="font-mono-num rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">
                      現有 {bankStat.total} 題
                    </span>
                  </div>

                  <div className="mt-4 space-y-3 text-xs">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="font-semibold text-slate-600">總題數</label>
                        <input
                          type="number"
                          min={1}
                          value={cfg.questionCount}
                          onChange={(e) =>
                            updateExamConfigField(key, 'questionCount', Number(e.target.value))
                          }
                          className="font-mono-num mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-bold"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-600">限時(分)</label>
                        <input
                          type="number"
                          min={1}
                          value={cfg.durationMinutes}
                          onChange={(e) =>
                            updateExamConfigField(key, 'durationMinutes', Number(e.target.value))
                          }
                          className="font-mono-num mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-bold"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-600">及格分</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={cfg.passingScore}
                          onChange={(e) =>
                            updateExamConfigField(key, 'passingScore', Number(e.target.value))
                          }
                          className="font-mono-num mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-600">題庫更新日期標示</label>
                      <input
                        type="text"
                        value={cfg.updatedDate || ''}
                        onChange={(e) => updateExamConfigField(key, 'updatedDate', e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                    </div>

                    <div className="pt-2">
                      <div className="mb-1.5 font-bold text-slate-700">四大章節抽題配額：</div>
                      <div className="space-y-2">
                        {[1, 2, 3, 4].map((ch) => (
                          <div key={ch} className="flex items-center justify-between gap-2">
                            <span className="text-slate-600">
                              {CHAPTER_SHORT[ch]}
                              <span className="font-mono-num ml-1 text-slate-400">
                                (庫存 {bankStat.chapters?.[ch] ?? 0})
                              </span>
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={quotas[String(ch)] ?? 0}
                              onChange={(e) => updateChapterQuota(key, ch, e.target.value)}
                              className="font-mono-num w-20 rounded-lg border border-slate-300 px-2 py-1 text-right text-sm font-bold"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingSettings}
              onClick={handleSaveSettings}
              className="flex items-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-sky-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? '儲存中...' : '儲存全部系統設定'}
            </button>
          </div>
        </div>
      )}

      {/* ==================== TAB 5: SECURITY ==================== */}
      {tab === 'security' && (
        <div className="mt-6 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-slate-900">修改管理員密碼</h2>
          <p className="mt-1 text-xs text-slate-500">
            若預計部署於公開網路環境，強烈建議立即變更預設密碼（123456）。
          </p>
          <form onSubmit={handleChangePw} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">目前密碼</label>
              <input
                type="password"
                required
                value={pwForm.current}
                onChange={(e) => setPwForm((p) => ({ ...p, current: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                新密碼（至少 6 碼）
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={pwForm.next}
                onChange={(e) => setPwForm((p) => ({ ...p, next: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">確認新密碼</label>
              <input
                type="password"
                required
                minLength={6}
                value={pwForm.confirm}
                onChange={(e) => setPwForm((p) => ({ ...p, confirm: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              更新密碼
            </button>
          </form>
        </div>
      )}

      {/* ==================== MODAL: RECORD DETAIL ==================== */}
      {detailRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
              <div>
                <h3 className="text-base font-bold">
                  作答明細：{detailRecord.examinee_name}（{detailRecord.examinee_code}）
                </h3>
                <p className="text-xs text-slate-300">
                  {detailRecord.subject_name}｜得分 {detailRecord.score} 分（
                  {detailRecord.passed ? '及格' : '未及格'}）｜答對 {detailRecord.correct_count} /{' '}
                  {detailRecord.total_questions}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-6">
              {(detailRecord.answers_detail || []).map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border p-4 text-sm ${
                    item.isCorrect
                      ? 'border-slate-200 bg-white'
                      : 'border-rose-200 bg-rose-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-500">
                      第 {item.index} 題・{item.chapterName}
                    </span>
                    <span className={item.isCorrect ? 'text-emerald-700' : 'text-rose-700'}>
                      作答：{item.userAnswer || '未作答'} ／ 正解：{item.correctAnswer}
                    </span>
                  </div>
                  <p className="mt-1 font-bold text-slate-900">{item.question}</p>
                  <p className="mt-1.5 text-xs text-slate-600">解析：{item.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: EDIT/ADD QUESTION ==================== */}
      {editingQ && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
              <h3 className="text-base font-bold">
                {editingQ.id ? `編輯題目 #${editingQ.id}` : '新增題目'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingQ(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuestion} className="flex-1 space-y-3.5 overflow-y-auto p-6 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">所屬章節</label>
                  <select
                    value={editingQ.chapter}
                    onChange={(e) => setEditingQ((q) => ({ ...q, chapter: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  >
                    <option value={1}>第一章 民用航空法及相關法規</option>
                    <option value={2}>第二章 基礎飛行原理</option>
                    <option value={3}>第三章 氣象</option>
                    <option value={4}>第四章 緊急處置與飛行決策</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">正確答案</label>
                  <select
                    value={editingQ.answer}
                    onChange={(e) => setEditingQ((q) => ({ ...q, answer: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
                  >
                    <option value="A">(A)</option>
                    <option value="B">(B)</option>
                    <option value="C">(C)</option>
                    <option value="D">(D)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">題幹內容</label>
                <textarea
                  rows={3}
                  required
                  value={editingQ.question}
                  onChange={(e) => setEditingQ((q) => ({ ...q, question: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              {['a', 'b', 'c', 'd'].map((opt) => (
                <div key={opt}>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    選項 ({opt.toUpperCase()})
                  </label>
                  <input
                    type="text"
                    required
                    value={editingQ[`option_${opt}`]}
                    onChange={(e) =>
                      setEditingQ((q) => ({ ...q, [`option_${opt}`]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              ))}

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  解析與理由說明（考後與題庫閱覽顯示）
                </label>
                <textarea
                  rows={3}
                  value={editingQ.explanation}
                  onChange={(e) => setEditingQ((q) => ({ ...q, explanation: e.target.value }))}
                  placeholder="請輸入法規依據或飛行原理解析..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingQ(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-sky-600 px-5 py-2 font-bold text-white hover:bg-sky-700"
                >
                  儲存變更
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
