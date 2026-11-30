import React from 'react';
import { ShieldCheck, ArrowLeft } from 'lucide-react';

export default function PrivacyPage({ siteTitle, onBack }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
      >
        <ArrowLeft className="h-4 w-4" />
        返回首頁
      </button>

      <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-slate-900 px-6 py-7 text-white sm:px-9">
          <div className="inline-flex items-center gap-2 rounded-full bg-sky-500/20 px-3 py-1 text-xs font-semibold text-sky-300">
            <ShieldCheck className="h-4 w-4" />
            <span>個人資料保護告知聲明</span>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">
            隱私權與個人資料保護政策
          </h1>
          <p className="mt-1.5 text-xs text-slate-300">
            適用對象：{siteTitle || '遙控無人機操作證學科測驗平台'} 全體使用者
          </p>
        </div>

        <div className="space-y-6 p-6 text-sm leading-relaxed text-slate-700 sm:p-9">
          <section>
            <h2 className="text-base font-bold text-slate-900">一、個人資料蒐集之目的</h2>
            <p className="mt-2">
              本平台依據中華民國《個人資料保護法》相關規定，僅於下列特定目的範圍內蒐集、處理及利用您的個人資料：
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>提供遙控無人機操作證學科模擬測驗服務及個人測驗成績紀錄管理。</li>
              <li>針對主動填寫「無人機專業操作證培訓課程」諮詢／報名表單之學員，進行課程介紹、開課梯次通知與考照輔導聯繫。</li>
              <li>改善本平台教學內容、測驗題庫品質與系統穩定性。</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">二、蒐集之個人資料類別</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>模擬測驗資料</strong>：考生於測驗前依系統設定填寫之姓名、辨識碼，以及測驗科目、作答紀錄、分數與作答時間。
              </li>
              <li>
                <strong>課程報名／諮詢資料</strong>：學員於勾選同意條款後主動提供之姓名、聯絡號碼、電子郵件（Email）、Line ID，以及（若由測驗結果頁填寫）該次模擬測驗科目與分數，作為課程顧問評估輔導需求之參考。
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">三、個人資料利用期間、地區、對象及方式</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>利用期間</strong>：自您填寫送出之日起，至蒐集目的消失或您請求停止利用／刪除之日止。
              </li>
              <li>
                <strong>利用地區與對象</strong>：僅限本平台與所屬課程輔導團隊於中華民國境內使用，絕不販售、出租或無故洩漏予無關第三方。
              </li>
              <li>
                <strong>利用方式</strong>：以電子郵件、電話、簡訊或 Line 訊息聯繫課程相關事宜，並透過加密連線傳輸保存資料。
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">四、當事人依個人資料保護法得行使之權利</h2>
            <p className="mt-2">
              依據《個人資料保護法》第 3 條規定，您就本平台所保存之個人資料，得隨時請求：
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>查詢或請求閱覽。</li>
              <li>請求製給複製本。</li>
              <li>請求補充或更正。</li>
              <li>請求停止蒐集、處理或利用。</li>
              <li>請求刪除。</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">五、Cookie 與瀏覽器本機儲存</h2>
            <p className="mt-2">
              為提升操作便利性，本平台僅使用瀏覽器本機儲存空間（localStorage）暫存您上次填寫的考生姓名／辨識碼與管理員登入驗證憑證，不會用於跨站追蹤。
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900">六、政策修訂</h2>
            <p className="mt-2">
              本平台得因應法規變更或服務調整隨時修訂本隱私權政策，修訂後之條款將公布於本頁面。
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
