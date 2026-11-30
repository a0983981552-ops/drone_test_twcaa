import { Router } from 'express';
import { queryAll, execute, insertReturningId } from '../db.js';
import { getAppSettings } from '../seed.js';
import { CHAPTER_NAMES } from '../parser.js';

const router = Router();

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * GET /api/public/config
 * Returns exam subjects, settings, and live question counts per subject & chapter.
 */
router.get('/config', async (req, res) => {
  try {
    const settings = await getAppSettings();
    const counts = await queryAll(
      'SELECT subject, chapter, COUNT(*) AS cnt FROM questions GROUP BY subject, chapter'
    );
    const stats = {
      normal: { total: 0, chapters: { 1: 0, 2: 0, 3: 0, 4: 0 } },
      pro: { total: 0, chapters: { 1: 0, 2: 0, 3: 0, 4: 0 } },
      renewal: { total: 0, chapters: { 1: 0, 2: 0, 3: 0, 4: 0 } },
    };
    for (const row of counts) {
      if (stats[row.subject]) {
        const c = Number(row.cnt);
        stats[row.subject].chapters[row.chapter] = c;
        stats[row.subject].total += c;
      }
    }
    res.json({
      siteTitle: settings.siteTitle,
      requireExamineeInfo: settings.requireExamineeInfo,
      chapterNames: CHAPTER_NAMES,
      subjects: Object.entries(settings.examConfigs).map(([key, cfg]) => ({
        key,
        ...cfg,
        bankTotal: stats[key]?.total || 0,
        chapterCounts: stats[key]?.chapters || { 1: 0, 2: 0, 3: 0, 4: 0 },
      })),
    });
  } catch (err) {
    console.error('[GET /api/public/config]', err);
    res.status(500).json({ error: '無法載入測驗系統設定。' });
  }
});

/**
 * POST /api/public/exam/start
 * Draws questions proportionally across the 4 chapters without shuffling option order.
 */
router.post('/exam/start', async (req, res) => {
  try {
    const { subject, examineeName = '', examineeCode = '' } = req.body || {};
    const settings = await getAppSettings();
    const cfg = settings.examConfigs[subject];
    if (!cfg) {
      return res.status(400).json({ error: '無效的測驗科目。' });
    }

    const cleanName = String(examineeName || '').trim();
    const cleanCode = String(examineeCode || '').trim();

    if (settings.requireExamineeInfo && (!cleanName || !cleanCode)) {
      return res.status(400).json({ error: '目前系統已啟用考生資料強制填寫，請輸入「姓名」與「辨識碼」。' });
    }

    const allQuestions = await queryAll(
      `SELECT id, chapter, chapter_name, question, option_a, option_b, option_c, option_d
       FROM questions WHERE subject = ? ORDER BY id ASC`,
      [subject]
    );

    if (allQuestions.length === 0) {
      return res.status(400).json({ error: '此科目目前尚無題庫，請聯繫管理員匯入考題。' });
    }

    const targetTotal = Math.min(Number(cfg.questionCount) || 20, allQuestions.length);
    const quotas = cfg.chapterQuotas || { '1': 5, '2': 5, '3': 5, '4': 5 };

    // Group by chapter and sample randomly within each chapter
    const byChapter = { 1: [], 2: [], 3: [], 4: [] };
    for (const q of allQuestions) {
      const ch = [1, 2, 3, 4].includes(Number(q.chapter)) ? Number(q.chapter) : 1;
      byChapter[ch].push(q);
    }

    const picked = [];
    const pickedIds = new Set();
    const leftovers = [];

    for (const ch of [1, 2, 3, 4]) {
      const pool = shuffleArray(byChapter[ch]);
      const quota = Math.max(0, Number(quotas[String(ch)] ?? 0));
      const takeCount = Math.min(quota, pool.length);
      for (let i = 0; i < takeCount; i++) {
        picked.push(pool[i]);
        pickedIds.add(pool[i].id);
      }
      for (let i = takeCount; i < pool.length; i++) {
        leftovers.push(pool[i]);
      }
    }

    // Top up if sum of available chapter pools was less than targetTotal, or trim if quotas exceeded targetTotal
    if (picked.length < targetTotal) {
      const extraPool = shuffleArray(leftovers);
      for (const q of extraPool) {
        if (picked.length >= targetTotal) break;
        if (!pickedIds.has(q.id)) {
          picked.push(q);
          pickedIds.add(q.id);
        }
      }
    } else if (picked.length > targetTotal) {
      picked.length = targetTotal;
    }

    // Keep chapter order (Ch1 -> Ch2 -> Ch3 -> Ch4) with randomized questions inside each chapter,
    // matching official CAA exam flow, and strictly preserving A/B/C/D option order!
    picked.sort((a, b) => a.chapter - b.chapter);

    res.json({
      subject,
      subjectName: cfg.name,
      examineeName: cleanName || '匿名考生',
      examineeCode: cleanCode || '-',
      totalQuestions: picked.length,
      durationSeconds: (Number(cfg.durationMinutes) || 30) * 60,
      passingScore: Number(cfg.passingScore) || 80,
      pointsPerQuestion: Number((100 / picked.length).toFixed(2)),
      startedAt: Date.now(),
      questions: picked.map((q, index) => ({
        index: index + 1,
        id: q.id,
        chapter: q.chapter,
        chapterName: q.chapter_name,
        question: q.question,
        options: [
          { key: 'A', text: q.option_a },
          { key: 'B', text: q.option_b },
          { key: 'C', text: q.option_c },
          { key: 'D', text: q.option_d },
        ],
      })),
    });
  } catch (err) {
    console.error('[POST /api/public/exam/start]', err);
    res.status(500).json({ error: '開始測驗失敗，請稍後再試。' });
  }
});

/**
 * POST /api/public/exam/submit
 * Grades exam answers, stores attempt in exam_records, and returns detailed report + explanations.
 */
router.post('/exam/submit', async (req, res) => {
  try {
    const {
      subject,
      examineeName = '',
      examineeCode = '',
      questionIds = [],
      answers = {},
      durationSeconds = 0,
    } = req.body || {};

    const settings = await getAppSettings();
    const cfg = settings.examConfigs[subject];
    if (!cfg || !Array.isArray(questionIds) || questionIds.length === 0) {
      return res.status(400).json({ error: '無效的交卷資料。' });
    }

    const placeholders = questionIds.map(() => '?').join(',');
    const dbRows = await queryAll(
      `SELECT id, chapter, chapter_name, question, option_a, option_b, option_c, option_d, answer, explanation
       FROM questions WHERE id IN (${placeholders})`,
      questionIds
    );
    const byId = new Map(dbRows.map((r) => [Number(r.id), r]));

    let correctCount = 0;
    const chapterStats = {
      1: { name: CHAPTER_NAMES[1], total: 0, correct: 0 },
      2: { name: CHAPTER_NAMES[2], total: 0, correct: 0 },
      3: { name: CHAPTER_NAMES[3], total: 0, correct: 0 },
      4: { name: CHAPTER_NAMES[4], total: 0, correct: 0 },
    };

    const details = [];
    questionIds.forEach((rawId, idx) => {
      const q = byId.get(Number(rawId));
      if (!q) return;
      const userAnswer = answers[String(rawId)] || answers[rawId] || '';
      const isCorrect = userAnswer === q.answer;
      if (isCorrect) correctCount++;

      const ch = [1, 2, 3, 4].includes(Number(q.chapter)) ? Number(q.chapter) : 1;
      chapterStats[ch].total++;
      if (isCorrect) chapterStats[ch].correct++;

      details.push({
        index: idx + 1,
        id: q.id,
        chapter: ch,
        chapterName: q.chapter_name,
        question: q.question,
        options: {
          A: q.option_a,
          B: q.option_b,
          C: q.option_c,
          D: q.option_d,
        },
        userAnswer: userAnswer || null,
        correctAnswer: q.answer,
        isCorrect,
        explanation: q.explanation || '本題尚無解析，請由管理員後台補填說明。',
      });
    });

    const totalQuestions = details.length;
    const score = totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 100).toFixed(1)) : 0;
    const passingScore = Number(cfg.passingScore) || 80;
    const passed = score >= passingScore ? 1 : 0;
    const timeLimitSeconds = (Number(cfg.durationMinutes) || 30) * 60;
    const safeDuration = Math.max(0, Math.min(Number(durationSeconds) || 0, timeLimitSeconds + 60));

    const recordId = await insertReturningId(
      `INSERT INTO exam_records
        (subject, subject_name, examinee_name, examinee_code, total_questions, correct_count, score, passing_score, passed, duration_seconds, time_limit_seconds, chapter_stats, answers_detail)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        subject,
        cfg.name,
        String(examineeName || '').trim() || '匿名考生',
        String(examineeCode || '').trim() || '-',
        totalQuestions,
        correctCount,
        score,
        passingScore,
        passed,
        safeDuration,
        timeLimitSeconds,
        JSON.stringify(chapterStats),
        JSON.stringify(details),
      ]
    );

    res.json({
      recordId,
      subject,
      subjectName: cfg.name,
      examineeName: String(examineeName || '').trim() || '匿名考生',
      examineeCode: String(examineeCode || '').trim() || '-',
      totalQuestions,
      correctCount,
      wrongCount: totalQuestions - correctCount,
      score,
      passingScore,
      passed: Boolean(passed),
      durationSeconds: safeDuration,
      timeLimitSeconds,
      chapterStats,
      details,
    });
  } catch (err) {
    console.error('[POST /api/public/exam/submit]', err);
    res.status(500).json({ error: '交卷批改時發生錯誤。' });
  }
});

/**
 * GET /api/public/bank
 * Browseable question bank with subject, chapter, and keyword filters.
 */
router.get('/bank', async (req, res) => {
  try {
    const subject = ['normal', 'pro', 'renewal'].includes(req.query.subject)
      ? req.query.subject
      : 'normal';
    const chapter = req.query.chapter ? Number(req.query.chapter) : null;
    const search = String(req.query.search || '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 30));
    const offset = (page - 1) * limit;

    const where = ['subject = ?'];
    const params = [subject];

    if (chapter && [1, 2, 3, 4].includes(chapter)) {
      where.push('chapter = ?');
      params.push(chapter);
    }
    if (search) {
      const like = `%${search}%`;
      where.push('(question LIKE ? OR option_a LIKE ? OR option_b LIKE ? OR option_c LIKE ? OR option_d LIKE ? OR explanation LIKE ?)');
      params.push(like, like, like, like, like, like);
    }

    const whereSql = where.join(' AND ');
    const countRows = await queryAll(`SELECT COUNT(*) AS cnt FROM questions WHERE ${whereSql}`, params);
    const total = Number(countRows[0]?.cnt || 0);

    const items = await queryAll(
      `SELECT id, subject, chapter, chapter_name, question_order, question, option_a, option_b, option_c, option_d, answer, explanation
       FROM questions WHERE ${whereSql}
       ORDER BY chapter ASC, question_order ASC, id ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const chapterCountsRaw = await queryAll(
      'SELECT chapter, COUNT(*) AS cnt FROM questions WHERE subject = ? GROUP BY chapter',
      [subject]
    );
    const chapterCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const r of chapterCountsRaw) {
      chapterCounts[r.chapter] = Number(r.cnt);
    }

    res.json({
      subject,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      chapterCounts,
      items: items.map((q) => ({
        id: q.id,
        chapter: q.chapter,
        chapterName: q.chapter_name,
        order: q.question_order,
        question: q.question,
        options: {
          A: q.option_a,
          B: q.option_b,
          C: q.option_c,
          D: q.option_d,
        },
        answer: q.answer,
        explanation: q.explanation,
      })),
    });
  } catch (err) {
    console.error('[GET /api/public/bank]', err);
    res.status(500).json({ error: '無法載入題庫內容。' });
  }
});

/**
 * POST /api/public/course-lead
 * Saves course registration / inquiry to DB and silently notifies admin via Google Apps Script webhook (MAIL_WEBHOOK_URL).
 */
router.post('/course-lead', async (req, res) => {
  try {
    const {
      name = '',
      phone = '',
      email = '',
      lineId = '',
      consentAgreed = false,
      source = 'home',
      examSubject = '',
      examScore = null,
      examPassed = null,
    } = req.body || {};

    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').trim();
    const cleanEmail = String(email || '').trim();
    const cleanLine = String(lineId || '').trim();
    const cleanSource = source === 'result' ? 'result' : 'home';
    const cleanSubject = String(examSubject || '').trim();
    const cleanScore = examScore === null || examScore === undefined || examScore === '' ? null : Number(examScore);
    const cleanPassed = examPassed === null || examPassed === undefined ? null : examPassed ? 1 : 0;

    if (!cleanName) {
      return res.status(400).json({ error: '請填寫您的姓名。' });
    }
    if (!cleanPhone) {
      return res.status(400).json({ error: '請填寫您的聯絡號碼。' });
    }
    if (!consentAgreed) {
      return res.status(400).json({ error: '請先勾選同意個人資料使用條款後再送出。' });
    }

    const leadId = await insertReturningId(
      `INSERT INTO course_leads
        (name, phone, email, line_id, consent_agreed, source, exam_subject, exam_score, exam_passed, email_sent, status)
       VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, 0, 'pending')`,
      [cleanName, cleanPhone, cleanEmail, cleanLine, cleanSource, cleanSubject, cleanScore, cleanPassed]
    );

    // Silently forward to Google Apps Script Webhook (if configured via MAIL_WEBHOOK_URL)
    const webhookUrl = String(process.env.MAIL_WEBHOOK_URL || '').trim();
    if (webhookUrl) {
      const payload = {
        secret: String(process.env.MAIL_WEBHOOK_SECRET || ''),
        leadId,
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail || '未填寫',
        lineId: cleanLine || '未填寫',
        source: cleanSource === 'result' ? '測驗結果頁' : '入口首頁',
        examSubject: cleanSubject || '無（直接從首頁點擊）',
        examScore: cleanScore !== null ? `${cleanScore} 分` : '無',
        examPassed: cleanPassed === null ? '無' : cleanPassed === 1 ? '及格' : '未達及格',
        submittedAt: new Date().toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' }),
      };

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        const resp = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          redirect: 'follow',
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (resp.ok) {
          await execute('UPDATE course_leads SET email_sent = 1 WHERE id = ?', [leadId]);
        } else {
          console.error('[course-lead webhook non-2xx]', resp.status);
        }
      } catch (mailErr) {
        console.error('[course-lead webhook error]', mailErr.message);
      }
    }

    res.json({
      ok: true,
      id: leadId,
      message: '已收到您的課程報名／諮詢資料，專業顧問將儘速與您聯繫！',
    });
  } catch (err) {
    console.error('[POST /api/public/course-lead]', err);
    res.status(500).json({ error: '送出資料時發生錯誤，請稍後再試。' });
  }
});

export default router;
