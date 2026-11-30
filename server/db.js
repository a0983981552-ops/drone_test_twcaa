import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const usePostgres = Boolean(process.env.DATABASE_URL);
let sqliteDb = null;
let pgPool = null;

function convertPlaceholders(sql) {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

export function getDbMode() {
  return usePostgres ? 'postgresql' : 'sqlite';
}

export async function initDb() {
  if (usePostgres) {
    const pg = await import('pg');
    const Pool = pg.default?.Pool || pg.Pool;
    pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PGSSL === 'false' ? false : { rejectUnauthorized: false },
    });
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id SERIAL PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS questions (
        id SERIAL PRIMARY KEY,
        subject TEXT NOT NULL,
        chapter INTEGER NOT NULL DEFAULT 1,
        chapter_name TEXT NOT NULL,
        question_order INTEGER NOT NULL DEFAULT 0,
        question TEXT NOT NULL,
        option_a TEXT NOT NULL,
        option_b TEXT NOT NULL,
        option_c TEXT NOT NULL,
        option_d TEXT NOT NULL,
        answer TEXT NOT NULL,
        explanation TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_questions_subject_chapter ON questions(subject, chapter);
      CREATE TABLE IF NOT EXISTS exam_records (
        id SERIAL PRIMARY KEY,
        subject TEXT NOT NULL,
        subject_name TEXT NOT NULL,
        examinee_name TEXT NOT NULL DEFAULT '',
        examinee_code TEXT NOT NULL DEFAULT '',
        total_questions INTEGER NOT NULL,
        correct_count INTEGER NOT NULL,
        score DOUBLE PRECISION NOT NULL,
        passing_score DOUBLE PRECISION NOT NULL DEFAULT 80,
        passed INTEGER NOT NULL DEFAULT 0,
        duration_seconds INTEGER NOT NULL DEFAULT 0,
        time_limit_seconds INTEGER NOT NULL DEFAULT 0,
        chapter_stats TEXT NOT NULL DEFAULT '{}',
        answers_detail TEXT NOT NULL DEFAULT '[]',
        submitted_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_exam_records_submitted ON exam_records(submitted_at DESC);
      CREATE TABLE IF NOT EXISTS course_leads (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL DEFAULT '',
        line_id TEXT NOT NULL DEFAULT '',
        consent_agreed INTEGER NOT NULL DEFAULT 1,
        source TEXT NOT NULL DEFAULT 'home',
        exam_subject TEXT NOT NULL DEFAULT '',
        exam_score DOUBLE PRECISION,
        exam_passed INTEGER,
        email_sent INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_course_leads_created ON course_leads(created_at DESC);
    `);
  } else {
    const { DatabaseSync } = await import('node:sqlite');
    const dataDir = process.env.DATA_DIR || path.join(ROOT_DIR, 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, 'uav_exam.db');
    sqliteDb = new DatabaseSync(dbPath);
    sqliteDb.exec('PRAGMA journal_mode = WAL;');
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
    sqliteDb.exec(`
      CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject TEXT NOT NULL,
        chapter INTEGER NOT NULL DEFAULT 1,
        chapter_name TEXT NOT NULL,
        question_order INTEGER NOT NULL DEFAULT 0,
        question TEXT NOT NULL,
        option_a TEXT NOT NULL,
        option_b TEXT NOT NULL,
        option_c TEXT NOT NULL,
        option_d TEXT NOT NULL,
        answer TEXT NOT NULL,
        explanation TEXT NOT NULL DEFAULT '',
        created_at TEXT DEFAULT (datetime('now', 'localtime')),
        updated_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
      CREATE INDEX IF NOT EXISTS idx_questions_subject_chapter ON questions(subject, chapter);
      CREATE TABLE IF NOT EXISTS exam_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject TEXT NOT NULL,
        subject_name TEXT NOT NULL,
        examinee_name TEXT NOT NULL DEFAULT '',
        examinee_code TEXT NOT NULL DEFAULT '',
        total_questions INTEGER NOT NULL,
        correct_count INTEGER NOT NULL,
        score REAL NOT NULL,
        passing_score REAL NOT NULL DEFAULT 80,
        passed INTEGER NOT NULL DEFAULT 0,
        duration_seconds INTEGER NOT NULL DEFAULT 0,
        time_limit_seconds INTEGER NOT NULL DEFAULT 0,
        chapter_stats TEXT NOT NULL DEFAULT '{}',
        answers_detail TEXT NOT NULL DEFAULT '[]',
        submitted_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
      CREATE INDEX IF NOT EXISTS idx_exam_records_submitted ON exam_records(submitted_at DESC);
      CREATE TABLE IF NOT EXISTS course_leads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL DEFAULT '',
        line_id TEXT NOT NULL DEFAULT '',
        consent_agreed INTEGER NOT NULL DEFAULT 1,
        source TEXT NOT NULL DEFAULT 'home',
        exam_subject TEXT NOT NULL DEFAULT '',
        exam_score REAL,
        exam_passed INTEGER,
        email_sent INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT DEFAULT (datetime('now', 'localtime'))
      );
      CREATE INDEX IF NOT EXISTS idx_course_leads_created ON course_leads(created_at DESC);
    `);
  }
}

export async function queryAll(sql, params = []) {
  if (usePostgres) {
    const res = await pgPool.query(convertPlaceholders(sql), params);
    return res.rows;
  }
  const stmt = sqliteDb.prepare(sql);
  return stmt.all(...params).map((r) => ({ ...r }));
}

export async function queryOne(sql, params = []) {
  if (usePostgres) {
    const res = await pgPool.query(convertPlaceholders(sql), params);
    return res.rows[0] || null;
  }
  const stmt = sqliteDb.prepare(sql);
  const row = stmt.get(...params);
  return row ? { ...row } : null;
}

export async function execute(sql, params = []) {
  if (usePostgres) {
    const res = await pgPool.query(convertPlaceholders(sql), params);
    return { changes: res.rowCount, lastInsertRowid: res.rows?.[0]?.id ?? null };
  }
  const stmt = sqliteDb.prepare(sql);
  const info = stmt.run(...params);
  return { changes: info.changes, lastInsertRowid: Number(info.lastInsertRowid) };
}

export async function insertReturningId(sql, params = []) {
  if (usePostgres) {
    const pgSql = convertPlaceholders(sql) + ' RETURNING id';
    const res = await pgPool.query(pgSql, params);
    return res.rows[0]?.id ?? null;
  }
  const stmt = sqliteDb.prepare(sql);
  const info = stmt.run(...params);
  return Number(info.lastInsertRowid);
}

export async function replaceSubjectQuestions(subject, rows) {
  if (usePostgres) {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM questions WHERE subject = $1', [subject]);
      for (let i = 0; i < rows.length; i++) {
        const q = rows[i];
        await client.query(
          `INSERT INTO questions
            (subject, chapter, chapter_name, question_order, question, option_a, option_b, option_c, option_d, answer, explanation)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            subject,
            q.chapter,
            q.chapter_name,
            i + 1,
            q.question,
            q.option_a,
            q.option_b,
            q.option_c,
            q.option_d,
            q.answer,
            q.explanation || '',
          ]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } else {
    sqliteDb.exec('BEGIN IMMEDIATE');
    try {
      sqliteDb.prepare('DELETE FROM questions WHERE subject = ?').run(subject);
      const insert = sqliteDb.prepare(`
        INSERT INTO questions
          (subject, chapter, chapter_name, question_order, question, option_a, option_b, option_c, option_d, answer, explanation)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (let i = 0; i < rows.length; i++) {
        const q = rows[i];
        insert.run(
          subject,
          q.chapter,
          q.chapter_name,
          i + 1,
          q.question,
          q.option_a,
          q.option_b,
          q.option_c,
          q.option_d,
          q.answer,
          q.explanation || ''
        );
      }
      sqliteDb.exec('COMMIT');
    } catch (err) {
      sqliteDb.exec('ROLLBACK');
      throw err;
    }
  }
}
