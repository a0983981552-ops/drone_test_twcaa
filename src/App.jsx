import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar.jsx';
import ExamSetupModal from './components/ExamSetupModal.jsx';
import HomePage from './pages/HomePage.jsx';
import ExamPage from './pages/ExamPage.jsx';
import ResultPage from './pages/ResultPage.jsx';
import BankPage from './pages/BankPage.jsx';
import AdminLoginPage from './pages/AdminLoginPage.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import { api, getAdminToken, setAdminToken } from './api.js';

export default function App() {
  const [config, setConfig] = useState(null);
  const [page, setPage] = useState(() => {
    const p = window.location.pathname.replace(/\/+$/, '') || '/';
    if (p === '/bank') return 'bank';
    if (p === '/') return 'home';
    return 'checking-route';
  });
  const [bankSubject, setBankSubject] = useState('normal');

  // Exam state
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [examLoading, setExamLoading] = useState(false);
  const [examError, setExamError] = useState('');
  const [examSession, setExamSession] = useState(null);
  const [examResult, setExamResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Admin auth state
  const [adminUser, setAdminUser] = useState(null);

  const loadConfig = useCallback(async () => {
    try {
      const data = await api.getPublicConfig();
      setConfig(data);
    } catch (err) {
      console.error('Failed to load config:', err);
    }
  }, []);

  const syncRouteFromUrl = useCallback(async () => {
    const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
    if (pathname === '/') {
      setPage('home');
      return;
    }
    if (pathname === '/bank') {
      setPage('bank');
      return;
    }
    try {
      const res = await api.checkAdminPath(pathname);
      if (res?.valid) {
        setPage('admin');
        return;
      }
    } catch {
      // ignore and fall back to public homepage
    }
    window.history.replaceState({}, '', '/');
    setPage('home');
  }, []);

  useEffect(() => {
    loadConfig();
    syncRouteFromUrl();
    if (getAdminToken()) {
      api
        .adminMe()
        .then((res) => setAdminUser(res.admin))
        .catch(() => setAdminToken(''));
    }
    const onPopState = () => syncRouteFromUrl();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [loadConfig, syncRouteFromUrl]);

  const handleStartExam = async (payload) => {
    setExamLoading(true);
    setExamError('');
    try {
      const session = await api.startExam(payload);
      setExamSession(session);
      setExamResult(null);
      setSelectedSubject(null);
      setPage('exam');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setExamError(err.message || '無法建立測驗卷。');
    } finally {
      setExamLoading(false);
    }
  };

  const handleSubmitExam = async (payload) => {
    setSubmitting(true);
    try {
      const result = await api.submitExam(payload);
      setExamResult({ ...result, autoSubmitted: payload.autoSubmitted });
      setExamSession(null);
      setPage('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      alert(err.message || '交卷失敗，請重試。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNavigate = (target) => {
    if (target !== 'exam') {
      setExamSession(null);
    }
    if (target === 'home') {
      window.history.pushState({}, '', '/');
    } else if (target === 'bank') {
      window.history.pushState({}, '', '/bank');
    }
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBank = (subjKey) => {
    setBankSubject(subjKey || 'normal');
    window.history.pushState({}, '', '/bank');
    setPage('bank');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetrySameSubject = () => {
    if (!examResult || !config?.subjects) return;
    const subj = config.subjects.find((s) => s.key === examResult.subject);
    if (subj) {
      setSelectedSubject(subj);
      setExamError('');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar
        siteTitle={config?.siteTitle}
        currentPage={page}
        onNavigate={handleNavigate}
        isExamActive={page === 'exam' && Boolean(examSession)}
      />

      <main className="flex-1">
        {page === 'home' && (
          <HomePage
            config={config}
            onSelectExam={(subj) => {
              setSelectedSubject(subj);
              setExamError('');
            }}
            onOpenBank={handleOpenBank}
          />
        )}

        {page === 'exam' && examSession && (
          <ExamPage
            session={examSession}
            onSubmitExam={handleSubmitExam}
            submitting={submitting}
          />
        )}

        {page === 'result' && examResult && (
          <ResultPage
            result={examResult}
            onRetry={handleRetrySameSubject}
            onHome={() => handleNavigate('home')}
            onOpenBank={handleOpenBank}
          />
        )}

        {page === 'bank' && <BankPage initialSubject={bankSubject} />}

        {page === 'admin' &&
          (adminUser ? (
            <AdminDashboard
              admin={adminUser}
              onLogout={() => setAdminUser(null)}
              onConfigChanged={loadConfig}
            />
          ) : (
            <AdminLoginPage onLoginSuccess={(u) => setAdminUser(u)} />
          ))}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-400">
        {config?.siteTitle || '遙控無人機操作證學科測驗平台'}｜比照交通部民用航空局遙控無人機學科測驗標準設計
      </footer>

      <ExamSetupModal
        subject={selectedSubject}
        requireExamineeInfo={config?.requireExamineeInfo ?? true}
        onClose={() => {
          setSelectedSubject(null);
          setExamError('');
        }}
        onStart={handleStartExam}
        loading={examLoading}
        error={examError}
      />
    </div>
  );
}
