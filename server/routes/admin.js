import { Router } from 'express';
import crypto from 'node:crypto';
import multer from 'multer';
import {
  queryAll,
  queryOne,
  execute,
  insertReturningId,
  replaceSubjectQuestions,
  getDbMode,
} from '../db.js';
import {
  verifyPassword,
  hashPassword,
  createAdminToken,
  requireAdmin,
} from '../auth.js';
import { getAppSettings } from '../seed.js';
import { parseQuestionFile, CHAPTER_NAMES } from '../parser.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
});

// Secret admin route path (customizable via ADMIN_PATH env var, never exposed in public APIs)
function getNormalizedAdminPath() {
  const raw = String(process.env.ADMIN_PATH || '/twcaa-admin').trim();
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`;
  return withSlash.replace(/\/+$/, '') || '/twcaa-admin';
}

// Simple in-memory login rate limiter (max 8 failed attempts per 15 min per IP)
const loginAttempts = new Map();
const MAX_LOGIN_ATTEMPTS = 8;
const LOCKOUT_MS = 15 * 60 * 1000;

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry) return { blocked: false };
  if (now > entry.resetAt) {
    loginAttempts.delete(ip);
    return { blocked: false };
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    const minsLeft = Math.ceil((entry.resetAt - now) / 60000);
    return { blocked: true, minsLeft };
  }
  return { blocked: false };
}

function recordFailedLogin(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOCKOUT_MS });
  } else {
    entry.count += 1;
  }
}

function normalizeStemKey(text) {
  return String(text || '')
    .replace(/\s+/g, '')
    .replace(/[？?！!。，,、：:；;（）()「」『』]/g, '')
    .trim();
}

async function buildExplanationLookup() {
  const rows = await queryAll("SELECT question, explanation FROM questions WHERE explanation <> ''");
  const map = new Map();
  for (const r of rows) {
    const key = normalizeStemKey(r.question);
    if (key && r.explanation && !map.has(key)) {
      map.set(key, r.explanation);
    }
  }
  return map;
}

/**
 * POST /api/admin/check-path
 * Verifies whether a URL path matches the hidden admin route without revealing the secret path.
 */
router.post('/check-path', (req, res) => {
  const candidate = String(req.body?.path || '').trim().replace(/\/+$/, '');
  const expected = getNormalizedAdminPath();
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  res.json({ valid });
});

/**
 * POST /api/admin/login
 */
router.post('/login', async (req, res) => {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(ip);
    if (limit.blocked) {
      return res.status(429).json({
        error: `登入嘗試失敗次數過多，請於 ${limit.minsLeft} 分鐘後再試。`,
      });
    }

    const { username = '', password = '' } = req.body || {};
    const admin = await queryOne('SELECT * FROM admins WHERE username = ?', [String(username).trim()]);
    if (!admin || !verifyPassword(String(password), admin.password_hash)) {
      recordFailedLogin(ip);
      return res.status(401).json({ error: '帳號或密碼錯誤。' });
    }
    loginAttempts.delete(ip);
    const token = await createAdminToken({ id: admin.id, username: admin.username });
    res.json({
      token,
      admin: { id: admin.id, username: admin.username },
      dbMode: getDbMode(),
    });
  } catch (err) {
    console.error('[POST /api/admin/login]', err);
    res.status(500).json({ error: '登入時發生伺服器錯誤。' });
  }
});

// Protect all routes below
router.use(requireAdmin);

/**
 * GET /api/admin/me
 */
router.get('/me', async (req, res) => {
  res.json({
    admin: { id: req.admin.id, username: req.admin.username },
    dbMode: getDbMode(),
  });
});

/**
 * POST /api/admin/change-password
 */
router.post('/change-password', async (req, res) => {
  try {
    const { currentPassword = '', newPassword = '' } = req.body || {};
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: '新密碼長度至少須為 6 個字元。' });
    }
    const admin = await queryOne('SELECT * FROM admins WHERE id = ?', [req.admin.id]);
    if (!admin || !verifyPassword(String(currentPassword), admin.password_hash)) {
      return res.status(400).json({ error: '目前密碼不正確。' });
    }
    const newHash = hashPassword(String(newPassword));
    await execute('UPDATE admins SET password_hash = ? WHERE id = ?', [newHash, admin.id]);
    res.json({ ok: true, message: '密碼已成功更新。' });
  } catch (err) {
    console.error('[POST /api/admin/change-password]', err);
    res.status(500).json({ error: '修改密碼失敗。' });
  }
});

/**
 * GET /api/admin/settings
 */
router.get('/settings', async (req, res) => {
  try {
    const settings = await getAppSettings();
    const counts = await queryAll(
      'SELECT subject, chapter, COUNT(*) AS cnt FROM questions GROUP BY subject, chapter'
    );
    const bankStats = {
      normal: { total: 0, chapters: { 1: 0, 2: 0, 3: 0, 4: 0 } },
      pro: { total: 0, chapters: { 1: 0, 2: 0, 3: 0, 4: 0 } },
      renewal: { total: 0, chapters: { 1: 0, 2: 0, 3: 0, 4: 0 } },
    };
    for (const row of counts) {
      if (bankStats[row.subject]) {
        const c = Number(row.cnt);
        bankStats[row.subject].chapters[row.chapter] = c;
        bankStats[row.subject].total += c;
      }
    }
    const recordStats = await queryOne(
      'SELECT COUNT(*) AS total, SUM(passed) AS passed_cnt, AVG(score) AS avg_score FROM exam_records'
    );
    res.json({
      ...settings,
      bankStats,
      recordSummary: {
        totalAttempts: Number(recordStats?.total || 0),
        passedCount: Number(recordStats?.passed_cnt || 0),
        avgScore: recordStats?.avg_score ? Number(Number(recordStats.avg_score).toFixed(1)) : 0,
      },
      dbMode: getDbMode(),
      chapterNames: CHAPTER_NAMES,
    });
  } catch (err) {
    console.error('[GET /api/admin/settings]', err);
    res.status(500).json({ error: '無法讀取系統設定。' });
  }
});

/**
 * PUT /api/admin/settings
 */
router.put('/settings', async (req, res) => {
  try {
    const { requireExamineeInfo, siteTitle, examConfigs } = req.body || {};
    const upsertSetting = async (key, value) => {
      const exists = await queryOne('SELECT key FROM settings WHERE key = ?', [key]);
      if (exists) {
        await execute('UPDATE settings SET value = ? WHERE key = ?', [value, key]);
      } else {
        await execute('INSERT INTO settings (key, value) VALUES (?, ?)', [key, value]);
      }
    };

    if (typeof requireExamineeInfo === 'boolean') {
      await upsertSetting('require_examinee_info', requireExamineeInfo ? 'true' : 'false');
    }
    if (typeof siteTitle === 'string' && siteTitle.trim()) {
      await upsertSetting('site_title', siteTitle.trim());
    }
    if (examConfigs && typeof examConfigs === 'object') {
      await upsertSetting('exam_configs', JSON.stringify(examConfigs));
    }

    const updated = await getAppSettings();
    res.json({ ok: true, settings: updated });
  } catch (err) {
    console.error('[PUT /api/admin/settings]', err);
    res.status(500).json({ error: '儲存設定失敗。' });
  }
});

/**
 * POST /api/admin/import/preview
 * Parses uploaded .docx / .pdf / .txt and returns preview + validation report.
 */
router.post('/import/preview', upload.single('file'), async (req, res) => {
  try {
    const subject = req.body?.subject;
    if (!['normal', 'pro', 'renewal'].includes(subject)) {
      return res.status(400).json({ error: '請先選擇要更新的測驗科目。' });
    }
    if (!req.file) {
      return res.status(400).json({ error: '請選擇要上傳的題庫檔案（支援 .docx、.pdf、.txt）。' });
    }

    const filename = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const parsed = await parseQuestionFile(req.file.buffer, filename);
    const expMap = await buildExplanationLookup();

    let inheritedCount = 0;
    const enrichedQuestions = parsed.questions.map((q) => {
      const existingExp = expMap.get(normalizeStemKey(q.question)) || '';
      if (existingExp) inheritedCount++;
      return { ...q, explanation: existingExp };
    });

    res.json({
      filename,
      subject,
      formatDetected: parsed.formatDetected,
      updatedDate: parsed.updatedDate,
      totalParsedQuestions: parsed.totalParsedQuestions,
      totalParsedAnswers: parsed.totalParsedAnswers,
      matchedCount: parsed.matchedCount,
      inheritedExplanationCount: inheritedCount,
      missingExplanationCount: parsed.matchedCount - inheritedCount,
      chapterSummary: parsed.chapterSummary,
      warnings: parsed.warnings,
      sampleQuestions: enrichedQuestions.slice(0, 10),
      questions: enrichedQuestions,
    });
  } catch (err) {
    console.error('[POST /api/admin/import/preview]', err);
    res.status(400).json({ error: `檔案解析失敗：${err.message}` });
  }
});

/**
 * POST /api/admin/import/commit
 * Replaces all questions for the target subject with parsed questions (preserving matched explanations).
 */
router.post('/import/commit', async (req, res) => {
  try {
    const { subject, updatedDate = '', questions = [] } = req.body || {};
    if (!['normal', 'pro', 'renewal'].includes(subject)) {
      return res.status(400).json({ error: '無效的測驗科目。' });
    }
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: '沒有可匯入的題目資料。' });
    }

    const expMap = await buildExplanationLookup();
    const sanitized = questions.map((q) => {
      const ch = [1, 2, 3, 4].includes(Number(q.chapter)) ? Number(q.chapter) : 1;
      const exp =
        String(q.explanation || '').trim() ||
        expMap.get(normalizeStemKey(q.question)) ||
        '';
      return {
        chapter: ch,
        chapter_name: CHAPTER_NAMES[ch],
        question: String(q.question || '').trim(),
        option_a: String(q.option_a || '').trim(),
        option_b: String(q.option_b || '').trim(),
        option_c: String(q.option_c || '').trim(),
        option_d: String(q.option_d || '').trim(),
        answer: String(q.answer || 'A').trim().toUpperCase(),
        explanation: exp,
      };
    });

    await replaceSubjectQuestions(subject, sanitized);

    // Update exam_configs updatedDate if provided
    if (updatedDate && String(updatedDate).trim()) {
      const settings = await getAppSettings();
      if (settings.examConfigs[subject]) {
        settings.examConfigs[subject].updatedDate = String(updatedDate).trim();
        await execute('UPDATE settings SET value = ? WHERE key = ?', [
          JSON.stringify(settings.examConfigs),
          'exam_configs',
        ]);
      }
    }

    res.json({
      ok: true,
      importedCount: sanitized.length,
      subject,
      message: `已成功更新題庫，共匯入 ${sanitized.length} 題。`,
    });
  } catch (err) {
    console.error('[POST /api/admin/import/commit]', err);
    res.status(500).json({ error: '匯入寫入資料庫失敗。' });
  }
});

/**
 * GET /api/admin/questions
 */
router.get('/questions', async (req, res) => {
  try {
    const subject = ['normal', 'pro', 'renewal'].includes(req.query.subject)
      ? req.query.subject
      : 'normal';
    const chapter = req.query.chapter ? Number(req.query.chapter) : null;
    const search = String(req.query.search || '').trim();
    const onlyMissingExp = req.query.missingExp === 'true';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 25));
    const offset = (page - 1) * limit;

    const where = ['subject = ?'];
    const params = [subject];
    if (chapter && [1, 2, 3, 4].includes(chapter)) {
      where.push('chapter = ?');
      params.push(chapter);
    }
    if (onlyMissingExp) {
      where.push("(explanation IS NULL OR TRIM(explanation) = '')");
    }
    if (search) {
      const like = `%${search}%`;
      where.push('(question LIKE ? OR option_a LIKE ? OR option_b LIKE ? OR option_c LIKE ? OR option_d LIKE ? OR explanation LIKE ?)');
      params.push(like, like, like, like, like, like);
    }

    const whereSql = where.join(' AND ');
    const countRow = await queryOne(`SELECT COUNT(*) AS cnt FROM questions WHERE ${whereSql}`, params);
    const total = Number(countRow?.cnt || 0);

    const items = await queryAll(
      `SELECT id, subject, chapter, chapter_name, question_order, question, option_a, option_b, option_c, option_d, answer, explanation
       FROM questions WHERE ${whereSql}
       ORDER BY chapter ASC, question_order ASC, id ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      items,
    });
  } catch (err) {
    console.error('[GET /api/admin/questions]', err);
    res.status(500).json({ error: '無法讀取題目清單。' });
  }
});

/**
 * POST /api/admin/questions
 */
router.post('/questions', async (req, res) => {
  try {
    const {
      subject,
      chapter = 1,
      question = '',
      option_a = '',
      option_b = '',
      option_c = '',
      option_d = '',
      answer = 'A',
      explanation = '',
    } = req.body || {};

    if (!['normal', 'pro', 'renewal'].includes(subject)) {
      return res.status(400).json({ error: '無效的科目。' });
    }
    if (!question.trim() || !option_a.trim() || !option_b.trim() || !option_c.trim() || !option_d.trim()) {
      return res.status(400).json({ error: '題幹與四個選項皆為必填。' });
    }
    const ch = [1, 2, 3, 4].includes(Number(chapter)) ? Number(chapter) : 1;
    const ans = ['A', 'B', 'C', 'D'].includes(String(answer).toUpperCase())
      ? String(answer).toUpperCase()
      : 'A';

    const maxOrder = await queryOne(
      'SELECT MAX(question_order) AS mx FROM questions WHERE subject = ?',
      [subject]
    );
    const nextOrder = Number(maxOrder?.mx || 0) + 1;

    const id = await insertReturningId(
      `INSERT INTO questions
        (subject, chapter, chapter_name, question_order, question, option_a, option_b, option_c, option_d, answer, explanation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        subject,
        ch,
        CHAPTER_NAMES[ch],
        nextOrder,
        question.trim(),
        option_a.trim(),
        option_b.trim(),
        option_c.trim(),
        option_d.trim(),
        ans,
        String(explanation || '').trim(),
      ]
    );
    res.json({ ok: true, id });
  } catch (err) {
    console.error('[POST /api/admin/questions]', err);
    res.status(500).json({ error: '新增題目失敗。' });
  }
});

/**
 * PUT /api/admin/questions/:id
 */
router.put('/questions/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { chapter, question, option_a, option_b, option_c, option_d, answer, explanation } = req.body || {};
    const ch = [1, 2, 3, 4].includes(Number(chapter)) ? Number(chapter) : 1;
    const ans = ['A', 'B', 'C', 'D'].includes(String(answer).toUpperCase())
      ? String(answer).toUpperCase()
      : 'A';

    await execute(
      `UPDATE questions
       SET chapter = ?, chapter_name = ?, question = ?, option_a = ?, option_b = ?, option_c = ?, option_d = ?, answer = ?, explanation = ?
       WHERE id = ?`,
      [
        ch,
        CHAPTER_NAMES[ch],
        String(question || '').trim(),
        String(option_a || '').trim(),
        String(option_b || '').trim(),
        String(option_c || '').trim(),
        String(option_d || '').trim(),
        ans,
        String(explanation || '').trim(),
        id,
      ]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error('[PUT /api/admin/questions/:id]', err);
    res.status(500).json({ error: '更新題目失敗。' });
  }
});

/**
 * DELETE /api/admin/questions/:id
 */
router.delete('/questions/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await execute('DELETE FROM questions WHERE id = ?', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/admin/questions/:id]', err);
    res.status(500).json({ error: '刪除題目失敗。' });
  }
});

/**
 * GET /api/admin/records
 */
router.get('/records', async (req, res) => {
  try {
    const subject = req.query.subject || '';
    const passed = req.query.passed;
    const search = String(req.query.search || '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 25));
    const offset = (page - 1) * limit;

    const where = ['1=1'];
    const params = [];
    if (['normal', 'pro', 'renewal'].includes(subject)) {
      where.push('subject = ?');
      params.push(subject);
    }
    if (passed === '1' || passed === '0') {
      where.push('passed = ?');
      params.push(Number(passed));
    }
    if (search) {
      const like = `%${search}%`;
      where.push('(examinee_name LIKE ? OR examinee_code LIKE ?)');
      params.push(like, like);
    }

    const whereSql = where.join(' AND ');
    const summary = await queryOne(
      `SELECT COUNT(*) AS total, SUM(passed) AS passed_cnt, AVG(score) AS avg_score
       FROM exam_records WHERE ${whereSql}`,
      params
    );
    const total = Number(summary?.total || 0);

    const items = await queryAll(
      `SELECT id, subject, subject_name, examinee_name, examinee_code, total_questions, correct_count, score, passing_score, passed, duration_seconds, time_limit_seconds, chapter_stats, submitted_at
       FROM exam_records WHERE ${whereSql}
       ORDER BY id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      summary: {
        totalAttempts: total,
        passedCount: Number(summary?.passed_cnt || 0),
        passRate: total > 0 ? Number(((Number(summary?.passed_cnt || 0) / total) * 100).toFixed(1)) : 0,
        avgScore: summary?.avg_score ? Number(Number(summary.avg_score).toFixed(1)) : 0,
      },
      items: items.map((r) => ({
        ...r,
        passed: Boolean(r.passed),
        chapter_stats: (() => {
          try {
            return JSON.parse(r.chapter_stats || '{}');
          } catch {
            return {};
          }
        })(),
      })),
    });
  } catch (err) {
    console.error('[GET /api/admin/records]', err);
    res.status(500).json({ error: '無法載入測驗紀錄。' });
  }
});

/**
 * GET /api/admin/records/export/csv
 */
router.get('/records/export/csv', async (req, res) => {
  try {
    const subject = req.query.subject || '';
    const passed = req.query.passed;
    const search = String(req.query.search || '').trim();

    const where = ['1=1'];
    const params = [];
    if (['normal', 'pro', 'renewal'].includes(subject)) {
      where.push('subject = ?');
      params.push(subject);
    }
    if (passed === '1' || passed === '0') {
      where.push('passed = ?');
      params.push(Number(passed));
    }
    if (search) {
      const like = `%${search}%`;
      where.push('(examinee_name LIKE ? OR examinee_code LIKE ?)');
      params.push(like, like);
    }

    const rows = await queryAll(
      `SELECT id, subject_name, examinee_name, examinee_code, total_questions, correct_count, score, passing_score, passed, duration_seconds, submitted_at
       FROM exam_records WHERE ${where.join(' AND ')}
       ORDER BY id DESC`,
      params
    );

    const escapeCsv = (val) => {
      const s = String(val ?? '');
      if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };

    const header = [
      '紀錄編號',
      '測驗科目',
      '考生姓名',
      '辨識碼',
      '總題數',
      '答對題數',
      '得分',
      '及格標準',
      '測驗結果',
      '作答時間(秒)',
      '交卷時間',
    ];
    const lines = [header.join(',')];
    for (const r of rows) {
      lines.push(
        [
          r.id,
          r.subject_name,
          r.examinee_name,
          r.examinee_code,
          r.total_questions,
          r.correct_count,
          r.score,
          r.passing_score,
          r.passed ? '及格' : '不及格',
          r.duration_seconds,
          r.submitted_at,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const filename = `uav_exam_records_${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  } catch (err) {
    console.error('[GET /api/admin/records/export/csv]', err);
    res.status(500).json({ error: '匯出 CSV 失敗。' });
  }
});

/**
 * GET /api/admin/records/:id
 */
router.get('/records/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const row = await queryOne('SELECT * FROM exam_records WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: '找不到該筆測驗紀錄。' });
    res.json({
      ...row,
      passed: Boolean(row.passed),
      chapter_stats: JSON.parse(row.chapter_stats || '{}'),
      answers_detail: JSON.parse(row.answers_detail || '[]'),
    });
  } catch (err) {
    console.error('[GET /api/admin/records/:id]', err);
    res.status(500).json({ error: '無法載入作答明細。' });
  }
});

/**
 * DELETE /api/admin/records/:id
 */
router.delete('/records/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await execute('DELETE FROM exam_records WHERE id = ?', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/admin/records/:id]', err);
    res.status(500).json({ error: '刪除測驗紀錄失敗。' });
  }
});

/**
 * GET /api/admin/leads
 */
router.get('/leads', async (req, res) => {
  try {
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim();

    const where = ['1=1'];
    const params = [];
    if (['pending', 'contacted', 'enrolled'].includes(status)) {
      where.push('status = ?');
      params.push(status);
    }
    if (search) {
      const like = `%${search}%`;
      where.push('(name LIKE ? OR phone LIKE ? OR email LIKE ? OR line_id LIKE ?)');
      params.push(like, like, like, like);
    }

    const items = await queryAll(
      `SELECT id, name, phone, email, line_id, consent_agreed, source, exam_subject, exam_score, exam_passed, email_sent, status, created_at
       FROM course_leads WHERE ${where.join(' AND ')}
       ORDER BY id DESC LIMIT 200`,
      params
    );

    const allStats = await queryAll('SELECT status, COUNT(*) AS cnt FROM course_leads GROUP BY status');
    const summary = { total: 0, pending: 0, contacted: 0, enrolled: 0 };
    for (const s of allStats) {
      const c = Number(s.cnt || 0);
      summary.total += c;
      if (summary[s.status] !== undefined) summary[s.status] = c;
    }

    res.json({
      webhookConfigured: Boolean(String(process.env.MAIL_WEBHOOK_URL || '').trim()),
      summary,
      items: items.map((r) => ({
        ...r,
        email_sent: Boolean(r.email_sent),
        consent_agreed: Boolean(r.consent_agreed),
      })),
    });
  } catch (err) {
    console.error('[GET /api/admin/leads]', err);
    res.status(500).json({ error: '無法載入課程報名名單。' });
  }
});

/**
 * PUT /api/admin/leads/:id
 */
router.put('/leads/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!['pending', 'contacted', 'enrolled'].includes(status)) {
      return res.status(400).json({ error: '無效的狀態。' });
    }
    await execute('UPDATE course_leads SET status = ? WHERE id = ?', [status, id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[PUT /api/admin/leads/:id]', err);
    res.status(500).json({ error: '更新聯絡狀態失敗。' });
  }
});

/**
 * DELETE /api/admin/leads/:id
 */
router.delete('/leads/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await execute('DELETE FROM course_leads WHERE id = ?', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[DELETE /api/admin/leads/:id]', err);
    res.status(500).json({ error: '刪除報名紀錄失敗。' });
  }
});

/**
 * GET /api/admin/leads/export/csv
 */
router.get('/leads/export/csv', async (req, res) => {
  try {
    const rows = await queryAll(
      `SELECT id, name, phone, email, line_id, source, exam_subject, exam_score, exam_passed, status, email_sent, created_at
       FROM course_leads ORDER BY id DESC`
    );
    const statusMap = { pending: '待聯繫', contacted: '已聯繫', enrolled: '已報名' };
    const escapeCsv = (val) => {
      const s = String(val ?? '');
      if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const header = [
      '編號',
      '姓名',
      '聯絡號碼',
      'Email',
      'Line ID',
      '來源頁面',
      '最近測驗科目',
      '最近測驗分數',
      '測驗結果',
      '跟進狀態',
      'Email通知',
      '填寫時間',
    ];
    const lines = [header.join(',')];
    for (const r of rows) {
      lines.push(
        [
          r.id,
          r.name,
          r.phone,
          r.email || '',
          r.line_id || '',
          r.source === 'result' ? '測驗結果頁' : '入口首頁',
          r.exam_subject || '',
          r.exam_score !== null && r.exam_score !== undefined ? r.exam_score : '',
          r.exam_passed === null || r.exam_passed === undefined ? '' : r.exam_passed ? '及格' : '未及格',
          statusMap[r.status] || r.status,
          r.email_sent ? '已寄送' : '未設定/未寄送',
          r.created_at,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const filename = `uav_course_leads_${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  } catch (err) {
    console.error('[GET /api/admin/leads/export/csv]', err);
    res.status(500).json({ error: '匯出報名名單失敗。' });
  }
});

export default router;
