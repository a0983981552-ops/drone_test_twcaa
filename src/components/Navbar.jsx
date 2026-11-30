import React from 'react';
import { Plane, BookOpen, ShieldCheck, ClipboardList } from 'lucide-react';

export default function Navbar({ siteTitle, currentPage, onNavigate, isExamActive }) {
  const handleNav = (page) => {
    if (isExamActive) {
      const ok = window.confirm('測驗尚在進行中，離開將不會儲存本次作答，確定要離開嗎？');
      if (!ok) return;
    }
    onNavigate(page);
  };

  const navItems = [
    { id: 'home', label: '模擬測驗', icon: ClipboardList },
    { id: 'bank', label: '題庫閱覽', icon: BookOpen },
    { id: 'admin', label: '管理員後台', icon: ShieldCheck },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-3 text-left transition-opacity hover:opacity-85"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-sky-400 shadow-sm">
            <Plane className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              {siteTitle || '遙控無人機操作證學科測驗平台'}
            </div>
            <div className="hidden text-xs font-medium text-slate-500 sm:block">
              比照民航局學科測驗標準｜普通操作證・專業操作證・屆期換證
            </div>
          </div>
        </button>

        <nav className="flex items-center gap-1 sm:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              currentPage === item.id ||
              (item.id === 'home' && (currentPage === 'exam' || currentPage === 'result')) ||
              (item.id === 'admin' && currentPage === 'admin-login');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-all ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
