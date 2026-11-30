import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { queryOne, execute, replaceSubjectQuestions } from './db.js';
import { hashPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

export const DEFAULT_EXAM_CONFIGS = {
  normal: {
    name: '普通操作證',
    badge: '自然人基礎資格',
    subtitle: '比照民航局標準｜全題庫依四章隨機抽 20 題・每題 5 分',
    questionCount: 20,
    durationMinutes: 30,
    passingScore: 80,
    updatedDate: '115/2/2',
    chapterQuotas: { '1': 5, '2': 5, '3': 5, '4': 5 },
  },
  pro: {
    name: '專業操作證',
    badge: '法人與進階資格',
    subtitle: '比照民航局標準｜全題庫依四章隨機抽 40 題・每題 2.5 分',
    questionCount: 40,
    durationMinutes: 60,
    passingScore: 80,
    updatedDate: '114.5.28',
    chapterQuotas: { '1': 10, '2': 10, '3': 10, '4': 10 },
  },
  renewal: {
    name: '屆期換證',
    badge: '專業操作證換證',
    subtitle: '比照民航局標準｜換證題庫依四章隨機抽 40 題・每題 2.5 分',
    questionCount: 40,
    durationMinutes: 60,
    passingScore: 80,
    updatedDate: '最新屆期換證題庫',
    chapterQuotas: { '1': 20, '2': 8, '3': 4, '4': 8 },
  },
};

export async function seedInitialData() {
  // 1. Seed default admin superuser / 123456 if no admins exist
  const adminCount = await queryOne('SELECT COUNT(*) AS cnt FROM admins');
  if (Number(adminCount?.cnt || 0) === 0) {
    await execute(
      'INSERT INTO admins (username, password_hash) VALUES (?, ?)',
      ['superuser', hashPassword('123456')]
    );
    console.log('[Seed] Created default admin account: superuser');
  }

  // 2. Seed default settings
  const defaultSettings = {
    require_examinee_info: 'true',
    site_title: '遙控無人機操作證學科測驗平台',
    exam_configs: JSON.stringify(DEFAULT_EXAM_CONFIGS),
  };
  for (const [key, value] of Object.entries(defaultSettings)) {
    const existing = await queryOne('SELECT key FROM settings WHERE key = ?', [key]);
    if (!existing) {
      await execute('INSERT INTO settings (key, value) VALUES (?, ?)', [key, value]);
    }
  }

  // 3. Seed questions from data/seed_questions.json if questions table is empty
  const qCount = await queryOne('SELECT COUNT(*) AS cnt FROM questions');
  if (Number(qCount?.cnt || 0) === 0) {
    const seedPath = path.join(ROOT_DIR, 'data', 'seed_questions.json');
    if (fs.existsSync(seedPath)) {
      const seedData = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
      for (const subject of ['normal', 'pro', 'renewal']) {
        const entry = seedData[subject];
        if (entry?.questions?.length) {
          await replaceSubjectQuestions(subject, entry.questions);
          console.log(`[Seed] Loaded ${entry.questions.length} questions for ${subject}`);
        }
      }
    } else {
      console.warn('[Seed] data/seed_questions.json not found; starting with empty bank.');
    }
  }
}

export async function getAppSettings() {
  const rows = [
    await queryOne('SELECT key, value FROM settings WHERE key = ?', ['require_examinee_info']),
    await queryOne('SELECT key, value FROM settings WHERE key = ?', ['site_title']),
    await queryOne('SELECT key, value FROM settings WHERE key = ?', ['exam_configs']),
  ];
  const map = {};
  for (const r of rows) {
    if (r) map[r.key] = r.value;
  }
  let examConfigs = DEFAULT_EXAM_CONFIGS;
  if (map.exam_configs) {
    try {
      examConfigs = { ...DEFAULT_EXAM_CONFIGS, ...JSON.parse(map.exam_configs) };
    } catch {
      examConfigs = DEFAULT_EXAM_CONFIGS;
    }
  }
  return {
    requireExamineeInfo: map.require_examinee_info !== 'false',
    siteTitle: map.site_title || '遙控無人機操作證學科測驗平台',
    examConfigs,
  };
}
