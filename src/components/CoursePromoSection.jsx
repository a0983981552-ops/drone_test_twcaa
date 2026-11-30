import React from 'react';
import {
  GraduationCap,
  Camera,
  Cpu,
  Compass,
  Award,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

const HIGHLIGHTS = [
  { icon: Camera, title: '空拍應用', desc: '專業航拍與任務實作' },
  { icon: Cpu, title: '自動化操作', desc: 'AI 與航線自動化作業' },
  { icon: Compass, title: '跨域應用', desc: '測繪、巡檢與多元場域' },
  { icon: Award, title: '實務證照', desc: '學科至術科考照輔導' },
];

export default function CoursePromoSection({ variant = 'home', result = null, onOpenModal }) {
  const isResult = variant === 'result';
  const passed = Boolean(result?.passed);

  const badgeText = isResult
    ? passed
      ? '學科達標・進階推薦'
      : '考照衝刺・專業輔導'
    : '解鎖更多實務課程';

  const heading = isResult
    ? passed
      ? '恭喜通過學科模擬！下一步進階術科實飛與 AI 跨域實務？'
      : '差一點就過關？讓專業實務講師帶你從學科到術科一次考取！'
    : '無人機專業操作證培訓課程';

  const subheading = isResult
    ? passed
      ? '學科只是起點——透過系統化術科實飛訓練，從空拍工具邁向 AI × 自動化 × 跨域專業設備操作！'
      : '別一個人埋頭苦讀！由實戰講師帶領解析必考重點、法規盲點與術科場地實操，助您順利取得專業操作證。'
    : '從空拍工具，走向 AI × 自動化 × 跨域專業設備。不論是首次報考普通／專業操作證、術科實飛演練，或進階商業跨域應用，立即留下資料由專人為您規劃合適梯次。';

  const handleOpen = () => {
    onOpenModal({
      source: isResult ? 'result' : 'home',
      initialName:
        isResult && result?.examineeName && result.examineeName !== '匿名考生'
          ? result.examineeName
          : '',
      examSubject: isResult ? result?.subjectName || '' : '',
      examScore: isResult ? result?.score ?? null : null,
      examPassed: isResult ? Boolean(result?.passed) : null,
    });
  };

  return (
    <section
      className={`overflow-hidden rounded-3xl border shadow-md transition-all ${
        isResult
          ? passed
            ? 'mt-6 border-sky-200 bg-gradient-to-br from-white via-sky-50/50 to-indigo-50/60'
            : 'mt-6 border-amber-200 bg-gradient-to-br from-white via-amber-50/40 to-sky-50/50'
          : 'mt-10 border-slate-200 bg-gradient-to-br from-white via-slate-50 to-sky-50/50'
      }`}
    >
      <div className="grid items-center gap-6 p-5 sm:p-7 lg:grid-cols-12 lg:gap-8">
        {/* Left: Full Uncropped Poster Image */}
        <div className="flex justify-center lg:col-span-5 xl:col-span-4">
          <button
            type="button"
            onClick={handleOpen}
            className="group relative w-full max-w-[320px] overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-900 shadow-lg transition duration-300 hover:-translate-y-1 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
            title="點擊立即諮詢／報名課程"
          >
            <img
              src="/course-poster.jpg"
              alt="無人機專業操作證培訓課程海報"
              className="block h-auto w-full object-contain transition duration-500 group-hover:scale-[1.02]"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent px-4 pb-3 pt-8 text-left opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500 px-3 py-1 text-xs font-bold text-white shadow">
                點擊填寫課程諮詢表單
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>
        </div>

        {/* Right: Course Highlights & CTA */}
        <div className="lg:col-span-7 xl:col-span-8">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">
            <Sparkles className="h-3.5 w-3.5 text-sky-600" />
            <span>{badgeText}</span>
          </div>

          <h2 className="mt-3 text-xl font-extrabold leading-snug text-slate-900 sm:text-2xl lg:text-[26px]">
            {heading}
          </h2>

          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
            {subheading}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-200/80 bg-white/90 p-3 shadow-2xs"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="mt-2 text-xs font-bold text-slate-900">{item.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">{item.desc}</div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleOpen}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:from-sky-700 hover:to-indigo-700 sm:text-base"
            >
              <GraduationCap className="h-5 w-5" />
              <span>立即諮詢／報名培訓課程</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium text-slate-500">
              點擊海報或按鈕即可留下聯絡資訊，由專人安排課程說明
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
